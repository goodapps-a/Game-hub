import { VOICE_CALLOUT_BY_ID } from '../../../src/games/hokm/audio/voiceCallouts';
import { TUTORIAL_COACH_LINE_BY_ID } from '../../../src/games/hokm/tutorial/tutorialScenario';

const TTS_LITE_MODEL = 'gemini-3.8-flash-lite-tts';
const TTS_EXPRESSIVE_MODEL = 'gemini-3.8-flash-tts';
const CALLOUT_VOICE_NAME = 'Fenrir';
const COACH_VOICE_NAME = 'Aoede';
const COACH_FALLBACK_VOICE_NAME = 'Kore';

const memoryAudioCache = new Map<string, Uint8Array>();

function decodeBase64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function callGeminiTtsRest(
  apiKey: string,
  model: string,
  voiceName: string,
  spokenText: string,
  styleText?: string
): Promise<Uint8Array | null> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent`;

  const part: Record<string, unknown> = styleText
    ? {
        text: spokenText,
        speechMetadata: {
          style: styleText,
        },
      }
    : {
        text: spokenText,
      };

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
      'User-Agent': 'aistudio-build',
    },
    body: JSON.stringify({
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
    }),
  });

  if (!res.ok) {
    return null;
  }

  const json = (await res.json()) as {
    candidates?: Array<{
      content?: {
        parts?: Array<{
          inlineData?: {
            data?: string;
          };
        }>;
      };
    }>;
  };
  const b64 = json?.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!b64) return null;
  const bytes = decodeBase64ToBytes(b64);
  return bytes.byteLength >= 64 ? bytes : null;
}

function getEdgeCache(): Cache | null {
  try {
    if (typeof caches !== 'undefined' && 'default' in caches) {
      return (caches as unknown as { default: Cache }).default;
    }
  } catch {
    // Ignore in test runtimes without Cloudflare Cache API
  }
  return null;
}

function buildAudioResponse(
  bytes: Uint8Array,
  corsHeaders: Record<string, string>
): Response {
  const headers = new Headers(corsHeaders);
  headers.set('Content-Type', 'audio/wav');
  headers.set('Cache-Control', 'public, max-age=604800, immutable');
  return new Response(bytes as unknown as BodyInit, { status: 200, headers });
}

export async function handleWorkerTtsRequest(
  request: Request,
  pathname: string,
  opts: {
    geminiApiKey?: string;
    corsHeaders: Record<string, string>;
  }
): Promise<Response | null> {
  const cleanApiKey = opts.geminiApiKey?.trim();

  // 1. Coach Parvin Tutorial Voice (`GET /api/tutorial/coach-voice/:lineId`)
  const coachMatch = pathname.match(/^\/api\/tutorial\/coach-voice\/([^/]+)$/);
  if (coachMatch && request.method === 'GET') {
    const rawLineId = decodeURIComponent(coachMatch[1] ?? '');
    const cleanLineId = rawLineId.trim().replace(/[^a-zA-Z0-9_-]/g, '');
    const spec = TUTORIAL_COACH_LINE_BY_ID.get(cleanLineId);
    if (!spec) {
      return Response.json(
        { ok: false, message: 'شناسه گفتگوی مربی نامعتبر است.' },
        { status: 400, headers: opts.corsHeaders }
      );
    }

    const cacheKey = `coach_v4:${cleanLineId}`;
    const memHit = memoryAudioCache.get(cacheKey);
    if (memHit) {
      return buildAudioResponse(memHit, opts.corsHeaders);
    }

    const edgeCache = getEdgeCache();
    const edgeCacheReq = new Request(request.url, { method: 'GET' });
    if (edgeCache) {
      const cached = await edgeCache.match(edgeCacheReq);
      if (cached) return cached;
    }

    if (!cleanApiKey) {
      return Response.json(
        { ok: false, message: 'کلید سرویس صوت تنظیم نشده است.' },
        { status: 503, headers: opts.corsHeaders }
      );
    }

    const style = `${spec.styleCue}. Native fluent Tehran Iranian Persian accent with crisp natural Persian pronunciation. Warm, smooth, velvety, subtly alluring young woman speaking effortlessly at a slightly brisk natural pace, intimate and confident, never forced or overly dramatic.`;

    let wavBytes =
      (await callGeminiTtsRest(
        cleanApiKey,
        TTS_EXPRESSIVE_MODEL,
        COACH_VOICE_NAME,
        spec.spokenText,
        style
      ).catch(() => null)) ??
      (await callGeminiTtsRest(
        cleanApiKey,
        TTS_LITE_MODEL,
        COACH_VOICE_NAME,
        spec.spokenText,
        style
      ).catch(() => null)) ??
      (await callGeminiTtsRest(
        cleanApiKey,
        TTS_LITE_MODEL,
        COACH_FALLBACK_VOICE_NAME,
        spec.spokenText
      ).catch(() => null));

    if (!wavBytes) {
      return Response.json(
        { ok: false, message: 'خطا در تولید صوت مربی.' },
        { status: 502, headers: opts.corsHeaders }
      );
    }

    memoryAudioCache.set(cacheKey, wavBytes);
    const audioRes = buildAudioResponse(wavBytes, opts.corsHeaders);
    if (edgeCache) {
      try {
        await edgeCache.put(edgeCacheReq, audioRes.clone());
      } catch {
        // Non-fatal
      }
    }
    return audioRes;
  }

  // 2. Hokm Voice Callouts (`GET /api/tts/callout/:calloutId` or `POST /api/tts/callout`)
  let calloutIdRaw: string | null = null;
  const calloutGetMatch = pathname.match(/^\/api\/tts\/callout\/([^/]+)$/);
  if (calloutGetMatch && request.method === 'GET') {
    calloutIdRaw = decodeURIComponent(calloutGetMatch[1] ?? '');
  } else if (pathname === '/api/tts/callout' && request.method === 'POST') {
    try {
      const body = (await request.json()) as { calloutId?: unknown };
      if (typeof body?.calloutId === 'string') {
        calloutIdRaw = body.calloutId;
      }
    } catch {
      calloutIdRaw = '';
    }
  }

  if (calloutIdRaw !== null) {
    const cleanId = calloutIdRaw.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
    const spec = VOICE_CALLOUT_BY_ID.get(cleanId);
    if (!spec) {
      return Response.json(
        { ok: false, message: 'شناسه صوت نامعتبر است.' },
        { status: 400, headers: opts.corsHeaders }
      );
    }

    const cacheKey = `callout:${cleanId}`;
    const memHit = memoryAudioCache.get(cacheKey);
    if (memHit) {
      return buildAudioResponse(memHit, opts.corsHeaders);
    }

    const edgeCache = getEdgeCache();
    const edgeCacheReq =
      request.method === 'GET' ? new Request(request.url, { method: 'GET' }) : null;
    if (edgeCache && edgeCacheReq) {
      const cached = await edgeCache.match(edgeCacheReq);
      if (cached) return cached;
    }

    if (!cleanApiKey) {
      return Response.json(
        { ok: false, message: 'کلید سرویس صوت تنظیم نشده است.' },
        { status: 503, headers: opts.corsHeaders }
      );
    }

    const intensity = spec.intensity ?? 'normal';
    const deliverySuffix =
      intensity === 'shout'
        ? 'Authentic Iranian Persian accent, booming powerful masculine voice shouting loudly with intense raw excitement and dramatic vocal projection.'
        : intensity === 'hype'
          ? 'Authentic Iranian Persian accent, energetic expressive deep masculine voice with lively theatrical card-table emotion.'
          : 'Natural Iranian Persian accent, rich low-pitched baritone male voice, short punchy delivery.';

    const primaryModel =
      intensity === 'shout' ? TTS_EXPRESSIVE_MODEL : TTS_LITE_MODEL;

    const wavBytes =
      (await callGeminiTtsRest(
        cleanApiKey,
        primaryModel,
        CALLOUT_VOICE_NAME,
        spec.spokenText,
        `${spec.styleCue}. ${deliverySuffix}`
      ).catch(() => null)) ??
      (await callGeminiTtsRest(
        cleanApiKey,
        TTS_LITE_MODEL,
        CALLOUT_VOICE_NAME,
        spec.spokenText
      ).catch(() => null));

    if (!wavBytes) {
      return Response.json(
        { ok: false, message: 'خطا در تولید صوت.' },
        { status: 502, headers: opts.corsHeaders }
      );
    }

    memoryAudioCache.set(cacheKey, wavBytes);
    const audioRes = buildAudioResponse(wavBytes, opts.corsHeaders);
    if (edgeCache && edgeCacheReq) {
      try {
        await edgeCache.put(edgeCacheReq, audioRes.clone());
      } catch {
        // Non-fatal
      }
    }
    return audioRes;
  }

  return null;
}
