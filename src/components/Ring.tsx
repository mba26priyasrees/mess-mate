export default function Ring({ value, low, high, size = 170, label, sub }: { value: number; low: number; high: number; size?: number; label: string; sub: string }) {
  const r = size / 2 - 14, c = 2 * Math.PI * r, max = high * 1.25;
  const pct = Math.min(1, value / max), lowP = low / max, highP = high / max;
  const arc = (a: number, b: number) => `${(b - a) * c} ${c}`;
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--chip)" strokeWidth={16} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--mint)" strokeWidth={16} strokeDasharray={arc(lowP, highP)} strokeDashoffset={-lowP * c} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--green)" strokeWidth={10} strokeLinecap="round" strokeDasharray={`${pct * c} ${c}`} style={{ transition: 'stroke-dasharray .6s' }} />
      </svg>
      <div className="c"><div><b>{label}</b><small>{sub}</small></div></div>
    </div>
  );
}
