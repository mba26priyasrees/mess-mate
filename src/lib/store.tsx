'use client';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Actual, AwayEntry, MealId, MenuItem, Profile, Rsvp, State, WeeklyAway } from './types';
import { addDays, dateKey } from './time';
import { statusFor, streak as calcStreak } from './status';
import { fb, fbEnabled } from './firebase';
import { MANAGER_MODE } from './mode';
import { setMenuVersion } from './menu';
import { GoogleAuthProvider, User, createUserWithEmailAndPassword, onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, signOut as fbSignOut } from 'firebase/auth';
import { addDoc, increment, collection, deleteDoc, doc, documentId, getDoc, onSnapshot, query, setDoc, where } from 'firebase/firestore';

const KEY = 'mess.demand.v1';
const uid = () => Math.random().toString(36).slice(2, 9);

function seed(): State {
  const today = dateKey(new Date());
  return {
    profile: { name: 'Priya', diet: 'egg', tracking: true, kcalLow: 2000, kcalHigh: 2450 },
    away: [], weekly: [], rsvp: {}, logs: {}, votes: {},
    // demo seed: three recent active days so the streak chip has something to show
    activity: [addDays(today, -3), addDays(today, -2), addDays(today, -1)],
    overrides: {}, actuals: {}, clockOffsetMin: null, menuVersion: 'original',
  };
}

interface Api {
  state: State; now: Date; today: string; streak: number;
  points: number; tally: Record<string, { up: number; down: number }>; setVote: (date: string, meal: MealId, dish: string, v: 1 | -1) => 'ok' | 'nopoints';
  statusFor: (date: string, meal: MealId) => ReturnType<typeof statusFor>;
  setRsvp: (date: string, meal: MealId, v: Rsvp | null) => void;
  addAway: (e: Omit<AwayEntry, 'id'>) => void; removeAway: (id: string) => void;
  addWeekly: (w: Omit<WeeklyAway, 'id'>) => void; removeWeekly: (id: string) => void;
  setLog: (date: string, meal: MealId, log: Record<string, number>) => void;
  setProfile: (p: Partial<Profile>) => void;
  publishMenu: (date: string, meal: MealId, items: MenuItem[] | null, reason?: string) => void;
  setActual: (date: string, meal: MealId, a: Actual) => void;
  setClockOffset: (min: number | null) => void; reset: () => void;
  // Firebase mode
  cloud: boolean; emailAuth: (email: string, password: string, create: boolean) => Promise<void>; resetPassword: (email: string) => Promise<void>; user: User | null; isManager: boolean; signIn: () => Promise<void>; signOut: () => Promise<void>; synced: boolean;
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
  const [tally, setTally] = useState<Record<string, { up: number; down: number }>>({});
  const [synced, setSynced] = useState(false);          // true once this user's cloud data has been loaded
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const t = setInterval(() => setTick(x => x + 1), 30_000);
    if (!fbEnabled) {
      try { const r = localStorage.getItem(KEY); if (r) setState({ ...seed(), ...JSON.parse(r) }); } catch { /* ignore */ }
      setReady(true);
      return () => clearInterval(t);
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
      const base = seed();
      const snap = MANAGER_MODE ? null : await getDoc(doc(db, 'users', user.uid));
      const mine = snap && snap.exists() ? (snap.data() as Partial<State>) : { profile: { ...base.profile, name: (user.displayName || 'Student').split(' ')[0] }, activity: [] };
      if (!dead) { setState(s => ({ ...s, ...mine, profile: { ...base.profile, ...(mine.profile || {}) }, away: mine.away || [], weekly: mine.weekly || [], rsvp: mine.rsvp || {}, logs: mine.logs || {}, votes: mine.votes || {}, activity: mine.activity || [] })); setSynced(true); }
      const em = (user.email || '').toLowerCase();
      const mgr = em ? (await getDoc(doc(db, 'managers', em))).exists() : false;
      if (dead) return; setIsManager(mgr);
      const from = addDays(dateKey(new Date()), -1);
      offs.push(onSnapshot(query(collection(db, 'menus'), where(documentId(), '>=', from)), qs => {
        const o: State['overrides'] = {}; qs.forEach(d => { o[d.id] = d.data() as State['overrides'][string]; }); setState(s => ({ ...s, overrides: o }));
      }, () => { /* offline or rules: keep default menu */ }));
      offs.push(onSnapshot(doc(db, 'settings', 'menu'), d => { const v = d.exists() ? d.data()?.version : 'original'; setMenuVersion(v); setState(s => ({ ...s, menuVersion: v === 'calorie' ? 'calorie' : 'original' })); }, () => { /* default */ }));
      offs.push(onSnapshot(collection(db, 'dishVotes'), qs => {
        const t: Record<string, { up: number; down: number }> = {}; qs.forEach(d => { const x = d.data(); t[d.id] = { up: x.up || 0, down: x.down || 0 }; }); setTally(t);
      }, () => { /* ignore */ }));
      if (mgr) offs.push(onSnapshot(query(collection(db, 'actuals'), where(documentId(), '>=', addDays(from, -14))), qs => {
        const a: State['actuals'] = {}; qs.forEach(d => { const [dt, m] = d.id.split('_'); a[`${dt}|${m}`] = d.data() as Actual; }); setState(s => ({ ...s, actuals: a }));
      }, () => { /* ignore */ }));
    })().catch(() => { if (!dead) setSynced(true); });
    return () => { dead = true; offs.forEach(f => f()); };
  }, [user]);

  // ---- cloud: save this student's data (debounced; old entries pruned so the document stays small) ----
  useEffect(() => {
    if (!fbEnabled || !user || !synced || MANAGER_MODE) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      const cut = addDays(dateKey(new Date()), -45); const keep = <T,>(r: Record<string, T>) => Object.fromEntries(Object.entries(r).filter(([k]) => k.split('|')[0] >= cut));
      const { profile, away, weekly, rsvp, logs, activity, votes } = state;
      setDoc(doc(fb().db, 'users', user.uid), { profile, away, weekly, rsvp: keep(rsvp), logs: keep(logs), votes: keep(votes), activity: activity.slice(-120), updatedAt: Date.now() }).catch(() => { /* queued offline */ });
    }, 900);
    return () => { if (saveTimer.current) clearTimeout(saveTimer.current); };
  }, [state.profile, state.away, state.weekly, state.rsvp, state.logs, state.votes, state.activity, user, synced]); // eslint-disable-line

  const now = useMemo(() => new Date(Date.now() + (state.clockOffsetMin ?? 0) * 60000), [state.clockOffsetMin, tick]); // eslint-disable-line
  const today = dateKey(now);
  const mutate = useCallback((fn: (s: State) => State, activeOn?: string) =>
    setState(s => { const n = fn(s); const d = activeOn ?? dateKey(new Date(Date.now() + (s.clockOffsetMin ?? 0) * 60000)); return n.activity.includes(d) ? n : { ...n, activity: [...n.activity, d] }; }), []);
  const plain = useCallback((fn: (s: State) => State) => setState(fn), []);

  const localTally = useMemo(() => { if (fbEnabled) return tally; const t: Record<string, { up: number; down: number }> = {}; for (const [k, v] of Object.entries(state.votes)) { const d = k.split('|')[2]; (t[d] ||= { up: 0, down: 0 }); if (v === 1) t[d].up++; else t[d].down++; } return t; }, [tally, state.votes]);
  const api: Api = {
    state, now, today, streak: calcStreak(state.activity, today, addDays),
    points: Math.max(0, state.activity.length - Object.keys(state.votes).length), tally: localTally,
    setVote: (date, meal, dish, v) => {
      const k = `${date}|${meal}|${dish}`; const prev: number = state.votes[k] ?? 0; const next: number = prev === v ? 0 : v;
      if (prev === 0 && next !== 0 && Math.max(0, state.activity.length - Object.keys(state.votes).length) < 1) return 'nopoints';
      plain(s => { const o = { ...s.votes }; if (next === 0) delete o[k]; else o[k] = next as 1 | -1; return { ...s, votes: o }; });
      const du = (next === 1 ? 1 : 0) - (prev === 1 ? 1 : 0), dd = (next === -1 ? 1 : 0) - (prev === -1 ? 1 : 0);
      if (fbEnabled && user) setDoc(doc(fb().db, 'dishVotes', dish), { up: increment(du), down: increment(dd) }, { merge: true }).catch(() => { /* ignore */ });
      return 'ok';
    },
    statusFor: (d, m) => statusFor(d, m, state),
    setRsvp: (date, meal, v) => mutate(s => { const r = { ...s.rsvp }; if (v) r[`${date}|${meal}`] = v; else delete r[`${date}|${meal}`]; return { ...s, rsvp: r }; }),
    addAway: e => mutate(s => ({ ...s, away: [...s.away, { ...e, id: uid() }] })),
    removeAway: id => plain(s => ({ ...s, away: s.away.filter(a => a.id !== id) })),
    addWeekly: w => mutate(s => ({ ...s, weekly: [...s.weekly, { ...w, id: uid() }] })),
    removeWeekly: id => plain(s => ({ ...s, weekly: s.weekly.filter(a => a.id !== id) })),
    setLog: (date, meal, log) => mutate(s => ({ ...s, logs: { ...s.logs, [`${date}|${meal}`]: log } })),
    setProfile: p => plain(s => ({ ...s, profile: { ...s.profile, ...p } })),
    publishMenu: (date, meal, items, reason) => {
      const day = { ...(state.overrides[date] || {}) }; if (items) day[meal] = items; else delete day[meal];
      plain(s => { const o = { ...s.overrides }; if (Object.keys(day).length) o[date] = day; else delete o[date]; return { ...s, overrides: o }; });
      if (fbEnabled && isManager) addDoc(collection(fb().db, 'menuLog'), { date, meal, reason: reason || '', reset: !items, items: items || null, by: user?.email ?? null, at: Date.now() }).catch(() => { /* ignore */ });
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
    emailAuth: async (email, password, create) => { const { auth } = fb(); if (create) await createUserWithEmailAndPassword(auth, email, password); else await signInWithEmailAndPassword(auth, email, password); },
    resetPassword: async email => { await sendPasswordResetEmail(fb().auth, email); },
  };
  if (!ready || (fbEnabled && user && !synced)) return <div className="splash"><div className="splash-emoji">🍛</div></div>;
  if (fbEnabled && !user) return <Ctx.Provider value={api}><Login /></Ctx.Provider>;
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

const AUTH_MSG: Record<string, string> = {
  'auth/invalid-credential': 'Wrong email or password.', 'auth/wrong-password': 'Wrong email or password.', 'auth/user-not-found': 'No account with this email. Tap "Create account".',
  'auth/email-already-in-use': 'This email already has an account. Tap "Sign in".', 'auth/weak-password': 'Password must be at least 6 characters.',
  'auth/invalid-email': 'Enter a valid email.', 'auth/too-many-requests': 'Too many tries. Wait a few minutes and try again.', 'auth/network-request-failed': 'No internet connection.',
};
function Login() {
  const { signIn, emailAuth, resetPassword } = useApp();
  const [email, setEmail] = useState(''); const [pw, setPw] = useState(''); const [create, setCreate] = useState(false);
  const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false);
  const fail = (e: { code?: string }) => { setBusy(false); setMsg(e?.code === 'auth/popup-closed-by-user' ? '' : AUTH_MSG[e?.code || ''] || `Sign-in failed (${e?.code || 'unknown'}).`); };
  return (
    <div className="splash" style={{ flexDirection: 'column', gap: 14, padding: 24, textAlign: 'center' }}>
      <div className="splash-emoji">🍛</div>
      <h1 style={{ margin: 0 }}>Mess Mate</h1>
      <p style={{ margin: 0, color: 'var(--ink2)', maxWidth: 280 }}>Tell the mess when you are away so less food is wasted. Staff only see counts, never names.</p>
      <button className="btn" onClick={() => { setMsg(''); signIn().catch(fail); }}>Continue with Google</button>
      <small style={{ color: 'var(--ink2)' }}>or use email</small>
      <form style={{ width: '100%', maxWidth: 280, display: 'grid', gap: 8 }} onSubmit={e => { e.preventDefault(); setMsg(''); setBusy(true); emailAuth(email.trim(), pw, create).catch(fail); }}>
        <input className="field" type="email" autoComplete="email" placeholder="your email" value={email} onChange={e => setEmail(e.target.value)} />
        <input className="field" type="password" autoComplete={create ? 'new-password' : 'current-password'} placeholder="password (6+ characters)" value={pw} onChange={e => setPw(e.target.value)} />
        <button className="btn ghost" type="submit" disabled={busy || !email.includes('@') || pw.length < 6}>{create ? 'Create account' : 'Sign in'}</button>
      </form>
      <small>
        <button type="button" style={{ color: 'var(--green)', fontWeight: 700 }} onClick={() => { setCreate(c => !c); setMsg(''); }}>{create ? 'I already have an account' : 'New here? Create account'}</button>
        {!create && <> · <button type="button" style={{ color: 'var(--green)', fontWeight: 700 }} onClick={() => email.includes('@') ? resetPassword(email.trim()).then(() => setMsg('Password reset email sent. Check your inbox.')).catch(fail) : setMsg('Type your email above first.')}>Forgot password?</button></>}
      </small>
      {msg && <small style={{ color: msg.startsWith('Password reset') ? 'var(--green)' : 'var(--coral)', maxWidth: 280 }}>{msg}</small>}
    </div>
  );
}
