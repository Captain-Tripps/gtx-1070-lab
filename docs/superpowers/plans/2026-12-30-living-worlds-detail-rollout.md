# Living Worlds Detail Pass — Rollout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Extend the approved forge-pilot detail work across all remaining forge items, then bring the space colony to the same standard (infrastructure port + hero-item rebuilds + texture pass).

**Architecture:** Same hybrid as the pilot: procedural canvas texture sets applied broadly (Technique A), compound-geometry rebuilds on hero items (Technique B) via small per-item modules that consume a shared `textures` object. One plan, two parts (forge-wide, then colony) because the parts are sequential, share the pilot's module pattern, and each is independently shippable and gated; a Jon-review checkpoint sits between them.

**Tech Stack:** Three.js 0.160 (orthographic dioramas), Vite 5, Playwright (headless capture + perf), Node 24 built-in test runner.

**Spec:** `docs/superpowers/specs/2026-12-30-living-worlds-detail-pass-design.md` (rollout section, lines 76-91)

## Global Constraints

- All assets procedural: runtime canvas textures and code-built geometry. No downloads, no image files.
- Bundle: largest JS chunk in `dist/assets` under 600 KB **per world** (forge currently 542.7 KB — 57 KB headroom; colony 489.1 KB — 111 KB headroom).
- No changes to animation logic, world layout, or composition. Item quality only. Existing `.position.set` / `.rotation` call sites stay put.
- Perf gate: after-fps >= 90% of that world's pre-pass baseline (forge baseline 60.1 fps / p95 16.7 ms, measured clean-state; colony baseline measured in Task B1).
- All randomness through `seededRandom(seed)` — deterministic across runs.
- Test scripts use relative paths only (secret scanner blocks absolute `C:\Users\...` paths).
- Dev servers: forge on 5173, colony on 5174 (both must be running for visual tests).
- `node --test` takes a glob, not a directory arg (broken on Node 24.22.1): `node --test "test/unit/*.test.js"`.
- Commit discipline: `node C:\Users\jstap\bin\secret-scan.mjs --staged` before every commit. No merges — Jon merges.
- **Checkpoint gate:** Jon reviews the forge-wide checkpoint (end of Part A) before any Part B work starts.
- Perf numbers on this box: sanity-check process load (`Get-Process chrome-headless-shell, node`) before believing a benchmark — an orphaned headless browser skewed one measurement by 2x during the pilot.

## Review Focus

The spec's failure modes that no single task test catches on its own:

1. **Palette drift.** Textures must not shift an item's base color (forge = warm cave light, colony = orange sun / teal bio accent). A texture that reads "grey" on a white canvas can read muddy in-scene. *Pinned by:* each visual test asserts the rebuilt item's mean color stays within a bounded delta of the before-shot crop, plus the default-view readability eyeball at every checkpoint.
2. **Perf drift from added maps.** Every `map`/`roughnessMap` adds shader sampling cost; the pilot was neutral at 2 items, 12 items could drift. *Pinned by:* `test/checkpoint-gates.js` (per world) run at A4 and B5, gate >= 90% baseline.
3. **Bundle growth.** Compound geometry code accumulates; forge has only 57 KB headroom. *Pinned by:* bundle gate inside `checkpoint-gates.js` at A4 and B5.
4. **Diff-gate false negatives.** Dark-on-dark changes fell under the >24/channel threshold during the pilot (furnace heat stain). A "passing" diff can hide an invisible change. *Pinned by:* every visual section reports the diff fraction; anything under 0.03 gets an eyeball check, not a pass.
5. **Colony metals read black without an environment bake.** The forge needed PMREM-baked `scene.environment` for metal to read at all; the colony's spacecraft/habitats are metal and currently have no env map. *Pinned by:* Task B1 bakes the env once at startup; Task B2's visual section asserts metal luminance on the spacecraft hull exceeds a floor.

---

## Part A — Forge-wide detail pass

### Task A1: Compound workstations (Technique B)

**Files:**
- Create: `living-worlds/dwarven-forge/src/forgeprops.js`
- Modify: `living-worlds/dwarven-forge/src/structures.js` (`buildWorkstations`, lines 197-242)
- Test: `living-worlds/dwarven-forge/test/unit/forgeprops.test.js`

**Interfaces:**
- Consumes: `createAnvil(textures)` from `src/anvil.js` (already wired); `makeTextureSet(seed)` from `src/textures.js` returning `{ weatheredMetal, panel, rivetBand, heatStain, wood }`, each `{ map, roughnessMap }`; `roundedBox`, `extrudeProfile`, `lathe`, `seededRandom` from `src/detail.js`.
- Produces: `createWorkstation(textures) -> THREE.Group` — station-local bench group (anvil stays added separately by the caller at station origin; bench occupies the `(0, 0.5, -4)` footprint the old box bench had, same bounding region). `forgeprops.js` also exports `createWeaponRack(textures)` and `createBarrel(textures)` (filled in A2/A3 — declare the module now, export stubs or build all three in order).

- [ ] **Step 1: Write the failing test**

`test/unit/forgeprops.test.js`: `createWorkstation(makeTextureSet(1))` returns a `THREE.Group` with `>= 8` child meshes (top, 4 legs, brace, 3 tools), all positions finite, and two calls with the same seed produce identical child counts and positions (determinism). Also assert the group's bounding box height is `<= 3` (no runaway scale).

- [ ] **Step 2: Run test to verify it fails**

Run: `cd living-worlds/dwarven-forge; node --test "test/unit/forgeprops.test.js"`
Expected: FAIL — module does not exist.

- [ ] **Step 3: Implement `createWorkstation(textures)` in `src/forgeprops.js`**

Compound bench: `roundedBox` top (8 x 0.6 x 4, chamfer 0.06) on four `roundedBox` legs with a cross brace; three shaped tools resting on a small rack — tongs (two `extrudeProfile` arms + pivot cylinder), hammer (handle cylinder + `roundedBox` head), chisel (`extrudeProfile` tapered blade). Materials: `wood` texture set on the bench (color tint stays 0x5a4030 so the palette does not drift), `weatheredMetal` on tool steel (tint 0x4a4a4a). No new lights, no animation hooks.

- [ ] **Step 4: Run test to verify it passes**

Run: `cd living-worlds/dwarven-forge; node --test "test/unit/forgeprops.test.js"`
Expected: PASS.

- [ ] **Step 5: Wire into `buildWorkstations`**

Replace the inline bench box + tool loop (structures.js lines 210-235) with `const bench = createWorkstation(this.textures); stationGroup.add(bench);`. Keep `stationGroup.position.set(pos[0], pos[1], pos[2])` and the `rotation.y` line unchanged. Do not touch the `createAnvil` call or the mechanical hammers (machinery.js owns those; they intentionally sit at station coordinates).

- [ ] **Step 6: Visual check**

Run: `cd living-worlds/dwarven-forge; npm run test:visual`
Expected: existing sections pass; add an anvil-close/worker-level eyeball of the new bench. If the bench diff fraction is under 0.03, inspect the screenshot by eye before calling it done (Review Focus 4).

- [ ] **Step 7: Commit**

```bash
git add living-worlds/dwarven-forge/src/forgeprops.js living-worlds/dwarven-forge/src/structures.js living-worlds/dwarven-forge/test/unit/forgeprops.test.js
node C:\Users\jstap\bin\secret-scan.mjs --staged
git commit -m "feat: compound workstations for all four forge smithing stations"
```

### Task A2: Weapon racks (Technique B)

**Files:**
- Modify: `living-worlds/dwarven-forge/src/forgeprops.js` (add `createWeaponRack`)
- Modify: `living-worlds/dwarven-forge/src/structures.js` (weapon-rack block, lines 462-505)
- Test: `living-worlds/dwarven-forge/test/unit/forgeprops.test.js` (extend)

**Interfaces:**
- Consumes: same as A1.
- Produces: `createWeaponRack(textures) -> THREE.Group` — rack centered at local origin, footprint `<= 1.5 x 6 x 3` (old post was `BoxGeometry(0.3, 6, 3)`; weapons hang slightly wider), caller positions it at the existing `rackPositions` `[-42, 0, -20]` and `[42, 0, 20]` with the existing y=3 offset.

- [ ] **Step 1: Write the failing test**

Extend `forgeprops.test.js`: `createWeaponRack(makeTextureSet(1))` returns a Group with `>= 6` children (2 posts, 2 crossbars, 3 weapons with heads), bounding box width `<= 1.5`, deterministic across same-seed calls.

- [ ] **Step 2: Run test to verify it fails** — FAIL (export missing).

- [ ] **Step 3: Implement `createWeaponRack(textures)`**

Two `roundedBox` posts + two crossbars in `weatheredMetal` (tint 0x4a4a4a); three hung weapons: sword (`extrudeProfile` blade + `roundedBox` crossguard + cylinder grip), axe (`extrudeProfile` crescent head + cylinder haft), mallet (haft + `roundedBox` head). Slight seeded rotation offsets via `seededRandom` for a lived-in look — bounded so the silhouette stays rack-like.

- [ ] **Step 4: Run test to verify it passes** — PASS.

- [ ] **Step 5: Wire into structures.js**

Replace the rack block (lines 462-505) with `rackPositions.forEach(pos => { const rack = createWeaponRack(this.textures); rack.position.set(pos[0], 3, pos[2]); this.group.add(rack); })`. Same positions, same y.

- [ ] **Step 6: Visual check + commit**

`npm run test:visual`; eyeball default-view/overhead (racks are perimeter props). Commit:
```bash
git add living-worlds/dwarven-forge/src/forgeprops.js living-worlds/dwarven-forge/src/structures.js living-worlds/dwarven-forge/test/unit/forgeprops.test.js
node C:\Users\jstap\bin\secret-scan.mjs --staged
git commit -m "feat: compound weapon racks with shaped swords, axe, mallet"
```

### Task A3: Barrels and ore storage (Technique B + A)

**Files:**
- Modify: `living-worlds/dwarven-forge/src/forgeprops.js` (add `createBarrel`)
- Modify: `living-worlds/dwarven-forge/src/structures.js` (`buildStorage`, lines 300-369+)
- Test: `living-worlds/dwarven-forge/test/unit/forgeprops.test.js` (extend)

**Interfaces:**
- Produces: `createBarrel(textures) -> THREE.Group` — barrel centered at local origin, total height `2.5` (matches old cylinder), radius bulge `<= 1.3` (old cylinder 1.2, torus bands 1.25).

- [ ] **Step 1: Write the failing test**

Extend `forgeprops.test.js`: `createBarrel(makeTextureSet(1))` returns a Group with `>= 6` children (staves body, 4 bands, top, chime), height in `[2.4, 2.6]`, deterministic.

- [ ] **Step 2: Run test to verify it fails** — FAIL.

- [ ] **Step 3: Implement `createBarrel(textures)`**

Body via `lathe` of a bulged stave profile (radius 1.2 at chimes, 1.3 at belly) with the `wood` texture set (tint stays 0x6b4423); bands = `TorusGeometry(1.28, 0.08, 8, 16)` with `weatheredMetal` (tint 0x4a4a4a) at the existing y offsets `[-0.9, -0.3, 0.3, 0.9]`; top disc `CircleGeometry(1.2, 12)` with `wood` (tint 0x5a3413). Ore pile: keep the existing dodecahedron noise, add a `weatheredMetal` map/roughnessMap with a rock-brown tint so it stops reading flat.

- [ ] **Step 4: Run test to verify it passes** — PASS.

- [ ] **Step 5: Wire into `buildStorage`**

Replace the per-barrel inline build (lines 307-354) with `const barrel = createBarrel(this.textures); barrel.position.set(<same expression>); this.group.add(barrel);` — keep the exact position arithmetic. Ore pile material gains the maps in place.

- [ ] **Step 6: Visual check + commit**

`npm run test:visual`; capture `--tag after` and eyeball storage corner. Commit:
```bash
git add living-worlds/dwarven-forge/src/forgeprops.js living-worlds/dwarven-forge/src/structures.js living-worlds/dwarven-forge/test/unit/forgeprops.test.js
node C:\Users\jstap\bin\secret-scan.mjs --staged
git commit -m "feat: lathe-staved barrels with iron bands; ore pile texture pass"
```

### Task A4: Bridges + machinery texture pass, Part A gates, Jon checkpoint

**Files:**
- Modify: `living-worlds/dwarven-forge/src/textures.js` (add a `stone` texture to `makeTextureSet`)
- Modify: `living-worlds/dwarven-forge/src/structures.js` (`buildBridges`, lines 244-298)
- Modify: `living-worlds/dwarven-forge/src/machinery.js` (hammer heads/shafts, minecart, track materials)
- Test: `living-worlds/dwarven-forge/test/unit/textures.test.js` (extend), `test/checkpoint-gates.js` (exists)

**Interfaces:**
- `makeTextureSet(seed)` gains key `stone`: `{ map, roughnessMap }` — grey-brown mottled stone with faint block seams. Existing five keys unchanged (cached sets stay valid).

- [ ] **Step 1: Write the failing test**

Extend `textures.test.js`: `makeTextureSet(1).stone` exists with `map` and `roughnessMap` that are `THREE.CanvasTexture`; two same-seed calls return the cached object (identity check); the other five keys still exist.

- [ ] **Step 2: Run test to verify it fails** — FAIL.

- [ ] **Step 3: Implement the `stone` canvas** in `textures.js`

Mottled grey-brown base (tint-agnostic — callers tint via material color), faint horizontal block seams every ~64 px, seeded grain. Add `stone: draw(stone, 6)` to the set.

- [ ] **Step 4: Run test to verify it passes** — PASS.

- [ ] **Step 5: Texture-pass bridges and machinery**

Bridges: `stone` map + roughnessMap on the existing stone material (tint stays 0x6b5d4f); rails/pillars inherit the same material. Machinery: `weatheredMetal` on hammer heads and the minecart body, `wood` on hammer shafts and cart bed, faint `rivetBand` on the track tube. Tints unchanged; no geometry changes in this task.

- [ ] **Step 6: Full Part A gate**

Run, in order, from `living-worlds/dwarven-forge`:
1. `npm test` — all unit tests pass.
2. `npm run test:visual` — all sections pass.
3. `npm run build` then `node test/checkpoint-gates.js` — bundle < 600 KB **and** after-fps >= 90% baseline. Before measuring perf, check `Get-Process chrome-headless-shell` for strays.
4. `node capture-screenshots.js --tag after` then `node test/compose-comparisons.js` — refresh all five views + comparisons.

- [ ] **Step 7: Eyeball the default-view-after.png** for composition and readability (forge still focal, channels/windows intact).

- [ ] **Step 8: Commit + present Part A checkpoint to Jon**

```bash
git add living-worlds/dwarven-forge/src living-worlds/dwarven-forge/test living-worlds/screenshots/dwarven-forge
node C:\Users\jstap\bin\secret-scan.mjs --staged
git commit -m "feat: stone/metal texture pass on bridges and machinery; Part A checkpoint pack"
```

Present to Jon: updated comparisons, gate numbers, and the updated screenshots. **STOP. No Part B work until Jon approves the forge-wide look.**

---

## Part B — Space colony detail pass

### Task B1: Infrastructure port (textures, detail kit, capture, tests, perf baseline)

**Files:**
- Create: `living-worlds/space-colony/src/detail.js` (copy of forge `detail.js`, unchanged)
- Create: `living-worlds/space-colony/src/textures.js` (copy of forge `textures.js` with colony environment gradient: dark violet space above, orange sun band low, teal bio glow spots; `makeTextureSet(seed = 4242)`)
- Modify: `living-worlds/space-colony/src/main.js` — `window.__threeApp = { camera, controls, renderer, scene }` (line 34) and one-time PMREM bake after renderer creation, same pattern as forge main.js lines 71-73: `const pmrem = new THREE.PMREMGenerator(renderer); scene.environment = pmrem.fromEquirectangular(makeEnvironmentTexture()).texture;`
- Modify: `living-worlds/space-colony/capture-screenshots.js` — add `--tag` suffix + per-shot `zoom` (copy forge capture-screenshots.js lines 12-14 and 35-37); add shots `spacecraft-close` (position `[14, 8, 14]`, target `[0, 5, 0]`, zoom 6) and `habitat-close` (position `[28, 5, 28]`, target `[-20, 3, -20]`, zoom 6); port URL stays 5174.
- Create: `living-worlds/space-colony/test/perf.js` (copy forge `test/perf.js`, URL 5174, output `../screenshots/space-colony/perf-*.json`), `test/visual.test.js` (skeleton with the four existing shots' sections), `test/unit/textures.test.js` (smoke: `makeTextureSet(4242)` has the six keys), `test/checkpoint-gates.js` (copy forge version, paths point at space-colony).
- Modify: `living-worlds/space-colony/package.json` — add scripts `"test": "node --test \"test/unit/*.test.js\""`, `"test:visual": "node test/visual.test.js"`, `"perf": "node test/perf.js"`.

**Interfaces:**
- Produces: colony `detail.js` + `textures.js` with the exact forge export signatures (B2-B4 consume them); `__threeApp` with renderer+scene; tagged capture workflow; `perf-baseline.json` for the colony.

- [ ] **Step 1: Port the modules and run the smoke test**

Copy `detail.js` verbatim. Copy `textures.js`, change the environment gradient colors and the default seed to 4242. Run `npm test` in space-colony — textures smoke test passes.

- [ ] **Step 2: Wire main.js exposure + env bake**

Apply the two main.js edits above. Verify in a browser (or via a quick Playwright eval) that `window.__threeApp.renderer` and `.scene` exist and `scene.environment` is set. Zero console errors.

- [ ] **Step 3: Extend capture script, capture BEFORE shots**

Run `node capture-screenshots.js --tag before` from `living-worlds/space-colony` — six shots written (`default-view-before.png` … `habitat-close-before.png`). The four pre-existing untagged PNGs in `screenshots/space-colony/` stay as-is (historical); the tagged set is the QA baseline.

- [ ] **Step 4: Measure colony perf baseline**

Check `Get-Process chrome-headless-shell` for strays first. Run `npm run perf` → writes `perf-baseline.json`. Record fps/p95 in the SDD ledger.

- [ ] **Step 5: Commit**

```bash
git add living-worlds/space-colony/src living-worlds/space-colony/test living-worlds/space-colony/capture-screenshots.js living-worlds/space-colony/package.json living-worlds/screenshots/space-colony
node C:\Users\jstap\bin\secret-scan.mjs --staged
git commit -m "feat: colony detail-pass infrastructure - texture kit, env bake, tagged capture, perf baseline"
```

### Task B2: Spacecraft compound rebuild (hero, Technique B)

**Files:**
- Modify: `living-worlds/space-colony/src/spacecraft.js`
- Test: `living-worlds/space-colony/test/unit/spacecraft.test.js`

**Interfaces:**
- Consumes: colony `textures.js` (`panel`, `rivetBand`, `weatheredMetal`), `detail.js` (`roundedBox`, `lathe`, `extrudeProfile`, `scatterGreebles`, `seededRandom`).
- Produces: the existing `Spacecraft` class keeps its constructor signature `(scene)` and its `update(time, delta)` behavior; the internal mesh build is replaced. Hull footprint stays within the old fuselage bounding region (cylinder r=3, len=12 → new lathe hull r<=3.2, len<=12.5) so the landing scene composition does not shift.

- [ ] **Step 1: Write the failing test**

`spacecraft.test.js`: instantiate `new Spacecraft(fakeScene)` (a minimal stub object with `add()`/`traverse()` or a real `THREE.Scene`), assert the hull group has `>= 10` meshes (hull, nose, 2 engine bells, glow discs, cockpit canopy, frame ring, legs, greebles), hull material has a `map` set (env-bake check: `scene.environment` non-null after construction is B1's job — here assert the material references textures), deterministic child count across two instantiations.

- [ ] **Step 2: Run test to verify it fails** — FAIL.

- [ ] **Step 3: Rebuild the spacecraft internals**

Hull: `lathe` profile — nose taper, mid body, tail flare; `panel` map + `rivetBand` rows (tint stays the existing hull color). Engines: two `lathe` bells with emissive interior discs (keep the existing glow behavior/colors). Cockpit: hemisphere canopy with a `roundedBox` frame ring and glass-like material (low roughness, high metalness 0 — no env reflection needed beyond the bake). Legs: `roundedBox` struts + cylinder hydraulics. Greebles: `scatterGreebles` bounded to the hull surface. Keep every existing `position`/`rotation` of the sub-assemblies; keep `update()` untouched.

- [ ] **Step 4: Run test to verify it passes** — PASS.

- [ ] **Step 5: Visual check**

`npm run test:visual` — add a `spacecraft-close` section: diff vs `spacecraft-close-before.png` must exceed 0.05 (Review Focus 4: if under, eyeball before passing), and hull metal mean luminance above a floor (env bake working — Review Focus 5). Eyeball the after-shot.

- [ ] **Step 6: Commit**

```bash
git add living-worlds/space-colony/src/spacecraft.js living-worlds/space-colony/test
node C:\Users\jstap\bin\secret-scan.mjs --staged
git commit -m "feat: compound spacecraft - lathe hull, engine bells, framed canopy, greebles"
```

### Task B3: Habitat modules and cargo containers (Technique B + A)

**Files:**
- Modify: `living-worlds/space-colony/src/structures.js` (`buildHabitatModules` lines 94-192, `buildCargoContainers` lines 477-520)
- Test: `living-worlds/space-colony/test/unit/structures.test.js`

**Interfaces:**
- Consumes: colony `textures.js`, `detail.js`.
- Produces: unchanged class signatures; habitat hull gains rib rings + airlock detail inside the existing per-position loop; containers gain castings/door bars inside the existing loop. Positions/rotations unchanged.

- [ ] **Step 1: Write the failing test**

`structures.test.js`: build `new Structures(scene)`, assert each habitat group has `>= 8` children (body, 2 caps, 3+ ribs, airlock, windows, legs) and each container group has `>= 4` children (body, 2 castings, door bars); assert deterministic child counts.

- [ ] **Step 2: Run test to verify it fails** — FAIL.

- [ ] **Step 3: Rebuild habitats and containers**

Habitats: add 3 `TorusGeometry` rib rings along the cylinder (`panel` map, tint unchanged), a `roundedBox` airlock door + frame on one cap end, window rims (`rivetBand` tint). Containers: `roundedBox` corner castings, two cylinder door bars per container face, `panel` map with seeded rust streaks via `heatStain` tinted orange-brown (tint stays the existing container color family).

- [ ] **Step 4: Run test to verify it passes** — PASS.

- [ ] **Step 5: Visual check**

`npm run test:visual` — `habitat-close` diff section vs before-shot (threshold 0.05, eyeball under). Eyeball after-shot.

- [ ] **Step 6: Commit**

```bash
git add living-worlds/space-colony/src/structures.js living-worlds/space-colony/test
node C:\Users\jstap\bin\secret-scan.mjs --staged
git commit -m "feat: ribbed habitat hulls with airlocks; container castings and door bars"
```

### Task B4: Biodomes + remaining Technique A pass

**Files:**
- Modify: `living-worlds/space-colony/src/structures.js` (`buildBiodomes` 194-270, `buildSolarFarm` 272-328, `buildMiningOperations` 330-401, `buildCommunicationArray` 403-475, `buildRovers` 521+, `buildLandingFacility` 25-92)
- Modify: `living-worlds/space-colony/src/textures.js` — add `solar` key (dark blue cell grid with busbar lines) to `makeTextureSet`
- Test: `living-worlds/space-colony/test/unit/textures.test.js` (extend), `test/unit/structures.test.js` (extend)

- [ ] **Step 1: Write the failing tests**

textures: `makeTextureSet(4242).solar` exists, cached identity holds. structures: biodome groups have `>= 4` children with textured frame material; solar panels' material has a `map`.

- [ ] **Step 2: Run tests to verify they fail** — FAIL.

- [ ] **Step 3: Implement the `solar` texture and the pass**

`draw(solar, 7)` — dark navy cell grid, lighter busbar lines, seeded cell-value jitter. Apply: biodome frame wireframe material gets `weatheredMetal` maps; dome base ring gets `panel`; solar farm panels get `solar` map (keep existing tint); mining ops, comm array, rovers, and landing facility get `panel`/`weatheredMetal` maps on their bare standard materials (tints unchanged). No geometry rebuilds beyond the biodome base ring (`roundedBox` → keep shape, add texture only) — this task is Technique A.

- [ ] **Step 4: Run tests to verify they pass** — PASS.

- [ ] **Step 5: Visual check**

`npm run test:visual` — all sections pass; default-view section asserts composition unchanged.

- [ ] **Step 6: Commit**

```bash
git add living-worlds/space-colony/src living-worlds/space-colony/test
node C:\Users\jstap\bin\secret-scan.mjs --staged
git commit -m "feat: colony-wide texture pass - biodome frames, solar cells, mining, comm, rovers"
```

### Task B5: Part B gates, checkpoint pack, handoff

**Files:**
- Modify: `living-worlds/space-colony/test/checkpoint-gates.js` (point perf gate at colony `perf-baseline.json` vs a fresh `perf-after.json`)
- Create: `living-worlds/space-colony/test/compose-comparisons.js` (copy forge version, space-colony paths, six shots)

- [ ] **Step 1: Capture after-shots and compare**

`node capture-screenshots.js --tag after`; `node test/compose-comparisons.js` — six before/after pairs in `screenshots/space-colony/checkpoint/`.

- [ ] **Step 2: Full gate**

From `living-worlds/space-colony`, in order: `npm test`; `npm run test:visual`; `npm run build` + `node test/checkpoint-gates.js` (bundle < 600 KB, fps >= 90% of B1 baseline — check for stray `chrome-headless-shell` first); `node test/perf.js ../screenshots/space-colony/perf-after.json` if the gate script does not already write it.

- [ ] **Step 3: Eyeball** `default-view-after.png` (colony still readable: landing pad focal, habitat semicircle legible, bio lights intact) and the spacecraft-close comparison.

- [ ] **Step 4: Commit + handoff**

```bash
git add living-worlds/space-colony living-worlds/screenshots/space-colony
node C:\Users\jstap\bin\secret-scan.mjs --staged
git commit -m "test: colony detail-pass checkpoint pack - after-shots, perf, comparisons"
```

Write the SDD workspace handoff (`handoffs/detail-rollout.md`) and present final numbers + comparisons to Jon. Jon merges.

---

## Self-review notes

- Spec coverage: Technique A "across all forge items" → A1-A4 (workstations, racks, barrels, ore, bridges, machinery) + B4 (colony-wide); Technique B on "anvil, workstations, weapon rack, barrels" → anvil done in pilot, A1-A3 here; colony "spacecraft, habitat modules, biodomes, containers" → B2-B4. Verification (screenshot assertions, FPS vs baseline) → every task's visual step + A4/B5 gates.
- The anvil, mechanical hammers, characters, and effects modules are deliberately untouched (hammers intentionally share station coordinates; characters/effects are not items).
- If the forge bundle gate fails at A4 (57 KB headroom), the lever is trimming unused texture canvases, not skipping items — record it as a ruling.