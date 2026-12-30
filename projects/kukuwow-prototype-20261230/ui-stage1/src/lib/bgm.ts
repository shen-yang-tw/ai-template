export function createBgmController(audio: HTMLAudioElement | null) {
  let running = false;
  let volume = 0.7;
  const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

  return {
    start() {
      try {
        if (!audio) return false;
        audio.loop = true;
        audio.volume = clamp(volume, 0, 1);
        const p = audio.play();
        if (p && typeof (p as Promise<void>).catch === 'function') {
          (p as Promise<void>).catch(() => {});
        }
        running = true;
        return true;
      } catch {
        return false;
      }
    },
    stop() {
      try {
        const el = audio;
        if (!el) {
          running = false;
          return;
        }
        el.pause();
        running = false;
      } catch {
        // silent
      }
    },
    setVolume(v: number) {
      volume = clamp(v, 0, 1);
      try {
        if (audio) audio.volume = volume;
      } catch {
        // silent
      }
    },
    isRunning() {
      const el = audio;
      if (!el) return false;
      return running && !el.paused;
    },
    getState() {
      let paused = true;
      let currentTime = 0;
      let duration = 0;
      let readyState = 0;
      let vol = volume;
      try {
        const el = audio;
        if (el) {
          paused = el.paused;
          currentTime = el.currentTime;
          duration = Number.isFinite(el.duration) ? el.duration : 0;
          readyState = el.readyState;
          vol = el.volume;
        }
      } catch {
        // silent
      }
      return { paused, currentTime, duration, readyState, volume: vol, running: running && !paused };
    },
  };
}
