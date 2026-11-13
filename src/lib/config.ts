import { MealId } from './types';
export interface MealCfg { id: MealId; label: string; start: string; cutoffDaysBefore: number; cutoffTime: string; emoji: string; tone: string }
// Cutoffs are editable settings. Default idea: reminder 1h before cutoff (7h/6h before meal for lunch/dinner-style windows).
export const MEALS: MealCfg[] = [
  { id: 'breakfast', label: 'Breakfast', start: '08:00', cutoffDaysBefore: 1, cutoffTime: '22:00', emoji: '🍳', tone: 'saffron' },
  { id: 'lunch',     label: 'Lunch',     start: '13:00', cutoffDaysBefore: 0, cutoffTime: '07:00', emoji: '🍛', tone: 'green' },
  { id: 'snacks',    label: 'Snacks',    start: '17:00', cutoffDaysBefore: 0, cutoffTime: '11:00', emoji: '🥪', tone: 'coral' },
  { id: 'dinner',    label: 'Dinner',    start: '20:00', cutoffDaysBefore: 0, cutoffTime: '14:00', emoji: '🍽️', tone: 'teal' },
];
export const MEAL_BY_ID = Object.fromEntries(MEALS.map(m => [m.id, m])) as Record<MealId, MealCfg>;
export const MEAL_DURATION_MIN = 90;
export const ENROLLED = 1000;
// Forecast assumptions (demo values; calibrate from plate counts)
export const FC = {
  yesShow: 0.95, noLeak: 0.04, awayLeak: 0.05,
  baseline: { breakfast: 0.70, lunch: 0.88, snacks: 0.60, dinner: 0.90 } as Record<MealId, number>,
  awayShare: { Mon: .06, Tue: .05, Wed: .05, Thu: .06, Fri: .12, Sat: .22, Sun: .18 } as Record<string, number>,
  yesShare: 0.10, noShare: 0.03,
};
export const RAW_YIELD_RICE = 2.7;
