// Raw ingredient (kg, eggs: count) per kg of cooked dish. ASSUMPTION: refine with the kitchen.
import { INGR } from './config';
import { DISHES, Dish, Item } from './menu';

export function recipe(dish: Dish): Record<string, number> {
  const n = dish.name.toLowerCase(), c = dish.cat; const r: Record<string, number> = {};
  const add = (k: string, v: number) => { r[k] = (r[k] ?? 0) + v; };
  if (n.includes('roti')) { add('atta', .65); add('oil', .01); }
  else if (c === 'Rice') {
    if (n.includes('chicken')) { add('rice', .25); add('chicken', .30); add('oil', .03); add('spice', .01); }
    else if (n.includes('biryani')) { add('rice', .27); add('veg', .20); add('oil', .03); add('spice', .01); }
    else { add('rice', .37); add('oil', .02); }
  } else if (c === 'Dal') { add('dal', .30); add('oil', .02); add('onion_tomato', .08); add('spice', .005); }
  else if (c === 'Non-veg') { add('chicken', .65); add('onion_tomato', .15); add('oil', .05); add('spice', .01); }
  else if (c === 'Veg curry') {
    if (n.includes('paneer')) { add('paneer', .25); add('veg', .30); }
    else if (['chole', 'rajma', 'chana', 'lobiya'].some(w => n.includes(w))) { add('pulses', .30); add('onion_tomato', .12); add('oil', .03); }
    else if (n.includes('soya')) { add('soya', .12); add('onion_tomato', .15); }
    else if (n.includes('kadi')) { add('dairy', .30); add('pulses', .05); }
    else add('veg', .60);
    add('onion_tomato', .08); add('oil', .04); add('spice', .01);
  } else if (c === 'Salad') add('veg', .95);
  else if (c === 'Dairy') add('dairy', ({ chaach: .3, lassi: .6, raita: .6 } as Record<string, number>)[n.split(' ')[0]] ?? 1.0);
  else if (c === 'Beverage') { add('dairy', .5); add('sugar', .05); }
  else if (c === 'Egg') add('eggs', 1000 / (n.includes('omelette') ? 60 : 50));
  else if (c === 'Fruit') add('fruit', 1.0);
  else if (c === 'Bread') add('bread', 1.0);
  else if (c === 'Breakfast main') { add('rice', .20); add('atta', .15); add('dal', .08); add('veg', .15); add('oil', .03); }
  else if (c === 'Snack') { add('atta', .25); add('veg', .30); add('oil', .05); }
  else if (c === 'Sweet') { add('sugar', .25); add('dairy', .25); add('other', .10); }
  else if (c === 'Legume') add('pulses', .20);
  else if (n.includes('sambhar')) { add('dal', .10); add('veg', .30); }
  else add('other', .30);
  return r;
}
export const RECIPES: Record<string, Record<string, number>> = Object.fromEntries(Object.entries(DISHES).map(([i, d]) => [i, recipe(d)]));
export const costPerKg = (id: string) => Object.entries(RECIPES[id]).reduce((s, [k, q]) => s + q * INGR[k].price, 0);
export function rawNeed(planKg: number[], items: Item[]) {
  const out: Record<string, number> = {};
  planKg.forEach((kg, i) => { for (const [ing, q] of Object.entries(RECIPES[items[i].d])) out[ing] = (out[ing] ?? 0) + kg * q; });
  return out;
}
