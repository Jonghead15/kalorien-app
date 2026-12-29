import * as db from './db.js';
import { startScan, validCode, lookup, searchOnline } from './scan.js';
import { loadFoods, search as findFoods, portionsFor } from './foods.js';
import { MEALS, isoDate, toDate, addDays, parseNum, totals, sum, history, checkBackup, niceTicks, energy, ageOn, validDate, ACTIVITY, SPORTS, sportKcal, movement } from './core.js';

const $ = s => document.querySelector(s);
const view = $('#view'), sheet = $('#sheet'), toastEl = $('#toast');
const fmt = (n, d = 0) => n.toLocaleString('de-DE', { maximumFractionDigits: d });
const kg = n => n.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const longDate = iso => toDate(iso).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
const shortDate = iso => toDate(iso).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
const newId = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;

function h(tag, attrs = {}, ...kids) {
  const svg = ['svg', 'path', 'line', 'circle', 'text', 'g', 'rect'].includes(tag);
  const el = svg ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat().filter(k => k != null && k !== false));
  return el;
}

let tab = 'day', day = isoDate(), today = day, range = 90, drawId = 0;

async function render() {
  const id = ++drawId;
  document.querySelectorAll('#tabs button').forEach(b => b.dataset.tab === tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  let content;
  try { content = await { day: dayView, weight: weightView, settings: settingsView }[tab](); }
  catch (e) { console.error(e); content = [h('h1', {}, 'Speicher nicht erreichbar'), h('p', {}, 'Schließe die App und öffne sie neu. Im privaten Modus von Safari funktioniert sie nicht zuverlässig.')]; }
  if (id === drawId) view.replaceChildren(...content.filter(Boolean));
}

let toastTimer;
function toast(text, action) {
  clearTimeout(toastTimer);
  toastEl.replaceChildren(h('span', {}, text), ...(action ? [h('button', { onclick: () => { hide(); action.run(); } }, action.label)] : []));
  toastEl.classList.add('on');
  const hide = () => toastEl.classList.remove('on');
  toastTimer = setTimeout(hide, action ? 6000 : 3000);
}
async function guard(fn) {
  try { return await fn(); } catch (e) { console.error(e); toast('Das konnte nicht gespeichert werden.'); return false; }
}

// Das Tagesziel folgt dem Profil und dem neuesten Gewicht, solange es nicht von Hand gesetzt wurde.
async function load() {
  const [goals, profile, weights] = await Promise.all([db.getSetting('goals'), db.getSetting('profile'), db.allWeights()]);
  weights.sort((a, b) => a.date < b.date ? -1 : 1);
  const calc = energy(profile, weights.at(-1)?.kg, today);
  return { profile, weights, calc, goals: goals?.auto && calc ? { ...goals, kcal: calc.goal } : goals };
}

// ---------- Tag ----------
async function dayView() {
  const [entries, { goals: base, weights, profile }, notice, stepRow, workouts] = await Promise.all([db.entriesOn(day), load(), noticeCard(), db.stepsOn(day), db.workoutsOn(day)]);
  workouts.sort((a, b) => a.created - b.created);
  const kgThen = (weights.findLast(w => w.date <= day) ?? weights[0])?.kg, sportIn = !!(base?.auto && profile?.sport);
  const move = movement(stepRow?.steps, workouts, kgThen, profile, sportIn);
  const goals = base && { ...base, kcal: base.kcal + move.total };
  entries.sort((a, b) => a.created - b.created);
  const s = sum(entries), left = goals ? Math.round(goals.kcal) - Math.round(s.kcal) : null;
  const label = day === today ? 'Heute' : day === addDays(today, -1) ? 'Gestern' : day === addDays(today, 1) ? 'Morgen' : null;
  const go = n => () => { day = addDays(day, n); render(); };
  return [
    h('header', { class: 'dayhead' },
      h('button', { class: 'round', 'aria-label': 'Vorheriger Tag', onclick: go(-1) }, '‹'),
      h('div', {}, h('h1', {}, label ?? toDate(day).toLocaleDateString('de-DE', { weekday: 'long' })),
        label ? h('p', {}, longDate(day)) : h('p', {}, shortDate(day))),
      h('button', { class: 'round', 'aria-label': 'Nächster Tag', onclick: go(1) }, '›')),
    label !== 'Heute' && h('button', { class: 'link center', onclick: () => { day = today; render(); } }, 'Zu heute springen'),
    notice,
    h('section', { class: 'summary' },
      goals
        ? ring(s.kcal, goals.kcal, left, move.total)
        : [h('p', { class: 'hero' }, h('strong', {}, fmt(s.kcal)), ' kcal gegessen'),
          h('button', { class: 'primary', onclick: profileSheet }, 'Bedarf berechnen'),
          h('button', { class: 'secondary', onclick: goalSheet }, 'Ziel selbst festlegen')],
      h('div', { class: 'macros' }, [['protein', 'Eiweiß'], ['carbs', 'Kohlenhydrate'], ['fat', 'Fett']].map(([k, n]) =>
        h('div', {}, h('span', {}, n), h('b', {}, entries.length && entries.every(e => e.base[k] == null) ? '–' : `${fmt(s[k])} g`), goals?.[k] ? [bar(s[k], goals[k], n), h('small', {}, `Ziel ${fmt(goals[k])} g`)] : null)))),
    ...MEALS.map(([key, name]) => {
      const list = entries.filter(e => e.meal === key);
      return h('section', { class: 'meal' },
        h('div', { class: 'mealhead' }, h('h2', {}, name), list.length > 0 && h('span', {}, `${fmt(sum(list).kcal)} kcal`),
          h('button', { class: 'round add', 'aria-label': `${name}: Eintrag hinzufügen`, onclick: () => pickSheet(key) }, '+')),
        list.length > 0 && h('ul', {}, list.map(e => h('li', {}, h('button', { class: 'row', onclick: () => entrySheet(key, e) },
          h('span', {}, e.name, e.grams != null && h('small', {}, `${fmt(e.grams, 1)} g`)), h('b', {}, `${fmt(totals(e).kcal)}`))))));
    }),
    moveCard(stepRow?.steps, workouts, move, kgThen, sportIn)];
}
function ring(eaten, goal, left, moved) {
  const R = 84, C = 2 * Math.PI * R, share = Math.min(1, eaten / goal), over = left < 0;
  const arc = h('circle', { class: `arc${over ? ' over' : ''}`, cx: 100, cy: 100, r: R, transform: 'rotate(-90 100 100)', 'stroke-dasharray': `${(share * C).toFixed(1)} ${C.toFixed(1)}` });
  return h('div', { class: 'ringrow' },
    h('div', { class: 'ring' },
      h('svg', { viewBox: '0 0 200 200', role: 'img', 'aria-label': `${fmt(eaten)} von ${fmt(goal)} Kilokalorien gegessen, ${fmt(eaten / goal * 100)} Prozent` },
        h('circle', { class: 'track', cx: 100, cy: 100, r: R }), share > 0 && arc),
      h('p', {}, h('strong', {}, fmt(Math.abs(left))), h('span', {}, over ? 'kcal zu viel' : 'kcal übrig'))),
    h('dl', {}, h('div', {}, h('dt', {}, 'Gegessen'), h('dd', {}, `${fmt(eaten)} kcal`)), h('div', {}, h('dt', {}, 'Tagesziel'), h('dd', {}, `${fmt(goal)} kcal`)),
      h('div', {}, h('dt', {}, moved ? 'davon Bewegung' : 'Anteil'), h('dd', {}, moved ? `+${fmt(moved)} kcal` : `${fmt(eaten / goal * 100)} %`))));
}
function bar(v, max, name, over = false) {
  const fill = h('i'); fill.style.width = `${Math.min(100, max > 0 ? v / max * 100 : 0)}%`;
  return h('div', { class: `bar${over ? ' over' : ''}`, role: 'img', 'aria-label': `${name}: ${fmt(v)} von ${fmt(max)}` }, fill);
}
async function noticeCard() {
  const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent);
  if (iphone && !navigator.standalone && !matchMedia('(display-mode: standalone)').matches)
    return h('aside', { class: 'notice' }, h('b', {}, 'Zuerst auf den Home-Bildschirm legen'),
      h('p', {}, 'Tippe in Safari auf „Teilen“ und dann auf „Zum Home-Bildschirm“. Öffne die App danach nur noch über das Symbol, denn Einträge aus Safari erscheinen dort nicht.'));
  const [last, all] = await Promise.all([db.getSetting('lastBackup'), db.allEntries()]);
  const since = last ?? Math.min(...all.map(e => e.created));
  if (all.length && Date.now() - since > 14 * 864e5)
    return h('aside', { class: 'notice' }, h('b', {}, 'Zeit für eine Sicherung'),
      h('p', {}, last ? `Die letzte ist vom ${shortDate(isoDate(new Date(last)))}.` : 'Du hast noch keine Sicherungsdatei erstellt.'),
      h('button', { class: 'link', onclick: exportBackup }, 'Jetzt sichern'));
  return null;
}

// ---------- Eingabeblätter ----------
function field(label, name, value, unit, attrs = {}) {
  return h('label', { class: 'field' }, h('span', {}, label),
    h('span', { class: 'in' }, h('input', { name, value: value ?? '', inputmode: 'decimal', autocomplete: 'off', ...attrs }), unit && h('em', {}, unit)));
}
const de = n => n == null ? '' : String(Math.round(n * 100) / 100).replace('.', ',');
function openSheet(title, body, onSave, saveLabel = 'Sichern', back) {
  const err = h('p', { class: 'error', role: 'alert' });
  let busy = false;
  const form = h('form', { novalidate: true, onsubmit: async ev => {
    ev.preventDefault();
    if (busy) return;
    busy = true; err.textContent = '';
    try { const m = await onSave(form); if (typeof m === 'string') err.textContent = m; else { sheet.close(); render(); } }
    catch (e) { console.error(e); err.textContent = 'Das konnte nicht gespeichert werden.'; }
    busy = false;
  } },
    h('header', {}, h('button', { type: 'button', class: 'link', onclick: back ?? (() => sheet.close()) }, back ? 'Zurück' : 'Abbrechen'), h('h2', {}, title), h('button', { class: 'link strong' }, saveLabel)),
    h('div', { class: 'body' }, err, body));
  sheet.replaceChildren(form);
  if (!sheet.open) sheet.showModal();
  return form;
}
// Liest ein Zahlenfeld; wirft einen lesbaren Hinweis bei falscher Eingabe.
class Hint extends Error {}
function read(form, name, label, { required = false, max = 5000, min = 0, thousands = false } = {}) {
  const v = parseNum(form.elements[name].value, thousands);
  if (v === null && !required) return null;
  if (v === null || Number.isNaN(v) || v > max || v < min) {
    form.elements[name].focus();
    throw new Hint(v === null ? `Bitte ${label} eintragen.` : `${label}: Bitte eine Zahl von ${fmt(min)} bis ${fmt(max)} eintragen.`);
  }
  return v;
}
const hints = fn => async form => { try { return await fn(form); } catch (e) { if (e instanceof Hint) return e.message; throw e; } };

// ---------- Bewegung ----------
function moveCard(steps, workouts, move, kgThen, sportIn) {
  const stepNote = steps == null ? 'Noch nicht eingetragen' : !kgThen ? 'Für die Kalorien fehlt dein Gewicht' : move.extra ? `${fmt(move.extra)} über deinem Alltag` : `Bis ${fmt(move.included + move.inSport)} schon eingerechnet`;
  return h('section', { class: 'meal' },
    h('div', { class: 'mealhead' }, h('h2', {}, 'Bewegung'), move.total > 0 && h('span', {}, `+${fmt(move.total)} kcal`),
      h('button', { class: 'round add', 'aria-label': 'Training hinzufügen', onclick: () => workoutSheet(kgThen) }, '+')),
    h('ul', {}, h('li', {}, h('button', { class: 'row', onclick: () => stepSheet(steps) }, h('span', {}, steps == null ? 'Schritte' : `${fmt(steps)} Schritte`, h('small', {}, stepNote)), h('b', {}, steps == null ? 'Eintragen' : `+${fmt(move.stepKcal)}`))),
      workouts.map(w => h('li', {}, h('button', { class: 'row', onclick: () => workoutSheet(kgThen, w) }, h('span', {}, SPORTS.find(s => s[0] === w.type)[1], h('small', {}, `${fmt(w.minutes)} Minuten`)), h('b', {}, sportIn ? 'enthalten' : `+${fmt(w.kcal)}`))))),
    sportIn && workouts.length > 0 && h('div', { class: 'foot' }, h('p', { class: 'muted' }, 'Unter „Ich“ ist regelmäßiger Sport schon eingerechnet. Damit er nicht doppelt zählt, erhöht das Training dein Ziel nicht.'),
      h('button', { class: 'link', onclick: () => guard(async () => { await db.setSetting('profile', { ...await db.getSetting('profile'), sport: false }); render(); toast('Training zählt jetzt einzeln'); }) }, 'Training einzeln zählen')));
}
function stepSheet(steps) {
  const date = day;
  const form = openSheet('Schritte', [field('Schritte', 'steps', steps, null, { inputmode: 'numeric' }),
    h('p', { class: 'muted' }, `Schau in der Fitness- oder Health-App nach und trage die Zahl für ${date === today ? 'heute' : shortDate(date)} ein. Du kannst sie jederzeit überschreiben.`)],
  hints(async f => {
    const n = read(f, 'steps', 'Schritte', { max: 150000, thousands: true });
    if (n == null) await db.deleteSteps(date); else await db.putSteps({ date, steps: Math.round(n) });
  }));
  form.elements.steps.focus(); form.elements.steps.select();
}
function workoutSheet(kgThen, w) {
  const date = day; let own = w ? w.kcal !== sportKcal(w.type, w.minutes, kgThen) : false;
  const type = h('select', { name: 'type' }, SPORTS.map(([v, t]) => h('option', { value: v }, t))); type.value = w?.type ?? 'walk';
  const note = h('p', { class: 'muted' });
  const form = openSheet(w ? 'Training ändern' : 'Training', [h('label', { class: 'field wide' }, h('span', {}, 'Sportart'), type),
    field('Dauer', 'minutes', de(w?.minutes), 'min', { inputmode: 'numeric' }), field('Kalorien', 'kcal', de(w?.kcal), 'kcal'), note,
    w && h('button', { type: 'button', class: 'danger', onclick: () => guard(async () => {
      await db.deleteWorkout(w.id); sheet.close(); render();
      toast('Training gelöscht', { label: 'Rückgängig', run: () => guard(async () => { await db.putWorkout(w); render(); }) });
    }) }, 'Training löschen')].filter(Boolean),
  hints(async f => {
    const minutes = read(f, 'minutes', 'Dauer in Minuten', { required: true, min: 1, max: 1440 }), kcal = read(f, 'kcal', 'Kalorien', { required: true, max: 10000, thousands: true });
    await db.putWorkout({ id: w?.id ?? newId(), date: w?.date ?? date, type: type.value, minutes, kcal: Math.round(kcal), created: w?.created ?? Date.now() });
  }));
  const calc = () => {
    const m = parseNum(form.elements.minutes.value), k = m > 0 ? sportKcal(type.value, m, kgThen) : null;
    if (!own) form.elements.kcal.value = k ?? '';
    note.textContent = type.value === 'other' ? 'Trage die verbrauchten Kalorien selbst ein, zum Beispiel die Aktivitätskalorien aus der Fitness-App.'
      : !kgThen ? 'Trage zuerst dein Gewicht ein, dann schätzt die App die Kalorien.' : 'Geschätzt aus Sportart, Dauer und Gewicht. Hast du genauere Aktivitätskalorien aus der Fitness-App, trage sie hier ein.';
  };
  form.elements.kcal.addEventListener('input', () => { own = form.elements.kcal.value.trim() !== ''; });
  form.elements.minutes.addEventListener('input', calc);
  type.addEventListener('change', () => { own = false; calc(); });
  calc();
}

// Historie: entsteht aus den vorhandenen Einträgen, je Lebensmittel zählt der neueste Stand.
let order = 'recent';
async function pickSheet(meal, query = '') {
  const date = day;
  let items = [];
  try { items = history(await db.allEntries()); } catch (e) { console.error(e); }
  let foods = [], timer;
  const added = new Map(), list = h('ul', { class: 'history' }), empty = h('p', { class: 'muted', role: 'status' }), title = h('h2', { class: 'left' }, 'Historie');
  const foodTitle = h('h2', { class: 'left' }, 'Vorschläge'), foodList = h('ul', { class: 'history foods' }), webList = h('ul', { class: 'history foods' }), webNote = h('p', { class: 'muted', role: 'status' });
  const web = h('button', { class: 'secondary', onclick: online }, 'Markenprodukte online suchen');
  const search = h('input', { type: 'search', enterkeyhint: 'search', autocomplete: 'off', autocorrect: 'off', maxlength: 80, placeholder: 'Lebensmittel suchen', 'aria-label': 'Lebensmittel suchen',
    oninput: () => { webList.replaceChildren(); webNote.textContent = ''; web.disabled = false; clearTimeout(timer); timer = setTimeout(draw, 80); }, onkeydown: e => { if (e.key === 'Enter') { draw(); search.blur(); } } });
  loadFoods().then(f => { foods = f; if (search.value) draw(); }).catch(e => { console.error(e); webNote.textContent = 'Die Lebensmittel-Liste konnte nicht geladen werden. Öffne die App bitte neu.'; });
  const seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Sortierung' }, [['recent', 'Zuletzt'], ['often', 'Häufig']].map(([v, t]) =>
    h('button', { type: 'button', 'data-v': v, onclick: () => { order = v; draw(); } }, t)));
  const box = h('div', {},
    h('header', {}, h('span', { class: 'side' }), h('h2', {}, MEALS.find(m => m[0] === meal)[1]), h('button', { class: 'link strong side', onclick: () => sheet.close() }, 'Fertig')),
    h('div', { class: 'body' },
      h('div', { class: 'two' }, h('button', { class: 'primary', onclick: () => scanView(box, c => entrySheet(meal, null, { code: c })) }, 'Barcode scannen'),
        h('button', { class: 'secondary', onclick: () => entrySheet(meal) }, 'Neu eingeben')),
      title, seg, empty, list, foodTitle, foodList, web, webNote, webList));
  box.querySelector('.two').before(search);
  const foodRow = f => {
    const p = f.grams ? ['Portion', f.grams] : portionsFor(f.name)[0];
    return h('li', {}, h('button', { class: 'row', onclick: () => entrySheet(meal, null, { from: { ...f, code: f.code ?? null, grams: p?.[1] ?? 100 }, serving: f.code ? f.grams : null, back: search.value }) },
      h('span', {}, f.name, h('small', {}, `${p ? `${p[0]} ${fmt(p[1])} g: ${fmt(f.base.kcal * p[1] / 100)} kcal · ` : ''}100 g: ${fmt(f.base.kcal)} kcal`)), h('b', { class: 'chev', 'aria-hidden': 'true' }, '›')));
  };
  async function online() {
    const q = search.value.trim();
    web.disabled = true; webNote.textContent = 'Open Food Facts wird durchsucht …';
    try {
      const found = await searchOnline(q);
      if (search.value.trim() !== q) return;
      webNote.textContent = found.length ? 'Markenprodukte von Open Food Facts' : 'Dazu wurde kein Markenprodukt gefunden.';
      webList.replaceChildren(...found.map(foodRow));
    } catch (e) {
      console.warn(e);
      if (search.value.trim() !== q) return;
      webNote.textContent = 'Open Food Facts ist gerade nicht erreichbar. Versuche es gleich noch einmal.'; web.disabled = false;
    }
  }
  function draw() {
    seg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === order)));
    const q = search.value.trim().toLowerCase(), searching = q.length > 1, found = searching ? findFoods(foods, q, 25) : [];
    const hits = items.filter(i => i.e.name.toLowerCase().includes(q)).sort((a, b) => (order === 'often' ? b.count - a.count : 0) || b.e.created - a.e.created).slice(0, searching ? 4 : 60);
    seg.hidden = searching || !items.length; title.hidden = searching ? !hits.length : !items.length;
    foodTitle.hidden = foodList.hidden = !found.length; web.hidden = webNote.hidden = webList.hidden = !searching;
    foodList.replaceChildren(...found.map(foodRow));
    empty.textContent = searching ? (hits.length || found.length || !foods.length ? '' : 'Dazu gibt es keinen Vorschlag. Suche online oder tippe auf „Neu eingeben“.') : items.length ? '' : 'Such nach einem Lebensmittel, scanne einen Barcode oder gib es selbst ein. Danach findest du es hier wieder.';
    list.replaceChildren(...hits.map(({ e }) => {
      const id = added.get(e.id), text = `${e.grams != null ? `${fmt(e.grams, 1)} g · ` : ''}${fmt(totals(e).kcal)} kcal`;
      return h('li', {}, h('button', { class: 'row', 'aria-label': `${e.name}, Menge anpassen`, onclick: () => entrySheet(meal, null, { from: e }) }, h('span', {}, e.name, h('small', {}, text))),
        h('button', { class: `round add${id ? ' done' : ''}`, 'aria-pressed': String(!!id), 'aria-label': id ? `${e.name} wieder entfernen` : `${e.name} direkt eintragen`, onclick: ev => toggle(e, ev.currentTarget) }, id ? '✓' : '+'));
    }));
  }
  async function toggle(e, button) {
    button.disabled = true;
    try {
      const id = added.get(e.id);
      if (id) { await db.deleteEntry(id); added.delete(e.id); }
      else {
        const copy = { ...e, base: { ...e.base }, id: newId(), date, meal, created: Date.now() };
        await db.putEntry(copy); added.set(e.id, copy.id);
      }
      empty.textContent = ''; draw();
    } catch (err) { console.error(err); button.disabled = false; empty.textContent = 'Das konnte nicht gespeichert werden.'; }
  }
  search.value = query;
  sheet.replaceChildren(box); draw();
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
}

async function entrySheet(meal, entry, { from, code: scanned, serving, back = '' } = {}) {
  const date = day, b = entry?.base ?? {};
  let per100 = entry ? entry.grams != null : false;
  let code = entry?.code ?? null;
  const amount = field('Menge', 'grams', de(entry?.grams), 'g'), total = h('p', { class: 'total', 'aria-live': 'polite' });
  const modes = h('div', { class: 'seg', role: 'group', 'aria-label': 'Nährwerte beziehen sich auf' },
    [[false, 'Ganze Portion'], [true, 'Pro 100 g']].map(([v, t]) => h('button', { type: 'button', 'data-v': String(v), onclick: () => { per100 = v; sync(); } }, t)));
  const status = h('p', { class: 'status', role: 'status' });
  // Portion und Anzahl ergeben die Menge; wer Gramm eintippt, überschreibt sie.
  let units = [];
  const unit = h('select', { 'aria-label': 'Portion', onchange: () => { if (unit.value !== '') { count.value = '1'; applyUnit(); } } });
  const count = h('input', { inputmode: 'decimal', autocomplete: 'off', 'aria-label': 'Anzahl', value: '1', oninput: ev => { ev.stopPropagation(); applyUnit(); } });
  const bump = d => () => { if (unit.value === '') unit.value = '0'; count.value = de(Math.max(0.5, (parseNum(count.value) || 0) + d)); applyUnit(); };
  const portion = h('div', { class: 'portion' }, h('label', { class: 'field wide' }, h('span', {}, 'Portion'), unit),
    h('div', { class: 'stepper' }, h('button', { type: 'button', class: 'round add', 'aria-label': 'Weniger', onclick: bump(-0.5) }, '−'), count, h('button', { type: 'button', class: 'round add', 'aria-label': 'Mehr', onclick: bump(0.5) }, '+')));
  function applyUnit() {
    const n = parseNum(count.value);
    if (unit.value === '' || !(n > 0)) return;
    form.elements.grams.value = de(units[unit.value][1] * n); sync();
  }
  function setUnits() {
    units = [...(serving ? [['Portion laut Packung', serving]] : []), ...portionsFor(form.elements.name.value), ['100 Gramm', 100]];
    unit.replaceChildren(...units.map(([t, g], i) => h('option', { value: i }, g === 100 && t === '100 Gramm' ? t : `${t} (${fmt(g)} g)`)), h('option', { value: '' }, 'Gramm frei eingeben'));
    const g = parseNum(form.elements.grams.value), i = g > 0 ? units.findIndex(u => g / u[1] <= 10 && Number.isInteger(g / u[1] * 2)) : -1;
    unit.value = i < 0 ? '' : String(i); count.value = i < 0 ? '1' : de(g / units[i][1]);
  }
  const body = [
    status,
    h('label', { class: 'field wide' }, h('span', {}, 'Lebensmittel'), h('input', { name: 'name', value: entry?.name ?? '', autocomplete: 'off', maxlength: 120, placeholder: 'z. B. Haferflocken' })),
    h('p', { class: 'label' }, 'Nährwerte gelten für'), modes, portion, amount, total,
    field('Kalorien', 'kcal', de(b.kcal), 'kcal'), field('Eiweiß', 'protein', de(b.protein), 'g', { placeholder: 'optional' }),
    field('Kohlenhydrate', 'carbs', de(b.carbs), 'g', { placeholder: 'optional' }), field('Fett', 'fat', de(b.fat), 'g', { placeholder: 'optional' }),
    entry && h('button', { type: 'button', class: 'danger', onclick: () => guard(async () => {
      await db.deleteEntry(entry.id); sheet.close(); render();
      toast(`„${entry.name}“ gelöscht`, { label: 'Rückgängig', run: () => guard(async () => { await db.putEntry(entry); render(); }) });
    }) }, 'Eintrag löschen')].filter(Boolean);
  const form = openSheet(entry ? 'Eintrag ändern' : MEALS.find(m => m[0] === meal)[1], body, hints(async f => {
    const name = f.elements.name.value.trim();
    if (!name) { f.elements.name.focus(); return 'Bitte das Lebensmittel eintragen.'; }
    const grams = per100 ? read(f, 'grams', 'Menge', { required: true, min: 0.1 }) : null;
    const base = { kcal: read(f, 'kcal', 'Kalorien', { required: true, thousands: true }), protein: read(f, 'protein', 'Eiweiß', { max: 1000 }), carbs: read(f, 'carbs', 'Kohlenhydrate', { max: 1000 }), fat: read(f, 'fat', 'Fett', { max: 1000 }) };
    await db.putEntry({ id: entry?.id ?? newId(), date: entry?.date ?? date, meal, name, grams, base, code, created: entry?.created ?? Date.now() });
    navigator.storage?.persist?.().catch(() => {});
  }), 'Sichern', entry ? undefined : () => pickSheet(meal, back));
  function sync() {
    modes.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === String(per100)));
    amount.hidden = portion.hidden = !per100;
    const g = parseNum(form.elements.grams.value), k = parseNum(form.elements.kcal.value, true);
    total.textContent = per100 && g > 0 && k >= 0 && k !== null ? `Ergibt ${fmt(k * g / 100)} kcal` : '';
  }
  form.addEventListener('input', sync); sync(); setUnits(); sheet.scrollTop = 0;
  form.elements.grams.addEventListener('input', () => { unit.value = ''; count.value = '1'; });
  form.elements.name.addEventListener('change', setUnits);
  if (from) fill(from, from.grams != null);
  if (scanned) useCode(scanned);
  function fill(e, by100) {
    form.elements.name.value = e.name; per100 = by100; form.elements.grams.value = de(e.grams); code = e.code ?? null;
    for (const n of ['kcal', 'protein', 'carbs', 'fat']) form.elements[n].value = de(e.base[n]);
    sync(); setUnits();
  }
  async function useCode(c) {
    // Schon einmal eingetragen: eigene Werte nehmen, ohne Anfrage ins Internet.
    let own;
    try { own = history(await db.allEntries(), e => e.code)?.find(i => i.e.code === c)?.e; } catch (e) { console.error(e); }
    if (!form.isConnected) return;
    if (own) { fill(own, own.grams != null); status.textContent = 'Aus deinen Einträgen übernommen.'; return; }
    status.textContent = 'Produkt wird gesucht …';
    let p;
    try { p = await lookup(c); } catch (e) {
      console.warn(e);
      if (form.isConnected) status.textContent = 'Open Food Facts ist gerade nicht erreichbar. Du kannst die Werte von der Packung eintragen.';
      return;
    }
    if (!form.isConnected) return;
    serving = p?.grams ?? null;
    fill(p ?? { name: '', grams: null, base: {}, code: c }, true);
    status.textContent = !p ? `Der Barcode ${c} ist nicht in der Datenbank. Trage die Werte von der Packung ein, dann kennt die App ihn beim nächsten Mal.`
      : p.base.kcal == null ? 'Gefunden, aber ohne Kalorien. Bitte von der Packung ergänzen.'
        : 'Gefunden bei Open Food Facts. Vergleiche die Werte kurz mit der Packung.';
    form.elements[!p || !p.name ? 'name' : 'grams'].focus();
  }
}

function scanView(form, onCode) {
  const video = h('video', { playsinline: true, muted: true, autoplay: true }), msg = h('p', { role: 'status' }, 'Halte den Barcode ins Bild.');
  video.muted = true;
  const input = h('input', { inputmode: 'numeric', autocomplete: 'off', maxlength: 14, 'aria-label': 'Barcode-Nummer', placeholder: 'Nummer eintippen' });
  const done = c => { close(); onCode(c); };
  const typed = () => { const c = input.value.replace(/\s/g, ''); if (validCode(c)) done(c); else msg.textContent = 'Diese Nummer stimmt nicht. Bitte alle Ziffern unter dem Barcode prüfen.'; };
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); typed(); } });
  const box = h('div', { class: 'scan' }, h('div', { class: 'cam' }, video, h('i')), msg,
    h('div', { class: 'typed' }, input, h('button', { type: 'button', class: 'secondary', onclick: typed }, 'Suchen')),
    h('button', { type: 'button', class: 'secondary', onclick: () => close() }, 'Scanner schließen'));
  form.hidden = true; sheet.append(box);
  const stop = startScan(video, done, e => {
    console.warn(e);
    box.querySelector('.cam').hidden = true;
    msg.textContent = e.name === 'NotAllowedError' ? 'Die App darf die Kamera nicht nutzen. Schließe den Scanner und versuche es noch einmal, dann fragt das iPhone erneut. Oder tippe die Nummer ein.' : 'Die Kamera lässt sich nicht starten. Du kannst die Nummer eintippen.';
  });
  const away = () => { if (document.hidden) close(); };
  document.addEventListener('visibilitychange', away); sheet.addEventListener('close', close);
  function close() { stop(); document.removeEventListener('visibilitychange', away); sheet.removeEventListener('close', close); box.remove(); form.hidden = false; }
}

async function goalSheet() {
  const g = (await load()).goals ?? {};
  openSheet('Tagesziel', [field('Kalorien', 'kcal', de(g.kcal), 'kcal'),
    ...[['protein', 'Eiweiß'], ['carbs', 'Kohlenhydrate'], ['fat', 'Fett']].map(([k, n]) => field(n, k, de(g[k]), 'g', { placeholder: 'optional' }))],
  hints(async f => {
    const kcal = read(f, 'kcal', 'Kalorien', { required: true, min: 1, max: 20000, thousands: true });
    await db.setSetting('goals', { kcal, auto: g.auto === true && kcal === g.kcal, protein: read(f, 'protein', 'Eiweiß', { max: 1000 }), carbs: read(f, 'carbs', 'Kohlenhydrate', { max: 1000 }), fat: read(f, 'fat', 'Fett', { max: 1000 }) });
  }));
}

// ---------- Gewicht ----------
async function weightView() {
  const { weights: all, profile, calc, goals } = await load(), last = all.at(-1);
  const shown = range ? all.filter(w => w.date >= addDays(today, -range)) : all;
  const diff = shown.length > 1 ? shown.at(-1).kg - shown[0].kg : null;
  return [h('header', { class: 'pagehead' }, h('h1', {}, 'Gewicht')),
    h('section', { class: 'summary' },
      last ? [h('p', { class: 'hero' }, h('strong', {}, kg(last.kg)), ' kg'), h('p', { class: 'muted' }, `Gewogen am ${shortDate(last.date)}`)]
        : h('p', { class: 'muted' }, 'Trage dein erstes Gewicht ein. Ab zwei Einträgen siehst du hier den Verlauf.'),
      h('button', { class: 'primary', onclick: () => weightSheet(last) }, 'Gewicht eintragen')),
    meCard(profile, calc, goals),
    all.length > 1 && h('section', { class: 'summary' },
      h('div', { class: 'seg', role: 'group', 'aria-label': 'Zeitraum' }, [[30, '30 Tage'], [90, '90 Tage'], [365, '1 Jahr'], [0, 'Alle']].map(([v, t]) =>
        h('button', { 'aria-pressed': String(range === v), onclick: () => { range = v; render(); } }, t))),
      shown.length > 1 ? chart(shown, diff) : h('p', { class: 'muted' }, 'In diesem Zeitraum gibt es weniger als zwei Einträge.')),
    all.length > 0 && h('section', { class: 'meal' }, h('div', { class: 'mealhead' }, h('h2', {}, 'Alle Einträge')),
      h('ul', {}, all.toReversed().map(w => h('li', {}, h('button', { class: 'row', onclick: () => weightSheet(w, true) }, h('span', {}, shortDate(w.date)), h('b', {}, `${kg(w.kg)} kg`))))))];
}
function meCard(p, calc, goals) {
  if (!p) return h('section', { class: 'summary' }, h('h2', {}, 'Ich'),
    h('p', {}, 'Trage Größe, Geschlecht und Alltag ein. Die App berechnet daraus deinen Kalorienbedarf für „Tag“.'),
    h('button', { class: 'primary', onclick: profileSheet }, 'Angaben eintragen'));
  const row = (k, v) => h('div', {}, h('dt', {}, k), h('dd', {}, v));
  return h('section', { class: 'summary' }, h('h2', {}, 'Ich'),
    h('dl', {}, row('Alter', `${ageOn(p.birth, today)} Jahre`), row('Größe', `${fmt(p.height, 1)} cm`), row('Geschlecht', p.sex === 'm' ? 'Männlich' : 'Weiblich'),
      row('Alltag', `${ACTIVITY.find(a => a[0] === p.pal)[1]}${p.sport ? ', plus Sport' : ''}`),
      calc && [row('Ruheumsatz', `${fmt(calc.rest)} kcal`), row('Bedarf pro Tag', `${fmt(calc.need)} kcal`), row(p.aim === 'lose' ? 'Ziel: abnehmen' : 'Ziel: Gewicht halten', `${fmt(calc.goal)} kcal`)]),
    calc?.note === 'underweight' && h('p', {}, 'Dein Gewicht liegt unter dem Normalbereich (BMI unter 18,5). Die App rechnet deshalb ohne Abzug. Sprich vor dem Abnehmen mit deiner Ärztin oder deinem Arzt.'),
    calc?.note === 'floor' && h('p', {}, 'Der Abzug ist verkleinert, damit das Ziel nicht unter deinem Ruheumsatz liegt.'),
    calc && !goals?.auto && h('button', { class: 'secondary', onclick: () => guard(async () => { await db.setSetting('goals', { ...goals, kcal: calc.goal, auto: true }); render(); }) }, `${fmt(calc.goal)} kcal als Tagesziel nehmen`),
    calc && h('p', { class: 'muted' }, goals?.auto ? 'Dein Tagesziel passt sich an, sobald du ein neues Gewicht einträgst. Die Werte sind Schätzungen und gelten nicht in Schwangerschaft, Stillzeit oder bei Krankheit.' : `Für „Tag“ gilt dein selbst gesetztes Ziel${goals ? ` von ${fmt(goals.kcal)} kcal` : ''}.`),
    h('button', { class: 'secondary', onclick: profileSheet }, 'Angaben ändern'));
}
async function profileSheet() {
  const { profile: p, weights, goals } = await load(), last = weights.at(-1);
  const select = (label, name, value, options) => {
    const s = h('select', { name }, options.map(([v, t]) => h('option', { value: v }, t)));
    s.value = value ?? '';
    return h('label', { class: 'field wide' }, h('span', {}, label), s);
  };
  const sport = h('input', { type: 'checkbox', name: 'sport' }); sport.checked = p?.sport ?? false;
  openSheet('Ich', [
    field('Aktuelles Gewicht', 'kg', de(last?.kg), 'kg'), field('Größe', 'height', de(p?.height), 'cm'),
    field('Geburtsdatum', 'birth', p?.birth, null, { type: 'date', max: today, inputmode: null }),
    select('Geschlecht (für die Formel)', 'sex', p?.sex, [['', 'Bitte wählen'], ['w', 'Weiblich'], ['m', 'Männlich']]),
    select('Alltag und Beruf', 'pal', p?.pal, [['', 'Bitte wählen'], ...ACTIVITY]),
    h('label', { class: 'field' }, h('span', {}, 'Sport an 4 bis 5 Tagen pro Woche fest einrechnen (nur ankreuzen, wenn du Trainings nicht einzeln einträgst)'), sport),
    select('Ziel', 'aim', p?.aim ?? 'keep', [['keep', 'Gewicht halten'], ['lose', 'Abnehmen (500 kcal weniger pro Tag)']])],
  hints(async f => {
    const kgNow = read(f, 'kg', 'Gewicht', { required: true, min: 20, max: 500 }), height = read(f, 'height', 'Größe in cm', { required: true, min: 100, max: 250 });
    const birth = f.elements.birth.value, sex = f.elements.sex.value, pal = Number(f.elements.pal.value);
    if (!validDate(birth) || birth > today || ageOn(birth, today) > 120) return 'Bitte dein Geburtsdatum eintragen.';
    if (ageOn(birth, today) < 18) return 'Die Formel gilt nur für Erwachsene ab 18 Jahren.';
    if (!sex) return 'Bitte das Geschlecht für die Formel wählen.';
    if (!pal) return 'Bitte Alltag und Beruf wählen.';
    const profile = { birth, height, sex, pal, sport: f.elements.sport.checked, aim: f.elements.aim.value };
    const calc = energy(profile, kgNow, today);
    await db.saveProfile(profile, { protein: null, carbs: null, fat: null, ...goals, kcal: calc.goal, auto: true }, kgNow !== last?.kg ? { date: today, kg: kgNow } : null);
    navigator.storage?.persist?.().catch(() => {});
    toast(`Tagesziel: ${fmt(calc.goal)} kcal`);
  }));
}
function chart(ws, diff) {
  const W = 340, H = 190, L = 34, R = 12, T = 10, B = 24;
  const xs = ws.map(w => +toDate(w.date)), ys = ws.map(w => w.kg), ticks = niceTicks(Math.min(...ys), Math.max(...ys));
  const lo = ticks[0], hi = ticks.at(-1);
  const X = t => L + (t - xs[0]) / (xs.at(-1) - xs[0]) * (W - L - R), Y = v => T + (hi - v) / (hi - lo) * (H - T - B);
  const idle = `${diff > 0 ? '+' : diff < 0 ? '−' : '±'}${kg(Math.abs(diff))} kg seit ${shortDate(ws[0].date)}`;
  const out = h('p', { class: 'muted readout' }, idle);
  const cross = h('line', { class: 'cross', y1: T, y2: H - B, visibility: 'hidden' }), dot = h('circle', { class: 'dot', r: 4.5, cx: X(xs.at(-1)), cy: Y(ys.at(-1)) });
  const svg = h('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Gewichtsverlauf, ${idle}. Alle Werte stehen in der Liste darunter.` },
    ticks.map(t => h('g', {}, h('line', { class: 'grid', x1: L, x2: W - R, y1: Y(t), y2: Y(t) }), h('text', { x: L - 6, y: Y(t) + 4, 'text-anchor': 'end' }, fmt(t, 1)))),
    h('text', { x: L, y: H - 5 }, shortDate(ws[0].date)), h('text', { x: W - R, y: H - 5, 'text-anchor': 'end' }, shortDate(ws.at(-1).date)),
    cross, h('path', { class: 'series', d: ws.map((w, i) => `${i ? 'L' : 'M'}${X(xs[i]).toFixed(1)} ${Y(w.kg).toFixed(1)}`).join('') }), dot);
  const move = e => {
    const r = svg.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * W;
    const i = xs.reduce((b, x, j) => Math.abs(X(x) - px) < Math.abs(X(xs[b]) - px) ? j : b, 0);
    for (const [k, v] of [['x1', X(xs[i])], ['x2', X(xs[i])], ['visibility', 'visible']]) cross.setAttribute(k, v);
    dot.setAttribute('cx', X(xs[i])); dot.setAttribute('cy', Y(ys[i]));
    out.textContent = `${kg(ys[i])} kg am ${shortDate(ws[i].date)}`;
  };
  const reset = () => { cross.setAttribute('visibility', 'hidden'); dot.setAttribute('cx', X(xs.at(-1))); dot.setAttribute('cy', Y(ys.at(-1))); out.textContent = idle; };
  svg.addEventListener('pointermove', move); svg.addEventListener('pointerdown', move);
  svg.addEventListener('pointerleave', reset); svg.addEventListener('pointercancel', reset);
  return h('div', { class: 'chart' }, out, svg);
}
function weightSheet(w, edit = false) {
  openSheet(edit ? 'Gewicht ändern' : 'Gewicht eintragen', [
    field('Gewicht', 'kg', edit ? de(w.kg) : '', 'kg', { placeholder: w ? de(w.kg) : '' }),
    field('Datum', 'date', edit ? w.date : today, null, { type: 'date', max: today, inputmode: null }),
    edit && h('button', { type: 'button', class: 'danger', onclick: () => guard(async () => {
      await db.deleteWeight(w.date); sheet.close(); render();
      toast('Gewicht gelöscht', { label: 'Rückgängig', run: () => guard(async () => { await db.putWeight(w); render(); }) });
    }) }, 'Eintrag löschen')].filter(Boolean),
  hints(async f => {
    const v = read(f, 'kg', 'Gewicht', { required: true, min: 20, max: 500 }), date = f.elements.date.value;
    if (!date || date > today) return 'Bitte ein Datum wählen, das nicht in der Zukunft liegt.';
    await db.putWeight({ date, kg: v });
    if (edit && date !== w.date) await db.deleteWeight(w.date);
    navigator.storage?.persist?.().catch(() => {});
  }));
}

// ---------- Einstellungen und Sicherung ----------
async function settingsView() {
  const [{ goals }, last, persisted] = await Promise.all([load(), db.getSetting('lastBackup'), navigator.storage?.persisted?.() ?? false]);
  const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: e => { const f = e.target.files[0]; e.target.value = ''; if (f) importBackup(f); } });
  return [h('header', { class: 'pagehead' }, h('h1', {}, 'Einstellungen')),
    h('section', { class: 'summary' }, h('h2', {}, 'Tagesziel'), h('p', {}, goals ? `${fmt(goals.kcal)} kcal pro Tag${goals.auto ? ', berechnet aus „Ich“' : ''}` : 'Noch nicht festgelegt'),
      h('button', { class: 'secondary', onclick: goalSheet }, goals ? 'Ziel ändern' : 'Ziel festlegen')),
    h('section', { class: 'summary' }, h('h2', {}, 'Sicherung'),
      h('p', {}, 'Die Datei enthält alle Mahlzeiten, Schritte und Trainings, dein Gewicht und deine Angaben unter „Ich“. Lege sie dort ab, wo nur du Zugriff hast.'),
      h('p', { class: 'muted' }, last ? `Letzte Sicherung: ${shortDate(isoDate(new Date(last)))}` : 'Noch keine Sicherung erstellt'),
      h('button', { class: 'primary', onclick: exportBackup }, 'Sicherungsdatei erstellen'),
      h('button', { class: 'secondary', onclick: () => file.click() }, 'Sicherung einspielen'), file),
    h('section', { class: 'summary' }, h('h2', {}, 'Deine Daten'),
      h('p', {}, 'Deine Einträge liegen nur auf diesem Gerät. Die App hat kein Konto, keine Werbung und keine Auswertung.'),
      h('p', {}, 'Die Vorschläge beim Suchen kommen aus der App selbst. Nur bei einem neuen Barcode oder wenn du auf „Markenprodukte online suchen“ tippst, fragt sie Open Food Facts. Dorthin gehen die Barcode-Nummer oder dein Suchwort und technisch bedingt deine IP-Adresse. Das Kamerabild bleibt auf dem Gerät.'),
      h('p', { class: 'muted' }, persisted ? 'Der Speicher ist vor automatischem Aufräumen geschützt.' : 'Das Gerät kann den Speicher bei Platzmangel aufräumen. Sichere deshalb regelmäßig.'),
      h('p', { class: 'muted' }, 'Lebensmittel: Max Rubner-Institut (2025), ', h('a', { href: 'https://blsdb.de', target: '_blank', rel: 'noopener noreferrer' }, 'Bundeslebensmittelschlüssel (BLS) 4.0'), ', DOI 10.25826/Data20251217-134202-0, Lizenz ', h('a', { href: 'https://creativecommons.org/licenses/by/4.0/deed.de', target: '_blank', rel: 'noopener noreferrer' }, 'CC BY 4.0'), '. Gekürzt, gerundet und teils umbenannt. Portionsgrößen sind Richtwerte. Markenprodukte: ', h('a', { href: 'https://world.openfoodfacts.org', target: '_blank', rel: 'noopener noreferrer' }, 'Open Food Facts'), ', Lizenz ODbL. Barcode-Leser: zxing-wasm (MIT) mit ZXing-C++ (Apache 2.0).'))];
}
async function exportBackup() {
  try {
    const [entries, weights, steps, workouts, goals, profile] = await Promise.all([db.allEntries(), db.allWeights(), db.allSteps(), db.allWorkouts(), db.getSetting('goals'), db.getSetting('profile')]);
    const file = new File([JSON.stringify({ app: 'kalorien', version: 1, created: new Date().toISOString(), goals: goals ?? null, profile: profile ?? null, entries, weights, steps, workouts })], `kalorien-sicherung-${isoDate()}.json`, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
    else {
      const url = URL.createObjectURL(file);
      h('a', { href: url, download: file.name }).click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    }
    await db.setSetting('lastBackup', Date.now());
    toast('Sicherungsdatei erstellt'); render();
  } catch (e) { if (e.name !== 'AbortError') { console.error(e); toast('Die Sicherung hat nicht geklappt.'); } }
}
async function importBackup(file) {
  let data;
  try { data = checkBackup(JSON.parse(await file.text())); }
  catch (e) { return toast(e instanceof SyntaxError ? 'Die Datei ist nicht lesbar.' : e.message); }
  const [e, w, t] = await Promise.all([db.allEntries(), db.allWeights(), db.allWorkouts()]);
  const n = (x, one, many) => `${fmt(x)} ${x === 1 ? one : many}`;
  openSheet('Sicherung', [h('p', {}, `Die Datei enthält ${n(data.entries.length, 'Mahlzeit', 'Mahlzeiten')}, ${n(data.workouts.length, 'Training', 'Trainings')} und ${n(data.weights.length, 'Gewichtswert', 'Gewichtswerte')}.`),
    h('p', {}, `Sie ersetzt alles, was jetzt in der App steht: ${n(e.length, 'Mahlzeit', 'Mahlzeiten')}, ${n(t.length, 'Training', 'Trainings')} und ${n(w.length, 'Gewichtswert', 'Gewichtswerte')}.`)],
  async () => { await db.replaceAll(data); toast('Sicherung eingespielt'); }, 'Ersetzen');
}

// ---------- Start ----------
$('#tabs').addEventListener('click', e => { const t = e.target.closest('button')?.dataset.tab; if (t) { tab = t; scrollTo(0, 0); render(); } });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  navigator.serviceWorker?.getRegistration().then(r => r?.update()).catch(() => {});
  if (isoDate() === today) return;
  if (day === today) day = isoDate();
  today = isoDate(); if (!sheet.open) render();
});
sheet.addEventListener('close', () => render());
// Neue Version sofort zeigen, aber nie während einer Eingabe.
if (navigator.serviceWorker?.controller) navigator.serviceWorker.addEventListener('controllerchange', () => {
  const go = () => location.reload();
  if (sheet.open) sheet.addEventListener('close', () => setTimeout(go, 500), { once: true }); else go();
}, { once: true });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.error);
render();
