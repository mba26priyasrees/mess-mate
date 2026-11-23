'use client';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Actual, AwayEntry, MealId, MenuItem, Profile, Rsvp, State, WeeklyAway } from './types';
import { addDays, dateKey } from './time';
import { statusFor, streak as calcStreak } from './status';
import { fb, fbEnabled } from './firebase';
import { GoogleAuthProvider, User, createUserWithEmailAndPassword, onAuthStateChanged, signInWithEmailAndPassword, signInWithPopup, signOut as fbSignOut } from 'firebase/auth';
import { collection, deleteDoc, doc, documentId, getDoc, onSnapshot, query, setDoc, where } from 'firebase/firestore';

const KEY = 'mess.demand.v1';
const uid = () => Math.random().toString(36).slice(2, 9);

function seed(): State {
  const today = dateKey(new Date());
  return {
    profile: { name: 'Priya', diet: 'egg', tracking: true, kcalLow: 2000, kcalHigh: 2450 },
    away: [], weekly: [], rsvp: {}, logs: {},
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
  cloud: boolean; signInEmail: (email: string, pass: string) => Promise<void>; user: User | null; isManager: boolean; signIn: () => Promise<void>; signOut: () => Promise<void>; synced: boolean;
}
const Ctx = createContext<Api | null>(null);
export const useApp = () => { const c = useContext(Ctx); if (!c) throw new Error('no store'); return c; };

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<State>(seed);
  const [ready, setReady] = useState(false);
  const [tick, setTick] = useState(0);
  const [user, setUser] = useState<User | null>(null);
  const [isManager, setIsManager] = useState(false);
  const [synced, setSynced] = useState(false);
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

  useEffect(() => {
    if (!fbEnabled || !user) return;
    const { db } = fb(); let dead = false; const offs: (() => void)[] = [];
    (async () => {
      const snap = await getDoc(doc(db, 'users', user.uid));
      const base = seed();
      const rawName = user.displayName || (user.email ? user.email.split('@')[0] : 'Student');
      const fallbackName = rawName.split(' ')[0];
      const mine = snap.exists() ? (snap.data() as Partial<State>) : { profile: { ...base.profile, name: fallbackName }, activity: [] };
      if (!dead) { setState(s => ({ ...s, ...mine, profile: { ...base.profile, ...(mine.profile || {}) }, away: mine.away || [], weekly: mine.weekly || [], rsvp: mine.rsvp || {}, logs: mine.logs || {}, activity: mine.activity || [] })); setSynced(true); }
      const em = (user.email || '').toLowerCase();
      const mgr = em ? (await getDoc(doc(db, 'managers', em))).exists() : false;
      if (dead) return; setIsManager(mgr);
      const from = addDays(dateKey(new Date()), -1);
      offs.push(onSnapshot(query(collection(db, 'menus'), where(documentId(), '>=', from)), qs => {
        const o: State['overrides'] = {}; qs.forEach(d => { o[d.id] = d.data() as State['overrides'][string]; }); setState(s => ({ ...s, overrides: o }));
      }, () => { /* ignore */ }));
      if (mgr) offs.push(onSnapshot(query(collection(db, 'actuals'), where(documentId(), '>=', addDays(from, -14))), qs => {
        const a: State['actuals'] = {}; qs.forEach(d => { const [dt, m] = d.id.split('_'); a[`${dt}|${m}`] = d.data() as Actual; }); setState(s => ({ ...s, actuals: a }));
      }, () => { /* ignore */ }));
    })().catch(() => { if (!dead) setSynced(true); });
    return () => { dead = true; offs.forEach(f => f()); };
  }, [user]);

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
      let day: Record<string, MenuItem[]> = {};
      plain(s => { const next = { ...(s.overrides[date] || {}) }; if (items) next[meal] = items; else delete next[meal]; day = next; const o = { ...s.overrides }; if (Object.keys(next).length) o[date] = next; else delete o[date]; return { ...s, overrides: o }; });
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
    signInEmail: async (email, pass) => {
      const auth = fb().auth;
      try {
        await signInWithEmailAndPassword(auth, email, pass);
      } catch (e: unknown) {
        const code = (e as { code?: string })?.code;
        if (code === 'auth/user-not-found' || code === 'auth/invalid-credential') {
          await createUserWithEmailAndPassword(auth, email, pass);
        } else {
          throw e;
        }
      }
    },
  };
  if (!ready || (fbEnabled && user && !synced)) return <div className="splash"><div className="splash-emoji">🍛</div></div>;
  if (fbEnabled && !user) return <Ctx.Provider value={api}><Login /></Ctx.Provider>;
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

function Login() {
  const { signIn, signInEmail } = useApp();
  const [err, setErr] = useState('');
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [busy, setBusy] = useState(false);

  const handleEmail = async () => {
    setErr('');
    setBusy(true);
    try {
      await signInEmail(email.trim(), pass);
    } catch (e: unknown) {
      const code = (e as { code?: string })?.code;
      if (code === 'auth/wrong-password' || code === 'auth/email-already-in-use') {
        setErr('Incorrect password for this email.');
      } else if (code === 'auth/weak-password') {
        setErr('Password must be at least 6 characters.');
      } else {
        setErr(`Sign-in failed (${code || 'check email & password'}).`);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
