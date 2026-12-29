import test from 'node:test'; import a from 'node:assert/strict';
import * as c from '../core.js';
test('Zahlen', () => { a.equal(c.parseNum('82,5'), 82.5); a.equal(c.parseNum('82.5'), 82.5); a.equal(c.parseNum('1.200', true), 1200); a.equal(c.parseNum('1.200,5'), 1200.5); a.equal(c.parseNum(''), null); for (const x of ['abc', '-5', '1,2,3']) a.ok(Number.isNaN(c.parseNum(x)), x); });
test('Datum über Zeitumstellung und Schaltjahr', () => { a.equal(c.addDays('2026-03-28', 2), '2026-03-30'); a.equal(c.addDays('2026-10-24', 2), '2026-10-26'); a.equal(c.addDays('2028-02-28', 1), '2028-02-29'); a.equal(c.validDate('2026-02-30'), false); });
test('Summen', () => { const s = c.sum([{ grams: 60, base: { kcal: 370, protein: 13, carbs: null, fat: 7 } }, { grams: null, base: { kcal: 100, protein: null, carbs: 5, fat: null } }]); a.equal(s.kcal, 322); a.equal(s.carbs, 5); });
test('Sicherung prüfen', () => { a.throws(() => c.checkBackup({})); a.throws(() => c.checkBackup({ app: 'kalorien', version: 1, entries: [{ id: 'x' }], weights: [] })); });
test('Achse', () => { const t = c.niceTicks(82.1, 84.6); a.ok(t[0] <= 82.1 && t.at(-1) >= 84.6); a.ok(c.niceTicks(80, 80).length >= 2); });
