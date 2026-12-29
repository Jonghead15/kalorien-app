// Suche mit Vorschlägen, Portionen und Online-Suche (Open Food Facts nachgebildet).
const { chromium, devices } = require(process.env.PW), a = require('assert');
(async () => {
  const b = await chromium.launch(), { defaultBrowserType, ...ip } = devices['iPhone 13'], ctx = await b.newContext({ ...ip, userAgent: undefined, locale: 'de-DE' });
  const p = await ctx.newPage(), errs = [], calls = []; let down = false;
  p.setDefaultTimeout(10000); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await ctx.route('https://world.openfoodfacts.org/**', r => { calls.push(r.request().url()); return down ? r.abort() : r.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { products: [{ code: '96385074', product_name: 'Testdrink', brands: 'Marke', serving_quantity: 330, nutriments: { 'energy-kcal_100g': 51 } }, { code: '1', product_name: 'kaputt' }] } }); });
  await p.goto('http://localhost:8123/'); await p.waitForFunction(() => navigator.serviceWorker.controller);
  await p.click('[aria-label^="Frühstück"]'); await p.waitForSelector('text=Such nach einem Lebensmittel');
  await p.fill('input[type=search]', 'milchkafee'); await p.waitForSelector('.foods >> text=Milchkaffee'); await p.screenshot({ path: '/tmp/f-list.png' });
  a.equal(calls.length, 0); // Vorschläge brauchen kein Internet
  await p.click('.foods >> text=Milchkaffee'); a.equal(await p.inputValue('[name=grams]'), '150'); a.equal(await p.inputValue('[name=kcal]'), '31');
  await p.click('[aria-label=Mehr]'); await p.click('[aria-label=Mehr]'); a.equal(await p.inputValue('[name=grams]'), '300'); a.match(await p.textContent('.total'), /93/);
  await p.selectOption('[aria-label=Portion]', { label: 'Becher (250 g)' }); a.equal(await p.inputValue('[name=grams]'), '250'); a.equal(await p.inputValue('[aria-label=Anzahl]'), '1'); await p.screenshot({ path: '/tmp/f-entry.png' });
  await p.fill('[name=grams]', '180'); a.equal(await p.inputValue('[aria-label=Portion]'), ''); await p.fill('[name=grams]', '250');
  await p.click('text=Zurück'); a.equal(await p.inputValue('input[type=search]'), 'milchkafee'); await p.fill('input[type=search]', 'milchkaffee'); await p.click('.foods >> text=Milchkaffee');
  await p.click('[aria-label=Mehr]'); await p.click('[aria-label=Mehr]'); await p.click('dialog header .strong'); await p.waitForSelector('dialog', { state: 'hidden' }); await p.waitForSelector('.row >> text=300 g');
  await p.click('.row >> text=Milchkaffee'); a.equal(await p.inputValue('[aria-label=Anzahl]'), '2'); await p.click('text=Abbrechen');
  await p.click('[aria-label^="Snacks"]'); await p.fill('input[type=search]', 'testdrink'); await p.click('text=Markenprodukte online suchen'); await p.click('.foods >> text=Testdrink (Marke)');
  a.equal(await p.inputValue('[name=grams]'), '330'); a.equal(calls.length, 1); await p.click('text=Zurück');
  down = true; await p.fill('input[type=search]', 'xyzq'); await p.waitForSelector('text=keinen Vorschlag'); await p.click('text=Markenprodukte online suchen'); await p.waitForSelector('text=nicht erreichbar');
  await p.click('text=Fertig'); await ctx.setOffline(true); await p.reload(); await p.click('[aria-label^="Snacks"]'); await p.fill('input[type=search]', 'apfel'); await p.waitForSelector('.foods >> text=Apfel roh');
  a.deepEqual(errs.filter(e => !/ERR_FAILED/.test(e)), []); console.log('suche ok'); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
