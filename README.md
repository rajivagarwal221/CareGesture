# CareGesture Micro

AI-assisted communication research prototype with an interactive Three.js anatomy viewer.

## Run locally (Windows)

1. Install Python dependencies: `python -m pip install -r requirements.txt`.
2. Double-click **Start CareGesture.cmd**, or run `python launch.py`.
3. For server-only operation, run `python server.py` and open the URL printed by the terminal.

The compiled frontend is included in the local workspace. To rebuild from source, install Node dependencies with `npm install`, then run `npm run build`.

## Project layout

| Folder | Contents |
|---|---|
| `src/` | React interface, Three.js viewer, camera, motion and browser recognition integration |
| `backend/` | FastAPI server, recognition pipeline and local launch logic |
| `web/` | Served HTML, CSS, thumbnails, generated JavaScript and MediaPipe WASM |
| `3D models/` | Original 10 anatomical GLBs, unchanged |
| `data/` | Private SQLite data, excluded from version control |
| `tests/` | Isolated recognition, UI, motion, performance and deployment verification |
| `scripts/` | Cloudflare Pages packaging and design-deck generation |
| `docs/` | Model sources, licensing notes, design prompts and original screenshots |
| `review/` | Previous screenshots, comparisons, recording, QA logs and generated deployment assets (local only) |

The root contains the Windows launcher, Python entry points, build configuration and dependency manifests. Run commands from the project root.

## Use the prototype

- Select a pseudonymous profile. Manual requests work without a camera. Duplicate requests merge within 30 seconds. A discomfort request can be annotated by selecting a model or structure and confirming the reported location.
- Start the webcam when needed. MediaPipe loads its task model on demand, or reads a compatible local `web/hand_landmarker.task`. Camera images stay in the browser and landmarks are sent to the local server.
- In Calibration, record 20 seconds of rest and 3–5 one-second examples per selected gesture. Automatic submission is paused during setup.
- Analysis uses normalized movement coordinates. The displayed confidence is a relative match score. Optional evaluation results can be supplied in `evaluation.json` at the root.
- Put additional licensed GLBs in `3D models/` and matching WebP thumbnails in `web/thumbs/`. Review anatomical orientation, mesh names and rights before redistribution.

CareGesture Micro is a research prototype and is unsuitable for emergencies or clinical diagnosis. Use test identifiers and avoid real patient data.

## Verification and deployment

Install Playwright and Chromium for browser checks.

| Command | Purpose |
|---|---|
| `python -m tests.test_local` | API and synthetic landmark tests |
| `python -m tests.verify` | Browser request workflow |
| `python -m tests.verify motion` | Motion and picking checks |
| `python -m tests.studio_check poses` | Camera framing |
| `python -m tests.showcase_check` | Anatomy, mobile, and presentation controls |
| `python -m tests.render_check` | Rendering performance |
| `python -m tests.render_check economy` | Economy rendering performance |
| `python -m scripts.pages_build` | Create allowlisted Pages files in `review/public/` |
| `python -m tests.pages_check` | Verify staged public assets and browser recognition |
| `python -m scripts.export_deck` | Regenerate the design prompt deck |

Production: https://caregesture-micro.pages.dev/

See [model sources and licensing](docs/MODEL-SOURCES.md) for anatomical limitations and missing assets.
