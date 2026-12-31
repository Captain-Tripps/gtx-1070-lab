// Visual + structural checks against the running app (dev server on 5174).
// Skeleton from Task B1: page health + texture-set checks + a capture of
// each of the six QA views. Per-item sections (spacecraft, habitats,
// biodomes, containers) are added by the B2-B4 tasks that own them.
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const APP_URL = 'http://localhost:5174';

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
    const a = mod.makeTextureSet(4242);
    const a2 = mod.makeTextureSet(4242);
    const b = mod.makeTextureSet(999);
    const stats = (tex) => {
      const c = tex.image;
      const ctx = c.getContext('2d');
      const d = ctx.getImageData(0, 0, c.width, c.height).data;
      let sum = 0, sum2 = 0, n = 0;
      for (let i = 0; i < d.length; i += 16) {
        sum += d[i]; sum2 += d[i] * d[i]; n++;
      }
      const mean = sum / n;
      return {
        w: c.width,
        h: c.height,
        stddev: Math.sqrt(Math.max(0, sum2 / n - mean * mean))
      };
    };
    const out = { sets: {}, cached: a === a2 };
    for (const name of ['weatheredMetal', 'panel', 'rivetBand', 'heatStain', 'wood', 'stone']) {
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
  }
  check('makeTextureSet caches by seed', report.cached);
  check('same seed gives identical pixels', report.dataUrlSame);
  check('different seed gives different pixels', report.dataUrlDiff);
}

// Environment bake must exist for metals to read (B1 hard prerequisite).
async function environmentSection(page, check) {
  const report = await evalWithRetry(page, () => {
    const { renderer, scene } = window.__threeApp;
    return {
      hasRenderer: !!renderer,
      hasScene: !!scene,
      hasEnvironment: !!scene.environment,
      environmentType: scene.environment ? scene.environment.constructor.name : 'none'
    };
  });
  check('__threeApp exposes renderer', report.hasRenderer);
  check('__threeApp exposes scene', report.hasScene);
  check('scene.environment is baked (PMREM)', report.hasEnvironment, report.environmentType);
}

// Every QA view renders non-empty and its capture file is written.
async function viewsSection(page, check) {
  const views = [
    { name: 'default-view', position: [70, 50, 70], target: [0, 10, 0], zoom: 1 },
    { name: 'landing-close', position: [20, 15, 20], target: [0, 8, 0], zoom: 1 },
    { name: 'overhead', position: [0, 90, 0.1], target: [0, 0, 0], zoom: 1 },
    { name: 'habitat-level', position: [35, 6, 35], target: [-20, 4, -20], zoom: 1 },
    { name: 'spacecraft-close', position: [14, 8, 14], target: [0, 5, 0], zoom: 6 },
    { name: 'habitat-close', position: [28, 5, 28], target: [-20, 3, -20], zoom: 6 }
  ];
  await page.setViewportSize({ width: 1920, height: 1080 });
  for (const view of views) {
    await evalWithRetry(page, ({ position, target, zoom }) => {
      const { camera, controls } = window.__threeApp;
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
      camera.position.set(...position);
      controls.target.set(...target);
      controls.update();
    }, view);
    await page.waitForTimeout(1200);
    const buf = await page.screenshot();
    const path = fileURLToPath(new URL(`../../screenshots/space-colony/${view.name}-after.png`, import.meta.url));
    writeFileSync(path, buf);
    check(`${view.name}-after.png written`, buf.length > 10000, `${buf.length} bytes`);
  }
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
  await page.goto(APP_URL, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__threeApp, null, { timeout: 30000 });
  await page.waitForTimeout(1500);

  let failed = 0;
  const check = (name, ok, detail = '') => {
    console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' - ' + detail : ''}`);
    if (!ok) failed++;
  };

  check('page loads without console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await texturesSection(page, check);
  await environmentSection(page, check);
  await viewsSection(page, check);

  await browser.close();
  if (failed) {
    console.error(`${failed} check(s) failed`);
    process.exit(1);
  }
  console.log('all visual checks passed');
}

main().catch((e) => { console.error(e); process.exit(1); });
