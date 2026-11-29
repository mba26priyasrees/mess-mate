'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { doc, onSnapshot, setDoc, addDoc, collection, query, where, documentId } from 'firebase/firestore';
import { useApp } from '@/lib/store';
import { fb } from '@/lib/firebase';
import { MEALS } from '@/lib/config';
import { addDays, parseKey } from '@/lib/time';
import { Bars, Donut, RangeBar } from '@/components/Charts';

interface Line { dishId: string; dish: string; kg: number; qty: string; reason: string; edited?: boolean; editReason?: string; was?: number }
interface MealPlan { expectedDiners: number; likelyLow: number; likelyHigh: number; explanation: string; lines: Line[] }
interface Plan { date: string; status: string; lowData: boolean; note?: string; meals: Record<string, MealPlan>; purchases: Record<string, { everyDays: number; qty: number; reason: string }>; registered?: number; generatedAt?: number }
const istToday = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const TONE: Record<string, string> = { saffron: 'var(--saffron)', green: 'var(--green)', coral: 'var(--coral)', teal: 'var(--teal)' };
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FULLWD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const sum = (a: number[]) => a.reduce((t, x) => t + x, 0);
const totalDiners = (p?: Plan | null) => p ? sum(Object.values(p.meals || {}).map(m => m.expectedDiners)) : 0;
const totalKg = (p?: Plan | null) => p ? sum(Object.values(p.meals || {}).flatMap(m => m.lines.map(l => l.kg))) : 0;

export default function Dashboard() {
  const app = useApp(); const { state } = app; const today = istToday();
  const [date, setDate] = useState(today);
  const [plans, setPlans] = useState<Record<string, Plan> | undefined>(undefined);
  const [busy, setBusy] = useState(''); const [msg, setMsg] = useState('');
  const [edit, setEdit] = useState<{ meal: string; i: number; kg: string; why: string } | null>(null);
  const plan = plans ? plans[date] ?? null : undefined;

  useEffect(() => {
    if (!app.cloud || !app.isManager) return;
    return onSnapshot(query(collection(fb().db, 'plans'), where(documentId(), '>=', today)), qs => {
      const o: Record<string, Plan> = {}; qs.forEach(d => { o[d.id] = d.data() as Plan; }); setPlans(o);
    }, () => setPlans({}));
  }, [app.cloud, app.isManager, today]);

  const weekPlans = useMemo(() => Array.from({ length: 7 }, (_, i) => { const d = addDays(today, i); return { d, p: plans?.[d] }; }), [plans, today]);

  if (!app.cloud) return <main className="app"><div className="card"><b>Dashboard needs the cloud setup</b></div></main>;
  if (!app.user) return <main className="app"><div className="card"><b>Mess manager dashboard</b><div className="kc">Sign in with your manager email.</div><button className="btn" onClick={() => app.signIn()}>Continue with Google</button></div></main>;
  if (!app.isManager) return <main className="app"><div className="card"><b>Manager access only</b><div className="kc">{app.user.email} is not on the manager list.</div><button className="btn ghost" onClick={() => app.signOut()}>Sign out</button></div></main>;

  const call = async (path: string) => {
    const tok = await fb().auth.currentUser!.getIdToken();
    const r = await fetch(path, { method: 'POST', headers: { Authorization: `Bearer ${tok}` } });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || r.statusText); return j;
  };
  const refresh = async () => { setBusy('plan'); setMsg(''); try { const j = await call(`/api/agent/plan?date=${date}`); setMsg(j.kept || 'Plan updated'); } catch (e) { setMsg('Could not update: ' + (e as Error).message); } setBusy(''); };
  const setStatus = (status: string) => setDoc(doc(fb().db, 'plans', date), { ...plan!, status, statusBy: app.user!.email, statusAt: Date.now() });
  const saveEdit = async () => {
    if (!edit || !plan) return; const kg = parseFloat(edit.kg); if (!(kg >= 0)) return;
    const m = plan.meals[edit.meal]; const l = m.lines[edit.i]; const lines = m.lines.map((x, i) => i === edit.i ? { ...x, was: x.was ?? x.kg, kg, edited: true, editReason: edit.why } : x);
    await setDoc(doc(fb().db, 'plans', date), { ...plan, meals: { ...plan.meals, [edit.meal]: { ...m, lines } } });
    await addDoc(collection(fb().db, 'overrides'), { date, meal: edit.meal, dishId: l.dishId, from: l.kg, to: kg, reason: edit.why, by: app.user!.email, at: Date.now() }).catch(() => { /* ignore */ });
    setEdit(null);
  };
  const setVersion = async (v: string) => {
    if (v === state.menuVersion) return;
    await setDoc(doc(fb().db, 'settings', 'menu'), { version: v, by: app.user!.email, at: Date.now() });
    if (plan && plan.status !== 'approved') { setMsg('Menu changed, recalculating plan…'); await refresh(); } else if (plan) setMsg('Menu changed. Reopen the plan to recalculate it.');
  };
  const approved = plan?.status === 'approved';
  const dd = parseKey(date);
  const st = approved ? 'approved' : plan ? 'draft' : 'none';
  const meals = plan ? MEALS.filter(m => plan.meals?.[m.id]) : [];
  const edits = plan ? sum(meals.flatMap(m => plan.meals[m.id].lines.map(l => (l.edited ? 1 : 0)))) : 0;
  const buyCount = plan ? Object.keys(plan.purchases || {}).length : 0;

  return (<>
    <div className="dh">
      <div>
        <h1>{FULLWD[dd.getDay()]}, {dd.getDate()} {MO[dd.getMonth()]}</h1>
        <p><span className={`sbadge ${st}`}>{approved ? '✓ Approved' : plan ? '● Draft' : '○ No plan yet'}</span>{date === today ? '  Today' : ''}</p>
      </div>
      <div className="acts">
        <div className="seg2" title="Which menu the plan is built on">
          <button className={state.menuVersion === 'original' ? 'on' : ''} onClick={() => setVersion('original')}>Original menu</button>
          <button className={state.menuVersion === 'calorie' ? 'on' : ''} onClick={() => setVersion('calorie')}>Calorie menu</button>
        </div>
        <Link href={`/manager/menu?d=${date}`} className="btn ghost">Edit menu ✏️</Link>
        <button className="btn" disabled={busy === 'plan' || approved} onClick={refresh}>{busy === 'plan' ? 'Working…' : plan ? 'Recalculate' : 'Create plan'}</button>
        {plan && !approved && <button className="btn" style={{ background: 'var(--saffron)', color: '#16513e' }} onClick={() => setStatus('approved')}>Approve ✓</button>}
        {approved && <button className="btn ghost" onClick={() => setStatus('draft')}>Reopen</button>}
      </div>
    </div>
    {msg && <div className="warn2">{msg}</div>}

    <div className="week">{weekPlans.map(({ d, p }) => { const x = parseKey(d); const s = p ? (p.status === 'approved' ? 'approved' : 'draft') : 'none';
      return <button key={d} className={`wd ${s} ${d === date ? 'on' : ''} ${d === today ? 'today' : ''}`} onClick={() => { setDate(d); setEdit(null); setMsg(''); }}>
        <small>{d === today ? 'Today' : WD[x.getDay()]}</small><b>{x.getDate()}</b><em><i />{s === 'approved' ? 'Approved' : s === 'draft' ? 'Draft' : 'No plan'}</em></button>; })}</div>

    {plans === undefined && <div className="panel">Loading…</div>}
    {plan === null && <div className="panel" style={{ textAlign: 'center', padding: 50 }}><div style={{ fontSize: 56 }}>🍽️</div><h3>No plan for this day yet</h3><div className="sub2">The agent builds expected diners, cook quantities and a buying list from the menu.</div><button className="btn" onClick={refresh} disabled={busy === 'plan'}>{busy === 'plan' ? 'Working…' : 'Create plan'}</button></div>}

    {plan && <>
      {plan.lowData && <div className="warn2">🌱 <b>Early days.</b> {plan.note || 'Few services learned so far: ranges are wide and quantities cautious. They tighten as more meals are recorded.'}</div>}
      <div className="dkpis">
        <div className="dkpi"><div className="dic" style={{ background: 'var(--tint-green)' }}>👥</div><div><b>{totalDiners(plan).toLocaleString()}</b><small>diners expected (all meals)</small></div></div>
        <div className="dkpi"><div className="dic" style={{ background: 'var(--tint-saffron)' }}>🍲</div><div><b>{Math.round(totalKg(plan)).toLocaleString()} kg</b><small>to cook today</small></div></div>
        <div className="dkpi"><div className="dic" style={{ background: 'var(--tint-teal)' }}>🛒</div><div><b>{buyCount}</b><small>items on the buying list</small></div></div>
        <div className="dkpi"><div className="dic" style={{ background: 'var(--tint-coral)' }}>✏️</div><div><b>{edits}</b><small>manager edits (logged)</small></div></div>
      </div>

      <div className="grid3">
        <div className="panel"><h3>Diners by meal</h3><div className="sub2">Expected plates, this day</div>
          <Bars data={meals.map(m => ({ l: m.label, v: plan.meals[m.id].expectedDiners, c: TONE[m.tone] }))} /></div>
        <div className="panel"><h3>Where the food goes</h3><div className="sub2">Cook quantity by meal (kg)</div>
          <Donut center={`${Math.round(totalKg(plan))}`} parts={meals.map(m => ({ l: m.label, v: sum(plan.meals[m.id].lines.map(l => l.kg)), c: TONE[m.tone] }))} /></div>
        <div className="panel"><h3>Week ahead</h3><div className="sub2">Expected diners per day (planned days)</div>
          <Bars h={150} color="var(--teal)" data={weekPlans.filter(w => w.p).map(w => ({ l: WD[parseKey(w.d).getDay()], v: totalDiners(w.p) }))} /></div>
      </div>

      <div className="meals">{meals.map(m => { const mp = plan.meals[m.id]; const max = Math.max(1, ...mp.lines.map(l => l.kg));
        return (<div className="mc" key={m.id}>
          <div className="mc-h"><div className="blob" style={{ background: `var(--tint-${m.tone})` }}>{m.emoji}</div><div><h3>{m.label}</h3><small style={{ color: 'var(--ink2)' }}>{mp.lines.length} dishes · {Math.round(sum(mp.lines.map(l => l.kg)))} kg</small></div>
            <div className="big"><b>{mp.expectedDiners}</b><small>likely {mp.likelyLow}–{mp.likelyHigh}</small></div></div>
          <RangeBar low={mp.likelyLow} high={mp.likelyHigh} mid={mp.expectedDiners} color={TONE[m.tone]} />
          {mp.lines.slice().sort((a, b) => b.kg - a.kg).map(l => { const i = mp.lines.indexOf(l); const editing = edit && edit.meal === m.id && edit.i === i;
            return (<div className="dr" key={l.dishId + i}>
              <div className="nm">{l.dish}{l.edited && <span className="ed"> · edited from {l.was} kg</span>}
                <div className="tr"><div style={{ width: `${(l.kg / max) * 100}%`, background: TONE[m.tone] }} /></div>
                <details><summary>Why this much? ▾</summary><p>{l.edited ? `${l.editReason || 'No reason given'}. ` : ''}{l.reason}</p></details>
                {editing && <div className="editrow"><input style={{ width: 80 }} value={edit!.kg} onChange={e => setEdit({ ...edit!, kg: e.target.value })} /><input placeholder="Reason (required)" value={edit!.why} onChange={e => setEdit({ ...edit!, why: e.target.value })} /><button className="btn" onClick={saveEdit}>Save</button><button className="btn ghost" onClick={() => setEdit(null)}>Cancel</button></div>}
              </div>
              <div className="kg">{l.kg}<small> kg</small><div className="kc" style={{ margin: 0 }}>{l.qty}</div></div>
              <div>{!approved && !editing && <button className="chip" onClick={() => setEdit({ meal: m.id, i, kg: String(l.kg), why: '' })}>Edit</button>}</div>
            </div>); })}
        </div>); })}</div>

      <div className="panel"><h3>🛒 Buying list</h3><div className="sub2">What to order, and for how many days it covers</div>
        <div className="buy">{Object.entries(plan.purchases || {}).map(([k, v]) => <div className="bi" key={k}><b>{k.replace(/_/g, ' ')}</b><div className="q">{Math.round(v.qty * 10) / 10} kg</div><small>covers {v.everyDays} day{v.everyDays > 1 ? 's' : ''}</small></div>)}</div></div>
      <div className="kc" style={{ marginTop: 12 }}>{plan.registered ?? 0} students registered; everyone else is counted as an expected walk-in using the learned show-up rate. {plan.generatedAt ? `Updated ${new Date(plan.generatedAt).toLocaleString()}.` : ''}</div>
    </>}
  </>);
}
