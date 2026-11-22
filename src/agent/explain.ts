// Template explanations. An LLM can later reword these from the same inputs; it never changes a quantity.
import { ENROLLED, INGR, Meal } from './config';
import { DISHES, Item, wdName } from './menu';
import { AgentState, Sig, bufferFor, silentRate } from './engine';

export function explainMeal(s: AgentState, date: string, m: Meal, sig: Sig, mu: number, flag: string | null) {
  const n = s.srN[`${flag ?? wdName(date)}|${m}`] ?? 0;
  const src = n ? `learned from ${n} past ${flag ?? wdName(date)} ${m} services` : 'prior estimate (no history yet)';
  return `${ENROLLED} enrolled; ${sig.rep} reported away, ${sig.yes} said In, ${sig.no} said Out, ${sig.silent} silent. Silent show-up ${Math.round(silentRate(s, flag, date, m) * 100)}% (${src}). Expect about ${Math.round(mu)} diners.${flag ? ` Calendar: ${flag}.` : ''}`;
}
const WHY: Record<string, string> = {
  Rice: 'running short on a staple costs far more than a little surplus', Staple: 'running short on a staple costs far more than a little surplus',
  Dal: 'running short on dal costs far more than a little surplus', 'Non-veg': 'chicken is costly, so the buffer is kept small', Sweet: 'sweets are one piece each, so no buffer',
};
export function explainDish(s: AgentState, it: Item, mu: number, wide = 1) {
  const d = DISHES[it.d], n = s.takeN[it.d], take = s.take[it.d];
  const learned = n ? `take-rate ${take.toFixed(2)} (learned from ${n} servings, library prior ${d.take.toFixed(2)})` : `take-rate ${take.toFixed(2)} (library prior, not yet learned)`;
  return `${learned} x ${it.g} g x ${Math.round(mu)} diners; +${Math.round(bufferFor(s, it, wide) * 100)}% buffer because ${WHY[d.cat] ?? 'moderate cost of running short'}.`;
}
export function explainPurchase(ing: string, k: number, needKg: number) {
  const v = INGR[ing], unit = ing === 'eggs' ? 'eggs' : 'kg';
  const why = v.shelf <= 2 ? `shelf life only ${v.shelf} day(s), so buy every ${k} day(s) to avoid spoilage`
    : k >= 7 ? `keeps ${v.shelf} days; weekly buying saves order costs (Rs ${v.order} per order)` : `shelf life ${v.shelf} days balances spoilage against Rs ${v.order} per order`;
  return `every ${k} day(s): ${Math.round(needKg).toLocaleString('en-IN')} ${unit}; ${why}.`;
}
const COUNT_UNITS: Record<string, string> = { roti: 'rotis', egg: 'eggs', omelette: 'omelettes', idli: 'idlis', vada: 'vadas' };
export function qtyText(dishId: string, kg: number) {
  const u = DISHES[dishId].unit;
  return u.kind === 'piece' && COUNT_UNITS[u.label] ? `${Math.round(kg * 1000 / u.g).toLocaleString('en-IN')} ${COUNT_UNITS[u.label]} (~${Math.round(kg)} kg)` : `${Math.round(kg).toLocaleString('en-IN')} kg`;
}
