// kw-media-release-v1：離開網站時必須真的釋放媒體，否則 Chrome/MIUI 會留著
// 暫停中的播放通知（播放島）。只 pause() 不夠：要卸載音檔並清除 Media Session，
// 回到網站再還原來源與播放位置續播。
export function createBgmController(audio: HTMLAudioElement | null) {
  let running = false;
  let volume = 0.7;
  let savedSrc = '';
  let savedTime = 0;
  let released = false;
  const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

  const clearMediaSession = () => {
    try {
      const ms = navigator.mediaSession;
      if (!ms) return;
      try { ms.metadata = null; } catch {}
      try { ms.playbackState = 'none'; } catch {}
      const actions: MediaSessionAction[] = ['play', 'pause', 'stop', 'seekbackward', 'seekforward', 'seekto', 'previoustrack', 'nexttrack'];
      actions.forEach((a) => { try { ms.setActionHandler(a, null); } catch {} });
      try { ms.setPositionState(); } catch {}
    } catch {
      // silent
    }
  };

  const release = () => {
    try {
      const el = audio;
      running = false;
      if (!el) { clearMediaSession(); return; }
      const src = el.getAttribute('src') || el.src || '';
      if (src) savedSrc = src;
      if (Number.isFinite(el.currentTime) && el.currentTime > 0) savedTime = el.currentTime;
      try { el.pause(); } catch {}
      // 卸載音檔：移除來源並 load() 重置，瀏覽器才會收掉媒體通知。
      try { el.removeAttribute('src'); } catch {}
      try { el.load(); } catch {}
      released = true;
      clearMediaSession();
    } catch {
      // silent
    }
  };

  return {
    start() {
      try {
        if (!audio) return false;
        if (!audio.getAttribute('src') && savedSrc) {
          audio.src = savedSrc;
          if (savedTime > 0) {
            const restoreAt = savedTime;
            const onMeta = () => {
              try { audio.currentTime = restoreAt; } catch {}
              audio.removeEventListener('loadedmetadata', onMeta);
            };
            audio.addEventListener('loadedmetadata', onMeta);
          }
        }
        audio.loop = true;
        audio.volume = clamp(volume, 0, 1);
        const p = audio.play();
        if (p && typeof (p as Promise<void>).catch === 'function') {
          (p as Promise<void>).catch(() => {});
        }
        running = true;
        released = false;
        try { if (navigator.mediaSession) navigator.mediaSession.playbackState = 'playing'; } catch {}
        return true;
      } catch {
        return false;
      }
    },
    stop() {
      release();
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
      let hasSrc = false;
      try {
        const el = audio;
        if (el) {
          paused = el.paused;
          currentTime = el.currentTime;
          duration = Number.isFinite(el.duration) ? el.duration : 0;
          readyState = el.readyState;
          vol = el.volume;
          hasSrc = !!el.getAttribute('src');
        }
      } catch {
        // silent
      }
      let mediaPlaybackState = 'unsupported';
      let hasMediaMetadata = false;
      try {
        if (navigator.mediaSession) {
          mediaPlaybackState = navigator.mediaSession.playbackState;
          hasMediaMetadata = !!navigator.mediaSession.metadata;
        }
      } catch {}
      return { paused, currentTime, duration, readyState, volume: vol, running: running && !paused, released, hasSrc, mediaPlaybackState, hasMediaMetadata, marker: 'kw-media-release-v1' };
    },
  };
}
