import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import { VOICE_CALLOUT_BY_ID } from '../src/games/hokm/audio/voiceCallouts';
import { TUTORIAL_COACH_LINE_BY_ID } from '../src/games/hokm/tutorial/tutorialScenario';

const TTS_LITE_MODEL = 'gemini-3.8-flash-lite-tts';
const TTS_EXPRESSIVE_MODEL = 'gemini-3.8-flash-tts';
const TTS_VOICE_NAME = 'Fenrir'; // Deep, bold, charismatic masculine voice
const COACH_TTS_VOICE_NAME = 'Aoede'; // Smooth, velvety, charming feminine voice with crisp Persian fluency (Parvin)
const COACH_FALLBACK_VOICE_NAME = 'Kore';
const CACHE_DIR = path.resolve(process.cwd(), 'data', 'tts-cache');
const TUTORIAL_CACHE_DIR = path.resolve(CACHE_DIR, 'tutorial');

const memoryCache = new Map<string, Buffer>();
const inflightRequests = new Map<string, Promise<Buffer | null>>();

let cachedAiClient: GoogleGenAI | null = null;
let cachedApiKey: string | undefined;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  if (!cachedAiClient || cachedApiKey !== apiKey) {
    cachedApiKey = apiKey;
    cachedAiClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedAiClient;
}

function getCacheFilePath(calloutId: string, intensity: string): string {
  const suffix = intensity === 'normal' ? '' : `_${intensity}`;
  return path.join(CACHE_DIR, `${calloutId}_${TTS_VOICE_NAME.toLowerCase()}${suffix}.wav`);
}

function readDiskCache(calloutId: string, intensity: string): Buffer | null {
  try {
    const filePath = getCacheFilePath(calloutId, intensity);
    if (fs.existsSync(filePath)) {
      const buf = fs.readFileSync(filePath);
      if (buf.length > 64) {
        return buf;
      }
    }
  } catch {
    // Non-fatal disk cache miss
  }
  return null;
}

function writeDiskCache(calloutId: string, intensity: string, wavBuffer: Buffer): void {
  try {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
    fs.writeFileSync(getCacheFilePath(calloutId, intensity), wavBuffer);
  } catch {
    // Non-fatal disk cache write failure
  }
}

/**
 * Generates (and permanently caches) a high-quality deep masculine Persian WAV
 * clip for a whitelisted Hokm in-game voice callout using Gemini 3.8 TTS.
 */
export async function getOrGenerateVoiceCalloutWav(
  calloutId: string
): Promise<{ ok: true; wav: Buffer } | { ok: false; status: number; message: string }> {
  const spec = VOICE_CALLOUT_BY_ID.get(calloutId);
  if (!spec) {
    return {
      ok: false,
      status: 400,
      message: 'شناسه صوت نامعتبر است.',
    };
  }

  const intensity = spec.intensity ?? 'normal';
  const cacheKey = `${calloutId}:${intensity}`;

  const memHit = memoryCache.get(cacheKey);
  if (memHit) {
    return { ok: true, wav: memHit };
  }

  const diskHit = readDiskCache(calloutId, intensity);
  if (diskHit) {
    memoryCache.set(cacheKey, diskHit);
    return { ok: true, wav: diskHit };
  }

  const ai = getGeminiClient();
  if (!ai) {
    return {
      ok: false,
      status: 503,
      message: 'سرویس تولید صوت در حال حاضر پیکربندی نشده است.',
    };
  }

  let lastErrorDetail = '';
  let promise = inflightRequests.get(cacheKey);
  if (!promise) {
    promise = (async () => {
      const deliverySuffix =
        intensity === 'shout'
          ? 'Authentic Iranian Persian accent, booming powerful masculine voice shouting loudly with intense raw excitement and dramatic vocal projection.'
          : intensity === 'hype'
            ? 'Authentic Iranian Persian accent, energetic expressive deep masculine voice with lively theatrical card-table emotion.'
            : 'Natural Iranian Persian accent, rich low-pitched baritone male voice, short punchy delivery.';

      const attemptGenerate = async (
        model: string,
        includeStyleMetadata: boolean
      ): Promise<Buffer | null> => {
        const part = includeStyleMetadata
          ? {
              text: spec.spokenText,
              speechMetadata: {
                style: `${spec.styleCue}. ${deliverySuffix}`,
              },
            }
          : {
              text: spec.spokenText,
            };

        const response = await ai.models.generateContent({
          model,
          contents: [
            {
              role: 'user',
              parts: [part],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName: TTS_VOICE_NAME,
                },
              },
            },
          },
        });

        const base64Audio =
          response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (!base64Audio) {
          return null;
        }
        const wavBuffer = Buffer.from(base64Audio, 'base64');
        return wavBuffer.length >= 64 ? wavBuffer : null;
      };

      const primaryModel =
        intensity === 'shout' ? TTS_EXPRESSIVE_MODEL : TTS_LITE_MODEL;

      let wavBuffer: Buffer | null = null;
      try {
        wavBuffer = await attemptGenerate(primaryModel, true);
      } catch (firstErr: unknown) {
        const msg = firstErr instanceof Error ? firstErr.message : String(firstErr);
        lastErrorDetail = msg.slice(0, 220);
        console.warn('[Eyvan TTS] First attempt failed for', calloutId, lastErrorDetail);
        // Fallback to lite model with style metadata, then plain text if needed
        try {
          wavBuffer = await attemptGenerate(TTS_LITE_MODEL, primaryModel !== TTS_LITE_MODEL);
        } catch {
          wavBuffer = await attemptGenerate(TTS_LITE_MODEL, false);
        }
      }

      if (!wavBuffer) {
        return null;
      }
      memoryCache.set(cacheKey, wavBuffer);
      writeDiskCache(calloutId, intensity, wavBuffer);
      return wavBuffer;
    })()
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : String(err);
        lastErrorDetail = msg.slice(0, 220);
        console.warn('[Eyvan TTS] Generation failed for', calloutId, lastErrorDetail);
        return null;
      })
      .finally(() => {
        inflightRequests.delete(cacheKey);
      });

    inflightRequests.set(cacheKey, promise);
  }

  const wav = await promise;
  if (!wav) {
    return {
      ok: false,
      status: 502,
      message: lastErrorDetail
        ? `تولید صوت با خطا مواجه شد (${lastErrorDetail})`
        : 'تولید صوت با خطا مواجه شد.',
    };
  }

  return { ok: true, wav };
}

function getTutorialCacheFilePath(lineId: string, ext: 'mp3' | 'wav'): string {
  return path.join(
    TUTORIAL_CACHE_DIR,
    `${lineId}_v4_${COACH_TTS_VOICE_NAME.toLowerCase()}.${ext}`
  );
}

function readTutorialDiskCache(
  lineId: string
): { data: Buffer; contentType: 'audio/mpeg' | 'audio/wav' } | null {
  try {
    const mp3Path = getTutorialCacheFilePath(lineId, 'mp3');
    if (fs.existsSync(mp3Path)) {
      const buf = fs.readFileSync(mp3Path);
      if (buf.length > 64) {
        return { data: buf, contentType: 'audio/mpeg' };
      }
    }
    const wavPath = getTutorialCacheFilePath(lineId, 'wav');
    if (fs.existsSync(wavPath)) {
      const buf = fs.readFileSync(wavPath);
      if (buf.length > 64) {
        return { data: buf, contentType: 'audio/wav' };
      }
    }
  } catch {
    // Non-fatal cache miss
  }
  return null;
}

function writeTutorialDiskCache(
  lineId: string,
  ext: 'mp3' | 'wav',
  audioBuffer: Buffer
): void {
  try {
    fs.mkdirSync(TUTORIAL_CACHE_DIR, { recursive: true });
    fs.writeFileSync(getTutorialCacheFilePath(lineId, ext), audioBuffer);
  } catch {
    // Non-fatal disk cache write failure
  }
}

/**
 * Compresses 24kHz uncompressed WAV (~300KB) down to crisp 40kbps mono MP3 (~12-18KB)
 * using ffmpeg so tutorial audio loads almost instantaneously even on slow mobile networks.
 */
function compressWavToMp3(wavBuffer: Buffer): Promise<Buffer | null> {
  return new Promise((resolve) => {
    try {
      const proc = spawn(
        'ffmpeg',
        [
          '-hide_banner',
          '-loglevel',
          'error',
          '-i',
          'pipe:0',
          '-af',
          'atempo=1.09',
          '-ac',
          '1',
          '-ar',
          '24000',
          '-b:a',
          '44k',
          '-f',
          'mp3',
          'pipe:1',
        ],
        { stdio: ['pipe', 'pipe', 'ignore'] }
      );
      const chunks: Buffer[] = [];
      let done = false;
      const finish = (val: Buffer | null) => {
        if (done) return;
        done = true;
        resolve(val);
      };

      const timeout = setTimeout(() => {
        try {
          proc.kill('SIGKILL');
        } catch {
          // Ignore
        }
        finish(null);
      }, 6000);

      proc.stdout.on('data', (chunk: Buffer) => {
        chunks.push(chunk);
      });
      proc.on('error', () => {
        clearTimeout(timeout);
        finish(null);
      });
      proc.on('close', (code) => {
        clearTimeout(timeout);
        if (code === 0 && chunks.length > 0) {
          const out = Buffer.concat(chunks);
          finish(out.length > 64 ? out : null);
        } else {
          finish(null);
        }
      });

      proc.stdin.end(wavBuffer);
    } catch {
      resolve(null);
    }
  });
}

const tutorialMemoryCache = new Map<
  string,
  { data: Buffer; contentType: 'audio/mpeg' | 'audio/wav' }
>();
const tutorialInflight = new Map<
  string,
  Promise<{ data: Buffer; contentType: 'audio/mpeg' | 'audio/wav' } | null>
>();

/**
 * Generates (and permanently caches as ultra-lightweight MP3) a warm, expressive
 * natural Iranian Persian voice clip using flagship Gemini 3.8 Flash TTS.
 */
export async function getOrGenerateTutorialCoachAudio(
  lineId: string
): Promise<
  | { ok: true; audio: Buffer; contentType: 'audio/mpeg' | 'audio/wav' }
  | { ok: false; status: number; message: string }
> {
  const spec = TUTORIAL_COACH_LINE_BY_ID.get(lineId);
  if (!spec) {
    return {
      ok: false,
      status: 400,
      message: 'شناسه گفتگوی مربی نامعتبر است.',
    };
  }

  const cacheKey = `tutorial_v4:${lineId}`;
  const memHit = tutorialMemoryCache.get(cacheKey);
  if (memHit) {
    return { ok: true, audio: memHit.data, contentType: memHit.contentType };
  }

  const diskHit = readTutorialDiskCache(lineId);
  if (diskHit) {
    tutorialMemoryCache.set(cacheKey, diskHit);
    return { ok: true, audio: diskHit.data, contentType: diskHit.contentType };
  }

  const ai = getGeminiClient();
  if (!ai) {
    return {
      ok: false,
      status: 503,
      message: 'سرویس تولید صوت مربی پیکربندی نشده است.',
    };
  }

  let lastErrorDetail = '';
  let promise = tutorialInflight.get(cacheKey);
  if (!promise) {
    promise = (async () => {
      const attemptGenerate = async (
        model: string,
        voiceName: string,
        includeStyleMetadata: boolean
      ): Promise<Buffer | null> => {
        const part = includeStyleMetadata
          ? {
              text: spec.spokenText,
              speechMetadata: {
                style: `${spec.styleCue}. Native fluent Tehran Iranian Persian accent with crisp natural Persian pronunciation. Warm, smooth, velvety, subtly alluring young woman speaking effortlessly at a slightly brisk natural pace, intimate and confident, never forced or overly dramatic.`,
              },
            }
          : {
              text: spec.spokenText,
            };

        const response = await ai.models.generateContent({
          model,
          contents: [
            {
              role: 'user',
              parts: [part],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName,
                },
              },
            },
          },
        });

        const base64Audio =
          response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (!base64Audio) {
          return null;
        }
        const wavBuffer = Buffer.from(base64Audio, 'base64');
        return wavBuffer.length >= 64 ? wavBuffer : null;
      };

      let wavBuffer: Buffer | null = null;
      try {
        // Use flagship gemini-3.8-flash-tts with Aoede for the smoothest, most fluent native Persian voice
        wavBuffer = await attemptGenerate(
          TTS_EXPRESSIVE_MODEL,
          COACH_TTS_VOICE_NAME,
          true
        );
      } catch (firstErr: unknown) {
        const msg = firstErr instanceof Error ? firstErr.message : String(firstErr);
        lastErrorDetail = msg.slice(0, 220);
        console.warn(
          '[Eyvan Tutorial TTS] Primary Aoede attempt failed for',
          lineId,
          lastErrorDetail
        );
        try {
          wavBuffer = await attemptGenerate(
            TTS_LITE_MODEL,
            COACH_TTS_VOICE_NAME,
            true
          );
        } catch {
          wavBuffer = await attemptGenerate(
            TTS_LITE_MODEL,
            COACH_FALLBACK_VOICE_NAME,
            true
          );
        }
      }

      if (!wavBuffer) {
        return null;
      }

      const mp3Buffer = await compressWavToMp3(wavBuffer);
      const entry: { data: Buffer; contentType: 'audio/mpeg' | 'audio/wav' } =
        mp3Buffer
          ? { data: mp3Buffer, contentType: 'audio/mpeg' }
          : { data: wavBuffer, contentType: 'audio/wav' };

      tutorialMemoryCache.set(cacheKey, entry);
      writeTutorialDiskCache(
        lineId,
        mp3Buffer ? 'mp3' : 'wav',
        entry.data
      );
      return entry;
    })()
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : String(err);
        lastErrorDetail = msg.slice(0, 220);
        console.warn(
          '[Eyvan Tutorial TTS] Generation failed for',
          lineId,
          lastErrorDetail
        );
        return null;
      })
      .finally(() => {
        tutorialInflight.delete(cacheKey);
      });

    tutorialInflight.set(cacheKey, promise);
  }

  const result = await promise;
  if (!result) {
    return {
      ok: false,
      status: 502,
      message: lastErrorDetail
        ? `تولید صوت مربی با خطا مواجه شد (${lastErrorDetail})`
        : 'تولید صوت مربی با خطا مواجه شد.',
    };
  }

  return { ok: true, audio: result.data, contentType: result.contentType };
}

