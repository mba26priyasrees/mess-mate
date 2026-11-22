import raw from '@/data/menu.generated.json';
import { WD, Meal } from './config';

export interface Dish { id: string; name: string; cat: string; take: number; unit: { kind: string; label: string; g: number } }
export interface Item { d: string; slot: string; g: number }
export const DISHES = raw.dishes as unknown as Record<string, Dish>;
const WEEK = raw.week as unknown as Record<string, Record<string, Item[]>>;

const utc = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
export const weekdayIdx = (iso: string) => (utc(iso).getUTCDay() + 6) % 7;       // Mon = 0
export const addDays = (iso: string, n: number) => { const d = utc(iso); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const wdName = (iso: string) => WD[weekdayIdx(iso)];

export function menuFor(iso: string, meal: Meal): Item[] {
  const w = WEEK[wdName(iso)];
  if (meal === 'snacks') return w[Math.floor((utc(iso).getUTCDate() - 1) / 7) % 2 === 0 ? 'snacksA' : 'snacksB'];
  return w[meal];
}
