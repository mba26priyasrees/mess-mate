// All tunable assumptions. Mirrors mess-agent/config.py. Replace placeholders with real mess data as it arrives.
export const ENROLLED = 1000;
export const MEALS = ['breakfast', 'lunch', 'snacks', 'dinner'] as const;
export type Meal = (typeof MEALS)[number];
export const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

export interface Ingr { price: number; shelf: number; order: number }
// price Rs/kg (eggs: Rs/egg), shelf life in days, fixed cost per order Rs. PLACEHOLDERS: replace with the vendor's real prices.
export const INGR: Record<string, Ingr> = {
  rice: { price: 45, shelf: 365, order: 250 }, atta: { price: 38, shelf: 180, order: 250 },
  dal: { price: 115, shelf: 365, order: 250 }, pulses: { price: 105, shelf: 365, order: 250 },
  soya: { price: 140, shelf: 180, order: 250 }, oil: { price: 125, shelf: 365, order: 250 },
  sugar: { price: 45, shelf: 365, order: 200 }, spice: { price: 320, shelf: 180, order: 200 },
  veg: { price: 38, shelf: 3, order: 200 }, onion_tomato: { price: 32, shelf: 6, order: 200 },
  paneer: { price: 330, shelf: 4, order: 200 }, dairy: { price: 56, shelf: 2, order: 150 },
  eggs: { price: 7, shelf: 14, order: 200 }, chicken: { price: 230, shelf: 1, order: 300 },
  fruit: { price: 65, shelf: 3, order: 200 }, bread: { price: 42, shelf: 2, order: 150 },
  other: { price: 110, shelf: 30, order: 200 },
};
export const BASELINE_FREQ: Record<string, number> = Object.fromEntries(Object.keys(INGR).map(k => [k, 7]));
Object.assign(BASELINE_FREQ, { veg: 3, onion_tomato: 3, paneer: 3, fruit: 3, dairy: 1, bread: 1, chicken: 1 });
export const FREQ_OPTIONS = [1, 2, 3, 4, 7];
export const BULK_DISCOUNT_PER_DAY = 0.005, BULK_DISCOUNT_CAP = 0.04;

// Signal leak rates (how many who said In / Out / Away actually turn up). Learned values replace these over time.
export const YES_SHOW = 0.96, NO_LEAK = 0.04, AWAY_LEAK = 0.05;

// Cold-start priors
export const PRIOR_SILENT_RATE: Record<Meal, number> = { breakfast: .62, lunch: .80, snacks: .52, dinner: .82 };
export const COLD_START_HEADCOUNT: Record<Meal, number> = { breakfast: 780, lunch: 950, snacks: 700, dinner: 950 };
export const SHORTAGE_COST_MULT: Record<string, number> = { Rice: 5, Staple: 5, Dal: 5, 'Veg curry': 3, 'Non-veg': 1.5, Sweet: 1, 'Breakfast main': 2, Snack: 2 };
export const DEFAULT_SHORTAGE_MULT = 3;
export const SIGNALS_KNOWN_AHEAD = 3;     // days ahead for which away/RSVP signals are used
export const AGENT_SAFETY = 0.02;

// Cold-start mode: until this many services have been learned from, ranges are widened and plans are labelled "low data".
export const LOW_DATA_SERVICES = 56;      // 14 days x 4 meals
export const LOW_DATA_WIDEN = 1.5;
