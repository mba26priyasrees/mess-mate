'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useApp } from '@/lib/store';
import { ENROLLED, MEALS } from '@/lib/config';
import { addDays, parseKey, prettyDate, weekdayShort } from '@/lib/time';
import { cookPlan, forecast, groupsFor } from '@/lib/forecast';
import { isPublished, menuFor } from '@/lib/menu';
import { MealId } from '@/lib/types';
import { Header } from '@/components/Shell';

const COL = { yes: '#1F6F54', no: '#E8725A', away: '#2A8C9A', silent: '#c9bfa6' };
export default function Manager() {
  const app = useApp(); const { state, today } = app;
  const [date, setDate] = useState(addDays(today, 1));
  if (app.cloud && !app.isManager) return <main className="app"><Link href="/me" className="back">← Back</Link><div className="card"><b>Manager access only</b><div className="kc">Ask the mess committee to add your email.</div></div></main>;
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  const outlook = days.map(d => ({ d, away: Math.round(MEALS.reduce((s, m) => s + groupsFor(d, m.id, state).away, 0) / 4) }));
  const maxAway = Math.max(...outlook.map(o => o.away));
  return (
    <div className="mgr">
      <main className="app" style={{ paddingBottom: 40 }}>
        <Link href="/me" className="back">← Student app</Link>
        <Header title="Mess manager 👩‍🍳" sub="Counts only. No names." />
        <div className="card">
          <b>Away outlook, next 7 days</b>
          <div className="kc" style={{ margin: '2px 0 0' }}>Students away on average across meals. This drives day-ahead buying.</div>
          <div className="outlook">{outlook.map(o => <div key={o.d}><i style={{ height: `${(o.away / maxAway) * 80 + 8}px` }} />{o.away}<br /><span style={{ color: 'var(--ink2)' }}>{weekdayShort(o.d)}</span></div>)}</div>
        </div>
        <div className="days">{days.map(d => <button key={d} className={`day ${d === date ? 'on' : ''}`} onClick={() => setDate(d)}><span>{d === today ? 'Today' : weekdayShort(d)}</span><b>{parseKey(d).getDate()}</b></button>)}</div>
        <div className="sec"><h3>{prettyDate(date)}</h3><Link href={`/manager/menu?d=${date}`} className="chip">✏️ Edit menu</Link></div>
        {MEALS.map(m => {
          const g = groupsFor(date, m.id, state); const f = forecast(g, m.id, date);
          const plan = cookPlan(date, m.id, f.plan, state).filter(l => /roti|egg|omelette|rice|dal|chicken|paneer|biryani|curd|chaach|raita|sambhar|chole|rajma|soya|sprouts/i.test(l.name)).slice(0, 7);
          const act = state.actuals[`${date}|${m.id}`];
          return (
            <div key={m.id} className="card">
              <div className="meal-h"><div className={`blob`} style={{ background: `var(--tint-${m.tone})` }}>{m.emoji}</div><div className="t"><b>{m.label}</b><small>{isPublished(date, m.id as MealId, state.overrides) ? 'Menu published ✓' : 'Default weekly menu'}</small></div>
                <div style={{ textAlign: 'right' }}><b style={{ fontSize: 22 }}>{f.plan}</b><small style={{ display: 'block', color: 'var(--ink2)', fontSize: 11 }}>cook for</small></div></div>
              <div className="stack">{(['yes', 'no', 'away', 'silent'] as const).map(k => <i key={k} style={{ width: `${(g[k] / ENROLLED) * 100}%`, background: COL[k] }} />)}</div>
              <div className="legend">{(['yes', 'no', 'away', 'silent'] as const).map(k => <span key={k}><em style={{ background: COL[k] }} /><b>{g[k]}</b> {k === 'silent' ? 'silent (estimated)' : k}</span>)}</div>
              <div className="kpi" style={{ marginTop: 10 }}><div><b>{f.diners}</b><small>expected diners</small></div><div><b>{f.low}–{f.high}</b><small>likely range</small></div><div><b>{Math.round(f.silentRate * 100)}%</b><small>silent show-up</small></div></div>
              <table className="t" style={{ marginTop: 10 }}><tbody>{plan.map(l => <tr key={l.dishId}><td>{l.emoji} {l.name}</td><td>{l.qty}</td></tr>)}</tbody></table>
              <div className="sp" />
              <div className="row"><label className="kc">Plates served<input className="field" type="number" defaultValue={act?.served ?? ''} id={`s-${m.id}`} /></label>
                <label className="kc">Leftover kg<input className="field" type="number" defaultValue={act?.leftoverKg ?? ''} id={`l-${m.id}`} /></label>
                <button className="btn ghost" onClick={() => app.setActual(date, m.id, { served: +(document.getElementById(`s-${m.id}`) as HTMLInputElement).value, leftoverKg: +(document.getElementById(`l-${m.id}`) as HTMLInputElement).value })} style={{ flex: '0 0 auto', alignSelf: 'flex-end' }}>Save</button></div>
            </div>
          );
        })}
        <div className="note">Demo cohort: away, yes and no counts are simulated around your own taps. Forecast = yes×0.95 + no×0.04 + away×0.05 + silent×adjusted baseline. All rates are assumptions to calibrate from plate counts. Quantities are cooked weight at average take-rate plus a 4–5% buffer.</div>
      </main>
    </div>
  );
}
