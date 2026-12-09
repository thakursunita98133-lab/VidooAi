import type { SceneLookupResult, VideoScene } from '../types/video';
import { computeCameraTransform, wrapSubtitleLines } from './videoTimeline';

export interface MediaCache {
  images: Map<string, HTMLImageElement>;
  videos: Map<string, HTMLVideoElement>;
}

export function createMediaCache(): MediaCache {
  return {
    images: new Map(),
    videos: new Map(),
  };
}

export function getOrLoadImage(
  cache: MediaCache,
  url: string,
  onAssetReady?: () => void
): HTMLImageElement | null {
  if (!url) return null;
  const existing = cache.images.get(url);
  if (existing) {
    return existing.complete && existing.naturalWidth > 0 ? existing : null;
  }
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    onAssetReady?.();
  };
  img.src = url;
  cache.images.set(url, img);
  return null;
}

export function getOrLoadVideo(
  cache: MediaCache,
  url: string,
  onAssetReady?: () => void
): HTMLVideoElement | null {
  if (!url) return null;
  const existing = cache.videos.get(url);
  if (existing) {
    return existing.readyState >= 2 ? existing : null;
  }
  const vid = document.createElement('video');
  vid.crossOrigin = 'anonymous';
  vid.onloadeddata = () => {
    onAssetReady?.();
  };
  vid.src = url;
  vid.muted = true;
  vid.playsInline = true;
  vid.loop = true;
  vid.preload = 'auto';
  cache.videos.set(url, vid);
  return null;
}

function drawCoverElement(
  ctx: CanvasRenderingContext2D,
  el: HTMLImageElement | HTMLVideoElement,
  naturalWidth: number,
  naturalHeight: number,
  width: number,
  height: number,
  scale: number,
  offsetXFrac: number,
  offsetYFrac: number
) {
  const targetRatio = width / height;
  const sourceRatio = naturalWidth / naturalHeight;

  let drawW = width;
  let drawH = height;
  if (sourceRatio > targetRatio) {
    drawH = height;
    drawW = height * sourceRatio;
  } else {
    drawW = width;
    drawH = width / sourceRatio;
  }

  drawW *= scale;
  drawH *= scale;

  const dx = (width - drawW) / 2 + offsetXFrac * width;
  const dy = (height - drawH) / 2 + offsetYFrac * height;
  ctx.drawImage(el, dx, dy, drawW, drawH);
}

function drawGenerativeBackdrop(
  ctx: CanvasRenderingContext2D,
  scene: VideoScene,
  width: number,
  height: number,
  localTimeSec: number,
  progress: number
) {
  const grad = ctx.createLinearGradient(0, 0, width * 0.4, height);
  grad.addColorStop(0, scene.primaryColor || '#0f172a');
  grad.addColorStop(1, scene.secondaryColor || '#1e293b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  const accent = scene.accentColor || '#3b82f6';
  const t = localTimeSec;

  ctx.save();
  // Atmospheric glow orb
  const orbX = width * (0.3 + 0.4 * Math.sin(t * 0.22 + 0.5));
  const orbY = height * (0.35 + 0.15 * Math.cos(t * 0.18));
  const radial = ctx.createRadialGradient(orbX, orbY, 10, orbX, orbY, Math.max(width, height) * 0.65);
  radial.addColorStop(0, `${accent}44`);
  radial.addColorStop(0.5, `${accent}14`);
  radial.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, width, height);

  // Atmosphere-specific layered vector art
  switch (scene.visualAtmosphere) {
    case 'aurora-waves':
    case 'oceanic-depth': {
      for (let layer = 0; layer < 4; layer++) {
        ctx.beginPath();
        const baseY = height * (0.48 + layer * 0.11);
        ctx.moveTo(0, height);
        for (let x = 0; x <= width; x += 24) {
          const wave =
            Math.sin(x * 0.005 + t * (0.7 + layer * 0.15) + layer * 1.4) * (height * 0.045) +
            Math.cos(x * 0.011 - t * 0.4) * (height * 0.02);
          ctx.lineTo(x, baseY + wave);
        }
        ctx.lineTo(width, height);
        ctx.closePath();
        ctx.fillStyle = `${accent}${layer === 0 ? '26' : layer === 1 ? '1c' : '12'}`;
        ctx.fill();
      }
      break;
    }

    case 'geometric-grid': {
      ctx.strokeStyle = `${accent}24`;
      ctx.lineWidth = 1;
      const horizonY = height * 0.52;
      const centerX = width * 0.5;
      for (let i = -8; i <= 8; i++) {
        ctx.beginPath();
        ctx.moveTo(centerX + i * 22, horizonY);
        ctx.lineTo(centerX + i * (width * 0.14), height);
        ctx.stroke();
      }
      const speedOffset = (t * 0.45) % 1;
      for (let row = 0; row < 10; row++) {
        const frac = Math.pow((row + speedOffset) / 10, 2);
        const y = horizonY + frac * (height - horizonY);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
      break;
    }

    case 'mountain-rays':
    case 'temple-light': {
      // Sunbeams
      ctx.globalCompositeOperation = 'screen';
      for (let b = 0; b < 5; b++) {
        const angle = 0.25 + b * 0.12 + Math.sin(t * 0.2 + b) * 0.03;
        ctx.beginPath();
        ctx.moveTo(width * 0.15, -20);
        ctx.lineTo(width * (0.15 + angle), height);
        ctx.lineTo(width * (0.24 + angle), height);
        ctx.closePath();
        ctx.fillStyle = `${accent}16`;
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
      // Layered horizon ridges
      for (let r = 0; r < 3; r++) {
        ctx.beginPath();
        ctx.moveTo(0, height);
        const ridgeBase = height * (0.64 + r * 0.08);
        for (let x = 0; x <= width; x += 36) {
          const drift = progress * (18 + r * 12);
          const y =
            ridgeBase -
            Math.abs(Math.sin((x + drift) * 0.004 + r * 2.1)) * (height * (0.14 - r * 0.03));
          ctx.lineTo(x, y);
        }
        ctx.lineTo(width, height);
        ctx.closePath();
        ctx.fillStyle = r === 2 ? 'rgba(6,8,14,0.85)' : `rgba(10,14,24,${0.4 + r * 0.2})`;
        ctx.fill();
      }
      break;
    }

    case 'city-horizon': {
      // Architectural skyline silhouette + window glints
      const buildings = 18;
      const bw = width / buildings;
      const panShift = -progress * 40;
      for (let i = -1; i <= buildings + 1; i++) {
        const seed = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
        const bh = height * (0.22 + seed * 0.34);
        const bx = i * bw + panShift;
        const by = height * 0.78 - bh;
        ctx.fillStyle = 'rgba(8, 12, 22, 0.72)';
        ctx.fillRect(bx + 2, by, bw - 4, bh + height * 0.22);
        if (seed > 0.35) {
          ctx.fillStyle = `${accent}66`;
          ctx.fillRect(bx + 8, by + 12, Math.max(4, bw * 0.22), 3);
          ctx.fillRect(bx + 8, by + 24, Math.max(4, bw * 0.35), 3);
        }
      }
      break;
    }

    case 'nebula':
    case 'bokeh-cinema':
    default: {
      // Drifting stars / soft cinema bokeh circles
      const count = 36;
      for (let i = 0; i < count; i++) {
        const rx = Math.abs(Math.sin(i * 78.233)) % 1;
        const ry = Math.abs(Math.cos(i * 45.164)) % 1;
        const x = ((rx + progress * (0.04 + (i % 4) * 0.015)) % 1) * width;
        const y = ((ry - t * 0.008 * ((i % 3) + 1) + 10) % 1) * height;
        const radius = scene.visualAtmosphere === 'bokeh-cinema' ? 6 + (i % 5) * 6 : 1 + (i % 3) * 1.1;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fillStyle =
          scene.visualAtmosphere === 'bokeh-cinema'
            ? `${accent}${i % 2 === 0 ? '1f' : '12'}`
            : `rgba(255,255,255,${0.25 + (i % 5) * 0.12})`;
        ctx.fill();
      }
      break;
    }
  }
  ctx.restore();
}

export function renderSingleSceneFrame(
  ctx: CanvasRenderingContext2D,
  scene: VideoScene,
  width: number,
  height: number,
  localTimeSec: number,
  progress: number,
  cache: MediaCache,
  onAssetReady?: () => void
) {
  const { scale, offsetXFrac, offsetYFrac } = computeCameraTransform(scene.cameraMotion, progress);

  if (scene.mediaType === 'video' && scene.mediaUrl) {
    const vid = getOrLoadVideo(cache, scene.mediaUrl, onAssetReady);
    if (vid && vid.videoWidth > 0) {
      drawCoverElement(
        ctx,
        vid,
        vid.videoWidth,
        vid.videoHeight,
        width,
        height,
        scale,
        offsetXFrac,
        offsetYFrac
      );
      return;
    }
  }

  if (scene.mediaType === 'image' && scene.mediaUrl) {
    const img = getOrLoadImage(cache, scene.mediaUrl, onAssetReady);
    if (img && img.naturalWidth > 0) {
      drawCoverElement(
        ctx,
        img,
        img.naturalWidth,
        img.naturalHeight,
        width,
        height,
        scale,
        offsetXFrac,
        offsetYFrac
      );
      return;
    }
  }

  drawGenerativeBackdrop(ctx, scene, width, height, localTimeSec, progress);
}

export function renderTimelineFrame(
  ctx: CanvasRenderingContext2D,
  lookup: SceneLookupResult | null,
  width: number,
  height: number,
  cache: MediaCache,
  options: { showSubtitles: boolean; onAssetReady?: () => void }
) {
  ctx.clearRect(0, 0, width, height);

  if (!lookup) {
    ctx.fillStyle = '#0b0d12';
    ctx.fillRect(0, 0, width, height);
    return;
  }

  const { scene, localTimeSec, progress, transitionAlpha, nextScene } = lookup;

  // Base scene
  renderSingleSceneFrame(
    ctx,
    scene,
    width,
    height,
    localTimeSec,
    progress,
    cache,
    options.onAssetReady
  );

  // Transition blend into nextScene
  if (nextScene && transitionAlpha > 0) {
    ctx.save();
    if (scene.transition === 'wipe-left') {
      const splitX = width * (1 - transitionAlpha);
      ctx.beginPath();
      ctx.rect(splitX, 0, width - splitX, height);
      ctx.clip();
      renderSingleSceneFrame(ctx, nextScene, width, height, 0, 0, cache, options.onAssetReady);
    } else if (scene.transition === 'zoom-dissolve') {
      ctx.globalAlpha = transitionAlpha;
      const z = 1.08 - 0.08 * transitionAlpha;
      ctx.translate(width / 2, height / 2);
      ctx.scale(z, z);
      ctx.translate(-width / 2, -height / 2);
      renderSingleSceneFrame(ctx, nextScene, width, height, 0, 0, cache, options.onAssetReady);
    } else {
      // crossfade
      ctx.globalAlpha = transitionAlpha;
      renderSingleSceneFrame(ctx, nextScene, width, height, 0, 0, cache, options.onAssetReady);
    }
    ctx.restore();
  }

  // Subtle cinematic edge vignette + bottom contrast scrim for subtitles
  const scrim = ctx.createLinearGradient(0, height * 0.56, 0, height);
  scrim.addColorStop(0, 'rgba(5, 7, 12, 0)');
  scrim.addColorStop(0.65, 'rgba(5, 7, 12, 0.52)');
  scrim.addColorStop(1, 'rgba(5, 7, 12, 0.86)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, height * 0.56, width, height * 0.44);

  // Subtle scene chapter title top-left
  const fadeTitle = Math.min(1, localTimeSec / 0.45) * Math.min(1, (scene.durationSec - localTimeSec) / 0.35);
  if (fadeTitle > 0.02) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, fadeTitle));
    const pad = Math.round(width * 0.032);
    const titleSize = Math.max(13, Math.round(height * 0.024));
    ctx.font = `600 ${titleSize}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = 'rgba(248, 250, 252, 0.86)';
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 8;
    ctx.fillText(
      `${String(lookup.sceneIndex + 1).padStart(2, '0')} · ${scene.title}`,
      pad,
      pad + titleSize * 0.6
    );
    ctx.restore();
  }

  // Subtitles overlay
  if (options.showSubtitles && (scene.subtitle || scene.narration)) {
    const subtitleSource = scene.subtitle || scene.narration;
    const maxChars = width < height ? 28 : 48;
    const lines = wrapSubtitleLines(subtitleSource, maxChars);
    if (lines.length > 0) {
      ctx.save();
      const fontSize = Math.max(16, Math.round(height * 0.036));
      const lineHeight = fontSize * 1.32;
      ctx.font = `600 ${fontSize}px "DM Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const totalBlockHeight = lines.length * lineHeight;
      const startY = height - Math.round(height * 0.085) - totalBlockHeight / 2;

      lines.forEach((line, idx) => {
        const y = startY + idx * lineHeight + lineHeight / 2;
        const metrics = ctx.measureText(line);
        const boxPadX = Math.round(fontSize * 0.55);
        const boxPadY = Math.round(fontSize * 0.24);
        ctx.fillStyle = 'rgba(8, 10, 16, 0.72)';
        ctx.beginPath();
        ctx.roundRect(
          width / 2 - metrics.width / 2 - boxPadX,
          y - fontSize / 2 - boxPadY,
          metrics.width + boxPadX * 2,
          fontSize + boxPadY * 2,
          6
        );
        ctx.fill();

        ctx.fillStyle = '#f8fafc';
        ctx.fillText(line, width / 2, y);
      });
      ctx.restore();
    }
  }
}
