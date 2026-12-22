from pathlib import Path
import base64,json
cards=[]
def card(title,focus,prompt):
    cards.append(dict(title=title,focus=focus,prompt=prompt.strip()))
card("The anatomy takes center stage","Heart","""
Act as the product designer, motion designer and senior frontend engineer for CareGesture Micro. Implement this redesign in the current project. Deliver working code, compare before-and-after screenshots and fix regressions. Preserve the existing application, original assets, patient history, saved mappings, recognition rules and Windows launch flow.

The first impression should be a beautifully lit, gently beating anatomical heart suspended over a cool white work surface. The second thing a caregiver notices should be the current request and the controls to respond. A patient should always be able to ask for water in one action. These three goals decide which effects earn space.

Inspect app.tsx, viewer.ts, motion.ts, camera.ts, web/style.css, server.py, recognition.py, build.cjs, verify.py and the actual model registry. Compare desktop.png and mobile.png with a fresh baseline. Reuse the heart GLB, existing motion clocks, real model thumbnails and MediaPipe pipeline. Use the supplied medical dashboard as a reference for spacing and proportions. Establish an original CareGesture identity.

Work through every following pass in order. Capture a baseline first. Implement and verify each pass before continuing. Keep changes reviewable. Never replace working interactions with static artwork or hardcoded data. Keep source edits separate from compiled files. If a dependency is unavailable, use the existing stack where practical and document remaining limitations.
""")
card("Shape the workspace","Skeleton","""
Compose a 1440 × 900 desktop overview. Use a 72 px header, 32 px outer margins and 20 px gutters. Start with 292 px on the left, a fluid center and 304 px on the right. At 1280 px use minimum rail widths of 248 px. Give the model more space than either rail. Keep the five manual actions and the first pending request visible at 1366 × 768.

Header — original blue hand-and-heart mark, CareGesture Micro wordmark, four navigation destinations, connection status and patient settings. Keep the current Overview, Calibration, Analysis and History destinations. Include the anatomy library in the viewer.

Left — compact patient identity, live camera with permission and retry states, recognition metrics and calibration action. Right — stable manual request buttons with distinct line icons and a separate scrollable request queue. Center — edge-to-edge anatomy stage with a quiet title at upper left, tool rail at upper right, camera presets below and an organ dock. Lower row — synchronized movement graph, recognized gestures and request history.

Eliminate duplicate patient initials, competing borders, redundant headings and empty decorative badges. Let open space separate groups. In the idle state, show a useful camera action and simple empty states. Never add stock vitals or pretend the camera is active.
""")
card("Build the glass system","Brain","""
Create reusable tokens in web/style.css. Use #F4F7FA for the canvas, #FFFFFF for reading surfaces, #142534 for ink, #526579 for secondary text, #E1E8ED for separators, #087CE5 for accents, #0064BD for primary buttons, #0E9DA6 for motion traces and #D94F54 for attention. Pair status colors with icons and text. Keep actual tissue colors intact.

Use Plus Jakarta Sans for titles and DM Sans for interface copy, with reliable system fallbacks. Set the model title at 26/32, panel headings at 17/24, body at 15/22 and supporting labels at 13/18. Use tabular digits. Use a 4 px spacing base, 20–24 px major radii and 12–14 px controls.

Use three depths. Keep dense text surfaces opaque. Give panels a restrained shadow, 0 8px 30px rgba(26,61,98,.055). Apply liquid glass to the nav indicator, viewer controls and dock with a 76–88% white tint, 18–24 px backdrop blur, narrow white inner edge and subtle cool reflected light. Use a small specular highlight that follows pointer position only on hover-capable devices. Preserve text contrast over every model. Provide opaque fallbacks for unsupported blur, forced colors and reduced transparency.

Use shallow inset relief on sliders, soft rounded depth on action icons and restrained iridescence only at active glass edges. The product should still look coherent with all blur disabled.
""")
card("Light the anatomy","Lungs","""
Build one reusable studio lighting setup around the existing Three.js renderer. Use a large soft key above and to one side, a broad fill, a subtle rear rim and a contact shadow beneath the model. Tune exposures on the heart, pale skeleton and brain before applying defaults. Preserve texture color spaces and original materials. Implement subtle tissue transmission or a low-cost scattering approximation only on suitable soft tissue. Avoid applying wet reflections to bone.

Behind the organ, layer a white-to-ice-blue mesh gradient, a diffused radial spotlight and a very faint dot grid or fine noise. Sample a restrained accent from the selected organ for a subtle ambient reflection. Keep the backdrop bright and the silhouette crisp. On desktop allow a maximum 4 px background parallax with no camera drift. Freeze parallax while dragging, measuring or selecting.

Add selective Fresnel rim lighting for focus. Reserve soft bloom and ambient occlusion for capable hardware. Use atmospheric rays, low-density particles and shallow depth of field only in the optional presentation view. Keep labels and controls sharp. Set camera framing from actual bounds and aspect ratio on load, resize and fullscreen. Check every model for clipping and overlap with controls.
""")
card("Choreograph the organ dock","Heart","""
Replace the five fixed thumbnails with a scrollable, keyboard-accessible dock built from the full runtime catalog. Use actual transparent thumbnails, short names, a selected-state outline and one moving blue indicator. Show a visible continuation affordance when items overflow. Preserve View all and searchable structure names. Center the selected item without moving the page.

On fine pointers, lift the hovered thumbnail up to 4 px and magnify it to 1.10 inside a fixed hit area. On touch, use a pressed state. Give the nav pill a spring transition with no visible oscillation. Animate the selected thumbnail toward the viewport using a shared-element transition, then resolve to the loaded GLB. A slow load should keep the previous model visible with a progress indicator and retry action. Cancel stale loads on rapid switches.

On the first successful model load, reveal the silhouette with a soft scan plane and a 500–700 ms wireframe-to-solid transition. Make this skippable. For later switches, use a brief masked dissolve. Offer a particle reconstruction transition only in presentation mode. Sample a capped set of vertices from real geometry and release buffers on completion. Do not block manual requests for transitions or require an intro screen.
""")
card("Animate each system","Spine","""
Refine motion.ts and its integration with viewer.ts. Use the existing normalized three-dimensional model space. Share phase across connected meshes. Verify actual mesh names, axes and pivots before binding motion. Keep animation illustrative, visibly labeled and independent of patient data. Provide pause, replay, speed and a scrubber with a reset-to-rest action. Respect reduced motion at startup.

Heart — coordinated asymmetric contraction, gentle apex twist and relaxation. Add vessel flow only where an identifiable path exists.
Lungs — move the lower regions more than the upper airway during expansion and recoil. Keep the airway anchored.
Brain — restrained traveling surface impulses. Do not describe a surface effect as measured neural activity.
Skeleton — rotate supported rib groups around their attachments and coordinate sternum motion. Keep rigid bones rigid.
Spine — slight articulated flexion with traveling highlights along identified nerve meshes.
Digestive tract — local waves along the tract where the path is available. Avoid pinching every organ at the same height.
Eyes and ears — paired gaze around individual eyeball centers, subtle pupil response and a separate sound-wave cue over supported auditory structures.
Thyroid — coordinated swallowing movement with nearby airway anatomy.
Female reproductive system — subtle localized uterine waves. Male reproductive system — restrained vascular pulsation on supported vessel geometry.

Where geometry is insufficient, use an explicitly illustrative highlight or omit the unsupported detail. Preserve neutral poses, prevent seams and verify that picking remains aligned with the animated surface. Freeze at a verified pose when precise selection is required.
""")
card("Turn inspection into a tool","Eyes & ears","""
Implement a compact vertical glass toolbar for rotate, pan, zoom, reset, fullscreen, layers and inspection. Keep the main actions obvious and group advanced options in a drawer. Use smooth camera orbit and a short focus move to selected geometry. Refit the camera to the selection with a safe margin. Provide front, back and side presets only after verifying each export orientation.

Add occlusion-aware labels anchored to the actual mesh, thin leader lines and keyboard-accessible structure search. Keep labels out of the tool rail and off each other. Include isolate, hide, restore, opacity, wireframe and an illustrative X-ray shader. Add an adjustable clipping plane with axis selection and a reset action. Clearly distinguish an open cut surface from a real anatomical cross-section. Offer an exploded view only for mapped separable parts with known assembly positions.

For discomfort reporting, stop motion, preserve the request ID, select a model or region, highlight the chosen location and show the exact label before confirmation. Allow cancel, correction and return to the queue. Save only confirmed patient-reported information. Never infer diagnosis or severity. Offer a body-region text alternative for people who cannot use the viewer. Keep annotations and screenshot exports free of patient identifiers by default.
""")
card("Make motion useful","Brain","""
Build a shared motion vocabulary for the entire app. Use 100–140 ms for press feedback, 160–220 ms for hover and focus, 240–320 ms for drawers and 450–650 ms for camera travel. Use cubic-bezier(.22,1,.36,1) for entrances. Prefer transform and opacity. Coordinate one short initial reveal with no delay on essential actions.

Implement morphing play/pause icons, a sliding active tab, spring toggles, an expanding details panel, short acknowledgment checkmarks and a restrained ripple on manual activation. Use subtle magnetic hover and tilt only on decorative thumbnail art. Keep actual button positions fixed. Focus the first actionable control in a dialog, trap focus, support Escape and restore focus when it closes.

New requests should enter once, keep a stable timestamp and remain visible until handled. Animate a pending request indicator once. Reserve sound for opt-in announcements. Make the notification center show actual events and pending counts. Avoid continuous pulsing, confetti, distracting cursor replacements and color-only status changes.

In reduced-motion mode replace moving transitions with immediate state changes. Disable parallax, particle transitions and camera fly-throughs. Retain the same information and controls.
""")
card("Visualize hand tracking","Eyes & ears","""
Use the existing webcam and MediaPipe landmarks. Mirror the video and overlay together. Draw 21 precise landmarks, thin connecting segments, a distinct fingertip marker, and a short fading motion trail. In the analysis workspace provide an optional magnified fingertip lens and a baseline ghost position. Hide these when no hand is detected.

Give calibration a circular, time-accurate 20-second rest indicator, a clear 3–5 sample counter and a repeat action. Show tracking loss, poor lighting, camera denial, model download failure and reconnection explicitly. Preserve patient-specific mappings. Keep automatic submission paused during setup and validation.

Show the current gesture, match score and actual tracking state. If displaying dwell progress, source it from the recognition engine. Keep the existing one-second stability requirement above 0.8 and the 30-second duplicate merge. A confidence score must not imply clinical certainty. Never fabricate progress, landmarks or measurements. Manual actions remain available during camera failure.
""")
card("Design the data surfaces","Digestive tract","""
Give Analysis a synchronized raw-versus-filtered movement chart, time axis, legend, selectable fingertip where data exists, FFT spectrum with the 4–12 Hz band shaded, and a discrete request timeline. Use real sample time and units. Show an unavailable state for insufficient sampling. Provide keyboard-readable values and a text summary. Draw lines progressively from real samples without decorative ECG traces.

Use a consistent blue raw trace and teal filtered trace with distinct line styles. Keep vertical scales stable enough to compare windows. Add a scrub cursor, pause display, time-range controls and a clear return-to-live action. Pausing a chart must not stop recognition. Use gentle numeric interpolation only for noncritical summaries.

Style History as a readable event list with filters for request type, source, status and date. Preserve acknowledgment, resolution and confirmed location. Show actual model evaluation results only when supplied. Give empty charts a short explanation. Keep demonstration data separate from saved sessions with a persistent demo label.
""")
card("Adapt to bedside use","Thyroid","""
Create a dark option with a midnight-blue canvas, muted navy surfaces, accessible white text and carefully rebalanced glass. Preserve tissue colors and avoid overexposure. Add system, light and dark preferences plus high contrast, larger type, reduced motion, reduced transparency and automatic graphics quality. Persist visual preferences locally.

On phones, keep a fixed accessible five-action dock above the safe area. Reserve enough page padding that no content is covered. Keep pending requests reachable before long analytics. Use a bottom sheet for tools, a compact horizontal model rail and a large fullscreen viewer. At 320 px and 390 px, prevent clipped text, hidden controls and sideways page scroll. On tablets, prioritize the central viewer and collapse secondary rails into accessible drawers. Keep essential controls usable in landscape and at 200% zoom.

Use at least 48 px touch targets for patient actions, visible focus rings and semantic names. Support keyboard operation without WebGL or a camera. Add a quiet overview mode and a deliberate presentation mode. Presentation mode may use cinematic camera paths, soft atmospheric particles and glass labels. Exit immediately on user interaction. Never obscure an incoming request.
""")
card("Prove the finish","Heart","""
Run the build and verify the actual result. Keep React, Three.js, the existing esbuild workflow and FastAPI unless a specific limitation requires a change. Prefer CSS, Web Animations and existing Three.js utilities. Add a motion library only when it materially improves a feature. Avoid competing render loops and duplicate canvas contexts.

Load only the active GLB and lightweight preview assets. Reuse bounded caches. Dispose of geometry, textures, shader passes, observers and timers. Stop rendering hidden scenes. Throttle nonessential UI updates independently of recognition. Reduce pixel ratio, postprocessing, particles and glass blur on slow devices. Target smooth interaction at 60 fps on capable desktops and 30 fps on lower-powered devices. Report measured results with device context or label them unmeasured.

Run node build.cjs, python test_local.py, python verify.py and python verify.py motion where supported. Extend tests to assert motion changes and pause stability. Check rapid switching, offline failure, one-mesh selection, fullscreen dialogs, location confirmation, duplicate merging, manual actions without camera access, and keyboard navigation. Verify each available model. Test with isolated data.

Capture before/after views at 1440 × 900, 1366 × 768, 1024 × 768 and 390 × 844. Include a glass detail, a selected mesh, a pending request and the dark theme. Inspect the captures, fix clipping and contrast, then rerun. Return changed files, runnable launch steps, measured checks and any unfinished items. Distinguish browser tests, synthetic landmark checks and physical webcam verification. Preserve the research-prototype notice.
""")
