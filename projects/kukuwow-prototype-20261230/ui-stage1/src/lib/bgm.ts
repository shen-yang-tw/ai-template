export function createBgmController() {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let filter: BiquadFilterNode | null = null;
  let analyser: AnalyserNode | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;
  let running = false;
  let volume = 0.7;
  let step = 0;

  const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

  const ensure = () => {
    if (ctx && master && filter && analyser) return ctx;
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) throw new Error('no audio');
    ctx = new Ctx();
    master = ctx.createGain();
    master.gain.value = clamp(volume, 0, 1) * 0.35;
    filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1600;
    filter.Q.value = 0.7;
    analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    master.connect(filter);
    filter.connect(analyser);
    analyser.connect(ctx.destination);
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
      g.gain.linearRampToValueAtTime(Math.max(0.0001, peak), startAt + 0.28);
      g.gain.exponentialRampToValueAtTime(0.0001, startAt + dur);
      osc.connect(g);
      g.connect(master);
      osc.start(startAt);
      osc.stop(startAt + dur + 0.05);
    } catch {
      // silent
    }
  };

  const playPhrase = () => {
    try {
      if (!ctx || !master || !running) return;
      const melody = [261.63, 329.63, 392.0, 440.0, 392.0, 329.63, 293.66, 261.63];
      const t = ctx.currentTime;
      const first = melody[step % 8];
      const second = melody[(step + 1) % 8];
      playNote(first, t, 2.4, 0.42, 'sine');
      playNote(second, t + 0.35, 2.1, 0.34, 'sine');
      if (step % 4 === 0) {
        playNote(130.81, t + 0.05, 3.2, 0.28, 'triangle');
        playNote(196, t + 0.12, 3.0, 0.22, 'triangle');
        playNote(261.63, t + 0.2, 2.8, 0.2, 'triangle');
      }
      step += 2;
    } catch {
      // silent
    }
  };

  const tick = () => {
    try {
      if (!ctx || !master || !running) return;
      playPhrase();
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
        playPhrase();
        if (!timer) {
          timer = setInterval(tick, 1800);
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
        if (master) {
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
