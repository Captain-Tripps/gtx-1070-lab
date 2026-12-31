// Checkpoint gates: bundle size < 600 KB and after-perf >= 90% of baseline.
// Usage: node test/checkpoint-gates.js
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const shots = join(here, '../../screenshots/dwarven-forge');

let fail = 0;
const check = (ok, label, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}${detail ? ` - ${detail}` : ''}`);
  if (!ok) fail++;
};

// Bundle gate: largest JS chunk in dist must be under 600 KB.
const assetsDir = join(here, '../dist/assets');
if (!existsSync(assetsDir)) {
  check(false, 'dist/assets exists (run npm run build first)', assetsDir);
} else {
  const chunks = readdirSync(assetsDir).filter((f) => f.endsWith('.js'));
  let largest = 0;
  let largestName = '';
  for (const f of chunks) {
    const size = readFileSync(join(assetsDir, f)).length;
    if (size > largest) { largest = size; largestName = f; }
  }
  check(largest < 600 * 1024, 'main JS chunk < 600 KB',
    `${largestName} ${(largest / 1024).toFixed(1)} KB`);
}

// Perf gate: after fps >= 0.9 * baseline fps.
const afterPath = join(shots, 'perf-after.json');
const basePath = join(shots, 'perf-baseline.json');
if (!existsSync(afterPath) || !existsSync(basePath)) {
  const missing = [
    !existsSync(afterPath) && 'perf-after.json',
    !existsSync(basePath) && 'perf-baseline.json'
  ].filter(Boolean);
  check(false, 'perf JSONs present (node test/perf.js <path>)', `missing: ${missing.join(', ')}`);
} else {
  const after = JSON.parse(readFileSync(afterPath, 'utf8'));
  const base = JSON.parse(readFileSync(basePath, 'utf8'));
  const ratio = after.fps / base.fps;
  check(ratio >= 0.9, 'after fps >= 90% of baseline',
    `after ${after.fps} fps / p95 ${after.p95FrameMs} ms vs baseline ${base.fps} fps / p95 ${base.p95FrameMs} ms (${(ratio * 100).toFixed(1)}%)`);
}

process.exit(fail ? 1 : 0);
