import type { NutrientKey } from '../lib/afcd';
import { macros, type Totals } from '../lib/calc';
import type { Goals } from '../lib/goals';
import { DEF_BY_KEY, fmt, GROUP_LABELS, NUTRIENT_DEFS, type Group } from '../lib/nutrients';
import { microStatus, rangeStatus, STATUS_META, type Status } from '../lib/status';
import { StackBar, StatusBadge, type Segment } from './Bars';

export interface Contribution {
  mealId: string;
  name: string;
  color: string;
  totals: Totals;
}

type Mode = 'day' | 'portion';

interface Props {
  totals: Totals;
  goals: Goals;
  /** Per-meal split of `totals`; without it bars are a single colour. */
  contributions?: Contribution[];
  /** 'day' compares with daily goals and shows status; 'portion' shows share of the daily goal only. */
  mode: Mode;
  /** Nutrients to leave out of the tables. */
  hidden?: ReadonlySet<NutrientKey>;
}

/** Goal values with at most one decimal, and none when whole (averages can be fractional). */
const fmtGoal = (v: number) => fmt(v, Math.abs(v - Math.round(v)) < 0.05 ? 0 : 1);

const MACRO_GROUPS: Group[] = ['vitamins', 'minerals', 'fats', 'carbs', 'other'];

function segmentsFor(key: NutrientKey, totals: Totals, contributions: Contribution[] | undefined, scale = 1): Segment[] {
  if (!contributions?.length) {
    return [{ key: 'all', label: 'Total', color: 'var(--accent)', value: totals.values[key] * scale }];
  }
  return contributions.map((c) => ({ key: c.mealId, label: c.name, color: c.color, value: c.totals.values[key] * scale }));
}

function Breakdown({ nutrient, contributions, unit, decimals, scale = 1, missing, estimated }: {
  nutrient: NutrientKey;
  contributions?: Contribution[];
  unit: string;
  decimals: number;
  scale?: number;
  missing?: string[];
  estimated?: string[];
}) {
  const rows = (contributions ?? [])
    .map((c) => ({ ...c, v: c.totals.values[nutrient] * scale }))
    .filter((c) => c.v > 0)
    .sort((a, b) => b.v - a.v);
  const sum = rows.reduce((a, r) => a + r.v, 0);
  if (!rows.length && !missing?.length && !estimated?.length) return null;
  return (
    <div className="tip" role="tooltip">
      {rows.map((r) => (
        <div key={r.mealId} className="tip-row">
          <span className="swatch" style={{ background: r.color }} />
          <span className="tip-name">{r.name}</span>
          <span className="num">{fmt(r.v, decimals)} {unit}</span>
          <span className="num muted">{fmt((r.v / (sum || 1)) * 100)}%</span>
        </div>
      ))}
      {!!missing?.length && (
        <p className="tip-missing">
          No value for: {missing.join('; ')}. The total may be higher.
        </p>
      )}
      {!!estimated?.length && (
        <p className="tip-missing">
          Estimated for: {estimated.join('; ')}. (UK CoFID where the AFCD has no value, or inferred from a generic food for branded products.)
        </p>
      )}
    </div>
  );
}

function MacroTile({ title, value, unit, decimals = 0, target, status, sub, segments, domain, ticks, band, breakdown }: {
  title: string;
  value: number;
  unit: string;
  decimals?: number;
  target?: string;
  status?: Status;
  sub?: string;
  segments: Segment[];
  domain: number;
  ticks?: { at: number; kind: 'target' | 'stretch' | 'ul'; title: string }[];
  band?: [number, number];
  breakdown?: React.ReactNode;
}) {
  const meta = status ? STATUS_META[status] : undefined;
  return (
    <div className="tile has-tip" tabIndex={0}>
      <div className="tile-head">
        <span className="tile-title">{title}</span>
        {meta && <StatusBadge {...meta} />}
      </div>
      <div className="tile-value">
        <span className="num">{fmt(value, decimals)}</span>
        <span className="tile-unit">{unit}</span>
      </div>
      {target && <div className="tile-target">{target}</div>}
      <StackBar segments={segments} domain={domain} ticks={ticks} band={band} label={`${title}: ${fmt(value, decimals)} ${unit}`} />
      {sub && <div className="tile-sub">{sub}</div>}
      {breakdown}
    </div>
  );
}

export function NutritionPanel({ totals, goals, contributions, mode, hidden }: Props) {
  const m = macros(totals);
  const day = mode === 'day';
  const kcalScale = 1 / 4.184;
  // Bars split by meal only on day views; a single meal's ingredients are listed in the hover breakdown instead.
  const barContribs = day ? contributions : undefined;
  const fibreMin = (goals.fibrePer1000Kcal * (day ? m.kcal : goals.energyKcal)) / 1000;

  const tiles = (
    <div className="tiles">
      <MacroTile
        title="Energy"
        value={m.kcal}
        unit="kcal"
        target={day ? `Target ${fmt(goals.energyKcal)} kcal · ${fmt(m.kj)} kJ` : `${fmt((m.kcal / goals.energyKcal) * 100)}% of daily ${fmt(goals.energyKcal)} kcal · ${fmt(m.kj)} kJ`}
        status={day ? rangeStatus(m.kcal, goals.energyKcal * 0.95, goals.energyKcal * 1.05) : undefined}
        segments={segmentsFor('energy', totals, barContribs, kcalScale)}
        domain={Math.max(goals.energyKcal, m.kcal) * 1.1}
        ticks={[{ at: goals.energyKcal, kind: 'target', title: 'Daily target' }]}
        breakdown={<Breakdown nutrient="energy" contributions={contributions} unit="kcal" decimals={0} scale={kcalScale} />}
      />
      <MacroTile
        title="Protein"
        value={m.protein}
        unit="g"
        target={day ? `Target ${fmt(goals.proteinG)} g` : `${fmt((m.protein / goals.proteinG) * 100)}% of daily ${fmt(goals.proteinG)} g`}
        sub={`${fmt(m.proteinPct)}% of energy`}
        status={day ? microStatus(m.protein, { kind: 'min', target: goals.proteinG }) : undefined}
        segments={segmentsFor('protein', totals, barContribs)}
        domain={Math.max(goals.proteinG, m.protein) * 1.1}
        ticks={[{ at: goals.proteinG, kind: 'target', title: 'Daily target' }]}
        breakdown={<Breakdown nutrient="protein" contributions={contributions} unit="g" decimals={0} />}
      />
      <MacroTile
        title="Fat"
        value={m.fatPct}
        decimals={1}
        unit="% of energy"
        target={`Target ${fmtGoal(goals.fatPctMin)}–${fmtGoal(goals.fatPctMax)}% · ${fmt(m.fat)} g`}
        sub={`Saturated ${fmt(m.satFatPct)}% of energy`}
        status={day ? rangeStatus(m.fatPct, goals.fatPctMin, goals.fatPctMax) : undefined}
        segments={[{ key: 'fat', label: 'Fat', color: 'var(--accent)', value: m.fatPct }]}
        domain={60}
        band={[goals.fatPctMin, goals.fatPctMax]}
        breakdown={<Breakdown nutrient="fat" contributions={contributions} unit="g" decimals={0} />}
      />
      <MacroTile
        title="Fibre"
        value={m.fibre}
        unit="g"
        decimals={1}
        target={`${fmt(m.fibrePer1000, 1)} g per 1,000 kcal · target ≥ ${fmtGoal(goals.fibrePer1000Kcal)}`}
        status={day ? microStatus(m.fibrePer1000, { kind: 'min', target: goals.fibrePer1000Kcal }) : undefined}
        segments={segmentsFor('fibre', totals, barContribs)}
        domain={Math.max(fibreMin, m.fibre) * 1.25}
        ticks={[{ at: fibreMin, kind: 'target', title: `${fmtGoal(goals.fibrePer1000Kcal)} g per 1,000 kcal` }]}
        breakdown={<Breakdown nutrient="fibre" contributions={contributions} unit="g" decimals={1} />}
      />
      <MacroTile
        title="Carbohydrate"
        value={m.carbs}
        unit="g"
        target="No target: whatever falls out"
        sub={`${fmt(m.carbPct)}% of energy`}
        segments={segmentsFor('carbs', totals, barContribs)}
        domain={Math.max(m.carbs, 1) * 1.1}
        breakdown={<Breakdown nutrient="carbs" contributions={contributions} unit="g" decimals={0} />}
      />
    </div>
  );

  return (
    <div className="panel">
      {tiles}
      <div className="groups">
        {MACRO_GROUPS.map((g) => ({ g, defs: NUTRIENT_DEFS.filter((n) => n.group === g && !hidden?.has(n.key)) }))
          .filter(({ defs }) => defs.length > 0)
          .map(({ g, defs }) => (
          <section key={g} className="group">
            <h3>{GROUP_LABELS[g]}</h3>
            <div className={`rows ${day ? 'rows-day' : 'rows-portion'}`} role="table" aria-label={GROUP_LABELS[g]}>
              <div className="row row-head" role="row">
                <span role="columnheader">Nutrient</span>
                <span role="columnheader" className="hide-sm">{day ? 'Intake vs target' : 'Share of daily target'}</span>
                <span role="columnheader" className="num">Amount</span>
                <span role="columnheader" className="num">{day ? 'Target' : '% of day'}</span>
                {day && <span role="columnheader">Status</span>}
              </div>
              {defs.map((n) => (
                <NutrientRow key={n.key} k={n.key} totals={totals} goals={goals} contributions={contributions} day={day} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

function NutrientRow({ k, totals, goals, contributions, day }: {
  k: NutrientKey;
  totals: Totals;
  goals: Goals;
  contributions?: Contribution[];
  day: boolean;
}) {
  const def = DEF_BY_KEY[k];
  let goal = goals.micros[k];
  if (k === 'fibre') goal = undefined; // covered by the fibre tile's per-1,000-kcal goal
  const value = totals.values[k];
  const missing = totals.missing[k];
  const estimated = totals.estimated[k];
  const status = day ? microStatus(value, goal) : 'none';
  const meta = STATUS_META[status];
  const pctOfTarget = goal ? (value / goal.target) * 100 : undefined;
  const ticks = goal
    ? [
        { at: goal.target, kind: 'target' as const, title: `${goal.kind === 'max' ? 'Limit' : 'Target'} ${fmt(goal.target, def.decimals)} ${def.unit}` },
        ...(goal.stretch ? [{ at: goal.stretch, kind: 'stretch' as const, title: `Aim for ${fmt(goal.stretch, def.decimals)} ${def.unit}` }] : []),
        ...(goal.ul ? [{ at: goal.ul, kind: 'ul' as const, title: `Upper limit ${fmt(goal.ul, def.decimals)} ${def.unit}` }] : []),
      ]
    : [];
  return (
    <div className="row has-tip" role="row" tabIndex={0}>
      <span role="cell" className="row-label">
        {def.label}
        {goal?.note && <span className="row-note">{goal.note}</span>}
      </span>
      <span role="cell" className="hide-sm">
        {goal ? (
          <StackBar
            segments={segmentsFor(k, totals, day ? contributions : undefined)}
            domain={goal.target * 2}
            ticks={ticks}
            label={`${def.label}: ${pctOfTarget ? fmt(pctOfTarget) : 0}% of target`}
          />
        ) : (
          <span className="muted small">No target</span>
        )}
      </span>
      <span role="cell" className="num">
        {missing?.length ? <span title="Some foods have no value for this nutrient">≥ </span> : null}
        {fmt(value, def.decimals)} {def.unit}
        {missing?.length ? <sup className="missing-mark" aria-label="incomplete data">*</sup> : null}
        {estimated?.length ? <sup className="missing-mark" title="Includes estimates: UK CoFID values or values inferred from a generic food" aria-label="includes estimates">†</sup> : null}
      </span>
      <span role="cell" className="num">
        {goal
          ? day
            ? `${goal.kind === 'max' ? '< ' : ''}${fmt(goal.target, def.decimals)}${goal.stretch ? ` (${fmt(goal.stretch, def.decimals)})` : ''}`
            : `${fmt(pctOfTarget ?? 0)}%`
          : '—'}
      </span>
      {day && (
        <span role="cell">
          <StatusBadge {...meta} />
          {goal && goal.kind === 'min' && pctOfTarget != null && status !== 'over' && (
            <span className="muted small"> {fmt(pctOfTarget)}%</span>
          )}
        </span>
      )}
      <Breakdown nutrient={k} contributions={contributions} unit={def.unit} decimals={def.decimals} missing={missing} estimated={estimated} />
    </div>
  );
}
