import {
  TUTORIAL_ALL_AUDIO_LINE_IDS,
  TUTORIAL_COACH_LINE_BY_ID,
} from './tutorialScenario';

export type CoachAudioSource = 'cache' | 'static' | 'browser' | 'silent';

export interface CoachPlaybackCallbacks {
  onStart?: (source: CoachAudioSource) => void;
  onEnd?: () => void;
}

const CACHE_PREFIX = 'eyvan-tutorial-coach-static-';
const CACHE_NAME = `${CACHE_PREFIX}v8`;
const STATIC_AUDIO_VERSION = 'v8-callirrhoe-64k';

let cleanedOldCaches = false;

export function getStaticTutorialAudioUrl(lineId: string): string {
  return `/audio/tutorial/${encodeURIComponent(lineId)}.mp3?v=${STATIC_AUDIO_VERSION}`;
}

async function openAudioCache(): Promise<Cache | null> {
  if (typeof window === 'undefined' || !('caches' in window)) return null;
  try {
    if (!cleanedOldCaches) {
      cleanedOldCaches = true;
      window.caches
        .keys()
        .then((keys) =>
          Promise.all(
            keys
              .filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME)
              .map((k) => window.caches.delete(k).catch(() => false))
          )
        )
        .catch(() => {});
    }
    return await window.caches.open(CACHE_NAME);
  } catch {
    return null;
  }
}

async function readCachedAudioBytes(lineId: string): Promise<ArrayBuffer | null> {
  const cache = await openAudioCache();
  if (!cache) return null;
  try {
    const match = await cache.match(getStaticTutorialAudioUrl(lineId));
    if (!match || !match.ok) return null;
    const buf = await match.arrayBuffer();
    return buf.byteLength > 64 ? buf : null;
  } catch {
    return null;
  }
}

async function fetchAndCacheStaticAudioBytes(
  lineId: string,
  signal?: AbortSignal
): Promise<ArrayBuffer | null> {
  const url = getStaticTutorialAudioUrl(lineId);

  for (let attempt = 0; attempt < 2; attempt++) {
    if (signal?.aborted) return null;
    try {
      const response = await fetch(url, {
        method: 'GET',
        credentials: 'same-origin',
        cache: 'force-cache',
        signal,
      });
      if (!response.ok) {
        if (attempt === 0) {
          await new Promise((r) => window.setTimeout(r, 280));
          continue;
        }
        return null;
      }

      const contentType = (response.headers.get('content-type') || '').toLowerCase();
      if (
        contentType &&
        !contentType.includes('audio') &&
        !contentType.includes('octet-stream')
      ) {
        return null;
      }

      const cloneForCache = response.clone();
      const buf = await response.arrayBuffer();
      if (buf.byteLength <= 64) {
        if (attempt === 0) {
          await new Promise((r) => window.setTimeout(r, 280));
          continue;
        }
        return null;
      }

      const cache = await openAudioCache();
      if (cache) {
        try {
          await cache.put(url, cloneForCache);
        } catch {
          // Ignore quota / cache-put failure
        }
      }
      return buf;
    } catch {
      if (signal?.aborted) return null;
      if (attempt === 0) {
        await new Promise((r) => window.setTimeout(r, 280));
      }
    }
  }
  return null;
}

function pickPersianBrowserVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return null;
  }
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  const exactFa = voices.find((v) => v.lang.toLowerCase().startsWith('fa'));
  if (exactFa) return exactFa;
  const persianNamed = voices.find((v) => /persian|farsi|iran/i.test(v.name));
  return persianNamed ?? null;
}

/**
 * Zero-API Static Coach Voice Engine with Real-Time Voice-Amplitude Metering:
 * 1. In-memory ArrayBuffer & Cache API storage (zero network calls once preloaded!)
 * 2. Bundled uniform-loudness compressed static MP3 clips (`/audio/tutorial/<lineId>.mp3`)
 * 3. Web Audio API playback (`AudioBufferSourceNode -> AnalyserNode -> GainNode`) driving a
 *    real 60fps RMS amplitude stream (`subscribeVoiceLevel`) so Parvin's profile ring
 *    moves organically in sync with her actual voice waveform.
 * 4. Seamless `HTMLAudioElement` & Browser Web Speech fallback if Web Audio is unavailable.
 */
class TutorialCoachVoiceManager {
  private muted = false;
  private activeToken = 0;
  private audioCtx: AudioContext | null = null;
  private activeSource: AudioBufferSourceNode | null = null;
  private activeAnalyser: AnalyserNode | null = null;
  private activeAudio: HTMLAudioElement | null = null;
  private activeObjectUrl: string | null = null;
  private meterRafId: number | null = null;
  private smoothedLevel = 0;

  private memoryByteCache = new Map<string, ArrayBuffer>();
  private decodedBufferCache = new Map<string, AudioBuffer>();
  private inflightFetches = new Map<string, Promise<ArrayBuffer | null>>();

  private lastLineId: string | null = null;
  private speakingListeners = new Set<(speaking: boolean) => void>();
  private voiceLevelListeners = new Set<(level: number) => void>();
  private isSpeakingNow = false;

  constructor() {
    if (typeof window !== 'undefined') {
      const unlock = () => {
        this.unlockAudio();
      };
      window.addEventListener('pointerdown', unlock, { passive: true });
      window.addEventListener('touchstart', unlock, { passive: true });
      window.addEventListener('keydown', unlock, { passive: true });
    }
  }

  private ensureAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioCtx) {
      const AudioCtxCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtxCtor) return null;
      try {
        this.audioCtx = new AudioCtxCtor();
      } catch {
        return null;
      }
    }
    return this.audioCtx;
  }

  public unlockAudio(): void {
    const ctx = this.ensureAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  public subscribeSpeaking(listener: (speaking: boolean) => void): () => void {
    this.speakingListeners.add(listener);
    listener(this.isSpeakingNow);
    return () => {
      this.speakingListeners.delete(listener);
    };
  }

  /**
   * Subscribe to real-time 0..1 smoothed voice amplitude while Coach Parvin speaks.
   * Emits 0 immediately when playback stops.
   */
  public subscribeVoiceLevel(listener: (level: number) => void): () => void {
    this.voiceLevelListeners.add(listener);
    listener(this.smoothedLevel);
    return () => {
      this.voiceLevelListeners.delete(listener);
    };
  }

  private emitVoiceLevel(level: number): void {
    const clamped = Math.max(0, Math.min(1, level));
    this.smoothedLevel = clamped;
    this.voiceLevelListeners.forEach((fn) => fn(clamped));
  }

  private stopVoiceMeter(): void {
    if (this.meterRafId !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(this.meterRafId);
      this.meterRafId = null;
    }
    this.activeAnalyser = null;
    if (this.smoothedLevel !== 0) {
      this.emitVoiceLevel(0);
    }
  }

  private startAnalyserMeter(analyser: AnalyserNode, token: number): void {
    this.stopVoiceMeter();
    if (typeof window === 'undefined') return;
    this.activeAnalyser = analyser;
    const sampleBuf = new Uint8Array(analyser.fftSize);
    let smooth = 0;

    const tick = () => {
      if (token !== this.activeToken || this.activeAnalyser !== analyser) {
        return;
      }
      analyser.getByteTimeDomainData(sampleBuf);
      let sumSq = 0;
      for (let i = 0; i < sampleBuf.length; i++) {
        const centered = (sampleBuf[i] - 128) / 128;
        sumSq += centered * centered;
      }
      const rms = Math.sqrt(sumSq / sampleBuf.length);
      // Map normalized voice RMS into a smooth, natural 0..1 curve without abrupt jumps
      const norm = Math.max(0, Math.min(1, (rms - 0.015) * 3.5));
      const curved = norm > 0 ? Math.pow(norm, 0.85) : 0;
      // Gentle attack & velvet release so Parvin's ring glides smoothly with every phrase
      const alpha = curved > smooth ? 0.18 : 0.085;
      smooth = smooth + (curved - smooth) * alpha;
      this.emitVoiceLevel(smooth < 0.01 ? 0 : smooth);
      this.meterRafId = window.requestAnimationFrame(tick);
    };

    this.meterRafId = window.requestAnimationFrame(tick);
  }

  /**
   * Expressive organic cadence fallback only when Web Audio AnalyserNode cannot attach
   * (e.g., locked AudioContext on HTMLAudioElement or browser speechSynthesis fallback).
   */
  private startFallbackCadenceMeter(token: number): void {
    this.stopVoiceMeter();
    if (typeof window === 'undefined') return;
    const t0 = performance.now();

    const tick = (now: number) => {
      if (token !== this.activeToken) return;
      const elapsedSec = (now - t0) / 1000;
      const wave =
        0.42 +
        0.26 * Math.sin(elapsedSec * 14.5) +
        0.18 * Math.sin(elapsedSec * 23.1 + 0.9) +
        0.14 * Math.sin(elapsedSec * 6.2);
      this.emitVoiceLevel(Math.max(0.08, Math.min(0.95, wave)));
      this.meterRafId = window.requestAnimationFrame(tick);
    };

    this.meterRafId = window.requestAnimationFrame(tick);
  }

  private setSpeaking(next: boolean): void {
    if (this.isSpeakingNow === next) return;
    this.isSpeakingNow = next;
    this.speakingListeners.forEach((fn) => fn(next));
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.stop();
    }
  }

  public stop(): void {
    this.activeToken += 1;
    this.stopVoiceMeter();

    if (this.activeSource) {
      try {
        this.activeSource.onended = null;
        this.activeSource.stop();
        this.activeSource.disconnect();
      } catch {
        // Ignore already-stopped source errors
      }
      this.activeSource = null;
    }

    if (this.activeAudio) {
      try {
        this.activeAudio.pause();
        this.activeAudio.src = '';
      } catch {
        // Ignore media teardown errors
      }
      this.activeAudio = null;
    }

    if (this.activeObjectUrl) {
      try {
        URL.revokeObjectURL(this.activeObjectUrl);
      } catch {
        // Ignore
      }
      this.activeObjectUrl = null;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
    this.setSpeaking(false);
  }

  private async resolveStaticBytes(
    lineId: string,
    signal?: AbortSignal
  ): Promise<{ bytes: ArrayBuffer; source: 'cache' | 'static' } | null> {
    const mem = this.memoryByteCache.get(lineId);
    if (mem) {
      return { bytes: mem, source: 'cache' };
    }

    const diskCached = await readCachedAudioBytes(lineId);
    if (diskCached) {
      this.memoryByteCache.set(lineId, diskCached);
      return { bytes: diskCached, source: 'cache' };
    }

    let pending = this.inflightFetches.get(lineId);
    if (!pending) {
      pending = fetchAndCacheStaticAudioBytes(lineId, signal)
        .then((bytes) => {
          if (bytes) {
            this.memoryByteCache.set(lineId, bytes);
          }
          return bytes;
        })
        .finally(() => {
          this.inflightFetches.delete(lineId);
        });
      this.inflightFetches.set(lineId, pending);
    }

    const fetched = await pending;
    if (fetched) {
      return { bytes: fetched, source: 'static' };
    }
    return null;
  }

  /**
   * Downloads and caches ALL bundled static tutorial MP3 files into both Cache API and memory
   * up front while reporting exact real 0..100 progress for the fullscreen preloader.
   * Zero network downloads occur after this resolves!
   */
  public async preloadAllTutorialAudio(
    onProgress?: (percent: number, loaded: number, total: number) => void,
    signal?: AbortSignal
  ): Promise<void> {
    const lineIds = TUTORIAL_ALL_AUDIO_LINE_IDS;
    const total = lineIds.length;
    if (total === 0) {
      onProgress?.(100, 0, 0);
      return;
    }

    let loaded = 0;
    onProgress?.(0, 0, total);

    const queue = [...lineIds];
    const concurrency = 6;

    const worker = async (): Promise<void> => {
      while (queue.length > 0) {
        if (signal?.aborted) return;
        const nextId = queue.shift();
        if (!nextId) return;
        try {
          await this.resolveStaticBytes(nextId, signal);
        } catch {
          // Best-effort preload; individual failures fall back gracefully
        }
        if (signal?.aborted) return;
        loaded += 1;
        const pct = Math.min(100, Math.round((loaded / total) * 100));
        onProgress?.(pct, loaded, total);
      }
    };

    await Promise.all(
      Array.from({ length: Math.min(concurrency, total) }, () => worker())
    );
    if (!signal?.aborted) {
      onProgress?.(100, total, total);
    }
  }

  public async speak(
    lineId: string,
    callbacks?: CoachPlaybackCallbacks
  ): Promise<void> {
    this.lastLineId = lineId;
    this.stop();
    const myToken = this.activeToken;

    const spec = TUTORIAL_COACH_LINE_BY_ID.get(lineId);
    if (!spec) {
      callbacks?.onEnd?.();
      return;
    }

    if (this.muted) {
      callbacks?.onStart?.('silent');
      callbacks?.onEnd?.();
      return;
    }

    const result = await this.resolveStaticBytes(lineId);
    if (myToken !== this.activeToken || this.muted) return;

    if (result) {
      // Primary path: Web Audio API with live AnalyserNode RMS voice-level reactivity
      const playedWebAudio = await this.playViaWebAudio(
        lineId,
        result.bytes,
        result.source,
        myToken,
        callbacks
      );
      if (playedWebAudio) return;

      if (myToken !== this.activeToken || this.muted) return;

      // Secondary path: HTMLAudioElement from in-memory bytes (still zero network calls!)
      const playedHtmlAudio = await this.playViaHtmlAudio(
        result.bytes,
        result.source,
        myToken,
        callbacks
      );
      if (playedHtmlAudio) return;
    }

    if (myToken !== this.activeToken || this.muted) return;

    // Graceful offline/error fallback
    this.speakWithBrowserSynthesis(spec.displayText, myToken, callbacks);
  }

  public replayLast(callbacks?: CoachPlaybackCallbacks): void {
    if (!this.lastLineId) return;
    void this.speak(this.lastLineId, callbacks);
  }

  private async playViaWebAudio(
    lineId: string,
    rawBytes: ArrayBuffer,
    source: 'cache' | 'static',
    token: number,
    callbacks?: CoachPlaybackCallbacks
  ): Promise<boolean> {
    const ctx = this.ensureAudioContext();
    if (!ctx) return false;

    try {
      if (ctx.state === 'suspended') {
        await Promise.race([
          ctx.resume(),
          new Promise<void>((resolve) => window.setTimeout(resolve, 180)),
        ]);
      }
      if (ctx.state !== 'running' || token !== this.activeToken) {
        return false;
      }

      let audioBuffer = this.decodedBufferCache.get(lineId);
      if (!audioBuffer) {
        // Clone ArrayBuffer because decodeAudioData detaches its input buffer
        audioBuffer = await ctx.decodeAudioData(rawBytes.slice(0));
        this.decodedBufferCache.set(lineId, audioBuffer);
      }

      if (token !== this.activeToken || this.muted) {
        return false;
      }

      return await new Promise<boolean>((resolve) => {
        const bufferSource = ctx.createBufferSource();
        bufferSource.buffer = audioBuffer;

        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.62;

        const gainNode = ctx.createGain();
        gainNode.gain.value = 1.0;

        bufferSource.connect(analyser);
        analyser.connect(gainNode);
        gainNode.connect(ctx.destination);

        this.activeSource = bufferSource;

        let settled = false;
        bufferSource.onended = () => {
          try {
            bufferSource.disconnect();
            analyser.disconnect();
            gainNode.disconnect();
          } catch {
            // Ignore teardown errors
          }
          if (this.activeSource === bufferSource) {
            this.activeSource = null;
          }
          if (token === this.activeToken) {
            this.stopVoiceMeter();
            this.setSpeaking(false);
            callbacks?.onEnd?.();
          }
          if (!settled) {
            settled = true;
            resolve(true);
          }
        };

        this.setSpeaking(true);
        this.startAnalyserMeter(analyser, token);
        callbacks?.onStart?.(source);
        bufferSource.start(0);
      });
    } catch {
      return false;
    }
  }

  private playViaHtmlAudio(
    rawBytes: ArrayBuffer,
    source: 'cache' | 'static',
    token: number,
    callbacks?: CoachPlaybackCallbacks
  ): Promise<boolean> {
    return new Promise((resolve) => {
      if (typeof window === 'undefined' || token !== this.activeToken) {
        resolve(false);
        return;
      }

      const blob = new Blob([rawBytes], { type: 'audio/mpeg' });
      const objectUrl = URL.createObjectURL(blob);
      const audio = new Audio(objectUrl);
      audio.preload = 'auto';
      audio.volume = 0.98;

      this.activeObjectUrl = objectUrl;
      this.activeAudio = audio;

      let settled = false;
      const cleanup = () => {
        if (this.activeAudio === audio) {
          this.activeAudio = null;
        }
        if (this.activeObjectUrl === objectUrl) {
          this.activeObjectUrl = null;
        }
        try {
          URL.revokeObjectURL(objectUrl);
        } catch {
          // Ignore
        }
      };

      audio.onended = () => {
        cleanup();
        if (token === this.activeToken) {
          this.stopVoiceMeter();
          this.setSpeaking(false);
          callbacks?.onEnd?.();
        }
        if (!settled) {
          settled = true;
          resolve(true);
        }
      };

      audio.onerror = () => {
        cleanup();
        if (token === this.activeToken) {
          this.stopVoiceMeter();
          this.setSpeaking(false);
        }
        if (!settled) {
          settled = true;
          resolve(false);
        }
      };

      void audio
        .play()
        .then(() => {
          if (token !== this.activeToken) {
            audio.pause();
            cleanup();
            if (!settled) {
              settled = true;
              resolve(false);
            }
            return;
          }
          this.setSpeaking(true);
          this.startFallbackCadenceMeter(token);
          callbacks?.onStart?.(source);
        })
        .catch(() => {
          cleanup();
          if (token === this.activeToken) {
            this.stopVoiceMeter();
            this.setSpeaking(false);
          }
          if (!settled) {
            settled = true;
            resolve(false);
          }
        });
    });
  }

  private speakWithBrowserSynthesis(
    text: string,
    token: number,
    callbacks?: CoachPlaybackCallbacks
  ): void {
    if (
      typeof window === 'undefined' ||
      !('speechSynthesis' in window) ||
      typeof SpeechSynthesisUtterance === 'undefined'
    ) {
      callbacks?.onStart?.('silent');
      callbacks?.onEnd?.();
      return;
    }

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'fa-IR';
      utterance.rate = 1.02;
      utterance.pitch = 1.04;
      const persianVoice = pickPersianBrowserVoice();
      if (persianVoice) {
        utterance.voice = persianVoice;
      }

      utterance.onstart = () => {
        if (token !== this.activeToken) return;
        this.setSpeaking(true);
        this.startFallbackCadenceMeter(token);
        callbacks?.onStart?.('browser');
      };
      utterance.onend = () => {
        if (token !== this.activeToken) return;
        this.stopVoiceMeter();
        this.setSpeaking(false);
        callbacks?.onEnd?.();
      };
      utterance.onerror = () => {
        if (token !== this.activeToken) return;
        this.stopVoiceMeter();
        this.setSpeaking(false);
        callbacks?.onEnd?.();
      };

      window.speechSynthesis.speak(utterance);
    } catch {
      this.stopVoiceMeter();
      this.setSpeaking(false);
      callbacks?.onStart?.('silent');
      callbacks?.onEnd?.();
    }
  }
}

export const tutorialCoachVoice = new TutorialCoachVoiceManager();
