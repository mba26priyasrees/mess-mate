'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { doc, onSnapshot, setDoc, addDoc, collection } from 'firebase/firestore';
import { useApp } from '@/lib/store';
import { fb } from '@/lib/firebase';
import { MEALS } from '@/lib/config';
import { addDays, prettyDate } from '@/lib/time';

interface Line { dishId: string; dish: string; kg: number; qty: string; reason: string; edited?: boolean; editReason?: string; was?: number }
interface MealPlan { expectedDiners: number; likelyLow: number; likelyHigh: number; explanation: string; lines: Line[] }
interface Plan { date: string; status: string; lowData: boolean; note?: string; meals: Record<string, MealPlan>; purchases: Record<string, { everyDays: number; qty: number; reason: string }>; registered?: number; generatedAt?: number; by?: string }
const istToday = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);

export default function Dashboard() {
  const app = useApp(); const { state } = app;
  const [date, setDate] = useState(addDays(istToday(), 1));
  const [plan, setPlan] = useState<Plan | null | undefined>(undefined);
  const [busy, setBusy] = useState(''); const [msg, setMsg] = useState('');
  const [edit, setEdit] = useState<{ meal: string; i: number; kg: string; why: string } | null>(null);

  useEffect(() => {
    if (!app.cloud || !app.isManager) return;
    return onSnapshot(doc(fb().db, 'plans', date), d => setPlan(d.exists() ? (d.data() as Plan) : null), () => setPlan(null));
  }, [date, app.cloud, app.isManager]);

  if (!app.cloud) return <main className="app"><div className="card"><b>Dashboard needs the cloud setup</b></div></main>;
  if (!app.user) return <main className="app"><div className="card"><b>Mess manager dashboard</b><div className="kc">Sign in with your manager email.</div><button className="btn" onClick={() => app.signIn()}>Continue with Google</button></div></main>;
  if (!app.isManager) return <main className="app"><div className="card"><b>Manager access only</b><div className="kc">{app.user.email} is not on the manager list.</div><button className="btn ghost" onClick={() => app.signOut()}>Sign out</button></div></main>;

  const call = async (path: string, body?: object) => {
    const tok = await fb().auth.currentUser!.getIdToken();
    const r = await fetch(path, { method: 'POST', headers: { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || r.statusText); return j;
  };
  const refresh = async () => { setBusy('plan'); setMsg(''); try { const j = await call(`/api/agent/plan?date=${date}`); setMsg(j.kept || 'Plan refreshed'); } catch (e) { setMsg('Could not refresh: ' + (e as Error).message); } setBusy(''); };
  const setStatus = (status: string) => setDoc(doc(fb().db, 'plans', date), { ...plan!, status, statusBy: app.user!.email, statusAt: Date.now() });
  const saveEdit = async () => {
    if (!edit || !plan) return; const kg = parseFloat(edit.kg); if (!(kg >= 0)) return;
    const m = plan.meals[edit.meal]; const l = m.lines[edit.i]; const lines = m.lines.map((x, i) => i === edit.i ? { ...x, was: x.was ?? x.kg, kg, edited: true, editReason: edit.why } : x);
    await setDoc(doc(fb().db, 'plans', date), { ...plan, meals: { ...plan.meals, [edit.meal]: { ...m, lines } } });
    await addDoc(collection(fb().db, 'overrides'), { date, meal: edit.meal, dishId: l.dishId, from: l.kg, to: kg, reason: edit.why, by: app.user!.email, at: Date.now() }).catch(() => { /* ignore */ });
    setEdit(null);
  };
  const setVersion = (v: string) => setDoc(doc(fb().db, 'settings', 'menu'), { version: v, by: app.user!.email, at: Date.now() });
  const days = Array.from({ length: 5 }, (_, i) => addDays(istToday(), i));
  const approved = plan?.status === 'approved';

  return (
    <div className="mgr"><main className="app" style={{ maxWidth: 980, paddingBottom: 60 }}>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <div><h2 style={{ margin: 0 }}>Mess production plan</h2><div className="kc" style={{ margin: 0 }}>{app.user.email}</div></div>
        <button className="btn ghost" onClick={() => app.signOut()}>Sign out</button>
      </div>
      <div className="days" style={{ marginTop: 12 }}>{days.map(d => <button key={d} className={`day ${d === date ? 'on' : ''}`} onClick={() => setDate(d)}><span>{d === istToday() ? 'Today' : d.slice(5)}</span></button>)}</div>
      <div className="sec"><h3>{prettyDate(date)}</h3></div>
      <div className="card">
        <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <button className="btn" disabled={busy === 'plan' || approved} onClick={refresh}>{busy === 'plan' ? 'Working…' : plan ? 'Refresh plan' : 'Create plan'}</button>
          {plan && !approved && <button className="btn" onClick={() => setStatus('approved')}>Approve plan ✓</button>}
          {approved && <button className="btn ghost" onClick={() => setStatus('draft')}>Reopen</button>}
          <Link href={`/manager/menu?d=${date}`} className="btn ghost">Edit menu ✏️</Link>
          <span className="pill">{approved ? 'Approved' : plan ? 'Draft' : 'No plan yet'}</span>
        </div>
        {msg && <div className="kc">{msg}</div>}
        <div className="kc">Menu in use: <select value={state.menuVersion} onChange={e => setVersion(e.target.value)}><option value="original">Original October menu</option><option value="calorie">Calorie-based draft menu</option></select> · after changing menu or counts press Refresh plan.</div>
      </div>
      {plan === undefined && <div className="kc">Loading…</div>}
      {plan && <>
        {plan.lowData && <div className="card"><b>Early days</b><div className="kc">{plan.note || 'Few services learned so far: ranges are wider and quantities are cautious.'}</div></div>}
        {MEALS.map(m => { const mp = plan.meals?.[m.id]; if (!mp) return null; return (
          <div className="card" key={m.id}>
            <div className="meal-h"><div className="blob" style={{ background: `var(--tint-${m.tone})` }}>{m.emoji}</div><div className="t"><b>{m.label}</b><small>Expect {mp.expectedDiners} diners (likely {mp.likelyLow}–{mp.likelyHigh})</small></div></div>
            <div className="kc">{mp.explanation}</div>
            <table style={{ width: '100%', fontSize: 13, borderCollapse: 'collapse' }}><thead><tr style={{ textAlign: 'left' }}><th>Dish</th><th>Cook (kg)</th><th>≈ Portions</th><th></th></tr></thead><tbody>
              {mp.lines.map((l, i) => (<tr key={l.dishId + i} style={{ borderTop: '1px solid #0001' }}>
                <td style={{ padding: '6px 4px' }}><b>{l.dish}</b><div className="kc" style={{ margin: 0 }}>{l.edited ? `Edited from ${l.was} kg: ${l.editReason || 'no reason'}` : l.reason}</div></td>
                <td>{edit && edit.meal === m.id && edit.i === i
                  ? <span className="row" style={{ gap: 4 }}><input className="field" style={{ width: 70 }} value={edit.kg} onChange={e => setEdit({ ...edit, kg: e.target.value })} /><input className="field" placeholder="Reason" value={edit.why} onChange={e => setEdit({ ...edit, why: e.target.value })} /><button className="btn" onClick={saveEdit}>Save</button></span>
                  : <b>{l.kg}</b>}</td>
                <td>{l.qty}</td>
                <td>{!approved && !(edit && edit.meal === m.id && edit.i === i) && <button className="chip" onClick={() => setEdit({ meal: m.id, i, kg: String(l.kg), why: '' })}>Edit</button>}</td>
              </tr>))}
            </tbody></table>
          </div>); })}
        <div className="card"><b>Buying list</b>
          <table style={{ width: '100%', fontSize: 13, borderCollapse: 'collapse' }}><thead><tr style={{ textAlign: 'left' }}><th>Item</th><th>Buy (kg)</th><th>Covers</th><th>Why</th></tr></thead><tbody>
            {Object.entries(plan.purchases || {}).map(([k, v]) => <tr key={k} style={{ borderTop: '1px solid #0001' }}><td style={{ padding: '6px 4px' }}><b>{k.replace('_', ' ')}</b></td><td>{Math.round(v.qty * 10) / 10}</td><td>{v.everyDays} day{v.everyDays > 1 ? 's' : ''}</td><td className="kc" style={{ margin: 0 }}>{v.reason}</td></tr>)}
          </tbody></table>
        </div>
        <div className="kc">{plan.registered ?? 0} students registered; everyone else counted as an expected walk-in using the learned show-up rate. Generated {plan.generatedAt ? new Date(plan.generatedAt).toLocaleString() : ''}.</div>
      </>}
      {plan === null && <div className="card"><div className="kc">No plan for this day yet. Press Create plan.</div></div>}
    </main></div>
  );
}
