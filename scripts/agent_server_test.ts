import { countFor } from '../src/server/aggregate';
import { newState } from '../src/agent/engine';
import { planDay } from '../src/agent/plan';
import { MEALS } from '../src/agent/config';
import { addDays } from '../src/agent/menu';
const st = [
  { rsvp: { '2026-11-25|lunch': 'in' }, away: [], weekly: [] },
  { rsvp: { '2026-11-25|lunch': 'out' }, away: [], weekly: [] },
  { rsvp: {}, away: [{ id: 'a', from: '2026-11-25', to: '2026-11-27', meals: ['breakfast', 'lunch', 'snacks', 'dinner'] }], weekly: [] },
  { rsvp: {}, away: [], weekly: [] },
] as never[];
const c = countFor(st, '2026-11-25', 'lunch'); console.log(c);
const counts: Record<string, ReturnType<typeof countFor>> = {};
for (let j = 0; j <= 3; j++) for (const m of MEALS) counts[`${j}|${m}`] = countFor(st, addDays('2026-11-25', j), m);
const p = planDay(newState(), { dateOf: j => addDays('2026-11-25', j), flagOf: () => null, sigAt: (j, m) => counts[`${j}|${m}`] }, 0);
console.log(p.lowData, p.meals.lunch!.expectedDiners, p.meals.lunch!.sig, Object.keys(p.purchases).length);
