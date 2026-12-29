# Kalorien

Private Kalorien-App als Web-App für den iPhone-Startbildschirm. Alle Einträge liegen nur auf dem Gerät (IndexedDB), nicht in diesem Repository.

- Tests: `node --test test/core.test.mjs`; Browsertest `test/e2e.cjs` erwartet die App unter `http://localhost:8123`.
- Bei jeder Änderung an App-Dateien `VERSION` in `sw.js` erhöhen, sonst behält das iPhone den alten Stand.
- `foods.json`: Bundeslebensmittelschlüssel 4.0, Max Rubner-Institut (2025), DOI 10.25826/Data20251217-134202-0, CC BY 4.0; gekürzt und gerundet mit `tools/build-foods.py`.
