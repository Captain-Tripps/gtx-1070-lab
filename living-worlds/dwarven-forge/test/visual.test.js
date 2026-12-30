// Visual + structural checks against the running app (dev server on 5173).
// Each section is added by the plan task that owns it; all run in one browser.
import { chromium } from 'playwright';

const URL = 'http://localhost:5173';

// Vite can destroy the execution context mid-evaluate when it re-optimizes
// deps after seeing a module graph for the first time. Retry through it.
async function evalWithRetry(page, fn, arg, attempts = 4) {
  for (let i = 0; ; i++) {
    try {
      return await page.evaluate(fn, arg);
    } catch (e) {
      if (i >= attempts - 1 || !/context was destroyed|Execution context/i.test(String(e))) throw e;
      await page.waitForFunction(() => window.__threeApp, null, { timeout: 30000 });
      await page.waitForTimeout(1000);
    }
  }
}

async function texturesSection(page, check) {
  const report = await evalWithRetry(page, async () => {
    const mod = await import('/src/textures.js');
    const a = mod.makeTextureSet(1337);
    const a2 = mod.makeTextureSet(1337);
    const b = mod.makeTextureSet(999);
    const stats = (tex) => {
      const c = tex.image;
      const ctx = c.getContext('2d');
      const d = ctx.getImageData(0, 0, c.width, c.height).data;
      let sum = 0, sum2 = 0, n = 0, r = 0, bl = 0;
      for (let i = 0; i < d.length; i += 16) {
        sum += d[i]; sum2 += d[i] * d[i]; r += d[i]; bl += d[i + 2]; n++;
      }
      const mean = sum / n;
      return {
        w: c.width,
        h: c.height,
        stddev: Math.sqrt(Math.max(0, sum2 / n - mean * mean)),
        meanR: r / n,
        meanB: bl / n
      };
    };
    const out = { sets: {}, cached: a === a2 };
    for (const name of ['weatheredMetal', 'panel', 'rivetBand', 'heatStain', 'wood']) {
      out.sets[name] = { map: stats(a[name].map), rough: stats(a[name].roughnessMap) };
    }
    out.dataUrlSame = a.weatheredMetal.map.image.toDataURL() === a2.weatheredMetal.map.image.toDataURL();
    out.dataUrlDiff = a.weatheredMetal.map.image.toDataURL() !== b.weatheredMetal.map.image.toDataURL();
    return out;
  });

  for (const [name, pair] of Object.entries(report.sets)) {
    check(`${name} map is 256x256`, pair.map.w === 256 && pair.map.h === 256, `${pair.map.w}x${pair.map.h}`);
    check(`${name} map is non-blank`, pair.map.stddev > 8, `stddev ${pair.map.stddev.toFixed(1)}`);
    check(`${name} roughness is non-blank`, pair.rough.stddev > 8, `stddev ${pair.rough.stddev.toFixed(1)}`);
    if (name !== 'panel') {
      check(`${name} keeps warm forge hue (R >= B)`, pair.map.meanR >= pair.map.meanB,
        `R ${pair.map.meanR.toFixed(1)} B ${pair.map.meanB.toFixed(1)}`);
    }
  }
  check('makeTextureSet caches by seed', report.cached);
  check('same seed gives identical pixels', report.dataUrlSame);
  check('different seed gives different pixels', report.dataUrlDiff);
}

async function main() {
  const browser = await chromium.launch({
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__threeApp, null, { timeout: 30000 });
  await page.waitForTimeout(1500);

  let failed = 0;
  const check = (name, ok, detail = '') => {
    console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' - ' + detail : ''}`);
    if (!ok) failed++;
  };

  check('page loads without console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await texturesSection(page, check);

  await browser.close();
  if (failed) {
    console.error(`${failed} check(s) failed`);
    process.exit(1);
  }
  console.log('all visual checks passed');
}

main().catch((e) => { console.error(e); process.exit(1); });