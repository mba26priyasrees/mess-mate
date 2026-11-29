'use client';
// Small dependency-free SVG charts for the manager dashboard.
const NICE = (n: number) => { const p = Math.pow(10, Math.floor(Math.log10(n || 1))); const f = n / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; };

export function Bars({ data, h = 170, color = 'var(--green)', unit = '' }: { data: { l: string; v: number; c?: string }[]; h?: number; color?: string; unit?: string }) {
  const max = NICE(Math.max(1, ...data.map(d => d.v))); const W = 100 / Math.max(1, data.length);
  return (
    <svg viewBox={`0 0 400 ${h + 36}`} className="chart" role="img">
      {[0, .5, 1].map(t => <line key={t} x1="0" x2="400" y1={h - t * h + 6} y2={h - t * h + 6} stroke="var(--line)" strokeDasharray="3 4" />)}
      {data.map((d, i) => { const bw = 400 / data.length; const bh = (d.v / max) * h; const x = i * bw + bw * .2;
        return <g key={i}><rect x={x} y={h - bh + 6} width={bw * .6} height={bh} rx="8" fill={d.c || color} />
          <text x={x + bw * .3} y={h - bh} textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--ink)">{Math.round(d.v * 10) / 10}{unit}</text>
          <text x={x + bw * .3} y={h + 26} textAnchor="middle" fontSize="12" fill="var(--ink2)">{d.l}</text></g>; })}
      <text x="0" y="0" fontSize="1">{W}</text>
    </svg>
  );
}

export function Lines({ labels, series, h = 190, min }: { labels: string[]; series: { name: string; v: number[]; c: string; dash?: boolean }[]; h?: number; min?: number }) {
  const all = series.flatMap(s => s.v); const lo = min ?? Math.floor(Math.min(...all) * .95), hi = Math.ceil(Math.max(...all) * 1.03);
  const X = (i: number) => 14 + (i / Math.max(1, labels.length - 1)) * 372, Y = (v: number) => 14 + (1 - (v - lo) / Math.max(1, hi - lo)) * h;
  return (
    <svg viewBox={`0 0 400 ${h + 40}`} className="chart" role="img">
      {[0, .5, 1].map(t => <g key={t}><line x1="0" x2="400" y1={14 + t * h} y2={14 + t * h} stroke="var(--line)" strokeDasharray="3 4" /><text x="2" y={14 + t * h - 3} fontSize="10" fill="var(--ink2)">{Math.round(hi - t * (hi - lo))}</text></g>)}
      {series.map(s => <polyline key={s.name} fill="none" stroke={s.c} strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" strokeDasharray={s.dash ? '6 5' : undefined} points={s.v.map((v, i) => `${X(i)},${Y(v)}`).join(' ')} />)}
      {[0, Math.floor(labels.length / 2), labels.length - 1].map(i => <text key={i} x={X(i)} y={h + 28} textAnchor="middle" fontSize="11" fill="var(--ink2)">{labels[i]}</text>)}
    </svg>
  );
}

export function Donut({ parts, size = 150, center }: { parts: { l: string; v: number; c: string }[]; size?: number; center?: string }) {
  const tot = parts.reduce((t, p) => t + p.v, 0) || 1; const r = 52, C = 2 * Math.PI * r; let off = 0;
  return (
    <div className="donut">
      <svg width={size} height={size} viewBox="0 0 140 140"><circle cx="70" cy="70" r={r} fill="none" stroke="var(--chip)" strokeWidth="20" />
        {parts.map(p => { const len = (p.v / tot) * C; const el = <circle key={p.l} cx="70" cy="70" r={r} fill="none" stroke={p.c} strokeWidth="20" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-off} transform="rotate(-90 70 70)" />; off += len; return el; })}
        {center && <text x="70" y="76" textAnchor="middle" fontSize="20" fontWeight="700" fill="var(--ink)">{center}</text>}</svg>
      <ul>{parts.map(p => <li key={p.l}><i style={{ background: p.c }} />{p.l}<b>{Math.round(p.v)}</b></li>)}</ul>
    </div>
  );
}

export function RangeBar({ low, high, mid, max = 1000, color = 'var(--green)' }: { low: number; high: number; mid: number; max?: number; color?: string }) {
  const p = (v: number) => `${Math.min(100, (v / max) * 100)}%`;
  return <div className="rbar"><div className="band" style={{ left: p(low), width: `calc(${p(high)} - ${p(low)})`, background: color }} /><div className="mark" style={{ left: p(mid), background: color }} /><span>0</span><span>{max}</span></div>;
}
