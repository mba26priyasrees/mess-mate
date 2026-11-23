'use client';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Actual, AwayEntry, MealId, MenuItem, Profile, Rsvp, State, WeeklyAway } from './types';
import { addDays, dateKey } from './time';
import { statusFor, streak as calcStreak } from './status';
import { fb, fbEnabled } from './firebase';
import { GoogleAuthProvider, User, isSignInWithEmailLink, onAuthStateChanged, sendSignInLinkToEmail, signInWithEmailLink, signInWithPopup, signOut as fbSignOut } from 'firebase/auth';
import { collection, deleteDoc, doc, documentId, getDoc, onSnapshot, query, setDoc, where } from 'firebase/firestore';

const KEY = 'mess.demand.v1';
const uid = () => Math.random().toString(36).slice(2, 9);

function seed(): State {
  const today = dateKey(new Date());
  return {
    profile: { name: 'Priya', diet: 'egg', tracking: true, kcalLow: 2000, kcalHigh: 2450 },
    away: [], weekly: [], rsvp: {}, logs: {},
    // demo seed: three recent active days so the streak chip has something to show
    activity: [addDays(today, -3), addDays(today, -2), addDays(today, -1)],
    overrides: {}, actuals: {}, clockOffsetMin: null,
  };
}

interface Api {
  state: State; now: Date; today: string; streak: number;
  statusFor: (date: string, meal: MealId) => ReturnType<typeof statusFor>;
  setRsvp: (date: string, meal: MealId, v: Rsvp | null) => void;
  addAway: (e: Omit<AwayEntry, 'id'>) => void; removeAway: (id: string) => void;
  addWeekly: (w: Omit<WeeklyAway, 'id'>) => void; removeWeekly: (id: string) => void;
  setLog: (date: string, meal: MealId, log: Record<string, number>) => void;
  setProfile: (p: Partial<Profile>) => void;
  publishMenu: (date: string, meal: MealId, items: MenuItem[] | null) => void;
  setActual: (date: string, meal: MealId, a: Actual) => void;
  setClockOffset: (min: number | null) => void; reset: () => void;
  // Firebase mode
  cloud: boolean; sendLink: (email: string) => Promise<void>; user: User | null; isManager: boolean; signIn: () => Promise<void>; signOut: () => Promise<void>; synced: boolean;
}
const Ctx = createContext<Api | null>(null);
export const useApp = () => { const c = useContext(Ctx); if (!c) throw new Error('no store'); return c; };

// NOTE: this whole provider is the data layer. Swap localStorage for Firestore reads/writes here
// (auth user -> /users/{uid}, rsvp/away -> /signals, menu -> /menus/{date}) and the screens stay unchanged.
export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<State>(seed);
  const [ready, setReady] = useState(false);
  const [tick, setTick] = useState(0);
  const [user, setUser] = useState<User | null>(null);
  const [isManager, setIsManager] = useState(false);
  const [synced, setSynced] = useState(false);          // true once this user's cloud data has been loaded
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const t = setInterval(() => setTick(x => x + 1), 30_000);
    if (!fbEnabled) {
      try { const r = localStorage.getItem(KEY); if (r) setState({ ...seed(), ...JSON.parse(r) }); } catch { /* ignore */ }
      setReady(true);
      return () => clearInterval(t);
    }
    const { auth } = fb();
    if (isSignInWithEmailLink(auth, window.location.href)) {      // student tapped the emailed link
      let em = ''; try { em = localStorage.getItem('mess.emailForSignIn') || ''; } catch { /* ignore */ }
      if (!em) em = window.prompt('Confirm your email to finish signing in') || '';
      if (em) signInWithEmailLink(auth, em, window.location.href).then(() => { try { localStorage.removeItem('mess.emailForSignIn'); } catch { /* ignore */ } window.history.replaceState({}, '', '/'); }).catch(() => { /* shows login again */ });
    }
    const off = onAuthStateChanged(fb().auth, u => { setUser(u); if (!u) { setSynced(false); setIsManager(false); } setReady(true); });
    return () => { clearInterval(t); off(); };
  }, []);
  useEffect(() => { if (ready && !fbEnabled) try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ } }, [state, ready]);

  // ---- cloud: load this student's data, manager role, published menus, actuals ----
  useEffect(() => {
    if (!fbEnabled || !user) return;
    const { db } = fb(); let dead = false; const offs: (() => void)[] = [];
    (async () => {
      const snap = await getDoc(doc(db, 'users', user.uid));
      const base = seed();
      const mine = snap.exists() ? (snap.data() as Partial<State>) : { profile: { ...base.profile, name: (user.displayName || 'Student').split(' ')[0] }, activity: [] };
      if (!dead) { setState(s => ({ ...s, ...mine, profile: { ...base.profile, ...(mine.profile || {}) }, away: mine.away || [], weekly: mine.weekly || [], rsvp: mine.rsvp || {}, logs: mine.logs || {}, activity: mine.activity || [] })); setSynced(true); }
      const em = (user.email || '').toLowerCase();
      const mgr = em ? (await getDoc(doc(db, 'managers', em))).exists() : false;
      if (dead) return; setIsManager(mgr);
      const from = addDays(dateKey(new Date()), -1);
      offs.push(onSnapshot(query(collection(db, 'menus'), where(documentId(), '>=', from)), qs => {
        const o: State['overrides'] = {}; qs.forEach(d => { o[d.id] = d.data() as State['overrides'][string]; }); setState(s => ({ ...s, overrides: o }));
      }, () => { /* offline or rules: keep default menu */ }));
      if (mgr) offs.push(onSnapshot(query(collection(db, 'actuals'), where(documentId(), '>=', addDays(from, -14))), qs => {
        const a: State['actuals'] = {}; qs.forEach(d => { const [dt, m] = d.id.split('_'); a[`${dt}|${m}`] = d.data() as Actual; }); setState(s => ({ ...s, actuals: a }));
      }, () => { /* ignore */ }));
    })().catch(() => { if (!dead) setSynced(true); });
    return () => { dead = true; offs.forEach(f => f()); };
  }, [user]);

  // ---- cloud: save this student's data (debounced; old entries pruned so the document stays small) ----
  useEffect(() => {
    if (!fbEnabled || !user || !synced) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      const cut = addDays(dateKey(new Date()), -45); const keep = <T,>(r: Record<string, T>) => Object.fromEntries(Object.entries(r).filter(([k]) => k.split('|')[0] >= cut));
      const { profile, away, weekly, rsvp, logs, activity } = state;
      setDoc(doc(fb().db, 'users', user.uid), { profile, away, weekly, rsvp: keep(rsvp), logs: keep(logs), activity: activity.slice(-120), updatedAt: Date.now() }).catch(() => { /* queued offline */ });
    }, 900);
    return () => { if (saveTimer.current) clearTimeout(saveTimer.current); };
  }, [state.profile, state.away, state.weekly, state.rsvp, state.logs, state.activity, user, synced]); // eslint-disable-line

  const now = useMemo(() => new Date(Date.now() + (state.clockOffsetMin ?? 0) * 60000), [state.clockOffsetMin, tick]); // eslint-disable-line
  const today = dateKey(now);
  const mutate = useCallback((fn: (s: State) => State, activeOn?: string) =>
    setState(s => { const n = fn(s); const d = activeOn ?? dateKey(new Date(Date.now() + (s.clockOffsetMin ?? 0) * 60000)); return n.activity.includes(d) ? n : { ...n, activity: [...n.activity, d] }; }), []);
  const plain = useCallback((fn: (s: State) => State) => setState(fn), []);

  const api: Api = {
    state, now, today, streak: calcStreak(state.activity, today, addDays),
    statusFor: (d, m) => statusFor(d, m, state),
    setRsvp: (date, meal, v) => mutate(s => { const r = { ...s.rsvp }; if (v) r[`${date}|${meal}`] = v; else delete r[`${date}|${meal}`]; return { ...s, rsvp: r }; }),
    addAway: e => mutate(s => ({ ...s, away: [...s.away, { ...e, id: uid() }] })),
    removeAway: id => plain(s => ({ ...s, away: s.away.filter(a => a.id !== id) })),
    addWeekly: w => mutate(s => ({ ...s, weekly: [...s.weekly, { ...w, id: uid() }] })),
    removeWeekly: id => plain(s => ({ ...s, weekly: s.weekly.filter(a => a.id !== id) })),
    setLog: (date, meal, log) => mutate(s => ({ ...s, logs: { ...s.logs, [`${date}|${meal}`]: log } })),
    setProfile: p => plain(s => ({ ...s, profile: { ...s.profile, ...p } })),
    publishMenu: (date, meal, items) => {
      const day = { ...(state.overrides[date] || {}) }; if (items) day[meal] = items; else delete day[meal];
      plain(s => { const o = { ...s.overrides }; if (Object.keys(day).length) o[date] = day; else delete o[date]; return { ...s, overrides: o }; });
      if (fbEnabled && isManager) { const r = doc(fb().db, 'menus', date); (Object.keys(day).length ? setDoc(r, day) : deleteDoc(r)).catch(() => { /* queued offline */ }); }
    },
    setActual: (date, meal, a) => {
      plain(s => ({ ...s, actuals: { ...s.actuals, [`${date}|${meal}`]: a } }));
      if (fbEnabled && isManager) setDoc(doc(fb().db, 'actuals', `${date}_${meal}`), { ...a, by: user?.email ?? null, at: Date.now() }).catch(() => { /* queued offline */ });
    },
    setClockOffset: min => plain(s => ({ ...s, clockOffsetMin: min })),
    reset: () => { try { localStorage.removeItem(KEY); } catch { /* ignore */ } setState(seed()); },
    cloud: fbEnabled, user, isManager, synced,
    signIn: async () => { await signInWithPopup(fb().auth, new GoogleAuthProvider()); },
    signOut: async () => { await fbSignOut(fb().auth); },
    sendLink: async email => { await sendSignInLinkToEmail(fb().auth, email, { url: window.location.origin + '/', handleCodeInApp: true }); try { localStorage.setItem('mess.emailForSignIn', email); } catch { /* ignore */ } },
  };
  if (!ready || (fbEnabled && user && !synced)) return <div className="splash"><div className="splash-emoji">🍛</div></div>;
  if (fbEnabled && !user) return <Ctx.Provider value={api}><Login /></Ctx.Provider>;
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

function Login() {
  const { signIn, sendLink } = useApp(); const [err, setErr] = useState(''); const [email, setEmail] = useState(''); const [sent, setSent] = useState(false);
  return (
    <div className="splash" style={{ flexDirection: 'column', gap: 14, padding: 24, textAlign: 'center' }}>
      <div className="splash-emoji">🍛</div>
      <h1 style={{ margin: 0 }}>Mess Mate</h1>
      <p style={{ margin: 0, color: 'var(--ink2)', maxWidth: 280 }}>Tell the mess when you are away so less food is wasted. Staff only see counts, never names.</p>
      {sent ? <p style={{ maxWidth: 280 }}><b>Check your inbox</b><br />We sent a sign-in link to {email}. Open it on this phone.</p> : <>
        <button className="btn" onClick={() => signIn().catch(e => setErr(e?.code === 'auth/popup-closed-by-user' ? '' : `Google sign-in failed (${e?.code || e?.message || 'unknown'}). Use email instead.`))}>Continue with Google</button>
        <div style={{ width: '100%', maxWidth: 280, display: 'grid', gap: 8 }}>
          <input className="field" type="email" placeholder="your email" value={email} onChange={e => setEmail(e.target.value)} />
          <button className="btn ghost" disabled={!email.includes('@')} onClick={() => sendLink(email.trim()).then(() => setSent(true)).catch(() => setErr('Could not send the link. Check the email and try again.'))}>Email me a sign-in link</button>
        </div></>}
      {err && <small style={{ color: 'var(--coral)' }}>{err}</small>}
    </div>
  );
}
