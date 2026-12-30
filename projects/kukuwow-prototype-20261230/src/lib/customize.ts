// customize.ts — Stage 5 角色／動物／植物自訂選項、驗證與持久化
import { KEYS, readJSON, writeJSON } from './storage.ts';
import { sanitizeUntrusted } from './security.ts';

export interface LabeledOption {
  id: string;
  zh: string;
  en: string;
}

export interface ColorOption extends LabeledOption {
  hex: string;
}

export interface BodyTypeOption extends LabeledOption {
  heightFactor: number;
}

export interface PotStyleOption extends LabeledOption {
  color: string;
}

export interface GrowthSpeedOption extends LabeledOption {
  multiplier: number;
}

export const HAIR_STYLES: LabeledOption[] = [
  { id: 'bob', zh: '鮑伯頭', en: 'Bob' },
  { id: 'long', zh: '長直髮', en: 'Long' },
  { id: 'ponytail', zh: '馬尾', en: 'Ponytail' },
  { id: 'short', zh: '短髮', en: 'Short' },
  { id: 'curly', zh: '捲髮', en: 'Curly' },
];

export const HAIR_COLORS: ColorOption[] = [
  { id: 'black', zh: '黑色', en: 'Black', hex: '#1f1f24' },
  { id: 'brown', zh: '棕色', en: 'Brown', hex: '#6b4226' },
  { id: 'blonde', zh: '金色', en: 'Blonde', hex: '#e6c36a' },
  { id: 'red', zh: '紅色', en: 'Red', hex: '#b8402f' },
  { id: 'gray', zh: '灰色', en: 'Gray', hex: '#9a9aa2' },
];

export const SKIN_TONES: ColorOption[] = [
  { id: 'porcelain', zh: '瓷白', en: 'Porcelain', hex: '#f7e2d3' },
  { id: 'light', zh: '淺膚', en: 'Light', hex: '#f1cfb4' },
  { id: 'medium', zh: '中等膚色', en: 'Medium', hex: '#d8a47f' },
  { id: 'tan', zh: '小麥膚色', en: 'Tan', hex: '#b97850' },
  { id: 'deep', zh: '深膚色', en: 'Deep', hex: '#7a4a2f' },
];

export const OUTFITS: LabeledOption[] = [
  { id: 'cardigan', zh: '針織開衫', en: 'Cardigan' },
  { id: 'tee', zh: 'T 恤', en: 'Tee' },
  { id: 'stripe', zh: '條紋上衣', en: 'Striped shirt' },
  { id: 'hoodie', zh: '連帽衫', en: 'Hoodie' },
  { id: 'dress', zh: '洋裝', en: 'Dress' },
];

export const BODY_TYPES: BodyTypeOption[] = [
  { id: 'petite', zh: '嬌小', en: 'Petite', heightFactor: 0.86 },
  { id: 'slim', zh: '纖細', en: 'Slim', heightFactor: 0.93 },
  { id: 'medium', zh: '中等', en: 'Medium', heightFactor: 1 },
  { id: 'tall', zh: '高挑', en: 'Tall', heightFactor: 1.07 },
  { id: 'curvy', zh: '豐滿', en: 'Curvy', heightFactor: 1.12 },
];

export const AGES: LabeledOption[] = [
  { id: 'child', zh: '兒童', en: 'Child' },
  { id: 'teen', zh: '青少年', en: 'Teen' },
  { id: 'young', zh: '青年', en: 'Young adult' },
  { id: 'adult', zh: '成人', en: 'Adult' },
  { id: 'senior', zh: '長者', en: 'Senior' },
];

export const VOICES: LabeledOption[] = [
  { id: 'cheerful', zh: '活潑', en: 'Cheerful' },
  { id: 'warm', zh: '溫柔', en: 'Warm' },
  { id: 'calm', zh: '沉穩', en: 'Calm' },
  { id: 'playful', zh: '俏皮', en: 'Playful' },
  { id: 'deep', zh: '低沉', en: 'Deep' },
];

export const PET_SPECIES: LabeledOption[] = [
  { id: 'cat', zh: '貓', en: 'Cat' },
  { id: 'dog', zh: '狗', en: 'Dog' },
  { id: 'rabbit', zh: '兔子', en: 'Rabbit' },
  { id: 'bird', zh: '鳥', en: 'Bird' },
  { id: 'hamster', zh: '倉鼠', en: 'Hamster' },
];

export const PET_FUR_COLORS: ColorOption[] = [
  { id: 'orange', zh: '橘色', en: 'Orange', hex: '#e8a15c' },
  { id: 'white', zh: '白色', en: 'White', hex: '#f4f1ea' },
  { id: 'black', zh: '黑色', en: 'Black', hex: '#2f2f35' },
  { id: 'brown', zh: '棕色', en: 'Brown', hex: '#8b5e3c' },
  { id: 'gray', zh: '灰色', en: 'Gray', hex: '#9a9aa2' },
];

export const PET_PATTERNS: LabeledOption[] = [
  { id: 'solid', zh: '純色', en: 'Solid' },
  { id: 'tabby', zh: '虎斑', en: 'Tabby' },
  { id: 'spotted', zh: '斑點', en: 'Spotted' },
  { id: 'striped', zh: '條紋', en: 'Striped' },
  { id: 'tuxedo', zh: '燕尾服', en: 'Tuxedo' },
];

export const PET_SOUNDS: LabeledOption[] = [
  { id: 'soft', zh: '輕柔', en: 'Soft' },
  { id: 'bright', zh: '清亮', en: 'Bright' },
  { id: 'shy', zh: '害羞', en: 'Shy' },
  { id: 'playful', zh: '俏皮', en: 'Playful' },
  { id: 'grumpy', zh: '傲嬌', en: 'Grumpy' },
];

export const PLANT_SPECIES: LabeledOption[] = [
  { id: 'rose', zh: '玫瑰', en: 'Rose' },
  { id: 'sunflower', zh: '向日葵', en: 'Sunflower' },
  { id: 'lavender', zh: '薰衣草', en: 'Lavender' },
  { id: 'tomato', zh: '番茄', en: 'Tomato' },
  { id: 'herb', zh: '香草', en: 'Herb' },
  { id: 'succulent', zh: '多肉植物', en: 'Succulent' },
];

export const POT_STYLES: PotStyleOption[] = [
  { id: 'terracotta', zh: '陶土盆', en: 'Terracotta', color: '#c9785a' },
  { id: 'ceramic', zh: '陶瓷盆', en: 'Ceramic', color: '#e9e4d8' },
  { id: 'wood', zh: '木盆', en: 'Wood', color: '#9b6b43' },
  { id: 'white', zh: '白瓷盆', en: 'White', color: '#f7f7f2' },
  { id: 'blue', zh: '藍釉盆', en: 'Blue', color: '#4f7ea8' },
];

export const GROWTH_SPEEDS: GrowthSpeedOption[] = [
  { id: 'slow', zh: '慢速', en: 'Slow', multiplier: 0.6 },
  { id: 'normal', zh: '一般', en: 'Normal', multiplier: 1 },
  { id: 'fast', zh: '快速', en: 'Fast', multiplier: 1.8 },
];

export interface Customization {
  character: {
    hairStyle: string;
    hairColor: string;
    skinTone: string;
    outfit: string;
    bodyType: string;
    age: string;
    voice: string;
    photoDataUrl?: string;
  };
  pet: {
    species: string;
    furColor: string;
    pattern: string;
    name: string;
    names: { cat: string; dog: string };
    sound: string;
  };
  plant: {
    species: string;
    potStyle: string;
    name: string;
    growthSpeed: string;
  };
  updatedAt: number;
}

const DEFAULT_CUSTOMIZATION = {
  character: {
    hairStyle: 'bob',
    hairColor: 'black',
    skinTone: 'light',
    outfit: 'cardigan',
    bodyType: 'medium',
    age: 'young',
    voice: 'warm',
  },
  pet: {
    species: 'cat',
    furColor: 'orange',
    pattern: 'solid',
    name: '小橘',
    names: { cat: '小橘', dog: '旺財' },
    sound: 'soft',
  },
  plant: {
    species: 'rose',
    potStyle: 'terracotta',
    name: '小花',
    growthSpeed: 'normal',
  },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function pickId(options: { id: string }[], value: unknown, fallback: string): string {
  return typeof value === 'string' && options.some((o) => o.id === value) ? value : fallback;
}

function sanitizeName(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = sanitizeUntrusted(value, 24);
  return cleaned.length > 0 ? cleaned : fallback;
}

export function defaultCustomization(): Customization {
  return {
    character: { ...DEFAULT_CUSTOMIZATION.character },
    pet: { ...DEFAULT_CUSTOMIZATION.pet, names: { ...DEFAULT_CUSTOMIZATION.pet.names } },
    plant: { ...DEFAULT_CUSTOMIZATION.plant },
    updatedAt: Date.now(),
  };
}

export function sanitizeCustomization(raw: unknown): Customization {
  const d = defaultCustomization();
  if (!isRecord(raw)) return d;
  const rc = isRecord(raw.character) ? raw.character : {};
  const rp = isRecord(raw.pet) ? raw.pet : {};
  const rl = isRecord(raw.plant) ? raw.plant : {};

  const character: Customization['character'] = {
    hairStyle: pickId(HAIR_STYLES, rc.hairStyle, d.character.hairStyle),
    hairColor: pickId(HAIR_COLORS, rc.hairColor, d.character.hairColor),
    skinTone: pickId(SKIN_TONES, rc.skinTone, d.character.skinTone),
    outfit: pickId(OUTFITS, rc.outfit, d.character.outfit),
    bodyType: pickId(BODY_TYPES, rc.bodyType, d.character.bodyType),
    age: pickId(AGES, rc.age, d.character.age),
    voice: pickId(VOICES, rc.voice, d.character.voice),
  };
  if (
    typeof rc.photoDataUrl === 'string' &&
    rc.photoDataUrl.startsWith('data:image/') &&
    rc.photoDataUrl.length <= 300000
  ) {
    character.photoDataUrl = rc.photoDataUrl;
  }

  const rawNames = isRecord(rp.names) ? rp.names : {};
  const species = pickId(PET_SPECIES, rp.species, d.pet.species);
  const legacyName =
    species === 'dog'
      ? d.pet.names.dog
      : d.pet.names.cat;
  const pet: Customization['pet'] = {
    species,
    furColor: pickId(PET_FUR_COLORS, rp.furColor, d.pet.furColor),
    pattern: pickId(PET_PATTERNS, rp.pattern, d.pet.pattern),
    name: sanitizeName(rp.name, legacyName),
    names: {
      cat: sanitizeName(rawNames.cat ?? (species === 'dog' ? undefined : rp.name), d.pet.names.cat),
      dog: sanitizeName(rawNames.dog ?? (species === 'dog' ? rp.name : undefined), d.pet.names.dog),
    },
    sound: pickId(PET_SOUNDS, rp.sound, d.pet.sound),
  };

  const plant: Customization['plant'] = {
    species: pickId(PLANT_SPECIES, rl.species, d.plant.species),
    potStyle: pickId(POT_STYLES, rl.potStyle, d.plant.potStyle),
    name: sanitizeName(rl.name, d.plant.name),
    growthSpeed: pickId(GROWTH_SPEEDS, rl.growthSpeed, d.plant.growthSpeed),
  };

  const updatedAt =
    typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt)
      ? raw.updatedAt
      : d.updatedAt;

  return { character, pet, plant, updatedAt };
}

export function loadCustomization(): Customization {
  const raw = readJSON<unknown>(KEYS.customize, null);
  if (raw === null || raw === undefined) return defaultCustomization();
  return sanitizeCustomization(raw);
}

export function saveCustomization(c: Customization): void {
  writeJSON(KEYS.customize, c);
}

export function resetCustomization(): Customization {
  const d = defaultCustomization();
  saveCustomization(d);
  return d;
}


/** 第六階段：貓狗獨立名字（en 模式預設名本地化）。 */
export function petDisplayName(c: Customization | null | undefined, id: 'cat' | 'dog', lang: 'zh' | 'en'): string {
  const names = c?.pet?.names;
  const raw = names?.[id] || (id === 'cat' ? '小橘' : '旺財');
  if (lang === 'en') {
    if (raw === '小橘') return 'Mikan';
    if (raw === '旺財') return 'Lucky';
  }
  return raw;
}

export function potTintFor(potStyle: string | undefined): string {
  const map: Record<string, string> = {
    terracotta: 'none',
    ceramic: 'hue-rotate(160deg) saturate(0.75)',
    wood: 'sepia(0.45) saturate(0.85)',
    white: 'grayscale(0.75) brightness(1.25)',
    blue: 'hue-rotate(190deg) saturate(1.1)',
  };
  return map[potStyle || 'terracotta'] || 'none';
}
