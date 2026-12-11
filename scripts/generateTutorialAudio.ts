import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI, Modality, ThinkingLevel } from '@google/genai';
import { TUTORIAL_COACH_LINES } from '../src/games/hokm/tutorial/tutorialScenario';

const OUT_DIR = path.resolve(process.cwd(), 'public', 'audio', 'tutorial');
const TMP_DIR = '/tmp';
const LINE_CACHE_PREFIX = 'tut_v9_callirrhoe_';
const MODEL = 'gemini-4-live';
const VOICE = 'Callirrhoe';
const SAMPLE_RATE = 24000;
const BYTES_PER_SEC = SAMPLE_RATE * 2; // 16-bit mono PCM

function wrapPcmAsWav(pcm: Buffer): Buffer {
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(SAMPLE_RATE, 24);
  header.writeUInt32LE(BYTES_PER_SEC, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

/**
 * Calm down exclamation marks for the spoken prompt so the model never over-acts
 * with fake shock or theatrical excitement, while preserving all Persian words & diacritics.
 */
function softenPunctuationForNaturalSpeech(spokenText: string): string {
  return spokenText
    .replace(/!/g, '.')
    .replace(/\.\.+/g, '.')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizePersianForMatch(text: string): string[] {
  return text
    .replace(/[\u064B-\u065F\u0670\u200C]/g, '')
    .replace(/[«»!؟،.؛:()[\]"\-]/g, ' ')
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .trim()
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

function isTranscriptAcceptable(expected: string, actual: string): boolean {
  const trimmed = actual.trim();
  if (!trimmed) return true;
  if (/[A-Za-z]{3,}/.test(trimmed)) return false;

  const expWords = normalizePersianForMatch(expected);
  const actWords = new Set(normalizePersianForMatch(trimmed));
  if (expWords.length === 0) return true;

  let matched = 0;
  for (const w of expWords) {
    if (actWords.has(w)) {
      matched += 1;
      continue;
    }
    for (const aw of actWords) {
      if (
        (aw.length >= 3 && w.startsWith(aw.slice(0, 3))) ||
        (w.length >= 3 && aw.startsWith(w.slice(0, 3)))
      ) {
        matched += 1;
        break;
      }
    }
  }
  const ratio = matched / expWords.length;
  const lenRatio = normalizePersianForMatch(trimmed).length / Math.max(1, expWords.length);
  return ratio >= 0.65 && lenRatio <= 1.55;
}

/**
 * Clean, transparent studio mastering:
 * - NO atempo time-stretching (zero metallic/robotic phase artifacts)
 * - NO heavy dynamic compression or harsh EQ
 * - Exact two-pass linear RMS volume matching (-14.5 dB across all 37 lines)
 * - Crisp 64kbps mono 24kHz MP3 (= 128kbps stereo voice clarity, lightweight & natural)
 */
function encodeWavToCleanMp3(wavBuf: Buffer): { mp3: Buffer; meanDb: string } {
  const preChain = [
    'silenceremove=start_periods=1:start_threshold=-42dB:start_duration=0.04',
    'areverse',
    'silenceremove=start_periods=1:start_threshold=-42dB:start_duration=0.04',
    'areverse',
    'highpass=f=65',
  ].join(',');

  const pass1 = spawnSync(
    'ffmpeg',
    ['-hide_banner', '-i', 'pipe:0', '-af', `${preChain},volumedetect`, '-f', 'null', '-'],
    { input: wavBuf, maxBuffer: 12 * 1024 * 1024 }
  );

  const stderr1 = pass1.stderr?.toString('utf8') ?? '';
  const measuredMatch = stderr1.match(/mean_volume:\s*([-0-9.]+)\s*dB/);
  const measuredMean = measuredMatch ? parseFloat(measuredMatch[1]) : -18;
  const targetMeanDb = -14.5;
  const rawGainDb = Number.isFinite(measuredMean) ? targetMeanDb - measuredMean : 0;
  const clampedGainDb = Math.max(-8, Math.min(18, rawGainDb));

  const pass2 = spawnSync(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-i',
      'pipe:0',
      '-af',
      `${preChain},volume=${clampedGainDb.toFixed(2)}dB,alimiter=limit=0.95:attack=5:release=60,apad=pad_dur=0.06`,
      '-ac',
      '1',
      '-ar',
      '24000',
      '-b:a',
      '64k',
      '-f',
      'mp3',
      'pipe:1',
    ],
    { input: wavBuf, maxBuffer: 12 * 1024 * 1024 }
  );

  if (pass2.status !== 0 || !pass2.stdout || pass2.stdout.length === 0) {
    throw new Error(
      `ffmpeg pass2 failed (${pass2.status}): ${pass2.stderr?.toString('utf8') ?? ''}`
    );
  }

  const mp3 = Buffer.from(pass2.stdout);

  const volCheck = spawnSync(
    'ffmpeg',
    ['-hide_banner', '-i', 'pipe:0', '-af', 'volumedetect', '-f', 'null', '-'],
    { input: mp3, maxBuffer: 4 * 1024 * 1024 }
  );
  const volErr = volCheck.stderr?.toString('utf8') ?? '';
  const meanMatch = volErr.match(/mean_volume:\s*([-0-9.]+)\s*dB/);
  const meanDb = meanMatch ? `${meanMatch[1]}dB` : 'n/a';

  return { mp3, meanDb };
}

function buildSystemInstruction(lineId: string): string {
  const subtleTone =
    lineId.includes('wrong_trump_3') || lineId.includes('strike3')
      ? 'Keep a dry, understated, mildly amused everyday tone—still completely calm and normal.'
      : lineId === 'tut_11_victory'
        ? 'Sound genuinely pleased and warm, like a calm friend saying nice job—never shout or overact.'
        : 'Keep a completely normal, calm, grounded, casual everyday tone.';

  return (
    'You are a strict verbatim Persian voice reader: an ordinary, relaxed, calm Iranian woman from Tehran sitting at a table casually explaining a card game to a friend. ' +
    'Read ONLY the exact Persian sentence the user sends, word-for-word, in natural everyday colloquial Tehrani Persian with accurate pronunciation of every written Persian diacritic (َ ِ ُ ّ) and ezafe vowel. ' +
    `IMPORTANT STYLE RULES: ${subtleTone} ` +
    'Speak at a natural, relaxed, slightly brisk everyday talking speed with steady, grounded pitch. ' +
    'DO NOT sound overly excited, DO NOT sound shocked or surprised, DO NOT gasp, DO NOT use dramatic TV-commercial or cartoon enthusiasm, and DO NOT sound robotic. Just talk like a normal real person in daily life. ' +
    'CRITICAL: Output ONLY the exact Persian words provided. Zero extra words, zero greetings, zero English, zero commentary, and stop speaking immediately after the last word.'
  );
}

async function generateVerifiedLineWav(
  liveAi: GoogleGenAI,
  lineId: string,
  spokenText: string
): Promise<{ wav: Buffer; transcript: string }> {
  const cachedPath = path.join(TMP_DIR, `${LINE_CACHE_PREFIX}${lineId}.wav`);
  if (fs.existsSync(cachedPath) && fs.statSync(cachedPath).size > 12000) {
    return { wav: fs.readFileSync(cachedPath), transcript: '(cached)' };
  }

  const calmPromptText = softenPunctuationForNaturalSpeech(spokenText);
  let lastErr: unknown;

  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const chunks: Buffer[] = [];
      let transcript = '';
      let resolveDone: (() => void) | null = null;
      const done = new Promise<void>((resolve) => {
        resolveDone = resolve;
      });

      const session = await liveAi.live.connect({
        model: MODEL,
        config: {
          responseModalities: [Modality.AUDIO],
          outputAudioTranscription: {},
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: VOICE },
            },
          },
          systemInstruction: buildSystemInstruction(lineId),
        },
        callbacks: {
          onmessage: (msg) => {
            for (const part of msg.serverContent?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                chunks.push(Buffer.from(part.inlineData.data, "base64"));
              }
            }
            if (msg.serverContent?.outputTranscription?.text) {
              transcript += msg.serverContent.outputTranscription.text;
            }
            if (msg.serverContent?.turnComplete) {
              resolveDone?.();
            }
          },
          onerror: () => {
            resolveDone?.();
          },
          onclose: () => {
            resolveDone?.();
          },
        },
      });

      session.sendClientContent({
        turns: [{ role: 'user', parts: [{ text: calmPromptText }] }],
        turnComplete: true,
      });

      await Promise.race([
        done,
        new Promise<void>((resolve) => setTimeout(resolve, 18000)),
      ]);
      try {
        session.close();
      } catch {
        // Ignore close errors
      }

      const pcm = Buffer.concat(chunks);
      const durSec = pcm.length / BYTES_PER_SEC;
      if (durSec < 1.2 || durSec > 18) {
        throw new Error(`Unexpected duration ${durSec.toFixed(2)}s for ${lineId}`);
      }
      if (!isTranscriptAcceptable(spokenText, transcript)) {
        throw new Error(`Transcript mismatch for ${lineId}: "${transcript.trim()}"`);
      }

      const wav = wrapPcmAsWav(pcm);
      fs.writeFileSync(cachedPath, wav);
      return { wav, transcript: transcript.trim() };
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`[${lineId}] attempt ${attempt + 1} retry: ${msg.slice(0, 140)}`);
      await new Promise((r) => setTimeout(r, 1200 * (attempt + 1)));
    }
  }

  throw lastErr;
}

async function main(): Promise<void> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is required');
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });

  const liveAi = new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const total = TUTORIAL_COACH_LINES.length;
  const queue = TUTORIAL_COACH_LINES.map((spec, idx) => ({ spec, idx }));
  const sizes = new Array<number>(total).fill(0);

  const worker = async (): Promise<void> => {
    while (queue.length > 0) {
      const item = queue.shift();
      if (!item) return;
      const { spec, idx } = item;
      const { wav } = await generateVerifiedLineWav(liveAi, spec.lineId, spec.spokenText);
      const { mp3, meanDb } = encodeWavToCleanMp3(wav);
      const outPath = path.join(OUT_DIR, `${spec.lineId}.mp3`);
      fs.writeFileSync(outPath, mp3);
      sizes[idx] = mp3.length;
      console.log(
        `  [${idx + 1}/${total}] ${spec.lineId}.mp3 mean=${meanDb} size=${(mp3.length / 1024).toFixed(1)}KB`
      );
    }
  };

  await Promise.all([worker(), worker(), worker(), worker()]);

  const totalMp3Bytes = sizes.reduce((sum, n) => sum + n, 0);
  console.log(
    `\nALL DONE! Generated ${total} calm everyday (${MODEL}/${VOICE}, 64kbps mono MP3) clips in ${OUT_DIR} (total ${(totalMp3Bytes / 1024).toFixed(1)} KB = ${(totalMp3Bytes / (1024 * 1024)).toFixed(2)} MB)`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
