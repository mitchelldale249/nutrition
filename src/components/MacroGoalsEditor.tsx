import { useState, type ReactNode } from 'react';
import { MACRO_KEYS, type Goals, type MacroKey, type MacroMode } from '../lib/goals';
import { dayMacros, initialLocks, isOverridden, MACRO_DECIMALS, roundMacros, solveMacros, weekAverageMacros, type SolveIssues } from '../lib/macroGoals';
import { fmt } from '../lib/nutrients';
import { DAYS } from '../lib/types';

const COLUMNS: Record<MacroKey, { label: string; unit: string }> = {
  energyKcal: { label: 'Energy', unit: 'kcal' },
  proteinG: { label: 'Protein', unit: 'g' },
  fatPctMin: { label: 'Fat min', unit: '% energy' },
  fatPctMax: { label: 'Fat max', unit: '% energy' },
  fibrePer1000Kcal: { label: 'Fibre', unit: 'g / 1,000 kcal' },
};

type Cell = 'default' | number;

function parse(raw: string): number | undefined {
  return raw === '' ? undefined : Math.max(0, Number(raw));
}

/**
 * A number input. Live inputs save on every keystroke; the others save on blur or Enter,
 * so solve mode doesn't recalculate the other values from a half-typed number.
 */
function NumInput({ value, onCommit, live, label, placeholder, title }: {
  value: number | undefined;
  onCommit: (v: number | undefined) => void;
  live: boolean;
  label: string;
  placeholder?: string;
  title?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft !== null) onCommit(parse(draft));
    setDraft(null);
  };
  return (
    <input
      type="number"
      min={0}
      step="any"
      aria-label={label}
      placeholder={placeholder}
      title={title}
      value={draft ?? value ?? ''}
      onChange={(e) => (live ? onCommit(parse(e.target.value)) : setDraft(e.target.value))}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commit();
        if (e.key === 'Escape') setDraft(null);
      }}
    />
  );
}

function LockButton({ locked, label, onToggle }: { locked: boolean; label: string; onToggle: () => void }) {
  return (
    <button
      type="button"
      className={`lock-btn${locked ? ' on' : ''}`}
      aria-pressed={locked}
      aria-label={`Lock ${label}`}
      title={locked ? 'Locked: stays as typed' : 'Unlocked: calculated from the average'}
      onClick={onToggle}
    >
      <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden>
        <rect x="3" y="7" width="10" height="7" rx="1.5" fill="currentColor" />
        <path d={locked ? 'M5 7V5a3 3 0 0 1 6 0v2' : 'M5 7V5a3 3 0 0 1 5.8-1'} fill="none" stroke="currentColor" strokeWidth="1.6" />
      </svg>
    </button>
  );
}

export function MacroGoalsEditor({ goals, setGoals }: { goals: Goals; setGoals: (update: (g: Goals) => Goals) => void }) {
  const solve = goals.macroMode === 'solve';
  const avg = weekAverageMacros(goals);
  const issues: SolveIssues = solve ? solveMacros(goals).issues : {};

  /** Every change goes through here, so solve mode recalculates the unlocked values each time. */
  const update = (fn: (g: Goals) => Goals) => setGoals((g) => {
    const next = fn(g);
    return next.macroMode === 'solve' ? solveMacros(next).goals : next;
  });

  const isLocked = (g: Goals, cell: Cell, k: MacroKey) => (cell === 'default' ? g.locks.default : g.locks.days[cell]).includes(k);
  const withLock = (g: Goals, cell: Cell, k: MacroKey, on: boolean): Goals['locks'] => {
    const set = (xs: MacroKey[]) => (on ? [...new Set([...xs, k])] : xs.filter((x) => x !== k));
    return cell === 'default'
      ? { ...g.locks, default: set(g.locks.default) }
      : { ...g.locks, days: g.locks.days.map((xs, i) => (i === cell ? set(xs) : xs)) };
  };

  const setValue = (cell: Cell, k: MacroKey, v: number | undefined) =>
    update((g) => {
      // Typing a value in solve mode locks it, so the solver keeps it and moves the others.
      const locks = g.macroMode === 'solve' && v != null ? withLock(g, cell, k, true) : g.locks;
      if (cell === 'default') return { ...g, [k]: v ?? 0, locks };
      const dayMacros = g.dayMacros.map((d, i) => {
        if (i !== cell) return d;
        const nd = { ...d };
        if (v == null) delete nd[k];
        else nd[k] = v;
        return nd;
      });
      return { ...g, dayMacros, locks: v == null ? withLock(g, cell, k, false) : locks };
    });

  const toggleLock = (cell: Cell, k: MacroKey) => update((g) => ({ ...g, locks: withLock(g, cell, k, !isLocked(g, cell, k)) }));

  const clearDay = (day: number) =>
    update((g) => ({
      ...g,
      dayMacros: g.dayMacros.map((d, i) => (i === day ? {} : d)),
      locks: { ...g.locks, days: g.locks.days.map((xs, i) => (i === day ? [] : xs)) },
    }));

  const setMode = (mode: MacroMode) =>
    update((g) => {
      if (mode === g.macroMode) return g;
      if (mode === 'derive') return { ...g, macroMode: mode };
      // Start from the averages the current goals give, with every per-day value locked.
      return { ...g, macroMode: mode, avgTargets: roundMacros(weekAverageMacros(g)), locks: initialLocks(g) };
    });

  const input = (cell: Cell, k: MacroKey, rowLabel: string): ReactNode => {
    const day = cell === 'default' ? undefined : cell;
    const own = day == null || isOverridden(goals, day, k);
    const value = day == null ? goals[k] : goals.dayMacros[day][k];
    const locked = isLocked(goals, cell, k);
    const calculated = solve && own && !locked;
    const label = `${rowLabel} ${COLUMNS[k].label}`;
    return (
      <span key={k} role="cell" className={`mg-cell${calculated ? ' calculated' : ''}${own ? '' : ' inherited'}`}>
        <NumInput
          live={!solve}
          label={label}
          value={value}
          placeholder={own ? '' : String(goals[k])}
          title={own ? (calculated ? 'Calculated from the average' : undefined) : 'Uses the default. Type a value to set this day separately.'}
          onCommit={(v) => setValue(cell, k, v)}
        />
        {solve && own && <LockButton locked={locked} label={label} onToggle={() => toggleLock(cell, k)} />}
      </span>
    );
  };

  return (
    <>
      <div className="mg-mode">
        <div className="seg" role="radiogroup" aria-label="How macro goals are set">
          <button role="radio" aria-checked={!solve} className={!solve ? 'on' : ''} onClick={() => setMode('derive')}>
            Set days, calculate average
          </button>
          <button role="radio" aria-checked={solve} className={solve ? 'on' : ''} onClick={() => setMode('solve')}>
            Set average, calculate days
          </button>
        </div>
        <p className="muted small">
          {solve
            ? 'Type the weekly average you want. Locked values stay as typed; unlocked ones (shaded) are scaled together to hit the average. Typing in a cell locks it.'
            : 'The default applies to every day that has no value of its own. Leave a day blank to use the default; type a value to set that day separately, e.g. a cheat day.'}
        </p>
      </div>

      <div className="mg-scroll">
        <div className={`mg-table${solve ? ' solve' : ''}`} role="table" aria-label="Macro goals by day">
          <div className="mg-row mg-head" role="row">
            <span role="columnheader">Day</span>
            {MACRO_KEYS.map((k) => (
              <span key={k} role="columnheader">{COLUMNS[k].label}<span className="mg-unit">{COLUMNS[k].unit}</span></span>
            ))}
            <span />
          </div>
          <div className="mg-row mg-default" role="row">
            <span role="rowheader"><strong>Default</strong><span className="mg-unit">days without their own value</span></span>
            {MACRO_KEYS.map((k) => input('default', k, 'Default'))}
            <span />
          </div>
          {DAYS.map((name, d) => {
            const hasOwn = MACRO_KEYS.some((k) => isOverridden(goals, d, k));
            return (
              <div key={name} className="mg-row" role="row">
                <span role="rowheader">{name}</span>
                {MACRO_KEYS.map((k) => input(d, k, name))}
                <span>
                  {hasOwn && (
                    <button className="icon-btn" aria-label={`Use the default for ${name}`} title="Use the default for this day" onClick={() => clearDay(d)}>
                      ×
                    </button>
                  )}
                </span>
              </div>
            );
          })}
          <div className="mg-row mg-avg" role="row">
            <span role="rowheader"><strong>Weekly average</strong><span className="mg-unit">{solve ? 'the target' : 'calculated'}</span></span>
            {MACRO_KEYS.map((k) => (
              <span key={k} role="cell" className="mg-cell">
                {solve ? (
                  <NumInput
                    live={false}
                    label={`Average ${COLUMNS[k].label}`}
                    value={goals.avgTargets[k]}
                    onCommit={(v) => update((g) => ({ ...g, avgTargets: { ...g.avgTargets, [k]: v ?? 0 } }))}
                  />
                ) : (
                  <span className="num mg-avg-value">{fmt(avg[k], MACRO_DECIMALS[k])}</span>
                )}
              </span>
            ))}
            <span />
          </div>
          {solve && (
            <div className="mg-row mg-check" role="row">
              <span role="rowheader" className="muted small">Actual average</span>
              {MACRO_KEYS.map((k) => (
                <span key={k} role="cell" className="num muted small">
                  {fmt(avg[k], MACRO_DECIMALS[k])}
                  {issues[k] && <span className="mg-issue">{issues[k]}</span>}
                </span>
              ))}
              <span />
            </div>
          )}
        </div>
      </div>
      <p className="muted small">
        Fat and fibre averages are weighted by each day’s energy, so they are the share of the whole week’s energy.
        The dashboard’s Average view uses these averages; picking a day there uses that day’s goals.
      </p>
      <p className="muted small">
        Week total: {fmt(DAYS.reduce((a, _, d) => a + dayMacros(goals, d).energyKcal, 0))} kcal ·{' '}
        {fmt(DAYS.reduce((a, _, d) => a + dayMacros(goals, d).proteinG, 0))} g protein
      </p>
    </>
  );
}
