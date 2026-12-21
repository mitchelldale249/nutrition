import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MealLegend } from '../components/MealLegend';
import { NutritionPanel, type Contribution } from '../components/NutritionPanel';
import type { NutrientKey } from '../lib/afcd';
import { dayContributions, dayTotals, weekAverage, type Totals } from '../lib/calc';
import { goalsForDay } from '../lib/macroGoals';
import { DEF_BY_KEY } from '../lib/nutrients';
import { mealColorVar, microStatus } from '../lib/status';
import { useAppState } from '../lib/store';
import { DAYS } from '../lib/types';

export function Dashboard() {
  const { meals, plan, goals: allGoals } = useAppState();
  const [view, setView] = useState<number>(-1); // -1 = weekly average

  let totals: Totals;
  let byMeal: Map<string, Totals>;
  if (view < 0) {
    ({ total: totals, byMeal } = weekAverage(plan, meals));
  } else {
    totals = dayTotals(plan, meals, view);
    byMeal = dayContributions(plan, meals, view);
  }

  const contributions: Contribution[] = meals
    .map((m, i) => ({ mealId: m.id, name: m.name, color: mealColorVar(i), totals: byMeal.get(m.id)! }))
    .filter((c) => c.totals);

  const goals = goalsForDay(allGoals, view);
  const hidden = new Set(goals.hiddenMicros);
  const shownMicros = (Object.keys(goals.micros) as NutrientKey[]).filter((k) => !hidden.has(k));

  const plannedDays = plan.filter((d) => d.length > 0).length;
  const low = shownMicros.filter((k) => {
    const s = microStatus(totals.values[k], goals.micros[k]);
    return s === 'low' || s === 'close';
  });
  const over = shownMicros.filter((k) => microStatus(totals.values[k], goals.micros[k]) === 'over');

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>{view < 0 ? 'Average day' : DAYS[view]}</h1>
          <p className="muted">
            {view < 0
              ? `Daily average across the week in the meal planner (${plannedDays} of 7 days planned).`
              : 'Everything planned for this day.'}
          </p>
        </div>
        <div className="seg" role="tablist" aria-label="Choose a day">
          <button role="tab" aria-selected={view < 0} className={view < 0 ? 'on' : ''} onClick={() => setView(-1)}>Average</button>
          {DAYS.map((d, i) => (
            <button key={d} role="tab" aria-selected={view === i} className={view === i ? 'on' : ''} onClick={() => setView(i)}>
              {d.slice(0, 3)}
            </button>
          ))}
        </div>
      </header>

      {contributions.length === 0 ? (
        <div className="empty">
          <p>Nothing is planned yet. Add meals to days in the <Link to="/planner">meal planner</Link>.</p>
        </div>
      ) : (
        <>
          <div className="callouts">
            {low.length > 0 && (
              <p className="callout">
                <strong>Below target:</strong> {low.map((k) => DEF_BY_KEY[k].label).join(', ')}
              </p>
            )}
            {over.length > 0 && (
              <p className="callout">
                <strong>Over a limit:</strong> {over.map((k) => DEF_BY_KEY[k].label).join(', ')}
              </p>
            )}
            {low.length === 0 && over.length === 0 && <p className="callout">Every micronutrient target is met.</p>}
          </div>
          <MealLegend items={contributions} />
          <NutritionPanel totals={totals} goals={goals} contributions={contributions} mode="day" hidden={hidden} />
          <p className="muted small footnote">
            Hover or tab to a row to see which meals it comes from. Ticks mark the target; a dashed tick is the higher
            “aim for” level and a red tick the upper limit. * means some foods have no value for that nutrient (often branded foods, whose labels list few micronutrients), so
            the true amount may be higher. † means some values are estimates: UK CoFID values where the AFCD has none, or values a branded food’s label lacks, inferred from its generic equivalent. Supplements are not counted.
          </p>
        </>
      )}
    </div>
  );
}
