import type { Contribution } from './NutritionPanel';

export function MealLegend({ items }: { items: Contribution[] }) {
  if (items.length < 2) return null;
  return (
    <ul className="legend" aria-label="Meal colours">
      {items.map((c) => (
        <li key={c.mealId}>
          <span className="swatch" style={{ background: c.color }} /> {c.name}
        </li>
      ))}
    </ul>
  );
}
