import { adminDb } from './admin';
import { AgentState, newState } from '@/agent/engine';

export async function loadAgent(): Promise<AgentState> {
  const d = await adminDb().doc('agent/state').get();
  if (!d.exists) return newState();
  try { return { ...newState(), ...JSON.parse(d.data()!.json) }; } catch { return newState(); }
}
export const saveAgent = (s: AgentState) => adminDb().doc('agent/state').set({ json: JSON.stringify(s), services: s.services, updatedAt: Date.now() });
