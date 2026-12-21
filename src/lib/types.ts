export interface Ingredient {
  id: string;
  /** AFCD Public Food Key, e.g. F006143 */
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
