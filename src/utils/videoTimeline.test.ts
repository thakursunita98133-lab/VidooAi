import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCameraTransform,
  duplicateSceneById,
  formatTimecode,
  getCanvasDimensions,
  getSceneAtTime,
  getTotalDuration,
  moveScene,
  normalizeAiScenes,
  wrapSubtitleLines,
} from './videoTimeline';
import type { VideoScene } from '../types/video';

function makeScene(overrides: Partial<VideoScene> = {}): VideoScene {
  return {
    id: overrides.id ?? 'sc_1',
    title: overrides.title ?? 'Opening',
    narration: overrides.narration ?? 'Narration line',
    subtitle: overrides.subtitle ?? 'Subtitle text',
    durationSec: overrides.durationSec ?? 10,
    cameraMotion: overrides.cameraMotion ?? 'ken-burns-in',
    transition: overrides.transition ?? 'crossfade',
    visualAtmosphere: overrides.visualAtmosphere ?? 'nebula',
    primaryColor: '#0f172a',
    secondaryColor: '#1e293b',
    accentColor: '#3b82f6',
    visualPrompt: 'Deep space view',
    mediaType: 'generative',
    voiceName: 'Kore',
    ...overrides,
  };
}

test('formatTimecode formats MM:SS and HH:MM:SS for unlimited durations', () => {
  assert.equal(formatTimecode(0), '00:00');
  assert.equal(formatTimecode(65), '01:05');
  assert.equal(formatTimecode(3661), '01:01:01');
  assert.equal(formatTimecode(-4), '00:00');
});

test('getTotalDuration sums arbitrarily many scenes without cap', () => {
  const scenes = Array.from({ length: 40 }, (_, i) =>
    makeScene({ id: `s_${i}`, durationSec: 45 })
  );
  // 40 * 45s = 1800s (30 minutes)
  assert.equal(getTotalDuration(scenes), 1800);
});

test('getSceneAtTime resolves exact scene index, local time, and transition alpha', () => {
  const scenes = [
    makeScene({ id: 'a', durationSec: 10, transition: 'crossfade' }),
    makeScene({ id: 'b', durationSec: 20, transition: 'cut' }),
    makeScene({ id: 'c', durationSec: 15, transition: 'crossfade' }),
  ];

  const first = getSceneAtTime(scenes, 2);
  assert.ok(first);
  assert.equal(first.sceneIndex, 0);
  assert.equal(first.localTimeSec, 2);
  assert.equal(first.transitionAlpha, 0);

  // Near end of scene 0 (transition window is 0.85s) -> alpha > 0
  const transitioning = getSceneAtTime(scenes, 9.6);
  assert.ok(transitioning);
  assert.equal(transitioning.sceneIndex, 0);
  assert.ok(transitioning.transitionAlpha > 0);
  assert.equal(transitioning.nextScene?.id, 'b');

  // Inside scene 1 (cut transition should have 0 alpha even near end)
  const cutScene = getSceneAtTime(scenes, 29.8);
  assert.ok(cutScene);
  assert.equal(cutScene.sceneIndex, 1);
  assert.equal(cutScene.transitionAlpha, 0);

  // Beyond total clamps to last scene
  const end = getSceneAtTime(scenes, 999);
  assert.ok(end);
  assert.equal(end.sceneIndex, 2);
});

test('getCanvasDimensions handles 16:9, 9:16, and 1:1', () => {
  assert.deepEqual(getCanvasDimensions('16:9', '720p'), { width: 1280, height: 720 });
  assert.deepEqual(getCanvasDimensions('9:16', '720p'), { width: 720, height: 1280 });
  assert.deepEqual(getCanvasDimensions('1:1', '1080p'), { width: 1080, height: 1080 });
});

test('computeCameraTransform interpolates smoothly between 0 and 1', () => {
  const start = computeCameraTransform('ken-burns-in', 0);
  const end = computeCameraTransform('ken-burns-in', 1);
  assert.equal(start.scale, 1);
  assert.ok(end.scale > 1.1);
});

test('normalizeAiScenes sanitizes invalid colors/enums and assigns stock backdrops', () => {
  const normalized = normalizeAiScenes(
    [
      {
        title: 'Nebula Birth',
        narration: 'Stars form inside vast molecular clouds.',
        subtitle: 'Where stars are born',
        durationSec: 12,
        cameraMotion: 'unknown-motion',
        transition: 'invalid',
        visualAtmosphere: 'nebula',
        primaryColor: 'not-hex',
        secondaryColor: '#112233',
        accentColor: '#f59e0b',
      },
    ],
    'Charon',
    true
  );

  assert.equal(normalized.length, 1);
  assert.equal(normalized[0].voiceName, 'Charon');
  assert.equal(normalized[0].primaryColor, '#0f172a');
  assert.equal(normalized[0].secondaryColor, '#112233');
  assert.equal(normalized[0].mediaType, 'image');
  assert.ok(normalized[0].mediaUrl?.includes('scene_cosmic_nebula'));
});

test('moveScene and duplicateSceneById maintain scene integrity', () => {
  const scenes = [makeScene({ id: '1', title: 'A' }), makeScene({ id: '2', title: 'B' })];
  const moved = moveScene(scenes, 0, 1);
  assert.deepEqual(
    moved.map((s) => s.id),
    ['2', '1']
  );

  const duped = duplicateSceneById(scenes, '1');
  assert.equal(duped.length, 3);
  assert.equal(duped[1].title, 'A (Copy)');
});

test('wrapSubtitleLines wraps long captions cleanly into max 3 lines', () => {
  const lines = wrapSubtitleLines(
    'Across billions of kilometers of interstellar dust, gravity shapes the earliest galaxies into glowing spirals.',
    35
  );
  assert.ok(lines.length >= 2 && lines.length <= 3);
  assert.ok(lines.every((l) => l.length <= 35));
});
