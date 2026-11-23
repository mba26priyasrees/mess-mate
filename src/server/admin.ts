// Server-only Firebase Admin access. The service account lives in the FIREBASE_SERVICE_ACCOUNT env var (never in the repo).
import { App, cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

function app(): App {
  if (getApps().length) return getApps()[0];
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) throw new Error('FIREBASE_SERVICE_ACCOUNT is not set');
  const j = JSON.parse(raw);
  if (j.private_key) j.private_key = String(j.private_key).replace(/\\n/g, '\n');   // survives env-var pasting
  return initializeApp({ credential: cert(j) });
}
export const adminDb = () => getFirestore(app());
export const adminAuth = () => getAuth(app());

/** Who may call the agent routes: the cron job / a test call with CRON_SECRET, or a signed-in manager (Bearer ID token). */
export async function authorize(req: Request): Promise<{ ok: true; who: string } | { ok: false; status: number; error: string }> {
  const secret = (process.env.CRON_SECRET || '').trim(), h = (req.headers.get('authorization') || '').trim(), q = (new URL(req.url).searchParams.get('secret') || '').trim();
  if (secret && (h === `Bearer ${secret}` || q === secret)) return { ok: true, who: 'cron' };
  if (h.startsWith('Bearer ')) {
    try {
      const t = await adminAuth().verifyIdToken(h.slice(7)); const em = (t.email || '').toLowerCase();
      if (em && (await adminDb().doc(`managers/${em}`).get()).exists) return { ok: true, who: em };
      return { ok: false, status: 403, error: 'Not a manager' };
    } catch { return { ok: false, status: 401, error: 'Invalid sign-in' }; }
  }
  return { ok: false, status: 401, error: 'Not signed in' };
}
