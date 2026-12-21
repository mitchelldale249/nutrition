import { useRef, useState } from 'react';
import type { NutrientKey } from '../lib/afcd';
import { DEFAULT_GOALS, type Goals, type MicroGoal } from '../lib/goals';
import { MacroGoalsEditor } from '../components/MacroGoalsEditor';
import { DEF_BY_KEY, NUTRIENT_DEFS, type Group } from '../lib/nutrients';

const ORDER: Group[] = ['vitamins', 'minerals', 'fats', 'carbs', 'other'];
const GOAL_ROWS = [...NUTRIENT_DEFS].filter((n) => n.key !== 'fibre').sort((a, b) => ORDER.indexOf(a.group) - ORDER.indexOf(b.group));
import { replaceState, resetState, setState, useAppState } from '../lib/store';
import { getApiKey, setApiKey } from '../lib/labelReader';

function Num({ value, onChange, label, step = 'any' }: { value: number | undefined; onChange: (v: number | undefined) => void; label: string; step?: string }) {
  return (
    <input
      type="number"
      min={0}
      step={step}
      value={value ?? ''}
      aria-label={label}
      onChange={(e) => onChange(e.target.value === '' ? undefined : Math.max(0, Number(e.target.value)))}
    />
  );
}

export function Settings() {
  const state = useAppState();
  const { goals } = state;
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [apiKey, setKey] = useState(getApiKey);
  const [keyMsg, setKeyMsg] = useState('');

  const setGoals = (update: (g: Goals) => Goals) => setState((s) => ({ ...s, goals: update(s.goals) }));
  const setMicro = (k: NutrientKey, patch: Partial<MicroGoal> | null) =>
    setGoals((g) => {
      const micros = { ...g.micros };
      if (patch === null) delete micros[k];
      else micros[k] = { kind: 'min', target: 0, ...micros[k], ...patch };
      return { ...g, micros };
    });

  const toggleShown = (k: NutrientKey, shown: boolean) =>
    setGoals((g) => ({ ...g, hiddenMicros: shown ? g.hiddenMicros.filter((x) => x !== k) : [...g.hiddenMicros, k] }));
  const hidden = new Set(goals.hiddenMicros);

  const exportData = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `nutrition-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Goals & data</h1>
          <p className="muted">Micronutrient defaults are the Australian/NZ Nutrient Reference Values for men aged 31–50.</p>
        </div>
      </header>

      <section className="card">
        <h2>Macro goals</h2>
        <MacroGoalsEditor goals={goals} setGoals={setGoals} />
      </section>

      <section className="card">
        <h2>Micronutrient targets</h2>
        <p className="muted small">Untick <strong>Show</strong> to hide a nutrient on the dashboard. It still counts here and in the meal editor.</p>
        <div className="goal-table" role="table">
          <div className="goal-row goal-head" role="row">
            <span>Show</span><span>Nutrient</span><span>Type</span><span>Target</span><span>Aim for</span><span>Upper limit</span><span />
          </div>
          {GOAL_ROWS.map((n) => {
            const g = goals.micros[n.key];
            return (
              <div key={n.key} className={`goal-row${hidden.has(n.key) ? ' is-hidden' : ''}`} role="row">
                <input
                  type="checkbox"
                  checked={!hidden.has(n.key)}
                  aria-label={`Show ${n.label} on the dashboard`}
                  title="Show on the dashboard"
                  onChange={(e) => toggleShown(n.key, e.target.checked)}
                />
                <span>{n.label} <span className="muted small">({n.unit})</span></span>
                {g ? (
                  <>
                    <select value={g.kind} aria-label={`${n.label} type`} onChange={(e) => setMicro(n.key, { kind: e.target.value as 'min' | 'max' })}>
                      <option value="min">At least</option>
                      <option value="max">At most</option>
                    </select>
                    <Num label={`${n.label} target`} value={g.target} onChange={(v) => setMicro(n.key, { target: v ?? 0 })} />
                    <Num label={`${n.label} aim for`} value={g.stretch} onChange={(v) => setMicro(n.key, { stretch: v })} />
                    <Num label={`${n.label} upper limit`} value={g.ul} onChange={(v) => setMicro(n.key, { ul: v })} />
                    <button className="btn-ghost small" onClick={() => setMicro(n.key, null)}>No target</button>
                  </>
                ) : (
                  <>
                    <span className="muted small" style={{ gridColumn: 'span 4' }}>No target</span>
                    <button className="btn-ghost small" onClick={() => setMicro(n.key, DEFAULT_GOALS.micros[n.key] ?? { kind: 'min', target: 0 })}>
                      Add target
                    </button>
                  </>
                )}
              </div>
            );
          })}
        </div>
        <button className="btn-ghost" onClick={() => setGoals(() => structuredClone(DEFAULT_GOALS))}>Reset goals to defaults</button>
      </section>

      <section className="card">
        <h2>Reading label photos</h2>
        <p className="muted small">
          Without a key, photos of nutrition panels are read on this device with free text recognition, which can misread curved or
          shiny packets. With an <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noreferrer">Anthropic API key</a>,
          Claude reads them instead. That’s far more accurate and costs about a cent a photo. The key stays in this browser only: it isn’t
          in backups and is sent nowhere but Anthropic’s API.
        </p>
        <div className="actions">
          <input
            type="password"
            autoComplete="off"
            value={apiKey}
            placeholder="sk-ant-…"
            aria-label="Anthropic API key"
            onChange={(e) => setKey(e.target.value)}
            style={{ minWidth: '16rem' }}
          />
          <button className="btn" onClick={() => { setApiKey(apiKey); setKeyMsg(apiKey.trim() ? 'Key saved. Label photos will be read by Claude.' : 'Key removed.'); }}>
            Save key
          </button>
          {getApiKey() && (
            <button className="btn-ghost" onClick={() => { setApiKey(''); setKey(''); setKeyMsg('Key removed. Label photos will be read on this device.'); }}>
              Remove key
            </button>
          )}
        </div>
        {keyMsg && <p role="status">{keyMsg}</p>}
      </section>

      <section className="card">
        <h2>Your data</h2>
        <p className="muted small">
          Meals, your foods, the plan and goals are saved in this browser. Export a backup to move them to another device.
        </p>
        <div className="actions">
          <button className="btn" onClick={exportData}>Export backup</button>
          <button className="btn-ghost" onClick={() => fileRef.current?.click()}>Import backup…</button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            hidden
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              try {
                setMsg(replaceState(JSON.parse(await file.text())) ? 'Backup imported.' : 'That file is not a backup from this site.');
              } catch {
                setMsg('That file could not be read.');
              }
              e.target.value = '';
            }}
          />
          {confirmReset ? (
            <>
              <button className="btn-danger" onClick={() => { resetState(); setConfirmReset(false); setMsg('Everything was reset to the starting meals and plan.'); }}>
                Reset meals, foods, plan and goals
              </button>
              <button className="btn-ghost" onClick={() => setConfirmReset(false)}>Cancel</button>
            </>
          ) : (
            <button className="btn-ghost" onClick={() => setConfirmReset(true)}>Reset everything…</button>
          )}
        </div>
        {msg && <p role="status">{msg}</p>}
      </section>
      <p className="muted small">{Object.keys(DEF_BY_KEY).length} nutrients tracked from the AFCD.</p>
    </div>
  );
}
