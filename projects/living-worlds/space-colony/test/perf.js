// FPS + 95th-percentile frame time during real-time playback.
// Usage: node test/perf.js <outputPath>
// The path is required: a default would let a re-run overwrite the baseline
// and silently compare the pass against itself.
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const SAMPLE_MS = 10000;
const outArg = process.argv[2];
if (!outArg) {
  console.error('usage: node test/perf.js <outputPath>  (e.g. ../screenshots/space-colony/perf-after.json)');
  process.exit(2);
}
const outPath = resolve(outArg);

const browser = await chromium.launch({
  headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:5174', { waitUntil: 'networkidle' });
await page.waitForFunction(() => window.__threeApp, null, { timeout: 30000 });
await page.waitForTimeout(2000); // let the scene settle before measuring

const deltas = await page.evaluate((sampleMs) => new Promise((res) => {
  const deltas = [];
  let last = performance.now();
  const t0 = last;
  function tick(now) {
    deltas.push(now - last);
    last = now;
    if (now - t0 < sampleMs) requestAnimationFrame(tick);
    else res(deltas);
  }
  requestAnimationFrame(tick);
}), SAMPLE_MS);

await browser.close();

const mean = deltas.reduce((a, b) => a + b, 0) / deltas.length;
const sorted = [...deltas].sort((a, b) => a - b);
const p95 = sorted[Math.floor(sorted.length * 0.95)];
const result = {
  fps: Math.round((1000 / mean) * 10) / 10,
  p95FrameMs: Math.round(p95 * 10) / 10,
  sampleSeconds: SAMPLE_MS / 1000,
  frames: deltas.length
};

writeFileSync(outPath, JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify(result));
