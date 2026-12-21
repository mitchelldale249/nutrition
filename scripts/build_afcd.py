"""Build src/data/afcd.json from the FSANZ AFCD Release 3 nutrient profiles workbook.

Usage:
  curl -L -o nutrient_profiles.xlsx \
    "https://www.foodstandards.gov.au/sites/default/files/2025-12/AFCD%20Release%203%20-%20Nutrient%20profiles.xlsx"
  python3 scripts/build_afcd.py nutrient_profiles.xlsx src/data/afcd.json

Only the nutrients the app shows are kept. Values are per 100 g (the
"All solids & liquids per 100 g" sheet). A missing value (not analysed by
FSANZ) is stored as null, so the app can tell "zero" from "unknown".
"""
import json
import re
import sys

import openpyxl

SHEET = "All solids & liquids per 100 g"

# key -> exact header text (whitespace collapsed), taken from Release 3.
COLUMNS = {
    "energy": "Energy with dietary fibre, equated (kJ)",
    "protein": "Protein (g)",
    "fat": "Fat, total (g)",
    "satFat": "Total saturated fatty acids, equated (g)",
    "monoFat": "Total monounsaturated fatty acids, equated (g)",
    "polyFat": "Total polyunsaturated fatty acids, equated (g)",
    "transFat": "Total trans fatty acids, imputed (mg)",
    "carbs": "Available carbohydrate, without sugar alcohols (g)",
    "sugars": "Total sugars (g)",
    "freeSugars": "Free sugars (g)",
    "starch": "Starch (g)",
    "resistantStarch": "Resistant starch (g)",
    "fibre": "Total dietary fibre (g)",
    "water": "Moisture (water) (g)",
    "calcium": "Calcium (Ca) (mg)",
    "copper": "Copper (Cu) (mg)",
    "iodine": "Iodine (I) (ug)",
    "iron": "Iron (Fe) (mg)",
    "magnesium": "Magnesium (Mg) (mg)",
    "manganese": "Manganese (Mn) (mg)",
    "phosphorus": "Phosphorus (P) (mg)",
    "potassium": "Potassium (K) (mg)",
    "selenium": "Selenium (Se) (ug)",
    "sodium": "Sodium (Na) (mg)",
    "zinc": "Zinc (Zn) (mg)",
    "vitA": "Vitamin A retinol equivalents (ug)",
    "thiamin": "Thiamin (B1) (mg)",
    "riboflavin": "Riboflavin (B2) (mg)",
    "niacin": "Niacin derived equivalents (mg)",
    "pantothenic": "Pantothenic acid (B5) (mg)",
    "b6": "Pyridoxine (B6) (mg)",
    "biotin": "Biotin (B7) (ug)",
    "b12": "Cobalamin (B12) (ug)",
    "folate": "Dietary folate equivalents (ug)",
    "vitC": "Vitamin C (mg)",
    "vitD": "Vitamin D3 equivalents (ug)",
    "vitE": "Vitamin E (mg)",
    "la": "C18:2w6 (g)",
    "ala": "C18:3w3 (g)",
    "epa": "C20:5w3 (mg)",
    "dpa": "C22:5w3 (mg)",
    "dha": "C22:6w3 (mg)",
    "lcOmega3": "Total long chain omega 3 fatty acids, equated (mg)",
    "cholesterol": "Cholesterol (mg)",
    "caffeine": "Caffeine (mg)",
}


def norm(h):
    return re.sub(r"\s+", " ", str(h or "")).strip()


def num(v):
    if v is None or str(v).strip() == "":
        return None
    try:
        return round(float(v), 4)
    except ValueError:
        return None


def main(src, dest):
    ws = openpyxl.load_workbook(src, read_only=True)[SHEET]
    rows = ws.iter_rows(values_only=True)
    header = None
    for r in rows:
        if r and r[0] == "Public Food Key":
            header = [norm(h) for h in r]
            break
    idx = {}
    for key, name in COLUMNS.items():
        hits = [i for i, h in enumerate(header) if h == name]
        if len(hits) != 1:
            sys.exit(f"Column {name!r} found {len(hits)} times")
        idx[key] = hits[0]
    keys = list(COLUMNS)
    foods = []
    for r in rows:
        if not r or not r[0]:
            continue
        foods.append([r[0], norm(r[3]), r[2]] + [num(r[idx[k]]) for k in keys])
    out = {
        "source": "Australian Food Composition Database - Release 3, Food Standards Australia New Zealand (2025). CC BY 4.0.",
        "basis": "per 100 g",
        "nutrients": keys,
        "columns": ["id", "name", "derivation"] + keys,
        "foods": foods,
    }
    with open(dest, "w") as f:
        json.dump(out, f, separators=(",", ":"))
    print(f"{len(foods)} foods, {len(keys)} nutrients -> {dest}")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
