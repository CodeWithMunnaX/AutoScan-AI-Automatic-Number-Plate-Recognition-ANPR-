"use client";

import { useState } from "react";
import { Check, Copy, Pencil } from "lucide-react";
import Plate from "./Plate";
import ConfidenceBar from "./ConfidenceBar";
import { updatePlate } from "@/lib/api";
import type { PlateResult } from "@/types";

export default function PlateCard({ plate, index }: { plate: PlateResult; index: number }) {
  const [text, setText] = useState(plate.formatted_plate);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(plate.plate_number);
  const [state, setState] = useState(plate.state);
  const [saved, setSaved] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [copied, setCopied] = useState(false);

  const save = async () => {
    if (!plate.record_id) return;
    setSaved("saving");
    try {
      const { record } = await updatePlate(plate.record_id, draft);
      setText(record.formatted_plate);
      setState(record.state ?? null);
      setEditing(false);
      setSaved("saved");
    } catch {
      setSaved("error");
    }
  };

  return (
    <div className="panel p-4">
      <div className="flex items-start gap-4">
        {plate.cropped_image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={plate.cropped_image}
            alt={`Crop of plate ${index + 1}`}
            className="h-14 w-auto max-w-[45%] rounded border border-line object-contain"
          />
        )}
        <div className="min-w-0 flex-1">
          <p className="label mb-2">Plate {index + 1}</p>
          {editing ? (
            <div className="flex gap-2">
              <input
                className="field font-mono uppercase"
                value={draft}
                onChange={(e) => setDraft(e.target.value.toUpperCase())}
                maxLength={15}
                autoFocus
              />
              <button className="btn-dark px-3" onClick={save} disabled={saved === "saving"}>
                Save
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <Plate text={text} india={plate.is_valid_format} />
              <button
                className="rounded p-1.5 text-ink-mute hover:bg-ink/5 hover:text-ink"
                onClick={() => {
                  navigator.clipboard.writeText(text.replace(/\s/g, ""));
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1200);
                }}
                aria-label="Copy plate"
              >
                {copied ? <Check size={15} /> : <Copy size={15} />}
              </button>
              {plate.record_id && (
                <button className="rounded p-1.5 text-ink-mute hover:bg-ink/5 hover:text-ink" onClick={() => setEditing(true)} aria-label="Correct plate">
                  <Pencil size={15} />
                </button>
              )}
            </div>
          )}
          {saved === "saved" && <p className="mt-1.5 text-xs text-ok">Correction saved and marked verified.</p>}
          {saved === "error" && <p className="mt-1.5 text-xs text-bad">Could not save. Use letters and digits only.</p>}
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-3">
        <div>
          <dt className="label">State / UT</dt>
          <dd className="mt-0.5">{state ?? <span className="text-ink-mute">Not an Indian format</span>}</dd>
        </div>
        <div>
          <dt className="label">Format</dt>
          <dd className="mt-0.5">
            {plate.is_valid_format ? (plate.series === "bharat" ? "BH series" : "Standard RTO") : <span className="text-ink-mute">Unrecognised</span>}
          </dd>
        </div>
        <div>
          <dt className="label">OCR region guess</dt>
          <dd className="mt-0.5">{plate.region ?? "n/a"}</dd>
        </div>
      </dl>

      <div className="mt-4 space-y-2.5">
        <ConfidenceBar label="Overall" value={plate.confidence} />
        <div className="grid grid-cols-2 gap-4">
          <ConfidenceBar label="Detector" value={plate.detection_confidence * 100} />
          <ConfidenceBar label="Characters" value={plate.ocr_confidence * 100} />
        </div>
      </div>

      {plate.char_confidences.length > 0 && (
        <div className="mt-4">
          <p className="label mb-1.5">Per character</p>
          <div className="flex flex-wrap gap-1">
            {plate.plate_number.split("").map((ch, i) => {
              const c = (plate.char_confidences[i] ?? 0) * 100;
              return (
                <span
                  key={i}
                  title={`${ch}: ${c.toFixed(0)}%`}
                  className={`flex h-9 w-7 flex-col items-center justify-center rounded border font-mono text-sm ${
                    c < 60 ? "border-bad/40 bg-bad/5" : c < 85 ? "border-signal-deep/40 bg-signal-wash" : "border-line"
                  }`}
                >
                  {ch}
                  <span className="text-[9px] text-ink-mute">{c.toFixed(0)}</span>
                </span>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
