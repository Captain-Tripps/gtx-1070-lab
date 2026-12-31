// Screenshot capture utility for visual QA
import { chromium } from 'playwright';

const screenshots = [
  { name: 'default-view', position: [80, 60, 80], target: [0, 15, 0] },
  { name: 'furnace-close', position: [15, 25, 15], target: [0, 20, 0], zoom: 4 },
  { name: 'anvil-close', position: [-49, 9, -19], target: [-40, 2.2, -25], zoom: 8 },
  { name: 'overhead', position: [0, 120, 0.1], target: [0, 0, 0] },
  { name: 'worker-level', position: [30, 5, 30], target: [-40, 3, -25] }
];

// Optional --tag SUFFIX argument suffixes output filenames (e.g. -before / -after)
const tagIdx = process.argv.indexOf('--tag');
const tagSuffix = tagIdx !== -1 && process.argv[tagIdx + 1] ? `-${process.argv[tagIdx + 1]}` : '';

async function captureScreenshots() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('http://localhost:5173', { waitUntil: 'networkidle' });
  
  // Wait for scene to initialize
  await page.waitForTimeout(3000);

  // Freeze the simulation so before/after pairs share the same pose.
  await page.evaluate(() => {
    if (window.__threeApp && window.__threeApp.freezeWorld) {
      window.__threeApp.freezeWorld(20);
    }
  });

  for (const shot of screenshots) {
    console.log(`Capturing ${shot.name}...`);
    
    // Set camera position via JavaScript - use the exposed function
    await page.evaluate(({ position, target, zoom }) => {
      // Access the camera and controls from the global scope
      if (window.__threeApp) {
        const { camera, controls } = window.__threeApp;
        
        // Apply per-shot zoom (orthographic cameras support camera.zoom)
        camera.zoom = zoom ?? 1;
        camera.updateProjectionMatrix();
        
        // Animate to new position
        const startPos = camera.position.clone();
        const startTarget = controls.target.clone();
        const endPos = { x: position[0], y: position[1], z: position[2] };
        const endTarget = { x: target[0], y: target[1], z: target[2] };
        
        const duration = 1000;
        const startTime = Date.now();
        
        function updateCamera() {
          const elapsed = Date.now() - startTime;
          const progress = Math.min(elapsed / duration, 1);
          const eased = progress < 0.5 
            ? 4 * progress * progress * progress 
            : 1 - Math.pow(-2 * progress + 2, 3) / 2;
          
          camera.position.x = startPos.x + (endPos.x - startPos.x) * eased;
          camera.position.y = startPos.y + (endPos.y - startPos.y) * eased;
          camera.position.z = startPos.z + (endPos.z - startPos.z) * eased;
          
          controls.target.x = startTarget.x + (endTarget.x - startTarget.x) * eased;
          controls.target.y = startTarget.y + (endTarget.y - startTarget.y) * eased;
          controls.target.z = startTarget.z + (endTarget.z - startTarget.z) * eased;
          
          controls.update();
          
          if (progress < 1) {
            requestAnimationFrame(updateCamera);
          }
        }
        
        updateCamera();
      }
    }, shot);
    
    await page.waitForTimeout(2000);
    
    await page.screenshot({ 
      path: `../screenshots/dwarven-forge/${shot.name}${tagSuffix}.png`,
      fullPage: false 
    });
  }
  
  await browser.close();
  console.log('Screenshots captured successfully');
}

captureScreenshots().catch(console.error);
