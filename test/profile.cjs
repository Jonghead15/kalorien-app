// Update von der alten Version (OLD) auf die neue (NEW) mit vorhandenen Daten, danach "Ich".
const { chromium, devices } = require(process.env.PW), a = require('assert'), http = require('http'), fs = require('fs'), path = require('path');
let root = process.env.OLD; const T = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => { let f = q.url.split('?')[0]; if (f === '/') f = '/index.html';
  fs.readFile(path.join(root, path.normalize(f)), (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(f)] || 'text/plain' }); r.end(b); }); }).listen(8124);
(async () => {
  const b = await chromium.launch(), { defaultBrowserType, ...ip } = devices['iPhone 13'];
  const p = await (await b.newContext({ ...ip, userAgent: undefined, locale: 'de-DE', timezoneId: 'Europe/Berlin' })).newPage(), errs = [];
  p.setDefaultTimeout(10000); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  const save = async () => { await p.click('dialog header .strong'); await p.waitForSelector('dialog', { state: 'hidden' }); };
  await p.goto('http://localhost:8124/'); await p.waitForFunction(() => navigator.serviceWorker.controller);
  await p.click('text=Tagesziel festlegen'); await p.fill('[name=kcal]', '2100'); await p.fill('[name=protein]', '120'); await save();
  await p.click('[aria-label^="Mittag"]'); await p.fill('[name=name]', 'Suppe'); await p.fill('[name=kcal]', '400'); await save(); await p.waitForSelector('text=1.700');
  root = process.env.NEW; await p.reload(); for (let i = 0; await p.evaluate(async () => (await caches.keys()).join()) !== process.env.CACHE; i++) { a.ok(i < 40, 'Update kam nicht an'); await p.waitForTimeout(200); } await p.reload();
  await p.waitForSelector('text=1.700'); console.log('update behält daten');
  await p.click('nav >> text=Gewicht'); await p.click('text=Angaben eintragen');
  await p.fill('[name=kg]', '80'); await p.fill('[name=height]', '180'); await p.click('dialog header .strong');
  a.match(await p.textContent('dialog .error'), /Geburtsdatum/);
  await p.fill('[name=birth]', '1986-01-15'); await p.selectOption('[name=sex]', 'm'); await p.selectOption('[name=pal]', '1.45'); await p.selectOption('[name=aim]', 'lose');
  await p.screenshot({ path: '/tmp/p-form.png' }); await save();
  await p.waitForSelector('dd >> text=2.010 kcal'); await p.waitForTimeout(3300); await p.screenshot({ path: '/tmp/p-ich.png', fullPage: true });
  await p.click('nav >> text=Tag'); await p.waitForSelector('text=1.610'); await p.waitForSelector('text=Ziel 120 g');
  await p.click('nav >> text=Gewicht'); await p.click('text=Gewicht eintragen'); await p.fill('[name=kg]', '78'); await save();
  await p.waitForSelector('dd >> text=1.980 kcal');
  await p.click('nav >> text=Einstellungen'); await p.click('text=Ziel ändern'); await p.fill('[name=kcal]', '1900'); await save();
  await p.click('nav >> text=Gewicht'); await p.click('text=1.980 kcal als Tagesziel nehmen'); await p.click('nav >> text=Tag'); await p.waitForSelector('text=1.580');
  await p.click('text=Noch nicht eingetragen'); await p.screenshot({ path: '/tmp/m-steps.png' });
  a.equal(await p.getAttribute('dialog a.primary', 'href'), 'shortcuts://run-shortcut?name=Kalorien%20Schritte');
  await p.evaluate(() => { navigator.clipboard.readText = async () => '11.000'; }); await p.click('text=2. Einfügen'); a.equal(await p.inputValue('[name=steps]'), '11000'); await save();
  await p.waitForSelector('text=1.736'); // 78 kg: 6000 Schritte über Alltag = 156 kcal
  await p.click('[aria-label="Training hinzufügen"]'); await p.selectOption('[name=type]', 'gym'); await p.fill('[name=minutes]', '60'); a.equal(await p.inputValue('[name=kcal]'), '195'); await p.screenshot({ path: '/tmp/m-sport.png' }); await save();
  await p.waitForSelector('text=1.931'); await p.waitForSelector('text=+351 kcal'); await p.screenshot({ path: '/tmp/m-day.png' }); await p.locator('.row >> text=Krafttraining').scrollIntoViewIfNeeded(); await p.screenshot({ path: '/tmp/m-move.png' });
  await p.click('nav >> text=Gewicht'); await p.click('text=Angaben ändern'); await p.check('[name=sport]'); await save(); await p.click('nav >> text=Tag'); await p.waitForSelector('text=enthalten'); await p.click('text=Training einzeln zählen'); await p.waitForSelector('text=1.931');
  await p.click('.row >> text=Krafttraining'); await p.fill('[name=kcal]', '300'); await save(); await p.waitForSelector('text=2.036');
  await p.click('.row >> text=Krafttraining'); await p.click('text=Training löschen'); await p.waitForSelector('text=1.736'); await p.click('text=Rückgängig'); await p.waitForSelector('text=2.036');
  a.deepEqual(errs, []); console.log('profil ok'); await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
