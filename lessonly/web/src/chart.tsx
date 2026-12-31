import { type ReactNode, useState } from 'react';
import { MONTHS, MONTHS_SHORT } from '../../shared/time.ts';

function niceTop(max: number): number {
  if (max <= 0) return 1;
  const unit = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 4, 5, 10].map((k) => k * unit).find((v) => v >= max)!;
}

export interface Series { key: string; label: string; color: 1 | 2 }

/** Twelve monthly columns, January on the right. Hover, focus or tap shows the
 *  figures; pressing a month filters the whole report to it. */
export function MonthColumns({ rows, series, format, tick, selected, onSelect, label }: {
  rows: Record<string, number>[]; series: Series[]; format: (v: number) => ReactNode; tick: (v: number) => string;
  selected: number | null; onSelect: (month: number | null) => void; label: string;
}) {
  const [at, setAt] = useState<number | null>(null);
  const sum = (r: Record<string, number>) => series.reduce((a, s) => a + r[s.key]!, 0);
  let top = niceTop(Math.max(...rows.map(sum)));
  // Counts have no halves, so their axis needs an even top.
  if (series.length > 1 || top < 4) top = Math.max(4, Math.ceil(top / 4) * 4);
  const ticks = [1, 0.75, 0.5, 0.25, 0].map((k) => k * top);
  return (
    <div className="chart" role="group" aria-label={label} onPointerLeave={() => setAt(null)}>
      {series.length > 1 && <div className="legend">{series.map((s) => <span key={s.key}><i className={`fill-${s.color}`} />{s.label}</span>)}</div>}
      <div className="plot">
        <div className="axis" aria-hidden="true">{ticks.map((t) => <span key={t}>{tick(t)}</span>)}</div>
        <div className="lines" aria-hidden="true">{ticks.map((t) => <i key={t} />)}</div>
        <div className="bars">{rows.map((r, i) => (
          <button key={i} type="button" aria-pressed={selected === i + 1} data-dim={(selected !== null && selected !== i + 1) || undefined}
            aria-label={`${MONTHS[i]}: ${series.map((s) => `${s.label} ${tick(r[s.key]!)}`).join(', ')}`}
            onPointerEnter={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(null)} onClick={() => onSelect(selected === i + 1 ? null : i + 1)}>
            <span className="stack">{[...series].reverse().map((s) => r[s.key]! > 0 && <i key={s.key} className={`fill-${s.color}`} style={{ height: `${(r[s.key]! / top) * 100}%` }} />)}</span>
            <small>{MONTHS_SHORT[i]}</small>
            {at === i && <span className="tip" data-edge={i < 2 ? 'start' : i > 9 ? 'end' : undefined} style={{ bottom: `calc(${(sum(r) / top) * 100}% * var(--plot) + 34px)` }}><b>{MONTHS[i]}</b>{series.map((s) => <span key={s.key}><i className={`fill-${s.color}`} /><strong>{format(r[s.key]!)}</strong> {s.label}</span>)}</span>}
          </button>
        ))}</div>
      </div>
    </div>
  );
}
