"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Camera, ImageUp, Loader2, RotateCcw } from "lucide-react";
import clsx from "clsx";
import CameraCapture from "@/components/CameraCapture";
import PlateCard from "@/components/PlateCard";
import Plate from "@/components/Plate";
import { detect, getHealth } from "@/lib/api";
import type { DetectionResponse } from "@/types";

const SAMPLES = [{ src: "/samples/street-czech.png", label: "Street photo, Czech plate" }];
const MAX_MB = 8;

export default function ScanPage() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [result, setResult] = useState<DetectionResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [camera, setCamera] = useState(false);
  const [save, setSave] = useState(true);
  const [describe, setDescribe] = useState(false);
  const [geminiReady, setGeminiReady] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    getHealth().then((h) => setGeminiReady(h.gemini)).catch(() => {});
  }, []);

  const pick = useCallback((f: File | undefined | null) => {
    if (!f) return;
    if (!f.type.startsWith("image/")) return setError("That file is not an image.");
    if (f.size > MAX_MB * 1024 * 1024) return setError(`Image is over ${MAX_MB} MB. Use a smaller photo.`);
    setError(null);
    setResult(null);
    setFile(f);
    setPreview((old) => {
      if (old) URL.revokeObjectURL(old);
      return URL.createObjectURL(f);
    });
  }, []);

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => pick(Array.from(e.clipboardData?.files ?? [])[0]);
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [pick]);

  const run = async () => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const r = await detect(file, { save, describe: describe && geminiReady });
      setResult(r);
      if (!r.success) setError(r.message);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const loadSample = async (src: string) => {
    const blob = await fetch(src).then((r) => r.blob());
    pick(new File([blob], src.split("/").pop()!, { type: blob.type || "image/png" }));
  };

  const reset = () => {
    setFile(null);
    setPreview(null);
    setResult(null);
    setError(null);
  };

  const shown = result?.annotated_image || preview;

  return (
    <div>
      <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-[28px]">Read a number plate from a photo</h1>
          <p className="mt-2 max-w-xl text-ink-soft">
            Upload, paste or take a picture of a vehicle. Every plate in the frame is located, read character by character and checked
            against the Indian RTO format.
          </p>
        </div>
        <Plate text="MH 12 DE 1433" size="md" className="hidden self-start sm:inline-flex" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.15fr_1fr]">
        {/* Left: image */}
        <section>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              pick(e.dataTransfer.files?.[0]);
            }}
            className={clsx(
              "relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-md border bg-white",
              dragging ? "border-ink border-solid" : "border-dashed border-ink/25",
            )}
          >
            {shown ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={shown} alt="Selected vehicle" className="h-full w-full object-contain" />
            ) : (
              <div className="px-6 text-center">
                <ImageUp className="mx-auto mb-3 text-ink-mute" size={28} strokeWidth={1.5} />
                <p className="font-medium">Drop a photo here</p>
                <p className="mt-1 text-sm text-ink-mute">JPG, PNG or WEBP up to {MAX_MB} MB. You can also paste with Ctrl+V.</p>
                <div className="mt-5 flex justify-center gap-2">
                  <button className="btn-dark" onClick={() => input.current?.click()}>
                    Choose file
                  </button>
                  <button className="btn-line" onClick={() => setCamera(true)}>
                    <Camera size={15} /> Camera
                  </button>
                </div>
              </div>
            )}
            {busy && (
              <div className="absolute inset-0 flex items-center justify-center bg-white/70">
                <span className="flex items-center gap-2 rounded bg-ink px-3 py-1.5 font-mono text-xs text-white">
                  <Loader2 size={14} className="animate-spin" /> reading plate
                </span>
              </div>
            )}
          </div>
          <input
            ref={input}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/bmp"
            className="hidden"
            onChange={(e) => {
              pick(e.target.files?.[0]);
              e.target.value = "";
            }}
          />

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink-soft">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={save} onChange={(e) => setSave(e.target.checked)} className="accent-ink" />
                Save to history
              </label>
              <label className={clsx("flex items-center gap-2", !geminiReady && "opacity-50")} title={geminiReady ? "" : "Needs GEMINI_API_KEY on the server"}>
                <input
                  type="checkbox"
                  checked={describe && geminiReady}
                  disabled={!geminiReady}
                  onChange={(e) => setDescribe(e.target.checked)}
                  className="accent-ink"
                />
                Describe vehicle (Gemini)
              </label>
            </div>
            <div className="flex gap-2">
              {file && (
                <button className="btn-line" onClick={reset} disabled={busy}>
                  <RotateCcw size={15} /> Clear
                </button>
              )}
              <button className="btn-dark" onClick={run} disabled={!file || busy}>
                {busy ? "Reading..." : "Read plate"}
              </button>
            </div>
          </div>

          {!file && (
            <div className="mt-6">
              <p className="label mb-2">No photo handy?</p>
              <div className="flex gap-3">
                {SAMPLES.map((s) => (
                  <button key={s.src} onClick={() => loadSample(s.src)} className="group text-left">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={s.src} alt={s.label} className="h-20 w-32 rounded border border-line object-cover group-hover:border-ink/40" />
                    <span className="mt-1 block text-xs text-ink-soft">{s.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Right: result */}
        <section className="space-y-4">
          {error && (
            <div className="rounded-md border border-bad/30 bg-bad/5 px-4 py-3 text-sm text-bad" role="alert">
              {error}
            </div>
          )}

          {result?.success ? (
            <>
              <div className="flex items-baseline justify-between">
                <h2 className="font-medium">
                  {result.plates_found} plate{result.plates_found > 1 ? "s" : ""} found
                </h2>
                <span className="font-mono text-xs text-ink-mute">
                  {result.processing_time_ms.toFixed(0)} ms · {result.image_size.join("×")} px
                </span>
              </div>
              {result.plates.map((p, i) => (
                <PlateCard key={i} plate={p} index={i} />
              ))}
              {result.ai_insights && (
                <div className="panel p-4 text-sm">
                  <p className="label mb-2">Vehicle (Gemini {result.ai_insights.model})</p>
                  <p>
                    {[result.ai_insights.color, result.ai_insights.make_guess, result.ai_insights.vehicle_type].filter(Boolean).join(" ")}
                  </p>
                  {result.ai_insights.notes && <p className="mt-1 text-ink-soft">{result.ai_insights.notes}</p>}
                </div>
              )}
              {save && (
                <p className="text-xs text-ink-mute">
                  Saved. See it in <Link href="/history" className="underline">History</Link> or the{" "}
                  <Link href="/dashboard" className="underline">Dashboard</Link>.
                </p>
              )}
            </>
          ) : (
            !error && (
              <div className="panel p-5">
                <p className="label mb-3">What you get back</p>
                <ul className="space-y-3 text-sm text-ink-soft">
                  <li><span className="text-ink">Every plate in the photo</span>, boxed on the image, up to five per scan.</li>
                  <li><span className="text-ink">The text</span> with a confidence score for each character, so you can see which one is doubtful.</li>
                  <li><span className="text-ink">State or UT</span> from the RTO code, and whether it fits the standard or BH series format.</li>
                  <li><span className="text-ink">A one-click fix</span> when a character is wrong. Corrections are marked as verified.</li>
                </ul>
                <p className="mt-4 border-t border-line pt-3 text-xs text-ink-mute">
                  Tip: a straight, well-lit shot where the plate is at least 100 px wide reads best.
                </p>
              </div>
            )
          )}
        </section>
      </div>

      {camera && (
        <CameraCapture
          onClose={() => setCamera(false)}
          onCapture={(f) => {
            setCamera(false);
            pick(f);
          }}
        />
      )}
    </div>
  );
}
