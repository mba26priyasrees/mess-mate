// Builds the manager-facing plan (draft) for a date, and the purchase list. Same shape as mess-agent/plan.py output.
import { MEALS, INGR, Meal } from './config';
import { AgentState, Ahead, Sig, cookKg, expectedDiners, isLowData, likelyRange, needAhead } from './engine';
import { DISHES, menuFor } from './menu';
import { LOW_DATA_WIDEN } from './config';
import { explainDish, explainMeal, explainPurchase, qtyText } from './explain';

export interface PlanLine { dishId: string; dish: string; kg: number; qty: string; reason: string }
export interface MealPlan { sig: Sig; expectedDiners: number; likelyLow: number; likelyHigh: number; explanation: string; muUsed: number; lines: PlanLine[] }
export interface DayPlan { date: string; status: 'draft'; lowData: boolean; note: string | null; meals: Partial<Record<Meal, MealPlan>>; purchases: Record<string, { everyDays: number; qty: number; reason: string }> }

export function planDay(s: AgentState, c: Ahead, i: number): DayPlan {
  const date = c.dateOf(i), flag = c.flagOf(i), low = isLowData(s), wide = low ? LOW_DATA_WIDEN : 1;
  const meals: DayPlan['meals'] = {};
  for (const m of MEALS) {
    const sig = c.sigAt(i, m); if (!sig) continue;
    const mu = expectedDiners(s, sig, flag, date, m), items = menuFor(date, m), kg = cookKg(s, mu, items, wide), [lo, hi] = likelyRange(s, mu);
    const lines: PlanLine[] = [];
    items.forEach((it, x) => { const d = DISHES[it.d]; if (d.cat === 'Fixed' || kg[x] < 1) return; lines.push({ dishId: it.d, dish: d.name, kg: Math.round(kg[x] * 10) / 10, qty: qtyText(it.d, kg[x]), reason: explainDish(s, it, mu, wide) }); });
    lines.sort((a, b) => b.kg - a.kg);
    meals[m] = { sig, expectedDiners: Math.round(mu), likelyLow: Math.round(lo), likelyHigh: Math.round(hi), muUsed: mu, explanation: explainMeal(s, date, m, sig, mu, flag), lines };
  }
  const purchases: DayPlan['purchases'] = {};
  for (const ing of Object.keys(INGR)) {
    const k = s.freq[ing]; let need = 0;
    for (let j = i; j < i + k; j++) need += needAhead(s, c, i, j)[ing] ?? 0;
    purchases[ing] = { everyDays: k, qty: Math.round(need * 10) / 10, reason: explainPurchase(ing, k, need) };
  }
  return { date, status: 'draft', lowData: low, note: low ? `Low data: learned from ${s.services} services so far. Ranges are widened by ${Math.round((LOW_DATA_WIDEN - 1) * 100)}%; treat quantities as a starting point.` : null, meals, purchases };
}
export type { Sig };
