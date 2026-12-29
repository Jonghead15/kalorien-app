import test from 'node:test'; import a from 'node:assert/strict';
import * as c from '../core.js'; import * as s from '../scan.js';
test('Zahlen', () => { a.equal(c.parseNum('82,5'), 82.5); a.equal(c.parseNum('82.5'), 82.5); a.equal(c.parseNum('1.200', true), 1200); a.equal(c.parseNum('1.200,5'), 1200.5); a.equal(c.parseNum(''), null); for (const x of ['abc', '-5', '1,2,3']) a.ok(Number.isNaN(c.parseNum(x)), x); });
test('Datum über Zeitumstellung und Schaltjahr', () => { a.equal(c.addDays('2026-03-28', 2), '2026-03-30'); a.equal(c.addDays('2026-10-24', 2), '2026-10-26'); a.equal(c.addDays('2028-02-28', 1), '2028-02-29'); a.equal(c.validDate('2026-02-30'), false); });
test('Summen', () => { const s = c.sum([{ grams: 60, base: { kcal: 370, protein: 13, carbs: null, fat: 7 } }, { grams: null, base: { kcal: 100, protein: null, carbs: 5, fat: null } }]); a.equal(s.kcal, 322); a.equal(s.carbs, 5); });
test('Sicherung prüfen', () => { a.throws(() => c.checkBackup({})); a.throws(() => c.checkBackup({ app: 'kalorien', version: 1, entries: [{ id: 'x' }], weights: [] })); });
test('Achse', () => { const t = c.niceTicks(82.1, 84.6); a.ok(t[0] <= 82.1 && t.at(-1) >= 84.6); a.ok(c.niceTicks(80, 80).length >= 2); });
test('Kalorienbedarf', () => {
  const p = { birth: '1986-12-30', height: 180, sex: 'm', pal: 1.45, sport: false, aim: 'keep' }, d = '2026-12-29';
  a.equal(c.ageOn(p.birth, d), 39);
  a.deepEqual(c.energy(p, 80, d), { rest: 1740, need: 2520, goal: 2520, note: null }); // 800+1125-195+5=1735
  a.equal(c.energy({ ...p, sport: true }, 80, d).need, 3040);
  a.equal(c.energy({ ...p, sex: 'w' }, 80, d).rest, 1570);
  a.equal(c.energy({ ...p, aim: 'lose' }, 80, d).goal, 2020);
  a.equal(c.energy({ ...p, aim: 'lose', pal: 1.25 }, 80, d).note, 'floor');
  a.equal(c.energy({ ...p, aim: 'lose' }, 55, d).note, 'underweight');
  a.equal(c.energy({ ...p, birth: '2010-01-01' }, 80, d), null); a.equal(c.energy(p, undefined, d), null);
  const f = { app: 'kalorien', version: 1, entries: [], weights: [] };
  a.equal(c.checkBackup(f).profile, null); a.deepEqual(c.checkBackup({ ...f, profile: p }).profile, p);
  a.throws(() => c.checkBackup({ ...f, profile: { ...p, pal: 9 } }));
});
test('Barcode-Prüfziffer', () => { for (const x of ['3017620422003', '96385074', '036000291452']) a.ok(s.validCode(x), x); for (const x of ['3017620422004', '123', '', 'abc']) a.ok(!s.validCode(x), x); });
test('Produktdaten', () => {
  const p = s.toProduct('1', { product_name: 'Creme', brands: 'Marke, X', serving_quantity: '15', nutriments: { 'energy-kcal_100g': 539, proteins_100g: '6.3', carbohydrates_100g: 57.5, fat_100g: 300 } });
  a.deepEqual(p, { code: '1', name: 'Creme (Marke)', grams: 15, base: { kcal: 539, protein: 6.3, carbs: 57.5, fat: null } });
  a.equal(s.toProduct('1', { nutriments: { energy_100g: 418.4 } }).base.kcal, 100);
  a.deepEqual(s.toProduct('1', {}).base, { kcal: null, protein: null, carbs: null, fat: null });
});
test('Historie', () => {
  const e = (id, name, created, code) => ({ id, name, created, code }), x = [e('1', 'Skyr', 1), e('2', 'Brot', 5, '96385074'), e('3', 'skyr ', 9)];
  a.deepEqual(c.history(x).map(i => [i.e.id, i.count]), [['3', 2], ['2', 1]]); a.deepEqual(c.history(x, i => i.code).map(i => i.e.id), ['2']);
});
test('Bewegung', () => {
  a.equal(c.sportKcal('run', 30, 80), 260); a.equal(c.sportKcal('other', 30, 80), null); a.equal(c.sportKcal('run', 30, undefined), null);
  const p = { pal: 1.45 }, run = { type: 'run', minutes: 30, kcal: 260 };
  a.equal(c.movement(11000, [], 80, p, false).total, 160); a.equal(c.movement(4000, [], 80, p, false).total, 0);
  const m = c.movement(11000, [run], 80, p, false); a.equal(m.extra, 1200); a.equal(m.total, 292); // Laufschritte zählen nicht doppelt
  a.equal(c.movement(11000, [run], 80, p, true).total, 32); a.equal(c.movement(null, [], undefined, null, false).total, 0);
  for (const [x, y] of [['8421', 8421], ['8.421', 8421], ['8421,0', 8421], ['8421.0', 8421], ['12.345,67', 12345], ['8421.33333', 8421], [' 0 ', 0], ['Hallo', null], ['', null], ['999999', null]]) a.equal(c.parseSteps(x), y, x);
  const f = { app: 'kalorien', version: 1, entries: [], weights: [] };
  a.deepEqual(c.checkBackup(f).workouts, []); a.throws(() => c.checkBackup({ ...f, steps: 'x' })); a.throws(() => c.checkBackup({ ...f, workouts: [{}] }));
});
