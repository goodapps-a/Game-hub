/**
 * Studio-mastered real acoustic playing-card foley & AAA interface audio engine.
 * - Uses genuine studio-recorded CC0 playing-card foley (Kenney Casino Audio)
 *   and refined interface chimes (Kenney Interface & Music Jingles), mastered
 *   with tight zero-latency silence trim & balanced loudness into /sfx/*.mp3.
 * - Multi-variation round-robin playback for dealing (4 real card slides) and
 *   card placement (3 real card snaps) eliminates mechanical repetition.
 * - Eagerly fetches raw MP3 ArrayBuffers in the background and decodes into
 *   Web Audio API AudioBuffers on first user gesture (zero autoplay warnings).
 */

type SfxKey =
  | 'shuffle'
  | 'deal1'
  | 'deal2'
  | 'deal3'
  | 'deal4'
  | 'select'
  | 'play1'
  | 'play2'
  | 'play3'
  | 'gather'
  | 'trump'
  | 'trickWin'
  | 'trickLoss'
  | 'handWin'
  | 'uiTap'
  | 'uiOpen'
  | 'uiWarning';

const SFX_URLS: Record<SfxKey, string> = {
  shuffle: '/sfx/card-shuffle.mp3',
  deal1: '/sfx/card-deal-1.mp3',
  deal2: '/sfx/card-deal-2.mp3',
  deal3: '/sfx/card-deal-3.mp3',
  deal4: '/sfx/card-deal-4.mp3',
  select: '/sfx/card-select.mp3',
  play1: '/sfx/card-play-1.mp3',
  play2: '/sfx/card-play-2.mp3',
  play3: '/sfx/card-play-3.mp3',
  gather: '/sfx/trick-gather.mp3',
  trump: '/sfx/trump-chosen.mp3',
  trickWin: '/sfx/trick-win.mp3',
  trickLoss: '/sfx/trick-loss.mp3',
  handWin: '/sfx/hand-win.mp3',
  uiTap: '/sfx/ui-tap.mp3',
  uiOpen: '/sfx/ui-open.mp3',
  uiWarning: '/sfx/ui-warning.mp3',
};

const DEAL_KEYS: readonly SfxKey[] = ['deal1', 'deal2', 'deal3', 'deal4'];
const PLAY_KEYS: readonly SfxKey[] = ['play1', 'play2', 'play3'];
const MASTER_SFX_GAIN = 0.22; // Balanced, non-fatiguing loudness aligned with soft ambient BGM

class HokmSoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private hasUserGesture = false;
  private rawCache = new Map<SfxKey, ArrayBuffer>();
  private rawLoading = new Map<SfxKey, Promise<ArrayBuffer | null>>();
  private buffers = new Map<SfxKey, AudioBuffer>();
  private decoding = new Map<SfxKey, Promise<AudioBuffer | null>>();
  private dealCursor = 0;
  private playCursor = 0;

  constructor() {
    if (typeof window !== 'undefined') {
      const unlock = () => {
        this.hasUserGesture = true;
        window.removeEventListener('pointerdown', unlock);
        window.removeEventListener('keydown', unlock);
        window.removeEventListener('touchstart', unlock);
        const ctx = this.ensureContext();
        if (ctx && ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
      };
      window.addEventListener('pointerdown', unlock, { passive: true });
      window.addEventListener('keydown', unlock, { passive: true });
      window.addEventListener('touchstart', unlock, { passive: true });
    }
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  /**
   * Lightly prefetch only UI tap/open sounds on the home screen (3 tiny files).
   */
  public prefetchUiOnly(): void {
    if (typeof window === 'undefined') return;
    (['uiTap', 'uiOpen', 'uiWarning'] as SfxKey[]).forEach((key) => {
      void this.fetchRaw(key);
    });
  }

  /**
   * Prefetch game SFX bytes when entering the Hokm table.
   * Returns a Promise that resolves once all SFX files are fetched into memory.
   */
  public prefetchRaw(): Promise<void> {
    if (typeof window === 'undefined') return Promise.resolve();
    return Promise.all(
      (Object.keys(SFX_URLS) as SfxKey[]).map((key) =>
        this.fetchRaw(key).catch(() => null)
      )
    ).then(() => undefined);
  }

  private async fetchRaw(key: SfxKey): Promise<ArrayBuffer | null> {
    const existing = this.rawCache.get(key);
    if (existing) return existing;

    const inflight = this.rawLoading.get(key);
    if (inflight) return inflight;

    const promise = fetch(SFX_URLS[key])
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((arr) => {
        if (arr) this.rawCache.set(key, arr);
        this.rawLoading.delete(key);
        return arr;
      })
      .catch(() => {
        this.rawLoading.delete(key);
        return null;
      });

    this.rawLoading.set(key, promise);
    return promise;
  }

  private ensureContext(): AudioContext | null {
    if (!this.hasUserGesture || typeof window === 'undefined') {
      return null;
    }
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public preloadAll(): void {
    (Object.keys(SFX_URLS) as SfxKey[]).forEach((key) => {
      void this.loadBuffer(key);
    });
  }

  private async loadBuffer(key: SfxKey): Promise<AudioBuffer | null> {
    const existing = this.buffers.get(key);
    if (existing) return existing;

    const inflight = this.decoding.get(key);
    if (inflight) return inflight;

    const ctx = this.ensureContext();
    if (!ctx) return null;

    const promise = this.fetchRaw(key)
      .then((raw) => (raw ? ctx.decodeAudioData(raw.slice(0)) : null))
      .then((decoded) => {
        if (decoded) {
          this.buffers.set(key, decoded);
        }
        this.decoding.delete(key);
        return decoded;
      })
      .catch(() => {
        this.decoding.delete(key);
        return null;
      });

    this.decoding.set(key, promise);
    return promise;
  }

  private trigger(
    key: SfxKey,
    volume = 0.72,
    pitchJitter = 0,
    baseRate = 1,
    delaySec = 0
  ): void {
    if (!this.enabled || !this.hasUserGesture) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const playDecoded = (buffer: AudioBuffer) => {
      try {
        const source = ctx.createBufferSource();
        const gain = ctx.createGain();
        source.buffer = buffer;
        const jitter =
          pitchJitter > 0 ? (Math.random() * 2 - 1) * pitchJitter : 0;
        source.playbackRate.value = Math.max(0.5, baseRate + jitter);
        gain.gain.value = Math.max(0, Math.min(1, volume * MASTER_SFX_GAIN));
        source.connect(gain);
        gain.connect(ctx.destination);
        source.start(delaySec > 0 ? ctx.currentTime + delaySec : 0);
      } catch {
        // Ignore playback edge cases
      }
    };

    const cached = this.buffers.get(key);
    if (cached) {
      playDecoded(cached);
    } else {
      void this.loadBuffer(key).then((decoded) => {
        if (decoded && this.enabled) {
          playDecoded(decoded);
        }
      });
    }
  }

  public playUiTap(): void {
    this.trigger('uiTap', 0.44, 0.025);
  }

  public playUiOpen(): void {
    this.trigger('uiOpen', 0.46, 0.02);
  }

  public playWarning(): void {
    this.trigger('uiWarning', 0.56, 0);
  }

  public playShuffle(): void {
    this.trigger('shuffle', 0.82, 0.015);
  }

  public playDealTick(): void {
    const key = DEAL_KEYS[this.dealCursor % DEAL_KEYS.length];
    this.dealCursor += 1;
    this.trigger(key, 0.68, 0.04);
  }

  public playCardSelect(): void {
    this.trigger('select', 0.54, 0.03);
  }

  public playCardSnap(): void {
    const key = PLAY_KEYS[this.playCursor % PLAY_KEYS.length];
    this.playCursor += 1;
    this.trigger(key, 0.88, 0.03);
  }

  public playTrickGather(): void {
    this.trigger('gather', 0.76, 0.02);
  }

  public playTrumpChosen(): void {
    this.trigger('trump', 0.76, 0);
  }

  /**
   * Tactile, weighty, studio-clean Trump Cut ("بریدن") impact:
   * - Clean walnut table thud (122Hz -> 44Hz sine body + 185Hz -> 64Hz warm wood resonance)
   * - Crisp real card-whip double snap transient right on contact
   * - Subtle antique-gold / Persian daf harmonic shimmer tail (ZERO harsh sawtooth buzz!)
   */
  public playTrumpCut(): void {
    if (!this.enabled || !this.hasUserGesture) return;

    // Layer 1: Crisp real playing-card snap timed right with card touchdown
    const key1 = PLAY_KEYS[this.playCursor % PLAY_KEYS.length];
    const key2 = PLAY_KEYS[(this.playCursor + 1) % PLAY_KEYS.length];
    this.playCursor += 2;
    this.trigger(key1, 0.92, 0.015, 0.88, 0.09);
    this.trigger(key2, 0.72, 0.015, 0.66, 0.125);

    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const impactAt = now + 0.095;

      // Subtle master warm limiter (gentle soft curve — zero ugly distortion)
      const master = ctx.createGain();
      master.gain.value = 0.78;
      master.connect(ctx.destination);

      // Beat 1: Quick airy wrist-flick whip before touchdown (0ms -> 95ms)
      const whipLen = Math.floor(ctx.sampleRate * 0.11);
      const whipBuf = ctx.createBuffer(1, whipLen, ctx.sampleRate);
      const whipData = whipBuf.getChannelData(0);
      for (let i = 0; i < whipLen; i++) {
        const u = i / whipLen;
        const env = Math.sin(u * Math.PI) * u;
        whipData[i] = (Math.random() * 2 - 1) * env;
      }
      const whipSrc = ctx.createBufferSource();
      whipSrc.buffer = whipBuf;
      const whipFilter = ctx.createBiquadFilter();
      whipFilter.type = 'bandpass';
      whipFilter.Q.value = 2.2;
      whipFilter.frequency.setValueAtTime(1400, now);
      whipFilter.frequency.exponentialRampToValueAtTime(420, impactAt);
      const whipGain = ctx.createGain();
      whipGain.gain.setValueAtTime(0.001, now);
      whipGain.gain.linearRampToValueAtTime(0.14, now + 0.065);
      whipGain.gain.exponentialRampToValueAtTime(0.001, impactAt + 0.01);
      whipSrc.connect(whipFilter);
      whipFilter.connect(whipGain);
      whipGain.connect(master);
      whipSrc.start(now);
      whipSrc.stop(impactAt + 0.02);

      // Beat 2: Deep, tight, clean low-end walnut table thud (122Hz -> 44Hz)
      const subOsc = ctx.createOscillator();
      const subGain = ctx.createGain();
      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(122, impactAt);
      subOsc.frequency.exponentialRampToValueAtTime(44, impactAt + 0.14);
      subOsc.frequency.exponentialRampToValueAtTime(34, impactAt + 0.32);
      subGain.gain.setValueAtTime(0.001, impactAt);
      subGain.gain.linearRampToValueAtTime(0.66, impactAt + 0.006);
      subGain.gain.exponentialRampToValueAtTime(0.18, impactAt + 0.12);
      subGain.gain.exponentialRampToValueAtTime(0.001, impactAt + 0.34);
      subOsc.connect(subGain);
      subGain.connect(master);
      subOsc.start(impactAt);
      subOsc.stop(impactAt + 0.36);

      // Warm hollow walnut cabinet knock (192Hz -> 72Hz triangle)
      const woodOsc = ctx.createOscillator();
      const woodFilter = ctx.createBiquadFilter();
      woodFilter.type = 'lowpass';
      woodFilter.frequency.setValueAtTime(420, impactAt);
      const woodGain = ctx.createGain();
      woodOsc.type = 'triangle';
      woodOsc.frequency.setValueAtTime(192, impactAt);
      woodOsc.frequency.exponentialRampToValueAtTime(72, impactAt + 0.13);
      woodGain.gain.setValueAtTime(0.001, impactAt);
      woodGain.gain.linearRampToValueAtTime(0.42, impactAt + 0.005);
      woodGain.gain.exponentialRampToValueAtTime(0.001, impactAt + 0.19);
      woodOsc.connect(woodFilter);
      woodFilter.connect(woodGain);
      woodGain.connect(master);
      woodOsc.start(impactAt);
      woodOsc.stop(impactAt + 0.21);

      // Beat 3: Short crisp tabletop crack transient (65ms — snappy, never staticky!)
      const crackLen = Math.floor(ctx.sampleRate * 0.08);
      const crackBuf = ctx.createBuffer(1, crackLen, ctx.sampleRate);
      const crackData = crackBuf.getChannelData(0);
      for (let i = 0; i < crackLen; i++) {
        const u = i / crackLen;
        const env = Math.pow(1 - u, 2.8);
        crackData[i] = (Math.random() * 2 - 1) * env;
      }
      const crackSrc = ctx.createBufferSource();
      crackSrc.buffer = crackBuf;
      const crackFilter = ctx.createBiquadFilter();
      crackFilter.type = 'bandpass';
      crackFilter.Q.value = 1.6;
      crackFilter.frequency.setValueAtTime(1150, impactAt);
      crackFilter.frequency.exponentialRampToValueAtTime(340, impactAt + 0.07);
      const crackGain = ctx.createGain();
      crackGain.gain.setValueAtTime(0.001, impactAt);
      crackGain.gain.linearRampToValueAtTime(0.32, impactAt + 0.004);
      crackGain.gain.exponentialRampToValueAtTime(0.001, impactAt + 0.075);
      crackSrc.connect(crackFilter);
      crackFilter.connect(crackGain);
      crackGain.connect(master);
      crackSrc.start(impactAt);
      crackSrc.stop(impactAt + 0.085);

      // Beat 4: Subtle warm antique-gold / Persian daf shimmer overtone (pure sines, 320ms)
      [523.25, 783.99].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, impactAt + 0.01);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.992, impactAt + 0.34);
        g.gain.setValueAtTime(0.0001, impactAt + 0.01);
        g.gain.linearRampToValueAtTime(idx === 0 ? 0.075 : 0.042, impactAt + 0.024);
        g.gain.exponentialRampToValueAtTime(0.0001, impactAt + 0.34);
        osc.connect(g);
        g.connect(master);
        osc.start(impactAt + 0.01);
        osc.stop(impactAt + 0.36);
      });
    } catch {
      // Ignore Web Audio synthesis fallback edge cases
    }
  }

  /**
   * Bright ascending crystal chime when the flying glowing light orb merges into the scoreboard pip.
   */
  public playScoreOrbLand(isMyTeam = true): void {
    if (!this.enabled || !this.hasUserGesture) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const notes = isMyTeam ? [659.25, 880, 1318.51] : [392, 329.63];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        const t0 = now + i * 0.048;
        osc.frequency.setValueAtTime(freq, t0);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(isMyTeam ? 0.14 : 0.075, t0 + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.3);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.32);
      });
    } catch {
      // Ignore Web Audio error
    }
  }

  /**
   * Unhurried, realistic 4-seat staggered card toss & felt-slide flurry when
   * players fan their remaining cards onto the table at hand end.
   */
  public playCardScatter(): void {
    if (!this.enabled || !this.hasUserGesture) return;
    // 4 staggered seat waves matching South -> East -> North -> West toss cadence
    const waves: ReadonlyArray<{ delay: number; gain: number; rate: number }> = [
      // South wave
      { delay: 0.08, gain: 0.48, rate: 0.92 },
      { delay: 0.17, gain: 0.56, rate: 0.98 },
      { delay: 0.27, gain: 0.5, rate: 1.03 },
      // East wave
      { delay: 0.36, gain: 0.46, rate: 0.9 },
      { delay: 0.46, gain: 0.54, rate: 0.96 },
      { delay: 0.56, gain: 0.48, rate: 1.02 },
      // North wave
      { delay: 0.66, gain: 0.44, rate: 0.89 },
      { delay: 0.76, gain: 0.52, rate: 0.95 },
      { delay: 0.86, gain: 0.46, rate: 1.01 },
      // West wave
      { delay: 0.96, gain: 0.46, rate: 0.91 },
      { delay: 1.07, gain: 0.54, rate: 0.97 },
      { delay: 1.18, gain: 0.44, rate: 1.04 },
    ];
    waves.forEach((w, idx) => {
      const key = DEAL_KEYS[(this.dealCursor + idx) % DEAL_KEYS.length];
      this.trigger(key, w.gain, 0.05, w.rate, w.delay);
    });
    this.dealCursor += waves.length;
  }

  private ttsBufferCache = new Map<string, AudioBuffer>();
  private ttsLoading = new Map<string, Promise<AudioBuffer | null>>();
  private activeVoiceSource: AudioBufferSourceNode | null = null;

  private async fetchTtsBuffer(calloutId: string): Promise<AudioBuffer | null> {
    const cached = this.ttsBufferCache.get(calloutId);
    if (cached) return cached;

    const inflight = this.ttsLoading.get(calloutId);
    if (inflight) return inflight;

    const ctx = this.ensureContext();
    if (!ctx) return null;

    const promise = fetch(`/api/tts/callout/${encodeURIComponent(calloutId)}`, {
      method: 'GET',
      credentials: 'same-origin',
    })
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((arr) => (arr && arr.byteLength > 64 ? ctx.decodeAudioData(arr.slice(0)) : null))
      .then((decoded) => {
        if (decoded) {
          this.ttsBufferCache.set(calloutId, decoded);
        }
        this.ttsLoading.delete(calloutId);
        return decoded;
      })
      .catch(() => {
        this.ttsLoading.delete(calloutId);
        return null;
      });

    this.ttsLoading.set(calloutId, promise);
    return promise;
  }

  /**
   * Expressive deep masculine Persian voice callout via server-side Gemini 3.8 TTS.
   * ZERO synthetic click/fanfare SFX — plays ONLY the natural spoken voice clip!
   */
  public playVoiceCallout(calloutId: string, spokenText: string): void {
    if (!this.enabled || !this.hasUserGesture) return;

    const playSpokenFallback = () => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      try {
        const synth = window.speechSynthesis;
        synth.cancel();
        const utter = new SpeechSynthesisUtterance(spokenText);
        const voices = synth.getVoices();
        const faVoice =
          voices.find((v) => v.lang.toLowerCase().startsWith('fa')) ??
          voices.find((v) => v.lang.toLowerCase().startsWith('ar'));
        if (faVoice) {
          utter.voice = faVoice;
          utter.lang = faVoice.lang;
        } else {
          utter.lang = 'fa-IR';
        }
        utter.rate = 0.96;
        utter.pitch = 0.72; // Deep masculine register fallback
        utter.volume = 0.95;
        synth.speak(utter);
      } catch {
        // Ignore SpeechSynthesis errors in restricted WebViews
      }
    };

    const ctx = this.ensureContext();
    if (!ctx) {
      playSpokenFallback();
      return;
    }

    const playDecodedVoice = (buffer: AudioBuffer) => {
      try {
        if (this.activeVoiceSource) {
          try {
            this.activeVoiceSource.stop();
          } catch {
            // Already stopped
          }
          this.activeVoiceSource = null;
        }
        const source = ctx.createBufferSource();
        const gain = ctx.createGain();
        source.buffer = buffer;
        gain.gain.value = 0.92;
        source.connect(gain);
        gain.connect(ctx.destination);
        this.activeVoiceSource = source;
        source.onended = () => {
          if (this.activeVoiceSource === source) {
            this.activeVoiceSource = null;
          }
        };
        source.start(0);
      } catch {
        playSpokenFallback();
      }
    };

    const cached = this.ttsBufferCache.get(calloutId);
    if (cached) {
      playDecodedVoice(cached);
      return;
    }

    void this.fetchTtsBuffer(calloutId).then((decoded) => {
      if (!this.enabled) return;
      if (decoded) {
        playDecodedVoice(decoded);
      } else {
        playSpokenFallback();
      }
    });
  }

  public playGameStart(): void {
    this.trigger('trump', 0.56, 0, 1.08, 0);
  }

  /**
   * Unmistakably cheerful, bright, uplifting ascending major chord when OUR team wins a trick,
   * vs a soft, subtle low muted tone when opponents take a trick.
   */
  public playTrickWin(isMyTeam: boolean): void {
    if (!this.enabled || !this.hasUserGesture) return;
    const ctx = this.ensureContext();
    if (!ctx) {
      this.trigger(isMyTeam ? 'trump' : 'trickLoss', isMyTeam ? 0.55 : 0.36, 0);
      return;
    }
    try {
      const now = ctx.currentTime;
      if (isMyTeam) {
        // Bright, triumphant ascending C-major sparkle arpeggio (C5 -> E5 -> G5 -> C6)
        const chord = [523.25, 659.25, 783.99, 1046.5];
        chord.forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const overtone = ctx.createOscillator();
          const gain = ctx.createGain();
          const t0 = now + i * 0.052;
          osc.type = 'triangle';
          overtone.type = 'sine';
          osc.frequency.setValueAtTime(freq, t0);
          overtone.frequency.setValueAtTime(freq * 2, t0);
          gain.gain.setValueAtTime(0.0001, t0);
          gain.gain.linearRampToValueAtTime(i === chord.length - 1 ? 0.14 : 0.11, t0 + 0.012);
          gain.gain.exponentialRampToValueAtTime(0.0001, t0 + (i === chord.length - 1 ? 0.42 : 0.28));

          const ovGain = ctx.createGain();
          ovGain.gain.value = 0.28;
          osc.connect(gain);
          overtone.connect(ovGain);
          ovGain.connect(gain);
          gain.connect(ctx.destination);
          osc.start(t0);
          overtone.start(t0);
          osc.stop(t0 + 0.46);
          overtone.stop(t0 + 0.46);
        });
      } else {
        // Soft, brief subdued low two-note descent for opponent trick win
        const notes = [329.63, 277.18];
        notes.forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          const t0 = now + i * 0.075;
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, t0);
          gain.gain.setValueAtTime(0.0001, t0);
          gain.gain.linearRampToValueAtTime(0.075, t0 + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.24);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(t0);
          osc.stop(t0 + 0.26);
        });
      }
    } catch {
      this.trigger(isMyTeam ? 'trump' : 'trickLoss', 0.5, 0);
    }
  }

  /**
   * Joyful celebratory fanfare when our team wins a hand (with extra sparkle on Kot),
   * or a somber muted cadence if the opponent team takes the hand.
   */
  public playHandFinish(isMyTeamWin: boolean, isSpecialKot = false): void {
    if (!this.enabled || !this.hasUserGesture) return;
    const ctx = this.ensureContext();
    if (!ctx) {
      this.trigger(isMyTeamWin ? 'handWin' : 'trickLoss', isSpecialKot ? 0.85 : 0.65, 0);
      return;
    }
    try {
      const now = ctx.currentTime;
      if (isMyTeamWin) {
        const notes = isSpecialKot
          ? [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98]
          : [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          const t0 = now + i * 0.068;
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, t0);
          gain.gain.setValueAtTime(0.0001, t0);
          gain.gain.linearRampToValueAtTime(0.15, t0 + 0.016);
          gain.gain.exponentialRampToValueAtTime(0.0001, t0 + (i === notes.length - 1 ? 0.62 : 0.34));
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(t0);
          osc.stop(t0 + 0.65);
        });
      } else {
        const notes = [392.0, 349.23, 293.66];
        notes.forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          const t0 = now + i * 0.095;
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, t0);
          gain.gain.setValueAtTime(0.0001, t0);
          gain.gain.linearRampToValueAtTime(0.095, t0 + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.35);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(t0);
          osc.stop(t0 + 0.38);
        });
      }
    } catch {
      this.trigger(isMyTeamWin ? 'handWin' : 'trickLoss', 0.65, 0);
    }
  }

  public playMatchVictory(): void {
    this.playHandFinish(true, true);
    this.trigger('handWin', 0.62, 0, 1.06, 0.22);
  }

  public playMatchDefeat(): void {
    this.trigger('trickLoss', 0.62, 0, 0.88, 0);
  }
}

export const hokmSound = new HokmSoundEngine();
