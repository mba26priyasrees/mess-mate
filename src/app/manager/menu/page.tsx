'use client';
import Link from 'next/link';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Header, useToast } from '@/components/Shell';
import { useApp } from '@/lib/store';
import { MEALS } from '@/lib/config';
import { addDays, parseKey, prettyDate, weekdayShort } from '@/lib/time';
import { ALL_DISHES, DISHES, isPublished, menuFor } from '@/lib/menu';
import { MealId, MenuItem } from '@/lib/types';

function Inner() {
  const app = useApp(); const { state, today } = app; const sp = useSearchParams(); const toast = useToast();
  const [date, setDate] = useState(sp.get('d') || addDays(today, 1));
  const [reason, setReason] = useState('');
  const [edit, setEdit] = useState<Partial<Record<MealId, MenuItem[]>>>({});
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  const cur = (m: MealId) => edit[m] ?? menuFor(date, m, state.overrides);
  const change = (m: MealId, items: MenuItem[]) => setEdit(e => ({ ...e, [m]: items }));
  const add = (m: MealId, id: string) => { const d = DISHES[id]; if (d) change(m, [...cur(m), { d: id, slot: 'Extra', g: d.usualG }]); };
  const pick = (d: string) => { setDate(d); setEdit({}); };
  return (
    <div className="mgr"><main className="app" style={{ paddingBottom: 40 }}>
      <Link href="/manager" className="back">← Dashboard</Link>
      <Header title="Publish menu ✏️" sub="Students see changes immediately. After editing, press Refresh plan on the dashboard." />
      <div className="days">{days.map(d => <button key={d} className={`day ${d === date ? 'on' : ''}`} onClick={() => pick(d)}><span>{d === today ? 'Today' : weekdayShort(d)}</span><b>{parseKey(d).getDate()}</b></button>)}</div>
      <div className="sec"><h3>{prettyDate(date)}</h3></div>
      {MEALS.map(m => (
        <div className="card" key={m.id}>
          <div className="meal-h"><div className="blob" style={{ background: `var(--tint-${m.tone})` }}>{m.emoji}</div><div className="t"><b>{m.label}</b><small>{isPublished(date, m.id, state.overrides) ? 'Published ✓' : 'Using default menu'}</small></div></div>
          <div className="sp" />
          {cur(m.id).map((it, idx) => { const d = DISHES[it.d]; return d ? (
            <div className="list-item" key={idx}><span style={{ fontSize: 22 }}>{d.emoji}</span><div style={{ flex: 1, fontSize: 13 }}><b>{d.name}</b><div className="kc" style={{ margin: 0 }}>{it.slot} · {it.g} g per person</div></div>
              <button className="chip" onClick={() => change(m.id, cur(m.id).filter((_, i) => i !== idx))}>✕</button></div>) : null; })}
          <div className="sp" />
          <select className="field" value="" onChange={e => e.target.value && add(m.id, e.target.value)}><option value="">+ Add a dish…</option>{ALL_DISHES.map(d => <option key={d.id} value={d.id}>{d.emoji} {d.name}</option>)}</select>
          <div className="sp" />
          <input className="field" placeholder="Why? e.g. paneer not delivered" value={reason} onChange={e => setReason(e.target.value)} />
          <div className="sp" />
          <div className="row">
            <button className="btn" onClick={() => { app.publishMenu(date, m.id, cur(m.id), reason); setReason(''); setEdit(e => { const n = { ...e }; delete n[m.id]; return n; }); toast.show(`${m.label} published ✓`); }}>Publish {m.label}</button>
            <button className="btn ghost" onClick={() => { app.publishMenu(date, m.id, null, reason); setReason(''); setEdit(e => { const n = { ...e }; delete n[m.id]; return n; }); toast.show('Back to default'); }}>Reset</button>
          </div>
        </div>))}
      {toast.node}
    </main></div>
  );
}
export default function MenuEditor() { return <Suspense><Inner /></Suspense>; }
