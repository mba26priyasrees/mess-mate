'use client';
import { useState } from 'react';
import { Header, Page, useToast } from '@/components/Shell';
import { useApp } from '@/lib/store';
import { MEALS } from '@/lib/config';
import { addDays, parseKey, prettyDate, weekdayIdx } from '@/lib/time';
import { MealId } from '@/lib/types';

const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export default function AwayPage() {
  const app = useApp(); const { state, today } = app; const toast = useToast();
  const [mode, setMode] = useState<'today' | 'dates' | 'weekly'>('today');
  const [from, setFrom] = useState(today); const [to, setTo] = useState(addDays(today, 2));
  const [meals, setMeals] = useState<MealId[]>(['breakfast', 'lunch', 'snacks', 'dinner']);
  const [days, setDays] = useState<number[]>([6, 0]);
  const toggle = (m: MealId) => setMeals(x => x.includes(m) ? x.filter(i => i !== m) : [...x, m]);
  const fri = (() => { let d = today; while (weekdayIdx(d) !== 5) d = addDays(d, 1); return d; })();
  const save = () => {
    if (!meals.length) return toast.show('Pick at least one meal');
    if (mode === 'today') app.addAway({ from: today, to: today, meals });
    else if (mode === 'dates') { if (to < from) return toast.show('End date is before start'); app.addAway({ from, to, meals }); }
    else { if (!days.length) return toast.show('Pick at least one day'); app.addWeekly({ days, meals }); }
    toast.show('Saved. Thanks, the kitchen will know 🙏');
  };
  const live = state.away.filter(a => a.to >= today);
  return (
    <Page>
      <Header title="Going away? 🧳" sub="Takes 5 seconds. Away is the biggest help to the kitchen." />
      <div className="card">
        <div className="chips">
          {([['today', 'Today'], ['dates', 'Pick dates'], ['weekly', 'Every week']] as const).map(([k, l]) => <button key={k} className={`chip ${mode === k ? 'on' : ''}`} onClick={() => setMode(k)}>{l}</button>)}
        </div>
        <div className="sp" />
        {mode === 'dates' && <>
          <div className="chips" style={{ marginBottom: 10 }}>
            <button className="chip" onClick={() => { setFrom(fri); setTo(addDays(fri, 2)); }}>🏡 This weekend</button>
            <button className="chip" onClick={() => { setFrom(today); setTo(addDays(today, 6)); }}>This week</button>
          </div>
          <div className="row"><label>From<input className="field" type="date" min={today} value={from} onChange={e => setFrom(e.target.value)} /></label>
            <label>Until<input className="field" type="date" min={from} value={to} onChange={e => setTo(e.target.value)} /></label></div><div className="sp" /></>}
        {mode === 'weekly' && <><p className="sub" style={{ margin: '0 0 8px' }}>Which days are you usually away?</p>
          <div className="chips" style={{ marginBottom: 10 }}>{WD.map((w, i) => <button key={w} className={`chip ${days.includes(i) ? 'on' : ''}`} onClick={() => setDays(x => x.includes(i) ? x.filter(v => v !== i) : [...x, i])}>{w}</button>)}</div></>}
        <p className="sub" style={{ margin: '0 0 8px' }}>Which meals?</p>
        <div className="chips">{MEALS.map(m => <button key={m.id} className={`chip ${meals.includes(m.id) ? 'on' : ''}`} onClick={() => toggle(m.id)}>{m.emoji} {m.label}</button>)}
          <button className="chip" onClick={() => setMeals(MEALS.map(m => m.id))}>All day</button></div>
        <div className="sp" /><button className="btn block" onClick={save}>Save away</button>
        <div className="note">Back early or a visitor in town? Tap “I&apos;m in” on any meal and it overrides away. Nobody is ever refused food.</div>
      </div>

      {(live.length > 0 || state.weekly.length > 0) && <div className="card">
        <div className="sec" style={{ margin: '0 0 6px' }}><h3>Your away plans</h3></div>
        {live.map(a => <div className="list-item" key={a.id}><span style={{ fontSize: 22 }}>🧳</span><div style={{ flex: 1 }}><b>{a.from === a.to ? prettyDate(a.from) : `${prettyDate(a.from)} → ${prettyDate(a.to)}`}</b><div className="kc" style={{ margin: 0 }}>{a.meals.length === 4 ? 'All meals' : a.meals.join(', ')}</div></div><button className="chip" onClick={() => app.removeAway(a.id)}>Remove</button></div>)}
        {state.weekly.map(w => <div className="list-item" key={w.id}><span style={{ fontSize: 22 }}>🔁</span><div style={{ flex: 1 }}><b>Every {w.days.map(d => WD[d]).join(', ')}</b><div className="kc" style={{ margin: 0 }}>{w.meals.length === 4 ? 'All meals' : w.meals.join(', ')}</div></div><button className="chip" onClick={() => app.removeWeekly(w.id)}>Remove</button></div>)}
      </div>}
      {toast.node}
    </Page>
  );
}
