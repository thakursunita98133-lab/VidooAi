export type AspectRatio = '16:9' | '9:16' | '1:1';

export type CameraMotion =
  | 'ken-burns-in'
  | 'ken-burns-out'
  | 'pan-left'
  | 'pan-right'
  | 'float-up'
  | 'static';

export type TransitionType = 'crossfade' | 'cut' | 'wipe-left' | 'zoom-dissolve';

export type VisualAtmosphere =
  | 'nebula'
  | 'mountain-rays'
  | 'city-horizon'
  | 'temple-light'
  | 'aurora-waves'
  | 'geometric-grid'
  | 'bokeh-cinema'
  | 'oceanic-depth';

export type VoiceName = 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';

export type SceneMediaType = 'generative' | 'image' | 'video';

export type AmbientTrackStyle = 'none' | 'warm-pad' | 'cinematic-pulse' | 'deep-ambient';

export interface VideoScene {
  id: string;
  title: string;
  narration: string;
  subtitle: string;
  durationSec: number;
  cameraMotion: CameraMotion;
  transition: TransitionType;
  visualAtmosphere: VisualAtmosphere;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  visualPrompt: string;
  mediaType: SceneMediaType;
  mediaUrl?: string;
  audioDataUrl?: string;
  audioDurationSec?: number;
  voiceName: VoiceName;
}

export interface VideoProject {
  id: string;
  title: string;
  aspectRatio: AspectRatio;
  language: string;
  style: string;
  ambientTrack: AmbientTrackStyle;
  showSubtitles: boolean;
  scenes: VideoScene[];
  updatedAt: number;
}

export interface SceneLookupResult {
  sceneIndex: number;
  scene: VideoScene;
  sceneStartSec: number;
  localTimeSec: number;
  progress: number;
  transitionAlpha: number;
  nextScene: VideoScene | null;
}
