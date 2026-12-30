// world.ts — 酷酷窩物件位置／角度正規化與本機存檔（純函式模組）
// 工具鏈限定：僅使用可抹除的 TypeScript 語法，Node 24 可直接執行單元測試。

import type { SceneId } from './scenes.ts';
import { KEYS, readJSON, writeJSON } from './storage.ts';

export interface ObjectPose {
  x: number;
  y: number;
  angle: number;
}

/** 場景 id → 物件 id → 位置與角度。 */
export type WorldState = Record<string, Record<string, ObjectPose>>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/** 限制座標百分比在 2–98；非有限數回到中央 50。 */
export function clampPercent(v: number): number {
  if (!Number.isFinite(v)) return 50;
  return Math.min(98, Math.max(2, v));
}

/** 將角度正規化為 0–359 的整數（mod 360）。 */
export function normalizeAngle(a: number): number {
  if (!Number.isFinite(a)) return 0;
  return ((Math.round(a) % 360) + 360) % 360;
}

/** 清理任意來源的世界存檔，只保留合法場景／物件與有限數座標、角度。 */
export function sanitizeWorldState(raw: unknown): WorldState {
  const clean: WorldState = {};
  if (!isRecord(raw)) return clean;

  for (const [scene, states] of Object.entries(raw)) {
    if (!isRecord(states)) continue;
    const cleanStates: Record<string, ObjectPose> = {};
    for (const [id, value] of Object.entries(states)) {
      if (!isRecord(value)) continue;
      const { x, y, angle } = value;
      if (!isFiniteNumber(x) || !isFiniteNumber(y) || !isFiniteNumber(angle)) continue;
      cleanStates[id] = {
        x: clampPercent(x),
        y: clampPercent(y),
        angle: normalizeAngle(angle),
      };
    }
    if (Object.keys(cleanStates).length > 0) clean[scene] = cleanStates;
  }
  return clean;
}

/** 取得物件位置；沒有合法存檔時回傳 fallback 的副本。 */
export function getObjectPose(
  state: WorldState,
  scene: string,
  id: string,
  fallback: ObjectPose,
): ObjectPose {
  const safeState = isRecord(state) ? state : {};
  const sceneState = safeState[scene];
  const saved = isRecord(sceneState) ? sceneState[id] : undefined;
  if (
    isRecord(saved) &&
    isFiniteNumber(saved.x) &&
    isFiniteNumber(saved.y) &&
    isFiniteNumber(saved.angle)
  ) {
    return {
      x: clampPercent(saved.x),
      y: clampPercent(saved.y),
      angle: normalizeAngle(saved.angle),
    };
  }
  return { x: fallback.x, y: fallback.y, angle: fallback.angle };
}

/** 純函式更新單一物件位置，回傳全新 state，不修改原物件。 */
export function setObjectPose(
  state: WorldState,
  scene: string,
  id: string,
  pose: Partial<ObjectPose>,
  fallback?: ObjectPose,
): WorldState {
  const safeState: WorldState = isRecord(state) ? state : {};
  const next: WorldState = {};
  for (const [sceneKey, objects] of Object.entries(safeState)) {
    const copied: Record<string, ObjectPose> = {};
    if (isRecord(objects)) {
      for (const [objectId, value] of Object.entries(objects)) {
        copied[objectId] = { ...value };
      }
    }
    next[sceneKey] = copied;
  }

  const sceneState = next[scene] ?? {};
  const saved = sceneState[id];
  const base: ObjectPose =
    saved && isFiniteNumber(saved.x) && isFiniteNumber(saved.y) && isFiniteNumber(saved.angle)
      ? saved
      : fallback ?? { x: 50, y: 50, angle: 0 };

  const xSource = pose.x !== undefined ? pose.x : base.x;
  const ySource = pose.y !== undefined ? pose.y : base.y;
  const angleSource = pose.angle !== undefined ? pose.angle : base.angle;

  next[scene] = {
    ...sceneState,
    [id]: {
      x: clampPercent(xSource),
      y: clampPercent(ySource),
      angle: normalizeAngle(angleSource),
    },
  };
  return next;
}

/** 從本機存檔讀取並清理世界狀態（無瀏覽器環境安全回傳空物件）。 */
export function loadWorldState(): WorldState {
  try {
    return sanitizeWorldState(readJSON<unknown>(KEYS.world, {}));
  } catch {
    return {};
  }
}

/** 寫入本機世界存檔（無瀏覽器環境時安全略過）。 */
export function saveWorldState(state: WorldState): void {
  try {
    writeJSON(KEYS.world, state);
  } catch {
    /* 私密瀏覽／空間不足時忽略，不影響操作 */
  }
}

/** 是否為拖曳手勢：移動距離 >= 6px 且時間 >= 0；否則視為點擊。 */
export function isDragGesture(dx: number, dy: number, durationMs: number): boolean {
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || !Number.isFinite(durationMs)) return false;
  const distance = Math.sqrt(dx * dx + dy * dy);
  return distance >= 6 && durationMs >= 0;
}

/** 角度加上增量後正規化至 0–359。 */
export function stepAngle(angle: number, delta: number): number {
  return normalizeAngle(angle + delta);
}

const DIRECTION_NAMES = ['front', 'right', 'back', 'left'] as const;

/** 依角度組出四方向物件素材路徑。 */
export function objectAngleSrc(basePath: string, angle: number): string {
  const index = Math.floor(normalizeAngle(angle) / 90);
  return `${basePath}-${DIRECTION_NAMES[index]}.webp`;
}

// ---------------------------------------------------------------------------
// 以下為既有場景物件系統與 UI 相容層（保留原行為：角度以 90 度為單位、座標 5–95）。
// ---------------------------------------------------------------------------

export type ObjectAngle = number;
export type AngleName = 'front' | 'right' | 'back' | 'left';
export type ObjectType = 'sprite' | 'character' | 'pet' | 'plant' | 'furniture';
export type ObjectState = ObjectPose;

export interface WorldObjDef {
  id: string;
  type: ObjectType;
  scene: SceneId;
  labelKey: string;
  /**
   * 預設位置，單位為場景寬／高的百分比（0–100，原點在左上角）。
   * x 為物件水平中心；y 為物件垂直中心（底部對齊時亦可以 y 表示底部）。
   */
  defaultPos: { x: number; y: number };
  /** 相對場景高度的百分比（例如 26 代表場景高度的 26%）。 */
  size: number;
  assetGroup: 'objects' | 'characters' | 'pets' | 'plants' | 'sprites';
  draggable: boolean;
  rotatable: boolean;
}

export const OBJECT_ANGLES: ObjectAngle[] = [0, 90, 180, 270];

export const ANGLE_NAMES: Record<number, AngleName> = {
  0: 'front',
  90: 'right',
  180: 'back',
  270: 'left',
};

function normalizeQuarterAngle(deg: number): ObjectAngle {
  if (!Number.isFinite(deg)) return 0;
  const rounded = Math.round(deg / 90) * 90;
  return ((rounded % 360) + 360) % 360;
}

/** 角度對應的素材方向名稱（以最近 90 度為準）。 */
export function angleName(angle: number): AngleName {
  return ANGLE_NAMES[normalizeQuarterAngle(angle)] ?? 'front';
}

/** 把座標夾在場景百分比 5–95 之間；非有限數回到場景中央 50。 */
export function clampPos(x: number, y: number): { x: number; y: number } {
  const safeX = Number.isFinite(x) ? Math.min(95, Math.max(5, x)) : 50;
  const safeY = Number.isFinite(y) ? Math.min(95, Math.max(5, y)) : 50;
  return { x: safeX, y: safeY };
}

function furniture(
  scene: SceneId,
  id: string,
  x: number,
  y: number,
  size: number,
): WorldObjDef {
  return {
    id,
    type: 'furniture',
    scene,
    labelKey: `obj${id.charAt(0).toUpperCase()}${id.slice(1)}`,
    defaultPos: { x, y },
    size,
    assetGroup: 'objects',
    draggable: true,
    rotatable: true,
  };
}

function character(
  scene: SceneId,
  id: 'male' | 'female',
  x: number,
  y: number,
  size: number,
): WorldObjDef {
  return {
    id,
    type: 'character',
    scene,
    labelKey: id === 'male' ? 'characterLabelMale' : 'characterLabelFemale',
    defaultPos: { x, y },
    size,
    assetGroup: 'characters',
    draggable: true,
    rotatable: true,
  };
}

function pet(
  scene: SceneId,
  id: 'cat' | 'dog',
  x: number,
  y: number,
  size: number,
): WorldObjDef {
  return {
    id,
    type: 'pet',
    scene,
    labelKey: id === 'cat' ? 'petCatLabel' : 'petDogLabel',
    defaultPos: { x, y },
    size,
    assetGroup: 'pets',
    draggable: true,
    rotatable: true,
  };
}

function plant(
  scene: SceneId,
  id: string,
  x: number,
  y: number,
  size: number,
  labelKey: string,
): WorldObjDef {
  return {
    id,
    type: 'plant',
    scene,
    labelKey,
    defaultPos: { x, y },
    size,
    assetGroup: 'plants',
    draggable: true,
    rotatable: true,
  };
}

function sprite(scene: SceneId): WorldObjDef {
  return {
    id: 'sprite',
    type: 'sprite',
    scene,
    labelKey: 'spriteLabel',
    defaultPos: { x: 50, y: 34 },
    size: 22,
    assetGroup: 'sprites',
    draggable: true,
    rotatable: true,
  };
}

export const SCENE_OBJECT_DEFS: Record<SceneId, WorldObjDef[]> = {
  living: [
    furniture('living', 'sofa', 28, 86, 13),
    furniture('living', 'floorlamp', 44, 86, 15),
    furniture('living', 'guitar', 60, 87, 11),
    plant('living', 'pot-house', 20, 84, 13, 'housePlantLabel'),
    character('living', 'male', 33, 84, 48),
    character('living', 'female', 64, 84, 46),
    pet('living', 'cat', 14, 88, 13),
    pet('living', 'dog', 86, 88, 13),
    sprite('living'),
  ],
  bedroom: [
    furniture('bedroom', 'bed', 28, 87, 13),
    furniture('bedroom', 'nightstand', 44, 87, 11),
    furniture('bedroom', 'bookshelf', 60, 86, 14),
    plant('bedroom', 'pot-house', 20, 84, 13, 'housePlantLabel'),
    character('bedroom', 'male', 30, 84, 44),
    character('bedroom', 'female', 66, 84, 42),
    pet('bedroom', 'cat', 82, 86, 12),
    pet('bedroom', 'dog', 16, 87, 12),
    sprite('bedroom'),
  ],
  kitchen: [
    furniture('kitchen', 'fridge', 28, 87, 12),
    furniture('kitchen', 'diningtable', 44, 87, 12),
    furniture('kitchen', 'pendantlamp', 60, 62, 10),
    plant('kitchen', 'pot-house', 20, 84, 13, 'housePlantLabel'),
    character('kitchen', 'male', 36, 84, 44),
    character('kitchen', 'female', 66, 84, 42),
    sprite('kitchen'),
  ],
  bathroom: [
    furniture('bathroom', 'bathtub', 28, 87, 12),
    furniture('bathroom', 'sink', 44, 87, 11),
    furniture('bathroom', 'shelf', 60, 86, 12),
    plant('bathroom', 'pot-house', 20, 84, 13, 'housePlantLabel'),
    plant('bathroom', 'pot-house-2', 76, 84, 11, 'housePlantLabel'),
    sprite('bathroom'),
  ],
  courtyard: [
    furniture('courtyard', 'pot', 24, 88, 12),
    furniture('courtyard', 'pondrock', 46, 90, 10),
    furniture('courtyard', 'pavilion', 68, 88, 12),
    plant('courtyard', 'pot-house', 20, 84, 13, 'housePlantLabel'),
    plant('courtyard', 'pot-garden-0', 30, 86, 16, 'gardenPlotLabel'),
    plant('courtyard', 'pot-garden-1', 50, 90, 18, 'gardenPlotLabel'),
    plant('courtyard', 'pot-garden-2', 70, 86, 16, 'gardenPlotLabel'),
    character('courtyard', 'male', 36, 56, 34),
    character('courtyard', 'female', 62, 56, 32),
    pet('courtyard', 'cat', 22, 62, 10),
    pet('courtyard', 'dog', 78, 62, 10),
    sprite('courtyard'),
  ],
};

export const WORLD_OBJECT_DEFS: WorldObjDef[] = [
  ...SCENE_OBJECT_DEFS.living,
  ...SCENE_OBJECT_DEFS.bedroom,
  ...SCENE_OBJECT_DEFS.kitchen,
  ...SCENE_OBJECT_DEFS.bathroom,
  ...SCENE_OBJECT_DEFS.courtyard,
];

export interface ObjectAssetOptions {
  angle?: number;
  outfit?: 'cardigan' | 'tee' | 'stripe';
  stage?: 'seed' | 'sprout' | 'bud' | 'bloom';
  view?: 'side' | 'top';
}

/** 組出 Stage 4 物件素材相對路徑（不含開頭斜線，basePath 由呼叫端補上）。 */
export function objectAssetPath(
  def: Pick<WorldObjDef, 'id' | 'type' | 'assetGroup'>,
  opts?: ObjectAssetOptions,
): string {
  const direction = angleName(opts?.angle ?? 0);

  if (def.type === 'character') {
    return `assets/stage4/characters/${def.id}-${opts?.outfit ?? 'cardigan'}-${direction}.webp`;
  }
  if (def.type === 'pet') {
    return `assets/stage4/pets/${def.id}-${direction}.webp`;
  }
  if (def.type === 'plant') {
    if (opts?.view === 'top') return 'assets/stage4/plants/seed-top.webp';
    return `assets/stage4/plants/pot-${opts?.stage ?? 'bloom'}-${direction}.webp`;
  }
  if (def.type === 'sprite') {
    return `assets/stage4/sprites/sprite-${direction}.webp`;
  }
  return `assets/stage4/objects/${def.id}-${direction}.webp`;
}

/** 回傳指定場景的物件定義副本（含 sprite）。 */
export function getSceneObjects(scene: SceneId): WorldObjDef[] {
  const defs = SCENE_OBJECT_DEFS[scene] ?? [];
  return defs.map((def) => ({
    ...def,
    defaultPos: { ...def.defaultPos },
  }));
}

export function defaultObjectState(def: WorldObjDef): ObjectState {
  return { x: def.defaultPos.x, y: def.defaultPos.y, angle: 0 };
}

/** 讀取並清理本機世界存檔（相容既有 5–95／90 度規則）。 */
export function readWorldState(): WorldState {
  const raw = readJSON<unknown>(KEYS.world, {});
  if (!isRecord(raw)) return {};

  const clean: WorldState = {};
  for (const [scene, states] of Object.entries(raw)) {
    if (!isRecord(states)) continue;
    const cleanStates: Record<string, ObjectPose> = {};
    for (const [id, value] of Object.entries(states)) {
      if (!isRecord(value)) continue;
      const { x, y, angle } = value;
      if (!isFiniteNumber(x) || !isFiniteNumber(y) || !isFiniteNumber(angle)) continue;
      const pos = clampPos(x, y);
      cleanStates[id] = { x: pos.x, y: pos.y, angle: normalizeQuarterAngle(angle) };
    }
    if (Object.keys(cleanStates).length > 0) clean[scene] = cleanStates;
  }
  return clean;
}

export function writeWorldState(state: WorldState): void {
  writeJSON(KEYS.world, state);
}

/** 取得物件狀態：有合法存檔就用（並正規化），否則回預設值。 */
export function getObjectState(state: WorldState, scene: SceneId, def: WorldObjDef): ObjectState {
  const sceneState = state && typeof state === 'object' ? state[scene] : undefined;
  const saved = sceneState && typeof sceneState === 'object' ? sceneState[def.id] : undefined;
  if (
    saved &&
    typeof saved === 'object' &&
    isFiniteNumber(saved.x) &&
    isFiniteNumber(saved.y) &&
    isFiniteNumber(saved.angle)
  ) {
    const pos = clampPos(saved.x, saved.y);
    return { x: pos.x, y: pos.y, angle: normalizeQuarterAngle(saved.angle) };
  }
  return defaultObjectState(def);
}

/** 純函式更新單一物件狀態，回傳新 state，不修改原物件。 */
export function setObjectState(
  state: WorldState,
  scene: SceneId,
  id: string,
  patch: Partial<ObjectState>,
): WorldState {
  const prevScene = state && isRecord(state[scene]) ? state[scene] : {};
  const prev = prevScene[id];
  const prevX = prev && isFiniteNumber(prev.x) ? prev.x : 50;
  const prevY = prev && isFiniteNumber(prev.y) ? prev.y : 50;
  const prevAngle = prev && isFiniteNumber(prev.angle) ? prev.angle : 0;

  const nextX = patch.x !== undefined ? patch.x : prevX;
  const nextY = patch.y !== undefined ? patch.y : prevY;
  const pos = clampPos(nextX, nextY);
  const angle = patch.angle !== undefined ? normalizeQuarterAngle(patch.angle) : normalizeQuarterAngle(prevAngle);

  return {
    ...state,
    [scene]: {
      ...prevScene,
      [id]: { x: pos.x, y: pos.y, angle },
    },
  };
}

/** 清除世界存檔（寫回空物件）。 */
export function resetWorldState(): void {
  writeJSON(KEYS.world, {});
}
