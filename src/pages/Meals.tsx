import { Link, useNavigate } from 'react-router-dom';
import { macros, mealTotals } from '../lib/calc';
import { fmt } from '../lib/nutrients';
import { mealColorVar } from '../lib/status';
import { setState, uid, useAppState } from '../lib/store';

export function Meals() {
  const { meals, plan } = useAppState();
  const navigate = useNavigate();

  const addMeal = () => {
    const id = uid('meal');
    setState((s) => ({ ...s, meals: [...s.meals, { id, name: 'New meal', servings: 1, ingredients: [] }] }));
    navigate(`/meals/${id}`);
  };

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Meals</h1>
          <p className="muted">Nutrition is per serving. Open a meal to edit its ingredients.</p>
        </div>
        <button className="btn" onClick={addMeal}>+ New meal</button>
      </header>
      <div className="cards">
        {meals.map((meal, i) => {
          const m = macros(mealTotals(meal));
          const timesPlanned = plan.flat().filter((e) => e.mealId === meal.id).length;
          return (
            <Link key={meal.id} to={`/meals/${meal.id}`} className="card meal-card">
              <div className="meal-card-head">
                <span className="swatch" style={{ background: mealColorVar(i) }} />
                <h2>{meal.name}</h2>
              </div>
              <p className="muted small">
                {meal.ingredients.length} ingredients · {meal.servings === 1 ? '1 serving' : `batch of ${meal.servings}`} ·{' '}
                {timesPlanned ? `planned ${timesPlanned}× a week` : 'not planned'}
              </p>
              <dl className="mini-macros">
                <div><dt>kcal</dt><dd className="num">{fmt(m.kcal)}</dd></div>
                <div><dt>Protein</dt><dd className="num">{fmt(m.protein)} g</dd></div>
                <div><dt>Fat</dt><dd className="num">{fmt(m.fat)} g</dd></div>
                <div><dt>Carbs</dt><dd className="num">{fmt(m.carbs)} g</dd></div>
                <div><dt>Fibre</dt><dd className="num">{fmt(m.fibre, 1)} g</dd></div>
              </dl>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
