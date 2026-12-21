import { MACRO_KEYS, type Goals, type MacroGoals, type MacroKey } from './goals';

/** Fat and fibre goals are ratios of energy, so their averages are weighted by each day's energy. */
const ENERGY_WEIGHTED: ReadonlySet<MacroKey> = new Set(['fatPctMin', 'fatPctMax', 'fibrePer1000Kcal']);
const DECIMALS: Record<MacroKey, number> = { energyKcal: 0, proteinG: 0, fatPctMin: 1, fatPctMax: 1, fibrePer1000Kcal: 1 };

const round = (v: number, d: number) => Math.round(v * 10 ** d) / 10 ** d;

export function defaultMacros(g: Goals): MacroGoals {
  return Object.fromEntries(MACRO_KEYS.map((k) => [k, g[k]])) as MacroGoals;
}

/** The macro goals for one weekday (0 = Monday): the default, with that day's overrides on top. */
export function dayMacros(g: Goals, day: number): MacroGoals {
  return { ...defaultMacros(g), ...g.dayMacros[day] };
}

export function isOverridden(g: Goals, day: number, k: MacroKey): boolean {
  return g.dayMacros[day]?.[k] != null;
}

/** The average day across the week. Fat % and fibre per 1,000 kcal are weighted by energy. */
export function weekAverageMacros(g: Goals): MacroGoals {
  const days = Array.from({ length: 7 }, (_, d) => dayMacros(g, d));
  const totalKcal = days.reduce((a, d) => a + d.energyKcal, 0);
  const out = {} as MacroGoals;
  for (const k of MACRO_KEYS) {
    out[k] =
      ENERGY_WEIGHTED.has(k) && totalKcal > 0
        ? days.reduce((a, d) => a + d[k] * d.energyKcal, 0) / totalKcal
        : days.reduce((a, d) => a + d[k], 0) / 7;
  }
  return out;
}

/** Goals with the macro fields set for one weekday, or for the average day when `day` is negative. */
export function goalsForDay(g: Goals, day: number): Goals {
  return { ...g, ...(day < 0 ? weekAverageMacros(g) : dayMacros(g, day)) };
}

export type SolveIssues = Partial<Record<MacroKey, string>>;

/**
 * Solve mode: change the unlocked values so the weekly averages match `avgTargets`.
 * Unlocked values are scaled by the same factor, so their differences in proportion are kept.
 * Energy is solved first, because the fat and fibre averages are weighted by it.
 */
export function solveMacros(g: Goals): { goals: Goals; issues: SolveIssues } {
  const next: Goals = { ...g, dayMacros: g.dayMacros.map((d) => ({ ...d })) };
  const issues: SolveIssues = {};

  for (const k of MACRO_KEYS) {
    const weightOf = (day: number) => (ENERGY_WEIGHTED.has(k) ? dayMacros(next, day).energyKcal : 1);
    const defaultDays = [0, 1, 2, 3, 4, 5, 6].filter((d) => !isOverridden(next, d, k));
    const cells: { value: number; weight: number; locked: boolean; set: (v: number) => void }[] = [
      {
        value: next[k],
        weight: defaultDays.reduce((a, d) => a + weightOf(d), 0),
        locked: g.locks.default.includes(k),
        set: (v) => { next[k] = v; },
      },
      ...[0, 1, 2, 3, 4, 5, 6]
        .filter((d) => isOverridden(next, d, k))
        .map((d) => ({
          value: next.dayMacros[d][k]!,
          weight: weightOf(d),
          locked: g.locks.days[d]?.includes(k) ?? false,
          set: (v: number) => { next.dayMacros[d][k] = v; },
        })),
    ];
    const totalWeight = cells.reduce((a, c) => a + c.weight, 0);
    if (totalWeight <= 0) continue;
    const needed = g.avgTargets[k] * totalWeight - cells.filter((c) => c.locked).reduce((a, c) => a + c.value * c.weight, 0);
    const free = cells.filter((c) => !c.locked && c.weight > 0);
    if (!free.length) {
      if (Math.abs(needed) / totalWeight > 0.5 * 10 ** -DECIMALS[k]) issues[k] = 'Every value is locked, so the average can’t be met. Unlock one.';
      continue;
    }
    if (needed < 0) {
      issues[k] = 'The locked values alone are above this average. Lower one or unlock it.';
      continue;
    }
    const freeSum = free.reduce((a, c) => a + c.value * c.weight, 0);
    const freeWeight = free.reduce((a, c) => a + c.weight, 0);
    free.forEach((c) => c.set(round(freeSum > 0 ? c.value * (needed / freeSum) : needed / freeWeight, DECIMALS[k])));
  }
  return { goals: next, issues };
}

/** Locks to start solve mode with: the per-day values stay put and the default is calculated. */
export function initialLocks(g: Goals): Goals['locks'] {
  return {
    default: [],
    days: Array.from({ length: 7 }, (_, d) => MACRO_KEYS.filter((k) => isOverridden(g, d, k))),
  };
}

export function roundMacros(m: MacroGoals): MacroGoals {
  return Object.fromEntries(MACRO_KEYS.map((k) => [k, round(m[k], DECIMALS[k])])) as MacroGoals;
}

export const MACRO_DECIMALS = DECIMALS;
