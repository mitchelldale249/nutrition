"""Build src/data/cofid.json: gap-fill values from the UK CoFID 2021.

The AFCD has no value for copper, manganese, pantothenic acid or biotin in
many foods (AUSNUT 2023 doesn't report those four at all). This takes the
matches (AFCD food -> CoFID food) from scripts/cofid_auto_matches.csv (made
by scripts/match_cofid.py) and scripts/cofid_matches.csv (by hand; these win),
and copies those four nutrients from CoFID. The app uses a CoFID value only where
the AFCD value is missing, and marks it as an estimate.

Usage:
  curl -L -o cofid.xlsx \
    "https://assets.publishing.service.gov.uk/media/60538b91e90e07527df82ae4/McCance_Widdowsons_Composition_of_Foods_Integrated_Dataset_2021..xlsx"
  python3 scripts/build_cofid.py cofid.xlsx src/data/afcd.json scripts/cofid_auto_matches.csv scripts/cofid_matches.csv src/data/cofid.json

Values are scaled by the ratio of dry matter, (100 - AFCD water) /
(100 - CoFID water), kept between 0.5 and 2, so a juicier or drier variety
of the same food is adjusted.

CoFID codes: "Tr" (trace) is stored as 0; "N" (present, amount unknown) and
blanks are left out.
"""
import csv
import json
import sys

import openpyxl

# key -> (sheet, exact header)
COLUMNS = {
    "copper": ("1.4 Inorganics", "Copper (mg)"),
    "manganese": ("1.4 Inorganics", "Manganese (mg)"),
    "pantothenic": ("1.5 Vitamins", "Pantothenate (mg)"),
    "biotin": ("1.5 Vitamins", "Biotin (µg)"),
}


def num(v):
    s = str(v if v is not None else "").strip()
    if s == "Tr":
        return 0.0
    try:
        return round(float(s), 4)
    except ValueError:
        return None


def main(src, afcd_path, *args):
    *match_files, dest = args
    afcd = json.load(open(afcd_path))
    wi = 3 + afcd["nutrients"].index("water")
    afcd_water = {r[0]: r[wi] for r in afcd["foods"]}
    wb = openpyxl.load_workbook(src, read_only=True)
    sheets = {}
    for sheet in {s for s, _ in COLUMNS.values()} | {"1.3 Proximates"}:
        rows = list(wb[sheet].iter_rows(values_only=True))
        sheets[sheet] = (rows[0], {r[0]: r for r in rows[3:] if r and r[0]})
    pairs = {}
    for path in match_files:  # later files override earlier ones
        with open(path, newline="") as f:
            for m in csv.DictReader(f):
                pairs[m["afcd_id"].strip()] = (m["cofid_code"].strip(), (m.get("note") or "").strip(), path)
    foods = {}
    ph, prox = sheets["1.3 Proximates"]
    for afcd_id, (code, note, path) in pairs.items():
        cw = num(prox[code][ph.index("Water (g)")])
        aw = afcd_water[afcd_id]
        scale = 1.0
        if cw is not None and aw is not None:
            scale = min(2.0, max(0.5, (100 - aw) / max(100 - cw, 0.1)))
        n, name = {}, None
        for key, (sheet, col) in COLUMNS.items():
            header, rows = sheets[sheet]
            row = rows.get(code)
            if row is None:
                sys.exit(f"CoFID code {code} not found in {sheet}")
            name = row[1]
            v = num(row[header.index(col)])
            if v is not None:
                n[key] = round(v * scale, 4)
        foods[afcd_id] = {"code": code, "name": name, "note": note, "auto": "auto" in path, "scale": round(scale, 3), "n": n}
    out = {
        "source": "McCance and Widdowson's Composition of Foods Integrated Dataset 2021, Public Health England. Open Government Licence v3.0.",
        "basis": "per 100 g",
        "nutrients": list(COLUMNS),
        "foods": foods,
    }
    with open(dest, "w") as f:
        json.dump(out, f, separators=(",", ":"))
    print(f"{len(foods)} matched foods -> {dest}")


if __name__ == "__main__":
    main(*sys.argv[1:])
