import raw from '../data/afcd.json';
import cofidRaw from '../data/cofid.json';
import type { CustomFood } from './types';

export type NutrientKey =
  | 'energy' | 'protein' | 'fat' | 'satFat' | 'monoFat' | 'polyFat' | 'transFat'
  | 'carbs' | 'sugars' | 'freeSugars' | 'starch' | 'resistantStarch' | 'fibre' | 'water'
  | 'calcium' | 'copper' | 'iodine' | 'iron' | 'magnesium' | 'manganese' | 'phosphorus'
  | 'potassium' | 'selenium' | 'sodium' | 'zinc'
  | 'vitA' | 'thiamin' | 'riboflavin' | 'niacin' | 'pantothenic' | 'b6' | 'biotin' | 'b12'
  | 'folate' | 'vitC' | 'vitD' | 'vitE'
  | 'la' | 'ala' | 'epa' | 'dpa' | 'dha' | 'lcOmega3' | 'cholesterol' | 'caffeine';

export type FoodSource = 'afcd' | 'custom' | 'off';

export interface Food {
  id: string;
  name: string;
  derivation: string;
  /** Where the values come from: the AFCD, a food you entered, or Open Food Facts. */
  source: FoodSource;
  brand?: string;
  /** Per 100 g. null = no value in the AFCD or the gap-fill source. */
  n: Record<NutrientKey, number | null>;
  /** Nutrients whose value is a CoFID estimate (AFCD had none), with the CoFID food used. */
  est: Partial<Record<NutrientKey, string>>;
}

interface CofidData {
  source: string;
  foods: Record<string, { code: string; name: string; note: string; n: Partial<Record<NutrientKey, number>> }>;
}

const cofid = cofidRaw as unknown as CofidData;
export const COFID_SOURCE = cofid.source;

interface RawData {
  source: string;
  nutrients: NutrientKey[];
  foods: (string | number | null)[][];
}

const data = raw as unknown as RawData;

export const AFCD_SOURCE = data.source;
export const NUTRIENT_KEYS = data.nutrients;

export const FOODS: Food[] = data.foods.map((row) => {
  const n = {} as Record<NutrientKey, number | null>;
  const est: Partial<Record<NutrientKey, string>> = {};
  const fill = cofid.foods[row[0] as string];
  data.nutrients.forEach((k, i) => {
    n[k] = row[3 + i] as number | null;
    const v = fill?.n[k];
    if (n[k] == null && v != null) {
      n[k] = v;
      est[k] = fill.name;
    }
  });
  return { id: row[0] as string, name: row[1] as string, derivation: row[2] as string, source: 'afcd' as const, n, est };
});

const byId = new Map(FOODS.map((f) => [f.id, f]));

/** Branded and hand-entered foods, kept in the app state and registered here so lookups find them. */
let custom: Food[] = [];
let customById = new Map<string, Food>();
let lastList: readonly CustomFood[] | null = null;

export function customToFood(c: CustomFood): Food {
  const n = {} as Record<NutrientKey, number | null>;
  data.nutrients.forEach((k) => (n[k] = c.n[k] ?? null));
  // Labels list EPA/DHA separately at most; derive the long-chain total when it's absent.
  if (n.lcOmega3 == null && (n.epa != null || n.dpa != null || n.dha != null)) {
    n.lcOmega3 = (n.epa ?? 0) + (n.dpa ?? 0) + (n.dha ?? 0);
  }
  const from = c.source === 'off' ? 'Open Food Facts' : 'Nutrition label';
  return { id: c.id, name: c.brand ? `${c.name} (${c.brand})` : c.name, brand: c.brand, derivation: from, source: c.source, n, est: {} };
}

export function registerCustomFoods(list: readonly CustomFood[]) {
  if (list === lastList) return;
  lastList = list;
  custom = list.map(customToFood);
  customById = new Map(custom.map((f) => [f.id, f]));
}

export function getFood(id: string): Food | undefined {
  return customById.get(id) ?? byId.get(id);
}

function rank(list: Food[], words: string[]): Food[] {
  const hits = list.filter((f) => {
    const name = f.name.toLowerCase();
    return words.every((w) => name.includes(w));
  });
  // Names that start with the first word rank first, then shorter names.
  hits.sort((a, b) => {
    const as = a.name.toLowerCase().startsWith(words[0]) ? 0 : 1;
    const bs = b.name.toLowerCase().startsWith(words[0]) ? 0 : 1;
    return as - bs || a.name.length - b.name.length;
  });
  return hits;
}

/** Every word of the query must appear in the food name (any order). Your own foods come first. */
export function searchFoods(query: string, limit = 40): Food[] {
  const words = query.toLowerCase().split(/[\s,]+/).filter(Boolean);
  if (!words.length) return [];
  return [...rank(custom, words), ...rank(FOODS, words)].slice(0, limit);
}
