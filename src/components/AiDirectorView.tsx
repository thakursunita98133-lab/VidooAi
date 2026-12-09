import React, { useState } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import type { AspectRatio, VoiceName } from '../types/video';
import type { BillingSummary } from '../types/billing';
import { canCreateVideo, getRemainingFreeVideos } from '../utils/billingRules';

export interface DirectorFormPayload {
  topic: string;
  language: string;
  style: string;
  sceneCount: number;
  targetSecondsPerScene: number;
  aspectRatio: AspectRatio;
  defaultVoice: VoiceName;
  autoGenerateVoice: boolean;
}

interface AiDirectorViewProps {
  initialTopic?: string;
  initialLanguage?: string;
  initialStyle?: string;
  initialSceneCount?: number;
  billingSummary: BillingSummary;
  isOwnerUnlocked?: boolean;
  isGenerating: boolean;
  error: string | null;
  onGenerate: (payload: DirectorFormPayload) => void;
  onOpenUpgrade: () => void;
}

const LENGTH_PRESETS = [
  { label: 'Quick Intro · ~45s', scenes: 4, secPerScene: 11 },
  { label: 'Explainer · ~2 min', scenes: 10, secPerScene: 12 },
  { label: 'Deep Dive · ~5 min', scenes: 20, secPerScene: 15 },
  { label: 'Extended Doc · ~10 min', scenes: 30, secPerScene: 20 },
];

export const AiDirectorView: React.FC<AiDirectorViewProps> = ({
  initialTopic = '',
  initialLanguage = 'English',
  initialStyle = 'Documentary Cinema',
  initialSceneCount = 8,
  billingSummary,
  isOwnerUnlocked = false,
  isGenerating,
  error,
  onGenerate,
  onOpenUpgrade,
}) => {
  const maxBatch = Math.max(1, Math.min(30, billingSummary.publicLimits.maxScenesPerBatch || 30));
  const [topic, setTopic] = useState(initialTopic);
  const [language, setLanguage] = useState(initialLanguage);
  const [style, setStyle] = useState(initialStyle);
  const [sceneCount, setSceneCount] = useState(Math.min(initialSceneCount, maxBatch));
  const [targetSecondsPerScene, setTargetSecondsPerScene] = useState(12);
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');
  const [defaultVoice, setDefaultVoice] = useState<VoiceName>(
    billingSummary.publicLimits.defaultVoice || 'Kore'
  );
  const [autoGenerateVoice, setAutoGenerateVoice] = useState(false);

  const estimatedTotalMin = ((sceneCount * targetSecondsPerScene) / 60).toFixed(1);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) return;
    onGenerate({
      topic: topic.trim(),
      language,
      style,
      sceneCount: Math.min(sceneCount, maxBatch),
      targetSecondsPerScene,
      aspectRatio,
      defaultVoice,
      autoGenerateVoice,
    });
  };

  const remaining = getRemainingFreeVideos(billingSummary);
  const quotaAllowed = canCreateVideo(billingSummary);
  const publicDirectorLocked = !billingSummary.publicLimits.allowPublicDirector && !isOwnerUnlocked;

  return (
    <div className="max-w-3xl mx-auto w-full py-8 px-4">
      <div className="mb-6 flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-50 tracking-tight">
            AI Video Director
          </h1>
          <p className="mt-1.5 text-sm text-slate-400">
            Generate a complete multi-scene storyboard of any length, then extend it endlessly on the timeline.
          </p>
        </div>

        <div className="text-xs font-mono-tabular text-slate-400">
          {billingSummary.planId === 'free' ? (
            <span>
              Free Starter · {remaining} / {billingSummary.pricing.freeVideoLimit} left
            </span>
          ) : (
            <span className="text-blue-400">
              {billingSummary.planId === 'studio' ? 'Studio Unlimited' : 'Pro Creator'} · Unlimited
            </span>
          )}
        </div>
      </div>

      {publicDirectorLocked && (
        <div
          role="alert"
          className="mb-4 p-3.5 rounded-lg bg-[#11151e] border border-slate-800 text-xs text-slate-300"
        >
          Public AI Director generation is currently paused by the backend developer. Unlock Owner Console in Billing to resume public access or run generations as owner.
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-[#11151e] border border-slate-800/80 rounded-xl p-6 space-y-5"
      >
        <div>
          <label htmlFor="director-topic" className="block text-sm font-medium text-slate-200 mb-1.5">
            Video Topic or Script Idea
          </label>
          <textarea
            id="director-topic"
            rows={4}
            required
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g., How ancient civilizations built astronomical observatories, OR Bharat ke space missions ki puri kahani..."
            className="w-full bg-[#0b0d12] border border-slate-800 rounded-lg px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* Duration Presets (No Upper Limit) */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-slate-200">Initial Length Preset</span>
            <span className="text-xs font-mono-tabular text-slate-400">
              Est. {estimatedTotalMin} min ({sceneCount} scenes) · Extendable infinitely
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {LENGTH_PRESETS.map((preset) => {
              const clampedPresetScenes = Math.min(preset.scenes, maxBatch);
              const active =
                sceneCount === clampedPresetScenes && targetSecondsPerScene === preset.secPerScene;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setSceneCount(clampedPresetScenes);
                    setTargetSecondsPerScene(preset.secPerScene);
                  }}
                  className={`px-3 py-2 text-xs font-medium rounded-lg border text-left transition-colors ${
                    active
                      ? 'bg-blue-600/20 border-blue-500 text-blue-200'
                      : 'bg-[#0b0d12] border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom Scene Count & Pacing */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="director-scene-count" className="block text-xs font-medium text-slate-400 mb-1">
              Scenes in First Batch (1–{maxBatch})
            </label>
            <input
              id="director-scene-count"
              type="number"
              min={1}
              max={maxBatch}
              value={sceneCount}
              onChange={(e) =>
                setSceneCount(Math.max(1, Math.min(maxBatch, Number(e.target.value) || 6)))
              }
              className="w-full bg-[#0b0d12] border border-slate-800 rounded-lg px-3 py-2 text-sm font-mono-tabular text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <div>
            <label htmlFor="director-sec-per-scene" className="block text-xs font-medium text-slate-400 mb-1">
              Seconds Per Scene
            </label>
            <input
              id="director-sec-per-scene"
              type="number"
              min={4}
              max={60}
              value={targetSecondsPerScene}
              onChange={(e) =>
                setTargetSecondsPerScene(Math.max(4, Math.min(60, Number(e.target.value) || 10)))
              }
              className="w-full bg-[#0b0d12] border border-slate-800 rounded-lg px-3 py-2 text-sm font-mono-tabular text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <div>
            <label htmlFor="director-aspect" className="block text-xs font-medium text-slate-400 mb-1">
              Aspect Ratio
            </label>
            <select
              id="director-aspect"
              value={aspectRatio}
              onChange={(e) => setAspectRatio(e.target.value as AspectRatio)}
              className="w-full bg-[#0b0d12] border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value="16:9">16:9 Landscape</option>
              <option value="9:16">9:16 Vertical</option>
              <option value="1:1">1:1 Square</option>
            </select>
          </div>
        </div>

        {/* Language, Style & Voice */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="director-language" className="block text-xs font-medium text-slate-400 mb-1">
              Narration Language
            </label>
            <select
              id="director-language"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full bg-[#0b0d12] border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value="English">English</option>
              <option value="Hindi">Hindi</option>
              <option value="Hinglish">Hinglish</option>
              <option value="Spanish">Spanish</option>
              <option value="French">French</option>
            </select>
          </div>

          <div>
            <label htmlFor="director-style" className="block text-xs font-medium text-slate-400 mb-1">
              Visual Direction
            </label>
            <select
              id="director-style"
              value={style}
              onChange={(e) => setStyle(e.target.value)}
              className="w-full bg-[#0b0d12] border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value="Documentary Cinema">Documentary Cinema</option>
              <option value="Modern Tech & Science">Modern Tech & Science</option>
              <option value="Warm Editorial Story">Warm Editorial Story</option>
              <option value="Bold Cinematic">Bold Cinematic</option>
            </select>
          </div>

          <div>
            <label htmlFor="director-voice" className="block text-xs font-medium text-slate-400 mb-1">
              AI Narrator Voice
            </label>
            <select
              id="director-voice"
              value={defaultVoice}
              onChange={(e) => setDefaultVoice(e.target.value as VoiceName)}
              className="w-full bg-[#0b0d12] border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value="Kore">Kore (Balanced Narrator)</option>
              <option value="Puck">Puck (Bright & Expressive)</option>
              <option value="Charon">Charon (Deep Documentary)</option>
              <option value="Fenrir">Fenrir (Strong & Crisp)</option>
              <option value="Zephyr">Zephyr (Calm Storyteller)</option>
            </select>
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-sm text-slate-300 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={autoGenerateVoice}
            onChange={(e) => setAutoGenerateVoice(e.target.checked)}
            className="w-4 h-4 accent-blue-600 rounded"
          />
          <span>Automatically synthesize AI voiceovers for generated scenes</span>
        </label>

        {error && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-red-950/50 border border-red-800/70 text-sm text-red-200"
          >
            {error}
          </div>
        )}

        <div className="pt-2 flex items-center justify-end gap-3">
          {!quotaAllowed ? (
            <button
              type="button"
              onClick={onOpenUpgrade}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>Upgrade to Generate More Videos</span>
            </button>
          ) : (
            <button
              type="submit"
              disabled={isGenerating || !topic.trim()}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Directing Storyboard...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  <span>Generate Video Storyboard</span>
                </>
              )}
            </button>
          )}
        </div>
      </form>
    </div>
  );
};
