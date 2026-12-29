// Lebensmittel-Suche auf dem Gerät. Daten: Bundeslebensmittelschlüssel 4.0 (CC BY 4.0), gekürzt auf Name, kcal, Eiweiß, Kohlenhydrate, Fett je 100 g.
export const norm = s => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/(\d),(\d)/g, '$1.$2').replace(/[^a-z0-9.]+/g, ' ').trim();

// Alltagsnamen für Einträge, die in der Datenbank anders heißen: [Anzeige, Name in der Datenbank, weitere Suchwörter].
export const ALIASES = [
  ['Milchkaffee (halb Kaffee, halb Milch 3,5 %)', 'Kaffee (Getränk) halb und halb, mit Milch 3,5 % Fett'],
  ['Kaffee mit etwas Milch 3,5 %', 'Kaffee (Getränk) mit Milch 3,5 % Fett', 'Milchkaffee'],
  ['Kaffee schwarz', 'Kaffee (Getränk)'],
  ['Cappuccino mit Milch 3,5 %', 'Cappuccino (Getränk) mit Milch 3,5 % Fett', 'Milchkaffee'],
  ['Latte macchiato mit Milch 3,5 %', 'Latte macchiato (Getränk) mit Milch 3,5 % Fett', 'Milchkaffee'],
  ['Ei gekocht', 'Hühnerei gekocht'], ['Ei roh', 'Hühnerei roh'],
  ['Nudeln gekocht (mit Ei)', 'Eierteigwaren gekocht'], ['Nudeln gekocht (ohne Ei)', 'Teigwaren eifrei, gekocht'],
  ['Spaghetti Bolognese', 'Eierteigwaren mit Bologneser Sauce'],
  ['Nuss-Nougat-Creme (wie Nutella)', 'Nuss-Nougat-Creme'], ['Marmelade / Konfitüre', 'Konfitüre extra'],
  ['Cola', 'Colagetränk koffeinhaltig'], ['Gummibärchen', 'Fruchtgummi (Gummibonbon)'],
  ['Mineralwasser', 'Natürliches Mineralwasser'], ['Erdnussbutter', 'Erdnussbutter/Erdnusscreme'],
  ['Brötchen hell (Weizen)', 'Weizenbrötchen'], ['Brötchen Vollkorn', 'Vollkornbrötchen'], ['Brötchen Roggen', 'Roggenbrötchen'],
  ['Brot, Roggenmischbrot', 'Roggenmischbrot'], ['Brot, Roggenvollkornbrot', 'Roggenvollkornbrot'], ['Brot, Weißbrot', 'Weizenbrot/Weißbrot'],
  ['Toastbrot (Weizen)', 'Weizentoastbrot/Buttertoastbrot'], ['Toastbrot Vollkorn', 'Weizenvollkorntoastbrot'], ['Croissant', 'Croissant (Hefeblätterteig/Plunderteig)'],
  ['Butter', 'Süßrahmbutter'], ['Milch 3,5 % (Vollmilch)', 'Vollmilch frisch, 3,5 % Fett, pasteurisiert'], ['Milch 1,5 % (fettarm)', 'Milch fettarm, frisch, 1,5 % Fett, pasteurisiert'],
  ['Joghurt natur 3,5 %', 'Joghurt mild, mind. 3,5 % Fett'], ['Joghurt natur 1,5 %', 'Joghurt fettarm, mind. 1,5 % bis max. 1,8 % Fett'],
  ['Quark mager (Magerquark)', 'Speisequark Magerstufe, Magerquark < 10 % Fett i. Tr.'], ['Quark 20 % Fett', 'Speisequark Halbfettstufe, 20 % Fett i. Tr.'], ['Quark 40 % Fett', 'Speisequark Fettstufe, 40 % Fett i. Tr.'],
  ['Käse, Gouda 48 %', 'Gouda 48 % Fett i. Tr.'], ['Käse, Emmentaler 45 %', 'Emmentaler mind. 45 % Fett i. Tr.'], ['Käse, Camembert 45 %', 'Camembert mind. 45 % Fett i. Tr.'], ['Käse, Mozzarella 45 %', 'Mozzarella mind. 45 % Fett i. Tr.'],
  ['Haferflocken (trocken)', 'Hafer Flocken'], ['Bier (Pils)', 'Pilsner Bier'], ['Bier alkoholfrei (Pils)', 'Pilsner Bier, alkoholfrei'], ['Bier, Weizenbier', 'Weizenbier kristallklar'],
  ['Wein, Rotwein trocken', 'Rotwein trocken'], ['Wein, Weißwein trocken', 'Weißwein trocken'], ['Tee, Schwarztee ungesüßt', 'Schwarztee (Getränk)'], ['Tee, Kräutertee ungesüßt', 'Kräutertee (Getränk)'],
  ['Mandeln', 'Mandel süß'], ['Eis Vanille in der Waffel', 'Speiseeis Vanille, in Waffeltüte'], ['Eis Schokolade in der Waffel', 'Speiseeis Schokolade, in Waffeltüte'],
  ['Hackfleisch gemischt, gebraten', 'Rind/Schwein, Hackfleisch gemischt, gebraten ohne Fett (Pfanne)'], ['Hackfleisch gemischt, roh', 'Rind/Schwein, Hackfleisch gemischt, roh'],
  ['Zucker', 'Zucker weiß (Raffinadezucker/Weißzucker)'], ['Kartoffeln gekocht', 'Kartoffel geschält, gekocht'], ['Kartoffelpüree', 'Kartoffelpüree mit Milch 3,5 % Fett'],
  ['Lasagne mit Hackfleischsauce', 'Lasagne al forno, Teigwaren geschichtet mit Bechamel- und Bologneser Sauce, mit Käse überbacken'],
];
const SYN = { semmel: 'broetchen', schrippe: 'broetchen', wecken: 'broetchen', nudel: 'teigwaren', nudeln: 'teigwaren', pasta: 'teigwaren', spaghetti: 'teigwaren', marmelade: 'konfituere', nutella: 'nuss nougat creme',
  eier: 'huehnerei', hafermilch: 'haferdrink', sojamilch: 'sojadrink', mandelmilch: 'mandeldrink', huettenkaese: 'koerniger frischkaese', haehnchenbrust: 'haehnchen brust', huehnchen: 'haehnchen', huhn: 'haehnchen',
  burger: 'hamburger', bulette: 'frikadelle', buletten: 'frikadelle', eis: 'speiseeis', sprudel: 'mineralwasser', apfelsine: 'orange', moehren: 'moehre', karotten: 'karotte', tomaten: 'tomate', aepfel: 'apfel', bananen: 'banane',
  gurken: 'gurke', kartoffeln: 'kartoffel', haferflocken: 'hafer flocken', porree: 'lauch', erdaepfel: 'kartoffel', topfen: 'quark', sahne: 'schlagsahne' };

let foods;
export function loadFoods(url = 'foods.json') {
  return foods ??= fetch(url).then(r => { if (!r.ok) throw new Error(`foods ${r.status}`); return r.json(); }).then(prepare).catch(e => { foods = undefined; throw e; });
}
export function prepare(rows) {
  const by = new Map(rows.map(r => [r[0], r]));
  const make = (name, r, alias) => ({ name, n: norm(name), alias, base: { kcal: r[1], protein: r[2], carbs: r[3], fat: r[4] } });
  const hidden = new Set(ALIASES.map(a => a[1]));
  const list = [...ALIASES.map(([a, b, more = '']) => { if (!by.has(b)) throw new Error(`Alias fehlt: ${b}`); const f = make(a, by.get(b), true); f.n2 = norm(`${b} ${more}`); return f; }),
    ...rows.filter(r => !hidden.has(r[0])).map(r => make(r[0], r, false))];
  for (const f of list) f.w = (f.n + (f.n2 ? ` ${f.n2}` : '')).split(' ');
  return list;
}
const RARE = /pulver|getrocknet|tiefgefroren|konserve|beikost|suessungsmittel|grundrezept|rohmasse|(?:^| )teig(?: |$)|glutenfrei|angereichert|kleie|mehl/;
function one(f, t) { // Wie gut passt ein Suchwort?
  let best = 0;
  f.w.forEach((w, i) => { const s = w === t ? 10 : w.startsWith(t) ? 7 : t.length > 2 && w.endsWith(t) ? (i === 0 ? 3.5 : 4) : t.length > 2 && w.includes(t) ? 2 : 0; if (s) best = Math.max(best, s + (i === 0 ? 4 : 0)); });
  return best;
}
export function search(list, query, max = 30) {
  const q = norm(query), tokens = q.split(' ').filter(Boolean);
  if (q.length < 2) return [];
  const run = toks => {
    const hits = [];
    for (const f of list) {
      let s = 0;
      for (const t of toks) {
        const alt = SYN[t]?.split(' ').map(x => one(f, x)), a = alt && alt.every(Boolean) ? Math.min(...alt) - 1 : 0, b = Math.max(one(f, t), a);
        if (!b) { s = -1; break; }
        s += b;
      }
      if (s < 0) continue;
      s += (f.alias ? (toks.some(t => ` ${f.n}`.includes(` ${t}`) || (SYN[t] && f.n2.startsWith(SYN[t]))) ? 6 : 0) : 0) - f.name.length / 14 - (RARE.test(f.n) && !RARE.test(q) ? 6 : 0);
      if (/(^| )(gekocht|gebraten)( |$)/.test(f.n) || /(apfel|birne|banane|tomate|gurke|beere|orange|paprika|moehre|salat|avocado|kiwi|mango|traube|melone|kirsche|nuss).* roh$/.test(f.n)) s += 1.5;
      hits.push([s, f]);
    }
    return hits.sort((a, b) => b[0] - a[0]).slice(0, max).map(h => h[1]);
  };
  const exact = run(tokens);
  if (exact.length) return exact;
  // Tippfehler: jedes Wort durch das ähnlichste bekannte Wort ersetzen.
  const vocab = new Set([...list.flatMap(f => f.w), ...Object.keys(SYN)]);
  const fixed = tokens.map(t => {
    if (t.length < 4 || list.some(f => one(f, t))) return t;
    let best = null, bd = t.length >= 8 ? 3 : 2;
    for (const w of vocab) { if (Math.abs(w.length - t.length) > 2) continue; const d = distance(t, w); if (d < bd) { bd = d; best = w; } }
    return best ?? t;
  });
  return fixed.join() === tokens.join() ? [] : run(fixed);
}
function distance(a, b) {
  let p = Array.from({ length: b.length + 1 }, (_, i) => i), pp;
  for (let i = 1; i <= a.length; i++) {
    const c = [i];
    for (let j = 1; j <= b.length; j++) {
      c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], pp[j - 2] + 1);
    }
    pp = p; p = c;
  }
  return p[b.length];
}

// Übliche Portionen, überwiegend nach der SBK-Kalorientabelle; Trinkgefäße nach Füllmenge (1 ml gerechnet als 1 g).
// Geprüft wird nur der Kopf des Namens, also ohne "mit ...", Klammern und Zusätze; F-Regeln prüfen den ganzen Namen.
const cup = [['Tasse', 150], ['Becher', 250], ['Großer Becher', 350]], glass = [['Glas', 200], ['Großes Glas', 300], ['Flasche', 500]], F = true;
const PORTIONS = [
  [/^espresso/, [['Tasse', 30], ['Doppelt', 60]]],
  [/pulver|(^| )mehl/, [['Esslöffel', 10]]],
  [/^(speiseeis|eis (vanille|schoko))/, [['Kugel', 50], ['Portion', 150]]],
  [/^(milch|instant)?kaffee( |$)|^kaffeeersatz$|^cappuccino|^latte macchiato|(^| )\S*tee( |$)/, cup],
  [/oel$|^mayonnaise|^margarine/, [['Esslöffel', 10], ['Teelöffel', 4]]],
  [/^\S*butter$|^butter /, [['Portion', 20], ['Teelöffel', 5]]],
  [/^(honig|konfituere extra|marmelade|nuss nougat creme|erdnussmus)( |$)/, [['Portion', 20], ['Teelöffel', 7]]],
  [/^zucker( |$)/, [['Teelöffel', 5]]], [/ketchup$|senf$|dressing$|^saure sahne|^schmand/, [['Esslöffel', 15]]],
  [/^ei (gekocht|roh)|^huehnerei (gekocht|roh|pochiert)|^spiegelei gebraten/, [['Ei (ohne Schale)', 50]]],
  [/^ruehrei/, [['Portion aus 2 Eiern', 100]]],
  [/toastbrot/, [['Scheibe', 30]]], [/^knaecke/, [['Scheibe', 10]]], [/broetchen( |$)|brezel/, [['Stück', 50]]], [/^croissant/, [['Stück', 60]]],
  [/^brot( |$)|\S+brot$/, [['Scheibe', 50]]],
  [/^haferflocken|^muesli(mischung| basis)|^knuspermuesli/, [['Portion', 50], ['Esslöffel', 10]]],
  [/(bock|brat|curry)wurst/, [['Stück', 125]]], [/^wiener wuerstchen|^frankfurter/, [['Stück', 50]]],
  [/salami$|schinken$|wurst$|^leberkaese|^salami/, [['Portion', 30], ['Dünne Scheibe', 10]]],
  [/^(magerquark|speisequark|quark |skyr|joghurt (natur|mild|fettarm|mind)|koerniger frischkaese)/, [['Becher', 150], ['Esslöffel', 25]]],
  [/^(kaese|frischkaese|gouda|emmentaler|edamer|camembert|mozzarella|feta)( |$)/, [['Portion', 30]]],
  [/^wein (rot|weiss)|^(rot|weiss)wein (?!creme|sauce|schorle)|^sekt/, [['Glas', 200], ['Kleines Glas', 125]], F],
  [/bier( |$)|^radler/, [['Glas', 300], ['Flasche', 500]]],
  [/saft$|schorle$|limonade$|^cola( |$)|^colagetraenk|^mineralwasser|^trinkwasser|drink( |$)|nektar$|^milch |^h milch|^vollmilch (frisch|3)|^buttermilch|^kakaogetraenk/, glass],
  [/^(weintraube|mango) /, [['Portion', 200]]], [/^(apfel|birne|banane|orange|pfirsich|nektarine)( geschaelt)? roh/, [['Stück', 125]], F],
  [/^(aprikose|klementine|mandarine|tomate) roh/, [['Stück', 50]]], [/beere\S* roh|kirsche roh|^kiwi/, [['Portion', 100]]],
  [/^kartoffel\S* .*gekocht/, [['Portion', 200], ['Stück', 60]], F], [/^(\S*nudeln|\S*teigwaren|reis) .*gekocht/, [['Portion', 200]], F],
  [/^hamburger$/, [['Stück', 100]]], [/^pizza /, [['Ganze Pizza', 350], ['Halbe Pizza', 175]]],
  [/schokolade$|^schokolade/, [['Riegel', 25], ['Tafel', 100]]], [/^(gummibaerchen|kartoffelchips|mandel\S*|walnuss|haselnuss|cashewkern|erdnuss)( |$)/, [['Kleine Portion', 25]]],
  [/torte$|kuchen$|^kuchen aus/, [['Stück', 150]]], [/^donut|^berliner/, [['Stück', 80]]],
  [/suppe$|eintopf$/, [['Teller', 250]]], [/^(lasagne|spaghetti|doener)|auflauf$|gratin$|pfanne$/, [['Hauptmahlzeit', 400]]],
  [/schnitzel|steak|filet|hackfleisch|^haehnchen|^lachs|^thunfisch|^fischstaebchen/, [['Portion', 125]]],
  [/salat|^gurke|paprika|broccoli|^karotte|^spinat|^avocado|^pommes/, [['Portion', 150]]],
];
const headOf = name => norm(name.split(/ mit | in |[(,\/]/)[0]) || norm(name);
export function portionsFor(name) { const n = norm(name), k = headOf(name); return PORTIONS.find(p => p[0].test(p[2] ? n : k))?.[1] ?? []; }
