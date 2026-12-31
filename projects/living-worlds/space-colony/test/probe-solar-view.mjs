// Scratch probe: close-up of the solar farm under the frozen pose, for eyeballing #3.
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';

const APP_URL = 'http://localhost:5174/';
const out = fileURLToPath(new URL('../../screenshots/space-colony/probe-solar-farm.png', import.meta.url));

const browser = await chromium.launch({
  headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(APP_URL, { waitUntil: 'networkidle' });
await page.waitForFunction(() => window.__threeApp, null, { timeout: 30000 });
await page.waitForTimeout(1200);
await page.evaluate(() => {
  const { camera, controls } = window.__threeApp;
  if (window.__threeApp.freezeWorld) window.__threeApp.freezeWorld(20);
  camera.position.set(0, 14, -32);
  controls.target.set(0, 4, -54);
  controls.update();
});
await page.waitForTimeout(800);
await page.screenshot({ path: out });
console.log('written', out);
await browser.close();