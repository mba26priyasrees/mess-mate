'use client';
import Link from 'next/link';
import { Header, Page } from '@/components/Shell';
import { useApp } from '@/lib/store';
import { Diet } from '@/lib/types';
import { fmtTime } from '@/lib/time';

export default function Me() {
  const app = useApp(); const { state, now } = app; const p = state.profile;
  const DIETS: [Diet, string][] = [['veg', '🟢 Veg'], ['egg', '🟡 Veg + egg'], ['nonveg', '🔴 Non-veg']];
  return (
    <Page>
      <Header title="Me 🙂" sub="Your settings" />
      <div className="card">
        <label className="sub">Name<input className="field" value={p.name} onChange={e => app.setProfile({ name: e.target.value })} /></label>
        <div className="sp" /><div className="sub" style={{ margin: '0 0 6px' }}>I eat</div>
        <div className="chips">{DIETS.map(([k, l]) => <button key={k} className={`chip ${p.diet === k ? 'on' : ''}`} onClick={() => app.setProfile({ diet: k })}>{l}</button>)}</div>
      </div>
      <div className="card">
        <div className="list-item" style={{ border: 0 }}>
          <div style={{ flex: 1 }}><b>Calorie view</b><div className="kc" style={{ margin: 0 }}>Optional. Log portions and see a gentle daily range.</div></div>
          <button className={`switch ${p.tracking ? 'on' : ''}`} onClick={() => app.setProfile({ tracking: !p.tracking })} aria-label="toggle calorie view" />
        </div>
        {p.tracking && <><div className="sp" /><div className="row"><label className="sub">Comfort low (kcal)<input className="field" type="number" value={p.kcalLow} onChange={e => app.setProfile({ kcalLow: +e.target.value })} /></label>
          <label className="sub">Comfort high<input className="field" type="number" value={p.kcalHigh} onChange={e => app.setProfile({ kcalHigh: +e.target.value })} /></label></div></>}
      </div>
      {!app.cloud && <div className="card">
        <b>Demo clock</b><div className="kc" style={{ margin: '2px 0 8px' }}>For testing RSVP cutoffs. Now: {fmtTime(now)}</div>
        <div className="chips">{[['Live', null], ['6:00 am', 6], ['10:00 am', 10], ['2:30 pm', 14.5], ['6:00 pm', 18]].map(([l, h]) => {
          const off = h === null ? null : Math.round((h as number) * 60 - (new Date().getHours() * 60 + new Date().getMinutes()));
          const on = (h === null && state.clockOffsetMin === null) || (h !== null && state.clockOffsetMin !== null && Math.abs(state.clockOffsetMin - (off as number)) < 2);
          return <button key={String(l)} className={`chip ${on ? 'on' : ''}`} onClick={() => app.setClockOffset(off)}>{l}</button>; })}</div>
      </div>}
      {(!app.cloud || app.isManager) && <div className="card">
        <b>Mess team</b><div className="kc" style={{ margin: '2px 0 10px' }}>Manager view: menu publishing, live counts and forecast.</div>
        <Link href="/manager" className="btn ghost block">Open manager view →</Link>
      </div>}
      {app.cloud ? <button className="btn ghost block" onClick={() => app.signOut()}>Sign out{app.user?.email ? ` (${app.user.email})` : ''}</button>
        : <button className="btn ghost block" onClick={() => { if (confirm('Reset all demo data on this device?')) app.reset(); }}>Reset demo data</button>}
      <p className="kc" style={{ textAlign: 'center' }}>Nobody is refused food for not confirming. Staff only see counts.</p>
    </Page>
  );
}
