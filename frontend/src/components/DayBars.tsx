"use client";

import { useState } from "react";

/** Scans per day, one series. Hover a column for the exact count. */
export default function DayBars({ data }: { data: { date: string; count: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.count));
  const W = 560, H = 180, pad = 24, gap = 2;
  const bw = (W - gap * (data.length - 1)) / data.length;
  const day = (iso: string) => new Date(iso + "T00:00:00").toLocaleDateString("en-IN", { weekday: "short", day: "numeric" });

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H + pad}`} className="w-full" role="img" aria-label="Scans per day, last 7 days">
        {[0.5, 1].map((f) => (
          <line key={f} x1={0} x2={W} y1={H - H * f * 0.9} y2={H - H * f * 0.9} stroke="#e2e0d8" strokeDasharray="2 4" />
        ))}
        <line x1={0} x2={W} y1={H} y2={H} stroke="#c9c6bc" />
        {data.map((d, i) => {
          const h = (d.count / max) * H * 0.9;
          const x = i * (bw + gap);
          return (
            <g key={d.date} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <rect x={x} y={0} width={bw} height={H} fill="transparent" />
              {d.count > 0 && (
                <path
                  d={`M${x + 6},${H} V${H - h + 4} q0,-4 4,-4 H${x + bw - 10} q4,0 4,4 V${H} Z`}
                  fill={hover === i ? "#16181d" : "#4a4f59"}
                />
              )}
              <text x={x + bw / 2} y={H + 16} textAnchor="middle" className="fill-ink-mute font-mono" fontSize="11">
                {day(d.date)}
              </text>
            </g>
          );
        })}
      </svg>
      {hover !== null && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 rounded bg-ink px-2 py-1 font-mono text-xs text-white"
          style={{ left: `${((hover + 0.5) / data.length) * 100}%`, top: 0 }}
        >
          {data[hover].count} scan{data[hover].count === 1 ? "" : "s"}
        </div>
      )}
      <table className="sr-only">
        <tbody>
          {data.map((d) => (
            <tr key={d.date}><td>{d.date}</td><td>{d.count}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
