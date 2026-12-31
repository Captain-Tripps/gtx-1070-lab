# Changelog

## 2026-12-30

- **Added a sample project: `projects/living-worlds/`.** Two orthographic Three.js dioramas - an
  industrial dwarven forge and a frontier space colony - built end to end from procedural geometry and
  seeded runtime canvas textures: no image files, every asset generated at load. The compound rebuilds
  cover the forge's anvil, workstations and weapon racks and the colony's spacecraft, habitats and
  solar farm; both worlds carry a visual-diff and perf harness. A detail pass over the featured items
  held frame rate at 100.0% of the pre-pass baseline (60.1 fps, p95 16.7 ms), with unit tests 29/29
  and 19/19 and the largest JS chunk under a 600 KB budget (533.4 KB / 501.2 KB).

## 2026-12-14

- **Added an applied exercise: `projects/elephant-habitat/`.** A self-contained Three.js voxel
  elephant sanctuary - one 46 KB HTML file, 7,198 voxels, 5 elephants, 0 console errors - written
  by Qwen4-35B-A3B abliterated UD-IQ4_XS on this pair through a capped critique-revise loop: a
  one-shot v1, a self-critique v2, then two render-gated turns (v3, v4) where the candidate only
  advanced if syntax, console, multi-angle stills and diff scope all passed. **99,421 completion
  tokens** for the iteration program at 55-61 tok/s; the loop stopped after turn 2 because the
  renders stopped improving. Shipped as an X post; on rendered stills the 1070 artifact beat the
  sibling dual-3060 run at about 1/13 the completion tokens.

## 2026-12-11

- **512K context ladder on the abliterated IQ4_XS build:** raised `--max-context` to 262,144 then
  524,288 and benched fresh prose at 139K-504K prompt tokens. Decode **39-47 tok/s with no cliff**
  (45-47 to 254K, 39 at 425-504K), prefill 530-824 tok/s, VRAM unchanged - the KV (~15 KB/token at
  k8v4, hybrid 10-of-40 full-attention architecture) streams from system RAM. A 504K prompt costs
  ~16 min prefill plus ~13 s of answer. Harness `benchmarks/qwen4_ladder.py`, raw rows in `results/`.
- **The pair now runs Qwen4-35B-A3B abliterated at UD-IQ4_XS** (engine 0.1.74, `trunk40-abl.gguf` +
  `pack-IQ4_XS-abl`), swept across context depth: prefill **506-832 tok/s** (it gets *faster* with
  depth, peaking at 70K), decode **47-59 tok/s** holding to a 121K prompt, MTP acceptance 58-78%.
  Fresh-prose harness (`benchmarks/qwen4_abl_sweep.py`, `qwen4_abl_127k.py`), raw rows in `results/`,
  sanitized run config in `qwen4/`. The 131,072 cap rejects over-cap prompts before prefill;
  121K prompt + 512 answer is the measured ceiling.
- **Added a model index to the README** - one row per model that runs on the pair. The repo is now
  the dual-1070 lab log (renamed from `flash-next-dual-gtx-1070`), organized by model folder.
- **`benchmarks/hbench512.py` now reads `HERMES_KEY` from the environment** instead of a hardcoded
  key.

## 2026-11-15

- **Added a sample scene: `projects/dragon-rider-aerie/`.** A self-contained Three.js voxel
  aerie on a sea stack, 1,658 lines in one 66 KB `index.html`, authored end to end by
  Qwen3.8-Flash-Next at the 128K window this repo measures. Three.js core only (no
  `examples/jsm` addons), hand-written orbit rig, 45,981 blocks, 25,644 merged faces, 37-44
  draw calls, 60 fps on the page's own counter at a 1264x625 window. The folder carries the
  authored fragments,
  `build.ps1 -Check` as the joiner, and two `agent-browser` scripts that assert the rendered
  end state instead of reading screenshots.

## 2026-11-03

- **Upgraded to Strata engine 0.1.56 / Control 0.1.56** (was 0.1.46). Fixed a crash-loop from four stale
  `0.1.47`/`0.1.52` path refs in the run config (`--expert-profile`, `cwd`, `vision.exe`). Rollback to 0.1.52 kept.
- **Drafter A/B'd and closed: MTP stays.** DFlash2 (the 0.7 GB Q4_0 drafter new to 0.2.10) runs on this CC 6.1 pair
  (`strata drafting plan` reports `serves: true`), but it is **slower** than MTP: 34.4/41.2 vs 36.9/46.1 tok/s at 2K/8K.
  Sweeping its `--draft-conf` (0.35/0.65/0.8) raised acceptance 95%→99% but decode barely moved. Both drafters also ran
  `strata tune auto` → `default_confirmed` each. **Keep MTP at `--spec 4 --spec-min-p 0.5`.**
- **New 512-token steady-state bench (`hbench512.py`).** The old harness sampled 128 tokens; this one samples 512 so the
  first-token ramp is diluted and we measure true steady state. On the stock config it reproduces the long-prompt
  steady-state ceiling: **47.5 tok/s @ ~9.7K prompt, 37.4 @ ~2K**. This is the box's honest ceiling on stock config.
- **Single-stream sweep: every knob is net-negative.** `--spec 6` (33.7/43.5), `--pcie-frac 0.35` (32.6/42.4), and the
  combo (29.3/38.6) all lose to stock (37.4/47.5). `--spec 6` drafts more tokens at lower acceptance and the wider verify
  costs more than it saves; `--pcie-frac 0.35` routes more of the expert cache over the slow link, trading a fast-GPU
  cache for a slow one. **Stock (spec 4, pcie 0.10) is the measured winner; 50 tok/s is a structural/hardware goal, not
  a tuning one.**
- **New finding: both cards negotiate PCIe 1.0 (2.5 GT/s), not Gen3.** `LnkCap` is 8 GT/s (Gen3-capable) but `LnkSta` is
  2.5 GT/s on both 1070s. This contradicts the earlier "Gen3 x16, 12.1 GB/s" assumption in the Machine table and item #1.
  Likely a slot-wiring / BIOS / riser issue, not a card limit. **Not yet re-benched** — if the link recovers to Gen3 the
  `--pcie-frac` optimum and the decode ceiling may both move. See NOTES.md.

## 2026-10-22

- GDDR5 memory offset via NVML (no X server): +800 -> P2 memory 3802 -> 4201 MHz, decode ~30.6 -> ~32.6 tok/s
  (+5-6%), prompt +1-2%. One card first showed VRAM errors at +1200. New optional
  `recipe/05-memory-offset.sh` (helper, boot unit with an off switch, VRAM pattern test).
- 16 more A/B runs (rounds 8-11) in `results/ab-runs.csv`, 62 in total. Round 11 re-checked `--pcie-frac` 0.05 /
  0.15 around 0.10 with the offset on: 0.10 stays (32.35 vs 31.7 / 30.4).
- Huge pages: already transparent huge pages for the expert arena, so not pursued.

## 2026-10-21

- First public version.
- Engine 0.1.46 built for sm_61 with CUDA 12.9 and packaged as a local Strata component.
- Tuned from 27.2 tok/s (setup defaults, 64K) to ~31 tok/s at 128K. Winners: `--pcie-frac 0.10`, the English draft
  vocabulary, and `--kv k8v4 --max-context 131072 --kv-resident 32768`.
- 46 completed A/B runs in `results/ab-runs.csv`. Decode profile, KV/context sweep and long-prompt (~63K / ~101K)
  results in `results/README.md`.
