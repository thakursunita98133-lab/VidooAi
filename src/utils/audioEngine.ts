import type { AmbientTrackStyle, VideoScene } from '../types/video';

export interface ActiveAudioController {
  stop: () => void;
}

export async function decodeAudioDataUrl(
  ctx: AudioContext,
  dataUrl: string
): Promise<AudioBuffer | null> {
  try {
    const res = await fetch(dataUrl);
    const arr = await res.arrayBuffer();
    return await ctx.decodeAudioData(arr);
  } catch {
    return null;
  }
}

export function startAmbientBed(
  ctx: AudioContext,
  destination: AudioNode,
  style: AmbientTrackStyle
): () => void {
  if (style === 'none') {
    return () => {};
  }

  const masterGain = ctx.createGain();
  masterGain.gain.value = style === 'cinematic-pulse' ? 0.085 : 0.065;
  masterGain.connect(destination);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = style === 'warm-pad' ? 680 : style === 'deep-ambient' ? 420 : 920;
  filter.connect(masterGain);

  const freqs =
    style === 'warm-pad'
      ? [110, 164.81, 220, 277.18]
      : style === 'cinematic-pulse'
        ? [98, 146.83, 196, 293.66]
        : [73.42, 110, 146.83];

  const oscillators: OscillatorNode[] = [];
  freqs.forEach((f, idx) => {
    const osc = ctx.createOscillator();
    osc.type = idx === 0 ? 'triangle' : 'sine';
    osc.frequency.value = f;
    osc.detune.value = (idx - 1) * 4;
    const voiceGain = ctx.createGain();
    voiceGain.gain.value = idx === 0 ? 0.45 : 0.25;
    osc.connect(voiceGain);
    voiceGain.connect(filter);
    osc.start();
    oscillators.push(osc);
  });

  // Gentle LFO breathing
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  lfo.frequency.value = style === 'cinematic-pulse' ? 0.35 : 0.14;
  lfoGain.gain.value = style === 'cinematic-pulse' ? 220 : 120;
  lfo.connect(lfoGain);
  lfoGain.connect(filter.frequency);
  lfo.start();

  return () => {
    try {
      oscillators.forEach((o) => {
        o.stop();
        o.disconnect();
      });
      lfo.stop();
      lfo.disconnect();
      filter.disconnect();
      masterGain.disconnect();
    } catch {
      // Ignore already-stopped nodes
    }
  };
}

export async function scheduleTimelineAudio(
  ctx: AudioContext,
  destination: AudioNode,
  scenes: VideoScene[],
  startFromSec: number,
  ambientStyle: AmbientTrackStyle
): Promise<ActiveAudioController> {
  const stopAmbient = startAmbientBed(ctx, destination, ambientStyle);
  const sources: AudioBufferSourceNode[] = [];
  let cancelled = false;

  let cursor = 0;
  for (const scene of scenes) {
    if (cancelled) break;
    const dur = Math.max(1, scene.durationSec);
    const sceneEnd = cursor + dur;

    if (scene.audioDataUrl && sceneEnd > startFromSec) {
      const buffer = await decodeAudioDataUrl(ctx, scene.audioDataUrl);
      if (buffer && !cancelled) {
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        const gain = ctx.createGain();
        gain.gain.value = 1.0;
        src.connect(gain);
        gain.connect(destination);

        const offsetIntoProject = cursor - startFromSec;
        if (offsetIntoProject >= 0) {
          src.start(ctx.currentTime + offsetIntoProject);
        } else {
          const skipSec = Math.abs(offsetIntoProject);
          if (skipSec < buffer.duration) {
            src.start(ctx.currentTime, skipSec);
          }
        }
        sources.push(src);
      }
    }
    cursor = sceneEnd;
  }

  return {
    stop: () => {
      cancelled = true;
      stopAmbient();
      sources.forEach((s) => {
        try {
          s.stop();
          s.disconnect();
        } catch {
          // Ignore
        }
      });
    },
  };
}
