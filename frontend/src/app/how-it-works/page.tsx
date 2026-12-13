import type { Metadata } from "next";
import Plate from "@/components/Plate";

export const metadata: Metadata = {
  title: "How it works",
  description: "The detection, recognition and validation pipeline behind AutoScan.",
};

const STAGES = [
  {
    n: "01",
    name: "Decode and resize",
    what: "OpenCV decodes the upload. Anything larger than 1920 px on the long side is downscaled, which keeps plates readable and memory flat on a 512 MB server.",
    out: "BGR array",
  },
  {
    n: "02",
    name: "Find plates",
    what: "A YOLOv9-tiny detector trained only on licence plates runs at 640×640 through ONNX Runtime. It is exported end to end, so non-max suppression happens inside the graph. Boxes below 0.40 confidence are dropped and the rest are padded by 6% so edge characters are never clipped.",
    out: "up to 5 boxes",
  },
  {
    n: "03",
    name: "Read characters",
    what: "Each crop is resized to 128×64 and read by a Compact Convolutional Transformer with one classification head per character slot. All crops go through in one batch. It returns a probability for every character, not just one score per plate.",
    out: "text + per-char confidence",
  },
  {
    n: "04",
    name: "Check the Indian format",
    what: "The text is matched against the RTO pattern (state, district, series, number) and the BH series pattern. Classic OCR swaps are fixed only where the position allows one kind of character, so O becomes 0 in the number but stays O in the series. The state code is mapped to all 36 states and UTs.",
    out: "MH 12 DE 1433, Maharashtra",
  },
  {
    n: "05",
    name: "Score, store, show",
    what: "Overall confidence is 35% detector and 65% character recognition. The result, a small crop and timing go to PostgreSQL. Optional extras run only when keys are set: Cloudinary keeps the original photo, Gemini describes the vehicle.",
    out: "JSON + annotated image",
  },
];

const SPECS: [string, string][] = [
  ["Plate detector", "YOLOv9-t, 640 px, 7.5 MB ONNX"],
  ["Character reader", "CCT-S v2 global, 5.1 MB ONNX"],
  ["Runtime", "ONNX Runtime on CPU, no GPU"],
  ["Time per photo", "about 100 ms after warm-up"],
  ["Plates per photo", "up to 5"],
  ["Backend", "FastAPI, SQLAlchemy, PostgreSQL"],
  ["Frontend", "Next.js 15, Tailwind"],
  ["Hosting", "Render free (Docker) + Vercel hobby"],
];

export default function HowItWorksPage() {
  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-semibold tracking-tight">How it works</h1>
      <p className="mt-2 text-ink-soft">
        Two small models do the heavy lifting and a rule layer makes the output useful for Indian plates. No cloud vision API is involved in
        reading the plate, so a scan costs nothing and works the same every time.
      </p>

      <ol className="mt-8 border-l border-line">
        {STAGES.map((s) => (
          <li key={s.n} className="relative pb-8 pl-6 last:pb-0">
            <span className="absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-ink bg-paper" />
            <div className="flex flex-wrap items-baseline gap-x-3">
              <span className="font-mono text-xs text-ink-mute">{s.n}</span>
              <h2 className="font-medium">{s.name}</h2>
            </div>
            <p className="mt-1.5 leading-7 text-ink-soft">{s.what}</p>
            <p className="mt-2 font-mono text-xs text-ink-mute">output: {s.out}</p>
          </li>
        ))}
      </ol>

      <h2 className="mt-12 font-medium">Formats it understands</h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="panel p-4">
          <Plate text="KA 05 MN 6789" />
          <p className="mt-3 text-sm text-ink-soft">Standard RTO plate: state code, district number, series letters, four digits.</p>
        </div>
        <div className="panel p-4">
          <Plate text="22 BH 1234 AA" />
          <p className="mt-3 text-sm text-ink-soft">Bharat series: year of registration, BH, four digits, letters. Valid in every state.</p>
        </div>
      </div>
      <p className="mt-3 text-sm text-ink-mute">
        Plates from other countries are still detected and read. They are shown as read, with the region the OCR model guesses.
      </p>

      <h2 className="mt-12 font-medium">Specs</h2>
      <table className="panel mt-4 w-full text-sm">
        <tbody>
          {SPECS.map(([k, v]) => (
            <tr key={k} className="border-t border-line first:border-0">
              <td className="w-44 px-4 py-2.5 text-ink-soft">{k}</td>
              <td className="px-4 py-2.5 font-mono text-[13px]">{v}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2 className="mt-12 font-medium">Known limits</h2>
      <ul className="mt-3 list-disc space-y-1.5 pl-5 text-ink-soft">
        <li>Two-row plates (common on bikes and autos) are read as one line and can come out in the wrong order.</li>
        <li>Very small, blurred or steeply angled plates may be missed. Use the pencil to correct a read.</li>
        <li>The free backend sleeps after 15 minutes idle, so the first scan after a break can take up to a minute.</li>
      </ul>
    </div>
  );
}
