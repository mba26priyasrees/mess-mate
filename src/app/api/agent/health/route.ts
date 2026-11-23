import { NextResponse } from 'next/server';
export const dynamic = 'force-dynamic'; export const runtime = 'nodejs';
/** Test that the server key works. Open /api/agent/health?secret=YOUR_CRON_SECRET in a browser. Returns counts only. */
export async function GET(req: Request) {
  const step: string[] = [];
  try {
    step.push('env'); const env = { key: !!process.env.FIREBASE_SERVICE_ACCOUNT, cron: !!process.env.CRON_SECRET };
    if (!env.key || !env.cron) return NextResponse.json({ ok: false, error: 'Missing environment variable', env });
    step.push('import'); const { authorize, adminDb } = await import('@/server/admin');
    step.push('auth'); const a = await authorize(req); if (!a.ok) return NextResponse.json({ ok: false, error: a.error, hint: 'Check ?secret= matches CRON_SECRET', lengths: { stored: (process.env.CRON_SECRET || '').trim().length, typed: (new URL(req.url).searchParams.get('secret') || '').trim().length } }, { status: a.status });
    step.push('firestore'); const db = adminDb(); const [u, m] = await Promise.all([db.collection('users').count().get(), db.collection('managers').count().get()]);
    return NextResponse.json({ ok: true, students: u.data().count, managers: m.data().count });
  } catch (e) { return NextResponse.json({ ok: false, failedAt: step[step.length - 1], error: String((e as Error).message || e).replace(/-----BEGIN[\s\S]*/g, '[key hidden]').slice(0, 300) }, { status: 500 }); }
}
