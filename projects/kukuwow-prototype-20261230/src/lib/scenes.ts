/** 酷酷窩第四階段：五場景定義（每場景 4 張真正不同方向 AI 生成圖）。 */
export type SceneId = 'living' | 'bedroom' | 'kitchen' | 'bathroom' | 'courtyard';
export type SceneDir = 'front' | 'right' | 'back' | 'left';

export interface SceneDef {
  id: SceneId;
  nameKey: string;
  /** 4 個方向各自獨立 AI 生成圖（不得鏡像複製） */
  dirs: Record<SceneDir, string>;
  /** 是否顯示兩位主角（浴室尊重隱私不顯示） */
  showCharacters: boolean;
  /** 是否顯示貓／狗圖層 */
  showPets: boolean;
  /** 室內盆栽互動點 */
  housePlant: boolean;
}

export const SCENE_IDS: SceneId[] = ['living', 'bedroom', 'kitchen', 'bathroom', 'courtyard'];
export const SCENE_DIRS: SceneDir[] = ['front', 'right', 'back', 'left'];

function dirs(scene: SceneId): Record<SceneDir, string> {
  return {
    front: `assets/stage4/${scene}/front.webp`,
    right: `assets/stage4/${scene}/right.webp`,
    back: `assets/stage4/${scene}/back.webp`,
    left: `assets/stage4/${scene}/left.webp`,
  };
}

export const SCENES: Record<SceneId, SceneDef> = {
  living: {
    id: 'living',
    nameKey: 'sceneLiving',
    dirs: dirs('living'),
    showCharacters: true,
    showPets: true,
    housePlant: true,
  },
  bedroom: {
    id: 'bedroom',
    nameKey: 'sceneBedroom',
    dirs: dirs('bedroom'),
    showCharacters: true,
    showPets: true,
    housePlant: true,
  },
  kitchen: {
    id: 'kitchen',
    nameKey: 'sceneKitchen',
    dirs: dirs('kitchen'),
    showCharacters: true,
    showPets: false,
    housePlant: true,
  },
  bathroom: {
    id: 'bathroom',
    nameKey: 'sceneBathroom',
    dirs: dirs('bathroom'),
    showCharacters: false,
    showPets: false,
    housePlant: true,
  },
  courtyard: {
    id: 'courtyard',
    nameKey: 'sceneCourtyard',
    dirs: dirs('courtyard'),
    showCharacters: true,
    showPets: true,
    housePlant: true,
  },
};

export function isSceneId(value: unknown): value is SceneId {
  return typeof value === 'string' && (SCENE_IDS as string[]).includes(value);
}
