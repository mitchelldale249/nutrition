import { Link } from 'react-router-dom';
import { dayTotals, macros } from '../lib/calc';
import { dayMacros } from '../lib/macroGoals';
import { fmt } from '../lib/nutrients';
import { mealColorVar, rangeStatus, STATUS_META } from '../lib/status';
import { setState, uid, useAppState } from '../lib/store';
import { DAYS, type PlanEntry } from '../lib/types';

export function Planner() {
  const { meals, plan, goals } = useAppState();

  const setDay = (day: number, update: (entries: PlanEntry[]) => PlanEntry[]) =>
    setState((s) => ({ ...s, plan: s.plan.map((d, i) => (i === day ? update(d) : d)) }));

  const copyToAll = (day: number) =>
    setState((s) => ({ ...s, plan: s.plan.map(() => s.plan[day].map((e) => ({ ...e, id: uid('plan') }))) }));

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Meal planner</h1>
          <p className="muted">Set what you eat each day. The dashboard averages the whole week.</p>
        </div>
      </header>
      <div className="week">
        {DAYS.map((name, d) => {
          const t = macros(dayTotals(plan, meals, d));
          const kcalGoal = dayMacros(goals, d).energyKcal;
          const energy = STATUS_META[rangeStatus(t.kcal, kcalGoal * 0.95, kcalGoal * 1.05)];
          return (
            <section key={name} className="day card" aria-label={name}>
              <h2>{name}</h2>
              <ul className="day-list">
                {plan[d].map((e) => {
                  const idx = meals.findIndex((m) => m.id === e.mealId);
                  return (
                    <li key={e.id} className="day-entry">
                      <span className="swatch" style={{ background: mealColorVar(idx) }} />
                      <select
                        value={e.mealId}
                        aria-label={`${name} meal`}
                        onChange={(ev) => setDay(d, (es) => es.map((x) => (x.id === e.id ? { ...x, mealId: ev.target.value } : x)))}
                      >
                        {meals.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                      </select>
                      <input
                        type="number"
                        min={0.25}
                        step={0.25}
                        value={e.servings}
                        aria-label="Servings"
                        title="Servings"
                        className="servings"
                        onChange={(ev) =>
                          setDay(d, (es) => es.map((x) => (x.id === e.id ? { ...x, servings: Math.max(0, Number(ev.target.value) || 0) } : x)))
                        }
                      />
                      <span className="muted small" aria-hidden>{e.servings === 1 ? 'serve' : 'serves'}</span>
                      <button className="icon-btn" aria-label="Remove" title="Remove" onClick={() => setDay(d, (es) => es.filter((x) => x.id !== e.id))}>×</button>
                    </li>
                  );
                })}
              </ul>
              <select
                className="add-select"
                value=""
                aria-label={`Add a meal to ${name}`}
                onChange={(ev) => {
                  const mealId = ev.target.value;
                  if (mealId) setDay(d, (es) => [...es, { id: uid('plan'), mealId, servings: 1 }]);
                }}
              >
                <option value="">+ Add meal…</option>
                {meals.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
              <dl className="day-totals">
                <div>
                  <dt>Energy</dt>
                  <dd className="num">
                    {fmt(t.kcal)} kcal <span className={`status status-${energy.tone}`} title={`${energy.label} (goal ${fmt(kcalGoal)} kcal)`}><span aria-hidden>{energy.icon}</span><span className="sr-only">{energy.label}</span></span>
                  </dd>
                </div>
                <div><dt>Protein</dt><dd className="num">{fmt(t.protein)} g</dd></div>
                <div><dt>Fat</dt><dd className="num">{fmt(t.fatPct)}%</dd></div>
                <div><dt>Fibre</dt><dd className="num">{fmt(t.fibre)} g</dd></div>
              </dl>
              <button className="btn-ghost small" onClick={() => copyToAll(d)}>Copy to every day</button>
            </section>
          );
        })}
      </div>
      <p className="muted small">Need a new meal? Create it on the <Link to="/meals">meals page</Link>.</p>
    </div>
  );
}
