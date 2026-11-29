'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useApp } from '@/lib/store';
import './dash.css';

const NAV = [{ href: '/manager', label: 'Plan', e: '📋' }, { href: '/manager/menu', label: 'Menu', e: '🍛' }, { href: '/manager/analytics', label: 'Analytics', e: '📈' }];
export default function ManagerLayout({ children }: { children: React.ReactNode }) {
  const app = useApp(); const p = usePathname();
  if (!app.cloud || !app.user || !app.isManager) return <div className="dash-gate">{children}</div>;
  return (
    <div className="dash">
      <aside className="side">
        <div className="brand"><span>🍛</span><div><b>Mess Mate</b><small>Manager</small></div></div>
        <nav>{NAV.map(n => <Link key={n.href} href={n.href} className={(n.href === '/manager' ? p === '/manager' : p.startsWith(n.href)) ? 'on' : ''}><span>{n.e}</span>{n.label}</Link>)}</nav>
        <div className="who"><small>{app.user.email}</small><button onClick={() => app.signOut()}>Sign out</button></div>
      </aside>
      <section className="main">{children}</section>
    </div>
  );
}
