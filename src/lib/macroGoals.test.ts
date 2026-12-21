import { describe, expect, it } from 'vitest';
import { DEFAULT_GOALS, type Goals } from './goals';
import { dayMacros, goalsForDay, initialLocks, solveMacros, weekAverageMacros } from './macroGoals';

const base = (): Goals => structuredClone(DEFAULT_GOALS);

function cheatSunday(): Goals {
  const g = base();
  g.energyKcal = 2400;
  g.dayMacros[6] = { energyKcal: 3500, fatPctMin: 30 };
  return g;
}

describe('per-day macro goals', () => {
  it('uses the default for days without their own value', () => {
    const g = cheatSunday();
    expect(dayMacros(g, 0).energyKcal).toBe(2400);
    expect(dayMacros(g, 6).energyKcal).toBe(3500);
    expect(dayMacros(g, 6).proteinG).toBe(180);
  });

  it('averages energy plainly and fat by energy', () => {
    const g = cheatSunday();
    const avg = weekAverageMacros(g);
    expect(avg.energyKcal).toBeCloseTo((2400 * 6 + 3500) / 7);
    expect(avg.fatPctMin).toBeCloseTo((35 * 2400 * 6 + 30 * 3500) / (2400 * 6 + 3500));
    expect(avg.proteinG).toBe(180);
    expect(goalsForDay(g, -1).energyKcal).toBeCloseTo(avg.energyKcal);
    expect(goalsForDay(g, 6).energyKcal).toBe(3500);
  });
});

describe('solving for an average', () => {
  it('solves the unlocked default around a locked cheat day', () => {
    const g = { ...cheatSunday(), macroMode: 'solve' as const };
    g.locks = initialLocks(g);
    g.avgTargets = { ...weekAverageMacros(g), energyKcal: 2550 };
    const { goals, issues } = solveMacros(g);
    expect(goals.dayMacros[6].energyKcal).toBe(3500);
    expect(goals.energyKcal).toBe(Math.round((2550 * 7 - 3500) / 6));
    expect(issues).toEqual({});
  });

  it('scales several unlocked values together, keeping their proportions', () => {
    const g = { ...cheatSunday(), macroMode: 'solve' as const };
    g.locks = { default: [], days: [[], [], [], [], [], [], []] };
    g.avgTargets = { ...weekAverageMacros(g), energyKcal: 2800 };
    const { goals } = solveMacros(g);
    expect(weekAverageMacros(goals).energyKcal).toBeCloseTo(2800, 0);
    expect(goals.dayMacros[6].energyKcal! / goals.energyKcal).toBeCloseTo(3500 / 2400, 2);
  });

  it('solves fat with the solved energy as weights', () => {
    const g = { ...cheatSunday(), macroMode: 'solve' as const };
    g.locks = initialLocks(g); // Sunday's energy and fat min locked
    g.avgTargets = { ...weekAverageMacros(g), energyKcal: 2550, fatPctMin: 36 };
    const { goals } = solveMacros(g);
    expect(weekAverageMacros(goals).fatPctMin).toBeCloseTo(36, 1);
    expect(goals.dayMacros[6].fatPctMin).toBe(30);
  });

  it('flags an average that the locked values make impossible', () => {
    const g = { ...cheatSunday(), macroMode: 'solve' as const };
    g.locks = { default: ['energyKcal'], days: [[], [], [], [], [], [], ['energyKcal']] };
    g.avgTargets = { ...weekAverageMacros(g), energyKcal: 2000 };
    expect(solveMacros(g).issues.energyKcal).toMatch(/locked/);
    g.locks.default = [];
    g.avgTargets.energyKcal = 400;
    const r = solveMacros(g);
    expect(r.issues.energyKcal).toMatch(/above this average/);
    expect(r.goals.energyKcal).toBe(2400);
  });
});
