# The Emberdeep Forge - Technical Summary

## Overview
An industrial dwarven settlement carved deep within a mountain cavern, rendered as an interactive 3D miniature diorama using Three.js and WebGL.

## Visual Design

### Color Palette
- **Primary warmth:** Deep orange (#FF6B35), molten gold (#FFA500), ember red (#DC143C)
- **Cool contrast:** Crystal blue (#4A9EFF), shadow purple (#2E1A47)
- **Stone and metal:** Warm gray (#8B7D6B), dark iron (#36454F), brass accents (#B5A642)

### Composition
- Central colossal furnace as focal point (40 units tall)
- Three molten metal channels radiating outward
- Eight carved stone pillars with varied heights and decorative styles
- Workstations clustered around perimeter
- Elevated minecart track system
- Glowing crystals embedded in cavern walls

## Technical Implementation

### Rendering
- **Camera:** Orthographic projection for isometric miniature aesthetic
- **Lighting:** Multi-source setup with dramatic contrast
  - Ambient + hemisphere light for base visibility
  - Point lights for furnace glow, molten metal, and crystal accents
  - Directional lights for shadows and rim lighting
  - Fill light from below to reduce harsh shadows
- **Shadows:** PCF soft shadow mapping (4096x4096)
- **Tone mapping:** ACES Filmic with 1.2 exposure
- **Fog:** Exponential fog for atmospheric depth

### Geometry & Materials
- **Procedural generation:** All geometry created in code using BufferGeometry
- **PBR materials:** MeshStandardMaterial with careful roughness/metalness values
- **Custom shaders:** Molten metal flow animation with multi-layer effects
- **Instancing:** Repeated elements (rivets, studs) for performance

### Animation Systems
1. **Machinery:** Rotating gears, forging hammers, minecart on track, water wheel
2. **Characters:** Dwarven workers with smithing and hauling animations
3. **Effects:** Sparks, embers, steam particle systems
4. **Environmental:** Crystal pulsing, molten metal flow, furnace core pulsing

### Interactive Controls
- Orbit controls (mouse drag)
- Zoom (scroll wheel)
- Pan (right-click drag)
- Pause/resume simulation
- Speed control (0.25x to 3x)
- Camera reset button
- Hide UI toggle

## Refinement Process

### Pass 1: Initial Construction
- Built core world modules: terrain, structures, machinery, characters, effects
- Established baseline composition and lighting

### Pass 2: Visual Enhancement
- Increased crystal size and prominence
- Added pillar variation (heights, decorative styles)
- Enhanced furnace detail and proportions
- Improved molten metal shader with flow animation

### Pass 3: Atmospheric Depth
- Added exponential fog
- Enhanced environmental storytelling (tools, weapons, ore veins)
- Improved lighting balance with hemisphere and fill lights
- Better shadow definition

### Pass 4: Camera Perspective Improvement
- Updated screenshot viewpoints for better differentiation
- Exposed camera controls for programmatic positioning
- Smooth camera animation between viewpoints

## Performance Characteristics
- **Bundle size:** ~517 KB (gzipped: ~133 KB)
- **Geometry complexity:** Moderate - suitable for real-time rendering
- **Particle count:** ~450 particles across all systems
- **Light count:** 12 dynamic lights
- **Target frame rate:** 60 FPS on mid-range hardware

## Artistic Decisions
1. **Scale reference:** Dwarven workers at 2 units height establish human scale against monumental architecture
2. **Visual hierarchy:** Furnace as clear focal point through size, lighting, and central positioning
3. **Color contrast:** Warm orange/gold vs cool blue creates visual interest and depth
4. **Atmospheric storytelling:** Tools, weapons, ore piles suggest daily life and industry
5. **Miniature aesthetic:** Orthographic projection and careful composition evoke physical scale model

## Remaining Opportunities for Enhancement
- More detailed character models with clothing and equipment variation
- Advanced particle effects (volumetric smoke, heat distortion)
- Sound design integration
- More complex machinery interconnections
- Weather effects (dripping water, condensation)
- Post-processing bloom for emissive elements
