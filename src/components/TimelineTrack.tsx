import React from 'react';
import { Loader2, Mic, Plus, Wand2 } from 'lucide-react';
import type { VideoScene } from '../types/video';
import {
  formatTimecode,
  getSceneStartTimes,
  getTotalDuration,
} from '../utils/videoTimeline';

interface TimelineTrackProps {
  scenes: VideoScene[];
  selectedSceneId: string;
  currentTime: number;
  isExtending: boolean;
  isBatchVoicing: boolean;
  onSelectScene: (sceneId: string, startTimeSec: number) => void;
  onAddBlankScene: () => void;
  onExtendWithAi: () => void;
  onGenerateAllVoices: () => void;
}

export const TimelineTrack: React.FC<TimelineTrackProps> = ({
  scenes,
  selectedSceneId,
  currentTime,
  isExtending,
  isBatchVoicing,
  onSelectScene,
  onAddBlankScene,
  onExtendWithAi,
  onGenerateAllVoices,
}) => {
  const totalSec = getTotalDuration(scenes);
  const startTimes = getSceneStartTimes(scenes);

  return (
    <section
      aria-label="Unlimited multi-scene timeline"
      className="bg-[#11151e] border border-slate-800/80 rounded-xl overflow-hidden flex flex-col shrink-0"
    >
      {/* Timeline Toolbar */}
      <div className="px-4 py-2.5 border-b border-slate-800/80 bg-[#141924] flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span className="font-display font-semibold text-slate-200">Timeline</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular text-slate-200">{scenes.length} Scenes</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular text-slate-200">
            Total {formatTimecode(totalSec)}
          </span>
          <span aria-hidden="true">·</span>
          <span>No Duration Limit</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onGenerateAllVoices}
            disabled={isBatchVoicing || scenes.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {isBatchVoicing ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                <span>Voicing All...</span>
              </>
            ) : (
              <>
                <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Generate All Voices</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onExtendWithAi}
            disabled={isExtending}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-200 bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/30 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {isExtending ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                <span>Extending Story...</span>
              </>
            ) : (
              <>
                <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Extend (+4 AI Scenes)</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onAddBlankScene}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add Scene</span>
          </button>
        </div>
      </div>

      {/* Horizontal Scrollable Scene Track */}
      <div className="p-3 overflow-x-auto">
        <div className="flex items-stretch gap-2.5 min-w-max">
          {scenes.map((scene, idx) => {
            const startSec = startTimes[idx] ?? 0;
            const endSec = startSec + scene.durationSec;
            const isSelected = scene.id === selectedSceneId;
            const isPlayingHere = currentTime >= startSec && currentTime < endSec;

            // Width scales cleanly with scene duration (min 168px, max 290px)
            const cardWidth = Math.max(168, Math.min(280, scene.durationSec * 14));

            return (
              <button
                key={scene.id}
                type="button"
                onClick={() => onSelectScene(scene.id, startSec)}
                style={{ width: `${cardWidth}px` }}
                className={`group text-left rounded-lg border transition-all overflow-hidden flex flex-col shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                  isSelected
                    ? 'border-blue-500 bg-[#171e2e]'
                    : isPlayingHere
                      ? 'border-slate-500 bg-[#151b28]'
                      : 'border-slate-800 bg-[#0d1119] hover:border-slate-700'
                }`}
              >
                {/* Visual Strip Preview */}
                <div
                  className="h-16 w-full relative overflow-hidden bg-slate-900"
                  style={{
                    background: `linear-gradient(135deg, ${scene.primaryColor}, ${scene.secondaryColor})`,
                  }}
                >
                  {scene.mediaType === 'image' && scene.mediaUrl && (
                    <img
                      src={scene.mediaUrl}
                      alt={scene.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover opacity-85 group-hover:opacity-100 transition-opacity"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                  <div className="absolute bottom-1.5 left-2 right-2 flex items-center justify-between text-[11px] font-mono-tabular text-slate-200">
                    <span>{String(idx + 1).padStart(2, '0')}</span>
                    <span>{scene.durationSec}s</span>
                  </div>
                </div>

                {/* Scene Metadata (Zero-Pill clean text) */}
                <div className="p-2.5 flex flex-col gap-1">
                  <span className="text-xs font-medium text-slate-100 truncate">
                    {scene.title}
                  </span>
                  <span className="text-[11px] text-slate-400 truncate">
                    {formatTimecode(startSec)} · {scene.audioDataUrl ? 'Voice ready' : 'Silent'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
