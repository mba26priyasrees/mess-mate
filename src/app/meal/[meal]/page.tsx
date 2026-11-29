'use client';
import Link from 'next/link';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { Header, Page, useToast } from '@/components/Shell';
import { useApp } from '@/lib/store';
import { MEAL_BY_ID } from '@/lib/config';
import { cutoffAt, fmtTime, mealStart, prettyDate, untilText } from '@/lib/time';
import { DISHES, dietAllowed, fibreOf, kcalOf, menuFor, proteinOf, qtyLabel } from '@/lib/menu';
import { Dish, MealId } from '@/lib/types';

function Inner() {
  const { meal } = useParams<{ meal: string }>();
  const sp = useSearchParams(); const app = useApp(); const { state, now, today } = app;
  const date = sp.get('d') || today; const m = MEAL_BY_ID[meal as MealId];
  const toast = useToast();
  const items = useMemo(() => (m ? menuFor(date, m.id, state.overrides) : []), [m, date, state.overrides]);
  const key = `${date}|${meal}`;
  const defaults = useMemo(() => Object.fromEntries(items.map(i => { const d = DISHES[i.d]; return [i.d, d && dietAllowed(state.profile.diet, d) ? i.g : 0]; })), [items, state.profile.diet]);
  const [draft, setDraft] = useState<Record<string, number>>(state.logs[key] ?? defaults);
  const [gmode, setGmode] = useState<Record<string, boolean>>({});
  useEffect(() => { setDraft(state.logs[key] ?? defaults); }, [key]); // eslint-disable-line
  if (!m) return <Page><p>Meal not found</p></Page>;

  const s = app.statusFor(date, m.id); const cut = cutoffAt(date, m); const closed = now >= cut;
  const saved = !!state.logs[key];
  const rsvp = (v: 'in' | 'out') => { app.setRsvp(date, m.id, s.via === 'rsvp' && s.kind === v ? null : v); toast.show(v === 'in' ? 'Counted in 🙌' : 'Noted'); };
  const vote = (id: string, v: 1 | -1) => { const r = app.setVote(date, m.id, id, v); toast.show(r === 'nopoints' ? 'Out of streak points. Log meals to earn more 🔥' : 'Vote counted 🔥 −1 point'); };
  const step = (d: Dish, dir: 1 | -1) => setDraft(x => {
    const inc = gmode[d.id] ? 10 : d.unit.g * (d.unit.kind === 'piece' ? 1 : 0.5);
    return { ...x, [d.id]: Math.max(0, Math.round(((x[d.id] ?? 0) + dir * inc) * 10) / 10) };
  });
  const tot = items.reduce((t, i) => { const d = DISHES[i.d]; const g = draft[i.d] ?? 0; return { k: t.k + kcalOf(d, g), p: t.p + proteinOf(d, g), f: t.f + fibreOf(d, g) }; }, { k: 0, p: 0, f: 0 });

  const groups: Record<string, typeof items> = {};
  items.forEach(i => { (groups[i.slot] ||= []).push(i); });
  const order = ['Main', 'Roti', 'Rice', 'Veg 1', 'Veg 2', 'Dal', 'Curd', 'Non-veg', 'Snack', 'Beverage', 'Salad', 'Fruit', 'Fixed', 'Extra', 'Sweet'];
  const slots = Object.keys(groups).sort((a, b) => order.indexOf(a) - order.indexOf(b));

  return (
    <Page>
      <Link href="/" className="back">← Back</Link>
      <Header title={`${m.emoji} ${m.label}`} sub={`${prettyDate(date)} · ${fmtTime(mealStart(date, m))}`} />

      <div className="card">
        {s.kind === 'away' && <div className="note" style={{ marginTop: 0 }}>🧳 You&apos;re marked away. Tap “I&apos;m in” if you&apos;re eating after all.</div>}
        <div className="seg">
          <button className={`in ${s.kind === 'in' ? 'on' : ''}`} disabled={closed && s.via !== 'rsvp'} onClick={() => rsvp('in')}>👍 I&apos;m in</button>
          <button className={`out ${s.kind === 'out' ? 'on' : ''}`} disabled={closed && s.via !== 'rsvp'} onClick={() => rsvp('out')}>🙅 Skip</button>
        </div>
        <div className="kc">{closed ? 'RSVP window closed. You can still eat at the counter, nobody is turned away.' : `RSVP closes at ${fmtTime(cut)} (in ${untilText(cut.getTime() - now.getTime())})`}</div>
      </div>

      {items.length > 0 && <div className="pts"><span className="f">🔥</span><b>{app.points}</b> streak points<small>Each new vote costs 1. Log meals to earn more.</small></div>}
      {items.length === 0 && <div className="card">Menu not published yet.</div>}
      {state.profile.tracking && items.length > 0 && <>
        <div className="sec"><h3>What did you eat?</h3><button className="chip" onClick={() => { setDraft(defaults); toast.show('Back to usual plate'); }}>↺ Same as usual</button></div>
        <p className="sub" style={{ margin: '0 4px 8px' }}>Use + and −. Tap “switch to grams” on any dish if you weigh it.</p>
      </>}
      {slots.map(sl => <div key={sl}>
        <div className="slot">{sl}</div>
        {groups[sl].map(i => {
          const d = DISHES[i.d]; if (!d) return null; const g = draft[i.d] ?? 0;
          return (
            <div className="dish" key={i.d} style={{ opacity: state.profile.tracking && g === 0 ? .55 : 1 }}>
              <div className="e">{d.emoji}</div>
              <div className="n"><b><span className={`vd ${d.diet}`} />{d.name}</b>
                <small>{state.profile.tracking ? `${Math.round(kcalOf(d, g))} kcal · ${Math.round(proteinOf(d, g) * 10) / 10} g protein` : `usual: ${qtyLabel(d, i.g)} · ${Math.round(kcalOf(d, i.g))} kcal`}</small>
              </div>
              <div className="vote">
                <button className={state.votes[`${date}|${meal}|${d.id}`] === 1 ? 'on up' : ''} onClick={() => vote(d.id, 1)} aria-label="Upvote">👍 <i>{app.tally[d.id]?.up ?? 0}</i></button>
                <button className={state.votes[`${date}|${meal}|${d.id}`] === -1 ? 'on down' : ''} onClick={() => vote(d.id, -1)} aria-label="Downvote">👎 <i>{app.tally[d.id]?.down ?? 0}</i></button>
              </div>
              {state.profile.tracking && <div className="ctrl">
                <button className="unit-toggle" onClick={() => setGmode(x => ({ ...x, [d.id]: !x[d.id] }))}>{gmode[d.id] ? `switch to ${d.unit.label}s` : 'switch to grams'}</button>
                <div className="step">
                  <button onClick={() => step(d, -1)}>−</button>
                  <span className="q">{gmode[d.id] ? `${Math.round(g)} g` : qtyLabel(d, g)}</span>
                  <button className="p" onClick={() => step(d, 1)}>+</button>
                </div>
              </div>}
            </div>
          );
        })}
      </div>)}

      {state.profile.tracking && items.length > 0 && (
        <div className="sticky">
          <div className="tot"><b>{Math.round(tot.k)} kcal</b><small>{Math.round(tot.p)} g protein · {Math.round(tot.f)} g fibre{saved ? ' · saved ✓' : ''}</small></div>
          <button className="btn" onClick={() => { app.setLog(date, m.id, draft); toast.show('Meal saved 🎉'); }}>Save meal</button>
        </div>
      )}
      {!state.profile.tracking && <div className="card" style={{ marginTop: 12 }}><b>Want to count your calories?</b><p className="sub">Totally optional. Turn it on to log portions after each meal.</p><button className="btn block" onClick={() => app.setProfile({ tracking: true })}>Turn on calorie view</button></div>}
      {toast.node}
    </Page>
  );
}
export default function MealPage() { return <Suspense><Inner /></Suspense>; }
