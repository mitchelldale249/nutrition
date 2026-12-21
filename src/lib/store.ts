import { useSyncExternalStore } from 'react';
import { DEFAULT_GOALS, type Goals } from './goals';
import { SEED_MEALS, SEED_PLAN } from './seed';
import type { Meal, Plan } from './types';

export interface AppState {
  version: 1;
  meals: Meal[];
  plan: Plan;
  goals: Goals;
}

const KEY = 'nutrition-dashboard:v1';

export function defaultState(): AppState {
  return structuredClone({ version: 1, meals: SEED_MEALS, plan: SEED_PLAN, goals: DEFAULT_GOALS });
}

function isState(x: unknown): x is AppState {
  const s = x as AppState;
  return !!s && s.version === 1 && Array.isArray(s.meals) && Array.isArray(s.plan) && s.plan.length === 7 && !!s.goals;
}

/** Fill any goal added since the data was saved. */
function fillGoals(saved: Partial<Goals>): Goals {
  const d = structuredClone(DEFAULT_GOALS);
  const days = <T,>(xs: T[] | undefined, fill: T[]) => fill.map((f, i) => xs?.[i] ?? f);
  return {
    ...d,
    ...saved,
    dayMacros: days(saved.dayMacros, d.dayMacros),
    avgTargets: { ...d.avgTargets, ...saved.avgTargets },
    locks: { default: saved.locks?.default ?? [], days: days(saved.locks?.days, d.locks.days) },
    hiddenMicros: saved.hiddenMicros ?? [],
    micros: { ...d.micros, ...saved.micros },
  };
}

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (isState(parsed)) {
        parsed.goals = fillGoals(parsed.goals);
        return parsed;
      }
    }
  } catch {
    /* fall through to defaults */
  }
  return defaultState();
}

let state: AppState = typeof localStorage === 'undefined' ? defaultState() : load();
const listeners = new Set<() => void>();

function emit() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage full or unavailable: keep working in memory */
  }
  listeners.forEach((l) => l());
}

export function setState(update: (s: AppState) => AppState) {
  state = update(state);
  emit();
}

export function replaceState(next: unknown): boolean {
  if (!isState(next)) return false;
  state = { ...next, goals: fillGoals(next.goals) };
  emit();
  return true;
}

export function resetState() {
  state = defaultState();
  emit();
}

export function useAppState(): AppState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

export function uid(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function updateMeal(id: string, update: (m: Meal) => Meal) {
  setState((s) => ({ ...s, meals: s.meals.map((m) => (m.id === id ? update(m) : m)) }));
}
