import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CustomFoodForm, blankFood } from '../components/CustomFoodForm';
import { OffSearch } from '../components/OffSearch';
import { getFood } from '../lib/afcd';
import { fmt } from '../lib/nutrients';
import { offToCustom } from '../lib/off';
import { deleteCustomFood, mealsUsing, saveCustomFood, useAppState } from '../lib/store';
import type { CustomFood } from '../lib/types';

type Mode = { kind: 'list' } | { kind: 'off' } | { kind: 'edit'; food: CustomFood; isNew: boolean };

export function Foods() {
  const { customFoods, meals } = useAppState();
  const [mode, setMode] = useState<Mode>({ kind: 'list' });
  const [confirm, setConfirm] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const [msg, setMsg] = useState('');

  const list = [...customFoods]
    .filter((f) => `${f.name} ${f.brand ?? ''}`.toLowerCase().includes(filter.toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));

  const startNew = (food: CustomFood) => {
    const existing = customFoods.find((f) => f.id === food.id);
    setMode({ kind: 'edit', food: existing ?? food, isNew: !existing });
    if (existing) setMsg('You already have this product, so it opened your saved copy.');
  };

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>My foods</h1>
          <p className="muted">
            Branded products and anything else the AFCD doesn’t have. They show up first when you add an ingredient to a meal.
            Labels rarely list micronutrients, so those count as unknown for these foods.
          </p>
        </div>
      </header>

      {mode.kind === 'list' && (
        <div className="actions">
          <button className="btn" onClick={() => { setMsg(''); setMode({ kind: 'off' }); }}>Find a product</button>
          <button className="btn-ghost" onClick={() => { setMsg(''); setMode({ kind: 'edit', food: blankFood(), isNew: true }); }}>
            Enter a label
          </button>
        </div>
      )}

      {mode.kind === 'off' && (
        <section className="card">
          <h2>Find a product on Open Food Facts</h2>
          <OffSearch onPick={(p) => startNew(offToCustom(p))} onCancel={() => setMode({ kind: 'list' })} />
        </section>
      )}

      {mode.kind === 'edit' && (
        <section>
          <h2>{mode.isNew ? 'New food' : `Edit ${mode.food.name}`}</h2>
          {msg && <p className="muted small" role="status">{msg}</p>}
          <CustomFoodForm
            key={mode.food.id}
            initial={mode.food}
            onSave={(f) => {
              saveCustomFood(f);
              setMsg(`Saved ${f.name}.`);
              setMode({ kind: 'list' });
            }}
            onCancel={() => setMode({ kind: 'list' })}
          />
        </section>
      )}

      {mode.kind === 'list' && msg && <p role="status">{msg}</p>}

      <section className="card">
        <header className="section-head">
          <h2>Saved foods <span className="muted small">({customFoods.length})</span></h2>
          {customFoods.length > 6 && (
            <input type="search" value={filter} placeholder="Filter" aria-label="Filter saved foods" onChange={(e) => setFilter(e.target.value)} />
          )}
        </header>
        {customFoods.length === 0 && <p className="muted">No foods yet. Find a product or enter one from its label.</p>}
        <ul className="food-list">
          {list.map((f) => {
            const used = mealsUsing(meals, f.id);
            return (
              <li key={f.id}>
                <div>
                  <strong>{f.name}</strong>
                  {f.brand && <span className="muted"> · {f.brand}</span>}
                  <span className="badge">{f.source === 'off' ? 'Open Food Facts' : 'Label'}</span>
                  <div className="muted small num">
                    {f.n.energy != null ? `${fmt(f.n.energy / 4.184)} kcal` : '? kcal'} · P {fmt(f.n.protein ?? 0, 1)} · F {fmt(f.n.fat ?? 0, 1)} · C{' '}
                    {fmt(f.n.carbs ?? 0, 1)} · fibre {f.n.fibre != null ? fmt(f.n.fibre, 1) : '?'} /100 g
                    {f.servingG ? ` · serve ${fmt(f.servingG, f.servingG % 1 ? 1 : 0)} g` : ''}
                  </div>
                  <div className="muted small">
                    {f.generic ? `Missing nutrients from: ${getFood(f.generic)?.name ?? f.generic}` : 'No generic equivalent, so unlisted nutrients count as unknown'}
                  </div>
                  {used.length > 0 && (
                    <div className="small">
                      In {used.map((m, i) => (
                        <span key={m.id}>{i ? ', ' : ''}<Link to={`/meals/${m.id}`}>{m.name}</Link></span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="actions">
                  <button className="btn-ghost small" onClick={() => { setMsg(''); setMode({ kind: 'edit', food: f, isNew: false }); }}>Edit</button>
                  {confirm === f.id ? (
                    used.length ? (
                      <span className="small">Remove it from {used.length === 1 ? 'that meal' : 'those meals'} first. <button className="link-btn" onClick={() => setConfirm(null)}>OK</button></span>
                    ) : (
                      <>
                        <button className="btn-danger small" onClick={() => { deleteCustomFood(f.id); setConfirm(null); }}>Delete</button>
                        <button className="btn-ghost small" onClick={() => setConfirm(null)}>Keep</button>
                      </>
                    )
                  ) : (
                    <button className="btn-ghost small" onClick={() => setConfirm(f.id)}>Delete</button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
