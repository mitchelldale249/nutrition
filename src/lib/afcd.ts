import raw from '../data/afcd.json';
import cofidRaw from '../data/cofid.json';
import { BASIS_LABEL, inferMissing, type Inferred } from './infer';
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

/** The label's values, with the long-chain omega-3 total derived from EPA/DPA/DHA when absent. */
function labelValues(c: CustomFood): Record<NutrientKey, number | null> {
  const n = {} as Record<NutrientKey, number | null>;
  data.nutrients.forEach((k) => (n[k] = c.n[k] ?? null));
  if (n.lcOmega3 == null && (n.epa != null || n.dpa != null || n.dha != null)) {
    n.lcOmega3 = (n.epa ?? 0) + (n.dpa ?? 0) + (n.dha ?? 0);
  }
  return n;
}

/** What a custom food's generic equivalent would fill in, before it's saved. */
export function inferForCustom(c: CustomFood): Partial<Record<NutrientKey, Inferred>> {
  const generic = c.generic ? byId.get(c.generic) : undefined;
  return generic ? inferMissing(labelValues(c), generic.n, data.nutrients) : {};
}

export function customToFood(c: CustomFood): Food {
  const n = labelValues(c);
  const est: Partial<Record<NutrientKey, string>> = {};
  const generic = c.generic ? byId.get(c.generic) : undefined;
  if (generic) {
    for (const [k, inf] of Object.entries(inferMissing(n, generic.n, data.nutrients)) as [NutrientKey, Inferred][]) {
      n[k] = inf.value;
      est[k] = `inferred from ${generic.name} (×${inf.ratio.toFixed(2)} ${BASIS_LABEL[inf.basis]})`;
    }
  }
  const from = c.source === 'off' ? 'Open Food Facts' : 'Nutrition label';
  return { id: c.id, name: c.brand ? `${c.name} (${c.brand})` : c.name, brand: c.brand, derivation: from, source: c.source, n, est };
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
export function searchFoods(query: string, limit = 40, { afcdOnly = false } = {}): Food[] {
  const words = query.toLowerCase().split(/[\s,]+/).filter(Boolean);
  if (!words.length) return [];
  return [...(afcdOnly ? [] : rank(custom, words)), ...rank(FOODS, words)].slice(0, limit);
}

const STOP = new Set(['and', 'with', 'the', 'for', 'from', 'free', 'style', 'natural', 'original', 'classic', 'light', 'lite', 'australian', 'pack']);

const stem = (w: string) => w.replace(/ies$/, 'y').replace(/(?<!s)s$/, '');
const tokens = (text: string) => text.toLowerCase().split(/[^a-z]+/).filter(Boolean).map(stem);
const tokenCache = new Map<string, Set<string>>();

/** How different two foods' make-up is: protein/fat/carb shares of solids, plus overall concentration. */
function macroDistance(a: Partial<Record<NutrientKey, number | null>>, b: Partial<Record<NutrientKey, number | null>>): number {
  const sa = (a.protein ?? 0) + (a.fat ?? 0) + (a.carbs ?? 0);
  const sb = (b.protein ?? 0) + (b.fat ?? 0) + (b.carbs ?? 0);
  if (sa <= 0 || sb <= 0) return 10;
  const share = (['protein', 'fat', 'carbs'] as const).reduce((d, k) => d + Math.abs((a[k] ?? 0) / sa - (b[k] ?? 0) / sb), 0);
  return share + Math.abs(Math.log(sa / sb));
}

/**
 * AFCD foods that share words with a product's name, closest make-up first: starting points for
 * its generic equivalent. Pass the label's macros to rank by protein/fat/carb similarity.
 */
export function suggestGenerics(name: string, brand = '', macros: Partial<Record<NutrientKey, number>> = {}, limit = 4): Food[] {
  const skip = new Set(tokens(brand));
  const words = [...new Set(tokens(name))].filter((w) => w.length >= 3 && !STOP.has(w) && !skip.has(w));
  if (!words.length) return [];
  const hasMacros = macros.protein != null && macros.fat != null && macros.carbs != null;
  const scored = FOODS.map((f) => {
    let t = tokenCache.get(f.id);
    if (!t) tokenCache.set(f.id, (t = new Set(tokens(f.name))));
    const score = words.filter((w) => t.has(w)).length;
    return { f, score, dist: hasMacros ? macroDistance(macros, f.n) : f.name.length / 100 };
  }).filter((x) => x.score > 0);
  scored.sort((a, b) => b.score - a.score || a.dist - b.dist);
  return scored.slice(0, limit).map((x) => x.f);
}
