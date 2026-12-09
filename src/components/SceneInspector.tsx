import React, { useRef } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Copy,
  Loader2,
  Mic,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import type {
  CameraMotion,
  TransitionType,
  VideoScene,
  VisualAtmosphere,
  VoiceName,
} from '../types/video';
import { STOCK_SCENE_IMAGES } from '../utils/videoTimeline';

interface SceneInspectorProps {
  scene: VideoScene | null;
  sceneIndex: number;
  totalScenes: number;
  isGeneratingVoice: boolean;
  voiceError: string | null;
  onUpdateScene: (patch: Partial<VideoScene>) => void;
  onGenerateVoice: () => void;
  onDuplicateScene: () => void;
  onDeleteScene: () => void;
  onMoveScene: (direction: -1 | 1) => void;
}

const VOICES: VoiceName[] = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'];

const MOTIONS: { id: CameraMotion; label: string }[] = [
  { id: 'ken-burns-in', label: 'Slow Zoom In' },
  { id: 'ken-burns-out', label: 'Slow Zoom Out' },
  { id: 'pan-left', label: 'Pan Left' },
  { id: 'pan-right', label: 'Pan Right' },
  { id: 'float-up', label: 'Tilt Up' },
  { id: 'static', label: 'Static Frame' },
];

const TRANSITIONS: { id: TransitionType; label: string }[] = [
  { id: 'crossfade', label: 'Crossfade' },
  { id: 'wipe-left', label: 'Wipe Left' },
  { id: 'zoom-dissolve', label: 'Zoom Dissolve' },
  { id: 'cut', label: 'Hard Cut' },
];

const ATMOSPHERES: { id: VisualAtmosphere; label: string }[] = [
  { id: 'nebula', label: 'Deep Nebula' },
  { id: 'mountain-rays', label: 'Mountain Dawn' },
  { id: 'temple-light', label: 'Sunlit Stone' },
  { id: 'city-horizon', label: 'Twilight Skyline' },
  { id: 'aurora-waves', label: 'Aurora Waves' },
  { id: 'geometric-grid', label: 'Horizon Grid' },
  { id: 'bokeh-cinema', label: 'Cinema Bokeh' },
  { id: 'oceanic-depth', label: 'Oceanic Depth' },
];

export const SceneInspector: React.FC<SceneInspectorProps> = ({
  scene,
  sceneIndex,
  totalScenes,
  isGeneratingVoice,
  voiceError,
  onUpdateScene,
  onGenerateVoice,
  onDuplicateScene,
  onDeleteScene,
  onMoveScene,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!scene) {
    return (
      <aside className="w-full lg:w-[370px] shrink-0 bg-[#11151e] border border-slate-800/80 rounded-xl p-6 flex items-center justify-center text-sm text-slate-400">
        Select or add a scene to customize visuals, narration, and timing.
      </aside>
    );
  }

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isVideo = file.type.startsWith('video/');
    const url = URL.createObjectURL(file);
    onUpdateScene({
      mediaType: isVideo ? 'video' : 'image',
      mediaUrl: url,
    });
    e.target.value = '';
  };

  return (
    <aside
      aria-label="Scene editor"
      className="w-full lg:w-[370px] shrink-0 bg-[#11151e] border border-slate-800/80 rounded-xl flex flex-col overflow-hidden"
    >
      {/* Inspector Header */}
      <div className="px-4 py-3 border-b border-slate-800/80 bg-[#141924] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm font-display font-semibold text-slate-100 truncate">
            Scene {String(sceneIndex + 1).padStart(2, '0')} · Inspector
          </h2>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onMoveScene(-1)}
            disabled={sceneIndex === 0}
            aria-label="Move scene earlier"
            className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-30 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onMoveScene(1)}
            disabled={sceneIndex >= totalScenes - 1}
            aria-label="Move scene later"
            className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-30 transition-colors"
          >
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onDuplicateScene}
            aria-label="Duplicate scene"
            className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onDeleteScene}
            disabled={totalScenes <= 1}
            aria-label="Delete scene"
            className="p-1.5 rounded text-slate-400 hover:text-red-400 hover:bg-slate-800 disabled:opacity-30 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Inspector Scroll Body */}
      <div className="p-4 space-y-3.5 overflow-y-auto lg:max-h-none">
        {/* Title & Duration */}
        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-2">
            <label htmlFor="scene-title-input" className="block text-xs font-medium text-slate-400 mb-1">
              Scene Title
            </label>
            <input
              id="scene-title-input"
              type="text"
              value={scene.title}
              onChange={(e) => onUpdateScene({ title: e.target.value })}
              className="w-full bg-[#0b0d12] border border-slate-800 rounded-lg px-3 py-1.5 text-sm text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <div>
            <label htmlFor="scene-duration-input" className="block text-xs font-medium text-slate-400 mb-1">
              Duration (s)
            </label>
            <input
              id="scene-duration-input"
              type="number"
              min={2}
              max={300}
              value={scene.durationSec}
              onChange={(e) =>
                onUpdateScene({
                  durationSec: Math.max(2, Math.min(300, Number(e.target.value) || 5)),
                })
              }
              className="w-full bg-[#0b0d12] border border-slate-800 rounded-lg px-3 py-1.5 text-sm font-mono-tabular text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Narration & AI Voiceover */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label htmlFor="scene-narration-input" className="text-xs font-medium text-slate-400">
              Voiceover Narration
            </label>
            <span className="text-xs text-slate-500 font-mono-tabular">
              {scene.audioDurationSec ? `Audio ${scene.audioDurationSec}s` : 'No audio yet'}
            </span>
          </div>
          <textarea
            id="scene-narration-input"
            rows={3}
            value={scene.narration}
            onChange={(e) => onUpdateScene({ narration: e.target.value })}
            placeholder="Write what the AI narrator speaks in this scene..."
            className="w-full bg-[#0b0d12] border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none"
          />

          <div className="mt-2 flex items-center gap-2">
            <label htmlFor="scene-voice-select" className="sr-only">
              Voice
            </label>
            <select
              id="scene-voice-select"
              value={scene.voiceName}
              onChange={(e) => onUpdateScene({ voiceName: e.target.value as VoiceName })}
              className="bg-[#0b0d12] border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              {VOICES.map((v) => (
                <option key={v} value={v}>
                  Voice: {v}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={onGenerateVoice}
              disabled={isGeneratingVoice || !scene.narration.trim()}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-lg transition-colors whitespace-nowrap"
            >
              {isGeneratingVoice ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  <span>Generating Voice...</span>
                </>
              ) : (
                <>
                  <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Generate AI Voice</span>
                </>
              )}
            </button>
          </div>

          {voiceError && (
            <p role="alert" className="mt-1.5 text-xs text-red-400">
              {voiceError}
            </p>
          )}

          {scene.audioDataUrl && (
            <div className="mt-2 flex items-center gap-2 pt-2 border-t border-slate-800/70">
              <Volume2 className="w-3.5 h-3.5 text-blue-400 shrink-0" aria-hidden="true" />
              <audio controls src={scene.audioDataUrl} className="h-7 w-full" />
            </div>
          )}
        </div>

        {/* Subtitle Overlay */}
        <div>
          <label htmlFor="scene-subtitle-input" className="block text-xs font-medium text-slate-400 mb-1">
            On-Screen Caption
          </label>
          <input
            id="scene-subtitle-input"
            type="text"
            value={scene.subtitle}
            onChange={(e) => onUpdateScene({ subtitle: e.target.value })}
            placeholder="Subtitle shown at bottom of frame..."
            className="w-full bg-[#0b0d12] border border-slate-800 rounded-lg px-3 py-1.5 text-sm text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>

        {/* Visual Media & Atmosphere */}
        <div className="pt-2 border-t border-slate-800/70 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Scene Visual Source</span>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/*"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap"
            >
              <Upload className="w-3 h-3" aria-hidden="true" />
              <span>Upload Image / Video</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="scene-media-mode" className="block text-xs text-slate-400 mb-1">
                Visual Mode
              </label>
              <select
                id="scene-media-mode"
                value={scene.mediaType}
                onChange={(e) => {
                  const nextType = e.target.value as 'generative' | 'image' | 'video';
                  const fallbackBackdrop =
                    STOCK_SCENE_IMAGES[scene.visualAtmosphere] ||
                    '/src/assets/images/scene_cosmic_nebula_1796714495761.jpg';
                  onUpdateScene({
                    mediaType: nextType,
                    mediaUrl: nextType === 'image' ? scene.mediaUrl || fallbackBackdrop : scene.mediaUrl,
                  });
                }}
                className="w-full bg-[#0b0d12] border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value="image">Image Backdrop</option>
                <option value="generative">AI Motion Art</option>
                {scene.mediaType === 'video' && <option value="video">Video Clip</option>}
              </select>
            </div>

            <div>
              <label htmlFor="scene-atmosphere" className="block text-xs text-slate-400 mb-1">
                Atmosphere
              </label>
              <select
                id="scene-atmosphere"
                value={scene.visualAtmosphere}
                onChange={(e) => {
                  const atm = e.target.value as VisualAtmosphere;
                  const stock = STOCK_SCENE_IMAGES[atm];
                  onUpdateScene({
                    visualAtmosphere: atm,
                    mediaUrl: stock || (scene.mediaType === 'image' ? undefined : scene.mediaUrl),
                    mediaType: stock ? 'image' : 'generative',
                  });
                }}
                className="w-full bg-[#0b0d12] border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                {ATMOSPHERES.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="scene-motion" className="block text-xs text-slate-400 mb-1">
                Camera Motion
              </label>
              <select
                id="scene-motion"
                value={scene.cameraMotion}
                onChange={(e) => onUpdateScene({ cameraMotion: e.target.value as CameraMotion })}
                className="w-full bg-[#0b0d12] border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                {MOTIONS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="scene-transition" className="block text-xs text-slate-400 mb-1">
                Exit Transition
              </label>
              <select
                id="scene-transition"
                value={scene.transition}
                onChange={(e) => onUpdateScene({ transition: e.target.value as TransitionType })}
                className="w-full bg-[#0b0d12] border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                {TRANSITIONS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
};
