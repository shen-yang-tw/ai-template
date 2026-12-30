/** 酷酷窩第三階段：五場景定義（邏輯資料與 UI 分離）。 */
export type SceneId = 'living' | 'bedroom' | 'kitchen' | 'bathroom' | 'courtyard';

export interface SceneDef {
  id: SceneId;
  nameKey: string;
  bg: string;
  /** 是否顯示兩位主角（浴室尊重隱私不顯示） */
  showCharacters: boolean;
  /** 是否顯示貓／狗圖層 */
  showPets: boolean;
  /** 室內植物互動點 */
  housePlant: boolean;
}

export const SCENE_IDS: SceneId[] = ['living', 'bedroom', 'kitchen', 'bathroom', 'courtyard'];

export const SCENES: Record<SceneId, SceneDef> = {
  living: {
    id: 'living',
    nameKey: 'sceneLiving',
    bg: 'assets/stage3/living.webp',
    showCharacters: true,
    showPets: true,
    housePlant: true,
  },
  bedroom: {
    id: 'bedroom',
    nameKey: 'sceneBedroom',
    bg: 'assets/stage3/bedroom.webp',
    showCharacters: true,
    showPets: true,
    housePlant: true,
  },
  kitchen: {
    id: 'kitchen',
    nameKey: 'sceneKitchen',
    bg: 'assets/stage3/kitchen.webp',
    showCharacters: true,
    showPets: false,
    housePlant: true,
  },
  bathroom: {
    id: 'bathroom',
    nameKey: 'sceneBathroom',
    bg: 'assets/stage3/bathroom.webp',
    showCharacters: false,
    showPets: false,
    housePlant: true,
  },
  courtyard: {
    id: 'courtyard',
    nameKey: 'sceneCourtyard',
    bg: 'assets/stage3/courtyard.webp',
    showCharacters: true,
    showPets: true,
    housePlant: true,
  },
};

export function isSceneId(value: unknown): value is SceneId {
  return typeof value === 'string' && (SCENE_IDS as string[]).includes(value);
}
