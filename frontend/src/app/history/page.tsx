"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Pencil, Search, Trash2, X } from "lucide-react";
import Plate from "@/components/Plate";
import { deletePlate, getHistory, updatePlate } from "@/lib/api";
import { timeAgo } from "@/lib/format";
import type { HistoryRecord } from "@/types";

const PAGE = 20;

function Row({ r, onChange, onDelete }: { r: HistoryRecord; onChange: (r: HistoryRecord) => void; onDelete: (id: number) => void }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(r.plate_number);
  const [err, setErr] = useState(false);

  const save = async () => {
    try {
      const { record } = await updatePlate(r.id, draft);
      onChange(record);
      setEditing(false);
      setErr(false);
    } catch {
      setErr(true);
    }
  };

  const crop = r.cropped_image_url || null;

  return (
    <tr className="border-t border-line align-middle">
      <td className="py-2.5 pl-4 pr-3">
        {crop ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={crop} alt="" className="h-8 w-24 rounded border border-line object-contain" />
        ) : (
          <span className="block h-8 w-24 rounded border border-dashed border-line" />
        )}
      </td>
      <td className="px-3">
        {editing ? (
          <div className="flex items-center gap-1">
            <input
              className={`field w-36 py-1 font-mono uppercase ${err ? "border-bad" : ""}`}
              value={draft}
              onChange={(e) => setDraft(e.target.value.toUpperCase())}
              onKeyDown={(e) => e.key === "Enter" && save()}
              autoFocus
            />
            <button onClick={save} className="rounded p-1.5 hover:bg-ink/5" aria-label="Save"><Check size={15} /></button>
            <button onClick={() => setEditing(false)} className="rounded p-1.5 hover:bg-ink/5" aria-label="Cancel"><X size={15} /></button>
          </div>
        ) : (
          <Plate text={r.formatted_plate} size="sm" india={r.is_valid_format} />
        )}
      </td>
      <td className="hidden px-3 text-sm text-ink-soft md:table-cell">{r.state ?? "Unknown"}</td>
      <td className="px-3 font-mono text-xs">{r.confidence.toFixed(1)}%</td>
      <td className="hidden px-3 sm:table-cell">
        {r.is_verified ? (
          <span className="rounded bg-ok/10 px-1.5 py-0.5 text-xs text-ok">verified</span>
        ) : (
          <span className="text-xs text-ink-mute">auto</span>
        )}
      </td>
      <td className="hidden px-3 text-xs text-ink-mute lg:table-cell" title={r.created_at ?? ""}>{timeAgo(r.created_at)}</td>
      <td className="pr-4 text-right">
        {r.is_sample ? (
          <span className="text-xs text-ink-mute">sample</span>
        ) : (
          <>
            <button onClick={() => setEditing(true)} className="rounded p-1.5 text-ink-mute hover:bg-ink/5 hover:text-ink" aria-label="Edit"><Pencil size={14} /></button>
            <button onClick={() => onDelete(r.id)} className="rounded p-1.5 text-ink-mute hover:bg-bad/10 hover:text-bad" aria-label="Delete"><Trash2 size={14} /></button>
          </>
        )}
      </td>
    </tr>
  );
}

export default function HistoryPage() {
  const [records, setRecords] = useState<HistoryRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [q, setQ] = useState("");
  const [verified, setVerified] = useState<"" | "true" | "false">("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    getHistory({ limit: PAGE, offset: page * PAGE, q, verified: verified === "" ? undefined : verified === "true" })
      .then((d) => {
        setRecords(d.records);
        setTotal(d.total);
        setError(null);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [page, q, verified]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  const remove = async (id: number) => {
    if (!window.confirm("Delete this scan from history?")) return;
    await deletePlate(id).catch(() => null);
    load();
  };

  const exportCsv = () => {
    const rows = [["id", "plate", "state", "confidence", "verified", "scanned_at"], ...records.map((r) => [r.id, r.plate_number, r.state ?? "", r.confidence, r.is_verified, r.created_at ?? ""])];
    const url = URL.createObjectURL(new Blob([rows.map((r) => r.join(",")).join("\n")], { type: "text/csv" }));
    Object.assign(document.createElement("a"), { href: url, download: "autoscan-history.csv" }).click();
    URL.revokeObjectURL(url);
  };

  const pages = Math.max(1, Math.ceil(total / PAGE));

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">History</h1>
          <p className="mt-1 text-ink-soft">{total.toLocaleString("en-IN")} {total === 1 ? "plate" : "plates"} read. Fix a wrong read with the pencil, it gets marked verified. Only this browser can see your scans.</p>
        </div>
        <button className="btn-line" onClick={exportCsv} disabled={!records.length}>Export page as CSV</button>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-mute" />
          <input
            className="field pl-9 font-mono uppercase placeholder:font-sans placeholder:normal-case"
            placeholder="Search plate, e.g. MH12"
            value={q}
            onChange={(e) => {
              setPage(0);
              setQ(e.target.value);
            }}
          />
        </div>
        <select
          className="field w-auto"
          value={verified}
          onChange={(e) => {
            setPage(0);
            setVerified(e.target.value as "" | "true" | "false");
          }}
        >
          <option value="">All reads</option>
          <option value="true">Verified only</option>
          <option value="false">Not verified</option>
        </select>
      </div>

      {error && <p className="mt-4 rounded-md border border-bad/30 bg-bad/5 px-4 py-3 text-sm text-bad">{error}</p>}

      <div className="panel mt-4 overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="label">
              <th className="py-2.5 pl-4 pr-3 font-normal">Crop</th>
              <th className="px-3 font-normal">Plate</th>
              <th className="hidden px-3 font-normal md:table-cell">State / UT</th>
              <th className="px-3 font-normal">Conf.</th>
              <th className="hidden px-3 font-normal sm:table-cell">Status</th>
              <th className="hidden px-3 font-normal lg:table-cell">When</th>
              <th className="pr-4" />
            </tr>
          </thead>
          <tbody>
            {records.map((r) => (
              <Row key={r.id} r={r} onDelete={remove} onChange={(n) => setRecords((all) => all.map((x) => (x.id === n.id ? n : x)))} />
            ))}
          </tbody>
        </table>
        {!loading && records.length === 0 && <p className="border-t border-line px-4 py-8 text-center text-sm text-ink-mute">{q || verified ? "No scans match." : "No scans yet. Scan a photo first. Only you will see it here."}</p>}
        {loading && records.length === 0 && <p className="border-t border-line px-4 py-8 text-center font-mono text-sm text-ink-mute">loading...</p>}
      </div>

      <div className="mt-3 flex items-center justify-between text-sm text-ink-soft">
        <span className="font-mono text-xs">page {page + 1} / {pages}</span>
        <div className="flex gap-2">
          <button className="btn-line py-1.5" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
          <button className="btn-line py-1.5" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      </div>
    </div>
  );
}
