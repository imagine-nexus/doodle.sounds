# Doodle Sound (`doodle.sounds`)

**Doodle Sound** is an open, royalty-free, object-based 3D spatial audio and theatrical bass-management system for web streaming platforms—inspired by Dolby Atmos and IMAX Enhanced.

## Features
- **Object-Based 3D Audio (HRTF):** Real-time 3D positioning (`x, y, z`) using Web Audio API `PannerNode` with HRTF binaural rendering for headphones.
- **IMAX-Style Bass Management:** Dedicated 70 Hz Linkwitz-style crossover splitting sub-bass to a controlled theatrical LFE bus.
- **Doodle Cinema Mode:** Built-in room acoustics engine via convolution reverb (with procedural cinema-hall Impulse Response fallback).
- **Dynamic Aspect Ratio Cues:** Syncs `1.90:1` (Expanded) and `2.39:1` (Scope) viewport transitions with audio metadata.
- **Pre-Built & Zero-Dependency:** Ready-to-use ES modules in `packages/engine/dist/` and an interactive browser demo in `demo/index.html`.

## Quick Start

### 1. Run the Interactive Demo
Serve the folder with any local static server (required for ES modules & AudioWorklet):
```bash
npx serve .
# or
python3 -m http.server 8080
```
Then open `http://localhost:8080/demo/` in your browser (wear headphones for the best 3D HRTF effect!).

### 2. Push to Your GitHub Repo
```bash
git init
git add .
git commit -m "Initial Doodle Sound pre-built engine & demo"
git branch -M main
git remote add origin https://github.com/imagine-nexus/doodle.sounds.git
git push -u origin main
```

### 3. Use in Your Streaming Platform
```js
import { DoodleSoundEngine } from './packages/engine/dist/DoodleSoundEngine.js';
import { DoodleVideoAdapter } from './packages/player-adapter/src/DoodleVideoAdapter.js';

const engine = new DoodleSoundEngine({ crossoverHz: 70 });
const adapter = new DoodleVideoAdapter(engine, document.querySelector('video'));
await adapter.loadManifest('./assets/samples/demo-scene.dsm.json');
engine.setMode('doodle-cinema');
```

## Project Structure
```text
doodle-sounds/
├── packages/
│   ├── spec/               # JSON Schema & TypeScript types for .dsm.json
│   ├── engine/             # Web Audio spatial engine (src + pre-built dist)
│   ├── player-adapter/     # HTML5 <video> / HLS.js / Shaka Player adapter
│   └── encoder-cli/        # Node + FFmpeg stem packager
├── assets/
│   └── samples/            # Sample .dsm.json spatial metadata
└── demo/                   # Interactive 3D Spatial Audio Studio & Visualizer
```
