// Scannt mit simulierter Kamera; Open Food Facts ist hier nachgebildet.
const { chromium, devices } = require(process.env.PW), a = require('assert'), { execFileSync } = require('child_process');
(async () => {
  execFileSync('python3', ['-I', __dirname + '/make-barcode.py', '3017620422003', '/tmp/cam.mjpeg']);
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-video-capture=/tmp/cam.mjpeg'] });
  const { defaultBrowserType, ...ip } = devices['iPhone 13'], ctx = await b.newContext({ ...ip, userAgent: undefined, locale: 'de-DE' });
  const p = await ctx.newPage(), errs = [], calls = []; let mode = 'ok';
  p.setDefaultTimeout(12000); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await ctx.route('https://world.openfoodfacts.org/**', r => { calls.push(r.request().url());
    const headers = { 'access-control-allow-origin': '*' };
    if (mode === 'down') return r.abort();
    return mode === 'none' ? r.fulfill({ headers, json: { status: 0 } }) : r.fulfill({ headers, json: { status: 1, product: { product_name: 'Testcreme', brands: 'Marke', serving_quantity: 15, nutriments: { 'energy-kcal_100g': 539, proteins_100g: 6.3, carbohydrates_100g: 57.5, fat_100g: 30.9 } } } }); });
  await p.goto('http://localhost:8123/'); await p.waitForFunction(() => navigator.serviceWorker.controller);
  const open = () => p.click('[aria-label^="Snacks"]'), scan = () => p.click('text=Barcode scannen');
  await open(); let t = Date.now(); await scan(); await p.waitForSelector('text=Gefunden bei Open Food Facts'); console.log('erkannt nach', Date.now() - t, 'ms');
  a.equal(await p.inputValue('[name=name]'), 'Testcreme (Marke)'); a.equal(await p.inputValue('[name=kcal]'), '539'); a.equal(await p.inputValue('[name=grams]'), '15');
  a.match(calls[0], /product\/3017620422003\.json/); await p.screenshot({ path: '/tmp/c-found.png' });
  await p.fill('[name=grams]', '20'); await p.click('dialog header .strong'); await p.waitForSelector('dialog', { state: 'hidden' }); await p.waitForSelector('.row >> text=108');
  await open(); await scan(); await p.waitForSelector('text=Aus deinen Einträgen'); a.equal(calls.length, 1);
  mode = 'none';
  await p.evaluate(() => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('', 'NotAllowedError'); }; });
  await p.click('text=Zurück'); await scan(); await p.waitForSelector('text=darf die Kamera nicht'); a.equal(await p.evaluate(() => document.querySelector('.scan').getBoundingClientRect().right <= innerWidth), true); await p.screenshot({ path: '/tmp/c-denied.png' });
  await p.fill('.scan input', '96385075'); await p.click('.scan >> text=Suchen'); await p.waitForSelector('text=Diese Nummer stimmt nicht');
  await p.fill('.scan input', '96385074'); await p.click('.scan >> text=Suchen'); await p.waitForSelector('text=nicht in der Datenbank');
  mode = 'down'; await p.click('text=Zurück'); await scan(); await p.fill('.scan input', '036000291452'); await p.click('.scan >> text=Suchen'); await p.waitForSelector('text=nicht erreichbar');
  a.deepEqual(errs.filter(e => !/ERR_FAILED/.test(e)), []); console.log('scan ok'); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
