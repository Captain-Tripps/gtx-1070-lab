# Living Worlds Detail Pass — Design

**Date:** 2026-12-30
**Status:** Draft for approval

## Intent

Both dioramas render items that read as bare primitives — a habitat is one
cylinder plus a dome cap, an anvil is two boxes, weapons are thin slabs. The
detail pass raises item quality from "primitive with a color on it" to
"crafted object", in two complementary techniques, pilot-first with a visual
checkpoint before rollout.

## Goals

- Hero items gain compound, readable forms (silhouette quality).
- All items gain procedural surface detail (panel lines, rivets, weathering,
  roughness variation) so surfaces stop looking flat.
- Before/after screenshots for each pilot item, shown to Jon before rollout.
- No FPS regression during real-time playback (measured, not assumed).

## Non-goals

- No downloaded assets — everything stays procedural (runtime canvas, code-built
  geometry, Three.js example utilities).
- No changes to animation logic, world layout, or composition.
- No new worlds or new features beyond item quality.

## Constraints

- Bundle stays under ~600 KB per world (currently ~517 / ~501 KB).
- Procedural canvas textures generated at runtime; no image files.
- Pilot checkpoint: Jon approves the look on pilot items before the pass
  spreads to the rest of the world.

## Approaches

Considered and rejected:

1. **Geometry-heavy only** — best silhouette, slowest, largest bundle growth.
   Rejected as the sole approach because surface flatness is half the problem
   and textures fix that far cheaper.
2. **Textures only** — fastest, but shapes stay basic; rejected because the
   complaint is explicitly that items read as basic shapes.

**Chosen: hybrid.** A shared procedural-texture module applied broadly, plus
compound geometry rebuilds on the handful of hero items per world.

## Parts of the how (decided)

### Technique A — procedural texture module (new file per world)

- Canvas-generated maps: panel seams, rivet rows, grime/weathering streaks,
  roughness and metalness variation.
- Applied as `map` / `roughnessMap` / `metalnessMap` on existing and rebuilt
  materials; emissive maps where glow is wanted (forge veins, colony lights).
- One seeded generator per world so results are reproducible.

### Technique B — compound geometry toolkit (new shared helpers)

- `RoundedBoxGeometry` from Three's examples for chamfered edges on every box.
- Lathe profiles for pillars, barrels, chimneys, habitat caps.
- ExtrudeGeometry with proper tooth profiles for gears; shaped blades for
  weapons; horn/taper/hardy-hole construction for the anvil.
- Greeble helpers (small repeated detail props) for habitats and machinery.

### Pilot scope (forge first)

1. **Anvil** — compound rebuild: horn, tapered waist, hardy hole, step, beveled
   base. The single most "two boxes" object in the scene.
2. **Great furnace** — texture pass (rivet bands, panel seams, heat-stained
   roughness) plus geometry additions: buttresses and a flue cowl.

Before/after screenshots from the existing capture workflow for both items.

### Rollout (after pilot approval)

- Technique A across all forge items; Technique B on anvil, workstations,
  weapon rack, barrels.
- Then the colony: spacecraft, habitat modules, biodomes, containers.

## Verification

- Screenshot assertions per pilot item (before/after, same viewpoints).
- FPS + 95th-percentile frame time measured during playback after rollout,
  compared against the pre-pass baseline.

## Left to the builder

- Exact texture parameters, greeble density, and which greebles suit each item.
- Order of rollout within a world, provided the pilot checkpoint is honored.
