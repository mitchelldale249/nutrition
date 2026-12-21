import raw from '../data/afcd.json';
import cofidRaw from '../data/cofid.json';

export type NutrientKey =
  | 'energy' | 'protein' | 'fat' | 'satFat' | 'monoFat' | 'polyFat' | 'transFat'
  | 'carbs' | 'sugars' | 'freeSugars' | 'starch' | 'resistantStarch' | 'fibre' | 'water'
  | 'calcium' | 'copper' | 'iodine' | 'iron' | 'magnesium' | 'manganese' | 'phosphorus'
  | 'potassium' | 'selenium' | 'sodium' | 'zinc'
  | 'vitA' | 'thiamin' | 'riboflavin' | 'niacin' | 'pantothenic' | 'b6' | 'biotin' | 'b12'
  | 'folate' | 'vitC' | 'vitD' | 'vitE'
  | 'la' | 'ala' | 'epa' | 'dpa' | 'dha' | 'lcOmega3' | 'cholesterol' | 'caffeine';

export interface Food {
  id: string;
  name: string;
  derivation: string;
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
  return { id: row[0] as string, name: row[1] as string, derivation: row[2] as string, n, est };
});

const byId = new Map(FOODS.map((f) => [f.id, f]));

export function getFood(id: string): Food | undefined {
  return byId.get(id);
}

/** Every word of the query must appear in the food name (any order). */
export function searchFoods(query: string, limit = 40): Food[] {
  const words = query.toLowerCase().split(/[\s,]+/).filter(Boolean);
  if (!words.length) return [];
  const hits = FOODS.filter((f) => {
    const name = f.name.toLowerCase();
    return words.every((w) => name.includes(w));
  });
  // Names that start with the first word rank first, then shorter names.
  hits.sort((a, b) => {
    const as = a.name.toLowerCase().startsWith(words[0]) ? 0 : 1;
    const bs = b.name.toLowerCase().startsWith(words[0]) ? 0 : 1;
    return as - bs || a.name.length - b.name.length;
  });
  return hits.slice(0, limit);
}
