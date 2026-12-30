export function createBgmController() {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;
  let running = false;
  let volume = 0.7;

  const notes = [130.81, 164.81, 196, 246.94, 196, 164.81, 220, 164.81]; // C3 E3 G3 B3 G3 E3 A3 E3
  let step = 0;

  const ensureContext = () => {
    if (ctx && master) return ctx;
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) throw new Error('no audio');
    ctx = new Ctx();
    master = ctx.createGain();
    master.gain.value = Math.max(0, Math.min(1, volume)) * 0.08;
    master.connect(ctx.destination);
    return ctx;
  };

  const playNote = (freq: number, dur: number, peak: number, type: OscillatorType = 'sine') => {
    try {
      if (!ctx || !master) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak), t + 0.12);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g);
      g.connect(master);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    } catch {
      // silent
    }
  };

  const tick = () => {
    try {
      if (!ctx || !master) return;
      const base = notes[step % notes.length];
      // soft arpeggio / chord layers (3-4 oscillators total across pattern)
      playNote(base, 1.8, 0.9, 'sine');
      playNote(base * 2, 1.4, 0.18, 'sine');
      if (step % 2 === 0) {
        playNote(base / 2, 2.0, 0.35, 'sine'); // low bass
      }
      if (step % 4 === 0) {
        playNote(98, 2.4, 0.18, 'triangle'); // soft pad
      }
      step += 1;
    } catch {
      // silent
    }
  };

  return {
    start() {
      try {
        if (running) return;
        const c = ensureContext();
        if (c.state === 'suspended') {
          void c.resume().catch(() => {});
        }
        running = true;
        tick();
        timer = setInterval(tick, 1600);
      } catch {
        // silent
      }
    },
    stop() {
      try {
        running = false;
        if (timer) {
          clearInterval(timer);
          timer = null;
        }
        if (ctx) {
          const c = ctx;
          if (c.state !== 'closed') {
            void c.suspend().catch(() => {});
          }
        }
      } catch {
        // silent
      }
    },
    setVolume(v: number) {
      try {
        volume = Math.max(0, Math.min(1, v));
        if (master && ctx) {
          master.gain.setValueAtTime(Math.max(0, Math.min(1, volume)) * 0.08, ctx.currentTime);
        }
      } catch {
        // silent
      }
    },
    isRunning() {
      return running;
    },
  };
}
