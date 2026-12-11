# Qwen4-35B-A3B on dual GTX 1070 8GB (Strata + MTP)

**Same hardware as the Flash-Next recipe: two NVIDIA GeForce GTX 1070 8GB cards (Pascal, 2016; 16 GB combined,
no NVLink), a 14-core Broadwell Xeon and 64 GB of DDR4.**

This is a companion to the Flash-Next recipe above: a different model on the same cards, with the same
experimental sm_61 Strata engine build. Qwen4-35B-A3B is a 35B-parameter MoE (3B active) — much smaller than
Flash-Next's 125B — and with the MTP draft layer wired in, it decodes **54-60 tok/s** on these cards versus
Flash-Next's ~31-37.

Current setup (4 Dec 2026):

- **54-60 tok/s decode** (512-token steady-state; 54.2 at 100-token prompt, 60.0 at 200, 56.9 at 500)
- **460-465 tok/s prefill** on long prompts (1K+ tokens)
- Model: `Qwen4-35B-A3B-UD-IQ3_XXS` (~15 GB across RAM + VRAM), with the MTP draft layer (`--spec 3`)
- Strata **0.2.26** with the sm_61 engine build, **built for `sm_61` with CUDA 12.9**, NVIDIA driver 580
- Layer split across both cards, ~7.4 GB VRAM each
- **128K context** (`--max-context 131072`) via `--kv k8v4 --kv-resident 32768`: KV cache streams from RAM,
  only 32K cells resident in VRAM
- Expert cache hit rate 93-98% during generation; MTP acceptance 67-71%
- **Vision**: CPU picture reader (`strata-vision` + `mmproj-BF16.gguf`), a 1024x576 frame costs 576 image
  tokens and ~3.8 s to encode, ~1.07 GB of RAM and no VRAM

## Abliterated UD-IQ4_XS: context-depth sweep (11 Dec 2026)

The pair now runs the **abliterated build at UD-IQ4_XS** instead of the stock IQ3_XXS above:
`trunk40-abl.gguf` + `pack-IQ4_XS-abl` + shard 2 of `Qwen4-35B-A3B-abliterated-UD-IQ4_XS`, Strata
0.2.26 control / q4-lite engine 0.1.74, the same sm_61 build and serving flags
(`--spec 3 --spec-min-p 0.5 --kv k8v4 --kv-resident 32768 --prefill auto --expert-cache auto
--lookup-max-t 12 --lookup-chain 4`), ~7.2 GB VRAM per card. Run conditions: cards idle, temperature
0, reasoning off, 512-token decode, a fresh prompt per trial, two reps to 32K and one rep above.
Config: [`run-config-abl-iq4xs.json`](run-config-abl-iq4xs.json).

Method: each trial sends a fresh slice of three Project Gutenberg novels - no repeated filler (that
is pathological for the MTP drafter) and no shared prefix (`cache_n` was 0 on every row) - and asks
for a 400-word summary in original prose: a composition task, not a copy task, so the n-gram lookup
drafter cannot inflate acceptance. Prefill and decode come from the server's own `timings` block.
Harness: [`benchmarks/qwen4_abl_sweep.py`](../benchmarks/qwen4_abl_sweep.py) and
[`benchmarks/qwen4_abl_127k.py`](../benchmarks/qwen4_abl_127k.py); raw rows:
[`results/qwen4-abl-iq4xs-sweep-2026-12-11.json`](../results/qwen4-abl-iq4xs-sweep-2026-12-11.json).

| Prompt tokens | Prefill tok/s | First token (server) | Decode tok/s | MTP accept |
| ---: | ---: | ---: | ---: | ---: |
| 1.1-1.2K | 506-528 | 2.2-2.3 s | 56.1-56.5 | 67-68% |
| ~4.2K | 513-515 | 8.1 s | 51.6-52.2 | 58-62% |
| ~8.8K | 532-538 | 16.4-16.6 s | 51.8-54.7 | 62-67% |
| ~17-18K | 674-700 | 24.7-26.1 s | 51.5-58.6 | 62-78% |
| ~34-35K | 786-789 | 43.2-44.3 s | 50.4-51.6 | 63% |
| ~70K | 832 | 84.3 s | 57.2 | 77% |
| ~104K | 797 | 131.0 s | 47.3 | 62% |
| ~121K | 779 | 155.6 s | 46.9 | 60% |

- **Prefill gets faster with depth, not slower.** ~510-530 tok/s up to 9K, ~680-700 at 17K, ~790 at
  35K, peak 832 at 70K, settling at 779-797 from 104K to 121K. The rise is consistent across sizes
  and reps, so the trend is real; the likely cause is the expert cache and profile warming up as a
  long prompt streams through. That part is inference, not measurement.
- **Decode holds 47-59 tok/s across the whole window.** No collapse with depth: ~56 at 1K against
  ~47 at 104-121K. Rep-to-rep spread reaches 4 tok/s at equal sizes and tracks MTP acceptance
  (62-78% at the same size), not depth. Prefill reps agree within 2-4%.
- **The cap is hard and honest.** A 126,976-token prompt was rejected with HTTP 400 before prefill -
  the 131,072 cap counts the completion too. The largest prompt measured here is 121,201 tokens with
  512 tokens of answer room; the follow-up harness shrinks 5% and retries on rejection.
- The stock IQ3_XXS log above (54-60 tok/s decode, 460-465 prefill) is a different quant on a
  different day, so these numbers are not an A/B against it. A same-day stock-vs-abliterated run
  would bound any delta; not run yet.

## The 512K ladder (11 Dec 2026)

Same model, same harness, one change: `--max-context` raised in two steps (262,144, then 524,288),
everything else untouched (`--kv k8v4 --kv-resident 32768`), and VRAM stayed flat at ~7.4/7.2 GiB
per card the whole way. The model can stretch this far because of its architecture: 10 of its 40
layers are full attention (2 KV heads, 256 dims) and the other 30 are SSM/recurrent with
constant-size state, so at k8v4 the KV cache costs ~15 KB per token - a 504K prompt is ~7.7 GB of
KV, and it all lives in the box's 62 GB of system RAM. Harness:
[`benchmarks/qwen4_ladder.py`](../benchmarks/qwen4_ladder.py); raw rows:
[`results/qwen4-abl-iq4xs-ladder-512k-2026-12-11.json`](../results/qwen4-abl-iq4xs-ladder-512k-2026-12-11.json).

| Prompt tokens | Prefill tok/s | Decode tok/s | MTP accept | Wall per 512-token answer |
| ---: | ---: | ---: | ---: | ---: |
| 139,523 | 824 | 46.4 | 61% | 3.0 min |
| 216,528 | 724 | 46.8 | 65% | 5.2 min |
| 254,498 | 680 | 45.3 | 64% | 6.4 min |
| 425,174 | 573 | 39.3 | 55% | 12.6 min |
| 504,322 | 530 | 39.2 | 59% | 16.1 min |

- **Decode bends, it does not collapse:** 45-47 tok/s from 139K to 254K, 39 at 425-504K. Dense
  attention at 254K would mean reading ~4 GB of KV per generated token, which this box's DDR4
  bandwidth cannot do at these rates - so the model's built-in indexer (top-k 2048 sparse
  attention) looks engaged end to end. That last part is inference; the rates are the measurement.
- **Prefill decays gently:** 824 tok/s at 139K against 530 at 504K. The real cost of a 500K-token
  prompt is the ~16 min of prefill, then ~13 s to answer.
- **Memory was never the ceiling.** System RAM after the 504K trial: 31 GB of 62 GB used. The
  model's native `context_length` is 1,048,576 and its KV (~16 GB at k8v4) would fit here too;
  1M is not tested, and prefill time (~30 min) is the only part that looks painful.

## What made the difference

1. **The MTP drafter was the missing piece.** Without it, Qwen4 decoded at 42 tok/s with zero speculation.
   The engine had no `--mtp` flag wired up, so the draft layer simply was not loaded. Building the drafter
   runtime from the BF16 checkpoint (31 `mtp.*` tensors) and adding
   `--mtp <rt-dir> --spec 3 --spec-min-p 0.5` gave a **1.35-1.47x decode speedup**.
2. **`--prefill auto`** lets the engine choose the optimal prompt chunk size. Result: 460 tok/s prefill on
   long prompts, matching Flash-Next's burst speed despite the smaller model.
3. **`--kv k8v4` + `--kv-resident 32768`** keeps the KV footprint small enough for the expert cache to
   stay warm while still allowing a 128K window. The cache streams from RAM; only 32K cells stay in VRAM.
4. **Expert profile** (`--expert-profile <file>`) records which experts are hot and lets the engine pre-load
   them. The profile is model- and prompt-mixture-specific; generate it on your own workload.

## Configuration

The run config (`run-qwen4-iq3xxs.json`) is a Strata serve config with the Qwen4 sidecar keys:

```json
{
  "exe": "<strata-install>/q4-lite/strata",
  "arch": "qwen4exp_q4_lite",
  "args": [
    "--gpu", "0,1",
    "--layer-split", "20",
    "--pack", "<model-dir>/pack-UD-Q4_K_XL",
    "--native", "<model-dir>/trunk40.gguf",
    "--ple-gguf", "<model-dir>/Qwen4-35B-A3B-UD-IQ3_XXS-00002-of-00002.gguf",
    "--max-context", "131072",
    "--kv", "k8v4",
    "--kv-resident", "32768",
    "--prefill", "auto",
    "--expert-cache", "auto",
    "--expert-profile", "<model-dir>/qwen4-expert-profile.bin",
    "--vision",
    "--spec", "3",
    "--spec-min-p", "0.5"
  ],
  "tokenizer": "<model-dir>/pack-UD-Q4_K_XL/tokenizer",
  "model_name": "qwen4-35b-a3b-ud-iq3_xxs",
  "qwen4_mtp": "<model-dir>/mtp-rt",
  "vision": {
    "exe": "<strata-install>/q4-lite/strata-vision",
    "mmproj": "<model-dir>/mmproj-BF16.gguf",
    "model": "<model-dir>/trunk40.gguf",
    "gpu": false,
    "max_tokens": 1024
  }
}
```

The `qwen4_mtp` key is a Strata serve sidecar: the server converts it to `--mtp <path>` at launch. The
`--conversation-cache-mib` is injected by the server (not in the config) — it sets the RAM conversation
cache size.

Launch:

```bash
cd <strata-install>
python3 serve/server.py --engine strata --config <model-dir>/run-qwen4-iq3xxs.json \
  --host 127.0.0.1 --port 8080 --parallel 1 --api-key <your-key>
```

## Systemd service

```ini
[Unit]
Description=Qwen4-35B-A3B engine service (UD-IQ3_XXS + MTP drafter)
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
WorkingDirectory=<strata-install>
ExecStart=/usr/bin/python3 serve/server.py --engine strata \
  --config <model-dir>/run-qwen4-iq3xxs.json \
  --host 127.0.0.1 --port 8080 --parallel 1 --api-key <your-key>
Restart=on-failure
RestartSec=20
TimeoutStartSec=600
TimeoutStopSec=60
Environment=PYTHONUNBUFFERED=1
# PLE table lock measured up to 6% faster decode; default RLIMIT_MEMLOCK is too low
LimitMEMLOCK=infinity

[Install]
WantedBy=default.target
```

## Building the MTP drafter

The drafter is not distributed with the model. There are two routes.

### From the published Qwen4 MTP sidecar (recommended)

The Qwen4 MTP sidecar (`MTP/mtp-Qwen4-35B-A3B-Q8_0.gguf`, ~2.0 GB) is a 41-block `qwen4exp` file: `blk.40.*`
(a full attention block with hyper-connections and a Q8_0 shared expert), `blk.40.nextn.*`, `token_embd` and
`output`. The engine's drafter runtime uses Flash-Next's `fc_*` layout, so convert it with
[`recipe/mtp/mtp_qwen4_rt.py`](recipe/mtp/mtp_qwen4_rt.py):

```bash
python tools/mtp_qwen4_rt.py --gguf mtp-Qwen4-35B-A3B-Q8_0.gguf --out <model-dir>/mtp-rt
```

That maps `blk.40.*` / `nextn.*` / hyper-connection tensors onto the engine's `fc_*` drafter layout. Then set
the config's `qwen4_mtp` key to `<model-dir>/mtp-rt`.

### From a BF16 checkpoint (from scratch)

`mtp_fetch.py` -> `mtp_pack.py` -> `mtp_rt.py` do fetch, pack and runtime. One caveat: `mtp_fetch.py`'s
defaults (pinned revision and its SHA256 table) are for the **Qwen3.8-Flash-Next** checkpoint. For another
checkpoint, pass `--repo <checkpoint-resolve-url>` and either match the hashes or set
`STRATA_ALLOW_UNPINNED=1`. Pack with `--experts q8_0` for the best acceptance rate (67-71% measured here).

```bash
python tools/mtp_fetch.py fetch --repo <checkpoint-resolve-url> --out <work-dir>/mtp-bf16
python tools/mtp_pack.py --src <work-dir>/mtp-bf16 --experts q8_0 --out <work-dir>/mtp-q8_0.gguf
python tools/mtp_rt.py --gguf <work-dir>/mtp-q8_0.gguf --out <model-dir>/mtp-rt
```

These scripts are written for the **Strata source tree**: copy them into its `tools/` directory (next to
`_paths.py`) and run from there, or put that directory on `PYTHONPATH`. `mtp_pack.py` and `mtp_rt.py` import
`_paths.gguf_lib`, and `mtp_fetch.py` imports `strata_control`, so they will not run standalone outside it.

## Pictures (vision)

Strata reads images through `strata-vision`, its llama.cpp mtmd build, plus the model's `mmproj`
projector. The GGUF build takes this route; the `.strata` tiers need a Metal-only projector
conversion and do not work on Linux. Two edits to the run config, then restart:

- add `--vision` to `args` (a bare flag; the reader itself is the `vision` section)
- add the `vision` section shown above: `exe`, `mmproj`, `model` (the trunk GGUF), `gpu: false`,
  `max_tokens`

The projector is `mmproj-BF16.gguf` (902,822,144 bytes, sha256
`db3ccef727493272bd338ca87a3e186caaf5fe442118de1c561f7e07ac15a70e`), at the root of
`unsloth/Qwen4-35B-A3B-GGUF` revision `85a51187d937d87d799be9a10fa30732ee31432c`. `gpu: false` runs
the reader on the CPU: 8 GB cards sit under the 23.5 GB threshold the GPU reader wants, and the CPU
reader costs about 1.07 GB of RAM and no VRAM.

Test the reader on its own before restarting the service - it prints the tower it loads and takes
`ENC <img> <out>` on stdin, so a mismatched projector fails in seconds instead of as a unit that
will not come up:

```bash
printf 'ENC test.png test.sve\n' | strata-vision \
  --mmproj mmproj-BF16.gguf --model trunk40.gguf --max-tokens 1024
```

A 1024x576 frame comes back as `own tower (qwen3vl_merger, 27 layers, width 1152)`, 576 image
tokens, about 3.8 s. On startup the server logs `images on` and `/v1/models` reports
`input_modalities: ["text", "image"]`. Decode holds at 48-52 tok/s with the reader resident; a
625-token image prompt answered in 7.9 s. A `400 ... this server was started without the vision
encoder` means the `vision` section is missing.

## Comparison with Flash-Next on the same cards

| Metric | Qwen4 + MTP | Flash-Next IQ3_S |
| --- | --- | --- |
| Decode | 54-60 tok/s | 31-37 tok/s |
| Prefill (long) | 460 tok/s | 400+ tok/s |
| Model size | ~15 GB | ~22 GB |
| Context | 128K | 128K |
| Quality | UD-IQ3_XXS | IQ3_S |

Qwen4 matches Flash-Next on context (128K) while decoding roughly 1.6x faster. The 128K window uses the
same KV trick Flash-Next uses on these cards - `--kv k8v4` with `--kv-resident 32768`, so the KV cache
streams from RAM and only 32K cells stay in VRAM. If you want the simplest 4K-only config, drop
`--max-context` to `4096`, set `--kv q4_0`, and remove `--kv-resident`; you will gain a little headroom in
the expert cache at the cost of the long window.

## Caveats

- **128K context via RAM-streamed KV.** The config uses `--max-context 131072` with `--kv k8v4` and
  `--kv-resident 32768`. Only 32K KV cells are held in VRAM; the rest streams from system RAM. That is
  what makes 128K fit alongside the expert cache on 16 GB of combined VRAM. Very long prompts pay a
  prefill cost as the cache pages in, but decode speed holds.
- **Expert profile is workload-specific.** Generate it on your own prompt mixture; a profile from a different
  workload will not help.
- **MTP drafter is Qwen4-specific.** The DFlash2 drafter is for Flash-Next only; Qwen4 uses its own MTP
  architecture.
