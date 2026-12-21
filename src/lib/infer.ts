/**
 * Filling the nutrients a branded label doesn't list from a generic AFCD equivalent.
 *
 * A nutrient is assumed to travel with the part of the food it lives in, so the generic's value is
 * scaled by how much more or less of that part the branded product has:
 * - fat-soluble vitamins, fatty acids and cholesterol scale with total fat;
 * - sugars and starch scale with carbohydrate (free sugars with sugars where both are known);
 * - water scales with what isn't protein, fat or carbohydrate;
 * - everything else (minerals, water-soluble vitamins, fibre, caffeine) scales with solids
 *   (protein + fat + carbohydrate), which corrects for a product being more concentrated or diluted.
 * Values the label gives are never changed. Fortified products will have more of the added
 * nutrients than this predicts.
 */
import type { NutrientKey } from './afcd';

export type Basis = 'fat' | 'carbs' | 'sugars' | 'solids' | 'water' | 'same';

export const BASIS_LABEL: Record<Basis, string> = {
  fat: 'by fat',
  carbs: 'by carbohydrate',
  sugars: 'by sugars',
  solids: 'by protein + fat + carbs',
  water: 'by water',
  same: 'as is',
};

const FAT: NutrientKey[] = ['vitA', 'vitD', 'vitE', 'satFat', 'monoFat', 'polyFat', 'transFat', 'la', 'ala', 'epa', 'dpa', 'dha', 'lcOmega3', 'cholesterol'];
const CARB: NutrientKey[] = ['sugars', 'starch', 'resistantStarch'];
/** Macros themselves: only filled (unscaled) if the label somehow lacks them. */
const MACROS: NutrientKey[] = ['energy', 'protein', 'fat', 'carbs'];

export function basisFor(k: NutrientKey): Basis {
  if (FAT.includes(k)) return 'fat';
  if (CARB.includes(k)) return 'carbs';
  if (k === 'freeSugars') return 'sugars';
  if (k === 'water') return 'water';
  if (MACROS.includes(k)) return 'same';
  return 'solids';
}

type Values = Partial<Record<NutrientKey, number | null>>;

const solids = (n: Values) => (n.protein ?? 0) + (n.fat ?? 0) + (n.carbs ?? 0);

/** Below this (g/100 g) a ratio is too unstable to trust, so solids are used instead. */
const MIN_BASE = 0.5;

/** The factor for one basis, or null when the two foods can't be compared on it. */
export function ratioFor(basis: Basis, branded: Values, generic: Values): number | null {
  const r = (a: number | null | undefined, b: number | null | undefined) => (a != null && b != null && b >= MIN_BASE ? a / b : null);
  switch (basis) {
    case 'same':
      return 1;
    case 'fat':
      return r(branded.fat, generic.fat);
    case 'carbs':
      return r(branded.carbs, generic.carbs);
    case 'sugars':
      return r(branded.sugars, generic.sugars) ?? r(branded.carbs, generic.carbs);
    case 'water': {
      const b = 100 - solids(branded);
      const g = 100 - solids(generic);
      return b >= 0 && g >= MIN_BASE ? b / g : null;
    }
    case 'solids':
      return r(solids(branded), solids(generic));
  }
}

export interface Inferred {
  value: number;
  basis: Basis;
  ratio: number;
}

/**
 * Values for every nutrient the label lacks and the generic has. When a food has too little of the
 * nutrient's own basis to compare (e.g. fat in a fat-free yoghurt), solids are used instead.
 */
export function inferMissing(branded: Values, generic: Values, keys: readonly NutrientKey[]): Partial<Record<NutrientKey, Inferred>> {
  const out: Partial<Record<NutrientKey, Inferred>> = {};
  for (const k of keys) {
    if (branded[k] != null) continue;
    const g = generic[k];
    if (g == null) continue;
    let basis = basisFor(k);
    let ratio = ratioFor(basis, branded, generic);
    if (ratio == null && basis !== 'solids') {
      basis = 'solids';
      ratio = ratioFor('solids', branded, generic);
    }
    if (ratio == null) continue;
    out[k] = { value: g * ratio, basis, ratio };
  }
  return out;
}

/** A generic whose macros differ this much is probably not a close match. */
export function looksLikePoorMatch(branded: Values, generic: Values): boolean {
  const r = ratioFor('solids', branded, generic);
  return r == null || r > 2 || r < 0.5;
}
