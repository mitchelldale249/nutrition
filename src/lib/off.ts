/**
 * Open Food Facts (openfoodfacts.org): an open database of packaged foods, licensed under the ODbL.
 * Values are usually just the label's macros. A nutrient that a product doesn't list stays unknown.
 */
import type { NutrientKey } from './afcd';
import { DEF_BY_KEY } from './nutrients';
import type { CustomFood } from './types';

const SEARCH = 'https://search.openfoodfacts.org/search';
const PRODUCT = 'https://world.openfoodfacts.org/api/v2/product/';
const FIELDS = 'code,product_name,product_name_en,brands,quantity,serving_size,serving_quantity,nutriments,countries';

export interface OffProduct {
  code: string;
  product_name?: string;
  product_name_en?: string;
  brands?: string | string[];
  quantity?: string;
  serving_size?: string;
  serving_quantity?: number | string;
  nutriments?: Record<string, number | string | undefined>;
  countries?: string[] | string;
}

/** OFF nutriment name -> our key. OFF stores every `_100g` value in grams, except energy (kJ). */
const OFF_KEYS: [string, NutrientKey][] = [
  ['proteins', 'protein'],
  ['fat', 'fat'],
  ['saturated-fat', 'satFat'],
  ['monounsaturated-fat', 'monoFat'],
  ['polyunsaturated-fat', 'polyFat'],
  ['trans-fat', 'transFat'],
  ['carbohydrates', 'carbs'],
  ['sugars', 'sugars'],
  ['starch', 'starch'],
  ['fiber', 'fibre'],
  ['sodium', 'sodium'],
  ['calcium', 'calcium'],
  ['copper', 'copper'],
  ['iodine', 'iodine'],
  ['iron', 'iron'],
  ['magnesium', 'magnesium'],
  ['manganese', 'manganese'],
  ['phosphorus', 'phosphorus'],
  ['potassium', 'potassium'],
  ['selenium', 'selenium'],
  ['zinc', 'zinc'],
  ['vitamin-a', 'vitA'],
  ['vitamin-b1', 'thiamin'],
  ['vitamin-b2', 'riboflavin'],
  ['vitamin-pp', 'niacin'],
  ['pantothenic-acid', 'pantothenic'],
  ['vitamin-b6', 'b6'],
  ['biotin', 'biotin'],
  ['vitamin-b12', 'b12'],
  ['vitamin-b9', 'folate'],
  ['folates', 'folate'],
  ['vitamin-c', 'vitC'],
  ['vitamin-d', 'vitD'],
  ['vitamin-e', 'vitE'],
  ['linoleic-acid', 'la'],
  ['alpha-linolenic-acid', 'ala'],
  ['eicosapentaenoic-acid', 'epa'],
  ['docosapentaenoic-acid', 'dpa'],
  ['docosahexaenoic-acid', 'dha'],
  ['cholesterol', 'cholesterol'],
  ['caffeine', 'caffeine'],
];

const PER_GRAM: Record<string, number> = { g: 1, mg: 1000, 'µg': 1e6 };

function num(v: unknown): number | undefined {
  const x = typeof v === 'string' ? Number(v) : v;
  return typeof x === 'number' && Number.isFinite(x) && x >= 0 ? x : undefined;
}

/** Per-100 g values in this app's units. */
export function offNutrients(nutriments: OffProduct['nutriments'] = {}): Partial<Record<NutrientKey, number>> {
  const out: Partial<Record<NutrientKey, number>> = {};
  const kj = num(nutriments['energy-kj_100g']) ?? num(nutriments['energy_100g']);
  const kcal = num(nutriments['energy-kcal_100g']);
  if (kj != null) out.energy = kj;
  else if (kcal != null) out.energy = kcal * 4.184;
  for (const [off, key] of OFF_KEYS) {
    const v = num(nutriments[`${off}_100g`]);
    if (v == null || out[key] != null) continue;
    out[key] = v * (PER_GRAM[DEF_BY_KEY[key]?.unit ?? 'g'] ?? 1);
  }
  if (out.sodium == null) {
    const salt = num(nutriments['salt_100g']);
    if (salt != null) out.sodium = (salt / 2.5) * 1000;
  }
  return out;
}

function brandOf(p: OffProduct): string | undefined {
  const b = Array.isArray(p.brands) ? p.brands[0] : p.brands?.split(',')[0];
  return b?.replace(/^[a-z]{2}:/, '').trim() || undefined;
}

export function offName(p: OffProduct): string {
  return (p.product_name_en || p.product_name || '').trim() || `Product ${p.code}`;
}

export function isAustralian(p: OffProduct): boolean {
  const c = Array.isArray(p.countries) ? p.countries.join(',') : p.countries ?? '';
  return /australia/i.test(c);
}

export function offToCustom(p: OffProduct): CustomFood {
  const serving = num(p.serving_quantity);
  return {
    id: `OFF-${p.code}`,
    name: offName(p),
    brand: brandOf(p),
    source: 'off',
    barcode: p.code,
    servingG: serving && serving > 0 ? serving : undefined,
    n: offNutrients(p.nutriments),
    addedAt: new Date().toISOString(),
  };
}

/** A product is only useful here if it has energy and at least the protein/fat/carb split. */
export function hasMacros(p: OffProduct): boolean {
  const n = offNutrients(p.nutriments);
  return n.energy != null && n.protein != null && n.fat != null && n.carbs != null;
}

async function getJson(url: string, signal?: AbortSignal) {
  const res = await fetch(url, { signal });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Open Food Facts answered ${res.status}. Try again in a minute.`);
  return res.json();
}

/** Full-text search. Australian products first; pass australiaOnly=false to search every country. */
export async function searchOff(query: string, { australiaOnly = true, signal }: { australiaOnly?: boolean; signal?: AbortSignal } = {}): Promise<OffProduct[]> {
  const q = query.replace(/["\\:]/g, ' ').trim();
  if (!q) return [];
  const full = australiaOnly ? `${q} countries:"en:australia"` : q;
  const url = `${SEARCH}?q=${encodeURIComponent(full)}&page_size=30&fields=${FIELDS}`;
  const data = await getJson(url, signal);
  const hits: OffProduct[] = data?.hits ?? [];
  return hits.filter((h) => h.code);
}

/** Look a product up by its barcode. Returns null when OFF doesn't know it. */
export async function lookupBarcode(code: string, signal?: AbortSignal): Promise<OffProduct | null> {
  const clean = code.replace(/\D/g, '');
  if (!clean) return null;
  const data = await getJson(`${PRODUCT}${clean}.json?fields=${FIELDS}`, signal);
  return data?.status === 1 && data.product ? { ...data.product, code: data.code ?? clean } : null;
}
