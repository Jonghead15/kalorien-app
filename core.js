// Reine Rechen- und Prüffunktionen, ohne Oberfläche.
export const MEALS = [['breakfast', 'Frühstück'], ['lunch', 'Mittagessen'], ['dinner', 'Abendessen'], ['snack', 'Snacks']];
export const NUTRIENTS = ['kcal', 'protein', 'carbs', 'fat'];

export const isoDate = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const toDate = iso => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const addDays = (iso, n) => { const d = toDate(iso); d.setDate(d.getDate() + n); return isoDate(d); };
export const validDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && isoDate(toDate(s)) === s;

// Deutsche Eingabe: "82,5", "82.5"; bei ganzen Zahlen (kcal) ist "1.200" = 1200.
export function parseNum(text, thousands = false) {
  let s = String(text).trim().replace(/\s/g, '');
  if (s === '') return null;
  if (s.includes(',') || (thousands && /^\d{1,3}(\.\d{3})+$/.test(s))) s = s.replace(/\./g, '').replace(',', '.');
  return /^\d+(\.\d*)?$|^\.\d+$/.test(s) ? Number(s) : NaN;
}

export function totals(e) {
  const f = e.grams == null ? 1 : e.grams / 100;
  return Object.fromEntries(NUTRIENTS.map(k => [k, e.base[k] == null ? null : e.base[k] * f]));
}
export function sum(entries) {
  const r = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  for (const e of entries) { const t = totals(e); for (const k of NUTRIENTS) r[k] += t[k] ?? 0; }
  return r;
}

// Je Lebensmittel (oder je Schlüssel) der neueste Eintrag und wie oft er vorkam.
export function history(entries, key = e => e.name.trim().toLowerCase()) {
  const m = new Map();
  for (const e of entries) {
    const k = key(e), x = m.get(k);
    if (k == null) continue;
    if (!x) m.set(k, { e, count: 1 }); else { x.count++; if (e.created > x.e.created) x.e = e; }
  }
  return [...m.values()].sort((a, b) => b.e.created - a.e.created);
}

const num = (v, max) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max;
const opt = (v, max) => v == null || num(v, max);

export function checkBackup(d) {
  if (!d || d.app !== 'kalorien' || d.version !== 1 || !Array.isArray(d.entries) || !Array.isArray(d.weights))
    throw new Error('Das ist keine Sicherungsdatei dieser App.');
  const bad = () => { throw new Error('Die Sicherungsdatei ist beschädigt. Es wurde nichts geändert.'); };
  const entries = d.entries.map(e => {
    if (!e || typeof e.id !== 'string' || !validDate(e.date) || !MEALS.some(m => m[0] === e.meal) || typeof e.name !== 'string' ||
      !e.base || !num(e.base.kcal, 20000) || !['protein', 'carbs', 'fat'].every(k => opt(e.base[k], 5000)) ||
      !opt(e.grams, 20000) || !(e.code == null || /^\d{8,14}$/.test(e.code)) || !num(e.created, 1e14)) bad();
    return { id: e.id, date: e.date, meal: e.meal, name: e.name, grams: e.grams ?? null, code: e.code ?? null, created: e.created,
      base: Object.fromEntries(NUTRIENTS.map(k => [k, e.base[k] ?? null])) };
  });
  const weights = d.weights.map(w => { if (!w || !validDate(w.date) || !num(w.kg, 500) || w.kg < 20) bad(); return { date: w.date, kg: w.kg }; });
  const list = v => v == null ? [] : Array.isArray(v) ? v : bad();
  const steps = list(d.steps).map(s => { if (!s || !validDate(s.date) || !num(s.steps, 150000)) bad(); return { date: s.date, steps: s.steps }; });
  const workouts = list(d.workouts).map(w => {
    if (!w || typeof w.id !== 'string' || !validDate(w.date) || !SPORTS.some(s => s[0] === w.type) || !num(w.minutes, 1440) || !num(w.kcal, 10000) || !num(w.created, 1e14)) bad();
    return { id: w.id, date: w.date, type: w.type, minutes: w.minutes, kcal: w.kcal, created: w.created };
  });
  const g = d.goals ?? null;
  if (g && (!num(g.kcal, 20000) || !['protein', 'carbs', 'fat'].every(k => opt(g[k], 5000)))) bad();
  const p = d.profile ?? null;
  if (p && !checkProfile(p)) bad();
  return { entries, weights, steps, workouts, goals: g && { ...Object.fromEntries(NUTRIENTS.map(k => [k, g[k] ?? null])), auto: g.auto === true },
    profile: p && { birth: p.birth, height: p.height, sex: p.sex, pal: p.pal, sport: p.sport, aim: p.aim } };
}

// PAL: Mittelwerte der DGE-Bereiche. Sport (30-60 Minuten an 4-5 Tagen pro Woche): +0,3.
export const ACTIVITY = [
  [1.25, 'Fast nur sitzen oder liegen'], [1.45, 'Sitzend, z. B. Büro'], [1.65, 'Sitzend, zeitweise gehen oder stehen'],
  [1.85, 'Überwiegend gehen und stehen'], [2.2, 'Körperlich anstrengende Arbeit']];
export function ageOn(birth, today) {
  const [y, m, d] = birth.split('-').map(Number), [Y, M, D] = today.split('-').map(Number);
  return Y - y - (M < m || (M === m && D < d) ? 1 : 0);
}
// Ruheumsatz nach Mifflin-St Jeor (1990), Bedarf = Ruheumsatz x PAL. Nur für Erwachsene.
export function energy(p, kg, today) {
  if (!p || !kg) return null;
  const age = ageOn(p.birth, today);
  if (age < 18) return null;
  const rest = 10 * kg + 6.25 * p.height - 5 * age + (p.sex === 'm' ? 5 : -161);
  const need = rest * (p.pal + (p.sport ? 0.3 : 0)), bmi = kg / (p.height / 100) ** 2;
  const ten = n => Math.round(n / 10) * 10;
  let goal = need, note = null;
  if (p.aim === 'lose' && bmi < 18.5) note = 'underweight';
  else if (p.aim === 'lose') { goal = need - 500; if (goal < rest) { goal = rest; note = 'floor'; } }
  return { rest: ten(rest), need: ten(need), goal: ten(goal), note };
}
// [Schlüssel, Name, MET, Schritte pro Minute]. MET: Compendium of Physical Activities 2024.
export const SPORTS = [['walk', 'Zügig gehen', 3.8, 100], ['run', 'Joggen', 7.5, 160], ['hike', 'Wandern', 6, 100], ['bike', 'Radfahren', 7, 0], ['ergo', 'Heimtrainer (Rad)', 6.8, 0],
  ['gym', 'Krafttraining', 3.5, 0], ['hiit', 'Intervalltraining (HIIT)', 7, 0], ['swim', 'Schwimmen', 5.8, 0], ['ellip', 'Crosstrainer', 5, 0], ['row', 'Rudergerät', 5, 0],
  ['soccer', 'Fußball', 7, 0], ['tennis', 'Tennis', 6.8, 0], ['badminton', 'Badminton', 5.5, 0], ['yoga', 'Yoga', 2.3, 0], ['other', 'Anderes', null, 0]];
// Nur der Mehrverbrauch: 1 MET (Ruhe) steckt schon im Tagesbedarf.
export const sportKcal = (type, minutes, kg) => { const met = SPORTS.find(s => s[0] === type)?.[2]; return met && kg ? Math.round((met - 1) * kg * minutes / 60) : null; };
// So viele Schritte gelten je Alltag als schon enthalten (Stufen nach Tudor-Locke, Zuordnung ist eine Annahme).
const INCLUDED = { 1.25: 2500, 1.45: 5000, 1.65: 7500, 1.85: 10000, 2.2: 12500 };
export function movement(steps, workouts, kg, profile, sportIncluded) {
  const included = INCLUDED[profile?.pal] ?? 5000;
  const inSport = workouts.reduce((n, w) => n + (SPORTS.find(s => s[0] === w.type)?.[3] ?? 0) * w.minutes, 0);
  const extra = Math.max(0, (steps ?? 0) - included - inSport);
  // 100 Schritte pro Minute entsprechen etwa 3 MET, abzüglich Ruhe also 2.
  const stepKcal = kg ? Math.round(2 * kg * extra / 6000) : 0;
  const sport = sportIncluded ? 0 : workouts.reduce((n, w) => n + w.kcal, 0);
  return { included, inSport, extra, stepKcal, sport, total: stepKcal + sport };
}
// Zahl aus der Zwischenablage, z. B. "8421", "8.421", "8421,0"; sonst null.
export function parseSteps(text) {
  const s = String(text).trim().replace(/\s/g, '');
  if (!/^\d[\d.,]*$/.test(s)) return null;
  const n = Number(s.replace(/[.,]\d{1,2}$|[.,]\d{4,}$/, '').replace(/[.,]/g, ''));
  return n <= 150000 ? n : null;
}
const checkProfile = p => validDate(p.birth) && num(p.height, 250) && p.height >= 100 && ['m', 'w'].includes(p.sex) &&
  ACTIVITY.some(a => a[0] === p.pal) && typeof p.sport === 'boolean' && ['keep', 'lose'].includes(p.aim);

export function niceTicks(min, max, n = 4) {
  const span = Math.max(max - min, 1), raw = span / n, p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map(m => m * p).find(s => s >= raw);
  const lo = Math.floor(min / step), hi = Math.max(Math.ceil(max / step), lo + 1);
  return Array.from({ length: hi - lo + 1 }, (_, i) => Number(((lo + i) * step).toFixed(6)));
}
