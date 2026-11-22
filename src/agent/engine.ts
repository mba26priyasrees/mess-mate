// Planning engine. Pure functions over a serialisable AgentState, so state can live in Firestore and the agent can run anywhere.
// Port of mess-agent/core.py (Agent). The LLM never touches these numbers; it only words explanations.
import {
  ENROLLED, MEALS, Meal, INGR, BASELINE_FREQ, FREQ_OPTIONS, BULK_DISCOUNT_CAP, BULK_DISCOUNT_PER_DAY, YES_SHOW, NO_LEAK, AWAY_LEAK,
  PRIOR_SILENT_RATE, COLD_START_HEADCOUNT, SHORTAGE_COST_MULT, DEFAULT_SHORTAGE_MULT, SIGNALS_KNOWN_AHEAD, LOW_DATA_SERVICES, LOW_DATA_WIDEN,
} from './config';
import { DISHES, Item, menuFor, wdName } from './menu';
import { rawNeed } from './recipes';

export interface Sig { rep: number; yes: number; no: number; silent: number }   // reported away, said In, said Out, no response
export interface AgentState {
  sr: Record<string, number>; srN: Record<string, number>;           // silent show-up rate, by "flagOrWeekday|meal"
  take: Record<string, number>; takeN: Record<string, number>;       // dish take-rate (kg per head per kg-of-portion)
  dishErr: Record<string, number>; dinerErr: number;                 // relative forecast errors (drive buffers)
  hist: Record<string, number[]>;                                    // actual diners by "weekday|meal"
  freq: Record<string, number>;                                      // buying frequency (days) per ingredient
  services: number;                                                  // services learned from so far
}
export const newState = (): AgentState => ({
  sr: {}, srN: {}, take: Object.fromEntries(Object.entries(DISHES).map(([i, d]) => [i, d.take])),
  takeN: Object.fromEntries(Object.keys(DISHES).map(i => [i, 0])), dishErr: Object.fromEntries(Object.keys(DISHES).map(i => [i, 0.20])),
  dinerErr: 0.08, hist: {}, freq: { ...BASELINE_FREQ }, services: 0,
});

// Standard normal inverse CDF (Acklam + one Halley refinement; accurate to about 1e-7 relative, checked against Python)
export function normInv(p: number): number {
  const a = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02, 1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00];
  const b = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02, 6.680131188771972e+01, -1.328068155288572e+01];
  const c = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00, -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00];
  const d = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00];
  let x: number;
  if (p < 0.02425) { const q = Math.sqrt(-2 * Math.log(p)); x = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  else if (p > 1 - 0.02425) { const q = Math.sqrt(-2 * Math.log(1 - p)); x = -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  else { const q = p - 0.5, r = q * q; x = (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1); }
  const erfc = (z: number) => { const t = 1 / (1 + 0.5 * Math.abs(z)); const r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277))))))))); return z >= 0 ? r : 2 - r; };
  const e = 0.5 * erfc(-x / Math.SQRT2) - p, u = e * Math.sqrt(2 * Math.PI) * Math.exp(x * x / 2);
  return x - u / (1 + x * u / 2);
}

const key = (flag: string | null, date: string, m: Meal) => `${flag ?? wdName(date)}|${m}`;
export const silentRate = (s: AgentState, flag: string | null, date: string, m: Meal) =>
  s.sr[key(flag, date, m)] ?? s.sr[`${wdName(date)}|${m}`] ?? PRIOR_SILENT_RATE[m];
export const expectedDiners = (s: AgentState, sig: Sig, flag: string | null, date: string, m: Meal) =>
  sig.yes * YES_SHOW + sig.no * NO_LEAK + sig.rep * AWAY_LEAK + sig.silent * silentRate(s, flag, date, m);
export const isLowData = (s: AgentState) => s.services < LOW_DATA_SERVICES;
const widen = (s: AgentState) => (isLowData(s) ? LOW_DATA_WIDEN : 1);

export function bufferFor(s: AgentState, it: Item, wide = 1) {
  const cat = DISHES[it.d].cat, mult = SHORTAGE_COST_MULT[cat] ?? DEFAULT_SHORTAGE_MULT;
  const sd = Math.sqrt(s.dishErr[it.d] ** 2 + s.dinerErr ** 2) * wide;
  return Math.max(0, normInv(mult / (mult + 1)) * sd);
}
/** kg to cook per menu item. `wide` > 1 widens buffers (cold start); the parity test uses 1. */
export const cookKg = (s: AgentState, mu: number, items: Item[], wide = 1) => items.map(it => mu * s.take[it.d] * it.g / 1000 * (1 + bufferFor(s, it, wide)));
export const likelyRange = (s: AgentState, mu: number) => { const e = s.dinerErr * widen(s); return [mu * (1 - 1.64 * e), mu * (1 + 1.64 * e)] as const; };

export interface DishObs { dishId: string; grams: number; cookedKg: number; consumedKg: number; ranOut: boolean }
export interface MealObs { date: string; meal: Meal; flag: string | null; sig: Sig; served: number; muUsed: number; dishes: DishObs[] }

/** Learn from one finished service. consumedKg = cooked - leftover; ranOut = the dish ran out (demand was censored). */
export function learn(s: AgentState, o: MealObs) {
  const S = o.served, sig = o.sig;
  const base = sig.yes * YES_SHOW + sig.no * NO_LEAK + sig.rep * AWAY_LEAK;
  const obs = Math.min(.99, Math.max(.05, (S - base) / Math.max(1, sig.silent)));
  const k = key(o.flag, o.date, o.meal), n = s.srN[k] ?? 0, a = Math.max(1 / (n + 2), .2);
  s.sr[k] = (1 - a) * (s.sr[k] ?? silentRate(s, o.flag, o.date, o.meal)) + a * obs; s.srN[k] = n + 1;
  s.dinerErr = Math.max(.03, Math.sqrt(.85 * s.dinerErr ** 2 + .15 * ((o.muUsed - S) / Math.max(1, S)) ** 2));
  (s.hist[`${wdName(o.date)}|${o.meal}`] ??= []).push(S);
  for (const d of o.dishes) {
    const perHead = d.grams / 1000 * S; if (perHead <= 0) continue;
    let ob = d.consumedKg / perHead;
    if (d.ranOut) ob = Math.max(ob, s.take[d.dishId] * 1.15);
    const nn = s.takeN[d.dishId] ?? 0, aa = Math.max(1 / (nn + 3), .15);
    s.dishErr[d.dishId] = Math.min(.5, Math.max(.05, Math.sqrt(.8 * s.dishErr[d.dishId] ** 2 + .2 * ((ob - s.take[d.dishId]) / Math.max(s.take[d.dishId], 1e-6)) ** 2)));
    s.take[d.dishId] = (1 - aa) * s.take[d.dishId] + aa * ob; s.takeN[d.dishId] = nn + 1;
  }
  s.services += 1;
}

// ---------- buying ----------
export interface Ahead { dateOf(j: number): string; flagOf(j: number): string | null; sigAt(j: number, m: Meal): Sig | null }
export function muAhead(s: AgentState, c: Ahead, i: number, j: number, m: Meal) {
  const sig = j - i <= SIGNALS_KNOWN_AHEAD ? c.sigAt(j, m) : null;
  if (sig) return expectedDiners(s, sig, c.flagOf(j), c.dateOf(j), m);
  const h = s.hist[`${wdName(c.dateOf(j))}|${m}`];
  return h && h.length ? h.slice(-4).reduce((a, b) => a + b, 0) / Math.min(4, h.length) : COLD_START_HEADCOUNT[m] * .9;
}
export function needAhead(s: AgentState, c: Ahead, i: number, j: number) {
  const o: Record<string, number> = {};
  for (const m of MEALS) for (const [ing, q] of Object.entries(rawNeed(cookKg(s, muAhead(s, c, i, j, m), menuFor(c.dateOf(j), m)), menuFor(c.dateOf(j), m)))) o[ing] = (o[ing] ?? 0) + q;
  return o;
}
/** Pick buying frequency per ingredient from the next 7 days of expected need. Mutates s.freq. */
export function chooseFreq(s: AgentState, c: Ahead, i: number) {
  const daily: Record<string, number> = {};
  for (let j = i; j < i + 7; j++) for (const [ing, q] of Object.entries(needAhead(s, c, i, j))) daily[ing] = (daily[ing] ?? 0) + q / 7;
  const out: Record<string, number> = {};
  for (const [ing, v] of Object.entries(INGR)) {
    const need = daily[ing] ?? 0; if (need <= 0) { out[ing] = 7; continue; }
    let best: [number, number] | null = null;
    for (const k of FREQ_OPTIONS) {
      const disc = Math.min(BULK_DISCOUNT_CAP, BULK_DISCOUNT_PER_DAY * (k - 1)), spoil = Math.max(0, (k - v.shelf) / k);
      const cst = v.price * (1 - disc) * (1 + spoil) + v.order / (k * need);
      if (!best || cst < best[0] - 1e-9) best = [cst, k];
    }
    out[ing] = best![1];
  }
  s.freq = out;
}
