"""Suggest CoFID matches for every AFCD food with a copper, manganese,
pantothenic acid or biotin gap, and write them to scripts/cofid_auto_matches.csv.

A match needs (1) a similar name: weighted word overlap, the AFCD food's
first word among the CoFID name's first two words, and no clash of cooking state (raw vs
boiled, etc.), and (2) similar composition: water within 15 g/100 g, and protein
and fat close as a share of dry matter. build_cofid.py scales the borrowed
values by the ratio of dry matter, so a juicier or drier variety is adjusted. Hand matches in scripts/cofid_matches.csv take precedence
over these in build_cofid.py.

Usage:
  python3 scripts/match_cofid.py cofid.xlsx src/data/afcd.json scripts/cofid_auto_matches.csv
"""
import csv
import json
import math
import re
import sys
from collections import Counter

import openpyxl

GAPS = ["copper", "manganese", "pantothenic", "biotin"]
CF_COLS = {"copper": ("1.4 Inorganics", "Copper (mg)"), "manganese": ("1.4 Inorganics", "Manganese (mg)"),
           "pantothenic": ("1.5 Vitamins", "Pantothenate (mg)"), "biotin": ("1.5 Vitamins", "Biotin (µg)")}
STOP = {"and", "with", "or", "in", "of", "the", "a", "fresh", "purchased", "commercial", "average", "retail",
        "regular", "type", "style", "flesh", "only", "homemade", "not", "further", "defined", "nfd", "eg", "e",
        "peeled", "unpeeled", "drained", "whole", "common", "kernel", "edible", "portion", "fillet", "skinless"}
SYN = {"yoghurt": "yogurt", "soya": "soy", "chili": "chilli", "minced": "mince", "wholemeal": "wholemeal",
       "wholegrain": "wholemeal", "capsicum": "pepper", "zucchini": "courgette", "eggplant": "aubergine",
       "prawn": "prawn", "rockmelon": "melon", "cantaloupe": "melon", "silverbeet": "chard",
       "snowpea": "mangetout", "beetroot": "beetroot", "coriander": "coriander", "unsalted": "unsalted",
       "skim": "skimmed", "lamb": "lamb", "chickpea": "chickpea", "garbanzo": "chickpea"}
STATE = {"raw", "boiled", "fried", "baked", "grilled", "roasted", "roast", "stewed", "steamed", "microwaved",
         "cooked", "toasted", "canned", "dried", "frozen", "poached", "braised", "barbecued", "smoked",
         "uncooked", "dry"}
# Suggestions checked by hand and rejected (wrong food despite a passing score).
REJECT = {
    "F000422",  # butter bean -> green bean
    "F002170",  # plain butter cake -> carrot cake
    "F001708",  # corn flakes -> bran flakes
    "F004099",  # apple fruit drink -> cranberry drink
    "F001548",  # organic bread (unspecified flour) -> wholemeal
    "F002111",  # iced chocolate cake -> carrot cake
    "F005175",  # preserved (salted) lemon -> fresh lemon
    "F008036",  # cheese/cream pasta sauce -> tomato sauce
    "F009904",  # damper -> wholemeal toast
    "F001811",  # puffed rice -> puffed wheat
    "F002955",  # cider: alcohol skews the dry-matter scaling against low-alcohol cider
}
STATE_SYN = {"uncooked": "raw", "roast": "roasted", "dry": "dried"}


def tokens(name):
    name = re.sub(r"no added (fat|salt|sugar)", "", name.lower())
    out = []
    for w in re.findall(r"[a-z]+", name.lower()):
        if w.endswith("ies") and len(w) > 4:
            w = w[:-3] + "y"
        elif w.endswith("oes") and len(w) > 4:
            w = w[:-2]
        elif w.endswith("s") and not w.endswith("ss") and len(w) > 3:
            w = w[:-1]
        w = SYN.get(w, w)
        if w not in STOP:
            out.append(w)
    return out


def num(v):
    s = str(v if v is not None else "").strip()
    if s == "Tr":
        return 0.0
    try:
        return float(s)
    except ValueError:
        return None


def close(a, b, abs_tol, rel_tol):
    if a is None or b is None:
        return False
    return abs(a - b) <= max(abs_tol, rel_tol * max(a, b))


def dry_share(x, water):
    return 100 * x / max(100 - water, 1)


def similar(water, protein, fat, c):
    """Water within 15 g, and protein and fat close as a share of dry matter."""
    if None in (water, protein, fat, c["water"], c["protein"], c["fat"]):
        return False
    if abs(water - c["water"]) > 15:
        return False
    return (close(dry_share(protein, water), dry_share(c["protein"], c["water"]), 5, 0.3)
            and close(dry_share(fat, water), dry_share(c["fat"], c["water"]), 5, 0.35))


def main(cofid_path, afcd_path, dest):
    wb = openpyxl.load_workbook(cofid_path, read_only=True)
    sheet_rows = {}
    for s in {"1.3 Proximates", "1.4 Inorganics", "1.5 Vitamins"}:
        rows = list(wb[s].iter_rows(values_only=True))
        sheet_rows[s] = (rows[0], {r[0]: r for r in rows[3:] if r and r[0]})
    ph, prox = sheet_rows["1.3 Proximates"]
    cf = []
    for code, r in prox.items():
        vals = {}
        for k, (s, col) in CF_COLS.items():
            h, rows = sheet_rows[s]
            row = rows.get(code)
            vals[k] = num(row[h.index(col)]) if row else None
        if all(v is None for v in vals.values()):
            continue
        ctoks = tokens(r[1])
        cf.append({"code": code, "name": r[1], "tok": set(ctoks), "head": set(ctoks[:2]),
                   "water": num(r[ph.index("Water (g)")]), "protein": num(r[ph.index("Protein (g)")]),
                   "fat": num(r[ph.index("Fat (g)")]), "vals": vals})
    df = Counter(t for c in cf for t in c["tok"])
    idf = lambda t: math.log((len(cf) + 1) / (df.get(t, 0) + 1)) + 1

    afcd = json.load(open(afcd_path))
    ki = {k: 3 + afcd["nutrients"].index(k) for k in GAPS + ["water", "protein", "fat"]}
    out = []
    for row in afcd["foods"]:
        gaps = [k for k in GAPS if row[ki[k]] is None]
        if not gaps or row[0] in REJECT:
            continue
        at = tokens(row[1])
        aset = set(at)
        astate = {STATE_SYN.get(t, t) for t in aset & STATE}
        best = None
        for c in cf:
            if not at or at[0] not in c["head"]:
                continue
            cstate = {STATE_SYN.get(t, t) for t in c["tok"] & STATE}
            if astate and cstate and not (astate & cstate):
                continue
            if bool(astate) != bool(cstate) and (astate | cstate) - {"raw"}:
                continue  # one side cooked/processed, the other unstated
            inter = sum(idf(t) for t in aset & c["tok"])
            union = sum(idf(t) for t in aset | c["tok"])
            score = inter / union
            if score < 0.4:
                continue
            if not similar(row[ki["water"]], row[ki["protein"]], row[ki["fat"]], c):
                continue
            if not any(c["vals"][k] is not None for k in gaps):
                continue
            # Among names that fit, prefer the closer composition.
            w, pr, ft = row[ki["water"]], row[ki["protein"]], row[ki["fat"]]
            score -= 0.005 * (abs(dry_share(pr, w) - dry_share(c["protein"], c["water"]))
                              + abs(dry_share(ft, w) - dry_share(c["fat"], c["water"]))) + 0.002 * abs(w - c["water"])
            if best is None or score > best[0]:
                best = (score, c)
        if best:
            out.append({"afcd_id": row[0], "afcd_name": row[1], "cofid_code": best[1]["code"],
                        "cofid_name": best[1]["name"], "score": round(best[0], 2)})
    with open(dest, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=["afcd_id", "afcd_name", "cofid_code", "cofid_name", "score"])
        w.writeheader()
        w.writerows(out)
    print(f"{len(out)} matches -> {dest}")


if __name__ == "__main__":
    main(*sys.argv[1:4])
