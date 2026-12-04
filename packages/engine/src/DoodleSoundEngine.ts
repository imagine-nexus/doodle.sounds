import type { Keyframe, OutputMode } from '../../spec/types';

export interface SpatialObjectNode {
  id: string;
  source: AudioNode;
  panner: PannerNode;
  gain: GainNode;
  keyframes: Keyframe[];
}

export interface EngineOptions {
  crossoverHz?: number;
  dialogueBoostDb?: number;
}

export class DoodleSoundEngine {
  public ctx: AudioContext;
  private objects: Map<string, SpatialObjectNode> = new Map();
  private masterBus: GainNode;
  private lfeFilter: BiquadFilterNode;
  private lfeBoost: BiquadFilterNode;
  private highPassMain: BiquadFilterNode;
  private dialogueEQ: BiquadFilterNode;
  private convolver: ConvolverNode;
  private wetGain: GainNode;
  private limiter: DynamicsCompressorNode;
  public analyser: AnalyserNode;
  private mode: OutputMode = 'binaural-hrtf';

  constructor(options: EngineOptions = {}) {
    const crossoverHz = options.crossoverHz ?? 70;
    this.ctx = new AudioContext({ latencyHint: 'playback' });
    this.masterBus = this.ctx.createGain();

    // 1. IMAX-style Bass Management (Split sub-70Hz to dedicated LFE bus)
    this.lfeFilter = this.ctx.createBiquadFilter();
    this.lfeFilter.type = 'lowpass';
    this.lfeFilter.frequency.value = crossoverHz;

    this.lfeBoost = this.ctx.createBiquadFilter();
    this.lfeBoost.type = 'lowshelf';
    this.lfeBoost.frequency.value = 55;
    this.lfeBoost.gain.value = 3.0;

    this.highPassMain = this.ctx.createBiquadFilter();
    this.highPassMain.type = 'highpass';
    this.highPassMain.frequency.value = crossoverHz;

    // 2. Dialogue Clarity Presence Boost (1kHz - 4kHz)
    this.dialogueEQ = this.ctx.createBiquadFilter();
    this.dialogueEQ.type = 'peaking';
    this.dialogueEQ.frequency.value = 2400;
    this.dialogueEQ.Q.value = 1.1;
    this.dialogueEQ.gain.value = options.dialogueBoostDb ?? 1.5;

    // 3. Cinema Room Acoustics (Impulse Response Convolver)
    this.convolver = this.ctx.createConvolver();
    this.convolver.buffer = this.createProceduralCinemaIR(1.4, 2.8);
    this.wetGain = this.ctx.createGain();
    this.wetGain.gain.value = 0.0;

    // 4. True-Peak Safety Limiter (preserves wide dynamic range)
    this.limiter = this.ctx.createDynamicsCompressor();
    this.limiter.threshold.value = -1.0;
    this.limiter.knee.value = 2.0;
    this.limiter.ratio.value = 20;
    this.limiter.attack.value = 0.002;
    this.limiter.release.value = 0.1;

    // 5. Real-time Analyser for UI Meters
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 256;

    // Routing graph
    this.masterBus.connect(this.lfeFilter);
    this.lfeFilter.connect(this.lfeBoost);
    this.lfeBoost.connect(this.limiter);

    this.masterBus.connect(this.highPassMain);
    this.highPassMain.connect(this.dialogueEQ);
    this.dialogueEQ.connect(this.limiter);

    // Parallel cinema room reverb
    this.dialogueEQ.connect(this.convolver);
    this.convolver.connect(this.wetGain);
    this.wetGain.connect(this.limiter);

    this.limiter.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);
  }

  /** Procedural stereo cinema hall Impulse Response (works offline without WAVs) */
  private createProceduralCinemaIR(durationSec: number, decay: number): AudioBuffer {
    const rate = this.ctx.sampleRate;
    const length = Math.floor(rate * durationSec);
    const impulse = this.ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        data[i] = (Math.random() * 2 - 1) * env * 0.45;
      }
    }
    return impulse;
  }

  /** Load a custom cinema hall Impulse Response (.wav) */
  async loadRoomIR(url: string): Promise<void> {
    const res = await fetch(url);
    const buf = await res.arrayBuffer();
    this.convolver.buffer = await this.ctx.decodeAudioData(buf);
  }

  /** Attach any AudioNode as a 3D spatial object */
  addAudioNodeObject(id: string, source: AudioNode, keyframes: Keyframe[] = []): SpatialObjectNode {
    const panner = this.ctx.createPanner();
    panner.panningModel = this.mode === 'stereo-bypass' ? 'equalpower' : 'HRTF';
    panner.distanceModel = 'inverse';
    panner.refDistance = 1;
    panner.rolloffFactor = 1;

    const gain = this.ctx.createGain();
    source.connect(panner);
    panner.connect(gain);
    gain.connect(this.masterBus);

    const obj: SpatialObjectNode = { id, source, panner, gain, keyframes };
    this.objects.set(id, obj);
    return obj;
  }

  /** Attach an HTML <audio> or <video> element as a 3D object */
  addMediaElementObject(id: string, mediaEl: HTMLMediaElement, keyframes: Keyframe[] = []): SpatialObjectNode {
    const source = this.ctx.createMediaElementSource(mediaEl);
    return this.addAudioNodeObject(id, source, keyframes);
  }

  /** Directly position an object in 3D space */
  setObjectPosition(id: string, x: number, y: number, z: number, gainVal?: number): void {
    const obj = this.objects.get(id);
    if (!obj) return;
    const now = this.ctx.currentTime;
    obj.panner.positionX.setTargetAtTime(x, now, 0.03);
    obj.panner.positionY.setTargetAtTime(y, now, 0.03);
    obj.panner.positionZ.setTargetAtTime(z, now, 0.03);
    if (gainVal !== undefined) {
      obj.gain.gain.setTargetAtTime(gainVal, now, 0.03);
    }
  }

  /** Sync all keyframed objects to playback time */
  update(currentTime: number): void {
    for (const obj of this.objects.values()) {
      const pos = this.interpolate(obj.keyframes, currentTime);
      if (!pos) continue;
      this.setObjectPosition(obj.id, pos.x, pos.y, pos.z, pos.gain);
    }
  }

  setMode(mode: OutputMode): void {
    this.mode = mode;
    const now = this.ctx.currentTime;
    for (const obj of this.objects.values()) {
      obj.panner.panningModel = mode === 'stereo-bypass' ? 'equalpower' : 'HRTF';
    }
    if (mode === 'doodle-cinema') {
      this.wetGain.gain.setTargetAtTime(0.22, now, 0.05);
      this.lfeBoost.gain.setTargetAtTime(4.5, now, 0.05);
      this.dialogueEQ.gain.setTargetAtTime(2.0, now, 0.05);
    } else if (mode === 'binaural-hrtf') {
      this.wetGain.gain.setTargetAtTime(0.0, now, 0.05);
      this.lfeBoost.gain.setTargetAtTime(2.5, now, 0.05);
      this.dialogueEQ.gain.setTargetAtTime(1.5, now, 0.05);
    } else {
      this.wetGain.gain.setTargetAtTime(0.0, now, 0.05);
      this.lfeBoost.gain.setTargetAtTime(0.0, now, 0.05);
      this.dialogueEQ.gain.setTargetAtTime(0.0, now, 0.05);
    }
  }

  private interpolate(kfs: Keyframe[], t: number): Keyframe | null {
    if (!kfs.length) return null;
    if (t <= kfs[0].t) return kfs[0];
    if (t >= kfs[kfs.length - 1].t) return kfs[kfs.length - 1];
    for (let i = 0; i < kfs.length - 1; i++) {
      const a = kfs[i], b = kfs[i + 1];
      if (t >= a.t && t <= b.t) {
        const r = (t - a.t) / (b.t - a.t);
        return {
          t,
          x: a.x + (b.x - a.x) * r,
          y: a.y + (b.y - a.y) * r,
          z: a.z + (b.z - a.z) * r,
          gain: (a.gain ?? 1) + ((b.gain ?? 1) - (a.gain ?? 1)) * r,
        };
      }
    }
    return null;
  }

  async resume(): Promise<void> {
    if (this.ctx.state === 'suspended') await this.ctx.resume();
  }
}
