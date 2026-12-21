import type { NutrientKey } from './afcd';

export type Group = 'minerals' | 'vitamins' | 'fats' | 'carbs' | 'other';

export interface NutrientDef {
  key: NutrientKey;
  label: string;
  unit: string;
  group: Group;
  decimals: number;
}

const d = (key: NutrientKey, label: string, unit: string, group: Group, decimals = 0): NutrientDef => ({
  key, label, unit, group, decimals,
});

export const NUTRIENT_DEFS: NutrientDef[] = [
  d('fibre', 'Fibre', 'g', 'carbs', 1),
  d('sugars', 'Total sugars', 'g', 'carbs', 1),
  d('freeSugars', 'Free sugars', 'g', 'carbs', 1),
  d('starch', 'Starch', 'g', 'carbs', 1),
  d('resistantStarch', 'Resistant starch', 'g', 'carbs', 1),

  d('satFat', 'Saturated fat', 'g', 'fats', 1),
  d('monoFat', 'Monounsaturated fat', 'g', 'fats', 1),
  d('polyFat', 'Polyunsaturated fat', 'g', 'fats', 1),
  d('la', 'Linoleic acid (omega-6)', 'g', 'fats', 1),
  d('ala', 'ALA (plant omega-3)', 'g', 'fats', 2),
  d('lcOmega3', 'Long-chain omega-3 (EPA+DPA+DHA)', 'mg', 'fats'),
  d('epa', 'EPA', 'mg', 'fats'),
  d('dpa', 'DPA', 'mg', 'fats'),
  d('dha', 'DHA', 'mg', 'fats'),
  d('transFat', 'Trans fat', 'mg', 'fats'),
  d('cholesterol', 'Cholesterol', 'mg', 'fats'),

  d('calcium', 'Calcium', 'mg', 'minerals'),
  d('iron', 'Iron', 'mg', 'minerals', 1),
  d('magnesium', 'Magnesium', 'mg', 'minerals'),
  d('phosphorus', 'Phosphorus', 'mg', 'minerals'),
  d('potassium', 'Potassium', 'mg', 'minerals'),
  d('sodium', 'Sodium', 'mg', 'minerals'),
  d('zinc', 'Zinc', 'mg', 'minerals', 1),
  d('selenium', 'Selenium', 'µg', 'minerals'),
  d('iodine', 'Iodine', 'µg', 'minerals'),
  d('copper', 'Copper', 'mg', 'minerals', 2),
  d('manganese', 'Manganese', 'mg', 'minerals', 1),

  d('vitA', 'Vitamin A (RE)', 'µg', 'vitamins'),
  d('thiamin', 'Thiamin (B1)', 'mg', 'vitamins', 2),
  d('riboflavin', 'Riboflavin (B2)', 'mg', 'vitamins', 2),
  d('niacin', 'Niacin (B3, NE)', 'mg', 'vitamins', 1),
  d('pantothenic', 'Pantothenic acid (B5)', 'mg', 'vitamins', 1),
  d('b6', 'Vitamin B6', 'mg', 'vitamins', 2),
  d('biotin', 'Biotin (B7)', 'µg', 'vitamins'),
  d('folate', 'Folate (DFE)', 'µg', 'vitamins'),
  d('b12', 'Vitamin B12', 'µg', 'vitamins', 1),
  d('vitC', 'Vitamin C', 'mg', 'vitamins'),
  d('vitD', 'Vitamin D', 'µg', 'vitamins', 1),
  d('vitE', 'Vitamin E', 'mg', 'vitamins', 1),

  d('water', 'Water (from food)', 'g', 'other'),
  d('caffeine', 'Caffeine', 'mg', 'other'),
];

export const DEF_BY_KEY = Object.fromEntries(NUTRIENT_DEFS.map((n) => [n.key, n])) as Record<NutrientKey, NutrientDef>;

export const GROUP_LABELS: Record<Group, string> = {
  vitamins: 'Vitamins',
  minerals: 'Minerals',
  fats: 'Fats & fatty acids',
  carbs: 'Carbohydrates & fibre',
  other: 'Other',
};

/** Australian energy factors, kJ per g. */
export const KJ_PER_G = { protein: 17, fat: 37, carbs: 17, fibre: 8 };
export const KJ_PER_KCAL = 4.184;

export function fmt(value: number, decimals = 0): string {
  return value.toLocaleString('en-AU', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}
