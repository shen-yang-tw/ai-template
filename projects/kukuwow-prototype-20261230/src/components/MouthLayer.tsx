'use client';

import { useEffect, useState } from 'react';

export type MouthShape = 'closed' | 'half' | 'open';
export type MouthVariant = 'sprite' | 'male' | 'female';

/**
 * 分層嘴型動畫層（第四階段需求 4）：
 * - 說話時以約 8fps 在 closed / half / open 三種嘴型間輪替
 * - 停止說話 1.2 秒後回到閉口
 * - data-speaking / data-mouth 提供測試與截圖驗證
 */
export default function MouthLayer({
  speaking,
  variant,
  testId,
}: {
  speaking: boolean;
  variant: MouthVariant;
  testId?: string;
}) {
  const [shape, setShape] = useState<MouthShape>('closed');

  useEffect(() => {
    if (!speaking) {
      const closeTimer = window.setTimeout(() => setShape('closed'), 1200);
      return () => window.clearTimeout(closeTimer);
    }
    const seq: MouthShape[] = ['half', 'open', 'half', 'closed'];
    let i = 0;
    setShape(seq[0]);
    const id = window.setInterval(() => {
      i = (i + 1) % seq.length;
      setShape(seq[i]);
    }, 125);
    return () => window.clearInterval(id);
  }, [speaking]);

  return (
    <span
      className={`mouth-layer mouth-${variant} mouth-${shape}`}
      data-mouth={shape}
      data-speaking={speaking ? 'true' : 'false'}
      data-testid={testId ?? `mouth-${variant}`}
      aria-hidden="true"
    />
  );
}
