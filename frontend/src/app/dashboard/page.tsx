"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Plate from "@/components/Plate";
import DayBars from "@/components/DayBars";
import { getHistory, getStats } from "@/lib/api";
import { timeAgo } from "@/lib/format";
import type { HistoryRecord, Stats } from "@/types";

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="panel p-4">
      <p className="label">{label}</p>
      <p className="mt-2 font-mono text-2xl font-medium">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink-mute">{hint}</p>}
    </div>
  );
}

export default function DashboardPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [recent, setRecent] = useState<HistoryRecord[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([getStats(), getHistory({ limit: 6 })])
      .then(([s, h]) => {
        setStats(s);
        setRecent(h.records);
      })
      .catch((e) => setError(e.message));
  }, []);

  const pct = (n: number) => (stats && stats.total_scans ? `${Math.round((n / stats.total_scans) * 100)}%` : "0%");
  const topMax = Math.max(1, ...(stats?.top_states.map((t) => t.count) ?? [1]));

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
      <p className="mt-1 text-ink-soft">Everything you scanned in this browser, live from the database. Other visitors cannot see it.</p>

      {error && <p className="mt-6 rounded-md border border-bad/30 bg-bad/5 px-4 py-3 text-sm text-bad">{error}</p>}

      {!stats && !error && <p className="mt-8 font-mono text-sm text-ink-mute">loading...</p>}

      {stats && (
        <>
          <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Tile label="Plates read" value={stats.total_scans.toLocaleString("en-IN")} />
            <Tile label="Valid Indian format" value={pct(stats.valid_format)} hint={`${stats.valid_format} of ${stats.total_scans}`} />
            <Tile label="Checked by a person" value={stats.verified.toLocaleString("en-IN")} hint="corrected or confirmed" />
            <Tile label="Average confidence" value={`${stats.average_confidence.toFixed(1)}%`} />
          </div>

          <div className="mt-3 grid gap-3 lg:grid-cols-[1.6fr_1fr]">
            <div className="panel p-4">
              <p className="label mb-4">Scans, last 7 days</p>
              <DayBars data={stats.last_7_days} />
            </div>
            <div className="panel p-4">
              <p className="label mb-4">Top states / UTs</p>
              {stats.top_states.length === 0 ? (
                <p className="text-sm text-ink-mute">No Indian plates read yet.</p>
              ) : (
                <ul className="space-y-3">
                  {stats.top_states.map((t) => (
                    <li key={t.state}>
                      <div className="mb-1 flex justify-between text-sm">
                        <span>{t.state}</span>
                        <span className="font-mono text-ink-soft">{t.count}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-ink/[0.07]">
                        <div className="h-full rounded-full bg-ink-soft" style={{ width: `${(t.count / topMax) * 100}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="panel mt-3">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <p className="label">Latest scans</p>
              <Link href="/history" className="text-sm text-ink-soft hover:text-ink">All history</Link>
            </div>
            {recent.length === 0 ? (
              <p className="px-4 py-6 text-sm text-ink-mute">
                Nothing yet. <Link href="/" className="underline">Scan a photo</Link> to get started.
              </p>
            ) : (
              <ul className="divide-y divide-line">
                {recent.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-4 px-4 py-3">
                    <Plate text={r.formatted_plate} size="sm" india={r.is_valid_format} />
                    <span className="hidden flex-1 text-sm text-ink-soft sm:block">{r.state ?? "Outside India / unknown"}</span>
                    <span className="font-mono text-xs text-ink-mute">{r.confidence.toFixed(0)}%</span>
                    <span className="w-20 text-right text-xs text-ink-mute">{timeAgo(r.created_at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
