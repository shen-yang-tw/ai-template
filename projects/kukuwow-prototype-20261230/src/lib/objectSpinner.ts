// objectSpinner.ts — Stage 5 物件 360° 精靈圖旋轉純函式（8 格水平 sprite sheet）

export const SPINNER_FRAMES = 8;

/** 將任意 frame 正規化到 0..7（非有限數回 0，負數循環）。 */
export function normalizeFrame(frame: number): number {
  if (!Number.isFinite(frame)) return 0;
  const n = Math.trunc(frame);
  return ((n % SPINNER_FRAMES) + SPINNER_FRAMES) % SPINNER_FRAMES;
}

/**
 * 依拖曳像素計算新 frame：每 pxPerFrame px 換一格；
 * 向左拖（dxPx < 0）frame 增加，向右拖（dxPx > 0）frame 減少。
 */
export function frameFromDrag(startFrame: number, dxPx: number, pxPerFrame = 12): number {
  const step = Number.isFinite(pxPerFrame) && pxPerFrame > 0 ? pxPerFrame : 12;
  const dx = Number.isFinite(dxPx) ? dxPx : 0;
  const frames = Math.trunc(dx / step);
  return normalizeFrame(startFrame - frames);
}

/** 依步進格數取得下一個 frame（循環）。 */
export function nextFrame(frame: number, step = 1): number {
  const s = Number.isFinite(step) ? step : 0;
  return normalizeFrame(frame + s);
}

/** 取得以 background-position 切換水平 sprite sheet 的 CSS 樣式。 */
export function frameColumnStyle(frame: number, cells = 8): { backgroundPositionX: string } {
  const count = Number.isFinite(cells) && cells > 1 ? Math.floor(cells) : 8;
  const f = normalizeFrame(frame);
  if (f === 0) return { backgroundPositionX: '0%' };
  const pct = (f * 100) / (count - 1);
  // background-position 百分比是相對「容器與圖片的寬差」：正值 f*100/(count-1) 才會對齊第 f 格
  return { backgroundPositionX: `${pct}%` };
}
