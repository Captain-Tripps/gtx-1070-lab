#!/usr/bin/env python3
"""Context-ladder bench: fresh-prose trials at increasing prompt sizes.

Usage: qwen4_ladder.py OUT.json TARGET [TARGET ...]
Each TARGET is a prompt-token target; nchars = target * calibrated chars/token,
shrunk 5% per context-limit rejection (server rejects over-cap before prefill).
Every row carries nvidia-smi VRAM and serve-process RSS so KV spill is visible.

Env: HERMES_HOST (default 127.0.0.1), HERMES_PORT, MODEL, CORPUS, KEYFILE.
"""
import json
import os
import subprocess
import sys
import time
import urllib.request
import urllib.error

HOST = os.environ.get("HERMES_HOST", "127.0.0.1")
PORT = int(os.environ.get("HERMES_PORT", "8080"))
MODEL = os.environ.get("MODEL", "qwen4-35b-a3b-ud-iq4_xs")
CORPUS = os.environ.get("CORPUS", "corpus.txt")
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


def mem_sample():
    out = {"gpu_mib": [], "rss_mib": 0}
    try:
        r = subprocess.run(["nvidia-smi",
                            "--query-gpu=memory.used",
                            "--format=csv,noheader,nounits"],
                           capture_output=True, text=True, timeout=10)
        out["gpu_mib"] = [int(x) for x in r.stdout.split()]
    except Exception:
        pass
    try:
        r = subprocess.run(["pgrep", "-f", "serve/server.py --engine strata"],
                           capture_output=True, text=True, timeout=10)
        pid = r.stdout.split()[0]
        for line in open("/proc/%s/status" % pid):
            if line.startswith("VmRSS"):
                out["rss_mib"] = int(line.split()[1]) // 1024
                break
    except Exception:
        pass
    return out


def try_once(nchars, seed):
    span = max(1, len(corpus) - nchars - 2000)
    off = (seed * 2654435761) % span
    doc = corpus[off:off + nchars]
    payload = {"model": MODEL,
               "messages": [{"role": "user", "content": doc + INSTR}],
               "max_tokens": DECODE, "temperature": 0, "stream": False,
               "reasoning_effort": "none"}
    t0 = time.time()
    r = post(payload, 3600)
    wall = time.time() - t0
    u = r.get("usage", {})
    t = r.get("timings", {}) or {}
    ch = (r.get("choices") or [{}])[0]
    row = {"nchars": nchars,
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
    row.update(mem_sample())
    return row


def main():
    sys.stdout.reconfigure(line_buffering=True)
    out_path = sys.argv[1]
    targets = [int(x) for x in sys.argv[2:]]

    probe = corpus[1000:5000]
    r = post({"model": MODEL,
              "messages": [{"role": "user", "content": probe + "\n\nReply with just: done"}],
              "max_tokens": 4, "temperature": 0, "reasoning_effort": "none"}, 300)
    cpt = len(probe) / r["usage"]["prompt_tokens"]
    print("chars_per_token=%.3f" % cpt, flush=True)

    rows = []
    for i, target in enumerate(targets):
        nchars = int(target * cpt)
        for attempt in range(8):
            try:
                row = try_once(nchars, 999983 * (i + 1))
                row["target"] = target
                print("OK " + json.dumps(row), flush=True)
                rows.append(row)
                break
            except urllib.error.HTTPError as e:
                body = e.read().decode("utf-8", "replace")[:200]
                print("HTTP %d at nchars=%d: %s" % (e.code, nchars, body), flush=True)
                nchars = int(nchars * 0.95)
            except Exception as e:
                print("ERR at nchars=%d: %s" % (nchars, e), flush=True)
                nchars = int(nchars * 0.95)
            time.sleep(3)
        json.dump({"model": MODEL, "date": "2026-12-11", "decode_tokens": DECODE,
                   "rows": rows}, open(out_path, "w"), indent=2)
        time.sleep(3)
    print("wrote " + out_path, flush=True)


main()
