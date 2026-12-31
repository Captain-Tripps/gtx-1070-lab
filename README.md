# Qwen3.8-Flash-Next on dual GTX 1070 8GB (Strata)

**Hardware: two NVIDIA GeForce GTX 1070 8GB cards (Pascal, 2016; 16 GB combined, no NVLink), a 14-core Broadwell
Xeon and 64 GB of DDR4.**

This is a public log of running **Qwen3.8-Flash-Next**, a 125B-parameter MoE, on old mining cards with the
[Strata](https://github.com/Niko1221/Strata) engine. Strata supports GTX 10 cards only through an experimental
path, and its signed Linux packages contain no Pascal code, so this repo also covers building that engine.

> **Also in this repo: [Qwen4-35B-A3B on the same two cards](qwen4/).** A much smaller 35B MoE (3B active) with an
> MTP draft layer decodes **54-60 tok/s** here — roughly 1.6x the Flash-Next number below — at **128K context**,
> using the same sm_61 engine build. If you want the fastest thing these 1070s will run, start there; this page
> remains the 125B reference and the engine-build recipe.

## Models that run on this pair

| Model | Quant | Decode tok/s | Context | Status | Log |
| --- | --- | ---: | ---: | --- | --- |
| Qwen3.8-Flash-Next 125B MoE | GSQ-RCO IQ3_S | 31-37 (47.5 ceiling) | 128K | reference | this page, [results/](results/) |
| Qwen4-35B-A3B (stock) | UD-IQ3_XXS | 54-60 | 128K | measured 4 Dec | [qwen4/](qwen4/) |
| Qwen4-35B-A3B abliterated | UD-IQ4_XS | 39-59 | 504K prompt + 512 answer | resident 11 Dec | [qwen4/](qwen4/#the-512k-ladder-11-dec-2026) |

One row per model that has run on these cards. Each model gets its own folder with its run config,
service unit, and dated findings; the hardware and engine-build recipe above are shared by all of
them.

Current setup (3 Nov 2026):

- **~37-47 output tok/s steady-state** (512-token measurement; 37.4 at a ~2K prompt, **47.5 at a ~9.7K prompt** —
  the box's honest ceiling on stock config; temperature 0, thinking on). The older ~31-32 headline was a 128-token
  sample that included the first-token ramp; the longer steady-state number is higher. See [results/](results/#nov-2026-engine-0156-the-drafter-and-the-512-token-steady-state-sweep).
- **128K context**; prompt reading **~300-320 tok/s** from 9K to 63K tokens, **285 tok/s** at ~101K
- Model: `Qwen3.8-Flash-Next-GSQ-RCO-IQ3_S` (54.8 GB of RAM + VRAM), with the MTP draft layer (`--spec 4`)
- Strata **engine 0.1.56 / Control 0.1.56** (upgraded from 0.1.46 on 3 Nov 2026), **built for `sm_61` with CUDA 12.9**,
  NVIDIA driver 580
- Layer split across both cards, ~7.6 GB VRAM each; ~50 GB of system RAM in use
- **Open finding (3 Nov 2026):** both cards are negotiating **PCIe 1.0 (2.5 GT/s)**, not the Gen3 the Oct profile
  assumed — `LnkCap` is 8 GT/s but `LnkSta` reads 2.5 GT/s on both 1070s. Likely a slot/BIOS/riser issue. The 47.5
  ceiling and the `--pcie-frac 0.10` optimum were measured on that 1.0 link and may both improve at Gen3. See
  [NOTES.md](NOTES.md) item 10 and [results/](results/).

Setup's defaults on the same box gave 27.2 tok/s at 64K. Three settings took it to ~31 tok/s at 128K: a PCIe
miss-share setting, the English draft vocabulary, and k8v4 KV with KV streaming. A GDDR5 memory overclock added
another ~2 tok/s. All 62 A/B runs passed the same correctness checks: [results/](results/).

| Config | Context | Decode tok/s | Prompt tok/s @ 2K / 9K / 29K |
| --- | --- | ---: | --- |
| setup defaults (int8 KV) | 64K | 27.2 (3 runs) | 222 / 300 / 307 |
| + `--pcie-frac 0.10` + English draft vocab | 64K | 31-32 | 224 / 303 / 317 |
| **+ `--kv k8v4 --max-context 131072 --kv-resident 32768`** | **128K** | **31.1** | **210 / 300 / 315** |
| **+ GDDR5 memory offset +800 (P2: 3802 -> 4201 MHz)** | **128K** | **32.6 (2 runs; same-day stock 30.6, 4 runs)** | **210 / 301 / 316** |
| k8v4 at 128K **without** KV streaming | 128K | 29.9 | 202 / 236 / 233 |

## The changes that mattered

1. **`--pcie-frac 0.10`** (+13-15%). Strata picks how many expert-cache misses the GPU reads over PCIe instead of
   having the CPU compute them. Its startup probe chose 0.33 from the link speed (Gen3 x16, 12.1 GB/s). On a 1070,
   though, a PCIe expert read costs more than the CPU computing it: 0.45 -> 25.4 tok/s, 0.60 -> 22.1, 0.10 -> ~31.
   Exactly 0 loses the gain (27.2), and 0.05 / 0.15 are both a little slower than 0.10 (31.7 / 30.4 vs 32.35). With a layer split the engine does not refine this value at runtime, so measure it.
2. **English draft vocabulary** (`--mtp-draft-vocab .../data/draft_vocab_en.bin`, about +1 tok/s). It frees ~110 MiB
   on the card that holds the draft head, and the main model still verifies every token. Setup suggests it for 8 GB
   cards too.
3. **k8v4 KV + KV streaming for 128K.** int8 K keeps attention scores exact and V is 4-bit. Without streaming, the
   larger KV leaves the second card too few expert-cache slots to lend the prompt path, so the prompt chunk shrinks
   from 1,536 to 768 tokens and long prompts lose ~25%. `--kv-resident 32768` keeps 32K cells per layer in VRAM and
   the rest in 0.7 GiB of pinned RAM, which brings prompt speed back with no decode cost.
4. **GDDR5 memory offset +800** (+5-6%, optional, hardware-specific). Under CUDA the 1070 runs in P2 with memory at
   3802 MHz. NVML's memory-clock offset works headless on these cards (no X server, no Coolbits): +800 puts P2 at
   4201 MHz, copy bandwidth 204 -> 228 GB/s. One card first showed VRAM errors at +1200, so +800 leaves margin.
   GDDR5 has no ECC, so test your own cards: [`recipe/05-memory-offset.sh`](recipe/05-memory-offset.sh).

Things that did **not** help are listed in [results/README.md](results/README.md): spec depth, draft threshold,
4-bit draft layer, more CPU workers, window pipelining, bigger prompt chunks, FP32 dense GEMMs, the CPU governor,
q4_0 KV, a higher power limit (the cards draw 50-120 W of 151 W). Huge pages are already in use: the 47 GB expert
arena gets transparent huge pages by default, so `vm.nr_hugepages` would only lock RAM away.

## Why ~32 is the ceiling on these cards

A decode window is ~86 ms for 2.35 tokens. About 70% is GPU work, which is bound by the 1070's 256 GB/s, about 19%
is waiting for experts computed on the CPU, and about 7% is the draft layer. Only ~1,500 experts fit in 2x8 GB, so
half of each token's experts run on the CPU. Next steps that matter are hardware ones: more VRAM, or a newer card
generation. Software settings do not move it. Full profile: [results/README.md](results/README.md#why-it-tops-out-near-31-toks-the-decode-profile).

## Machine

| | |
| --- | --- |
| GPUs | 2x NVIDIA GeForce GTX 1070 8GB (Pascal, sm_61), PCIe 3.0 x16 each |
| Combined VRAM | 16 GB |
| NVLink | No |
| CPU | Intel Xeon E5-2690 v4 (14 cores / 28 threads, AVX2, no AVX-512) |
| RAM | 64 GB DDR4-2133 RDIMM (this board runs 3 of 4 memory channels) |
| Storage | 1 TB NVMe |
| OS | Ubuntu 24.04.5 LTS, kernel 6.8 |
| Driver / CUDA | 580.178.04 (`nvidia-driver-580-server`) / CUDA 12.9.86 |
| Model | [ISTA-DASLab/Qwen3.8-Flash-Next-GSQ-RCO-GGUF](https://huggingface.co/ISTA-DASLab/Qwen3.8-Flash-Next-GSQ-RCO-GGUF) IQ3_S (via `strata launch --model iq3_s`) |

Details: [`hardware.json`](hardware.json).

## Reproduce

1. [`recipe/01-driver-and-cuda.sh`](recipe/01-driver-and-cuda.sh) installs driver 580 (the last branch for Pascal)
   and CUDA 12.9 (CUDA 13 cannot build sm_61). An apt pin stops NVIDIA's repo from replacing the driver. Reboot.
2. [`recipe/02-install-strata-and-model.sh`](recipe/02-install-strata-and-model.sh) installs the Strata Terminal
   (no sudo) and downloads the model, about 89 GB. It ends with "couldn't find an engine for this computer". That is
   expected.
3. [`recipe/03-build-sm61-engine.sh`](recipe/03-build-sm61-engine.sh) builds the engine with
   `-DSTRATA_EXPERIMENTAL_SM60=ON -DCMAKE_CUDA_ARCHITECTURES=61` (about 10 minutes) and packages it into Strata's
   component folder.
4. [`recipe/04-apply-tuned-config.py`](recipe/04-apply-tuned-config.py) applies the three settings above to the run
   config.
   Optional: [`recipe/05-memory-offset.sh`](recipe/05-memory-offset.sh) installs the memory-offset helper, a boot unit
   (off by default) and a VRAM test, so you can find your own cards' safe offset.
5. [`recipe/strata.service`](recipe/strata.service) runs it at boot as a systemd user service
   (`strata serve --profile ...`).
6. Measure on your box: [`benchmarks/ab_bench.py`](benchmarks/ab_bench.py) `--config <run config> --docs <folder of
   .md> --name baseline`, then the same with `--args "--pcie-frac 0.2"` and so on.
   For a **steady-state decode** number (the longer 512-token measurement that produced the 47.5 figure, not the
   128-token sample), use [`benchmarks/hbench512.py`](benchmarks/hbench512.py) `--label <name>` against the running
   server. It reports `timings.predicted_per_second` over the full 512-token completion, which at that length *is* the
   steady-state rate (the first-token ramp is diluted to ~12%).

Gotchas we hit along the way are listed in [NOTES.md](NOTES.md).

This is one machine and one model. Expect different `--pcie-frac` winners with a different CPU or PCIe generation.

## Sample projects

[`projects/dragon-rider-aerie/`](projects/dragon-rider-aerie/) is a self-contained Three.js voxel
scene - a dragonrider's aerie on a sea stack, 1,658 lines in one 66 KB `index.html`, written end to
end by this model in this 128K window with nothing beyond three.js core. It shows what the rig is
good at *producing*, rather than only how fast it reads tokens: 45,981 voxel blocks, 25,644 merged
faces, 37-44 draw calls, 60 fps in the browser. Open `index.html`, no build step.

[`projects/wall-100-years/`](projects/wall-100-years/) is a 15-second procedural film - one brick
wall aging a century on a fixed camera, every pixel and every sound synthesized from simulation
math, seed `7311`, 850 lines of pure Node. Deterministic: the same command re-renders the cut
byte-exact.

[`projects/elephant-habitat/`](projects/elephant-habitat/) is a voxel elephant rehabilitation
sanctuary - one 46 KB HTML file, 7,198 voxels, 5 elephants, 0 console errors - produced on the
abliterated Qwen4 build through a capped critique-revise loop: a one-shot, a self-critique, then
two render-gated revision turns, 99,421 completion tokens end to end. It shipped as an X post;
the record includes the loop's gates and a head-to-head with the sibling dual-3060 run.

[`projects/living-worlds/`](projects/living-worlds/) is two orthographic Three.js dioramas - an
industrial dwarven forge and a frontier space colony - built end to end from procedural geometry and
seeded runtime canvas textures: no image files, every asset generated at load. Both worlds carry a
visual-diff and perf harness, and a detail pass over the featured items held frame rate at the
pre-pass baseline (60.1 fps, p95 16.7 ms) with bundles under a 600 KB budget.
