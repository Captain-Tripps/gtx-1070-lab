// Visual + structural checks against the running app (dev server on 5174).
// Skeleton from Task B1: page health + texture-set checks + a capture of
// each of the six QA views. Per-item sections (spacecraft, habitats,
// biodomes, containers) are added by the B2-B4 tasks that own them.
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { diffFraction } from './visual-diff.js';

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

// B2 gate: hull metal must not render black - effective albedo (material
// color x map mean luminance) stays above a floor.
async function hullLuminanceSection(page, check) {
  const report = await evalWithRetry(page, () => {
    const { scene } = window.__threeApp;
    let hull = null;
    scene.traverse((o) => { if (o.name === 'ship-hull') hull = o; });
    if (!hull) return { found: false };
    const lum = (c) => (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b);
    const mapMean = () => {
      const img = hull.material.map.image;
      const d = img.getContext('2d').getImageData(0, 0, img.width, img.height).data;
      let sum = 0, n = 0;
      for (let i = 0; i < d.length; i += 16) {
        sum += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
        n++;
      }
      return sum / n;
    };
    const col = hull.material.color;
    return { found: true, albedo: lum(col) * mapMean(), mapMean: mapMean(), colLum: lum(col) };
  });
  check('ship-hull exists', report.found);
  check('hull effective albedo >= 0.45', report.found && report.albedo >= 0.45,
    `albedo ${(report.albedo ?? 0).toFixed(2)} (col ${(report.colLum ?? 0).toFixed(2)} x map ${(report.mapMean ?? 0).toFixed(2)})`);
}

// Review #3 gate: solar panels must stay readable after texturing -
// effective albedo (color x map mean) above a navy-appropriate floor,
// plus an emissive tint so they never sink below the flat 0x1a1a3a look.
async function solarSection(page, check) {
  const report = await evalWithRetry(page, () => {
    const { scene } = window.__threeApp;
    const panels = [];
    scene.traverse((o) => {
      if (o.isMesh && o.geometry && o.geometry.type === 'BoxGeometry' &&
          o.material && o.material.color.getHex() === 0x1a1a3a) panels.push(o);
    });
    if (!panels.length) return { found: false };
    // sRGB-space luminance from the hex (Color.r/g/b are linear, which would
    // collapse the dark navy tint to ~0.013 and misjudge readability).
    const lumHex = (hex) => {
      const r = (hex >> 16) & 255, g = (hex >> 8) & 255, b = hex & 255;
      return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    };
    const mapMean = (mat) => {
      const img = mat.map.image;
      const d = img.getContext('2d').getImageData(0, 0, img.width, img.height).data;
      let sum = 0, n = 0;
      for (let i = 0; i < d.length; i += 16) {
        sum += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
        n++;
      }
      return sum / n;
    };
    let minAlbedo = Infinity, minEmissiveHex = Infinity;
    for (const p of panels) {
      minAlbedo = Math.min(minAlbedo, lumHex(p.material.color.getHex()) * mapMean(p.material));
      minEmissiveHex = Math.min(minEmissiveHex, p.material.emissive.getHex());
    }
    return { found: true, count: panels.length, minAlbedo, minEmissiveHex };
  });
  check('solar panels found', report.found, `${report.count ?? 0} panels`);
  check('solar effective albedo >= 0.055 (navy floor)',
    report.found && report.minAlbedo >= 0.055,
    `min albedo ${(report.minAlbedo ?? 0).toFixed(3)} over ${report.count ?? 0} panels`);
  check('solar panels carry an emissive tint',
    report.found && report.minEmissiveHex > 0,
    `min emissive 0x${(report.minEmissiveHex ?? 0).toString(16)}`);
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

// B2 gate: the compound rebuild must visibly change the hero shot.
// Compares the committed before baseline against the after capture written
// by viewsSection (both frozen at the stationary landing pose).
async function spacecraftDiffSection(page, check) {
  const before = readFileSync(fileURLToPath(new URL('../../screenshots/space-colony/spacecraft-close-before.png', import.meta.url)));
  const after = readFileSync(fileURLToPath(new URL('../../screenshots/space-colony/spacecraft-close-after.png', import.meta.url)));
  const frac = await diffFraction(page, before, after, 0.4);
  check('spacecraft-close diff > 0.05 vs baseline', frac > 0.05, `diff ${(frac * 100).toFixed(1)}%`);
}

// B3 gate: habitat rebuild must visibly change the habitat view.
async function habitatDiffSection(page, check) {
  const before = readFileSync(fileURLToPath(new URL('../../screenshots/space-colony/habitat-close-before.png', import.meta.url)));
  const after = readFileSync(fileURLToPath(new URL('../../screenshots/space-colony/habitat-close-after.png', import.meta.url)));
  const frac = await diffFraction(page, before, after, 0.4);
  check('habitat-close diff > 0.05 vs baseline', frac > 0.05, `diff ${(frac * 100).toFixed(1)}%`);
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

  // Freeze the landing cycle so captures share one deterministic pose.
  await evalWithRetry(page, () => {
    const s = window.__threeApp.spacecraft;
    s.cycleTime = 20; // stationary phase
    s.update(0, 0);   // apply the pose before pausing
    document.getElementById('btn-pause').click();
  });

  let failed = 0;
  const check = (name, ok, detail = '') => {
    console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' - ' + detail : ''}`);
    if (!ok) failed++;
  };

  check('page loads without console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await texturesSection(page, check);
  await environmentSection(page, check);
  await hullLuminanceSection(page, check);
  await solarSection(page, check);
  await viewsSection(page, check);
  await spacecraftDiffSection(page, check);
  await habitatDiffSection(page, check);

  await browser.close();
  if (failed) {
    console.error(`${failed} check(s) failed`);
    process.exit(1);
  }
  console.log('all visual checks passed');
}

main().catch((e) => { console.error(e); process.exit(1); });
