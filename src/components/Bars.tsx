export interface Segment {
  key: string;
  label: string;
  color: string;
  value: number;
}

/** Horizontal bar of stacked segments on a 0..domain scale, with optional tick marks. */
export function StackBar({
  segments,
  domain,
  ticks = [],
  band,
  height = 10,
  label,
}: {
  segments: Segment[];
  domain: number;
  ticks?: { at: number; kind: 'target' | 'stretch' | 'ul'; title: string }[];
  band?: [number, number];
  height?: number;
  label: string;
}) {
  const pct = (v: number) => `${Math.max(0, Math.min(100, (v / domain) * 100))}%`;
  const total = segments.reduce((a, s) => a + Math.max(0, s.value), 0);
  let x = 0;
  return (
    <div className="bar" style={{ height }} role="img" aria-label={label}>
      {band && <div className="bar-band" style={{ left: pct(band[0]), width: `calc(${pct(band[1])} - ${pct(band[0])})` }} />}
      {segments.map((s) => {
        const left = x;
        x += Math.max(0, s.value);
        if (s.value <= 0 || left >= domain) return null;
        return (
          <div
            key={s.key}
            className="bar-seg"
            style={{ left: pct(left), width: `calc(${pct(Math.min(x, domain))} - ${pct(left)})`, background: s.color }}
          />
        );
      })}
      {total > domain && <span className="bar-overflow" aria-hidden>›</span>}
      {ticks
        .filter((t) => t.at > 0 && t.at <= domain)
        .map((t) => (
          <div key={t.kind + t.at} className={`bar-tick bar-tick-${t.kind}`} style={{ left: pct(t.at) }} title={t.title} />
        ))}
    </div>
  );
}

export function StatusBadge({ icon, label, tone }: { icon: string; label: string; tone: string }) {
  if (!label) return null;
  return (
    <span className={`status status-${tone}`}>
      <span aria-hidden>{icon}</span> {label}
    </span>
  );
}
