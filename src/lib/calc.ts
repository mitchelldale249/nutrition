import { getFood, NUTRIENT_KEYS, type NutrientKey } from './afcd';
import { KJ_PER_G, KJ_PER_KCAL } from './nutrients';
import type { Meal, Plan } from './types';

export interface Totals {
  values: Record<NutrientKey, number>;
  /** Food names with no AFCD value for that nutrient, so the total is a lower bound. */
  missing: Partial<Record<NutrientKey, string[]>>;
  /** Food names whose value is a UK CoFID estimate because the AFCD has none. */
  estimated: Partial<Record<NutrientKey, string[]>>;
  grams: number;
}

export function emptyTotals(): Totals {
  const values = {} as Record<NutrientKey, number>;
  NUTRIENT_KEYS.forEach((k) => (values[k] = 0));
  return { values, missing: {}, estimated: {}, grams: 0 };
}

export function addInto(target: Totals, src: Totals, factor = 1): Totals {
  NUTRIENT_KEYS.forEach((k) => {
    target.values[k] += src.values[k] * factor;
    if (factor > 0) {
      for (const list of ['missing', 'estimated'] as const) {
        const m = src[list][k];
        if (m?.length) target[list][k] = [...new Set([...(target[list][k] ?? []), ...m])];
      }
    }
  });
  target.grams += src.grams * factor;
  return target;
}

/** Totals for the whole recipe. */
export function recipeTotals(meal: Meal): Totals {
  const t = emptyTotals();
  for (const ing of meal.ingredients) {
    const food = getFood(ing.foodId);
    if (!food || !(ing.grams > 0)) continue;
    const f = ing.grams / 100;
    t.grams += ing.grams;
    NUTRIENT_KEYS.forEach((k) => {
      const v = food.n[k];
      if (v == null) {
        (t.missing[k] ??= []).push(food.name);
      } else {
        t.values[k] += v * f;
        if (food.est[k]) (t.estimated[k] ??= []).push(food.name);
      }
    });
  }
  return t;
}

/** Totals for `servings` servings of a meal. */
export function mealTotals(meal: Meal, servings = 1): Totals {
  const per = servings / Math.max(meal.servings, 0.0001);
  return addInto(emptyTotals(), recipeTotals(meal), per);
}

export function dayTotals(plan: Plan, meals: Meal[], day: number): Totals {
  const t = emptyTotals();
  for (const e of plan[day] ?? []) {
    const meal = meals.find((m) => m.id === e.mealId);
    if (meal) addInto(t, mealTotals(meal, e.servings));
  }
  return t;
}

/** Average day across the week, and how much each meal adds to that average. */
export function weekAverage(plan: Plan, meals: Meal[]): { total: Totals; byMeal: Map<string, Totals> } {
  const total = emptyTotals();
  const byMeal = new Map<string, Totals>();
  plan.forEach((entries) =>
    entries.forEach((e) => {
      const meal = meals.find((m) => m.id === e.mealId);
      if (!meal) return;
      const t = mealTotals(meal, e.servings);
      addInto(total, t, 1 / 7);
      addInto(byMeal.get(meal.id) ?? byMeal.set(meal.id, emptyTotals()).get(meal.id)!, t, 1 / 7);
    }),
  );
  return { total, byMeal };
}

export function dayContributions(plan: Plan, meals: Meal[], day: number): Map<string, Totals> {
  const byMeal = new Map<string, Totals>();
  for (const e of plan[day] ?? []) {
    const meal = meals.find((m) => m.id === e.mealId);
    if (!meal) continue;
    const acc = byMeal.get(meal.id) ?? emptyTotals();
    byMeal.set(meal.id, addInto(acc, mealTotals(meal, e.servings)));
  }
  return byMeal;
}

export interface Macros {
  kcal: number;
  kj: number;
  protein: number;
  fat: number;
  carbs: number;
  fibre: number;
  fatPct: number;
  proteinPct: number;
  carbPct: number;
  fibrePer1000: number;
  satFatPct: number;
}

export function macros(t: Totals): Macros {
  const kj = t.values.energy;
  const kcal = kj / KJ_PER_KCAL;
  const pct = (g: number, f: number) => (kj > 0 ? ((g * f) / kj) * 100 : 0);
  return {
    kj,
    kcal,
    protein: t.values.protein,
    fat: t.values.fat,
    carbs: t.values.carbs,
    fibre: t.values.fibre,
    fatPct: pct(t.values.fat, KJ_PER_G.fat),
    proteinPct: pct(t.values.protein, KJ_PER_G.protein),
    carbPct: pct(t.values.carbs, KJ_PER_G.carbs),
    satFatPct: pct(t.values.satFat, KJ_PER_G.fat),
    fibrePer1000: kcal > 0 ? (t.values.fibre / kcal) * 1000 : 0,
  };
}
