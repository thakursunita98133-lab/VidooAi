import type {
  AspectRatio,
  CameraMotion,
  SceneLookupResult,
  TransitionType,
  VideoScene,
  VisualAtmosphere,
  VoiceName,
} from '../types/video';

const VALID_MOTIONS: CameraMotion[] = [
  'ken-burns-in',
  'ken-burns-out',
  'pan-left',
  'pan-right',
  'float-up',
  'static',
];

const VALID_TRANSITIONS: TransitionType[] = ['crossfade', 'cut', 'wipe-left', 'zoom-dissolve'];

const VALID_ATMOSPHERES: VisualAtmosphere[] = [
  'nebula',
  'mountain-rays',
  'city-horizon',
  'temple-light',
  'aurora-waves',
  'geometric-grid',
  'bokeh-cinema',
  'oceanic-depth',
];

export const STOCK_SCENE_IMAGES: Partial<Record<VisualAtmosphere, string>> = {
  nebula: '/src/assets/images/scene_cosmic_nebula_1796714495761.jpg',
  'mountain-rays': '/src/assets/images/scene_mountain_dawn_1796714495290.jpg',
  'city-horizon': '/src/assets/images/scene_architectural_city_1796714494127.jpg',
  'temple-light': '/src/assets/images/scene_ancient_temple_1796714496587.jpg',
};

export function createSceneId(): string {
  return `sc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function formatTimecode(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const mm = String(minutes).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  if (hours > 0) {
    return `${String(hours).padStart(2, '0')}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

export function getTotalDuration(scenes: VideoScene[]): number {
  return scenes.reduce((acc, sc) => acc + Math.max(1, Number(sc.durationSec) || 1), 0);
}

export function getSceneStartTimes(scenes: VideoScene[]): number[] {
  const starts: number[] = [];
  let cursor = 0;
  for (const sc of scenes) {
    starts.push(cursor);
    cursor += Math.max(1, Number(sc.durationSec) || 1);
  }
  return starts;
}

export function getSceneAtTime(scenes: VideoScene[], timeSec: number): SceneLookupResult | null {
  if (!scenes.length) return null;
  const total = getTotalDuration(scenes);
  const clamped = Math.max(0, Math.min(timeSec, Math.max(0, total - 0.0001)));

  let cursor = 0;
  for (let i = 0; i < scenes.length; i++) {
    const sc = scenes[i];
    const dur = Math.max(1, Number(sc.durationSec) || 1);
    if (clamped < cursor + dur || i === scenes.length - 1) {
      const localTimeSec = Math.max(0, Math.min(dur, clamped - cursor));
      const progress = Math.max(0, Math.min(1, localTimeSec / dur));
      const nextScene = i < scenes.length - 1 ? scenes[i + 1] : null;
      const transitionWindow = Math.min(0.85, dur * 0.25);
      const remaining = dur - localTimeSec;
      const transitionAlpha =
        nextScene && sc.transition !== 'cut' && remaining < transitionWindow
          ? Math.max(0, Math.min(1, 1 - remaining / transitionWindow))
          : 0;

      return {
        sceneIndex: i,
        scene: sc,
        sceneStartSec: cursor,
        localTimeSec,
        progress,
        transitionAlpha,
        nextScene,
      };
    }
    cursor += dur;
  }

  return null;
}

export function getCanvasDimensions(
  aspectRatio: AspectRatio,
  quality: 'preview' | '720p' | '1080p' = '720p'
): { width: number; height: number } {
  const scale = quality === '1080p' ? 1.5 : quality === 'preview' ? 0.6666667 : 1;
  if (aspectRatio === '9:16') {
    return { width: Math.round(720 * scale), height: Math.round(1280 * scale) };
  }
  if (aspectRatio === '1:1') {
    return { width: Math.round(720 * scale), height: Math.round(720 * scale) };
  }
  return { width: Math.round(1280 * scale), height: Math.round(720 * scale) };
}

export function computeCameraTransform(
  motion: CameraMotion,
  progress: number
): { scale: number; offsetXFrac: number; offsetYFrac: number } {
  const t = Math.max(0, Math.min(1, progress));
  // Smooth ease-in-out
  const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

  switch (motion) {
    case 'ken-burns-in':
      return { scale: 1.0 + 0.14 * eased, offsetXFrac: -0.015 * eased, offsetYFrac: -0.01 * eased };
    case 'ken-burns-out':
      return { scale: 1.14 - 0.14 * eased, offsetXFrac: 0.015 * (1 - eased), offsetYFrac: 0 };
    case 'pan-left':
      return { scale: 1.12, offsetXFrac: 0.045 - 0.09 * eased, offsetYFrac: 0 };
    case 'pan-right':
      return { scale: 1.12, offsetXFrac: -0.045 + 0.09 * eased, offsetYFrac: 0 };
    case 'float-up':
      return { scale: 1.1, offsetXFrac: 0, offsetYFrac: 0.04 - 0.08 * eased };
    case 'static':
    default:
      return { scale: 1.02, offsetXFrac: 0, offsetYFrac: 0 };
  }
}

export function wrapSubtitleLines(text: string, maxCharsPerLine = 44): string[] {
  const cleaned = text.trim().replace(/\s+/g, ' ');
  if (!cleaned) return [];
  const words = cleaned.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxCharsPerLine) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 3);
}

export interface RawAiSceneInput {
  title?: string;
  narration?: string;
  subtitle?: string;
  durationSec?: number;
  cameraMotion?: string;
  transition?: string;
  visualAtmosphere?: string;
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
  visualPrompt?: string;
}

function isValidHex(color: unknown): color is string {
  return typeof color === 'string' && /^#[0-9a-fA-F]{6}$/.test(color.trim());
}

export function normalizeAiScenes(
  rawScenes: RawAiSceneInput[],
  defaultVoice: VoiceName = 'Kore',
  useStockBackdrops = true
): VideoScene[] {
  return rawScenes.map((raw, idx) => {
    const atmosphere: VisualAtmosphere = VALID_ATMOSPHERES.includes(
      raw.visualAtmosphere as VisualAtmosphere
    )
      ? (raw.visualAtmosphere as VisualAtmosphere)
      : VALID_ATMOSPHERES[idx % VALID_ATMOSPHERES.length];

    const stockUrl = useStockBackdrops ? STOCK_SCENE_IMAGES[atmosphere] : undefined;

    return {
      id: createSceneId(),
      title: String(raw.title || `Scene ${idx + 1}`).trim(),
      narration: String(raw.narration || '').trim(),
      subtitle: String(raw.subtitle || raw.title || '').trim(),
      durationSec: Math.max(3, Math.min(120, Math.round(Number(raw.durationSec) || 10))),
      cameraMotion: VALID_MOTIONS.includes(raw.cameraMotion as CameraMotion)
        ? (raw.cameraMotion as CameraMotion)
        : VALID_MOTIONS[idx % VALID_MOTIONS.length],
      transition: VALID_TRANSITIONS.includes(raw.transition as TransitionType)
        ? (raw.transition as TransitionType)
        : 'crossfade',
      visualAtmosphere: atmosphere,
      primaryColor: isValidHex(raw.primaryColor) ? raw.primaryColor : '#0f172a',
      secondaryColor: isValidHex(raw.secondaryColor) ? raw.secondaryColor : '#1e293b',
      accentColor: isValidHex(raw.accentColor) ? raw.accentColor : '#3b82f6',
      visualPrompt: String(raw.visualPrompt || '').trim(),
      mediaType: stockUrl ? 'image' : 'generative',
      mediaUrl: stockUrl,
      voiceName: defaultVoice,
    };
  });
}

export function moveScene(scenes: VideoScene[], fromIndex: number, toIndex: number): VideoScene[] {
  if (
    fromIndex < 0 ||
    fromIndex >= scenes.length ||
    toIndex < 0 ||
    toIndex >= scenes.length ||
    fromIndex === toIndex
  ) {
    return scenes;
  }
  const copy = [...scenes];
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return copy;
}

export function duplicateSceneById(scenes: VideoScene[], id: string): VideoScene[] {
  const index = scenes.findIndex((s) => s.id === id);
  if (index === -1) return scenes;
  const source = scenes[index];
  const clone: VideoScene = {
    ...source,
    id: createSceneId(),
    title: `${source.title} (Copy)`,
  };
  const next = [...scenes];
  next.splice(index + 1, 0, clone);
  return next;
}
