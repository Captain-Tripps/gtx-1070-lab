// Side-by-side before/after comparison images for the checkpoint pack.
// Usage: node test/compose-comparisons.js
// Writes labeled pairs into ../screenshots/space-colony/checkpoint/.
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const shotsDir = join(here, '../../screenshots/space-colony');
const outDir = join(shotsDir, 'checkpoint');

// [name, before-suffix, after-suffix]
const pairs = [
  ['spacecraft-close', 'before', 'after'],
  ['habitat-close', 'before', 'after'],
  ['habitat-level', 'before', 'after'],
  ['landing-close', 'before', 'after'],
  ['overhead', 'before', 'after'],
  ['default-view', 'before', 'after']
];

async function composePair(browser, name, beforeSuffix, afterSuffix) {
  const page = await browser.newPage();
  const beforePath = join(shotsDir, `${name}-${beforeSuffix}.png`);
  const afterPath = join(shotsDir, `${name}-${afterSuffix}.png`);
  const a = readFileSync(beforePath).toString('base64');
  const b = readFileSync(afterPath).toString('base64');

  const outB64 = await page.evaluate(async ([a, b, name]) => {
    const load = (src) => new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => res(img);
      img.onerror = rej;
      img.src = src;
    });
    const [ia, ib] = await Promise.all([
      load('data:image/png;base64,' + a),
      load('data:image/png;base64,' + b)
    ]);
    const gap = 24;
    const labelH = 56;
    const w = ia.width * 2 + gap;
    const h = Math.max(ia.height, ib.height) + labelH;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#101014';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(ia, 0, labelH);
    ctx.drawImage(ib, ia.width + gap, labelH);
    ctx.fillStyle = '#e8e4dc';
    ctx.font = 'bold 32px system-ui, sans-serif';
    ctx.fillText(`BEFORE - ${name}`, 16, 38);
    ctx.fillText(`AFTER - ${name}`, ia.width + gap + 16, 38);
    return canvas.toDataURL('image/png').split(',')[1];
  }, [a, b, name]);

  const outPath = join(outDir, `${name}-before-after.png`);
  writeFileSync(outPath, Buffer.from(outB64, 'base64'));
  await page.close();
  console.log(`wrote ${outPath}`);
}

async function main() {
  mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  for (const [name, b, a] of pairs) {
    await composePair(browser, name, b, a);
  }
  await browser.close();
  console.log('comparisons done');
}

main().catch((err) => { console.error(err); process.exit(1); });
