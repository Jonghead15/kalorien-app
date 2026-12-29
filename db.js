// Alle Daten liegen in IndexedDB auf diesem Gerät.
let conn;
function open() {
  return conn ??= new Promise((ok, no) => {
    const r = indexedDB.open('kalorien', 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore('entries', { keyPath: 'id' }).createIndex('date', 'date');
      r.result.createObjectStore('weights', { keyPath: 'date' });
      r.result.createObjectStore('settings');
    };
    r.onsuccess = () => { r.result.onclose = () => { conn = undefined; }; ok(r.result); };
    r.onerror = () => { conn = undefined; no(r.error); };
  });
}
async function tx(stores, mode, fn) {
  const db = await open();
  return new Promise((ok, no) => {
    const t = db.transaction(stores, mode), req = fn(t);
    t.oncomplete = () => ok(req?.result);
    t.onerror = t.onabort = () => no(t.error);
  });
}
export const entriesOn = date => tx('entries', 'readonly', t => t.objectStore('entries').index('date').getAll(date));
export const allEntries = () => tx('entries', 'readonly', t => t.objectStore('entries').getAll());
export const putEntry = e => tx('entries', 'readwrite', t => t.objectStore('entries').put(e));
export const deleteEntry = id => tx('entries', 'readwrite', t => t.objectStore('entries').delete(id));
export const allWeights = () => tx('weights', 'readonly', t => t.objectStore('weights').getAll());
export const putWeight = w => tx('weights', 'readwrite', t => t.objectStore('weights').put(w));
export const deleteWeight = date => tx('weights', 'readwrite', t => t.objectStore('weights').delete(date));
export const getSetting = k => tx('settings', 'readonly', t => t.objectStore('settings').get(k));
export const setSetting = (k, v) => tx('settings', 'readwrite', t => t.objectStore('settings').put(v, k));
// Profil, Ziel und (falls neu) Gewicht gemeinsam speichern.
export const saveProfile = (profile, goals, weight) => tx(['settings', 'weights'], 'readwrite', t => {
  t.objectStore('settings').put(profile, 'profile'); t.objectStore('settings').put(goals, 'goals');
  if (weight) t.objectStore('weights').put(weight);
});
// Alles oder nichts: schlägt ein Schritt fehl, bleibt der alte Stand erhalten.
export const replaceAll = ({ entries, weights, goals, profile }) => tx(['entries', 'weights', 'settings'], 'readwrite', t => {
  const e = t.objectStore('entries'), w = t.objectStore('weights'), s = t.objectStore('settings');
  e.clear(); w.clear();
  entries.forEach(x => e.put(x)); weights.forEach(x => w.put(x));
  if (goals) s.put(goals, 'goals'); else s.delete('goals');
  if (profile) s.put(profile, 'profile'); else s.delete('profile');
});
