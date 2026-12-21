"""Build src/data/cofid.json: gap-fill values from the UK CoFID 2021.

The AFCD has no value for copper, manganese, pantothenic acid or biotin in
many foods (AUSNUT 2023 doesn't report those four at all). This takes the
hand-made matches in scripts/cofid_matches.csv (AFCD food -> CoFID food) and
copies those four nutrients from CoFID. The app uses a CoFID value only where
the AFCD value is missing, and marks it as an estimate.

Usage:
  curl -L -o cofid.xlsx \
    "https://assets.publishing.service.gov.uk/media/60538b91e90e07527df82ae4/McCance_Widdowsons_Composition_of_Foods_Integrated_Dataset_2021..xlsx"
  python3 scripts/build_cofid.py cofid.xlsx scripts/cofid_matches.csv src/data/cofid.json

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


def main(src, matches, dest):
    wb = openpyxl.load_workbook(src, read_only=True)
    sheets = {}
    for sheet in {s for s, _ in COLUMNS.values()}:
        rows = list(wb[sheet].iter_rows(values_only=True))
        sheets[sheet] = (rows[0], {r[0]: r for r in rows[3:] if r and r[0]})
    foods = {}
    with open(matches, newline="") as f:
        for m in csv.DictReader(f):
            code = m["cofid_code"].strip()
            n, name = {}, None
            for key, (sheet, col) in COLUMNS.items():
                header, rows = sheets[sheet]
                row = rows.get(code)
                if row is None:
                    sys.exit(f"CoFID code {code} not found in {sheet}")
                name = row[1]
                v = num(row[header.index(col)])
                if v is not None:
                    n[key] = v
            foods[m["afcd_id"].strip()] = {"code": code, "name": name, "note": m["note"].strip(), "n": n}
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
    main(sys.argv[1], sys.argv[2], sys.argv[3])
