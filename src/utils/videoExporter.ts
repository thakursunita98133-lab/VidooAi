import type { VideoProject } from '../types/video';
import { scheduleTimelineAudio } from './audioEngine';
import { createMediaCache, getOrLoadImage, getOrLoadVideo, renderTimelineFrame } from './canvasRenderer';
import { getCanvasDimensions, getSceneAtTime, getTotalDuration } from './videoTimeline';

export interface ExportProgress {
  percent: number;
  currentSec: number;
  totalSec: number;
  currentSceneTitle: string;
}

export async function exportProjectToWebm(
  project: VideoProject,
  options: {
    quality: '720p' | '1080p';
    fps: 24 | 30;
    onProgress: (p: ExportProgress) => void;
    signal?: AbortSignal;
  }
): Promise<Blob> {
  const { width, height } = getCanvasDimensions(project.aspectRatio, options.quality);
  const totalSec = getTotalDuration(project.scenes);
  if (totalSec <= 0 || project.scenes.length === 0) {
    throw new Error('Add at least one scene before exporting.');
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable for export.');
  }

  const cache = createMediaCache();
  // Pre-warm image and video assets
  await Promise.all(
    project.scenes.map(
      (scene) =>
        new Promise<void>((resolve) => {
          if (scene.mediaType === 'image' && scene.mediaUrl) {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => {
              cache.images.set(scene.mediaUrl!, img);
              resolve();
            };
            img.onerror = () => resolve();
            img.src = scene.mediaUrl;
          } else if (scene.mediaType === 'video' && scene.mediaUrl) {
            const v = getOrLoadVideo(cache, scene.mediaUrl);
            if (v) {
              v.play().catch(() => {});
            }
            resolve();
          } else {
            resolve();
          }
        })
    )
  );
  // Touch getOrLoadImage for safety
  project.scenes.forEach((s) => {
    if (s.mediaType === 'image' && s.mediaUrl) getOrLoadImage(cache, s.mediaUrl);
  });

  const audioCtx = new AudioContext();
  await audioCtx.resume();
  const audioDest = audioCtx.createMediaStreamDestination();
  const audioController = await scheduleTimelineAudio(
    audioCtx,
    audioDest,
    project.scenes,
    0,
    project.ambientTrack
  );

  const canvasStream = canvas.captureStream(options.fps);
  const combinedStream = new MediaStream([
    ...canvasStream.getVideoTracks(),
    ...audioDest.stream.getAudioTracks(),
  ]);

  const preferredMime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
    ? 'video/webm;codecs=vp9,opus'
    : MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
      ? 'video/webm;codecs=vp8,opus'
      : 'video/webm';

  const recorder = new MediaRecorder(combinedStream, {
    mimeType: preferredMime,
    videoBitsPerSecond: options.quality === '1080p' ? 6_000_000 : 3_500_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) {
      chunks.push(ev.data);
    }
  };

  return await new Promise<Blob>((resolve, reject) => {
    let rafId = 0;
    const startPerf = performance.now();

    const cleanup = () => {
      cancelAnimationFrame(rafId);
      audioController.stop();
      audioCtx.close().catch(() => {});
      combinedStream.getTracks().forEach((t) => t.stop());
    };

    if (options.signal) {
      options.signal.addEventListener('abort', () => {
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
        cleanup();
        reject(new Error('Export cancelled.'));
      });
    }

    recorder.onstop = () => {
      cleanup();
      resolve(new Blob(chunks, { type: preferredMime }));
    };

    recorder.onerror = () => {
      cleanup();
      reject(new Error('MediaRecorder failed during export.'));
    };

    recorder.start(500);

    const stepFrame = () => {
      if (options.signal?.aborted) return;
      const elapsedSec = (performance.now() - startPerf) / 1000;

      if (elapsedSec >= totalSec) {
        const finalLookup = getSceneAtTime(project.scenes, totalSec - 0.01);
        renderTimelineFrame(ctx, finalLookup, width, height, cache, {
          showSubtitles: project.showSubtitles,
        });
        options.onProgress({
          percent: 100,
          currentSec: totalSec,
          totalSec,
          currentSceneTitle: finalLookup?.scene.title ?? 'Complete',
        });
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
        return;
      }

      const lookup = getSceneAtTime(project.scenes, elapsedSec);
      renderTimelineFrame(ctx, lookup, width, height, cache, {
        showSubtitles: project.showSubtitles,
      });

      options.onProgress({
        percent: Math.min(99, Math.round((elapsedSec / totalSec) * 100)),
        currentSec: elapsedSec,
        totalSec,
        currentSceneTitle: lookup?.scene.title ?? '',
      });

      rafId = requestAnimationFrame(stepFrame);
    };

    rafId = requestAnimationFrame(stepFrame);
  });
}
