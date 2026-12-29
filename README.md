# AutoScan

Reads vehicle number plates from photos. Upload, paste or take a picture, and AutoScan finds every plate in the frame, reads it character by character, and checks it against the Indian RTO format to tell you the state.

![Scan page](docs/screenshots/scan.png)

**What it does**

- Finds up to 5 plates per photo with a YOLOv9-tiny detector trained only on licence plates
- Reads each plate with a CCT (Compact Convolutional Transformer) OCR model, with a confidence for every character
- Validates standard (`MH 12 DE 1433`) and Bharat series (`22 BH 1234 AA`) plates, fixes O/0, I/1, B/8 style swaps by position, maps the RTO code to one of 36 states and UTs
- Scan history with search, inline correction (marks the read as verified), CSV export
- Private without a login: each browser sees, corrects and deletes only its own scans
- Dashboard: totals, share of valid Indian plates, scans per day, top states
- REST API with Swagger docs, usable from scripts or a CCTV snapshot job
- Runs on CPU in about 100 ms per photo. No paid vision API involved

Optional, only when keys are set: Cloudinary stores original photos, Gemini adds a short vehicle description.

## Stack

| Layer | Tech |
|---|---|
| Models | [open-image-models](https://github.com/ankandrew/open-image-models) YOLOv9-t (7.5 MB), [fast-plate-ocr](https://github.com/ankandrew/fast-plate-ocr) CCT-S v2 (5.1 MB), ONNX Runtime |
| API | FastAPI, SQLAlchemy, PostgreSQL (SQLite fallback for local runs), OpenCV |
| Web | Next.js 15 (App Router), TypeScript, Tailwind |
| Delivery | Docker (models baked into the image, non-root), GitHub Actions (tests, build, container smoke test, Trivy scan), Dependabot |
| Hosting | Render free (API, Docker), Vercel hobby (web), Neon free (Postgres) |

```
browser ──> Next.js on Vercel ──/api/* rewrite──> FastAPI on Render ──> Neon Postgres
                                                   │
                                                   ├─ YOLOv9-t plate detector (ONNX)
                                                   ├─ CCT plate OCR (ONNX)
                                                   └─ Indian format rules + state lookup
```

The browser only ever talks to the Vercel domain. Next.js forwards `/api/*` and `/docs` to the API, so there is no CORS setup and no backend URL in the JS bundle.

## Run locally

With Docker:

```bash
docker compose up --build
# web: http://localhost:3000   api docs: http://localhost:8000/docs
```

Without Docker:

```bash
cd backend
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload            # uses SQLite if DATABASE_URL is empty

cd ../frontend
npm install
npm run dev                              # talks to http://localhost:8000
```

Open http://localhost:3000. The first start finds an empty database and adds 50 sample scans by itself, so the dashboard and the history are filled. The plates are made up and their pictures are drawn. Everyone sees the sample scans, and nobody can change them. A database that already has scans is not changed, and nothing is added on Render. `SEED_DEMO=false` switches it off. The first start also downloads the two models (about 13 MB), so it needs the internet.

Tests:

```bash
cd backend && pip install pytest httpx && python -m pytest -q
```

## Deploy for free

1. **Database:** create a free project on [Neon](https://neon.tech) and copy the connection string.
2. **API on Render:** New > Blueprint, pick this repo. `render.yaml` creates a free Docker web service. Paste the Neon URL into `DATABASE_URL`. First build takes a few minutes.
3. **Web on Vercel:** import the repo, set Root Directory to `frontend`, add env var `API_PROXY_TARGET=https://<your-render-service>.onrender.com`, deploy.

The free Render instance sleeps after 15 idle minutes. The web app pings `/api/health` on load, so it is usually awake by the time you pick a photo.

## API

| Method | Path | |
|---|---|---|
| POST | `/api/detect-plate` | multipart `file`; query `save`, `describe` |
| GET | `/api/history` | `limit`, `offset`, `q`, `state`, `verified` |
| GET | `/api/stats` | dashboard numbers |
| PUT | `/api/plates/{id}` | `{"plate_number": "MH12AB1234"}` |
| DELETE | `/api/plates/{id}` | |
| GET | `/api/health` | DB and model status |

```bash
curl -F "file=@car.jpg" http://localhost:8000/api/detect-plate
```

The first saved scan sets a cookie, and `/api/history`, `/api/stats`, `PUT` and `DELETE` only work on the scans saved with that cookie (plus the read-only samples). A script that needs its history keeps the cookie:

```bash
curl -c jar -b jar -F "file=@car.jpg" http://localhost:8000/api/detect-plate
curl -b jar http://localhost:8000/api/history
```

Clearing the browser's cookies loses access to its old scans. They stay in the database.

## Screens

| Dashboard | History |
|---|---|
| ![Dashboard](docs/screenshots/dashboard.png) | ![History](docs/screenshots/history.png) |

## Known limits

- Two-row plates (bikes, autos) are read as a single line and may come out in the wrong order.
- Very small, blurred or steeply angled plates can be missed.

## Credits

Detector and OCR models by [ankandrew](https://github.com/ankandrew), MIT licensed. Sample photo from the fast-alpr repository (MIT).

Built by [Munna Kumar](https://github.com/CodeWithMunnaX).
