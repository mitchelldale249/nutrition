import type { NutrientKey } from './afcd';

export interface Ingredient {
  id: string;
  /** AFCD Public Food Key (e.g. F006143), or the id of one of your own foods. */
  foodId: string;
  /** Grams for the whole recipe (all servings). */
  grams: number;
  /** What was actually bought, or why this AFCD food was chosen. */
  note?: string;
}

export interface Meal {
  id: string;
  name: string;
  /** How many servings the ingredient list makes. */
  servings: number;
  notes?: string;
  ingredients: Ingredient[];
}

export interface PlanEntry {
  id: string;
  mealId: string;
  servings: number;
}

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;

/** One list of entries per day, Monday first. */
export type Plan = PlanEntry[][];

/** A branded or hand-entered food. Values are per 100 g; a nutrient that's absent isn't on the label. */
export interface CustomFood {
  id: string;
  name: string;
  brand?: string;
  /** custom: typed in or read from a label photo. off: imported from Open Food Facts. */
  source: 'custom' | 'off';
  barcode?: string;
  /** Grams in one serve, from the label. */
  servingG?: number;
  /** AFCD food whose values fill in what the label doesn't list, scaled to this product's macros. */
  generic?: string;
  n: Partial<Record<NutrientKey, number>>;
  notes?: string;
  addedAt: string;
}
