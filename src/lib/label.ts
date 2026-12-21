/**
 * Reading an Australian nutrition information panel (NIP): the fields a label lists, in the label's
 * own units, and a parser for OCR text of one.
 */
import type { NutrientKey } from './afcd';
import { DEF_BY_KEY } from './nutrients';

export interface LabelField {
  key: NutrientKey;
  label: string;
  /** Unit the label prints. */
  unit: string;
  /** Multiply the label value by this to get the app's unit. */
  factor: number;
  /** Shown before "more nutrients" is opened: what every NIP lists. */
  core?: boolean;
}

const f = (key: NutrientKey, label: string, unit: string, factor = 1, core = false): LabelField => ({ key, label, unit, factor, core });

/** In the order a label prints them. */
export const LABEL_FIELDS: LabelField[] = [
  f('energy', 'Energy', 'kJ', 1, true),
  f('protein', 'Protein', 'g', 1, true),
  f('fat', 'Fat, total', 'g', 1, true),
  f('satFat', '– saturated', 'g', 1, true),
  f('transFat', '– trans', 'g', 1000),
  f('polyFat', '– polyunsaturated', 'g'),
  f('monoFat', '– monounsaturated', 'g'),
  f('ala', '– omega-3 ALA', 'g'),
  f('epa', '– EPA', 'mg'),
  f('dha', '– DHA', 'mg'),
  f('cholesterol', 'Cholesterol', 'mg'),
  f('carbs', 'Carbohydrate', 'g', 1, true),
  f('sugars', '– sugars', 'g', 1, true),
  f('starch', '– starch', 'g'),
  f('fibre', 'Dietary fibre', 'g', 1, true),
  f('sodium', 'Sodium', 'mg', 1, true),
  f('potassium', 'Potassium', 'mg'),
  f('calcium', 'Calcium', 'mg'),
  f('iron', 'Iron', 'mg'),
  f('magnesium', 'Magnesium', 'mg'),
  f('zinc', 'Zinc', 'mg'),
  f('phosphorus', 'Phosphorus', 'mg'),
  f('iodine', 'Iodine', 'µg'),
  f('selenium', 'Selenium', 'µg'),
  f('vitA', 'Vitamin A', 'µg'),
  f('thiamin', 'Thiamin (B1)', 'mg'),
  f('riboflavin', 'Riboflavin (B2)', 'mg'),
  f('niacin', 'Niacin (B3)', 'mg'),
  f('b6', 'Vitamin B6', 'mg'),
  f('b12', 'Vitamin B12', 'µg'),
  f('folate', 'Folate', 'µg'),
  f('vitC', 'Vitamin C', 'mg'),
  f('vitD', 'Vitamin D', 'µg'),
  f('vitE', 'Vitamin E', 'mg'),
  f('caffeine', 'Caffeine', 'mg'),
];

/** Every other nutrient the app tracks, in its own unit, for the rare label that lists one. */
export const EXTRA_FIELDS: LabelField[] = Object.values(DEF_BY_KEY)
  .filter((d) => !LABEL_FIELDS.some((l) => l.key === d.key))
  .map((d) => f(d.key, d.label, d.unit));

/** Label value (label unit) -> app value. */
export const toApp = (field: LabelField, v: number) => v * field.factor;
export const fromApp = (field: LabelField, v: number) => v / field.factor;

export interface ParsedLabel {
  servingG?: number;
  /** Per 100 g, in the label's units, keyed by nutrient. */
  per100: Partial<Record<NutrientKey, number>>;
  /** Lines that matched a nutrient but where only one number was found, so the column is a guess. */
  unsure: NutrientKey[];
}

/** Line patterns, most specific first, so "saturated" doesn't count as total fat. */
const PATTERNS: [RegExp, NutrientKey][] = [
  [/energy|kilojoules?/i, 'energy'],
  [/protein/i, 'protein'],
  [/poly\s*-?\s*unsat/i, 'polyFat'],
  [/mono\s*-?\s*unsat/i, 'monoFat'],
  [/trans/i, 'transFat'],
  [/sat(urated|\.)/i, 'satFat'],
  [/omega|ala\b|linolenic/i, 'ala'],
  [/\bepa\b|eicosa/i, 'epa'],
  [/\bdha\b|docosa/i, 'dha'],
  [/cholest/i, 'cholesterol'],
  [/fat/i, 'fat'],
  [/sugars?/i, 'sugars'],
  [/starch/i, 'starch'],
  [/fib(re|er)/i, 'fibre'],
  [/carb/i, 'carbs'],
  [/sodium/i, 'sodium'],
  [/potassium/i, 'potassium'],
  [/calcium/i, 'calcium'],
  [/iron/i, 'iron'],
  [/magnesium/i, 'magnesium'],
  [/zinc/i, 'zinc'],
  [/phosph/i, 'phosphorus'],
  [/iodine/i, 'iodine'],
  [/selenium/i, 'selenium'],
  [/thiamin|\bb1\b/i, 'thiamin'],
  [/riboflavin|\bb2\b/i, 'riboflavin'],
  [/niacin|\bb3\b/i, 'niacin'],
  [/\bb6\b|pyridox/i, 'b6'],
  [/\bb12\b|cobalamin/i, 'b12'],
  [/folate|folic/i, 'folate'],
  [/vit(amin)?\.?\s*a\b/i, 'vitA'],
  [/vit(amin)?\.?\s*c\b/i, 'vitC'],
  [/vit(amin)?\.?\s*d\b/i, 'vitD'],
  [/vit(amin)?\.?\s*e\b/i, 'vitE'],
  [/caffeine/i, 'caffeine'],
];

const UNIT_TO_G: Record<string, number> = { g: 1, mg: 1e-3, ug: 1e-6, 'µg': 1e-6, mcg: 1e-6 };

interface Num { value: number; unit: string }

/** Numbers on a line with the unit printed after each (kj, cal, g, mg, µg, %, or ''). */
function numbers(line: string): Num[] {
  const out: Num[] = [];
  // OCR often reads "O" for 0 and "," for "." inside numbers.
  const clean = line.replace(/(\d)[oO]/g, '$10').replace(/(\d),(\d)/g, '$1.$2').replace(/<\s*/g, '');
  const re = /(\d+(?:\.\d+)?)\s*(kj|cal|kcal|mg|mcg|µg|ug|g|%)?/gi;
  for (const m of clean.matchAll(re)) {
    const unit = (m[2] ?? '').toLowerCase();
    // OCR reads a "g" straight after a one-decimal number as "9": "30.2g" -> "30.29".
    if (!unit && /^\d+\.\d9$/.test(m[1])) out.push({ value: Number(m[1].slice(0, -1)), unit: 'g' });
    else out.push({ value: Number(m[1]), unit });
  }
  return out;
}

const fieldUnit = (key: NutrientKey) => LABEL_FIELDS.find((x) => x.key === key)?.unit ?? DEF_BY_KEY[key]?.unit ?? 'g';

/** Convert a mass to the label field's unit (e.g. a "0.5 g" EPA reading to mg). */
function inFieldUnit(key: NutrientKey, n: Num): number {
  const want = fieldUnit(key).replace('µg', 'ug');
  const from = UNIT_TO_G[n.unit];
  const to = UNIT_TO_G[want];
  return from && to ? (n.value * from) / to : n.value;
}

/**
 * Pull per-100 g values out of OCR text of an Australian NIP. The panel has a per-serve column and a
 * per-100 g column (sometimes a %DI column between), so the last quantity on each line is per 100 g.
 */
export function parseLabelText(text: string): ParsedLabel {
  const per100: Partial<Record<NutrientKey, number>> = {};
  const unsure: NutrientKey[] = [];
  let servingG: number | undefined;

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const serve = line.match(/serv(?:ing|e)\s*size[^\d]*(\d+(?:[.,]\d+)?)\s*(g|ml)/i);
    if (serve) {
      servingG = Number(serve[1].replace(',', '.'));
      continue;
    }
    if (/servings?\s*per|per\s*serv|quantity|per\s*100/i.test(line) && !/\d+(\.\d+)?\s*(kj|mg|g)\b/i.test(line)) continue;
    const hit = PATTERNS.find(([re]) => re.test(line));
    if (!hit) continue;
    const key = hit[1];
    if (per100[key] != null) continue;
    let nums = numbers(line).filter((n) => n.unit !== '%');
    if (key === 'energy') {
      const kj = nums.filter((n) => n.unit === 'kj');
      const cal = nums.filter((n) => n.unit === 'cal' || n.unit === 'kcal');
      nums = kj.length ? kj : cal.map((n) => ({ value: n.value * 4.184, unit: 'kj' }));
      if (!nums.length) nums = numbers(line).filter((n) => n.unit === '' && n.value > 20);
    } else {
      // Drop label noise such as "B12" or "omega-3" that reads as a bare number before the values.
      const withUnit = nums.filter((n) => n.unit && n.unit !== 'kj' && n.unit !== 'cal');
      if (withUnit.length) nums = withUnit;
    }
    if (!nums.length) continue;
    if (nums.length === 1) unsure.push(key);
    const last = nums[nums.length - 1];
    per100[key] = Math.round(inFieldUnit(key, last) * 1000) / 1000;
  }
  return { servingG, per100, unsure };
}
