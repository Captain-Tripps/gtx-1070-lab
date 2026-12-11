#!/usr/bin/env python3
"""Strata single-stream decode sweep harness (steady-state, 512-token).

Extends hbench.py: measures DECODE at 512 tokens so the first-token ramp is
diluted to ~12% of the sample, and reports a STEADY-STATE decode rate (the
server's predicted_per_second over the full completion, which at 512 tokens is
the true steady-state number, not a 128-token sample that includes warmup).

The goal: reproduce the operator's recollection of "~48 t/s at one point" on a
yardstick long enough to capture steady state, then A/B the single-stream knobs
(--spec, --pcie-frac, --kv) against that same yardstick.

Usage:
    python3 hbench512.py --label mtp-spec6-pcie035 --out results/x.json
"""
import argparse
import json
import os
import sys
import time
import urllib.request

API_KEY = os.environ.get("HERMES_KEY", "")  # was a hardcoded literal; moved to env 2026-12-11
MODEL = "qwen3.8-flash-next-iq3_s"
HOST = os.environ.get("HERMES_HOST", "127.0.0.1")
PORT = 8080

PROMPT_TARGETS = (2048, 8192)
DECODE_TOKENS = 512          # steady-state sample (was 128 in hbench.py)


def _post(path, payload, timeout):
    body = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        "http://%s:%d%s" % (HOST, PORT, path),
        data=body,
        headers={"Authorization": "Bearer " + API_KEY,
                 "Content-Type": "application/json"},
    )
    return json.load(urllib.request.urlopen(req, timeout=timeout))


def build_prompt(target_tokens, approx_ratio=3.8):
    words = int(target_tokens / approx_ratio)
    filler = " ".join("word%d" % i for i in range(1, words + 1))
    instr = ("Write a short list. Each line is: number, word. Use the words from the text. "
             "Do not stop until you have written 40 lines. Here is the text: ")
    return instr + filler


def measure_one(prompt_text, decode_tokens, label):
    payload = {
        "model": MODEL,
        "messages": [{"role": "user", "content": prompt_text}],
        "max_tokens": decode_tokens,
        "temperature": 0,
        "stream": False,
        "reasoning_effort": "none",
    }
    t0 = time.time()
    resp = _post("/v1/chat/completions", payload, timeout=900)
    wall = time.time() - t0

    usage = resp.get("usage", {})
    timings = resp.get("timings", {}) or {}
    choice = (resp.get("choices") or [{}])[0]
    msg = choice.get("message") or {}

    pps = timings.get("predicted_per_second")
    pms = timings.get("predicted_ms")
    comp = usage.get("completion_tokens")
    # derived steady-state: tokens / (predicted_ms/1000), the server's own clock
    derived = (comp / (pms / 1000.0)) if (pms and comp) else None

    return {
        "label": label,
        "prompt_tokens": usage.get("prompt_tokens"),
        "completion_tokens": comp,
        "prompt_per_second": timings.get("prompt_per_second"),
        "predicted_per_second": pps,          # server avg over the FULL 512 completion
        "derived_steady_state": round(derived, 2) if derived else None,
        "prompt_ms": pms,
        "predicted_ms": pms,
        "draft_n": timings.get("draft_n"),
        "draft_n_accepted": timings.get("draft_n_accepted"),
        "finish_reason": choice.get("finish_reason"),
        "reasoning_len": len(msg.get("reasoning_content") or ""),
        "wall_s": round(wall, 2),
    }


def wait_until_ready(timeout_s=1800, poll=5):
    deadline = time.time() + timeout_s
    last_err = None
    while time.time() < deadline:
        try:
            r = _post("/v1/status", {}, timeout=8)
            if r.get("loaded"):
                return True
            last_err = "loaded=%s" % r.get("loaded")
        except Exception as e:
            last_err = "%s: %s" % (type(e).__name__, e)
        time.sleep(poll)
    print("server not ready after %ds (%s)" % (timeout_s, last_err), file=sys.stderr)
    return False


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--label", required=True)
    ap.add_argument("--decode", type=int, default=DECODE_TOKENS)
    ap.add_argument("--wait", action="store_true")
    ap.add_argument("--out", default="")
    args = ap.parse_args()

    sys.stdout.reconfigure(line_buffering=True)
    sys.stderr.reconfigure(line_buffering=True)
    if args.wait and not wait_until_ready():
        sys.exit(2)

    rows = []
    for target in PROMPT_TARGETS:
        prompt_text = build_prompt(target)
        print("[bench512] %s  prompt~%d  decode=%d ..." % (args.label, target, args.decode), flush=True)
        row = measure_one(prompt_text, args.decode, "prompt~%d" % target)
        row["target"] = target
        rows.append(row)
        print("[bench512]   prompt_tokens=%s  prefill=%s tok/s  decode=%s tok/s  "
              "steady=%s tok/s  drafts=%s/%s  finish=%s" % (
                  row["prompt_tokens"], row["prompt_per_second"],
                  row["predicted_per_second"], row["derived_steady_state"],
                  row["draft_n_accepted"], row["draft_n"],
                  row["finish_reason"]), flush=True)

    result = {"label": args.label, "rows": rows}
    text = json.dumps(result, indent=2)
    if args.out:
        with open(args.out, "w") as f:
            f.write(text)
        print("[bench512] wrote %s" % args.out, flush=True)
    print(text)


if __name__ == "__main__":
    main()
