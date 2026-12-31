// Perf bisect probe: measure fps with each detail-pass feature toggled off.
// Usage: node test/perf-probe.js
import { chromium } from 'playwright';

const SAMPLE_MS = 6000;

const browser = await chromium.launch({
  headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:5173', { waitUntil: 'networkidle' });
await page.waitForFunction(() => window.__threeApp, null, { timeout: 30000 });
await page.waitForTimeout(2000);

async function measure(label) {
  const fps = await page.evaluate((sampleMs) => new Promise((res) => {
    let frames = 0;
    const t0 = performance.now();
    function tick() {
      frames++;
      if (performance.now() - t0 < sampleMs) requestAnimationFrame(tick);
      else res(Math.round(((frames / (performance.now() - t0)) * 1000) * 10) / 10);
    }
    requestAnimationFrame(tick);
  }), SAMPLE_MS);
  console.log(`${label}: ${fps} fps`);
  return fps;
}

// Helper injected into page: force material recompile after toggling maps/env.
await page.evaluate(() => {
  window.__forceUpdate = () => {
    const { scene } = window.__threeApp;
    scene.traverse((o) => { if (o.isMesh && o.material) o.material.needsUpdate = true; });
  };
});

await measure('full scene            ');

// 1. Drop scene.environment (PMREM bake).
await page.evaluate(() => {
  const { scene } = window.__threeApp;
  window.__savedEnv = scene.environment;
  scene.environment = null;
  window.__forceUpdate();
});
await measure('no scene.environment  ');

// 2. Also drop all texture maps.
await page.evaluate(() => {
  const { scene } = window.__threeApp;
  window.__savedMaps = [];
  scene.traverse((o) => {
    if (o.isMesh && o.material) {
      window.__savedMaps.push([o.material, o.material.map, o.material.roughnessMap]);
      o.material.map = null;
      o.material.roughnessMap = null;
    }
  });
  window.__forceUpdate();
});
await measure('no env + no maps      ');

// 3. Restore maps, keep env off.
await page.evaluate(() => {
  for (const [m, map, rough] of window.__savedMaps) { m.map = map; m.roughnessMap = rough; }
  window.__forceUpdate();
});
await measure('maps back, env off    ');

// 4. Restore everything.
await page.evaluate(() => {
  const { scene } = window.__threeApp;
  scene.environment = window.__savedEnv;
  window.__forceUpdate();
});
await measure('all restored          ');

// 5. Shadows off entirely (shadow map pass cost).
await page.evaluate(() => {
  const { renderer } = window.__threeApp;
  window.__savedShadow = renderer.shadowMap.enabled;
  renderer.shadowMap.enabled = false;
  window.__forceUpdate();
});
await measure('shadows off           ');

await browser.close();
