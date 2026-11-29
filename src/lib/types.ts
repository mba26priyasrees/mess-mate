export type MealId = 'breakfast' | 'lunch' | 'snacks' | 'dinner';
export type Diet = 'veg' | 'egg' | 'nonveg';
export interface Unit { kind: 'piece' | 'bowl' | 'serving'; label: string; g: number }
export interface Dish {
  id: string; name: string; emoji: string; cat: string; diet: Diet;
  kcal: number; protein: number; fibre: number; take: number;
  usualG: number; unit: Unit; usualQty: number;
}
export interface MenuItem { d: string; slot: string; g: number }
export type DayMenu = Record<MealId, MenuItem[]>;
export interface AwayEntry { id: string; from: string; to: string; meals: MealId[] }
export interface WeeklyAway { id: string; days: number[]; meals: MealId[] }
export type Rsvp = 'in' | 'out';
export interface Profile { name: string; diet: Diet; tracking: boolean; kcalLow: number; kcalHigh: number }
export interface Actual { served: number; leftoverKg: number }
export interface State {
  profile: Profile;
  away: AwayEntry[];
  weekly: WeeklyAway[];
  rsvp: Record<string, Rsvp>;                    // "date|meal"
  logs: Record<string, Record<string, number>>;  // "date|meal" -> dishId -> grams
  activity: string[];                            // dates with any action
  votes: Record<string, 1 | -1>;                 // "date|meal|dishId" -> up/down (each new vote costs 1 streak point)
  overrides: Record<string, Partial<Record<MealId, MenuItem[]>>>; // manager-published menus by date
  actuals: Record<string, Actual>;
  menuVersion: 'original' | 'calorie';
  clockOffsetMin: number | null;                 // demo clock: minutes from real now
}
