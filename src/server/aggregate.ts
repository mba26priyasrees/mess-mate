// Totals each meal's signals from every student's record. Counts only; nobody is named.
import { ENROLLED } from '@/lib/config';
import { MealId, State } from '@/lib/types';
import { statusFor } from '@/lib/status';
import { Sig } from '@/agent/engine';

export function countFor(states: Pick<State, 'rsvp' | 'away' | 'weekly'>[], date: string, meal: MealId): Sig & { registered: number } {
  let yes = 0, no = 0, rep = 0;
  for (const s of states) {
    const k = statusFor(date, meal, s as State).kind;
    if (k === 'in') yes++; else if (k === 'out') no++; else if (k === 'away') rep++;
  }
  // Everyone enrolled who has not said In, Out or Away counts as "silent" (including students not yet on the app).
  return { yes, no, rep, silent: Math.max(0, ENROLLED - yes - no - rep), registered: states.length };
}
