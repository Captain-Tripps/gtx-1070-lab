// Screenshot capture utility for visual QA
import { chromium } from 'playwright';

const screenshots = [
  { name: 'default-view', position: [70, 50, 70], target: [0, 10, 0] },
  { name: 'landing-close', position: [20, 15, 20], target: [0, 8, 0] },
  { name: 'overhead', position: [0, 90, 0.1], target: [0, 0, 0] },
  { name: 'habitat-level', position: [35, 6, 35], target: [-20, 4, -20] },
  { name: 'spacecraft-close', position: [14, 8, 14], target: [0, 5, 0], zoom: 6 },
  { name: 'habitat-close', position: [28, 5, 28], target: [-20, 3, -20], zoom: 6 }
];

// Optional --tag SUFFIX argument suffixes output filenames (e.g. -before / -after)
const tagIdx = process.argv.indexOf('--tag');
const tagSuffix = tagIdx !== -1 && process.argv[tagIdx + 1] ? `-${process.argv[tagIdx + 1]}` : '';

async function captureScreenshots() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('http://localhost:5174', { waitUntil: 'networkidle' });
  
  // Wait for scene to initialize
  await page.waitForTimeout(3000);

  // Freeze the landing cycle so before/after pairs share the same pose.
  await page.evaluate(() => {
    const s = window.__threeApp && window.__threeApp.spacecraft;
    if (s) {
      s.cycleTime = 20; // stationary phase
      s.update(0, 0);   // apply the pose before pausing
      document.getElementById('btn-pause').click();
    }
  });
  
  for (const shot of screenshots) {
    console.log(`Capturing ${shot.name}...`);
    
    // Set camera position via JavaScript
    await page.evaluate(({ position, target, zoom }) => {
      if (window.__threeApp) {
        const { camera, controls } = window.__threeApp;
        
        // Apply per-shot zoom (orthographic cameras support camera.zoom)
        camera.zoom = zoom ?? 1;
        camera.updateProjectionMatrix();
        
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
      path: `../screenshots/space-colony/${shot.name}${tagSuffix}.png`,
      fullPage: false 
    });
  }
  
  await browser.close();
  console.log('Screenshots captured successfully');
}

captureScreenshots().catch(console.error);
