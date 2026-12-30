/**
 * 以 Web Audio API 程式合成的環境音與音效（無外部音檔、無版權問題）。
 * - 背景 lo-fi 環境音：需使用者點「開啟聲音」才啟用（符合瀏覽器自動播放政策）。
 * - 事件音效：貓叫／狗叫／水聲由互動手勢觸發，即使背景音關閉也會短促播放（不啟動背景音樂）。
 * - 頁面隱藏／離開 (pauseForHide) 會自動停止所有聲音，回來 (resumeFromHide) 才恢復背景音。
 */
export type SfxKind =
  | 'click'
  | 'fly'
  | 'magic'
  | 'complete'
  | 'meow'
  | 'bark'
  | 'splash'
  | 'tea';

export type AudioState = 'off' | 'paused' | 'playing';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private ambientTimer: number | null = null;
  private chordIndex = 0;
  private pausedByHide = false;
  enabled = false;
  lastEvent = '';

  private ensure(): boolean {
    if (typeof window === 'undefined') return false;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return false;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.55;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended' && !this.pausedByHide) {
      void this.ctx.resume();
    }
    return true;
  }

  async enable(): Promise<void> {
    if (!this.ensure() || !this.ctx) return;
    this.enabled = true;
    this.pausedByHide = false;
    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        /* ignore */
      }
    }
    if (typeof document === 'undefined' || !document.hidden) {
      this.startAmbient();
    }
  }

  disable(): void {
    this.enabled = false;
    this.pausedByHide = false;
    this.stopAmbient();
    if (this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend();
    }
  }

  /** 切到背景／離開頁面：暫停背景音與 AudioContext。 */
  pauseForHide(): void {
    if (this.enabled) this.pausedByHide = true;
    this.stopAmbient();
    if (this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend();
    }
  }

  /** 回到頁面：只有原本開啟背景音才恢復。 */
  resumeFromHide(): void {
    if (!this.enabled) return;
    this.pausedByHide = false;
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.startAmbient();
  }

  getState(): AudioState {
    if (!this.enabled) return this.pausedByHide ? 'paused' : 'off';
    if (this.pausedByHide) return 'paused';
    if (this.ctx && this.ctx.state === 'suspended') return 'paused';
    return 'playing';
  }

  getContextState(): string {
    return this.ctx ? this.ctx.state : 'none';
  }

  private stopAmbient(): void {
    if (this.ambientTimer !== null) {
      window.clearInterval(this.ambientTimer);
      this.ambientTimer = null;
    }
  }

  private startAmbient(): void {
    if (!this.ctx || this.ambientTimer !== null) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    const chords: number[][] = [
      [261.63, 329.63, 392.0, 493.88],
      [220.0, 261.63, 329.63, 392.0],
      [174.61, 220.0, 261.63, 329.63],
      [196.0, 246.94, 293.66, 369.99],
    ];
    const playChord = () => {
      if (!this.ctx || !this.master || !this.enabled || this.pausedByHide) return;
      const now = this.ctx.currentTime;
      const chord = chords[this.chordIndex % chords.length];
      this.chordIndex += 1;
      chord.forEach((freq, i) => {
        if (!this.ctx || !this.master) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = i === 0 ? 'sine' : 'triangle';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.028, now + 1.4);
        gain.gain.linearRampToValueAtTime(0.0001, now + 4.6);
        osc.connect(gain);
        gain.connect(this.master);
        osc.start(now);
        osc.stop(now + 4.8);
      });
      const bell = this.ctx.createOscillator();
      const bellGain = this.ctx.createGain();
      bell.type = 'sine';
      bell.frequency.value = chord[(this.chordIndex + 1) % chord.length] * 2;
      bellGain.gain.setValueAtTime(0.0001, now + 1.5);
      bellGain.gain.linearRampToValueAtTime(0.018, now + 1.8);
      bellGain.gain.exponentialRampToValueAtTime(0.0001, now + 4.2);
      bell.connect(bellGain);
      bellGain.connect(this.master);
      bell.start(now + 1.5);
      bell.stop(now + 4.4);
    };
    playChord();
    this.ambientTimer = window.setInterval(playChord, 4200);
  }

  private scheduleTone(
    freq: number,
    startOffset: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    slideTo?: number
  ): void {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime + startOffset;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.05, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  private tone(
    freq: number,
    startOffset: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    slideTo?: number
  ): void {
    if (!this.enabled || this.pausedByHide) return;
    if (!this.ensure() || !this.ctx) return;
    this.scheduleTone(freq, startOffset, duration, type, volume, slideTo);
  }

  /**
   * 事件音效。force=true 時（貓狗叫聲／池塘水聲）即使背景音關閉也會在互動手勢中短促播放，
   * 但不會啟動背景音樂；頁面隱藏中則不播放。
   */
  sfx(kind: SfxKind, force = false): boolean {
    if (typeof document !== 'undefined' && document.hidden) return false;
    if (!force) {
      if (!this.enabled || this.pausedByHide) return false;
      if (!this.ensure() || !this.ctx) return false;
    } else {
      if (!this.ensure() || !this.ctx) return false;
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
    }
    this.lastEvent = kind;
    switch (kind) {
      case 'meow':
        this.scheduleTone(760, 0, 0.28, 'sine', 0.11, 520);
        this.scheduleTone(520, 0.24, 0.32, 'triangle', 0.09, 880);
        break;
      case 'bark':
        this.scheduleTone(210, 0, 0.11, 'sawtooth', 0.1, 120);
        this.scheduleTone(230, 0.16, 0.12, 'sawtooth', 0.1, 130);
        this.scheduleTone(190, 0.33, 0.14, 'square', 0.06, 110);
        break;
      case 'splash':
        this.scheduleTone(900, 0, 0.18, 'triangle', 0.07, 260);
        this.scheduleTone(620, 0.08, 0.26, 'sine', 0.06, 180);
        this.scheduleTone(420, 0.18, 0.3, 'sine', 0.045, 140);
        break;
      case 'tea':
        this.scheduleTone(659.25, 0, 0.42, 'sine', 0.05);
        this.scheduleTone(880, 0.16, 0.5, 'sine', 0.045);
        break;
      case 'magic':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.scheduleTone(f, i * 0.09, 0.35, 'triangle', 0.055));
        break;
      case 'complete':
        [783.99, 987.77, 1174.66, 1567.98].forEach((f, i) => this.scheduleTone(f, i * 0.12, 0.55, 'sine', 0.065));
        this.scheduleTone(392, 0, 0.8, 'sine', 0.04);
        break;
      case 'fly':
        this.scheduleTone(360, 0, 0.5, 'sine', 0.07, 920);
        this.scheduleTone(720, 0.18, 0.42, 'triangle', 0.035, 1240);
        break;
      default:
        this.scheduleTone(620, 0, 0.09, 'triangle', 0.05);
    }
    return true;
  }

  click(): void {
    this.tone(620, 0, 0.09, 'triangle', 0.05);
  }

  fly(): void {
    this.tone(360, 0, 0.5, 'sine', 0.07, 920);
    this.tone(720, 0.18, 0.42, 'triangle', 0.035, 1240);
  }

  magic(): void {
    this.tone(523.25, 0, 0.35, 'triangle', 0.055);
    this.tone(659.25, 0.09, 0.35, 'triangle', 0.055);
    this.tone(783.99, 0.18, 0.35, 'triangle', 0.055);
    this.tone(1046.5, 0.27, 0.35, 'triangle', 0.055);
  }

  complete(): void {
    this.completeTones();
  }

  private completeTones(): void {
    this.tone(783.99, 0, 0.55, 'sine', 0.065);
    this.tone(987.77, 0.12, 0.55, 'sine', 0.065);
    this.tone(1174.66, 0.24, 0.55, 'sine', 0.065);
    this.tone(1567.98, 0.36, 0.55, 'sine', 0.065);
    this.tone(392, 0, 0.8, 'sine', 0.04);
  }
}

let shared: AudioEngine | null = null;

export function getAudio(): AudioEngine {
  if (!shared) shared = new AudioEngine();
  return shared;
}
