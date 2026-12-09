import React, { useEffect, useRef, useState } from 'react';
import {
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Subtitles,
  Volume2,
} from 'lucide-react';
import type { AmbientTrackStyle, AspectRatio, VideoProject } from '../types/video';
import { scheduleTimelineAudio, type ActiveAudioController } from '../utils/audioEngine';
import { createMediaCache, renderTimelineFrame } from '../utils/canvasRenderer';
import {
  formatTimecode,
  getCanvasDimensions,
  getSceneAtTime,
  getTotalDuration,
} from '../utils/videoTimeline';

interface MasterPreviewPlayerProps {
  project: VideoProject;
  currentTime: number;
  isPlaying: boolean;
  onTimeChange: (timeSec: number) => void;
  onTogglePlay: () => void;
  onChangeAspectRatio: (ratio: AspectRatio) => void;
  onToggleSubtitles: () => void;
  onChangeAmbient: (track: AmbientTrackStyle) => void;
  onUpdateProjectTitle: (title: string) => void;
}

export const MasterPreviewPlayer: React.FC<MasterPreviewPlayerProps> = ({
  project,
  currentTime,
  isPlaying,
  onTimeChange,
  onTogglePlay,
  onChangeAspectRatio,
  onToggleSubtitles,
  onChangeAmbient,
  onUpdateProjectTitle,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cacheRef = useRef(createMediaCache());
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioCtrlRef = useRef<ActiveAudioController | null>(null);
  const [assetTick, setAssetTick] = useState(0);

  // Store mutable props for animation loop
  const stateRef = useRef({ project, currentTime, isPlaying, onTimeChange, onTogglePlay });
  stateRef.current = { project, currentTime, isPlaying, onTimeChange, onTogglePlay };

  const totalDuration = getTotalDuration(project.scenes);
  const dims = getCanvasDimensions(project.aspectRatio, 'preview');

  // Render single frame whenever paused, assets load, or dependencies change
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const lookup = getSceneAtTime(project.scenes, currentTime);
    renderTimelineFrame(ctx, lookup, dims.width, dims.height, cacheRef.current, {
      showSubtitles: project.showSubtitles,
      onAssetReady: () => setAssetTick((t) => t + 1),
    });
  }, [project, currentTime, dims.width, dims.height, assetTick]);

  // Real-time continuous playback loop across unlimited scenes
  useEffect(() => {
    if (!isPlaying) {
      if (audioCtrlRef.current) {
        audioCtrlRef.current.stop();
        audioCtrlRef.current = null;
      }
      return;
    }

    let rafId = 0;
    let cancelled = false;
    const startWall = performance.now();
    const startMediaTime = stateRef.current.currentTime >= totalDuration - 0.1
      ? 0
      : stateRef.current.currentTime;

    const startAudio = async () => {
      try {
        if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
          audioCtxRef.current = new AudioContext();
        }
        const ctx = audioCtxRef.current;
        await ctx.resume();
        const ctrl = await scheduleTimelineAudio(
          ctx,
          ctx.destination,
          stateRef.current.project.scenes,
          startMediaTime,
          stateRef.current.project.ambientTrack
        );
        if (cancelled) {
          ctrl.stop();
        } else {
          audioCtrlRef.current = ctrl;
        }
      } catch {
        // Browser autoplay policies may defer audio if triggered programmatically
      }
    };

    startAudio();

    const tick = () => {
      if (cancelled) return;
      const elapsed = (performance.now() - startWall) / 1000;
      const nextTime = startMediaTime + elapsed;
      const total = getTotalDuration(stateRef.current.project.scenes);

      if (nextTime >= total) {
        stateRef.current.onTimeChange(total);
        stateRef.current.onTogglePlay();
        return;
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const { width, height } = getCanvasDimensions(
            stateRef.current.project.aspectRatio,
            'preview'
          );
          const lookup = getSceneAtTime(stateRef.current.project.scenes, nextTime);
          renderTimelineFrame(ctx, lookup, width, height, cacheRef.current, {
            showSubtitles: stateRef.current.project.showSubtitles,
          });
        }
      }

      stateRef.current.onTimeChange(nextTime);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      if (audioCtrlRef.current) {
        audioCtrlRef.current.stop();
        audioCtrlRef.current = null;
      }
    };
  }, [isPlaying, totalDuration]);

  const currentLookup = getSceneAtTime(project.scenes, currentTime);

  return (
    <section
      aria-label="Video preview stage"
      className="flex flex-col flex-1 min-w-0 bg-[#11151e] border border-slate-800/80 rounded-xl overflow-hidden"
    >
      {/* Stage Top Strip */}
      <div className="px-4 py-2.5 border-b border-slate-800/80 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 sm:gap-4 bg-[#141924]">
        <div className="flex items-center gap-3 min-w-0 flex-1 basis-full sm:basis-auto">
          <label htmlFor="project-title-input" className="sr-only">
            Project title
          </label>
          <input
            id="project-title-input"
            type="text"
            value={project.title}
            onChange={(e) => onUpdateProjectTitle(e.target.value)}
            className="bg-transparent text-sm font-display font-semibold text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500 rounded px-1.5 py-0.5 truncate w-full max-w-md"
          />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Aspect Ratio Segmented Control */}
          <div
            role="group"
            aria-label="Video aspect ratio"
            className="flex items-center bg-[#0b0d12] p-0.5 rounded-lg border border-slate-800"
          >
            {(['16:9', '9:16', '1:1'] as AspectRatio[]).map((ratio) => (
              <button
                key={ratio}
                type="button"
                onClick={() => onChangeAspectRatio(ratio)}
                className={`px-2.5 py-1 text-xs font-mono-tabular rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  project.aspectRatio === ratio
                    ? 'bg-slate-800 text-white font-medium'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {ratio}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onToggleSubtitles}
            aria-pressed={project.showSubtitles}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              project.showSubtitles
                ? 'bg-blue-600/15 border-blue-500/40 text-blue-300'
                : 'bg-[#0b0d12] border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Subtitles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Captions</span>
          </button>
        </div>
      </div>

      {/* Canvas Viewport */}
      <div className="flex-1 min-h-[280px] flex items-center justify-center p-4 bg-[#07090e]">
        <div
          className="relative flex items-center justify-center max-h-[400px] w-full h-full"
        >
          <canvas
            ref={canvasRef}
            data-testid="video-preview-canvas"
            width={dims.width}
            height={dims.height}
            className="max-h-[380px] max-w-full rounded-lg border border-slate-800/90 shadow-lg bg-black object-contain"
            style={{
              aspectRatio:
                project.aspectRatio === '9:16'
                  ? '9 / 16'
                  : project.aspectRatio === '1:1'
                    ? '1 / 1'
                    : '16 / 9',
            }}
          />
        </div>
      </div>

      {/* Transport & Scrubber Bar */}
      <div className="px-4 py-3 border-t border-slate-800/80 bg-[#141924] flex flex-col gap-2.5">
        <div className="flex items-center gap-3">
          <span className="font-mono-tabular text-xs text-slate-300 w-12 shrink-0">
            {formatTimecode(currentTime)}
          </span>
          <input
            type="range"
            aria-label="Timeline playhead"
            min={0}
            max={Math.max(1, totalDuration)}
            step={0.1}
            value={Math.min(currentTime, totalDuration)}
            onChange={(e) => {
              if (isPlaying) onTogglePlay();
              onTimeChange(Number(e.target.value));
            }}
            className="flex-1 accent-blue-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
          />
          <span className="font-mono-tabular text-xs text-slate-400 w-14 text-right shrink-0">
            {formatTimecode(totalDuration)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (isPlaying) onTogglePlay();
                onTimeChange(0);
              }}
              aria-label="Jump to start"
              className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <SkipBack className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause video preview' : 'Play video preview'}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
            >
              {isPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Play Preview</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                if (isPlaying) onTogglePlay();
                onTimeChange(totalDuration);
              }}
              aria-label="Jump to end"
              className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <SkipForward className="w-4 h-4" aria-hidden="true" />
            </button>

            {currentLookup && (
              <span className="ml-2 text-xs text-slate-400 truncate max-w-[220px]">
                Scene {currentLookup.sceneIndex + 1} · {currentLookup.scene.title}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Volume2 className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            <label htmlFor="ambient-track-select" className="text-xs text-slate-400 whitespace-nowrap">
              Score
            </label>
            <select
              id="ambient-track-select"
              value={project.ambientTrack}
              onChange={(e) => onChangeAmbient(e.target.value as AmbientTrackStyle)}
              className="bg-[#0b0d12] border border-slate-800 rounded-md px-2.5 py-1 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value="warm-pad">Warm Cinema Pad</option>
              <option value="cinematic-pulse">Documentary Pulse</option>
              <option value="deep-ambient">Deep Space Drone</option>
              <option value="none">No Background Score</option>
            </select>
          </div>
        </div>
      </div>
    </section>
  );
};
