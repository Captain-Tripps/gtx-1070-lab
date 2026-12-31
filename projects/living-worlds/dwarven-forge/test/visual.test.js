// Visual + structural checks against the running app (dev server on 5173).
// Each section is added by the plan task that owns it; all run in one browser.
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { diffFraction } from './visual-diff.js';

const APP_URL = 'http://localhost:5173';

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

async function anvilSection(page, check) {
  // Scene structure: one compound anvil per smithing station (4 stations).
  const structure = await evalWithRetry(page, () => {
    const { scene } = window.__threeApp;
    const anvils = [];
    scene.traverse((obj) => {
      if (obj.isGroup && obj.name === 'anvil') {
        anvils.push({
          children: obj.children.length,
          names: obj.children.map((c) => c.name),
          castShadow: obj.children.every((c) => c.castShadow === true)
        });
      }
    });
    return { count: anvils.length, anvils };
  });

  check('four anvil groups in the scene (one per station)', structure.count === 4,
    `found ${structure.count}`);
  const REQUIRED = ['anvil-stand-base', 'anvil-stand-step', 'anvil-waist',
    'anvil-head', 'anvil-hardy-hole', 'anvil-heel-step'];
  structure.anvils.forEach((a, i) => {
    check(`anvil ${i} has >= 6 named children`, a.children >= 6, `${a.children}`);
    const missing = REQUIRED.filter((n) => !a.names.includes(n));
    check(`anvil ${i} has all required parts`, missing.length === 0, missing.join(','));
    check(`anvil ${i} meshes cast shadow`, a.castShadow);
  });

  // Before/after diff at the anvil-close view. Viewport matches the
  // capture script (1920x1080) so the crops align pixel-for-pixel.
  await page.setViewportSize({ width: 1920, height: 1080 });
  await evalWithRetry(page, () => {
    const { camera, controls } = window.__threeApp;
    camera.zoom = 8;
    camera.updateProjectionMatrix();
    camera.position.set(-49, 9, -19);
    controls.target.set(-40, 2.2, -25);
    controls.update();
  });
  await page.waitForTimeout(1200); // let shadows/textures settle

  const afterBuf = await page.screenshot();
  const afterPath = fileURLToPath(new URL('../../screenshots/dwarven-forge/anvil-close-after.png', import.meta.url));
  writeFileSync(afterPath, afterBuf);
  check('anvil-close-after.png written', afterBuf.length > 0, `${afterBuf.length} bytes`);

  const beforePath = fileURLToPath(new URL('../../screenshots/dwarven-forge/anvil-close-before.png', import.meta.url));
  const beforeBuf = readFileSync(beforePath);
  const frac = await diffFraction(page, beforeBuf, afterBuf, 0.4);
  check('anvil region visibly changed (diff >= 0.05)', frac >= 0.05,
    `diff ${frac.toFixed(3)}`);
}

async function furnaceSection(page, check) {
  const report = await evalWithRetry(page, () => {
    const { scene } = window.__threeApp;
    let furnace = null;
    scene.traverse((obj) => {
      if (obj.isGroup && obj.name === 'great-furnace') furnace = obj;
    });
    if (!furnace) return { found: false };
    let buttresses = 0;
    let cowls = 0;
    let bodyMap = null;
    furnace.traverse((obj) => {
      if (obj.name === 'buttress') buttresses++;
      if (obj.name === 'flue-cowl') cowls++;
      // Body = the octagonal main shell (radiusTop 14 / radiusBottom 18).
      if (obj.isMesh && obj.geometry.type === 'CylinderGeometry' &&
          obj.geometry.parameters.radiusTop === 14) {
        bodyMap = obj.material.map ? 'yes' : 'null';
      }
    });
    return { found: true, buttresses, cowls, bodyMap };
  });

  check('great-furnace group found', report.found);
  check('furnace has >= 4 buttresses', report.buttresses >= 4, `${report.buttresses}`);
  check('furnace has exactly one flue-cowl', report.cowls === 1, `${report.cowls}`);
  check('furnace body material has a map', report.bodyMap === 'yes', `${report.bodyMap}`);

  // Before/after diff at the furnace-close view (zoom 4, capture-script camera).
  await page.setViewportSize({ width: 1920, height: 1080 });
  await evalWithRetry(page, () => {
    const { camera, controls } = window.__threeApp;
    camera.zoom = 4;
    camera.updateProjectionMatrix();
    camera.position.set(15, 25, 15);
    controls.target.set(0, 20, 0);
    controls.update();
  });
  await page.waitForTimeout(1200);

  const afterBuf = await page.screenshot();
  const afterPath = fileURLToPath(new URL('../../screenshots/dwarven-forge/furnace-close-after.png', import.meta.url));
  writeFileSync(afterPath, afterBuf);
  check('furnace-close-after.png written', afterBuf.length > 0, `${afterBuf.length} bytes`);

  const beforePath = fileURLToPath(new URL('../../screenshots/dwarven-forge/furnace-close-before.png', import.meta.url));
  const beforeBuf = readFileSync(beforePath);
  const frac = await diffFraction(page, beforeBuf, afterBuf, 0.4);
  check('furnace region visibly changed (diff >= 0.05)', frac >= 0.05,
    `diff ${frac.toFixed(3)}`);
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

  // Freeze the simulation so before/after captures share one deterministic pose.
  await evalWithRetry(page, () => {
    if (window.__threeApp.freezeWorld) window.__threeApp.freezeWorld(20);
  });

  let failed = 0;
  const check = (name, ok, detail = '') => {
    console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' - ' + detail : ''}`);
    if (!ok) failed++;
  };

  check('page loads without console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await texturesSection(page, check);
  await anvilSection(page, check);
  await furnaceSection(page, check);

  await browser.close();
  if (failed) {
    console.error(`${failed} check(s) failed`);
    process.exit(1);
  }
  console.log('all visual checks passed');
}

main().catch((e) => { console.error(e); process.exit(1); });