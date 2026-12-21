import type { MicroGoal } from './goals';

export type Status = 'met' | 'close' | 'low' | 'over' | 'under-limit' | 'none';

export const STATUS_META: Record<Status, { label: string; icon: string; tone: 'good' | 'warning' | 'serious' | 'critical' | 'neutral' }> = {
  met: { label: 'Met', icon: '✓', tone: 'good' },
  'under-limit': { label: 'Under limit', icon: '✓', tone: 'good' },
  close: { label: 'Nearly there', icon: '◐', tone: 'warning' },
  low: { label: 'Low', icon: '▼', tone: 'critical' },
  over: { label: 'Over limit', icon: '▲', tone: 'serious' },
  none: { label: '', icon: '', tone: 'neutral' },
};

export function microStatus(value: number, goal?: MicroGoal): Status {
  if (!goal) return 'none';
  if (goal.kind === 'max') return value <= goal.target ? 'under-limit' : 'over';
  if (goal.ul != null && value > goal.ul) return 'over';
  const r = value / goal.target;
  if (r >= 1) return 'met';
  if (r >= 0.75) return 'close';
  return 'low';
}

export function rangeStatus(value: number, min: number, max: number): Status {
  if (value >= min && value <= max) return 'met';
  if (value < min) return value >= min * 0.9 ? 'close' : 'low';
  return value <= max * 1.1 ? 'close' : 'over';
}

/** Categorical slots, in fixed order (validated palette). Meals past 8 fold into "Other". */
export const SERIES = 8;
export function mealColorVar(index: number): string {
  return index >= 0 && index < SERIES ? `var(--series-${index + 1})` : 'var(--series-other)';
}
