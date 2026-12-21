import type { Ingredient, Meal, Plan } from './types';

let n = 0;
const ing = (foodId: string, grams: number, note?: string): Ingredient => ({
  id: `seed-${++n}`, foodId, grams, ...(note ? { note } : {}),
});

export const SEED_MEALS: Meal[] = [
  {
    id: 'overnight-oats',
    name: 'Overnight oats',
    servings: 1,
    notes: 'Meal 1.',
    ingredients: [
      ing('F006143', 60, 'Rolled oats'),
      ing('F006107', 30, 'PBfit peanut butter powder. The AFCD has no peanut powder, so this uses whole peanuts, which overstates fat (about 14 g vs about 4 g in PBfit).'),
      ing('F008209', 12, 'Chia seeds'),
      ing('F007493', 30, 'Muscle Nation casein custard (cookies & cream). The AFCD has no casein powder; whey protein powder is the closest match.'),
      ing('F009809', 70, 'Chobani Greek yoghurt, natural light. The AFCD has no Greek-style yoghurt; this is the closest high-protein, low-fat yoghurt.'),
      ing('F009794', 260, 'Coconut water'),
      ing('F001289', 60, 'Frozen blueberries'),
      ing('F008951', 60, 'Frozen strawberries'),
      ing('F006081', 30, 'Raw almonds, crushed'),
      ing('F002987', 5, 'Shredded coconut'),
    ],
  },
  {
    id: 'smoothie',
    name: 'Smoothie',
    servings: 1,
    notes: 'Meal 2.',
    ingredients: [
      ing('F005637', 280, 'Skim milk'),
      ing('F000162', 50, 'Frozen avocado'),
      ing('F000262', 115, 'Banana, usually very green. AFCD values are for ripe-ish banana, so resistant starch is understated.'),
      ing('F007493', 60, 'Chocolate whey protein powder. AFCD values are for unflavoured whey.'),
    ],
  },
  {
    id: 'beef-bowl',
    name: 'Beef bowl',
    servings: 3,
    notes: 'Meal 3. Meal-prepped in a batch of 3. Seasoning amounts are estimates, so edit them to match what you use. MSG is not in the AFCD, so its sodium is not counted.',
    ingredients: [
      ing('F002006', 400, 'Red cabbage'),
      ing('F002247', 400, 'Capsicum (colour varies)'),
      ing('F006225', 200, 'Brown onion'),
      ing('F000666', 500, '5% fat beef mince'),
      ing('F000448', 220, 'Canned black beans, rinsed and drained. The AFCD has no black beans; canned red kidney beans are the closest match.'),
      ing('F009206', 140, 'Tomato paste'),
      ing('F002414', 240, 'Cheddar, block, hand grated'),
      ing('F006177', 55, '3 tablespoons of oil (Australian tablespoon = 20 mL, about 55 g)'),
      ing('F002893', 5, 'Seasoning: chilli powder (estimate)'),
      ing('F006316', 8, 'Seasoning: paprika (estimate)'),
      ing('F003327', 6, 'Seasoning: cumin (estimate)'),
      ing('F003190', 4, 'Seasoning: coriander (estimate)'),
      ing('F004193', 12, 'Seasoning: about 4 g garlic powder. The AFCD has no garlic powder, so this is the fresh-garlic equivalent (estimate).'),
      ing('F006281', 2, 'Seasoning: oregano (estimate)'),
      ing('F007878', 5, 'Seasoning: salt (estimate)'),
      ing('F006618', 2, 'Seasoning: black pepper (estimate)'),
    ],
  },
  {
    id: 'salmon-curry',
    name: 'Thai red salmon curry',
    servings: 1,
    notes: 'Alternative meal 3, for once a week.',
    ingredients: [
      ing('F007827', 250, 'Salmon fillet'),
      ing('F002990', 100, 'Light coconut milk (100 mL)'),
      ing('F006469', 25, 'Red curry paste. The AFCD only has green and Indian curry pastes; green is the closest match.'),
      ing('F001905', 150, 'Broccoli'),
      ing('F002276', 80, 'Carrot'),
      ing('F002247', 100, 'Capsicum'),
      ing('F008749', 50, 'Baby spinach'),
      ing('F000459', 75, 'Edamame. The AFCD has no edamame; cooked soy beans are the closest match.'),
      ing('F007648', 60, 'Brown rice, dry weight'),
      ing('F006177', 5, '1 teaspoon of oil'),
    ],
  },
];

const day = () => [
  { mealId: 'overnight-oats', servings: 1 },
  { mealId: 'smoothie', servings: 1 },
  { mealId: 'beef-bowl', servings: 1 },
];

export const SEED_PLAN: Plan = Array.from({ length: 7 }, (_, d) =>
  day().map((e, i) => ({ ...e, id: `seed-plan-${d}-${i}` })),
);
