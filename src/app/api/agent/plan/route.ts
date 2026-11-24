import { NextResponse } from 'next/server';
import { MEALS } from '@/agent/config';
import { Ahead } from '@/agent/engine';
import { addDays } from '@/agent/menu';
import { planDay } from '@/agent/plan';
import { authorize, adminDb } from '@/server/admin';
import { countFor } from '@/server/aggregate';
import { loadAgent, loadMenuCtx } from '@/server/agentStore';
import { State } from '@/lib/types';

export const dynamic = 'force-dynamic'; export const runtime = 'nodejs';
const istToday = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);

/** Builds (or refreshes) the DRAFT plan for ?date=YYYY-MM-DD (default: tomorrow, IST). An approved plan is never overwritten. */
async function run(req: Request) {
  const a = await authorize(req); if (!a.ok) return NextResponse.json({ error: a.error }, { status: a.status });
  const url = new URL(req.url); const date = url.searchParams.get('date') || addDays(istToday(), 1);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return NextResponse.json({ error: 'date must be YYYY-MM-DD' }, { status: 400 });
  const db = adminDb(), ref = db.doc(`plans/${date}`), cur = await ref.get();
  if (cur.exists && cur.data()?.status === 'approved') return NextResponse.json({ plan: cur.data(), kept: 'approved plan not overwritten' });

  const snap = await db.collection('users').get();
  const states = snap.docs.map(d => d.data() as Pick<State, 'rsvp' | 'away' | 'weekly'>).map(s => ({ rsvp: s.rsvp || {}, away: s.away || [], weekly: s.weekly || [] }));
  const counts: Record<string, ReturnType<typeof countFor>> = {};
  for (let j = 0; j <= 3; j++) for (const m of MEALS) counts[`${j}|${m}`] = countFor(states, addDays(date, j), m);
  const ctx: Ahead = { dateOf: j => addDays(date, j), flagOf: () => null, sigAt: (j, m) => counts[`${j}|${m}`] ?? null };
  await loadMenuCtx(); const agent = await loadAgent(); const plan = planDay(agent, ctx, 0);
  const out = { ...plan, registered: states.length, generatedAt: Date.now(), by: a.who };
  await ref.set(JSON.parse(JSON.stringify(out)));
  const batch = db.batch(); for (const m of MEALS) batch.set(db.doc(`counts/${date}_${m}`), { ...counts[`0|${m}`], date, meal: m, at: Date.now() }); await batch.commit();
  return NextResponse.json({ plan: out });
}
export const GET = run, POST = run;
