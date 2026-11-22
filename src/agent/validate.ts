// Input checks for the manager's after-meal entry. Bad rows are flagged and NOT learned from.
import { ENROLLED } from './config';
export interface RawActual { served: number; closed?: boolean; dishes: { dishId: string; cookedKg: number; leftoverKg: number; ranOut?: boolean }[] }
export interface Check { ok: boolean; errors: string[]; warnings: string[] }
export function validateActual(a: RawActual): Check {
  const errors: string[] = [], warnings: string[] = [];
  if (a.closed) return { ok: false, errors: [], warnings: ['Mess closed: nothing to learn from.'] };
  if (!Number.isFinite(a.served) || a.served < 0) errors.push('Plates served must be a number of 0 or more.');
  else if (a.served > ENROLLED) errors.push(`Plates served (${a.served}) is above enrolment (${ENROLLED}).`);
  else if (a.served === 0) warnings.push('Zero plates served: treated as closed.');
  for (const d of a.dishes) {
    if (!(d.cookedKg >= 0) || !(d.leftoverKg >= 0)) errors.push(`${d.dishId}: cooked and leftover must be 0 or more.`);
    else if (d.leftoverKg > d.cookedKg * 1.001) errors.push(`${d.dishId}: leftover (${d.leftoverKg} kg) is more than cooked (${d.cookedKg} kg).`);
    else if (d.ranOut && d.leftoverKg > 0.05 * d.cookedKg) warnings.push(`${d.dishId}: marked "ran out" but leftover is ${d.leftoverKg} kg.`);
  }
  return { ok: errors.length === 0 && a.served > 0, errors, warnings };
}
