import raw from '@/data/menu.generated.json';
import orig from '@/data/menu.original.json';
import { WD, Meal } from './config';

export interface Dish { id: string; name: string; cat: string; take: number; unit: { kind: string; label: string; g: number } }
export interface Item { d: string; slot: string; g: number }
export type MenuVersion = 'original' | 'calorie';
export const DISHES = { ...(raw.dishes as unknown as Record<string, Dish>), ...(orig.dishes as unknown as Record<string, Dish>) };
const WEEKS: Record<MenuVersion, Record<string, Record<string, Item[]>>> = { original: orig.week as never, calorie: raw.week as never };
let version: MenuVersion = 'original';
export const setMenuVersion = (v: string | undefined) => { version = v === 'calorie' ? 'calorie' : 'original'; };
export const getMenuVersion = () => version;
/** Manager edits for a date (published overrides): meal -> items. Set by the server routes before planning. */
let overrides: Record<string, Partial<Record<Meal, Item[]>>> = {};
export const setAgentOverrides = (o: typeof overrides) => { overrides = o || {}; };

const utc = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
export const weekdayIdx = (iso: string) => (utc(iso).getUTCDay() + 6) % 7;       // Mon = 0
export const addDays = (iso: string, n: number) => { const d = utc(iso); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const wdName = (iso: string) => WD[weekdayIdx(iso)];

export function menuFor(iso: string, meal: Meal): Item[] {
  const ov = overrides[iso]?.[meal]; if (ov) return ov;
  const w = WEEKS[version][wdName(iso)];
  if (meal === 'snacks') return w[Math.floor((utc(iso).getUTCDate() - 1) / 7) % 2 === 0 ? 'snacksA' : 'snacksB'];
  return w[meal];
}
