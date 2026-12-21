import { describe, expect, it } from 'vitest';
import { getFood, registerCustomFoods, suggestGenerics } from './afcd';
import { inferMissing, ratioFor } from './infer';
import { recipeTotals } from './calc';
import type { CustomFood } from './types';

const generic = { energy: 400, protein: 10, fat: 4, carbs: 20, sugars: 5, water: 66, vitA: 40, calcium: 120, zinc: 1, fibre: 2, freeSugars: 2 };

describe('inferMissing', () => {
  it('scales by the part of the food each nutrient lives in', () => {
    const branded = { energy: 500, protein: 15, fat: 2, carbs: 25, sugars: 10 };
    const inf = inferMissing(branded, generic, ['vitA', 'calcium', 'zinc', 'water', 'freeSugars', 'protein', 'sugars']);
    expect(inf.vitA).toMatchObject({ basis: 'fat', ratio: 0.5, value: 20 });
    // solids 42 vs 34
    expect(inf.calcium!.basis).toBe('solids');
    expect(inf.calcium!.value).toBeCloseTo((120 * 42) / 34);
    expect(inf.water!.value).toBeCloseTo((66 * 58) / 66);
    expect(inf.freeSugars).toMatchObject({ basis: 'sugars', ratio: 2 });
    // Label values are left alone.
    expect(inf.protein).toBeUndefined();
    expect(inf.sugars).toBeUndefined();
  });

  it('falls back to solids when the generic has almost none of the basis', () => {
    const inf = inferMissing({ protein: 10, fat: 1, carbs: 5 }, { protein: 10, fat: 0.1, carbs: 5, vitE: 0.5 }, ['vitE']);
    expect(inf.vitE!.basis).toBe('solids');
  });

  it('gives no ratio without the macros it needs', () => {
    expect(ratioFor('fat', { protein: 5 }, generic)).toBeNull();
  });
});

describe('custom food with a generic equivalent', () => {
  it('fills micros in totals and marks them as estimates', () => {
    const oats = getFood('F006143')!;
    const food: CustomFood = {
      id: 'food-oats', name: 'Quick oats', brand: 'Coles', source: 'custom', generic: 'F006143',
      n: { energy: 1600, protein: 13, fat: 8, carbs: 60, satFat: 1.5, sugars: 1, fibre: 10, sodium: 5 },
      addedAt: '2026-12-21T00:00:00Z',
    };
    registerCustomFoods([food]);
    const f = getFood('food-oats')!;
    expect(f.n.fibre).toBe(10);
    expect(f.n.magnesium).toBeGreaterThan(0);
    expect(f.est.magnesium).toMatch(/inferred from/);
    expect(f.est.fibre).toBeUndefined();
    const ratio = (13 + 8 + 60) / ((oats.n.protein ?? 0) + (oats.n.fat ?? 0) + (oats.n.carbs ?? 0));
    expect(f.n.magnesium!).toBeCloseTo(oats.n.magnesium! * ratio);
    const t = recipeTotals({ id: 'm', name: 'm', servings: 1, ingredients: [{ id: 'i', foodId: 'food-oats', grams: 100 }] });
    expect(t.estimated.magnesium).toEqual(['Quick oats (Coles)']);
    expect(t.missing.magnesium).toBeUndefined();
  });

  it('suggests AFCD foods from the product name', () => {
    expect(suggestGenerics('Greek Yoghurt', 'Chobani').some((f) => /yoghurt/i.test(f.name))).toBe(true);
    expect(suggestGenerics('Rolled oats').some((f) => f.id === 'F006143')).toBe(true);
  });
});
