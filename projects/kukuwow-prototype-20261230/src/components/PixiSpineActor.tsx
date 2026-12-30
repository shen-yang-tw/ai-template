'use client';

import { useEffect, useRef, useState } from 'react';

export type ActorAnim = 'idle' | 'respond' | 'speak' | 'sit' | 'walk';

interface Props {
  actor: string;
  anim?: ActorAnim;
  speaking?: boolean;
  className?: string;
  onReady?: (actor: string) => void;
}

/** 第五階段：PixiJS 8 + Spine 骨骼動畫（分層 head/eyes/mouth/torso/arms/legs 由骨骼驅動，非整張貼圖移動）。 */
export default function PixiSpineActor({ actor, anim = 'idle', speaking = false, className = '', onReady }: Props) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const spineRef = useRef<{ state: { setAnimation: (t: number, n: string, loop: boolean) => unknown; addEmptyAnimation: (t: number, mix: number, delay: number) => unknown }; skeleton?: { setToSetupPose?: () => void } } | null>(null);
  const appRef = useRef<{ destroy: (removeView?: boolean, stageOptions?: unknown) => void } | null>(null);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const base = process.env.NEXT_PUBLIC_BASE_PATH || '';

  useEffect(() => {
    let cancelled = false;
    let blinkTimer: number | null = null;
    let appLocal: { destroy: (removeView?: boolean) => void; stage: { addChild: (c: unknown) => void }; canvas: HTMLCanvasElement; ticker: unknown } | null = null;
    let spineLocal: typeof spineRef.current = null;
    (async () => {
      try {
        // 效能：先讓全景（PSV）完成初始化，再載入 Pixi/Spine，避免 4G 首屏同時下載兩套大型套件
        await new Promise<void>((resolve) => {
          const start = performance.now();
          const tick = () => {
            if (cancelled) { resolve(); return; }
            const pano = document.querySelector('[data-testid="panorama"]') as HTMLElement | null;
            if (!pano) { resolve(); return; }
            if (pano.dataset.psvReady === 'true' || performance.now() - start > 6000) { resolve(); return; }
            window.setTimeout(tick, 80);
          };
          tick();
        });
        if (cancelled || !hostRef.current) return;
        await import('pixi.js/unsafe-eval');
        const PIXI = await import('pixi.js');
        const spineMod = await import('@esotericsoftware/spine-pixi-v8');
        if (cancelled || !hostRef.current) return;
        const app = new PIXI.Application();
        await app.init({ width: 256, height: 256, backgroundAlpha: 0, antialias: false, resolution: 1, autoDensity: true });
        try { (app.ticker as unknown as { maxFPS?: number }).maxFPS = 20; } catch { /* ignore */ }
        if (cancelled) {
          app.destroy(true);
          return;
        }
        appLocal = app as unknown as typeof appLocal;
        appRef.current = app as unknown as typeof appRef.current;
        app.canvas.style.width = '100%';
        app.canvas.style.height = '100%';
        app.canvas.style.display = 'block';
        app.canvas.style.pointerEvents = 'none';
        hostRef.current.innerHTML = '';
        hostRef.current.appendChild(app.canvas);
        const atlasAlias = `s5-${actor}-atlas`;
        const jsonAlias = `s5-${actor}-json`;
        await PIXI.Assets.load([
          { alias: atlasAlias, src: `${base}/assets/stage5/spine/${actor}.atlas` },
          { alias: jsonAlias, src: `${base}/assets/stage5/spine/${actor}.json` },
        ]);
        if (cancelled) return;
        const spine = spineMod.Spine.from({ skeleton: jsonAlias, atlas: atlasAlias, ticker: app.ticker });
        const baseY = 256;
        spine.x = 128;
        spine.y = baseY;
        spine.scale.set(1);
        // 待機呼吸：在 Spine idle 之外加上週期性上下浮動，確保任何幀率下都可見
        app.ticker.add(() => {
          if (cancelled) return;
          const t = performance.now() / 900;
          spine.y = baseY + Math.sin(t) * 2.5;
        });
        spine.scale.set(1);
        app.stage.addChild(spine as unknown as import('pixi.js').Container);
        spineLocal = spine as unknown as typeof spineRef.current;
        spineRef.current = spineLocal;
        const clip = anim === 'sit' ? 'sit' : anim === 'walk' ? 'walk' : anim === 'respond' ? 'respond' : 'idle';
        spine.state.setAnimation(0, clip, clip === 'idle' || clip === 'walk');
        if (speaking) spine.state.setAnimation(2, 'speak', true);
        setReady(true);
        (window as unknown as { __kwPixiReady?: Record<string, boolean> }).__kwPixiReady = {
          ...((window as unknown as { __kwPixiReady?: Record<string, boolean> }).__kwPixiReady || {}),
          [actor]: true,
        };
        onReady?.(actor);
        const scheduleBlink = () => {
          const delay = 2000 + Math.random() * 3200;
          blinkTimer = window.setTimeout(() => {
            if (!spineRef.current || cancelled) return;
            try {
              spineRef.current.state.setAnimation(1, 'blink', false);
              spineRef.current.state.addEmptyAnimation(1, 0.1, 0);
              if (hostRef.current) {
                hostRef.current.dataset.blink = 'true';
                window.setTimeout(() => {
                  if (hostRef.current) hostRef.current.dataset.blink = 'false';
                }, 220);
              }
            } catch {
              /* ignore */
            }
            scheduleBlink();
          }, delay);
        };
        scheduleBlink();
      } catch (err) {
        if (!cancelled) {
          setFailed(true);
          if (hostRef.current) hostRef.current.dataset.spineError = String((err as Error)?.message || err).slice(0, 120);
        }
      }
    })();
    return () => {
      cancelled = true;
      if (blinkTimer !== null) window.clearTimeout(blinkTimer);
      try {
        appRef.current?.destroy(true);
      } catch {
        /* ignore */
      }
      appRef.current = null;
      spineRef.current = null;
      setReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actor]);

  useEffect(() => {
    const spine = spineRef.current;
    if (!spine || !ready) return;
    try {
      const clip: ActorAnim = anim === 'sit' ? 'sit' : anim === 'walk' ? 'walk' : anim === 'respond' ? 'respond' : anim === 'speak' ? 'speak' : 'idle';
      spine.state.setAnimation(0, clip, clip === 'idle' || clip === 'walk');
    } catch {
      /* ignore */
    }
  }, [anim, ready]);

  useEffect(() => {
    const spine = spineRef.current;
    if (!spine || !ready) return;
    try {
      if (speaking) spine.state.setAnimation(2, 'speak', true);
      else spine.state.addEmptyAnimation(2, 0.12, 0);
    } catch {
      /* ignore */
    }
  }, [speaking, ready]);

  return (
    <div
      ref={hostRef}
      className={`pixi-spine-actor ${className}`}
      data-testid={`pixi-${actor}`}
      data-actor={actor}
      data-renderer="pixi"
      data-spine="true"
      data-anim={anim}
      data-speaking={speaking ? 'true' : 'false'}
      data-ready={ready ? 'true' : 'false'}
      data-blink="false"
    >
      {failed && (
        // 降級顯示（正常情況不會出現；若 Spine 載入失敗 log 會顯示原始錯誤）
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`${base}/assets/stage5/angles/${actor}-0.webp`} alt={actor} className="pixi-fallback" />
      )}
    </div>
  );
}
