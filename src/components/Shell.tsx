'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useApp } from '@/lib/store';

export function StreakChip() {
  const { streak } = useApp();
  return <div className={`streak ${streak ? '' : 'off'}`} title="Day streak"><span className="f">🔥</span>{streak}</div>;
}
export function Header({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="top">
      <div className="hello"><h1>{title}</h1>{sub && <p>{sub}</p>}</div>
      <StreakChip />
    </div>
  );
}
const TABS = [
  { href: '/', label: 'Home', e: '🏠' }, { href: '/away', label: 'Away', e: '🧳' },
  { href: '/day', label: 'My day', e: '📊' }, { href: '/me', label: 'Me', e: '🙂' },
];
export function Nav() {
  const p = usePathname();
  return (
    <div className="nav"><div className="nav-in">
      {TABS.map(t => <Link key={t.href} href={t.href} className={(t.href === '/' ? p === '/' || p.startsWith('/meal') : p.startsWith(t.href)) ? 'on' : ''}><span>{t.e}</span>{t.label}</Link>)}
    </div></div>
  );
}
export function Page({ children }: { children: React.ReactNode }) { return <><main className="app">{children}</main><Nav /></>; }

import { useEffect, useState } from 'react';
export function useToast() {
  const [msg, set] = useState<string | null>(null);
  useEffect(() => { if (msg) { const t = setTimeout(() => set(null), 1800); return () => clearTimeout(t); } }, [msg]);
  return { show: set, node: msg ? <div className="toast">{msg}</div> : null };
}
