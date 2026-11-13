'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Header, Page, useToast } from '@/components/Shell';
import { useApp } from '@/lib/store';
import { MEALS, MealCfg } from '@/lib/config';
import { addDays, cutoffAt, fmtTime, mealStart, parseKey, prettyDate, untilText, weekdayShort } from '@/lib/time';
import { DISHES, headline, kcalOf, menuFor } from '@/lib/menu';
import { MealId } from '@/lib/types';

export default function Home() {
  const app = useApp(); const { state, now, today } = app;
  const [date, setDate] = useState(today);
  const toast = useToast();
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  const awayToday = MEALS.filter(m => app.statusFor(date, m.id).kind === 'away');
  const awayDates = (d: string) => MEALS.every(m => app.statusFor(d, m.id).kind === 'away');
  const nextAway = state.away.filter(a => a.to >= today).sort((a, b) => a.from.localeCompare(b.from))[0];
  const hr = now.getHours();
  const hi = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';

  function mealState(m: MealCfg) {
    const cut = cutoffAt(date, m), start = mealStart(date, m), s = app.statusFor(date, m.id);
    const closed = now >= cut, over = now.getTime() > start.getTime() + 90 * 60000;
    return { s, closed, over, cut };
  }
  return (
    <Page>
      <Header title={`${hi}, ${state.profile.name} 👋`} sub={prettyDate(today)} />
      <div className="days">
        {days.map(d => <button key={d} className={`day ${d === date ? 'on' : ''}`} onClick={() => setDate(d)}>
          <span>{d === today ? 'Today' : weekdayShort(d)}</span><b>{parseKey(d).getDate()}</b>{awayDates(d) && <i className="dot" />}</button>)}
      </div>

      <div className={`away-hero ${awayToday.length ? 'on' : ''}`}>
        <div className="big">{awayToday.length ? '🧳' : '🏫'}</div>
        <div style={{ flex: 1 }}>
          {awayToday.length ? (<>
            <h2>You&apos;re away {awayToday.length === 4 ? 'all day' : `for ${awayToday.map(m => m.label.toLowerCase()).join(', ')}`}</h2>
            <p>{nextAway ? `Until ${prettyDate(nextAway.to)}. ` : ''}Tap In on a meal anytime if you&apos;re back early.</p>
            <Link href="/away" className="btn light">Change</Link></>) : (<>
            <h2>Heading out of campus?</h2>
            <p>One tap helps the kitchen cook less waste.</p>
            <Link href="/away" className="btn light">🧳 Mark me away</Link></>)}
        </div>
      </div>

      <div className="sec"><h3>{date === today ? "Today's meals" : prettyDate(date)}</h3><span>Tap a card for the menu</span></div>
      {MEALS.map(m => {
        const { s, closed, over, cut } = mealState(m);
        const items = menuFor(date, m.id, state.overrides);
        const usual = items.reduce((t, i) => { const d = DISHES[i.d]; return d && (state.profile.diet === 'nonveg' || (state.profile.diet === 'egg' ? d.diet !== 'nonveg' : d.diet === 'veg')) ? t + kcalOf(d, i.g * d.take) : t; }, 0);
        const pill = s.kind === 'in' ? <span className="pill in">✓ You&apos;re in</span>
          : s.kind === 'out' ? <span className="pill out">Skipping</span>
          : s.kind === 'away' ? <span className="pill away">🧳 Away</span>
          : over ? <span className="pill">Done</span>
          : closed ? <span className="pill">RSVP closed</span>
          : <span className="pill warn">Closes in {untilText(cut.getTime() - now.getTime())}</span>;
        const set = (v: 'in' | 'out') => { app.setRsvp(date, m.id as MealId, s.via === 'rsvp' && s.kind === v ? null : v); toast.show(v === 'in' ? `Counted in for ${m.label} 🙌` : `Noted, skipping ${m.label}`); };
        return (
          <div key={m.id} className={`meal ${m.tone}`}>
            <Link href={`/meal/${m.id}?d=${date}`} className="meal-h">
              <div className="blob">{m.emoji}</div>
              <div className="t"><b>{m.label}</b> <small style={{ display: 'inline' }}>· {fmtTime(mealStart(date, m))}</small><small>{headline(items) || 'Menu to be published'}</small></div>
              {pill}
            </Link>
            {!over && <div className="meal-a seg">
              <button className={`in ${s.kind === 'in' ? 'on' : ''}`} disabled={closed && s.via !== 'rsvp'} onClick={() => set('in')}>👍 I&apos;m in</button>
              <button className={`out ${s.kind === 'out' ? 'on' : ''}`} disabled={closed && s.via !== 'rsvp'} onClick={() => set('out')}>🙅 Skip</button>
            </div>}
            {state.profile.tracking && <div className="kc">≈ {Math.round(usual)} kcal avg per person</div>}
          </div>
        );
      })}
      {toast.node}
    </Page>
  );
}
