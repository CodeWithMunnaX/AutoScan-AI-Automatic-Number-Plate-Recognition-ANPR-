import type { Metadata } from "next";
import { API_BASE, API_DOCS_URL } from "@/lib/api";

export const metadata: Metadata = { title: "API", description: "REST endpoints of the AutoScan backend." };

const ENDPOINTS: { method: string; path: string; desc: string }[] = [
  { method: "POST", path: "/api/detect-plate", desc: "Multipart upload field `file`. Query: save (default true), describe (default false). Returns every plate found." },
  { method: "GET", path: "/api/history", desc: "Your own scans, found by the cookie that the first saved scan sets. Query: limit, offset, q (plate search), state, verified." },
  { method: "GET", path: "/api/stats", desc: "Totals, verified count, average confidence, top states, scans per day for 7 days." },
  { method: "PUT", path: "/api/plates/{id}", desc: 'Body {"plate_number": "MH12AB1234"}. Re-validates and marks the read verified.' },
  { method: "DELETE", path: "/api/plates/{id}", desc: "Removes one of your own scans from history." },
  { method: "GET", path: "/api/health", desc: "Database status, loaded model names, optional integrations." },
];

const SAMPLE = `{
  "success": true,
  "plates_found": 1,
  "plates": [
    {
      "plate_number": "MH12DE1433",
      "formatted_plate": "MH 12 DE 1433",
      "is_valid_format": true,
      "series": "standard",
      "state_code": "MH",
      "state": "Maharashtra",
      "confidence": 94.2,
      "detection_confidence": 0.88,
      "ocr_confidence": 0.97,
      "char_confidences": [0.99, 0.99, 1.0, 0.98, 0.93, 0.97, 0.99, 0.99, 0.95, 0.98],
      "bbox_coordinates": [412, 538, 655, 601],
      "cropped_image": "data:image/jpeg;base64,...",
      "record_id": 128
    }
  ],
  "annotated_image": "data:image/jpeg;base64,...",
  "image_size": [1280, 960],
  "processing_time_ms": 104.6,
  "message": "Found 1 plate(s)"
}`;

export default function ApiDocsPage() {
  const host = API_BASE || "https://your-frontend.vercel.app";
  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-semibold tracking-tight">API</h1>
      <p className="mt-2 text-ink-soft">
        Everything the web app does goes through this REST API, so you can call it from a script, a CCTV pipeline or a mobile app. No key is needed
        on this demo. Interactive Swagger docs are at{" "}
        <a href={API_DOCS_URL} className="font-mono text-sm text-ink underline underline-offset-2">/docs</a>.
      </p>

      <div className="panel mt-8 divide-y divide-line">
        {ENDPOINTS.map((e) => (
          <div key={e.method + e.path} className="grid gap-1 px-4 py-3 sm:grid-cols-[70px_200px_1fr] sm:gap-3">
            <span className="font-mono text-xs font-semibold">{e.method}</span>
            <span className="font-mono text-[13px]">{e.path}</span>
            <span className="text-sm text-ink-soft">{e.desc}</span>
          </div>
        ))}
      </div>

      <h2 className="mt-10 font-medium">Read a plate with curl</h2>
      <pre className="mt-3 overflow-x-auto rounded-md bg-ink p-4 font-mono text-[13px] leading-6 text-white">
{`curl -F "file=@car.jpg" ${host}/api/detect-plate`}
      </pre>

      <h2 className="mt-10 font-medium">Python</h2>
      <pre className="mt-3 overflow-x-auto rounded-md bg-ink p-4 font-mono text-[13px] leading-6 text-white">
{`import requests

with open("car.jpg", "rb") as f:
    r = requests.post("${host}/api/detect-plate", files={"file": f}, params={"save": "false"})
for plate in r.json()["plates"]:
    print(plate["formatted_plate"], plate["state"], plate["confidence"])`}
      </pre>

      <h2 className="mt-10 font-medium">Response</h2>
      <pre className="mt-3 overflow-x-auto rounded-md border border-line bg-white p-4 font-mono text-[12.5px] leading-6">{SAMPLE}</pre>

      <h2 className="mt-10 font-medium">Errors</h2>
      <p className="mt-2 text-sm text-ink-soft">
        <code className="font-mono">400</code> not an image or unreadable, <code className="font-mono">413</code> over 8 MB,{" "}
        <code className="font-mono">404</code> unknown scan id, <code className="font-mono">422</code> bad plate text on update. A photo with no
        plate is not an error: it returns <code className="font-mono">success: false</code> and an empty list.
      </p>
    </div>
  );
}
