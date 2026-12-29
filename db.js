// Alle Daten liegen in IndexedDB auf diesem Gerät.
let conn;
function open() {
  return conn ??= new Promise((ok, no) => {
    const r = indexedDB.open('kalorien', 2);
    r.onupgradeneeded = ev => {
      const d = r.result;
      if (ev.oldVersion < 1) {
        d.createObjectStore('entries', { keyPath: 'id' }).createIndex('date', 'date');
        d.createObjectStore('weights', { keyPath: 'date' });
        d.createObjectStore('settings');
      }
      if (ev.oldVersion < 2) {
        d.createObjectStore('steps', { keyPath: 'date' });
        d.createObjectStore('workouts', { keyPath: 'id' }).createIndex('date', 'date');
      }
    };
    r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); conn = undefined; }; r.result.onclose = () => { conn = undefined; }; ok(r.result); };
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
export const stepsOn = date => tx('steps', 'readonly', t => t.objectStore('steps').get(date));
export const allSteps = () => tx('steps', 'readonly', t => t.objectStore('steps').getAll());
export const putSteps = s => tx('steps', 'readwrite', t => t.objectStore('steps').put(s));
export const deleteSteps = date => tx('steps', 'readwrite', t => t.objectStore('steps').delete(date));
export const workoutsOn = date => tx('workouts', 'readonly', t => t.objectStore('workouts').index('date').getAll(date));
export const allWorkouts = () => tx('workouts', 'readonly', t => t.objectStore('workouts').getAll());
export const putWorkout = w => tx('workouts', 'readwrite', t => t.objectStore('workouts').put(w));
export const deleteWorkout = id => tx('workouts', 'readwrite', t => t.objectStore('workouts').delete(id));
export const getSetting = k => tx('settings', 'readonly', t => t.objectStore('settings').get(k));
export const setSetting = (k, v) => tx('settings', 'readwrite', t => t.objectStore('settings').put(v, k));
// Profil, Ziel und (falls neu) Gewicht gemeinsam speichern.
export const saveProfile = (profile, goals, weight) => tx(['settings', 'weights'], 'readwrite', t => {
  t.objectStore('settings').put(profile, 'profile'); t.objectStore('settings').put(goals, 'goals');
  if (weight) t.objectStore('weights').put(weight);
});
// Alles oder nichts: schlägt ein Schritt fehl, bleibt der alte Stand erhalten.
export const replaceAll = ({ entries, weights, steps, workouts, goals, profile }) => tx(['entries', 'weights', 'settings', 'steps', 'workouts'], 'readwrite', t => {
  const e = t.objectStore('entries'), w = t.objectStore('weights'), s = t.objectStore('settings');
  const st = t.objectStore('steps'), wo = t.objectStore('workouts');
  e.clear(); w.clear(); st.clear(); wo.clear();
  steps.forEach(x => st.put(x)); workouts.forEach(x => wo.put(x));
  entries.forEach(x => e.put(x)); weights.forEach(x => w.put(x));
  if (goals) s.put(goals, 'goals'); else s.delete('goals');
  if (profile) s.put(profile, 'profile'); else s.delete('profile');
});
