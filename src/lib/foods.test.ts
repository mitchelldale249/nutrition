import { describe, expect, it } from 'vitest';
import { customToFood, getFood, registerCustomFoods, searchFoods } from './afcd';
import { recipeTotals } from './calc';
import { parseLabelText } from './label';
import { offNutrients, offToCustom } from './off';
import type { CustomFood } from './types';

const pbfit: CustomFood = {
  id: 'food-pbfit',
  name: 'Peanut butter powder',
  brand: 'PBfit',
  source: 'custom',
  servingG: 16,
  n: { energy: 1695, protein: 46.9, fat: 11.3, satFat: 1.7, carbs: 21.8, sugars: 20.4, fibre: 13.7, sodium: 587 },
  addedAt: '2026-12-21T00:00:00Z',
};

describe('custom foods', () => {
  it('are found by id and searched before AFCD foods', () => {
    registerCustomFoods([pbfit]);
    expect(getFood('food-pbfit')?.name).toBe('Peanut butter powder (PBfit)');
    expect(searchFoods('peanut')[0].id).toBe('food-pbfit');
    expect(getFood('F006143')?.source).toBe('afcd');
  });

  it('count nutrients the label lists and flag the rest as missing', () => {
    registerCustomFoods([pbfit]);
    const t = recipeTotals({ id: 'm', name: 'm', servings: 1, ingredients: [{ id: 'i', foodId: 'food-pbfit', grams: 30 }] });
    expect(t.values.protein).toBeCloseTo(14.07, 2);
    expect(t.values.sodium).toBeCloseTo(176.1, 1);
    expect(t.missing.zinc).toEqual(['Peanut butter powder (PBfit)']);
    expect(t.missing.protein).toBeUndefined();
  });

  it('derive long-chain omega-3 from EPA and DHA', () => {
    const f = customToFood({ ...pbfit, n: { energy: 100, epa: 300, dha: 200 } });
    expect(f.n.lcOmega3).toBe(500);
  });
});

describe('Open Food Facts', () => {
  it('converts grams to the app’s units', () => {
    const n = offNutrients({
      'energy-kj_100g': 1695.6, proteins_100g: 46.9, fat_100g: 11.3, 'trans-fat_100g': 0.1, sodium_100g: 0.587,
      calcium_100g: 0.12, 'vitamin-d_100g': 0.0000025, 'vitamin-c_100g': '0.01',
    });
    expect(n.energy).toBeCloseTo(1695.6);
    expect(n.sodium).toBeCloseTo(587);
    expect(n.transFat).toBeCloseTo(100);
    expect(n.calcium).toBeCloseTo(120);
    expect(n.vitD).toBeCloseTo(2.5);
    expect(n.vitC).toBeCloseTo(10);
    expect(n.zinc).toBeUndefined();
  });

  it('falls back to kcal and salt', () => {
    const n = offNutrients({ 'energy-kcal_100g': 100, salt_100g: 1 });
    expect(n.energy).toBeCloseTo(418.4);
    expect(n.sodium).toBeCloseTo(400);
  });

  it('makes a stable id from the barcode and cleans the brand', () => {
    const c = offToCustom({ code: '9359054000612', product_name: 'Custard casein', brands: ['xx:MUSCLENATION'], serving_quantity: 40, nutriments: {} });
    expect(c.id).toBe('OFF-9359054000612');
    expect(c.brand).toBe('MUSCLENATION');
    expect(c.servingG).toBe(40);
  });
});

describe('label text', () => {
  it('reads real Tesseract output, where "g" often comes out as "9"', () => {
    const r = parseLabelText(`NUTRITION INFORMATION
Servings per package: 25
Serving size: 40g
Avg Quantity Avg Quantity
per Serving per 100g
Energy 620kJ 1550kJ
Protein 30.29 75.59
Fat, total 1.09 2.59
- saturated 0.69 1.59
Carbohydrate 3.49 8.59
- sugars 1.29 3.0g
Dietary Fibre 0.49 1.09
Sodium 96mg 240mg
Calcium 480mg 1200mg`);
    expect(r.servingG).toBe(40);
    expect(r.per100).toEqual({ energy: 1550, protein: 75.5, fat: 2.5, satFat: 1.5, carbs: 8.5, sugars: 3, fibre: 1, sodium: 240, calcium: 1200 });
  });

  it('reads the per-100 g column of an Australian panel', () => {
    const text = `NUTRITION INFORMATION
Servings per package: 15
Serving size: 30g
Avg. Quantity per Serving per 100g
Energy 480kJ (115Cal) 1600kJ (382Cal)
Protein 5.2g 17.3g
Fat, total 2.1g 7.0g
- saturated 0.4g 1.3g
Carbohydrate 18.0g 60.0g
- sugars 1.2g 4.0g
Dietary fibre 3.0g 10.0g
Sodium 3mg 10mg`;
    const r = parseLabelText(text);
    expect(r.servingG).toBe(30);
    expect(r.per100).toEqual({ energy: 1600, protein: 17.3, fat: 7, satFat: 1.3, carbs: 60, sugars: 4, fibre: 10, sodium: 10 });
    expect(r.unsure).toEqual([]);
  });

  it('skips %DI columns, handles OCR slips and converts units', () => {
    const r = parseLabelText(`Protein 10.5g 21% 35,0g
Polyunsaturated 0.5g 1.2g
Trans 0.05g 0.1g
Calcium 120mg 15% 400mg
Vitamin B12 0.5µg 1.5µg
Energy 1O5kJ`);
    expect(r.per100.protein).toBe(35);
    expect(r.per100.polyFat).toBe(1.2);
    expect(r.per100.fat).toBeUndefined();
    expect(r.per100.transFat).toBe(0.1);
    expect(r.per100.calcium).toBe(400);
    expect(r.per100.b12).toBe(1.5);
    expect(r.per100.energy).toBe(105);
    expect(r.unsure).toEqual(['energy']);
  });
});
