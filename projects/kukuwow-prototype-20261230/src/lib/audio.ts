/**
 * 以 Web Audio API 程式合成的環境音與音效（無外部音檔、無版權問題）。
 * 第一次由使用者點擊「開啟聲音」才建立 AudioContext（符合瀏覽器自動播放政策）。
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private ambientTimer: number | null = null;
  private chordIndex = 0;
  enabled = false;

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
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return true;
  }

  async enable(): Promise<void> {
    if (!this.ensure() || !this.ctx) return;
    this.enabled = true;
    this.startAmbient();
  }

  disable(): void {
    this.enabled = false;
    if (this.ambientTimer !== null) {
      window.clearInterval(this.ambientTimer);
      this.ambientTimer = null;
    }
    if (this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend();
    }
  }

  private startAmbient(): void {
    if (!this.ctx || this.ambientTimer !== null) return;
    const chords: number[][] = [
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
      [220.0, 261.63, 329.63, 392.0], // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 369.99], // G
    ];
    const playChord = () => {
      if (!this.ctx || !this.master || !this.enabled) return;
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
      // 輕柔的高音鈴聲點綴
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

  private tone(
    freq: number,
    startOffset: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    slideTo?: number
  ): void {
    if (!this.enabled || !this.ensure() || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime + startOffset;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.05, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  click(): void {
    this.tone(620, 0, 0.09, 'triangle', 0.05);
  }

  fly(): void {
    this.tone(360, 0, 0.5, 'sine', 0.07, 920);
    this.tone(720, 0.18, 0.42, 'triangle', 0.035, 1240);
  }

  magic(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.tone(f, i * 0.09, 0.35, 'triangle', 0.055);
    });
  }

  complete(): void {
    [783.99, 987.77, 1174.66, 1567.98].forEach((f, i) => {
      this.tone(f, i * 0.12, 0.55, 'sine', 0.065);
    });
    this.tone(392, 0, 0.8, 'sine', 0.04);
  }
}

let shared: AudioEngine | null = null;

export function getAudio(): AudioEngine {
  if (!shared) shared = new AudioEngine();
  return shared;
}
