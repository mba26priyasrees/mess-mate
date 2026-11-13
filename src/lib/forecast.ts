import { ENROLLED, FC, MEAL_BY_ID } from './config';
import { MealId, State } from './types';
import { weekdayShort } from './time';
import { DISHES, menuFor } from './menu';
import { statusFor } from './status';

// deterministic jitter so the demo cohort looks real but is stable
function hash(s: string) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967295; }

export interface Groups { yes: number; no: number; away: number; silent: number }
export function groupsFor(date: string, meal: MealId, state: State): Groups {
  const wd = weekdayShort(date);
  const j = (k: string) => 0.9 + hash(date + meal + k) * 0.2;
  const awayCount = Math.round(ENROLLED * FC.awayShare[wd] * j('a'));
  const meScale = ENROLLED - 1;
  let yes = Math.round(meScale * FC.yesShare * j('y'));
  let no = Math.round(meScale * FC.noShare * j('n'));
  let away = Math.round(awayCount * (meScale / ENROLLED));
  let silent = meScale - yes - no - away;
  // the demo student is one real member of the cohort
  const me = statusFor(date, meal, state).kind;
  if (me === 'in') yes++; else if (me === 'out') no++; else if (me === 'away') away++; else silent++;
  return { yes, no, away, silent };
}
export interface Forecast { diners: number; low: number; high: number; plan: number; silentRate: number }
export function forecast(g: Groups, meal: MealId, date: string): Forecast {
  const awayFrac = g.away / ENROLLED;
  const silentRate = Math.min(0.95, FC.baseline[meal] / (1 - awayFrac * 0.5));
  const diners = g.yes * FC.yesShow + g.no * FC.noLeak + g.away * FC.awayLeak + g.silent * silentRate;
  const spread = g.silent * 0.07 + (g.yes + g.no) * 0.02;
  const buffer = meal === 'dinner' ? 0.05 : 0.04;
  return { diners: Math.round(diners), low: Math.round(diners - spread), high: Math.round(diners + spread), plan: Math.round(diners * (1 + buffer)), silentRate };
}
export interface PlanLine { dishId: string; name: string; emoji: string; qty: string }
export function cookPlan(date: string, meal: MealId, plan: number, state: State): PlanLine[] {
  const lines: PlanLine[] = [];
  for (const it of menuFor(date, meal, state.overrides)) {
    const d = DISHES[it.d]; if (!d) continue;
    const grams = plan * d.take * it.g;
    let qty: string;
    if (d.unit.kind === 'piece' && ['roti', 'egg', 'omelette', 'idli', 'vada', 'paratha', 'dosa', 'banana', 'orange', 'mosambi', 'guava'].includes(d.unit.label)) {
      qty = `${Math.round(grams / d.unit.g).toLocaleString('en-IN')} ${d.unit.label}s`;
    } else qty = `${(grams / 1000).toFixed(grams > 20000 ? 0 : 1)} kg`;
    lines.push({ dishId: d.id, name: d.name, emoji: d.emoji, qty });
  }
  return lines;
}
export { MEAL_BY_ID };
