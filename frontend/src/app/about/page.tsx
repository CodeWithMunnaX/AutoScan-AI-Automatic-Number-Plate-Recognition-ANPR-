import type { Metadata } from "next";

export const metadata: Metadata = { title: "About" };

export default function AboutPage() {
  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-semibold tracking-tight">About</h1>
      <div className="mt-4 space-y-4 leading-7 text-ink-soft">
        <p>
          AutoScan reads vehicle number plates from photos. It started as a college ANPR project and was rebuilt around two purpose-trained
          models after the first version, a general vehicle detector plus colour heuristics, missed too many plates.
        </p>
        <p>
          Typical uses are parking entry logs, society gate registers and fleet yards: places where someone currently writes plate numbers
          into a notebook. The API makes it easy to plug into a CCTV snapshot job.
        </p>
      </div>

      <h2 className="mt-10 font-medium">Engineering notes</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-ink-soft">
        <li>Both models are ONNX files baked into the Docker image, so cold starts don&apos;t download anything.</li>
        <li>Inference runs in a worker thread, the event loop stays free for other requests.</li>
        <li>Indian format rules are plain Python with unit tests, kept separate from the models so they can change without retraining.</li>
        <li>CI runs the backend tests (including a real image through both models), a type-checked frontend build and a container scan.</li>
        <li>Everything runs on free tiers: Render for the API, Vercel for the web app, Neon or Render for Postgres.</li>
      </ul>

      <h2 className="mt-10 font-medium">Credits</h2>
      <p className="mt-3 text-ink-soft">
        Detector from{" "}
        <a className="underline" href="https://github.com/ankandrew/open-image-models">open-image-models</a>, character reader from{" "}
        <a className="underline" href="https://github.com/ankandrew/fast-plate-ocr">fast-plate-ocr</a>, both MIT licensed.
      </p>

      <div className="panel mt-10 flex flex-wrap items-center justify-between gap-4 p-4">
        <div>
          <p className="font-medium">Munna Kumar</p>
          <p className="text-sm text-ink-soft">Full stack and ML engineer</p>
        </div>
        <div className="flex gap-2">
          <a className="btn-line" href="https://github.com/CodeWithMunnaX">GitHub</a>
          <a className="btn-dark" href="https://github.com/CodeWithMunnaX/AutoScan-AI-Automatic-Number-Plate-Recognition-ANPR-">Source code</a>
        </div>
      </div>
    </div>
  );
}
