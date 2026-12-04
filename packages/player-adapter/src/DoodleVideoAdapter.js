// Syncs DoodleSoundEngine + IMAX-style Aspect Ratio cues with any HTML5 <video>, HLS.js, or Shaka Player
export class DoodleVideoAdapter {
  constructor(engine, videoEl, viewportContainerEl = null) {
    this.engine = engine;
    this.videoEl = videoEl;
    this.viewportContainerEl = viewportContainerEl;
    this.manifest = null;
    this.rafId = null;
  }

  async loadManifest(url) {
    const res = await fetch(url);
    this.manifest = await res.json();
    this.startSyncLoop();
    return this.manifest;
  }

  startSyncLoop() {
    const tick = () => {
      if (this.videoEl && !this.videoEl.paused) {
        const t = this.videoEl.currentTime;
        this.engine.update(t);
        this.applyAspectCue(t);
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  applyAspectCue(t) {
    if (!this.viewportContainerEl || !this.manifest?.aspectCues?.length) return;
    let activeRatio = '2.39:1';
    for (const cue of this.manifest.aspectCues) {
      if (t >= cue.t) activeRatio = cue.ratio;
    }
    this.viewportContainerEl.dataset.doodleAspect = activeRatio;
  }

  destroy() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
  }
}
