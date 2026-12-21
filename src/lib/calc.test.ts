import { describe, expect, it } from 'vitest';
import { getFood } from './afcd';
import { dayTotals, macros, mealTotals, weekAverage } from './calc';
import type { Meal, Plan } from './types';

const oats = getFood('F006143')!;
const meal: Meal = { id: 'm', name: 'Oats', servings: 2, ingredients: [{ id: 'a', foodId: 'F006143', grams: 200 }] };

describe('calc', () => {
  it('scales AFCD per-100 g values by grams and servings', () => {
    const t = mealTotals(meal, 1); // 100 g of oats
    expect(t.values.protein).toBeCloseTo(oats.n.protein!);
    expect(t.values.energy).toBeCloseTo(oats.n.energy!);
    expect(mealTotals(meal, 2).values.protein).toBeCloseTo(oats.n.protein! * 2);
  });

  it('records foods with no AFCD value instead of counting them as zero', () => {
    const t = mealTotals(meal);
    expect(t.missing.pantothenic).toEqual(oats.n.pantothenic == null ? [oats.name] : undefined);
  });

  it('fills AFCD gaps from CoFID and marks them as estimates', () => {
    expect(oats.n.copper).toBeCloseTo(0.37);
    expect(oats.est.copper).toBe('Porridge oats, unfortified');
    expect(oats.est.protein).toBeUndefined();
    const t = mealTotals(meal, 1);
    expect(t.values.copper).toBeCloseTo(0.37);
    expect(t.estimated.copper).toEqual([oats.name]);
    expect(t.missing.copper).toBeUndefined();
  });

  it('averages the week across all seven days', () => {
    const plan: Plan = Array.from({ length: 7 }, () => []);
    plan[0] = [{ id: 'p', mealId: 'm', servings: 1 }];
    const avg = weekAverage(plan, [meal]).total;
    expect(avg.values.protein).toBeCloseTo(dayTotals(plan, [meal], 0).values.protein / 7);
  });

  it('computes fat as a share of energy with the 37 kJ/g factor', () => {
    const m = macros(mealTotals(meal, 1));
    expect(m.fatPct).toBeCloseTo(((oats.n.fat! * 37) / oats.n.energy!) * 100);
  });
});
