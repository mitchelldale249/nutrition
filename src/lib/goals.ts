import type { NutrientKey } from './afcd';

export interface MicroGoal {
  /** 'min' = get at least this much; 'max' = stay under it. */
  kind: 'min' | 'max';
  target: number;
  /** Upper level of intake: going over it is flagged. */
  ul?: number;
  /** A higher "aim for" level, e.g. the NRV's suggested dietary target. */
  stretch?: number;
  note?: string;
}

export const MACRO_KEYS = ['energyKcal', 'proteinG', 'fatPctMin', 'fatPctMax', 'fibrePer1000Kcal'] as const;
export type MacroKey = (typeof MACRO_KEYS)[number];
export type MacroGoals = Record<MacroKey, number>;

/**
 * 'derive': set the default and per-day goals, and the weekly average follows.
 * 'solve': set the weekly average, lock some values, and the unlocked ones are calculated.
 */
export type MacroMode = 'derive' | 'solve';

export interface Goals extends MacroGoals {
  /** Per-weekday overrides of the default macro goals above, Monday first. */
  dayMacros: Partial<MacroGoals>[];
  macroMode: MacroMode;
  /** The wanted weekly averages, used in 'solve' mode. */
  avgTargets: MacroGoals;
  /** Values that stay fixed in 'solve' mode: the default's and each day's. */
  locks: { default: MacroKey[]; days: MacroKey[][] };
  micros: Partial<Record<NutrientKey, MicroGoal>>;
  /** Micronutrients left off the dashboard. */
  hiddenMicros: NutrientKey[];
}

/**
 * Defaults: Mitch's macro goals, and the Australian/NZ Nutrient Reference
 * Values (NHMRC) for men aged 31-50. RDI/AI as the target, UL where one
 * applies to food intake, SDT (suggested dietary target) as the stretch.
 */
export const DEFAULT_GOALS: Goals = {
  energyKcal: 2550,
  proteinG: 180,
  fatPctMin: 35,
  fatPctMax: 40,
  fibrePer1000Kcal: 14,
  dayMacros: [{}, {}, {}, {}, {}, {}, {}],
  macroMode: 'derive',
  avgTargets: { energyKcal: 2550, proteinG: 180, fatPctMin: 35, fatPctMax: 40, fibrePer1000Kcal: 14 },
  locks: { default: [], days: [[], [], [], [], [], [], []] },
  hiddenMicros: [],
  micros: {
    calcium: { kind: 'min', target: 1000, ul: 2500 },
    iron: { kind: 'min', target: 8, ul: 45 },
    magnesium: { kind: 'min', target: 420, note: 'UL applies to supplements only' },
    phosphorus: { kind: 'min', target: 1000, ul: 4000 },
    potassium: { kind: 'min', target: 3800, stretch: 4700, note: 'AI 3,800 mg; SDT 4,700 mg' },
    sodium: { kind: 'max', target: 2000, note: 'SDT: under 2,000 mg' },
    zinc: { kind: 'min', target: 14, ul: 40 },
    selenium: { kind: 'min', target: 70, ul: 400 },
    iodine: { kind: 'min', target: 150, ul: 1100 },
    copper: { kind: 'min', target: 1.7, ul: 10 },
    manganese: { kind: 'min', target: 5.5 },
    vitA: { kind: 'min', target: 900 },
    thiamin: { kind: 'min', target: 1.2 },
    riboflavin: { kind: 'min', target: 1.3 },
    niacin: { kind: 'min', target: 16 },
    pantothenic: { kind: 'min', target: 6 },
    b6: { kind: 'min', target: 1.3, ul: 50 },
    biotin: { kind: 'min', target: 30 },
    folate: { kind: 'min', target: 400 },
    b12: { kind: 'min', target: 2.4 },
    vitC: { kind: 'min', target: 45, stretch: 220, note: 'RDI 45 mg; SDT 220 mg' },
    vitD: { kind: 'min', target: 5, ul: 80, note: 'Supplemented, so food intake matters less' },
    vitE: { kind: 'min', target: 10, ul: 300 },
    la: { kind: 'min', target: 13 },
    ala: { kind: 'min', target: 1.3 },
    lcOmega3: { kind: 'min', target: 160, stretch: 610, note: 'AI 160 mg; SDT 610 mg. Fish oil not counted' },
  },
};
