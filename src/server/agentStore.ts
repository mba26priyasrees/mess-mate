import { adminDb } from './admin';
import { AgentState, newState } from '@/agent/engine';

export async function loadAgent(): Promise<AgentState> {
  const d = await adminDb().doc('agent/state').get();
  if (!d.exists) return newState();
  try {
    const base = newState(), got = JSON.parse(d.data()!.json);
    return { ...base, ...got, take: { ...base.take, ...got.take }, takeN: { ...base.takeN, ...got.takeN }, dishErr: { ...base.dishErr, ...got.dishErr } };
  } catch { return newState(); }
}
export const saveAgent = (s: AgentState) => adminDb().doc('agent/state').set({ json: JSON.stringify(s), services: s.services, updatedAt: Date.now() });

/** Reads the active menu version (settings/menu) and manager menu edits (menus/{date}) into the agent's menu module. */
export async function loadMenuCtx() {
  const { setMenuVersion, setAgentOverrides } = await import('@/agent/menu');
  const db = adminDb();
  const [cfg, snap] = await Promise.all([db.doc('settings/menu').get(), db.collection('menus').get()]);
  setMenuVersion(cfg.exists ? cfg.data()?.version : 'original');
  const o: Record<string, never> = {}; snap.forEach(d => { (o as Record<string, unknown>)[d.id] = d.data(); });
  setAgentOverrides(o as never);
}
