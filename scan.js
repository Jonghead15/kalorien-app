// Barcode lesen (auf dem Gerät) und Nährwerte bei Open Food Facts nachschlagen.
export function validCode(s) {
  if (!/^(\d{8}|\d{12,14})$/.test(s)) return false;
  const d = [...s].reverse().map(Number);
  return d.reduce((a, x, i) => a + x * (i % 2 ? 3 : 1), 0) % 10 === 0;
}

let lib;
function reader() {
  return lib ??= new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = 'vendor/zxing-reader.js';
    s.onload = ok; s.onerror = () => no(new Error('Scanner nicht geladen'));
    document.head.append(s);
  }).then(() => {
    ZXingWASM.prepareZXingModule({ overrides: { locateFile: f => new URL(`vendor/${f}`, document.baseURI).href } });
    return ZXingWASM.readBarcodes;
  }).catch(e => { lib = undefined; throw e; });
}

// Startet die Rückkamera. Die Bilder werden nur im Speicher ausgewertet, nie gespeichert oder gesendet.
export function startScan(video, onCode, onError) {
  let stream, timer, stopped = false, last = '';
  const stop = () => { stopped = true; clearTimeout(timer); stream?.getTracks().forEach(t => t.stop()); video.srcObject = null; };
  (async () => {
    if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('', 'NotFoundError');
    const loading = reader(); loading.catch(() => {});
    stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
    if (stopped) return stop();
    video.srcObject = stream; await video.play();
    const read = await loading, canvas = document.createElement('canvas'), ctx = canvas.getContext('2d', { willReadFrequently: true });
    const tick = async () => {
      if (stopped) return;
      const w = video.videoWidth, h = video.videoHeight;
      if (w) {
        const f = Math.min(1, 1280 / Math.max(w, h));
        canvas.width = Math.round(w * f); canvas.height = Math.round(h * f);
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const found = await read(ctx.getImageData(0, 0, canvas.width, canvas.height), { formats: ['EAN13', 'EAN8', 'UPCA', 'UPCE'], tryHarder: true, maxNumberOfSymbols: 1 });
        if (stopped) return;
        const code = found.find(r => r.isValid && validCode(r.text))?.text;
        // Erst zwei gleiche Lesungen zählen, das verhindert Fehlgriffe.
        if (code && code === last) { stop(); return onCode(code); }
        if (code) last = code;
      }
      timer = setTimeout(() => tick().catch(fail), 120);
    };
    await tick();
  })().catch(fail);
  function fail(e) { if (stopped) return; stop(); onError(e); }
  return stop;
}

const n = v => { const x = typeof v === 'string' ? Number(v) : v; return typeof x === 'number' && Number.isFinite(x) && x >= 0 ? x : null; };
const cap = (v, max) => v != null && v <= max ? Math.round(v * 10) / 10 : null;
// Macht aus der Antwort einen Eintrag pro 100 g; fehlende oder unmögliche Werte werden null.
export function toProduct(code, p) {
  const t = p?.nutriments ?? {}, kj = n(t['energy-kj_100g']) ?? n(t.energy_100g);
  const text = v => typeof v === 'string' ? v.trim() : '';
  const name = text(p?.product_name_de) || text(p?.product_name), brand = text(p?.brands).split(',')[0].trim();
  const serving = n(p?.serving_quantity);
  return {
    code, name: (brand && !name.toLowerCase().includes(brand.toLowerCase()) ? `${name} (${brand})` : name).trim().slice(0, 120),
    grams: serving > 0 && serving <= 2000 ? serving : null,
    base: { kcal: cap(n(t['energy-kcal_100g']) ?? (kj == null ? null : kj / 4.184), 950), protein: cap(n(t.proteins_100g), 100), carbs: cap(n(t.carbohydrates_100g), 100), fat: cap(n(t.fat_100g), 100) },
  };
}
export async function lookup(code) {
  const url = `https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_de,brands,serving_quantity,nutriments`;
  const r = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(12000) });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`Open Food Facts: ${r.status}`);
  const d = await r.json();
  return d.status === 0 || !d.product ? null : toProduct(code, d.product);
}
// Markenprodukte nach Namen suchen. Nur auf Tippen, nie während der Eingabe (Vorgabe der API: höchstens 10 Suchen pro Minute).
export async function searchOnline(query) {
  const q = new URLSearchParams({ search_terms: query.slice(0, 80), search_simple: 1, action: 'process', json: 1, page_size: 24, lc: 'de', cc: 'de', fields: 'code,product_name,product_name_de,brands,serving_quantity,nutriments' });
  const get = () => fetch(`https://world.openfoodfacts.org/cgi/search.pl?${q}`, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(15000) });
  let r = await get();
  if (r.status === 503) { await new Promise(ok => setTimeout(ok, 2000)); r = await get(); } // kurzzeitig überlastet: ein zweiter Versuch
  if (!r.ok) throw new Error(`Open Food Facts: ${r.status}`);
  const d = await r.json();
  return (Array.isArray(d.products) ? d.products : []).filter(p => /^\d{8,14}$/.test(p.code)).map(p => toProduct(p.code, p)).filter(p => p.name && p.base.kcal != null);
}
