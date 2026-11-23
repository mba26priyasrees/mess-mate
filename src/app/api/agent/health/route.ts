import { NextResponse } from 'next/server';
import { authorize, adminDb } from '@/server/admin';
export const dynamic = 'force-dynamic'; export const runtime = 'nodejs';
/** Test that the server key works. Open /api/agent/health?secret=YOUR_CRON_SECRET in a browser. Returns counts only. */
export async function GET(req: Request) {
  try {
    const a = await authorize(req); if (!a.ok) return NextResponse.json({ ok: false, error: a.error }, { status: a.status });
    const db = adminDb(); const [u, m] = await Promise.all([db.collection('users').count().get(), db.collection('managers').count().get()]);
    return NextResponse.json({ ok: true, students: u.data().count, managers: m.data().count });
  } catch (e) { return NextResponse.json({ ok: false, error: String((e as Error).message || e).slice(0, 200) }, { status: 500 }); }
}
