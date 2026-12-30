'use client';

import { useEffect, useRef, useState } from 'react';
import type { SceneId } from '@/lib/scenes';
import { Viewer } from '@photo-sphere-viewer/core';

interface Props {
  scene: SceneId;
  onYawChange?: (yawDeg: number) => void;
}

/** 第五階段：使用 @photo-sphere-viewer/core 載入 equirectangular 全景（真 360° 拖曳）。 */
export default function PanoramaScene({ scene, onYawChange }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<{ destroy: () => void; getYaw: () => number } | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    let viewer: { destroy: () => void; getYaw: () => number } | null = null;
    setReady(false);
    setError('');
    const base = process.env.NEXT_PUBLIC_BASE_PATH || '';
    (async () => {
      try {
        if (!containerRef.current || cancelled) return;
        containerRef.current.innerHTML = '';
        const v = new Viewer({
          container: containerRef.current,
          panorama: `${base}/assets/stage6/panoramas/${scene}.webp`,
          caption: '',
          navbar: false,
          defaultYaw: scene === 'living' ? '-41deg' : '-131deg',
          defaultPitch: 0,
          minFov: 38,
          maxFov: 95,
          defaultZoomLvl: 0,
          moveSpeed: 3.0,
          touchmoveTwoFingers: false,
          mousewheel: false,
          loadingImg: '',
          loadingTxt: '',
          rendererParameters: { antialias: false, alpha: false, powerPreference: 'high-performance' },
        });
        viewer = v as unknown as { destroy: () => void; getYaw: () => number };
        viewerRef.current = viewer;
        (window as unknown as { __kwPano?: unknown }).__kwPano = v;
        v.addEventListener('position-updated', (e: { position?: { yaw?: number } }) => {
          const yawRad = typeof e?.position?.yaw === 'number' ? e.position.yaw : 0;
          const deg = Math.round((yawRad * 180) / Math.PI);
          if (containerRef.current) containerRef.current.dataset.yaw = String(deg);
          const world = containerRef.current?.closest('[data-testid="scene-world"]') as HTMLElement | null;
          if (world) {
            world.style.setProperty('--pano-yaw', String(deg));
            world.setAttribute('data-view-angle', String(((deg % 360) + 360) % 360));
          }
          onYawChange?.(deg);
        });
        if (!cancelled) {
          setReady(true);
          if (containerRef.current) containerRef.current.dataset.psvReady = 'true';
        }
      } catch (err) {
        if (!cancelled) {
          setError(String((err as Error)?.message || err).slice(0, 160));
          if (containerRef.current) containerRef.current.dataset.psvError = 'true';
        }
      }
    })();
    return () => {
      cancelled = true;
      try {
        viewer?.destroy();
      } catch {
        /* ignore */
      }
      viewerRef.current = null;
      setReady(false);
    };
  }, [scene, onYawChange]);

  return (
    <div
      ref={containerRef}
      className="panorama-container"
      data-testid="panorama"
      data-scene={scene}
      data-viewer-engine="photo-sphere-viewer"
      data-psv-ready={ready ? 'true' : 'false'}
      aria-label={`${scene} 360 panorama`}
    >
      {error && (
        <div className="panorama-error" data-testid="panorama-error">
          WebGL panorama unavailable: {error}
        </div>
      )}
    </div>
  );
}
