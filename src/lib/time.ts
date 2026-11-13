import { MealCfg } from './config';
const pad = (n: number) => String(n).padStart(2, '0');
export const dateKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseKey = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (k: string, n: number) => { const d = parseKey(k); d.setDate(d.getDate() + n); return dateKey(d); };
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const weekdayShort = (k: string) => DAYS[parseKey(k).getDay()];
export const weekdayIdx = (k: string) => parseKey(k).getDay();
export const prettyDate = (k: string) => parseKey(k).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
export const at = (k: string, hhmm: string) => { const [h, m] = hhmm.split(':').map(Number); const d = parseKey(k); d.setHours(h, m, 0, 0); return d; };
export const mealStart = (k: string, m: MealCfg) => at(k, m.start);
export const cutoffAt = (k: string, m: MealCfg) => at(addDays(k, -m.cutoffDaysBefore), m.cutoffTime);
export const reminderAt = (k: string, m: MealCfg) => new Date(cutoffAt(k, m).getTime() - 3600_000);
export function untilText(ms: number) {
  const min = Math.max(0, Math.round(ms / 60000));
  if (min < 60) return `${min}m`;
  const h = Math.floor(min / 60); const r = min % 60;
  return r ? `${h}h ${r}m` : `${h}h`;
}
export const fmtTime = (d: Date) => d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
export const weekOfMonthVariant = (k: string): 'A' | 'B' => (Math.floor((parseKey(k).getDate() - 1) / 7) % 2 === 0 ? 'A' : 'B');
