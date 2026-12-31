# Elephant habitat - a voxel sanctuary from a capped critique-revise loop

An applied exercise for the abliterated Qwen4 build on this pair: write a self-contained
Three.js voxel model of an elephant rehabilitation sanctuary, one HTML file, no build step.
The shipped artifact is `elephant-habitat-v4.html` - 46 KB, 7,198 voxels, 5 elephants,
0 console errors - and it went out as an X post:
https://x.com/realjstaples/status/2132521200681103715 (`hermes_habitat_v4.mp4` here is the
20 s, 1280x720 capture of that post).

The interesting part is not the scene, it is the process record: the same model, asked for
the same artifact twice - once as a one-shot plus a self-critique, then through a capped
iteration loop where every revision had to pass render-verified gates before it could
advance. The loop cost 88,366 completion tokens of a 250k budget and stopped improving
after the second turn.

## Run it

Open `elephant-habitat-v4.html` in a browser. No build step; it needs network access on
first load for the three.js r128 import from cdnjs. Drag to orbit, wheel to zoom.

## The build

Model: `qwen4-35b-a3b-ud-iq4_xs` on Strata (`trunk40-abl.gguf`, UD-IQ4_XS abliterated,
plus the MTP drafter), the same resident setup the [qwen4/](../../qwen4/) pages document.
Reasoning effort high; 55-61 tok/s decode on this pair.

| Version | How it was produced | Completion tokens | finish |
| --- | --- | ---: | --- |
| v1 | one-shot prompt, complete file | not metered | stop |
| v2 | the model's own critique of v1, then a rewrite | 46,269 (two passes; the first hit the 32,768 cap and needed a continuation) | stop |
| v3 | loop turn 1: render, observe, revise | 26,307 | stop |
| v4 | loop turn 2: render, observe, revise | 26,845 | stop |

The iteration program total is **99,421 completion tokens** (v2 + v3 + v4) - roughly
25 minutes of box generation. v4 came back as one complete file, `finish_reason: stop`:
no continuation pass, no stitching.

## The loop

Each loop turn fed the model its own current file plus a list of camera observations -
what the rendered pixels actually showed - and asked for the complete revised file. A turn
only advanced the candidate if all four gates passed: `node --check` on the inline script,
0 console errors after load, multi-angle screenshots, and a diff-scope review (the hunks
must correspond to the assigned fixes, nothing else). The v2 file stayed the rollback
until a candidate passed.

What the two turns fixed, all model-authored:

- **v3:** the draped blanket went from every animal to one animal only; the waterhole
  became a single coherent depth-graded body instead of two striped halves; the keepers
  got work silhouettes (cap, vest, clipboard at the vet pen).
- **v4:** scattered white/grey single cubes were consolidated into deliberate stone piles
  at the tree bases and fence line; the vet-pen canopy was rebuilt as a near-solid panel
  because its slat gaps aliased into a white checkerboard from the default high view.

After turn 2 the remaining defects were gone from every angle checked, which is where the
loop stopped: the budget was there for more turns, the renders were not improving.

## Head-to-head context

The same task was run independently on the sibling dual-RTX-3060 rig (see
[qwen38-dual-rtx-3060](https://github.com/Captain-Tripps/qwen38-dual-rtx-3060),
`exercises/elephant-habitat`): an agentic pipeline of 8 probe-gated tasks at ~1.3M tokens
and ~2 h. Judged on rendered stills at equivalent framing, the 1070 artifact here was
visibly the stronger scene at about 1/13 the completion tokens. Both artifacts load clean;
the comparison is in the exercise record on the 3060 side.

## Process honesty

The critique-revise turns were run by an agent conduit: it rendered the artifact, wrote the
observation lists, and requested the revisions. The habitat content - geometry, scene
design, the fixes themselves - is the model's. The conduit also fixed nothing silently:
every change in v3 and v4 is in the diff-scope record, and the two turns added only the
two assigned fixes each.