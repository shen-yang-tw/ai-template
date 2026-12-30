'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { SPINNER_FRAMES, frameColumnStyle, frameFromDrag, normalizeFrame } from '@/lib/objectSpinner';

interface Props {
  objectId: string;
  sheetId: string;
  title: string;
  onClose: () => void;
  children?: ReactNode;
  initialFrame?: number;
}

/** 第五階段：8 格 sprite sheet 物件 360° 檢視，手指/滑鼠左右拖曳連續旋轉，不用按鈕切換。 */
export default function ObjectSpinner({ objectId, sheetId, title, onClose, children, initialFrame = 0 }: Props) {
  const [frame, setFrame] = useState<number>(normalizeFrame(initialFrame));
  const startRef = useRef<{ pointerId: number; x: number; frame: number } | null>(null);
  const base = process.env.NEXT_PUBLIC_BASE_PATH || '';
  const sheetUrl = sheetId === 'plant-empty'
    ? `${base}/assets/stage6/plants/plant-empty-8.webp`
    : sheetId.startsWith('plant-')
      ? `${base}/assets/stage6/plants/${sheetId}-8.webp`
      : `${base}/assets/stage5/sprites/${sheetId}-8.webp`;

  useEffect(() => {
    setFrame(normalizeFrame(initialFrame));
  }, [initialFrame, objectId]);

  useEffect(() => {
    const stage = document.querySelector('[data-testid="stage"]') as HTMLElement | null;
    if (stage) stage.dataset.overlayOpen = 'true';
    document.body.classList.add('kw-overlay-open');
    return () => {
      document.body.classList.remove('kw-overlay-open');
      if (stage) stage.dataset.overlayOpen = 'false';
    };
  }, []);

  const onDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      e.stopPropagation();
      startRef.current = { pointerId: e.pointerId, x: e.clientX, frame };
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
    },
    [frame]
  );
  const onMove = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    const s = startRef.current;
    if (!s || s.pointerId !== e.pointerId) return;
    e.stopPropagation();
    setFrame(frameFromDrag(s.frame, e.clientX - s.x, 12));
  }, []);
  const onUp = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    if (startRef.current?.pointerId === e.pointerId) {
      startRef.current = null;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
    }
  }, []);

  const content = (
    <div className="object-spinner-backdrop" data-overlay-open="true" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section
        className="object-spinner-card"
        data-testid="object-spinner"
        data-object-id={objectId}
        data-sheet-id={sheetId}
        data-frame={frame}
        role="dialog"
        aria-label={title}
      >
        <div className="object-spinner-head">
          <span className="card-head-title">{title}</span>
          <button type="button" className="icon-close object-spinner-close" style={{ width: 44, height: 44, minWidth: 44, minHeight: 44, padding: 0, transform: 'none' }} data-testid="object-viewer-close" aria-label="Close" onClick={onClose}>
            ✕
          </button>
        </div>
        <div
          className="object-spinner-stage"
          data-testid="object-spinner-stage"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
        >
          <div
            className="object-spinner-sheet"
            data-testid="object-spinner-sheet"
            style={{
              backgroundImage: `url(${sheetUrl})`,
              ...frameColumnStyle(frame, SPINNER_FRAMES),
            }}
          />
        </div>
        <div className="object-spinner-meta" data-testid="object-spinner-frame">
          {title} · {frame + 1} / {SPINNER_FRAMES}
        </div>
        <p className="muted object-spinner-hint">拖曳左右連續旋轉 360°</p>
        {children}
      </section>
    </div>
  );
  if (typeof document === 'undefined') return content;
  return createPortal(content, document.body);
}
