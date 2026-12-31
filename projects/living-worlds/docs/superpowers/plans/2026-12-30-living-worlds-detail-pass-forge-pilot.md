# Living Worlds Detail Pass — Forge Pilot Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Raise item quality in the dwarven forge from bare primitives to crafted objects via a reusable geometry toolkit + procedural texture module, piloted on the anvil and great furnace, with before/after screenshots for Jon's checkpoint.

**Architecture:** Two new modules — `src/detail.js` (compound-geometry helpers: rounded boxes, lathe profiles, extruded profiles, gear teeth, seeded greeble scatter) and `src/textures.js` (seeded canvas-generated panel/rivet/weathering/heat-stain maps). The anvil moves to its own `src/anvil.js` as a compound construction; the furnace gains buttresses, a flue cowl, and texture maps. All new code is pure JS + Three.js, testable with `node --test` (geometry) and Playwright (textures, visuals, FPS).

**Tech Stack:** Three.js 0.160 (existing), Vite 5 (existing), node:test (built-in), Playwright (existing dep).

**Spec:** `docs/superpowers/specs/2026-12-30-living-worlds-detail-pass-design.md`

**Scope boundary:** This plan delivers the pilot (anvil + furnace) and the shared modules. The forge-wide rollout and the colony pass are a separate plan written after Jon approves the pilot screenshots (spec: "Rollout (after pilot approval)").

## Global Constraints

- Everything procedural: runtime canvas textures, code-built geometry. No image files, no downloads.
- Bundle stays under 600 KB per world (forge currently ~517 KB).
- No changes to animation logic, world layout, or composition. Only item quality.
- Test scripts use relative paths only (no absolute `C:\Users\...` paths) so the secret scanner stays clean.
- Dev server on port 5173 must be running for visual tests (`npm run dev` in `living-worlds/dwarven-forge`).

## Review Focus

- Textures wash out the forge palette (warm iron/brass/stone hues must survive) → Task 3 samples average hue of generated maps and asserts it stays in the forge palette family.
- Texture generators are nondeterministic across reloads (same seed must give identical output) → Task 3 asserts identical data URLs for the same seed.
- Detail pass regresses playback FPS → Task 1 captures a baseline, Task 6 asserts FPS >= 90% of baseline.
- Bundle grows past 600 KB → Task 6 asserts build size.
- Items stop reading at the isometric default view (close-ups look good, wide shot regresses) → Task 6 re-captures default-view and includes it in the checkpoint pack for Jon's eyes.
- Scene throws console errors after module wiring → Task 4/5 visual tests assert zero page errors.

---

### Task 1: Test harness, pilot camera views, before-shots, FPS baseline

**Files:**
- Modify: `living-worlds/dwarven-forge/capture-screenshots.js` (add `zoom` support per shot, optional `--tag <suffix>` output suffix, add `anvil-close` view)
- Modify: `living-worlds/dwarven-forge/package.json` (add `test` and `test:visual` scripts)
- Create: `living-worlds/dwarven-forge/test/perf.js` (Playwright FPS/p95 measurement)
- Create: `living-worlds/dwarven-forge/test/visual-diff.js` (helper: pixel-diff two PNGs in a headless page, returns differing-pixel fraction within a center crop)
- Create: `living-worlds/screenshots/dwarven-forge/perf-baseline.json`

**Interfaces:**
- Produces: `capture-screenshots.js [--tag SUFFIX]` writes `screenshots/dwarven-forge/<name>[-SUFFIX].png`; shot config gains optional `zoom` (applied via `camera.zoom` + `updateProjectionMatrix()`).
- Produces: `node test/perf.js` prints and writes `{ fps, p95FrameMs, sampleSeconds: 10 }` to `perf-baseline.json` (path arg, default `../screenshots/dwarven-forge/perf-baseline.json`).
- Produces: `test/visual-diff.js` exports `diffFraction(page, pngABuffer, pngBBuffer, crop = 0.4) -> number` (0..1).
- package.json scripts: `"test": "node --test test/unit/"`, `"test:visual": "node test/visual.test.js"`.

- [ ] **Step 1: Extend capture script** — add `zoom` to the evaluate block (`camera.zoom = zoom ?? 1; camera.updateProjectionMatrix()`), add shot `{ name: 'anvil-close', position: [-32, 7, -17], target: [-40, 2.5, -25], zoom: 6 }` (station sits at [-40,0,-25]; ortho frustum is 90 units tall so zoom 6 makes the ~4-unit anvil fill a useful fraction of frame), and accept `--tag` to suffix output filenames.
- [ ] **Step 2: Capture before-shots** — Run: `node capture-screenshots.js --tag before` (server on 5173). Expected: 5 PNGs including `anvil-close-before.png`, `furnace-close-before.png`. Eyeball that the anvil is legible in `anvil-close-before.png`; adjust zoom/position if not.
- [ ] **Step 3: Write perf script** — `test/perf.js`: launch headless chromium, goto localhost:5173, wait for `window.__threeApp`, then measure rAF deltas in-page for 10 s, compute fps + 95th-percentile frame time, write JSON to the baseline path.
- [ ] **Step 4: Run perf, save baseline** — Run: `node test/perf.js`. Expected: JSON file with plausible fps (>= 30 on this box). Commit the baseline.
- [ ] **Step 5: Write visual-diff helper** — `test/visual-diff.js` as specified in Interfaces.
- [ ] **Step 6: Commit** — `git add living-worlds/dwarven-forge/capture-screenshots.js living-worlds/dwarven-forge/package.json living-worlds/dwarven-forge/test/ living-worlds/screenshots/dwarven-forge/` then `node C:\Users\jstap\bin\secret-scan.mjs --staged` and `git commit -m "test: harness, pilot views, before-shots, perf baseline for detail pass"`.

---

### Task 2: Geometry toolkit (`src/detail.js`)

**Files:**
- Create: `living-worlds/dwarven-forge/src/detail.js`
- Create: `living-worlds/dwarven-forge/test/unit/detail.test.js`

**Interfaces:**
- Produces (all exported from `src/detail.js`):
  - `seededRandom(seed: number): () => number` — deterministic PRNG in [0,1).
  - `roundedBox(w: number, h: number, d: number, radius?: number, smoothness?: number): THREE.BufferGeometry` — wraps `RoundedBoxGeometry` from `three/examples/jsm/geometries/RoundedBoxGeometry.js`; defaults radius 0.08, smoothness 2.
  - `lathe(profile: Array<[number, number]>, segments?: number): THREE.BufferGeometry` — profile entries are `[radius, y]`; default segments 24.
  - `extrudeProfile(points: Array<[number, number]>, depth: number, bevel?: number): THREE.BufferGeometry` — `ExtrudeGeometry` with `bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2`, centered on origin (translate by `-depth/2` on Z).
  - `gearGeometry(teeth: number, radius: number, toothDepth: number, thickness: number): THREE.BufferGeometry` — `THREE.Shape` with `teeth` trapezoid teeth around `radius` (tooth height `toothDepth`), extruded to `thickness`, centered.
  - `scatterGreebles(count: number, bounds: { x: [number, number], y: [number, number], z: [number, number] }, seed: number): Array<{ position: [number, number, number], rotation: [number, number, number], scale: number }>` — deterministic scatter via `seededRandom`.

- [ ] **Step 1: Write failing unit tests** — `test/unit/detail.test.js` using `node:test` + `node:assert`:
  - `seededRandom(42)` twice produces identical sequences (5 values each).
  - `roundedBox(2,1,1)` returns BufferGeometry with position attribute, bounding box ~2x1x1 (tolerance 0.2 for bevel).
  - `lathe([[1,0],[1.2,0.5],[0.8,1],[0,1.2]])` has bounding box x/z within [-1.2, 1.2], y within [0, 1.2].
  - `extrudeProfile([[-1,-1],[1,-1],[1,1],[-1,1]], 2)` bounding box z within [-1, 1] plus bevel tolerance.
  - `gearGeometry(12, 5, 1, 1)` bounding box x/y within [-6.2, 6.2] (radius + toothDepth + bevel slack), and vertex count > 200 (proves teeth exist, not a plain cylinder).
  - `scatterGreebles(10, {x:[-1,1],y:[0,1],z:[-1,1]}, 7)` returns 10 items, all within bounds, identical across two calls.
- [ ] **Step 2: Run tests, verify they fail** — Run: `npm test`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement `src/detail.js`** per the signatures above. Import RoundedBoxGeometry from the three examples path (already proven to work via the OrbitControls import pattern in main.js).
- [ ] **Step 4: Run tests, verify they pass** — Run: `npm test`. Expected: all PASS.
- [ ] **Step 5: Commit** — secret-scan --staged, then `git commit -m "feat: geometry detail toolkit for living worlds detail pass"`.

---

### Task 3: Texture module (`src/textures.js`)

**Files:**
- Create: `living-worlds/dwarven-forge/src/textures.js`
- Create: `living-worlds/dwarven-forge/test/unit/textures.smoke.test.js` (import-safety only)
- Modify: `living-worlds/dwarven-forge/test/visual.test.js` (create; texture assertions run here)

**Interfaces:**
- Produces: `makeTextureSet(seed?: number = 1337)` returning
  `{ weatheredMetal: TexPair, panel: TexPair, rivetBand: TexPair, heatStain: TexPair, wood: TexPair }`
  where `TexPair = { map: THREE.CanvasTexture, roughnessMap: THREE.CanvasTexture }`.
  All canvases 256x256, `wrapS/wrapT = RepeatWrapping`, color maps `colorSpace = THREE.SRGBColorSpace`, roughness maps left in default (linear) color space.
- Visual characteristics (canvas drawing, seeded): weatheredMetal = dark iron base + vertical grime streaks + speckle; panel = iron base + rectangular seam grid + bolt dots at seam intersections; rivetBand = brass base + rows of rivet studs with highlight/shadow; heatStain = iron base + warm orange/black discoloration gradients (used near furnace openings); wood = brown base + grain lines + knots.
- `makeTextureSet` caches by seed (second call with same seed returns the same object).

- [ ] **Step 1: Write failing smoke test** — `test/unit/textures.smoke.test.js`: importing `src/textures.js` in Node (no DOM) does not throw (module top-level must not touch `document`), and `makeTextureSet` is a function.
- [ ] **Step 2: Run, verify fail** — Run: `npm test`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement `src/textures.js`** — canvas generators per the interface above. Keep each generator <= 40 lines; reuse one `makeCanvas(size)` helper.
- [ ] **Step 4: Extend visual test with texture assertions** — in `test/visual.test.js` (Playwright): load a page that imports the module, call `makeTextureSet(1337)` and `makeTextureSet(1337)` again plus `makeTextureSet(999)`; assert: (a) each map canvas is 256x256, (b) non-blank (stddev of sampled pixels > 8), (c) same seed → identical `toDataURL()`, (d) different seed → different `toDataURL()`, (e) average RGB of each color map stays in the forge palette family (warm iron/brass/wood hues: R >= B on average for weatheredMetal/rivetBand/wood/heatStain; panel may be neutral gray).
- [ ] **Step 5: Run visual test** — Run: `npm run test:visual` (server on 5173). Expected: PASS for texture section. (The structural/visual sections added in Tasks 4-5 are stubbed with passing placeholders for now.)
- [ ] **Step 6: Commit** — secret-scan --staged, `git commit -m "feat: procedural texture module for forge materials"`.

---

### Task 4: Compound anvil (pilot item 1)

**Files:**
- Create: `living-worlds/dwarven-forge/src/anvil.js`
- Modify: `living-worlds/dwarven-forge/src/structures.js` (replace the two-box anvil in `buildWorkstations` with `createAnvil(textures)`)
- Modify: `living-worlds/dwarven-forge/src/main.js` (expose `scene` and `renderer` on `window.__threeApp`)
- Create: `living-worlds/dwarven-forge/test/unit/anvil.test.js`
- Modify: `living-worlds/dwarven-forge/test/visual.test.js` (anvil structure + after-shot assertions)

**Interfaces:**
- Consumes: `roundedBox`, `extrudeProfile`, `lathe`, `seededRandom` from `src/detail.js`; `TexPair` objects from `src/textures.js` (all optional — `createAnvil(textures = {})` must work without them).
- Produces: `createAnvil(textures?: object): THREE.Group` — group named `'anvil'`, positioned so its base sits at y=0, total height <= 3.2, footprint <= 4.5 x 3.0. Children (minimum 6, each named): `anvil-stand-base` (roundedBox, weatheredMetal or plain dark material), `anvil-stand-step` (smaller roundedBox stacked on base), `anvil-waist` (tapered form via lathe or scaled roundedBox), `anvil-head` (extrudeProfile of an anvil side silhouette INCLUDING the horn curve — points traced clockwise: heel step, waist, face, horn taper to a point), `anvil-hardy-hole` (dark inset box sunk into the top face, slightly larger than the hole reads as), `anvil-heel-step` (small roundedBox at the back). Materials: head/stand use `textures.weatheredMetal` maps when provided, else the current 0x2a2a2a MeshStandardMaterial. All meshes castShadow.
- `main.js` change: `window.__threeApp = { camera, controls, renderer, scene }` (frames counter not needed — perf.js measures rAF in-page).
- structures.js change: inside `buildWorkstations`, replace lines building `anvilBase`/`anvilTop` with `const anvil = createAnvil(this.textures); stationGroup.add(anvil);` — and `Structures` constructor gains `this.textures = makeTextureSet()` (imported from textures.js), passed nowhere else yet.

- [ ] **Step 1: Write failing unit tests** — `test/unit/anvil.test.js`: `createAnvil()` (no textures) returns a Group named 'anvil' with >= 6 children, all named parts present, bounding box height <= 3.2 and width <= 4.5; `createAnvil(makeTextureSetLikeStub())` also works (stub = plain objects with `map`/`roughnessMap` keys set to null is fine — assert no throw); every mesh has castShadow true.
- [ ] **Step 2: Run, verify fail** — Run: `npm test`. Expected: FAIL (anvil.js missing).
- [ ] **Step 3: Implement `src/anvil.js`** — silhouette points for the head (the critical shape), then assemble. Horn: taper the extruded profile's front edge to a narrow point with a slight downward curve; bevel 0.04 on the extrusion for chamfered edges.
- [ ] **Step 4: Wire into structures.js + main.js exposure** per Interfaces.
- [ ] **Step 5: Run unit tests** — `npm test` PASS.
- [ ] **Step 6: Extend visual test** — assert: zero console errors on load; scene traversal finds exactly one group named 'anvil' with >= 6 children; capture `anvil-close` view (zoom 6) to `../screenshots/dwarven-forge/anvil-close-after.png`; diff against `anvil-close-before.png` via `test/visual-diff.js` with crop 0.4 — assert diff fraction >= 0.05 (the rebuild must visibly change the region).
- [ ] **Step 7: Run visual test** — `npm run test:visual`. Expected: PASS.
- [ ] **Step 8: Commit** — secret-scan --staged, `git commit -m "feat: compound anvil rebuild (detail pass pilot item 1)"`.

---

### Task 5: Furnace detail pass (pilot item 2)

**Files:**
- Modify: `living-worlds/dwarven-forge/src/structures.js` (`buildGreatFurnace`)
- Modify: `living-worlds/dwarven-forge/test/visual.test.js` (furnace structure + after-shot assertions)

**Interfaces:**
- Consumes: `lathe`, `roundedBox`, `seededRandom` from detail.js; `this.textures` (weatheredMetal, rivetBand, heatStain) from Task 4.
- Produces in `buildGreatFurnace`:
  - `addButtresses(furnaceGroup)`: 8 angled support pillars around the base (each a tapered lathe or scaled roundedBox leaning against the body), named `'buttress'` — count must be >= 4 for the test.
  - `addFlueCowl(furnaceGroup)`: lathe flare (profile flaring outward then inward) + a torus cap ring at the chimney top (y ~70), named `'flue-cowl'`.
  - Material upgrades: body material gains `map` + `roughnessMap` from `weatheredMetal` (repeat 4x2); band material gains `rivetBand` maps; a lower-body section (y 5..22) uses `heatStain` maps via a second material instance. Existing geometry, openings, core pulse, and positions unchanged.

- [ ] **Step 1: Extend visual test (furnace section)** — assert: zero console errors; furnace group contains >= 4 children named 'buttress' and exactly one 'flue-cowl'; body material has a non-null `map`; capture `furnace-close` (zoom 4) to `furnace-close-after.png`; diff vs `furnace-close-before.png` crop 0.4 >= 0.05.
- [ ] **Step 2: Run, verify fail** — `npm run test:visual`. Expected: FAIL (no buttresses yet).
- [ ] **Step 3: Implement buttresses + cowl + texture maps** per Interfaces. Keep the core pulsing `update()` untouched.
- [ ] **Step 4: Run visual test** — PASS. Also re-run `npm test` (unit) — PASS.
- [ ] **Step 5: Commit** — secret-scan --staged, `git commit -m "feat: furnace buttresses, flue cowl, and material detail (pilot item 2)"`.

---

### Task 6: Checkpoint pack — after-shots, perf re-measure, bundle check

**Files:**
- Modify: none (scripts only)
- Create: `living-worlds/screenshots/dwarven-forge/perf-after.json`
- Create: `living-worlds/screenshots/dwarven-forge/checkpoint/` (side-by-side comparison images)

**Interfaces:**
- Consumes: everything from Tasks 1-5.

- [ ] **Step 1: Full re-capture** — `node capture-screenshots.js --tag after`. Expected: all 5 views re-captured, including default-view (isometric readability check for the Review Focus item).
- [ ] **Step 2: Build + bundle check** — `npm run build`; assert the main JS chunk < 600 KB (print the size). If over, reduce texture canvas size to 128 or trim greeble counts, rebuild, re-assert.
- [ ] **Step 3: Perf re-measure** — `node test/perf.js ../screenshots/dwarven-forge/perf-after.json`; assert fps >= 0.9 * baseline fps (print both).
- [ ] **Step 4: Compose comparisons** — create side-by-side before/after images for anvil-close and furnace-close (and default-view for context) — a small script or canvas compose is fine; place in `screenshots/dwarven-forge/checkpoint/`.
- [ ] **Step 5: Present to Jon** — show the comparison images + perf numbers. **Checkpoint gate: do not start rollout until Jon approves the look.**
- [ ] **Step 6: Commit** — secret-scan --staged, `git commit -m "test: detail pass pilot checkpoint pack"`.

---

## After this plan

Jon's feedback on the pilot determines the rollout plan (forge-wide textures + compound workstations/weapon rack/barrels, then colony spacecraft/habitats/biodomes/containers). That plan is written after the checkpoint, per the spec.
