import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { FoodPicker } from '../components/FoodPicker';
import { NutritionPanel, type Contribution } from '../components/NutritionPanel';
import { getFood } from '../lib/afcd';
import { macros, mealTotals, recipeTotals } from '../lib/calc';
import { fmt } from '../lib/nutrients';
import { setState, uid, updateMeal, useAppState } from '../lib/store';
import { goalsForDay } from '../lib/macroGoals';
import type { Ingredient, Meal } from '../lib/types';

export function MealEditor() {
  const { id } = useParams();
  const { meals, plan, goals } = useAppState();
  const navigate = useNavigate();
  const meal = meals.find((m) => m.id === id);
  const [basis, setBasis] = useState<'serve' | 'batch'>('serve');
  const [adding, setAdding] = useState(false);
  const [changing, setChanging] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!meal) {
    return (
      <div className="page">
        <p>That meal doesn’t exist. <Link to="/meals">Back to meals</Link></p>
      </div>
    );
  }

  const set = (update: (m: Meal) => Meal) => updateMeal(meal.id, update);
  const setIng = (ingId: string, patch: Partial<Ingredient>) =>
    set((m) => ({ ...m, ingredients: m.ingredients.map((x) => (x.id === ingId ? { ...x, ...patch } : x)) }));

  const servings = basis === 'serve' ? 1 : meal.servings;
  const totals = mealTotals(meal, servings);
  const perServe = 1 / Math.max(meal.servings, 0.0001);
  const ingredientContribs: Contribution[] = meal.ingredients.map((ing) => ({
    mealId: ing.id,
    name: getFood(ing.foodId)?.name ?? ing.foodId,
    color: 'var(--accent)',
    totals: mealTotals({ ...meal, ingredients: [ing] }, servings),
  }));
  const batchGrams = recipeTotals(meal).grams;
  const timesPlanned = plan.flat().filter((e) => e.mealId === meal.id).length;

  const duplicate = () => {
    const copyId = uid('meal');
    setState((s) => ({
      ...s,
      meals: [...s.meals, { ...structuredClone(meal), id: copyId, name: `${meal.name} (copy)`, ingredients: meal.ingredients.map((x) => ({ ...x, id: uid('ing') })) }],
    }));
    navigate(`/meals/${copyId}`);
  };

  const remove = () => {
    setState((s) => ({
      ...s,
      meals: s.meals.filter((m) => m.id !== meal.id),
      plan: s.plan.map((d) => d.filter((e) => e.mealId !== meal.id)),
    }));
    navigate('/meals');
  };

  return (
    <div className="page">
      <p className="crumbs"><Link to="/meals">Meals</Link> /</p>
      <header className="page-head meal-head">
        <div className="meal-title">
          <input
            className="title-input"
            value={meal.name}
            aria-label="Meal name"
            onChange={(e) => set((m) => ({ ...m, name: e.target.value }))}
          />
          <label className="inline-field">
            Recipe makes
            <input
              type="number"
              min={1}
              step={1}
              value={meal.servings}
              onChange={(e) => set((m) => ({ ...m, servings: Math.max(1, Number(e.target.value) || 1) }))}
            />
            {meal.servings === 1 ? 'serving' : 'servings'}
          </label>
          <span className="muted small">
            {fmt(batchGrams)} g in total{meal.servings > 1 ? `, about ${fmt(batchGrams * perServe)} g per serving` : ''} ·{' '}
            {timesPlanned ? `planned ${timesPlanned}× a week` : 'not in the planner'}
          </span>
        </div>
        <div className="actions">
          <button className="btn-ghost" onClick={duplicate}>Duplicate</button>
          {confirmDelete ? (
            <>
              <button className="btn-danger" onClick={remove}>Delete meal{timesPlanned ? ' and remove from planner' : ''}</button>
              <button className="btn-ghost" onClick={() => setConfirmDelete(false)}>Keep</button>
            </>
          ) : (
            <button className="btn-ghost" onClick={() => setConfirmDelete(true)}>Delete</button>
          )}
        </div>
      </header>

      <textarea
        className="notes"
        placeholder="Notes"
        value={meal.notes ?? ''}
        rows={2}
        onChange={(e) => set((m) => ({ ...m, notes: e.target.value }))}
      />

      <section className="card">
        <h2>Ingredients</h2>
        <div className={`ing-table ${meal.servings > 1 ? '' : 'single'}`} role="table" aria-label="Ingredients">
          <div className="ing-row ing-head" role="row">
            <span role="columnheader">Food (AFCD)</span>
            <span role="columnheader" className="num">{meal.servings > 1 ? 'Whole recipe' : 'Amount'}</span>
            {meal.servings > 1 && <span role="columnheader" className="num hide-sm">Per serving</span>}
            <span role="columnheader" className="num hide-sm">kcal / serve</span>
            <span role="columnheader" className="num hide-sm">Protein / serve</span>
            <span role="columnheader" />
          </div>
          {meal.ingredients.map((ing) => {
            const food = getFood(ing.foodId);
            const m = macros(mealTotals({ ...meal, ingredients: [ing] }, 1));
            return (
              <div key={ing.id} className="ing-row" role="row">
                <span role="cell" className="ing-food">
                  {changing === ing.id ? (
                    <FoodPicker
                      onPick={(f) => { setIng(ing.id, { foodId: f.id }); setChanging(null); }}
                      onCancel={() => setChanging(null)}
                    />
                  ) : (
                    <>
                      <button className="link-btn" onClick={() => setChanging(ing.id)} title="Change food">
                        {food?.name ?? `Unknown food ${ing.foodId}`}
                      </button>
                      <input
                        className="ing-note"
                        value={ing.note ?? ''}
                        placeholder="Add a note"
                        aria-label="Note"
                        onChange={(e) => setIng(ing.id, { note: e.target.value })}
                      />
                    </>
                  )}
                </span>
                <span role="cell" className="num">
                  <input
                    type="number"
                    min={0}
                    step="any"
                    className="grams"
                    value={ing.grams}
                    aria-label={`Grams of ${food?.name ?? 'food'}`}
                    onChange={(e) => setIng(ing.id, { grams: Math.max(0, Number(e.target.value) || 0) })}
                  />{' '}
                  g
                </span>
                {meal.servings > 1 && <span role="cell" className="num hide-sm">{fmt(ing.grams * perServe, ing.grams * perServe < 10 ? 1 : 0)} g</span>}
                <span role="cell" className="num hide-sm">{fmt(m.kcal)}</span>
                <span role="cell" className="num hide-sm">{fmt(m.protein, 1)} g</span>
                <span role="cell">
                  <button
                    className="icon-btn"
                    aria-label={`Remove ${food?.name ?? 'ingredient'}`}
                    title="Remove"
                    onClick={() => set((x) => ({ ...x, ingredients: x.ingredients.filter((i) => i.id !== ing.id) }))}
                  >
                    ×
                  </button>
                </span>
              </div>
            );
          })}
        </div>
        {adding ? (
          <FoodPicker
            onPick={(f) => {
              set((m) => ({ ...m, ingredients: [...m.ingredients, { id: uid('ing'), foodId: f.id, grams: 100 }] }));
              setAdding(false);
            }}
            onCancel={() => setAdding(false)}
          />
        ) : (
          <button className="btn" onClick={() => setAdding(true)}>+ Add ingredient</button>
        )}
      </section>

      <section>
        <header className="section-head">
          <h2>Nutrition</h2>
          {meal.servings > 1 && (
            <div className="seg" role="tablist" aria-label="Basis">
              <button role="tab" aria-selected={basis === 'serve'} className={basis === 'serve' ? 'on' : ''} onClick={() => setBasis('serve')}>Per serving</button>
              <button role="tab" aria-selected={basis === 'batch'} className={basis === 'batch' ? 'on' : ''} onClick={() => setBasis('batch')}>Whole recipe</button>
            </div>
          )}
        </header>
        <p className="muted small">
          Compared with your daily targets. Hover or tab to a row to see which ingredients it comes from.
        </p>
        <NutritionPanel totals={totals} goals={goalsForDay(goals, -1)} contributions={ingredientContribs} mode="portion" />
      </section>
    </div>
  );
}
