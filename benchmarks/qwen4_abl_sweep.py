#!/usr/bin/env python3
"""Qwen4-35B-A3B abliterated (UD-IQ4_XS) context-depth sweep, dual GTX 1070 / Strata.

Method (matches the repo's hbench512 yardstick where it overlaps):
  - 512-token decode, temperature 0, reasoning off -> predicted_per_second is
    the steady-state rate (first-token ramp diluted to ~12%).
  - Prompt = a fresh slice of a real prose corpus (Gutenberg books), different
    offset per trial: no repeated filler (pathological for the MTP drafter)
    and no shared prefix (conversation cache must not inflate prefill; cache_n
    is checked and must be 0).
  - Task = summarize the document in original prose: a composition shape, not
    a copy task (n-gram lookup drafting would inflate acceptance on copies).

Run it from the bench directory on the server. Configure by env:
  HERMES_HOST  server address (default 127.0.0.1)   HERMES_PORT  default 8080
  HERMES_KEY   API key, or KEYFILE to a file        CORPUS       prose corpus file
  OUT          output JSON path
"""
import json
import os
import sys
import time
import urllib.request

HOST = os.environ.get("HERMES_HOST", "127.0.0.1")
PORT = int(os.environ.get("HERMES_PORT", "8080"))
MODEL = os.environ.get("MODEL", "qwen4-35b-a3b-ud-iq4_xs")
CORPUS = os.environ.get("CORPUS", "corpus.txt")
OUT = os.environ.get("OUT", "qwen4-abl-iq4xs-sweep.json")
KEYFILE = os.environ.get("KEYFILE", ".key")

TRIALS = [(1024, 2), (4096, 2), (8192, 2), (16384, 2), (32768, 2),
          (65536, 1), (98304, 1), (126976, 1)]
DECODE = 512

API_KEY = os.environ.get("HERMES_KEY") or open(KEYFILE).read().strip()


def post(payload, timeout):
    req = urllib.request.Request(
        "http://%s:%d/v1/chat/completions" % (HOST, PORT),
        data=json.dumps(payload).encode("utf-8"),
        headers={"Authorization": "Bearer " + API_KEY,
                 "Content-Type": "application/json"})
    return json.load(urllib.request.urlopen(req, timeout=timeout))


corpus = open(CORPUS, encoding="utf-8", errors="replace").read()

INSTR = ("\n\n---\nSummarize the key points of the document above in your own "
         "words. Write at least 400 words of continuous prose. Do not copy "
         "sentences verbatim.")


def calibrate():
    probe = corpus[1000:5000]
    r = post({"model": MODEL,
              "messages": [{"role": "user", "content": probe + "\n\nReply with just: done"}],
              "max_tokens": 4, "temperature": 0, "reasoning_effort": "none"}, 180)
    return len(probe) / r["usage"]["prompt_tokens"]


def slice_for(target_tokens, cpt, seed):
    nchars = int(target_tokens * cpt)
    span = max(1, len(corpus) - nchars - 2000)
    off = (seed * 2654435761) % span
    return corpus[off:off + nchars]


def run(target, rep, cpt, seed):
    doc = slice_for(target, cpt, seed)
    payload = {"model": MODEL,
               "messages": [{"role": "user", "content": doc + INSTR}],
               "max_tokens": DECODE, "temperature": 0, "stream": False,
               "reasoning_effort": "none"}
    t0 = time.time()
    r = post(payload, 1800)
    wall = time.time() - t0
    u = r.get("usage", {})
    t = r.get("timings", {}) or {}
    ch = (r.get("choices") or [{}])[0]
    row = {"target": target, "rep": rep,
           "prompt_tokens": u.get("prompt_tokens"),
           "completion_tokens": u.get("completion_tokens"),
           "cache_n": t.get("cache_n"),
           "prompt_ms": t.get("prompt_ms"),
           "prompt_per_second": t.get("prompt_per_second"),
           "predicted_per_second": t.get("predicted_per_second"),
           "predicted_ms": t.get("predicted_ms"),
           "draft_n": t.get("draft_n"),
           "draft_n_accepted": t.get("draft_n_accepted"),
           "finish_reason": ch.get("finish_reason"),
           "wall_s": round(wall, 1)}
    print(json.dumps(row), flush=True)
    return row


def main():
    sys.stdout.reconfigure(line_buffering=True)
    cpt = calibrate()
    print("chars_per_token=%.3f corpus_chars=%d" % (cpt, len(corpus)), flush=True)
    rows = []
    seed = 0
    for target, reps in TRIALS:
        for rep in range(1, reps + 1):
            seed += 1
            try:
                rows.append(run(target, rep, cpt, seed * 7919))
            except Exception as e:
                print("ERROR target=%s rep=%s: %s" % (target, rep, e), flush=True)
            time.sleep(3)
    json.dump({"model": MODEL, "date": "2026-12-11", "engine": "0.1.74",
               "decode_tokens": DECODE, "chars_per_token": round(cpt, 3),
               "rows": rows}, open(OUT, "w"), indent=2)
    print("wrote " + OUT, flush=True)


main()
