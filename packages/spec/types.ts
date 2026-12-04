export type OutputMode = 'binaural-hrtf' | 'doodle-cinema' | 'stereo-bypass';

export interface Keyframe {
  t: number;
  x: number; // Left (-) to Right (+)
  y: number; // Below (-) to Above (+)
  z: number; // Front (-) to Behind (+)
  gain?: number;
}

export interface AspectRatioCue {
  t: number;
  ratio: '1.90:1' | '2.39:1' | '16:9';
}

export interface SpatialObjectConfig {
  id: string;
  label?: string;
  trackIndex?: number;
  keyframes: Keyframe[];
}

export interface DoodleSoundManifest {
  version: string;
  profile: 'doodle-imax' | 'doodle-atmos' | 'doodle-standard';
  loudnessTargetLKFS?: number;
  bassCrossoverHz?: number;
  aspectCues?: AspectRatioCue[];
  objects: SpatialObjectConfig[];
}
