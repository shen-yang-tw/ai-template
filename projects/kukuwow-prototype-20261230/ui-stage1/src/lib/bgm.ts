export function createBgmController() {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let analyser: AnalyserNode | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;
  let running = false;
  let volume = 0.7;

  const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

  const ensure = () => {
    if (ctx && master && analyser) return ctx;
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) throw new Error('no audio');
    ctx = new Ctx();
    master = ctx.createGain();
    analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    master.connect(analyser);
    analyser.connect(ctx.destination);
    master.gain.value = clamp(volume, 0, 1) * 0.35;
    return ctx;
  };

  const playNote = (freq: number, startAt: number, dur: number, peak: number, type: OscillatorType) => {
    try {
      if (!ctx || !master) return;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, startAt);
      g.gain.setValueAtTime(0.0001, startAt);
      g.gain.linearRampToValueAtTime(Math.max(0.0001, peak), startAt + 0.1);
      g.gain.exponentialRampToValueAtTime(0.0001, startAt + dur);
      osc.connect(g);
      g.connect(master);
      osc.start(startAt);
      osc.stop(startAt + dur + 0.05);
    } catch {
      // silent
    }
  };

  const playChord = () => {
    try {
      if (!ctx || !master) return;
      const t = ctx.currentTime;
      const notes: Array<{ f: number; type: OscillatorType; peak: number; dur: number; delay: number }> = [
        { f: 130.81, type: 'sine', peak: 0.75, dur: 1.8, delay: 0 },
        { f: 164.81, type: 'sine', peak: 0.65, dur: 1.6, delay: 0.08 },
        { f: 196, type: 'triangle', peak: 0.6, dur: 1.4, delay: 0.16 },
        { f: 261.63, type: 'sine', peak: 0.9, dur: 1.2, delay: 0.24 },
      ];
      notes.forEach((n) => {
        playNote(n.f, t + n.delay, n.dur, n.peak, n.type);
      });
      // soft low pad
      playNote(65.4, t, 2.2, 0.6, 'triangle');
    } catch {
      // silent
    }
  };

  const tick = () => {
    try {
      if (!ctx || !master || !running) return;
      playChord();
    } catch {
      // silent
    }
  };

  return {
    start() {
      try {
        const c = ensure();
        if (master) master.gain.value = clamp(volume, 0, 1) * 0.35;
        if (c.state === 'suspended') {
          void c.resume().catch(() => {});
        }
        running = true;
        playChord();
        if (!timer) {
          timer = setInterval(tick, 1400);
        }
      } catch {
        // silent
      }
    },
    stop() {
      try {
        if (timer) {
          clearInterval(timer);
          timer = null;
        }
        running = false;
        if (master && ctx) {
          master.gain.value = 0;
        }
      } catch {
        // silent
      }
    },
    setVolume(v: number) {
      try {
        volume = clamp(v, 0, 1);
        if (master) {
          master.gain.value = clamp(volume, 0, 1) * 0.35;
        }
      } catch {
        // silent
      }
    },
    isRunning() {
      return running;
    },
    getState() {
      try {
        let level = 0;
        if (analyser) {
          const buf = new Float32Array(analyser.fftSize);
          analyser.getFloatTimeDomainData(buf);
          let sum = 0;
          for (let i = 0; i < buf.length; i += 1) {
            sum += buf[i] * buf[i];
          }
          level = Math.sqrt(sum / buf.length);
        }
        return {
          ctxState: ctx ? ctx.state : 'none',
          running,
          volume,
          masterGain: master ? master.gain.value : 0,
          level,
        };
      } catch {
        return { ctxState: 'none' as const, running: false, volume: 0, masterGain: 0, level: 0 };
      }
    },
  };
}
