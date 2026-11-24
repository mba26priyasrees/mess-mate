import { NextResponse } from 'next/server';
import { Meal, MEALS } from '@/agent/config';
import { learn } from '@/agent/engine';
import { menuFor } from '@/agent/menu';
import { validateActual } from '@/agent/validate';
import { authorize, adminDb } from '@/server/admin';
import { loadMenuCtx, loadAgent, saveAgent } from '@/server/agentStore';

export const dynamic = 'force-dynamic'; export const runtime = 'nodejs';
/** Manager's after-meal entry. Body: { date, meal, served, closed?, dishes?: [{dishId, cookedKg, leftoverKg, ranOut?}] }.
 *  Without dishes the agent still learns the diner count; with dishes it also learns dish take-rates. */
export async function POST(req: Request) {
  const a = await authorize(req); if (!a.ok) return NextResponse.json({ error: a.error }, { status: a.status });
  const b = await req.json().catch(() => null);
  if (!b || !/^\d{4}-\d{2}-\d{2}$/.test(b.date) || !MEALS.includes(b.meal)) return NextResponse.json({ error: 'date and meal required' }, { status: 400 });
  const meal = b.meal as Meal, dishes = Array.isArray(b.dishes) ? b.dishes : [];
  const check = validateActual({ served: Number(b.served), closed: !!b.closed, dishes });
  const db = adminDb(); const id = `${b.date}_${meal}`;
  await db.doc(`actuals/${id}`).set({ served: Number(b.served) || 0, leftoverKg: Number(b.leftoverKg) || 0, dishes, closed: !!b.closed, checked: check, by: a.who, at: Date.now() });
  if (!check.ok) return NextResponse.json({ learned: false, ...check });
  const plan = (await db.doc(`plans/${b.date}`).get()).data(); const mp = plan?.meals?.[meal];
  if (!mp?.sig) return NextResponse.json({ learned: false, errors: [], warnings: ['No plan was generated for this meal, so there is nothing to compare with. Saved the actuals only.'] });
  await loadMenuCtx(); const items = menuFor(b.date, meal), agent = await loadAgent();
  learn(agent, {
    date: b.date, meal, flag: null, sig: mp.sig, served: Number(b.served), muUsed: mp.muUsed,
    dishes: dishes.flatMap((d: { dishId: string; cookedKg: number; leftoverKg: number; ranOut?: boolean }) => {
      const it = items.find(x => x.d === d.dishId); if (!it) return [];
      return [{ dishId: d.dishId, grams: it.g, cookedKg: d.cookedKg, consumedKg: Math.max(0, d.cookedKg - d.leftoverKg), ranOut: !!d.ranOut }];
    }),
  });
  await saveAgent(agent);
  return NextResponse.json({ learned: true, services: agent.services, warnings: check.warnings });
}
