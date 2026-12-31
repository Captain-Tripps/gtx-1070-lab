# Living Worlds - Interactive 3D Dioramas

Two premium miniature dioramas built with Three.js, showcasing procedural geometry, living animation cycles, and cinematic composition.

## Projects

### 1. The Emberdeep Forge
**Status:** ✅ Complete (3 refinement passes)  
**Location:** `dwarven-forge/`

An industrial dwarven settlement carved within a mountain cavern. Features a colossal furnace with molten metal channels, interconnected machinery, and animated dwarven workers.

**Run locally:**
```bash
cd dwarven-forge
npm install
npm run dev
# Open http://localhost:5173
```

### 2. Ares Station
**Status:** ✅ Complete (2 refinement passes)  
**Location:** `space-colony/`

A frontier human settlement on a distant alien world with spacecraft operations, pressurized habitats, biodomes, and resource extraction facilities.

**Run locally:**
```bash
cd space-colony
npm install
npm run dev
# Open http://localhost:5174
```

## Features

Both dioramas include:
- **Orthographic projection** for isometric miniature aesthetic
- **Procedural geometry** - all assets created in code, no downloads
- **Living animations** - multiple independent layers with varied timing
- **Interactive controls** - orbit/zoom/pan, camera positions, pause/speed
- **Atmospheric effects** - fog, particles, dynamic lighting
- **PBR materials** with careful roughness/metalness values
- **Soft shadows** (4096x4096 PCF shadow mapping)
- **Production builds** ready for offline deployment

## Controls

- **Mouse drag:** Orbit camera
- **Scroll wheel:** Zoom in/out
- **Right-click drag:** Pan view
- **UI buttons:** Pause, speed control, camera reset, hide UI

## Project Structure

```
living-worlds/
├── dwarven-forge/
│   ├── src/
│   │   ├── main.js          # App entry point
│   │   ├── terrain.js       # Cavern geometry
│   │   ├── structures.js    # Furnace, workstations
│   │   ├── machinery.js     # Gears, hammers, minecart
│   │   ├── characters.js    # Dwarven workers
│   │   └── effects.js       # Particles, molten metal
│   ├── dist/                # Production build
│   └── package.json
├── space-colony/
│   ├── src/
│   │   ├── main.js          # App entry point
│   │   ├── terrain.js       # Alien landscape
│   │   ├── structures.js    # Habitats, biodomes, solar farm
│   │   ├── spacecraft.js    # Cargo vessel with animation
│   │   ├── characters.js    # Astronauts and robots
│   │   └── effects.js       # Dust, atmospheric glow
│   ├── dist/                # Production build
│   └── package.json
├── screenshots/             # Visual QA captures
├── PROGRESS.md              # Development log
├── FINAL-SUMMARY.md         # Technical documentation
└── README.md                # This file
```

## Technical Details

- **Three.js** for 3D rendering
- **Vite** for development and building
- **Playwright** for headless screenshot capture
- **Orthographic camera** for miniature aesthetic
- **ACES Filmic tone mapping** for cinematic look
- **Exponential fog** for atmospheric depth

## Development Process

1. **Concept phase:** Establish artistic vision, color palette, spatial layout
2. **Core construction:** Build world modules (terrain, structures, characters, effects)
3. **Refinement passes:** Visual QA through screenshots, identify weaknesses, implement improvements
4. **Final polish:** Lighting balance, environmental detail, animation refinement

## Screenshots

Screenshots captured from 4 viewpoints per world:
- Default view (isometric overview)
- Close-up view (focal point detail)
- Overhead view (layout assessment)
- Ground-level view (scale and immersion)

See `screenshots/` directory for captures.

## Performance

- **Forge:** ~517 KB bundle (133 KB gzipped)
- **Colony:** ~501 KB bundle (128 KB gzipped)
- Target 60 FPS on mid-range hardware
- Moderate geometry complexity suitable for real-time rendering

## License

Created as portfolio pieces demonstrating Three.js development, artistic composition, and systematic refinement through visual feedback loops.
