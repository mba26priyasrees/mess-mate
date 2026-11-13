import raw from '@/data/menu.generated.json';
import { Dish, DayMenu, MealId, MenuItem, State } from './types';
import { weekdayShort, weekOfMonthVariant } from './time';

export const DISHES = raw.dishes as unknown as Record<string, Dish>;
const WEEK = raw.week as unknown as Record<string, { breakfast: MenuItem[]; lunch: MenuItem[]; dinner: MenuItem[]; snacksA: MenuItem[]; snacksB: MenuItem[] }>;
export const ALL_DISHES = Object.values(DISHES).sort((a, b) => a.name.localeCompare(b.name));

export function defaultMenu(date: string): DayMenu {
  const w = WEEK[weekdayShort(date)];
  return { breakfast: w.breakfast, lunch: w.lunch, snacks: weekOfMonthVariant(date) === 'A' ? w.snacksA : w.snacksB, dinner: w.dinner };
}
export function menuFor(date: string, meal: MealId, overrides: State['overrides']): MenuItem[] {
  return overrides[date]?.[meal] ?? defaultMenu(date)[meal];
}
export const isPublished = (date: string, meal: MealId, o: State['overrides']) => !!o[date]?.[meal];

export const kcalOf = (d: Dish, grams: number) => (d.kcal * grams) / 100;
export const proteinOf = (d: Dish, grams: number) => (d.protein * grams) / 100;
export const fibreOf = (d: Dish, grams: number) => (d.fibre * grams) / 100;

export function dietAllowed(pref: 'veg' | 'egg' | 'nonveg', d: Dish) {
  if (pref === 'nonveg') return true;
  if (pref === 'egg') return d.diet !== 'nonveg';
  return d.diet === 'veg';
}
export function qtyLabel(d: Dish, grams: number) {
  const q = grams / d.unit.g;
  const n = Math.round(q * 2) / 2;
  const frac = n % 1 === 0.5 ? (Math.floor(n) ? `${Math.floor(n)}½` : '½') : String(n);
  const lab = d.unit.label;
  const plural = n > 1 && d.unit.kind === 'piece' ? (lab.endsWith('h') || lab.endsWith('ss') ? lab + 'es' : lab === 'piece' ? 'pieces' : lab + 's') : lab;
  return `${frac} ${plural}`;
}
// short list of headline dishes for a meal card
export function headline(items: MenuItem[]) {
  const skip = new Set(['Fixed', 'Salad', 'Extra', 'Roti', 'Rice', 'Curd', 'Beverage']);
  const names = items.filter(i => !skip.has(i.slot)).map(i => DISHES[i.d]?.name.replace(/ \(.*\)/, '')).filter(Boolean);
  return names.slice(0, 4).join(' · ');
}
