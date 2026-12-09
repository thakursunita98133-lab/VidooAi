import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  activateSubscription,
  checkCanCreateVideo,
  claimOwnerPasscode,
  getBillingSummary,
  getDeveloperRuntimeConfig,
  getOwnerOverview,
  getSanitizedBackup,
  recordVideoUsage,
  setPlanAndQuota,
  unlockOwnerSession,
  updateDeveloperConfig,
  updatePayoutAndPricing,
  verifyOwnerToken,
} from './server/billingStore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function getAiClients() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server environment.');
  }
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  const ttsAi = new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  return { ai, ttsAi };
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient = msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('429');
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 800 * Math.pow(2, attempt)));
    }
  }
  throw lastError;
}

const sceneSchema = {
  type: Type.OBJECT,
  properties: {
    title: {
      type: Type.STRING,
      description: 'Short 2-5 word scene title.',
    },
    narration: {
      type: Type.STRING,
      description: 'Voiceover narration script for this scene in the requested language.',
    },
    subtitle: {
      type: Type.STRING,
      description: 'Concise on-screen caption or headline overlay (max 14 words).',
    },
    durationSec: {
      type: Type.INTEGER,
      description: 'Recommended duration in seconds (between 5 and 25 seconds per scene).',
    },
    cameraMotion: {
      type: Type.STRING,
      description: 'One of: ken-burns-in, ken-burns-out, pan-left, pan-right, float-up, static',
    },
    transition: {
      type: Type.STRING,
      description: 'One of: crossfade, cut, wipe-left, zoom-dissolve',
    },
    visualAtmosphere: {
      type: Type.STRING,
      description: 'One of: nebula, mountain-rays, city-horizon, temple-light, aurora-waves, geometric-grid, bokeh-cinema, oceanic-depth',
    },
    primaryColor: {
      type: Type.STRING,
      description: 'Hex color for background sky/gradient start (e.g. #0f172a).',
    },
    secondaryColor: {
      type: Type.STRING,
      description: 'Hex color for background gradient end (e.g. #1e3a8a).',
    },
    accentColor: {
      type: Type.STRING,
      description: 'Hex color for light rays, particles, and focal graphic highlights (e.g. #f59e0b).',
    },
    visualPrompt: {
      type: Type.STRING,
      description: 'Detailed visual description of the scene framing, lighting, and subject.',
    },
  },
  required: [
    'title',
    'narration',
    'subtitle',
    'durationSec',
    'cameraMotion',
    'transition',
    'visualAtmosphere',
    'primaryColor',
    'secondaryColor',
    'accentColor',
    'visualPrompt',
  ],
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, hasKey: Boolean(process.env.GEMINI_API_KEY) });
  });

  // Public Billing Summary (subscriber PII redacted; payout account masked)
  app.get('/api/billing', (_req, res) => {
    res.json(getBillingSummary());
  });

  app.post('/api/billing/claim-owner', (req, res) => {
    try {
      const { passcode } = req.body ?? {};
      const result = claimOwnerPasscode(String(passcode ?? ''));
      res.json(result);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unable to claim owner access.';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/billing/unlock', (req, res) => {
    try {
      const { passcode } = req.body ?? {};
      const result = unlockOwnerSession(String(passcode ?? ''));
      res.json(result);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unable to unlock owner access.';
      res.status(401).json({ error: message });
    }
  });

  app.put('/api/billing/payout-account', (req, res) => {
    if (!verifyOwnerToken(req.headers.authorization)) {
      res.status(401).json({ error: 'Owner authorization required to edit payment account details.' });
      return;
    }
    try {
      const overview = updatePayoutAndPricing(req.body ?? {});
      res.json({ overview });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to save payment account details.';
      res.status(400).json({ error: message });
    }
  });

  // Owner-Only Backend Developer Routes
  app.get('/api/dev/overview', (req, res) => {
    if (!verifyOwnerToken(req.headers.authorization)) {
      res.status(401).json({ error: 'Owner authorization required for backend developer access.' });
      return;
    }
    res.json({ overview: getOwnerOverview() });
  });

  app.put('/api/dev/config', (req, res) => {
    if (!verifyOwnerToken(req.headers.authorization)) {
      res.status(401).json({ error: 'Owner authorization required to modify developer configuration.' });
      return;
    }
    try {
      const overview = updateDeveloperConfig(req.body ?? {});
      res.json({ overview });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to update developer settings.';
      res.status(400).json({ error: message });
    }
  });

  app.put('/api/dev/quota', (req, res) => {
    if (!verifyOwnerToken(req.headers.authorization)) {
      res.status(401).json({ error: 'Owner authorization required to override plan or quota.' });
      return;
    }
    try {
      const overview = setPlanAndQuota(req.body ?? {});
      res.json({ overview });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to update plan quota.';
      res.status(400).json({ error: message });
    }
  });

  app.get('/api/dev/backup', (req, res) => {
    if (!verifyOwnerToken(req.headers.authorization)) {
      res.status(401).json({ error: 'Owner authorization required to download backend backup.' });
      return;
    }
    const backup = getSanitizedBackup();
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', 'attachment; filename="framecraft-backend-backup.json"');
    res.send(JSON.stringify(backup, null, 2));
  });

  app.post('/api/billing/subscribe', (req, res) => {
    try {
      const summary = activateSubscription(req.body ?? {});
      res.json({ summary });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Subscription activation failed.';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/billing/consume-export', (req, res) => {
    const devConfig = getDeveloperRuntimeConfig();
    const isOwner = verifyOwnerToken(req.headers.authorization);
    if (!devConfig.allowPublicExport && !isOwner) {
      res.status(403).json({
        error: 'Public video exports are currently paused by the backend developer.',
      });
      return;
    }

    const check = checkCanCreateVideo();
    if (!check.allowed) {
      res.status(402).json({
        code: 'SUBSCRIPTION_REQUIRED',
        error: `Free plan limit reached (${check.summary.pricing.freeVideoLimit} videos). Please subscribe to continue exporting unlimited videos.`,
        summary: check.summary,
      });
      return;
    }
    const updated = recordVideoUsage('export');
    res.json({ summary: updated });
  });

  // Generate unlimited-length multi-scene storyboard using gemini-4-hydrogen
  app.post('/api/director', async (req, res) => {
    try {
      const devConfig = getDeveloperRuntimeConfig();
      const isOwner = verifyOwnerToken(req.headers.authorization);
      if (!devConfig.allowPublicDirector && !isOwner) {
        res.status(403).json({
          error: 'Public AI Director generation is currently paused by the backend developer.',
        });
        return;
      }

      const quotaCheck = checkCanCreateVideo();
      if (!quotaCheck.allowed) {
        res.status(402).json({
          code: 'SUBSCRIPTION_REQUIRED',
          error: `You have used all ${quotaCheck.summary.pricing.freeVideoLimit} free videos. Upgrade to a paid subscription to create unlimited videos.`,
          summary: quotaCheck.summary,
        });
        return;
      }

      const {
        topic,
        language = 'English',
        style = 'Documentary Cinema',
        sceneCount = 6,
        targetSecondsPerScene = 10,
      } = req.body ?? {};

      if (!topic || typeof topic !== 'string' || !topic.trim()) {
        res.status(400).json({ error: 'Please provide a video topic or script prompt.' });
        return;
      }

      const maxBatch = Math.max(1, Math.min(30, devConfig.maxScenesPerBatch || 30));
      const clampedCount = Math.max(1, Math.min(maxBatch, Number(sceneCount) || 6));
      const { ai } = getAiClients();

      const prompt = `Create a cohesive, engaging video storyboard about: "${topic.trim()}".
You MUST output EXACTLY ${clampedCount} distinct scenes in the "scenes" JSON array (scenes.length === ${clampedCount}). Do NOT merge chapters or return only 1 scene.

Language for narration & subtitles: ${language}.
Visual Style: ${style}.
Target pacing: approximately ${Math.max(4, Math.min(30, Number(targetSecondsPerScene) || 10))} seconds per scene.

Rules:
- Generate all ${clampedCount} sequential scenes in the "scenes" array.
- Each scene must advance the story clearly with natural, spoken-word narration (no stage directions like "[Scene 1]" inside narration).
- Vary cameraMotion across scenes using ONLY: "ken-burns-in", "ken-burns-out", "pan-left", "pan-right", "float-up", "static".
- Vary transition using ONLY: "crossfade", "cut", "wipe-left", "zoom-dissolve".
- Vary visualAtmosphere using ONLY: "nebula", "mountain-rays", "city-horizon", "temple-light", "aurora-waves", "geometric-grid", "bokeh-cinema", "oceanic-depth".
- Pick harmonious dark/cinematic hex colors for primaryColor, secondaryColor, and accentColor so white subtitles stay legible.`;

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            systemInstruction:
              `You are an expert film director and scriptwriter creating multi-scene, unlimited-length AI video storyboards. Output strictly valid JSON with EXACTLY ${clampedCount} items in the scenes array.`,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                projectTitle: {
                  type: Type.STRING,
                  description: 'Compelling project title for this video.',
                },
                scenes: {
                  type: Type.ARRAY,
                  description: `Array of exactly ${clampedCount} sequential scenes.`,
                  items: sceneSchema,
                },
              },
              required: ['projectTitle', 'scenes'],
            },
          },
        })
      );

      const rawText = (response.text ?? '').trim();
      const parsed = JSON.parse(rawText);
      const updatedBilling = recordVideoUsage('director');
      res.json({ ...parsed, billingSummary: updatedBilling });
    } catch (err: unknown) {
      console.error('Director API error:', err);
      const message = err instanceof Error ? err.message : 'Failed to generate AI storyboard.';
      res.status(500).json({ error: message });
    }
  });

  // Extend an existing timeline by N additional scenes (unlimited continuation)
  app.post('/api/extend-script', async (req, res) => {
    try {
      const devConfig = getDeveloperRuntimeConfig();
      const isOwner = verifyOwnerToken(req.headers.authorization);
      if (!devConfig.allowPublicDirector && !isOwner) {
        res.status(403).json({
          error: 'Public AI scene extension is currently paused by the backend developer.',
        });
        return;
      }

      const {
        projectTitle = 'Untitled Video',
        existingSummary = '',
        continuationHint = 'Continue the story naturally into the next chapter.',
        language = 'English',
        style = 'Documentary Cinema',
        additionalScenes = 4,
      } = req.body ?? {};

      const clampedAdd = Math.max(1, Math.min(20, Number(additionalScenes) || 4));
      const { ai } = getAiClients();

      const prompt = `We are extending an unlimited-length video titled "${projectTitle}".
What happened in the previous scenes:
${existingSummary || 'Introduction and opening chapters.'}

Direction for the next ${clampedAdd} scenes: ${continuationHint}
Language: ${language}.
Visual Style: ${style}.

You MUST generate EXACTLY ${clampedAdd} sequential scenes in the "scenes" array that continue seamlessly from where the previous scenes ended. Use the allowed enums for cameraMotion, transition, and visualAtmosphere.`;

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            systemInstruction:
              `You are a film scriptwriter extending a multi-scene video with no duration limit. Return strictly valid JSON with EXACTLY ${clampedAdd} scenes in the scenes array.`,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                scenes: {
                  type: Type.ARRAY,
                  description: `Array of exactly ${clampedAdd} continuation scenes.`,
                  items: sceneSchema,
                },
              },
              required: ['scenes'],
            },
          },
        })
      );

      const rawText = (response.text ?? '').trim();
      const parsed = JSON.parse(rawText);
      res.json(parsed);
    } catch (err: unknown) {
      console.error('Extend script error:', err);
      const message = err instanceof Error ? err.message : 'Failed to extend storyboard.';
      res.status(500).json({ error: message });
    }
  });

  // Generate real AI voiceover audio using gemini-3.8-flash-lite-tts (v1beta)
  app.post('/api/tts', async (req, res) => {
    try {
      const {
        text,
        voiceName = 'Kore',
        style = 'Clear, expressive documentary narrator',
      } = req.body ?? {};

      if (!text || typeof text !== 'string' || !text.trim()) {
        res.status(400).json({ error: 'Narration text is required for voiceover generation.' });
        return;
      }

      const allowedVoices = ['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr'];
      const chosenVoice = allowedVoices.includes(voiceName) ? voiceName : 'Kore';

      const { ttsAi } = getAiClients();
      const response = await withRetry(() =>
        ttsAi.models.generateContent({
          model: 'gemini-3.8-flash-lite-tts',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: text.trim(),
                  speechMetadata: {
                    style: String(style || 'Clear, warm narrator'),
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: chosenVoice },
              },
            },
          },
        })
      );

      const inlinePart = response.candidates?.[0]?.content?.parts?.find(
        (p) => p.inlineData?.data
      );
      const base64Audio = inlinePart?.inlineData?.data;
      if (!base64Audio) {
        res.status(502).json({ error: 'Voiceover model returned no audio data.' });
        return;
      }

      const wavBuffer = Buffer.from(base64Audio, 'base64');
      // Standard Gemini TTS unary WAV is 24kHz, 16-bit mono (48000 bytes/sec) after 44-byte RIFF header
      const pcmBytes = Math.max(0, wavBuffer.byteLength - 44);
      const durationSec = Number((pcmBytes / 48000).toFixed(2));

      res.json({
        audioDataUrl: `data:${inlinePart?.inlineData?.mimeType || 'audio/wav'};base64,${base64Audio}`,
        durationSec: durationSec > 0 ? durationSec : 4,
        voiceName: chosenVoice,
      });
    } catch (err: unknown) {
      console.error('TTS API error:', err);
      const message = err instanceof Error ? err.message : 'Failed to generate voiceover.';
      res.status(500).json({ error: message });
    }
  });

  if (isProduction) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);

    app.use('*', async (req, res, next) => {
      try {
        const url = req.originalUrl;
        const htmlPath = path.resolve(__dirname, 'index.html');
        let template = fs.readFileSync(htmlPath, 'utf-8');
        template = await vite.transformIndexHtml(url, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
      } catch (e) {
        vite.ssrFixStacktrace(e as Error);
        next(e);
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FrameCraft Studio server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
