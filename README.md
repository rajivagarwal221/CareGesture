# CareGesture Micro

Run `python server.py` from this folder and open http://127.0.0.1:8765/. The compiled frontend is included. On a different PC install Python dependencies with `python -m pip install -r requirements.txt`. For frontend changes run `npm install` and `npm run build`.

The server is intended for one local research station. Use pseudonymous test identifiers. SQLite stores request history in care.sqlite. Calibration samples stay in browser local storage per identifier. The browser processes camera images and sends hand landmarks to the local server. Stop the camera when finished. This prototype is unsuitable for emergencies, real patient records or clinical decisions.

## Trial

1. Select a profile using the pencil. Use the five manual buttons with the camera off to test request logging. Repeats of the same kind merge for 30 seconds. A discomfort request can be annotated by choosing a model, optionally selecting a mesh and confirming the reported location.
2. Start the camera. The MediaPipe model loads from Google's model storage on demand unless you place a compatible `hand_landmarker.task` under web/. WASM is included. Google Fonts uses local fallback fonts offline.
3. Open Calibration and rest one hand in frame for 20 seconds. Choose a movement and action, then record 3–5 one-second examples for every movement you intend to use. Validate the match before leaving Calibration. Automatic submissions are paused there. During use, sustained movements are easier to match than short taps. The displayed confidence is a relative nearest-template score, not a clinically validated probability.
4. Analysis shows the index finger trace in normalized coordinates, the spectrum for all fingertips and band power when sampling supports it. Results are experimental. Provide an optional evaluation.json array at the project root with fields model, accuracy, precision, recall, macroF1, missedRequests, falseAlertsPerHour and matrix (array of rows). No trained evaluation models ship with this application.
5. Place GLBs in the root or 3D models folder and refresh. Match names to PNG previews in the root. Drag to rotate, scroll to zoom, right-drag to pan. View directions are relative to the export. Review anatomical orientation and model licensing before distribution.

## Verification

`python test_local.py` runs isolated API and synthetic landmark checks. `python verify.py` exercises the UI with a local Playwright Chromium installation and in-memory request database. `python verify.py models` regenerates thumbnails from GLBs using the bundled viewer test module. Install Playwright and Chromium for browser checks.

