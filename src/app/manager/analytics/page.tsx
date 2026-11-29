'use client';
import { useEffect, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { useApp } from '@/lib/store';
import { fb } from '@/lib/firebase';
import { DISHES } from '@/lib/menu';
import { Bars, Lines } from '@/components/Charts';
import sim from '@/data/sim.json';

const SIM = <span className="simtag">SIMULATED</span>;
export default function Analytics() {
  const app = useApp();
  const [votes, setVotes] = useState<{ id: string; up: number; down: number }[]>([]);
  useEffect(() => {
    if (!app.cloud || !app.isManager) return;
    return onSnapshot(collection(fb().db, 'dishVotes'), qs => { const a: { id: string; up: number; down: number }[] = []; qs.forEach(d => { const x = d.data(); a.push({ id: d.id, up: x.up || 0, down: x.down || 0 }); }); setVotes(a); }, () => { /* ignore */ });
  }, [app.cloud, app.isManager]);
  if (!app.cloud || !app.user || !app.isManager) return <div className="card"><b>Manager access only</b></div>;
  const net = votes.map(v => ({ ...v, net: v.up - v.down })).filter(v => DISHES[v.id]).sort((a, b) => b.net - a.net);
  const top = net.slice(0, 5), low = net.slice(-5).reverse().filter(v => !top.includes(v));
  const M = sim.mape;
  return (<>
    <div className="dh"><div><h1>Analytics</h1><p>How well the agent forecasts, what it saves, and what students want.</p></div></div>
    <div className="dkpis">
      <div className="dkpi"><div className="dic" style={{ background: 'var(--tint-coral)' }}>🗑️</div><div><b>20% → 8%</b><small>cooked food wasted {SIM}</small></div></div>
      <div className="dkpi"><div className="dic" style={{ background: 'var(--tint-green)' }}>💰</div><div><b>₹88 → ₹76</b><small>cost / student / day {SIM}</small></div></div>
      <div className="dkpi"><div className="dic" style={{ background: 'var(--tint-saffron)' }}>🚨</div><div><b>−41.7%</b><small>emergency purchases {SIM}</small></div></div>
      <div className="dkpi"><div className="dic" style={{ background: 'var(--tint-teal)' }}>🎯</div><div><b>{M.agent}%</b><small>forecast error (MAPE) {SIM}</small></div></div>
    </div>
    <div className="grid2">
      <div className="panel"><h3>Forecast vs actual diners {SIM}</h3><div className="sub2">Dinner, last 28 days</div>
        <Lines labels={sim.dates} series={[{ name: 'Actual', v: sim.actual, c: 'var(--ink)' }, { name: 'Agent', v: sim.agent, c: 'var(--green)' }, { name: 'Naive', v: sim.naive, c: 'var(--coral)', dash: true }]} />
        <div className="kc"><b style={{ color: 'var(--ink)' }}>━</b> actual &nbsp; <b style={{ color: 'var(--green)' }}>━</b> agent &nbsp; <b style={{ color: 'var(--coral)' }}>╍</b> same-as-last-week</div></div>
      <div className="panel"><h3>Forecast error by method {SIM}</h3><div className="sub2">MAPE %, lower is better</div>
        <Bars unit="%" data={[{ l: 'Naive', v: M.naive, c: 'var(--chip)' }, { l: 'SMA', v: M.sma, c: 'var(--chip)' }, { l: 'WMA', v: M.wma, c: 'var(--chip)' }, { l: 'ExpSm', v: M.es, c: 'var(--chip)' }, { l: 'Agent', v: M.agent, c: 'var(--green)' }]} /></div>
    </div>
    <div className="grid2">
      <div className="panel"><h3>More students responding, better forecast {SIM}</h3><div className="sub2">Forecast error (%) vs share of students who log</div>
        <Bars unit="%" h={150} color="var(--teal)" data={sim.response.x.map((x, i) => ({ l: `${x}%`, v: sim.response.err[i] }))} /></div>
      <div className="panel"><h3>What students vote for</h3><div className="sub2">Live dish votes from the student app</div>
        {net.length === 0 ? <div style={{ textAlign: 'center', padding: '30px 0', color: 'var(--ink2)' }}><div style={{ fontSize: 44 }}>🗳️</div>No votes yet. Students vote on dishes in the meal page.</div> : <>
          {top.map(v => <div className="vrow" key={v.id}><span>{DISHES[v.id].emoji}</span>{DISHES[v.id].name}<b style={{ color: 'var(--green)' }}>👍 {v.up}</b><b style={{ marginLeft: 8, color: 'var(--coral)' }}>👎 {v.down}</b></div>)}
          {low.length > 0 && <div className="sub2" style={{ marginTop: 12 }}>Least liked</div>}
          {low.map(v => <div className="vrow" key={v.id}><span>{DISHES[v.id].emoji}</span>{DISHES[v.id].name}<b style={{ color: 'var(--green)' }}>👍 {v.up}</b><b style={{ marginLeft: 8, color: 'var(--coral)' }}>👎 {v.down}</b></div>)}</>}</div>
    </div>
    <div className="kc">Simulated figures come from a 90-day model of a 1,000-student mess with stated assumptions. They are replaced by real numbers as meals are recorded.</div>
  </>);
}
