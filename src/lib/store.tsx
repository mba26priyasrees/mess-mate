'use client';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Actual, AwayEntry, MealId, MenuItem, Profile, Rsvp, State, WeeklyAway } from './types';
import { addDays, dateKey } from './time';
import { statusFor, streak as calcStreak } from './status';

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
}
const Ctx = createContext<Api | null>(null);
export const useApp = () => { const c = useContext(Ctx); if (!c) throw new Error('no store'); return c; };

// NOTE: this whole provider is the data layer. Swap localStorage for Firestore reads/writes here
// (auth user -> /users/{uid}, rsvp/away -> /signals, menu -> /menus/{date}) and the screens stay unchanged.
export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<State>(seed);
  const [ready, setReady] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    try { const r = localStorage.getItem(KEY); if (r) setState({ ...seed(), ...JSON.parse(r) }); } catch { /* ignore */ }
    setReady(true);
    const t = setInterval(() => setTick(x => x + 1), 30_000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => { if (ready) try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ } }, [state, ready]);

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
    publishMenu: (date, meal, items) => plain(s => {
      const o = { ...s.overrides }; const day = { ...(o[date] || {}) };
      if (items) day[meal] = items; else delete day[meal];
      if (Object.keys(day).length) o[date] = day; else delete o[date];
      return { ...s, overrides: o };
    }),
    setActual: (date, meal, a) => plain(s => ({ ...s, actuals: { ...s.actuals, [`${date}|${meal}`]: a } })),
    setClockOffset: min => plain(s => ({ ...s, clockOffsetMin: min })),
    reset: () => { try { localStorage.removeItem(KEY); } catch { /* ignore */ } setState(seed()); },
  };
  if (!ready) return <div className="splash"><div className="splash-emoji">🍛</div></div>;
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}
