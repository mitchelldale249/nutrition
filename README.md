# Nutrition

A meal planner and nutrition dashboard. Every nutrient value comes from the
[Australian Food Composition Database (AFCD) Release 3](https://www.foodstandards.gov.au/science-data/food-nutrient-databases/afcd)
published by Food Standards Australia New Zealand.

## Pages

- **Dashboard**: the average day across the weekly plan (or any single day), with energy, protein, fat (% of energy),
  fibre (g per 1,000 kcal) and carbohydrate, and about 40 vitamins, minerals and fatty acids compared with targets.
  Bars are split by meal; hover a row to see where each nutrient comes from.
- **Meals**: one page per meal. Search all 1,588 AFCD foods, set quantities, and see the meal's nutrition per serving
  or for the whole batch.
- **Planner**: choose which meals (and how many servings) are eaten on each day of the week.
- **Goals**: macro goals plus micronutrient targets, preset to the Australian/NZ Nutrient Reference Values for men
  aged 31–50 (RDI/AI as the target, suggested dietary target as "aim for", and the upper level of intake).

Data is stored in the browser (localStorage). Export and import a JSON backup from the Goals page.

## Notes on the data

- Values are per 100 g from the "All solids & liquids per 100 g" sheet. A nutrient FSANZ did not analyse for a food
  is kept as unknown, not zero; totals that include unknowns are shown as "≥" with an asterisk.
- Branded products are not in the AFCD, so each starting ingredient is mapped to its closest AFCD food, with a note
  explaining the choice (for example PBfit uses whole peanuts, which overstates fat).
- Energy uses AFCD energy including dietary fibre; fat % of energy uses 37 kJ/g.
- Supplements are not counted.

## Development

```sh
npm install
npm run dev      # local dev server
npm test         # unit tests
npm run build    # static site in dist/
```

To refresh the food data from a new AFCD release:

```sh
curl -L -o nutrient_profiles.xlsx "https://www.foodstandards.gov.au/sites/default/files/2025-12/AFCD%20Release%203%20-%20Nutrient%20profiles.xlsx"
python3 scripts/build_afcd.py nutrient_profiles.xlsx src/data/afcd.json   # needs openpyxl
```

The site is fully static. `.github/workflows/deploy.yml` builds it and publishes it to GitHub Pages on every push to
`main` (enable Pages with source "GitHub Actions" in the repository settings).

## Licence

AFCD data © Food Standards Australia New Zealand, licensed under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
