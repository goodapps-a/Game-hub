import {
  TUTORIAL_COACH_LINE_BY_ID,
  TUTORIAL_PREFETCH_ORDER,
} from './tutorialScenario';

export type CoachAudioSource = 'cache' | 'ai' | 'browser' | 'silent';

export interface CoachPlaybackCallbacks {
  onStart?: (source: CoachAudioSource) => void;
  onEnd?: () => void;
}

const CACHE_NAME = 'eyvan-tutorial-coach-audio-v4';
const VOICE_CACHE_VERSION = 'v4-aoede-smooth-mp3';

function getCoachVoiceUrl(lineId: string): string {
  return `/api/tutorial/coach-voice/${encodeURIComponent(lineId)}?v=${VOICE_CACHE_VERSION}`;
}

async function openAudioCache(): Promise<Cache | null> {
  if (typeof window === 'undefined' || !('caches' in window)) return null;
  try {
    return await window.caches.open(CACHE_NAME);
  } catch {
    return null;
  }
}

async function readCachedAudioBlob(lineId: string): Promise<Blob | null> {
  const cache = await openAudioCache();
  if (!cache) return null;
  try {
    const match = await cache.match(getCoachVoiceUrl(lineId));
    if (!match || !match.ok) return null;
    const blob = await match.blob();
    return blob.size > 64 ? blob : null;
  } catch {
    return null;
  }
}

async function fetchAndCacheAiAudioBlob(lineId: string): Promise<Blob | null> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return null;
  }
  const url = getCoachVoiceUrl(lineId);
  try {
    const response = await fetch(url, {
      method: 'GET',
      credentials: 'same-origin',
    });
    if (!response.ok) return null;

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('audio')) return null;

    const cloneForCache = response.clone();
    const blob = await response.blob();
    if (blob.size <= 64) return null;

    const cache = await openAudioCache();
    if (cache) {
      try {
        await cache.put(url, cloneForCache);
      } catch {
        // Ignore quota / cache-put failure
      }
    }
    return blob;
  } catch {
    return null;
  }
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
 * 3-Tier Coach Voice Engine:
 * 1. Persistent browser Cache API (plays the exact downloaded Gemini AI WAV offline & online instantly)
 * 2. Online Gemini 3.8 TTS endpoint (/api/tutorial/coach-voice/:lineId) -> saved permanently to Cache API
 * 3. Graceful Browser Web Speech API fallback (when offline without a cached WAV or server unavailable)
 */
class TutorialCoachVoiceManager {
  private muted = false;
  private activeToken = 0;
  private activeAudio: HTMLAudioElement | null = null;
  private activeObjectUrl: string | null = null;
  private memoryBlobCache = new Map<string, Blob>();
  private inflightFetches = new Map<string, Promise<Blob | null>>();
  private lastLineId: string | null = null;
  private speakingListeners = new Set<(speaking: boolean) => void>();
  private isSpeakingNow = false;

  public subscribeSpeaking(listener: (speaking: boolean) => void): () => void {
    this.speakingListeners.add(listener);
    listener(this.isSpeakingNow);
    return () => {
      this.speakingListeners.delete(listener);
    };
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

  private async resolveAiBlob(
    lineId: string
  ): Promise<{ blob: Blob; source: 'cache' | 'ai' } | null> {
    const mem = this.memoryBlobCache.get(lineId);
    if (mem) {
      return { blob: mem, source: 'cache' };
    }

    const diskCached = await readCachedAudioBlob(lineId);
    if (diskCached) {
      this.memoryBlobCache.set(lineId, diskCached);
      return { blob: diskCached, source: 'cache' };
    }

    let pending = this.inflightFetches.get(lineId);
    if (!pending) {
      pending = fetchAndCacheAiAudioBlob(lineId)
        .then((blob) => {
          if (blob) {
            this.memoryBlobCache.set(lineId, blob);
          }
          return blob;
        })
        .finally(() => {
          this.inflightFetches.delete(lineId);
        });
      this.inflightFetches.set(lineId, pending);
    }

    const fetched = await pending;
    if (fetched) {
      return { blob: fetched, source: 'ai' };
    }
    return null;
  }

  /**
   * Quietly downloads & caches upcoming lines in the background when online
   * so step transitions play instantaneously with zero loading wait.
   */
  public prefetchUpcoming(currentLineId: string, count = 2): void {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return;
    }
    const idx = TUTORIAL_PREFETCH_ORDER.indexOf(currentLineId);
    const candidates =
      idx >= 0
        ? TUTORIAL_PREFETCH_ORDER.slice(idx + 1, idx + 1 + count)
        : TUTORIAL_PREFETCH_ORDER.slice(0, count);

    for (const nextId of candidates) {
      if (this.memoryBlobCache.has(nextId) || this.inflightFetches.has(nextId)) {
        continue;
      }
      void this.resolveAiBlob(nextId).catch(() => {
        // Silent best-effort prefetch
      });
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

    // Tier 1 (Cache API) & Tier 2 (Online Gemini AI MP3 -> Cache API)
    const aiResult = await this.resolveAiBlob(lineId);
    if (myToken !== this.activeToken || this.muted) return;

    if (aiResult) {
      // Gently warm only 1 tiny upcoming MP3 clip AFTER current audio is ready (zero startup spike)
      this.prefetchUpcoming(lineId, 1);
      const played = await this.playAudioBlob(
        aiResult.blob,
        aiResult.source,
        myToken,
        callbacks
      );
      if (played) return;
    }

    if (myToken !== this.activeToken || this.muted) return;

    // Tier 3 (Offline / Error Fallback): Browser Web Speech API
    this.speakWithBrowserSynthesis(spec.displayText, myToken, callbacks);
  }

  public replayLast(callbacks?: CoachPlaybackCallbacks): void {
    if (!this.lastLineId) return;
    void this.speak(this.lastLineId, callbacks);
  }

  private playAudioBlob(
    blob: Blob,
    source: 'cache' | 'ai',
    token: number,
    callbacks?: CoachPlaybackCallbacks
  ): Promise<boolean> {
    return new Promise((resolve) => {
      if (typeof window === 'undefined' || token !== this.activeToken) {
        resolve(false);
        return;
      }

      const objectUrl = URL.createObjectURL(blob);
      const audio = new Audio(objectUrl);
      audio.preload = 'auto';
      audio.volume = 0.96;
      if (blob.type.toLowerCase().includes('wav')) {
        audio.playbackRate = 1.07;
      }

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
          callbacks?.onStart?.(source);
        })
        .catch(() => {
          cleanup();
          if (token === this.activeToken) {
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
      utterance.rate = 0.98;
      utterance.pitch = 1.05;
      const persianVoice = pickPersianBrowserVoice();
      if (persianVoice) {
        utterance.voice = persianVoice;
      }

      utterance.onstart = () => {
        if (token !== this.activeToken) return;
        this.setSpeaking(true);
        callbacks?.onStart?.('browser');
      };
      utterance.onend = () => {
        if (token !== this.activeToken) return;
        this.setSpeaking(false);
        callbacks?.onEnd?.();
      };
      utterance.onerror = () => {
        if (token !== this.activeToken) return;
        this.setSpeaking(false);
        callbacks?.onEnd?.();
      };

      window.speechSynthesis.speak(utterance);
    } catch {
      this.setSpeaking(false);
      callbacks?.onStart?.('silent');
      callbacks?.onEnd?.();
    }
  }
}

export const tutorialCoachVoice = new TutorialCoachVoiceManager();
