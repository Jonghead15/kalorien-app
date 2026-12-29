# Baut foods.json aus der BLS-4.0-Datei (https://blsdb.de/download): build-foods.py BLS_4_0_Daten_2025_DE.xlsx foods.json
import json, sys, openpyxl
rows = openpyxl.load_workbook(sys.argv[1], read_only=True, data_only=True).worksheets[0].iter_rows(values_only=True)
head = next(rows); col = lambda k: next(i for i, h in enumerate(head) if h and h.startswith(k) and '100g' in h)
ix = [col('ENERCC '), col('PROT625 '), col('CHO '), col('FAT ')]
num = lambda v, d: round(v, d) if isinstance(v, (int, float)) else None
out = []
for r in rows:
    if r[0] and isinstance(r[ix[0]], (int, float)):
        v = [r[i] for i in ix]
        out.append([' '.join(r[1].split()), round(v[0]), *[num(x, 1) for x in v[1:]]])
json.dump(out, open(sys.argv[2], 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(out))
