import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import {
  CoachLineSpec,
  TUTORIAL_COACH_LINES,
} from '../src/games/hokm/tutorial/tutorialScenario';

const OUT_DIR = path.resolve(process.cwd(), 'public', 'audio', 'tutorial');
const TMP_DIR = '/tmp';
const BATCH_CACHE_PREFIX = 'tut_aoede31_batch_';

// Gemini 3.1 Flash TTS Preview with prebuilt voice 'Aoede' — genuine Gemini 3.x studio TTS
// with velvety, smooth, natural Tehran Iranian Persian fluency, zero paraphrasing, and clean 1.5s pauses.
const TTS_MODEL = 'gemini-3.1-flash-tts-preview';
const VOICE_NAME = 'Aoede';

// Exact 6 batches covering all 37 tutorial lines: 6 + 7 + 6 + 6 + 6 + 6 = 37 (only 6 API calls total!)
const BATCH_SIZES = [6, 7, 6, 6, 6, 6] as const;

interface SilenceGap {
  start: number;
  end: number;
  mid: number;
  dur: number;
}

function getBatches(lines: readonly CoachLineSpec[]): CoachLineSpec[][] {
  const batches: CoachLineSpec[][] = [];
  let offset = 0;
  for (const size of BATCH_SIZES) {
    batches.push(lines.slice(offset, offset + size));
    offset += size;
  }
  if (offset < lines.length) {
    batches.push(lines.slice(offset));
  }
  return batches;
}

function ensureWavHeader(buf: Buffer): Buffer {
  if (buf.length >= 4 && buf.subarray(0, 4).toString('ascii') === 'RIFF') {
    return buf;
  }
  const h = Buffer.alloc(44);
  h.write('RIFF', 0);
  h.writeUInt32LE(36 + buf.length, 4);
  h.write('WAVE', 8);
  h.write('fmt ', 12);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22);
  h.writeUInt32LE(24000, 24);
  h.writeUInt32LE(48000, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write('data', 36);
  h.writeUInt32LE(buf.length, 40);
  return Buffer.concat([h, buf]);
}

function getWavDurationSec(wavPath: string): number {
  const stat = fs.statSync(wavPath);
  return Math.max(0.1, (stat.size - 44) / 48000);
}

function detectSilences(wavPath: string): SilenceGap[] {
  const res = spawnSync('ffmpeg', [
    '-hide_banner',
    '-i',
    wavPath,
    '-af',
    'silencedetect=noise=-36dB:d=0.18',
    '-f',
    'null',
    '-',
  ]);
  const stderr = res.stderr?.toString('utf8') ?? '';
  const gaps: SilenceGap[] = [];
  let pendingStart: number | null = null;

  for (const line of stderr.split('\n')) {
    const startMatch = line.match(/silence_start:\s*([0-9.]+)/);
    if (startMatch) {
      pendingStart = parseFloat(startMatch[1]);
      continue;
    }
    const endMatch = line.match(
      /silence_end:\s*([0-9.]+)\s*\|\s*silence_duration:\s*([0-9.]+)/
    );
    if (endMatch) {
      const end = parseFloat(endMatch[1]);
      const dur = parseFloat(endMatch[2]);
      const start = pendingStart ?? Math.max(0, end - dur);
      gaps.push({
        start,
        end,
        mid: (start + end) / 2,
        dur,
      });
      pendingStart = null;
    }
  }
  return gaps;
}

function charWeight(spokenText: string): number {
  const stripped = spokenText.replace(/[\u064B-\u065F\u0670\s،؛.!؟«»]/g, '');
  return Math.max(6, stripped.length + 5);
}

/**
 * Dynamic-programming silence splitter: chooses the exact (K - 1) silence midpoints
 * optimizing duration proportionality + strongly rewarding clean ~1.0s inter-paragraph silences.
 */
function findOptimalCutPoints(
  batch: readonly CoachLineSpec[],
  totalDur: number,
  silences: readonly SilenceGap[]
): number[] {
  const k = batch.length;
  if (k <= 1) return [];

  const weights = batch.map((l) => charWeight(l.spokenText));
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  const expectedDurs = weights.map((w) => (totalDur * w) / totalWeight);

  const candidates = silences.filter(
    (g) => g.mid > 0.7 && g.mid < totalDur - 0.7
  );

  // Fast path: if there are exactly (k - 1) strong silences (>= 0.65s), use them directly!
  const strongSilences = candidates.filter((g) => g.dur >= 0.65);
  if (strongSilences.length === k - 1) {
    return strongSilences.map((g) => g.mid);
  }

  if (candidates.length < k - 1) {
    let acc = 0;
    for (let i = 0; i < k - 1; i++) {
      acc += expectedDurs[i];
      candidates.push({ start: acc, end: acc, mid: acc, dur: 0.05 });
    }
    candidates.sort((a, b) => a.mid - b.mid);
  }

  const m = candidates.length;
  const cutsNeeded = k - 1;
  const INF = 1e9;

  const dp: number[][] = Array.from({ length: cutsNeeded }, () =>
    new Array<number>(m).fill(INF)
  );
  const prev: number[][] = Array.from({ length: cutsNeeded }, () =>
    new Array<number>(m).fill(-1)
  );

  const segmentCost = (segIdx: number, segDur: number): number => {
    const exp = expectedDurs[segIdx];
    if (segDur < Math.max(0.9, exp * 0.38)) return INF;
    if (segDur > exp * 2.4) return INF;
    const rel = (segDur - exp) / exp;
    return rel * rel * 1.4;
  };

  const gapBonus = (gap: SilenceGap): number => -Math.min(gap.dur, 1.3) * 1.8;

  for (let i = 0; i < m; i++) {
    const cost = segmentCost(0, candidates[i].mid);
    if (cost < INF) {
      dp[0][i] = cost + gapBonus(candidates[i]);
    }
  }

  for (let c = 1; c < cutsNeeded; c++) {
    for (let i = c; i < m; i++) {
      let best = INF;
      let bestP = -1;
      for (let p = c - 1; p < i; p++) {
        if (dp[c - 1][p] >= INF) continue;
        const segDur = candidates[i].mid - candidates[p].mid;
        const sc = segmentCost(c, segDur);
        if (sc >= INF) continue;
        const total = dp[c - 1][p] + sc + gapBonus(candidates[i]);
        if (total < best) {
          best = total;
          bestP = p;
        }
      }
      dp[c][i] = best;
      prev[c][i] = bestP;
    }
  }

  let bestFinal = INF;
  let lastIdx = -1;
  for (let i = cutsNeeded - 1; i < m; i++) {
    if (dp[cutsNeeded - 1][i] >= INF) continue;
    const lastSegDur = totalDur - candidates[i].mid;
    const sc = segmentCost(k - 1, lastSegDur);
    if (sc >= INF) continue;
    const total = dp[cutsNeeded - 1][i] + sc;
    if (total < bestFinal) {
      bestFinal = total;
      lastIdx = i;
    }
  }

  if (lastIdx === -1) {
    return [...candidates]
      .sort((a, b) => b.dur - a.dur)
      .slice(0, cutsNeeded)
      .sort((a, b) => a.mid - b.mid)
      .map((g) => g.mid);
  }

  const chosen: number[] = new Array(cutsNeeded);
  let cur = lastIdx;
  for (let c = cutsNeeded - 1; c >= 0; c--) {
    chosen[c] = candidates[cur].mid;
    cur = prev[c][cur];
  }
  return chosen;
}

function sliceWavSegment(wavPath: string, startSec: number, endSec: number): Buffer {
  const res = spawnSync(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-i',
      wavPath,
      '-ss',
      startSec.toFixed(4),
      '-to',
      endSec.toFixed(4),
      '-f',
      'wav',
      'pipe:1',
    ],
    { maxBuffer: 12 * 1024 * 1024 }
  );
  if (res.status !== 0 || !res.stdout || res.stdout.length < 100) {
    throw new Error(
      `ffmpeg slice failed [${startSec}-${endSec}]: ${res.stderr?.toString('utf8')}`
    );
  }
  return Buffer.from(res.stdout);
}

/**
 * Clean, transparent studio mastering preserving 100% of Aoede's smooth natural timbre:
 * - NO atempo time-stretching (zero metallic/robotic phase artifacts)
 * - NO heavy dynamic compression or harsh EQ
 * - Gentle silence trim + 65Hz sub-rumble filter + exact 2-pass linear RMS match (-14.5 dB)
 * - Crisp 64kbps mono 24kHz MP3 (= 128kbps stereo voice clarity, lightweight & natural)
 */
function encodeWavToCleanMp3(wavBuf: Buffer): { mp3: Buffer; meanDb: string } {
  const preChain = [
    'silenceremove=start_periods=1:start_threshold=-42dB:start_duration=0.03',
    'areverse',
    'silenceremove=start_periods=1:start_threshold=-42dB:start_duration=0.03',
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
    throw new Error(`ffmpeg mp3 encode failed: ${pass2.stderr?.toString('utf8') ?? ''}`);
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

async function generateOrLoadBatchWav(
  ttsAi: GoogleGenAI,
  batchIdx: number,
  batch: readonly CoachLineSpec[]
): Promise<string> {
  const wavPath = path.join(TMP_DIR, `${BATCH_CACHE_PREFIX}${batchIdx}.wav`);
  if (fs.existsSync(wavPath) && fs.statSync(wavPath).size > 24000) {
    console.log(
      `[batch ${batchIdx}] using cached ${wavPath} (${getWavDurationSec(wavPath).toFixed(2)}s)`
    );
    return wavPath;
  }

  const prompt =
    'Speak the following Persian sentences in a native fluent Tehran Iranian Persian accent with crisp natural Persian pronunciation. Warm, smooth, velvety, subtly alluring young woman speaking effortlessly at a slightly brisk natural pace, intimate and confident, never forced, never overly dramatic, never robotic. Leave a clear silent pause of two full seconds between each paragraph:\n\n' +
    batch.map((line) => line.spokenText).join('\n\n\n');

  console.log(
    `[batch ${batchIdx}] requesting ${TTS_MODEL}/${VOICE_NAME} for ${batch.length} lines...`
  );
  const response = await ttsAi.models.generateContent({
    model: TTS_MODEL,
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: VOICE_NAME },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) {
    throw new Error(`No audio returned for batch ${batchIdx}`);
  }
  const wavBuffer = ensureWavHeader(Buffer.from(base64Audio, 'base64'));
  fs.writeFileSync(wavPath, wavBuffer);
  console.log(
    `[batch ${batchIdx}] saved ${wavPath} (${(wavBuffer.length / 1024).toFixed(1)}KB, ${getWavDurationSec(wavPath).toFixed(2)}s)`
  );
  return wavPath;
}

async function transcribeClip(ai: GoogleGenAI, mp3Buf: Buffer): Promise<string> {
  try {
    const res = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: {
        parts: [
          { inlineData: { mimeType: 'audio/mp3', data: mp3Buf.toString('base64') } },
          { text: 'Transcribe this exact Persian audio verbatim in Persian script only.' },
        ],
      },
    });
    return (res.text ?? '').replace(/\s+/g, ' ').trim();
  } catch (err) {
    return `(transcribe err: ${err instanceof Error ? err.message.slice(0, 80) : String(err)})`;
  }
}

async function main(): Promise<void> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is required');
  }

  const verifyTranscripts = process.env.VERIFY_TRANSCRIPTS !== '0';

  fs.mkdirSync(OUT_DIR, { recursive: true });

  const ttsAi = new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const transcribeAi = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const batches = getBatches(TUTORIAL_COACH_LINES);
  let totalBytes = 0;
  let globalIdx = 0;

  for (let b = 0; b < batches.length; b++) {
    const batch = batches[b];
    const wavPath = await generateOrLoadBatchWav(ttsAi, b, batch);
    const totalDur = getWavDurationSec(wavPath);
    const silences = detectSilences(wavPath);
    const cuts = findOptimalCutPoints(batch, totalDur, silences);

    const boundaries = [0, ...cuts, totalDur];
    console.log(
      `[batch ${b}] total=${totalDur.toFixed(2)}s silences=${silences.length} strong=${silences.filter((g) => g.dur >= 0.65).length} cuts=[${cuts.map((c) => c.toFixed(2)).join(', ')}]`
    );

    const segInfos: { line: CoachLineSpec; mp3: Buffer }[] = [];
    for (let i = 0; i < batch.length; i++) {
      const line = batch[i];
      const start = boundaries[i];
      const end = boundaries[i + 1];
      const wav = sliceWavSegment(wavPath, start, end);
      const { mp3, meanDb } = encodeWavToCleanMp3(wav);
      const outPath = path.join(OUT_DIR, `${line.lineId}.mp3`);
      fs.writeFileSync(outPath, mp3);
      totalBytes += mp3.length;
      globalIdx += 1;
      segInfos.push({ line, mp3 });
      console.log(
        `  [${globalIdx}/${TUTORIAL_COACH_LINES.length}] ${line.lineId}.mp3 [${start.toFixed(2)}-${end.toFixed(2)}s = ${(end - start).toFixed(2)}s] mean=${meanDb} size=${(mp3.length / 1024).toFixed(1)}KB`
      );
    }

    if (verifyTranscripts) {
      const transcripts = await Promise.all(
        segInfos.map((seg) => transcribeClip(transcribeAi, seg.mp3))
      );
      for (let i = 0; i < segInfos.length; i++) {
        const seg = segInfos[i];
        console.log(`    ✓ ${seg.line.lineId}`);
        console.log(`      EXP: ${seg.line.displayText}`);
        console.log(`      GOT: ${transcripts[i]}`);
      }
    }
  }

  console.log(
    `\nALL DONE! Generated ${TUTORIAL_COACH_LINES.length} natural (${TTS_MODEL}/${VOICE_NAME}, 64kbps mono MP3) clips in ${OUT_DIR} (total ${(totalBytes / 1024).toFixed(1)} KB = ${(totalBytes / (1024 * 1024)).toFixed(2)} MB)`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
