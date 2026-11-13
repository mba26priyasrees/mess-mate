'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Header, Page } from '@/components/Shell';
import Ring from '@/components/Ring';
import { useApp } from '@/lib/store';
import { MEALS } from '@/lib/config';
import { addDays, prettyDate } from '@/lib/time';
import { DISHES, fibreOf, kcalOf, proteinOf } from '@/lib/menu';

export default function DayPage() {
  const app = useApp(); const { state, today } = app;
  const [date, setDate] = useState(today);
  const per = MEALS.map(m => {
    const log = state.logs[`${date}|${m.id}`];
    const t = { k: 0, p: 0, f: 0 };
    if (log) for (const [id, g] of Object.entries(log)) { const d = DISHES[id]; if (!d) continue; t.k += kcalOf(d, g); t.p += proteinOf(d, g); t.f += fibreOf(d, g); }
    return { m, logged: !!log, ...t };
  });
  const tot = per.reduce((a, x) => ({ k: a.k + x.k, p: a.p + x.p, f: a.f + x.f }), { k: 0, p: 0, f: 0 });
  const { kcalLow, kcalHigh } = state.profile;
  const n = per.filter(x => x.logged).length;
  const msg = n === 0 ? 'Nothing logged yet. Log a meal to see your day.'
    : tot.k < kcalLow * (n / 4) * 0.8 ? 'A lighter day so far. Plenty of room for dinner 🌙'
    : tot.k > kcalHigh * (n / 4) * 1.15 ? 'A hearty one. Totally fine, balance it across the week.'
    : 'Right in your comfort range. Nicely done ✨';
  const Bar = ({ label, v, lo, hi, unit }: { label: string; v: number; lo: number; hi: number; unit: string }) => {
    const max = hi * 1.4;
    return <div className="bar"><div className="l"><span>{label}</span><b>{Math.round(v)} {unit} <span style={{ fontWeight: 400, color: 'var(--ink2)' }}>· range {lo}{hi < 9999 ? `–${hi}` : '+'}</span></b></div>
      <div className="track"><div className="band" style={{ left: `${(lo / max) * 100}%`, width: `${((hi - lo) / max) * 100}%` }} /><div className="fill" style={{ width: `${Math.min(100, (v / max) * 100)}%` }} /></div></div>;
  };
  return (
    <Page>
      <Header title="My day 📊" sub={prettyDate(date)} />
      <div className="chips" style={{ marginBottom: 12 }}>{[0, -1, -2].map(o => { const d = addDays(today, o); return <button key={d} className={`chip ${d === date ? 'on' : ''}`} onClick={() => setDate(d)}>{o === 0 ? 'Today' : o === -1 ? 'Yesterday' : prettyDate(d)}</button>; })}</div>
      {!state.profile.tracking ? <div className="card"><b>Calorie view is off</b><p className="sub">Turn it on in Me to see your daily summary.</p><Link href="/me" className="btn">Go to Me</Link></div> : <>
        <div className="card" style={{ textAlign: 'center' }}>
          <Ring value={tot.k} low={kcalLow} high={kcalHigh} label={`${Math.round(tot.k)}`} sub="kcal so far" />
          <p style={{ margin: '12px 0 0', fontWeight: 600 }}>{msg}</p>
          <div className="kc">Comfort range {kcalLow}–{kcalHigh} kcal. Estimates from average mess portions, not exact measurements.</div>
        </div>
        <div className="card">
          <Bar label="🥚 Protein" v={tot.p} lo={60} hi={80} unit="g" />
          <Bar label="🌾 Fibre" v={tot.f} lo={25} hi={45} unit="g" />
        </div>
        <div className="sec"><h3>By meal</h3></div>
        {per.map(x => <Link key={x.m.id} href={`/meal/${x.m.id}?d=${date}`} className={`meal ${x.m.tone}`}>
          <div className="meal-h"><div className="blob">{x.m.emoji}</div><div className="t"><b>{x.m.label}</b><small>{x.logged ? `${Math.round(x.p)} g protein · ${Math.round(x.f)} g fibre` : 'Not logged'}</small></div>
            <b>{x.logged ? `${Math.round(x.k)} kcal` : '+ Log'}</b></div></Link>)}
      </>}
    </Page>
  );
}
