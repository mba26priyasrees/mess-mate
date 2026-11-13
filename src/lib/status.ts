import { MealId, State } from './types';
import { weekdayIdx } from './time';

export type StatusKind = 'in' | 'out' | 'away' | 'silent';
export interface Status { kind: StatusKind; via: 'rsvp' | 'away' | 'weekly' | 'default' }
// Precedence: meal-level RSVP > away period > weekly pattern > silent (assumed on campus)
export function statusFor(date: string, meal: MealId, s: State): Status {
  const r = s.rsvp[`${date}|${meal}`];
  if (r) return { kind: r, via: 'rsvp' };
  for (const a of s.away) if (date >= a.from && date <= a.to && a.meals.includes(meal)) return { kind: 'away', via: 'away' };
  for (const w of s.weekly) if (w.days.includes(weekdayIdx(date)) && w.meals.includes(meal)) return { kind: 'away', via: 'weekly' };
  return { kind: 'silent', via: 'default' };
}
export function streak(activity: string[], today: string, prev: (k: string, n: number) => string) {
  const set = new Set(activity);
  let k = set.has(today) ? today : prev(today, -1);
  let n = 0;
  while (set.has(k)) { n++; k = prev(k, -1); }
  return n;
}
