#!/usr/bin/env python3
"""One big-prompt trial sized to land just under the 131072-token cap.

The corpus chars/token ratio varies by slice (3.5-4.3 measured), so we try a
character budget, and on a context-limit rejection shrink 5% and retry. The
server rejects over-cap requests before prefill, so failed tries are cheap.

Env: HERMES_HOST (default 127.0.0.1), HERMES_PORT, MODEL, CORPUS, OUT,
HERMES_KEY or KEYFILE.
"""
import json
import os
import sys
import time
import urllib.request
import urllib.error

HOST = os.environ.get("HERMES_HOST", "127.0.0.1")
PORT = int(os.environ.get("HERMES_PORT", "8080"))
MODEL = os.environ.get("MODEL", "qwen4-35b-a3b-ud-iq4_xs")
CORPUS = os.environ.get("CORPUS", "corpus.txt")
OUT = os.environ.get("OUT", "qwen4-abl-iq4xs-127k.json")
KEYFILE = os.environ.get("KEYFILE", ".key")
DECODE = 512

API_KEY = os.environ.get("HERMES_KEY") or open(KEYFILE).read().strip()

INSTR = ("\n\n---\nSummarize the key points of the document above in your own "
         "words. Write at least 400 words of continuous prose. Do not copy "
         "sentences verbatim.")

corpus = open(CORPUS, encoding="utf-8", errors="replace").read()


def post(payload, timeout):
    req = urllib.request.Request(
        "http://%s:%d/v1/chat/completions" % (HOST, PORT),
        data=json.dumps(payload).encode("utf-8"),
        headers={"Authorization": "Bearer " + API_KEY,
                 "Content-Type": "application/json"})
    return json.load(urllib.request.urlopen(req, timeout=timeout))


def try_once(nchars, seed):
    span = max(1, len(corpus) - nchars - 2000)
    off = (seed * 2654435761) % span
    doc = corpus[off:off + nchars]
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
    return {"nchars": nchars,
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


def main():
    sys.stdout.reconfigure(line_buffering=True)
    nchars = 470000
    seed = 424242
    rows = []
    for attempt in range(6):
        try:
            row = try_once(nchars, seed + attempt)
            print("OK " + json.dumps(row), flush=True)
            rows.append(row)
            break
        except urllib.error.HTTPError as e:
            body = e.read().decode("utf-8", "replace")[:300]
            print("HTTP %d at nchars=%d: %s" % (e.code, nchars, body), flush=True)
            nchars = int(nchars * 0.95)
            time.sleep(3)
    json.dump({"model": MODEL, "date": "2026-12-11", "decode_tokens": DECODE,
               "rows": rows}, open(OUT, "w"), indent=2)
    print("wrote " + OUT, flush=True)


main()
