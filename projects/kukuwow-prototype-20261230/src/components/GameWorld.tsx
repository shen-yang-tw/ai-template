'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { translate } from '@/lib/i18n';
import type { Lang } from '@/lib/i18n';
import type { Period } from '@/lib/life';
import { SCENES, SCENE_IDS, isSceneId } from '@/lib/scenes';
import type { SceneId } from '@/lib/scenes';
import { getFestival } from '@/lib/festival';
import type { FestivalInfo } from '@/lib/festival';
import {
  SEED_KINDS,
  effectiveElapsedDays,
  getDaysToNextStage,
  getPlantStage,
  kindKey,
  sowPlot,
  stageKey,
  waterPlot,
} from '@/lib/garden';
import type { GardenPlot, PlantStage, SeedKind } from '@/lib/garden';
import { KEYS, readJSON, readString, writeJSON, writeString } from '@/lib/storage';
import {
  clampPos,
  getObjectState,
  getSceneObjects,
  objectAssetPath,
  readWorldState,
  setObjectState,
  writeWorldState,
} from '@/lib/world';
import type { ObjectState, WorldObjDef, WorldState } from '@/lib/world';
import { HAIR_COLORS, PET_SPECIES, SKIN_TONES, petDisplayName } from '@/lib/customize';
import type { Customization } from '@/lib/customize';
import type { GrowthState } from '@/lib/growth';
import PanoramaScene from '@/components/PanoramaScene';
import PixiSpineActor from '@/components/PixiSpineActor';
import type { ActorAnim } from '@/components/PixiSpineActor';
import ObjectSpinner from '@/components/ObjectSpinner';

export type GameTarget = 'sprite' | 'male' | 'female' | 'cat' | 'dog';

interface Props {
  lang: Lang;
  period: Period;
  nowMs: number;
  daysTogether: number;
  profileName: string;
  homeStyle: 'default' | 'night' | 'festival';
  activeTarget: GameTarget;
  bubbles: { male: string; female: string; cat: string; dog: string };
  outfit: 'cardigan' | 'tee' | 'stripe' | 'hoodie' | 'dress';
  customize?: Customization;
  growth?: GrowthState;
  voiceSpeaking?: string | null;
  onCharacterClick: (id: 'male' | 'female') => void;
  onPetClick: (id: 'cat' | 'dog') => void;
  onPetFeed?: (id: 'cat' | 'dog') => void;
  onPetPet?: (id: 'cat' | 'dog') => void;
  onAffinityPlus: (n: number) => void;
  onAudioEvent: (kind: 'meow' | 'bark' | 'splash' | 'tea' | 'magic' | string) => void;
  onLog: (key: string) => void;
  onToast: (msg: string) => void;
  gardenDayOverride: number | null;
  togetherAction?: { kind: 'tea' | 'read' | 'music' | 'play' | 'tidy'; seq: number; target: GameTarget } | null;
}

interface Anchor { x: number; y: number; size: number; pose: 'sit' | 'stand' | 'walk' }
const ACTOR_ANCHORS: Record<SceneId, { male?: Anchor; female?: Anchor; cat?: Anchor; dog?: Anchor; pot?: Anchor }> = {
  living: {
    male: { x: 43, y: 88, size: 26, pose: 'stand' },
    female: { x: 58, y: 88, size: 25, pose: 'stand' },
    cat: { x: 22, y: 93, size: 8, pose: 'sit' },
    dog: { x: 80, y: 93, size: 8, pose: 'sit' },
    pot: { x: 6, y: 80, size: 11, pose: 'stand' },
  },
  bedroom: {
    male: { x: 42, y: 88, size: 25, pose: 'stand' },
    female: { x: 58, y: 88, size: 24, pose: 'stand' },
    cat: { x: 25, y: 93, size: 8, pose: 'sit' },
    dog: { x: 80, y: 93, size: 8, pose: 'stand' },
    pot: { x: 6, y: 80, size: 11, pose: 'stand' },
  },
  kitchen: {
    male: { x: 42, y: 88, size: 25, pose: 'stand' },
    female: { x: 58, y: 88, size: 24, pose: 'stand' },
    pot: { x: 6, y: 80, size: 11, pose: 'stand' },
  },
  bathroom: {
    pot: { x: 6, y: 80, size: 11, pose: 'stand' },
  },
  courtyard: {
    male: { x: 20, y: 87, size: 21, pose: 'walk' },
    female: { x: 81, y: 87, size: 20, pose: 'walk' },
    cat: { x: 11, y: 93, size: 8, pose: 'walk' },
    dog: { x: 90, y: 93, size: 8, pose: 'walk' },
    pot: { x: 5, y: 84, size: 10, pose: 'stand' },
  },
};

function housePlantStage(days: number): PlantStage {
  if (days <= 1) return 'sprout';
  if (days <= 3) return 'bud';
  return 'bloom';
}

function Koi({ color, feeding, startled, variant, testid }: { color: string; feeding: boolean; startled: boolean; variant: 'a' | 'b'; testid: string }) {
  return (
    <span className={`koi koi-${variant} ${feeding ? 'koi-feed' : ''} ${startled ? 'koi-startle' : ''}`} data-testid={testid} data-fish-action={startled ? 'startle-jump' : feeding ? 'gather' : 'swim'} aria-hidden="true">
      <svg viewBox="0 0 100 46">
        <path d="M8 23 Q30 6 62 16 Q78 20 92 12 Q86 23 92 34 Q78 26 62 30 Q30 40 8 23 Z" fill={color} stroke="#7a4a32" strokeWidth="2.5" />
        <path d="M60 18 Q68 8 76 6 M60 28 Q68 38 76 40" stroke={color} strokeWidth="6" fill="none" strokeLinecap="round" opacity="0.8" />
        <circle cx="28" cy="21" r="3" fill="#3a2a1c" />
        <path d="M34 12 Q42 4 52 2 Q48 12 42 14 Z" fill={color} opacity="0.85" />
      </svg>
    </span>
  );
}

function Turtle({ startled }: { startled: boolean }) {
  return (
    <span className={`turtle ${startled ? 'turtle-hide' : ''}`} data-testid="pond-turtle" aria-hidden="true">
      <svg viewBox="0 0 84 56">
        <ellipse cx="40" cy="32" rx="26" ry="17" fill="#7da36a" stroke="#4f6f42" strokeWidth="2.5" />
        <path d="M28 24 q12 -8 26 0 M26 34 q16 8 30 0 M40 18 v28" stroke="#4f6f42" strokeWidth="2" fill="none" opacity="0.6" />
        {!startled && (<><circle cx="70" cy="26" r="7" fill="#8fb67a" stroke="#4f6f42" strokeWidth="2" /><circle cx="72" cy="24" r="1.8" fill="#2f2a20" /></>)}
        <path d="M16 38 q-8 4 -6 10 M52 42 q4 6 -2 10" stroke="#4f6f42" strokeWidth="5" strokeLinecap="round" />
      </svg>
    </span>
  );
}

export default function GameWorld({
  lang, period, nowMs, daysTogether, profileName, homeStyle, activeTarget, bubbles, outfit, customize, growth, voiceSpeaking,
  onCharacterClick, onPetClick, onPetFeed, onPetPet, onAffinityPlus, onAudioEvent, onLog, onToast, gardenDayOverride, togetherAction,
}: Props) {
  const t = useCallback((key: string, vars?: Record<string, string>) => translate(lang, key, vars), [lang]);
  const [scene, setScene] = useState<SceneId>('living');
  const sceneRef = useRef<SceneId>('living');
  sceneRef.current = scene;
  const [panoYaw, setPanoYaw] = useState(0);
  const [respondId, setRespondId] = useState<string | null>(null);
  const [petAction, setPetAction] = useState<Record<string, string>>({});
  const [plants, setPlants] = useState<(GardenPlot | null)[]>([null, null, null]);
  const [seedPlotId, setSeedPlotId] = useState<number | null>(null);
  const [petCard, setPetCard] = useState<'cat' | 'dog' | null>(null);
  const [houseWateredAt, setHouseWateredAt] = useState<number | null>(null);
  const [waterPulse, setWaterPulse] = useState(0);
  const [spinner, setSpinner] = useState<{
    sheetId: string; objectId: string; title: string; plotId: number | null; housePlant: boolean; stage?: PlantStage; kind?: SeedKind;
  } | null>(null);
  const [pondState, setPondState] = useState<{ reaction: 'idle' | 'startled' | 'feeding'; message: string; seq: number }>({ reaction: 'idle', message: '', seq: 0 });
  const [pavilionMessage, setPavilionMessage] = useState('');
  const [festivalMessage, setFestivalMessage] = useState('');
  const [dateOverride, setDateOverride] = useState('');
  const [worldState, setWorldState] = useState<WorldState>({});
  const worldRef = useRef<HTMLDivElement | null>(null);
  const objDragRef = useRef<{ pointerId: number; id: string; startX: number; startY: number; startPctX: number; startPctY: number; startMs: number; moved: boolean } | null>(null);
  const longPressRef = useRef<number | null>(null);
  const suppressClickRef = useRef(0);
  const charTimerRef = useRef<number | null>(null);
  const petTimerRef = useRef<number | null>(null);
  const petTimersRef = useRef<Record<string, number | null>>({ cat: null, dog: null });
  const pondTimerRef = useRef<number | null>(null);
  const pavilionTimerRef = useRef<number | null>(null);
  const festivalTimerRef = useRef<number | null>(null);

  const switchScene = useCallback((id: SceneId) => {
    setScene(id);
    setPetCard(null);
    writeString(KEYS.scene, id);
    setSpinner(null);
    setSeedPlotId(null);
    setFestivalMessage('');
    setPavilionMessage('');
    setPanoYaw(0);
    try {
      window.dispatchEvent(new CustomEvent('kw-scene-changed', { detail: id }));
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sc = params.get('scene');
    const saved = readString(KEYS.scene);
    if (isSceneId(sc)) setScene(sc);
    else if (isSceneId(saved)) setScene(saved);
    const d = params.get('date') || '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(d)) setDateOverride(d);
    const sg = readJSON<(GardenPlot | null)[] | null>(KEYS.garden, null);
    if (Array.isArray(sg) && sg.length === 3) setPlants(sg);
    else {
      const init: (GardenPlot | null)[] = [sowPlot(0, 'herb', Date.now()), null, null];
      setPlants(init);
      writeJSON(KEYS.garden, init);
    }
    setWorldState(readWorldState());
    const hw = readJSON<number | null>('kw_house_water_v1', null);
    if (typeof hw === 'number' && Number.isFinite(hw)) setHouseWateredAt(hw);
    const onSetScene = (ev: Event) => {
      const detail = (ev as CustomEvent<string>).detail;
      if (isSceneId(detail)) switchScene(detail);
    };
    window.addEventListener('kw-set-scene', onSetScene as EventListener);
    const onClosePetCard = () => setPetCard(null);
    window.addEventListener('kw-close-pet-card', onClosePetCard);
    const onDataCleared = () => {
      setPlants([null, null, null]);
      setScene('living');
      setSpinner(null);
      setSeedPlotId(null);
      setPondState({ reaction: 'idle', message: '', seq: 0 });
      setPavilionMessage('');
      setFestivalMessage('');
      setWorldState({});
    };
    window.addEventListener('kw-data-cleared', onDataCleared);
    return () => {
      window.removeEventListener('kw-set-scene', onSetScene as EventListener);
      window.removeEventListener('kw-close-pet-card', onClosePetCard);
      window.removeEventListener('kw-data-cleared', onDataCleared);
    };
  }, [switchScene]);

  useEffect(() => () => {
    [charTimerRef, petTimerRef, pondTimerRef, pavilionTimerRef, festivalTimerRef, longPressRef].forEach((r) => {
      if (r.current !== null) window.clearTimeout(r.current);
    });
    Object.values(petTimersRef.current).forEach((id) => { if (id !== null) window.clearTimeout(id); });
  }, []);

  const festival: FestivalInfo = useMemo(() => {
    if (dateOverride) {
      const d = new Date(`${dateOverride}T12:00:00`);
      if (!Number.isNaN(d.getTime())) return getFestival(d);
    }
    return getFestival(new Date(nowMs || Date.now()));
  }, [dateOverride, nowMs]);

  const base = process.env.NEXT_PUBLIC_BASE_PATH || '';
  const now = nowMs || Date.now();
  const effectiveDateLabel = dateOverride || new Date(now).toISOString().slice(0, 10);
  const isCourtyard = scene === 'courtyard';
  const gardenDayLabel = gardenDayOverride !== null ? `?gardenDay=${gardenDayOverride}` : '';
  const def = SCENES[scene];
  const defs = useMemo(() => getSceneObjects(scene), [scene]);
  const maleName = profileName.trim() || t('characterMaleName');
  const femaleName = t('characterFemaleName');
  const petSpecies = customize?.pet.species || 'cat';
  const catName = petDisplayName(customize, 'cat', lang);
  const dogName = petDisplayName(customize, 'dog', lang);
  const petNameFor = (id: 'cat' | 'dog') => (id === 'cat' ? catName : dogName);
  const petSpeciesLabel = (() => {
    const sp = PET_SPECIES.find((x) => x.id === (petCard === 'dog' ? 'dog' : petSpecies));
    return sp ? (lang === 'zh' ? sp.zh : sp.en) : (lang === 'zh' ? '貓' : 'Cat');
  })();

  const updateObject = useCallback((sceneId: SceneId, id: string, patch: Partial<ObjectState>) => {
    const latest = readWorldState();
    const defObj = getSceneObjects(sceneId).find((o) => o.id === id);
    if (!defObj) return;
    const cur = getObjectState(latest, sceneId, defObj);
    const next = setObjectState(latest, sceneId, id, { ...cur, ...patch });
    writeWorldState(next);
    setWorldState(next);
  }, []);

  const stageForPlot = useCallback((idx: number): PlantStage => {
    const plot = plants[idx];
    if (!plot) return 'seed';
    return getPlantStage(effectiveElapsedDays(plot.plantedAt, now, gardenDayOverride));
  }, [gardenDayOverride, now, plants]);

  const openSpinner = useCallback((args: { sheetId: string; objectId: string; title: string; plotId?: number | null; housePlant?: boolean }) => {
    setSpinner({
      sheetId: args.sheetId,
      objectId: args.objectId,
      title: args.title,
      plotId: args.plotId ?? null,
      housePlant: Boolean(args.housePlant),
      stage: args.plotId !== null && args.plotId !== undefined ? stageForPlot(args.plotId) : housePlantStage(daysTogether),
      kind: args.plotId !== null && args.plotId !== undefined ? plants[args.plotId]?.kind : undefined,
    });
  }, [daysTogether, plants, stageForPlot]);

  const handleSow = useCallback((plotId: number, kind: SeedKind) => {
    const next = [...plants];
    next[plotId] = sowPlot(plotId, kind, Date.now());
    setPlants(next);
    writeJSON(KEYS.garden, next);
    setSeedPlotId(null);
    onToast(t('gardenSownToast', { kind: t(kindKey(kind)) }));
    onAudioEvent('tea');
    onLog('recordPlantCard');
  }, [onAudioEvent, onLog, onToast, plants, t]);

  const handleWater = useCallback((plotId: number) => {
    const plot = plants[plotId];
    if (!plot) return;
    const next = [...plants];
    next[plotId] = waterPlot(plot, Date.now());
    setPlants(next);
    writeJSON(KEYS.garden, next);
    onToast(t('wateredToast'));
    onAudioEvent('splash');
    onLog('recordPlantCard');
    setWaterPulse((n) => n + 1);
  }, [onAudioEvent, onLog, onToast, plants]);

  const handleWaterHouse = useCallback(() => {
    const nowTs = Date.now();
    setHouseWateredAt(nowTs);
    writeJSON('kw_house_water_v1', nowTs);
    onToast(t('wateredToast'));
    onAudioEvent('splash');
    onLog('recordPlantCard');
    setWaterPulse((n) => n + 1);
  }, [onAudioEvent, onLog, onToast, t]);

  const pondAction = useCallback((action: 'throw' | 'feed') => {
    const msg = t(action === 'throw' ? 'pondThrowMsg' : 'pondFeedMsg');
    setPondState((prev) => ({ reaction: action === 'throw' ? 'startled' : 'feeding', message: msg, seq: prev.seq + 1 }));
    onAudioEvent('splash');
    onLog(action === 'throw' ? 'recordPondThrow' : 'recordPondFeed');
    if (pondTimerRef.current !== null) window.clearTimeout(pondTimerRef.current);
    pondTimerRef.current = window.setTimeout(() => setPondState((prev) => ({ ...prev, reaction: 'idle' })), 2800);
  }, [onAudioEvent, onLog, t]);

  const doFestivalActivity = useCallback(() => {
    if (festival.id === 'none') return;
    setFestivalMessage(t(festival.messageKey));
    onAudioEvent('magic');
    onAffinityPlus(2);
    onLog('recordFestival');
    if (festivalTimerRef.current !== null) window.clearTimeout(festivalTimerRef.current);
    festivalTimerRef.current = window.setTimeout(() => setFestivalMessage(''), 6000);
  }, [festival, onAffinityPlus, onAudioEvent, onLog, t]);

  const triggerRespond = useCallback((id: string) => {
    setRespondId(id);
    if (charTimerRef.current !== null) window.clearTimeout(charTimerRef.current);
    charTimerRef.current = window.setTimeout(() => setRespondId(null), 1600);
  }, []);

  const petReact = useCallback((id: 'cat' | 'dog', action: string, sound: string) => {
    setPetAction((prev) => ({ ...prev, [id]: action }));
    const prev = petTimersRef.current[id];
    if (prev !== null && prev !== undefined) window.clearTimeout(prev);
    petTimersRef.current[id] = window.setTimeout(() => setPetAction((prev) => ({ ...prev, [id]: '' })), 2200);
    onAudioEvent(sound);
  }, [onAudioEvent]);

  // 長按 / 雙擊物件開啟 8 格 360 檢視（取消小按鈕）
  const startLongPress = useCallback((e: ReactPointerEvent<HTMLElement>, opener: () => void) => {
    if ((e.target as HTMLElement).closest('button')) return;
    if (longPressRef.current !== null) window.clearTimeout(longPressRef.current);
    longPressRef.current = window.setTimeout(() => {
      suppressClickRef.current = Date.now() + 500;
      opener();
    }, 480);
  }, []);
  const cancelLongPress = useCallback(() => {
    if (longPressRef.current !== null) {
      window.clearTimeout(longPressRef.current);
      longPressRef.current = null;
    }
  }, []);

  const onObjPointerDown = useCallback((e: ReactPointerEvent<HTMLDivElement>, d: WorldObjDef, st: ObjectState) => {
    if ((e.target as HTMLElement).closest('button')) return;
    e.stopPropagation();
    objDragRef.current = { pointerId: e.pointerId, id: d.id, startX: e.clientX, startY: e.clientY, startPctX: st.x, startPctY: st.y, startMs: Date.now(), moved: false };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  }, []);
  const onObjPointerMove = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = objDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) < 6) return;
    if (!drag.moved) cancelLongPress();
    drag.moved = true;
    const world = worldRef.current;
    if (!world) return;
    const rect = world.getBoundingClientRect();
    const clamped = clampPos(drag.startPctX + (dx / Math.max(1, rect.width)) * 100, drag.startPctY + (dy / Math.max(1, rect.height)) * 100);
    e.currentTarget.style.left = `${clamped.x}%`;
    e.currentTarget.style.top = `${clamped.y}%`;
    updateObject(scene, drag.id, { x: clamped.x, y: clamped.y });
  }, [cancelLongPress, scene, updateObject]);
  const onObjPointerUp = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = objDragRef.current;
    cancelLongPress();
    if (!drag || drag.pointerId !== e.pointerId) return;
    objDragRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    if (drag.moved || Date.now() - drag.startMs >= 450) suppressClickRef.current = Date.now() + 400;
  }, [cancelLongPress]);

  const stageForPlotLive = stageForPlot;
  const plantCardFacts = useMemo(() => {
    if (!spinner) return null;
    if (spinner.plotId !== null && spinner.plotId !== undefined) {
      const plot = plants[spinner.plotId];
      if (!plot) return null;
      const elapsed = effectiveElapsedDays(plot.plantedAt, now, gardenDayOverride);
      return {
        title: t('plantCardTitle'), kind: t(kindKey(plot.kind)), stage: t(stageKey(getPlantStage(elapsed))),
        days: Math.floor(elapsed), next: getDaysToNextStage(elapsed), wateredAt: plot.wateredAt as number | null, plotId: spinner.plotId,
      };
    }
    if (spinner.housePlant) {
      const st = housePlantStage(daysTogether);
      return {
        title: t('plantCardHouseTitle'), kind: t('housePlantKind'), stage: t(stageKey(st)), days: daysTogether,
        next: getDaysToNextStage(daysTogether), wateredAt: houseWateredAt as number | null, plotId: null as number | null,
      };
    }
    return null;
  }, [daysTogether, gardenDayOverride, houseWateredAt, now, plants, spinner, t]);

  const sceneIdx = SCENE_IDS.indexOf(scene);
  const prevScene = SCENE_IDS[(sceneIdx - 1 + SCENE_IDS.length) % SCENE_IDS.length];
  const nextScene = SCENE_IDS[(sceneIdx + 1) % SCENE_IDS.length];

  // 依場景分層（視差不同速度）；Plx 係數：家具 0.35、人物動物 0.8、前景盆栽 1.3
  const yaw = panoYaw;

  const outfits = ['cardigan', 'tee', 'stripe', 'hoodie', 'dress'];
  const outfitKey = outfits.includes(customize?.character.outfit || '') ? (customize?.character.outfit as string) : (outfits.includes(outfit) ? outfit : 'cardigan');
  const hairHex = HAIR_COLORS.find((c) => c.id === customize?.character.hairColor)?.hex || '#1f1f24';
  const skinHex = SKIN_TONES.find((c) => c.id === customize?.character.skinTone)?.hex || '#f1cfb4';
  const potFilterMap: Record<string, string> = { terracotta: 'none', ceramic: 'hue-rotate(160deg) saturate(0.75)', wood: 'sepia(0.45) saturate(0.85)', white: 'grayscale(0.75) brightness(1.25)', blue: 'hue-rotate(195deg) saturate(1.1)' };
  const potFilter = potFilterMap[customize?.plant.potStyle || 'terracotta'] || 'none';

  const renderObject = (d: WorldObjDef) => {
    const anchor = ACTOR_ANCHORS[scene][d.id as 'male' | 'female' | 'cat' | 'dog' | 'pot'];
    const st = anchor ? { ...getObjectState(worldState, scene, d), x: anchor.x, y: anchor.y } : getObjectState(worldState, scene, d);
    const isChar = d.type === 'character';
    const isPet = d.type === 'pet';
    const isPot = d.type === 'plant';
    const isGardenPot = d.id.startsWith('pot-garden');
    const isSprite = d.type === 'sprite';
    if (isSprite) return null;
    const petId = d.id as 'cat' | 'dog';
    const label = isChar ? (d.id === 'male' ? maleName : femaleName) : isPet ? petNameFor(petId) : t(d.labelKey);
    const tgt = togetherAction?.target;
    const isTogether = Boolean(togetherAction && ((isChar && (tgt === 'male' || tgt === 'female')) || (isPet && tgt === d.id)));
    const speaking = Boolean(voiceSpeaking && (voiceSpeaking === d.id || (isPet && d.id === 'cat' && voiceSpeaking === 'pet'))) || (isChar && respondId === d.id) || isTogether;
    const poseBase: 'sit' | 'stand' | 'walk' = anchor?.pose || 'stand';
    const anim: ActorAnim = isChar
      ? respondId === d.id ? 'respond' : isTogether ? 'together' : poseBase === 'walk' ? 'walk' : poseBase === 'sit' ? 'sit' : 'idle'
      : isPet
        ? isTogether || Boolean(petAction[d.id]) ? 'respond' : poseBase === 'sit' ? 'sit' : poseBase === 'walk' ? 'walk' : 'idle'
        : 'idle';
    const actorSpecies = isPet ? (d.id === 'cat' ? petSpecies : 'dog') : d.id;
    const actorKey = isChar ? `${d.id}-${outfitKey}` : actorSpecies;
    const sizePct = anchor?.size || d.size;
    const growthScale = isChar ? (growth?.heightFactor || 1) : 1;
    const bodyTypeFactor = isChar && customize ? (customize.character.bodyType === 'tall' ? 1.06 : customize.character.bodyType === 'petite' ? 0.92 : 1) : 1;
    const plantIdx = isGardenPot ? Number(d.id.split('-').pop()) : -1;
    const plot = isGardenPot ? plants[plantIdx] : null;
    const plantKind = isGardenPot ? (plot ? plot.kind : 'empty') : (customize?.plant.species || 'rose');
    const plantStage: PlantStage = isGardenPot ? (plot ? stageForPlotLive(plantIdx) : 'seed') : housePlantStage(daysTogether);
    const plantSheetId = isGardenPot ? (plot ? `plant-${plot.kind}-${plantStage}` : 'plant-empty') : `plant-${plantKind}-${plantStage}`;

    const spinnerOpen = () => {
      if (isGardenPot) {
        openSpinner({ sheetId: plantSheetId, objectId: d.id, title: `${t(d.labelKey)} · ${t('potViewerTitle')}`, plotId: plantIdx });
      } else if (isPot) {
        openSpinner({ sheetId: plantSheetId, objectId: d.id, title: `${label} · ${t('potViewerTitle')}`, housePlant: true });
      } else if (isChar || isPet) {
        openSpinner({ sheetId: actorSpecies, objectId: d.id, title: `${label} · ${t('objectViewerTitle', { name: label })}` });
      } else {
        openSpinner({ sheetId: d.id, objectId: d.id, title: `${label} · ${t('objectViewerTitle', { name: label })}` });
      }
    };

    const shared = {
      key: d.id,
      className: `world-object ${isChar ? `actor-obj char-${d.id}` : isPet ? `actor-obj pet-${d.id}` : isPot ? `pot-object ${isGardenPot ? 'is-garden-pot' : 'is-house-pot'}` : `furniture-object object-${d.id}`}${activeTarget === d.id ? ' is-selected' : ''}`,
      'data-world-object': 'true',
      'data-scene-object': 'true',
      'data-testid': isChar || isPet ? `${isChar ? 'character' : 'pet'}-${d.id}` : d.id === 'pot-house' ? 'pot-house' : isGardenPot ? d.id : isPot ? `pot-${d.id}` : `object-${d.id}`,
      'data-object-id': d.id,
      'data-object-type': d.type,
      'data-species': isPet ? actorSpecies : undefined,
      'data-outfit': isChar ? (customize?.character.outfit || outfit) : undefined,
      'data-actor-key': isChar || isPet ? actorKey : undefined,
      'data-hair-style': isChar ? customize?.character.hairStyle : undefined,
      'data-hair-color': isChar ? customize?.character.hairColor : undefined,
      'data-skin-tone': isChar ? customize?.character.skinTone : undefined,
      'data-body-type': isChar ? customize?.character.bodyType : undefined,
      'data-voice': isChar ? customize?.character.voice : undefined,
      'data-pose': isChar || isPet ? poseBase : undefined,
      'data-age-stage': isChar ? growth?.humanStage : undefined,
      'data-age-years': isChar && growth ? growth.ageYears.toFixed(1) : undefined,
      'data-growth-stage': isPet && growth ? growth.petStage : undefined,
      'data-anchor': `${st.x},${st.y}`,
      'data-stage': isPot ? plantStage : undefined,
      'data-kind': isGardenPot ? (plot?.kind || 'empty') : (isPot ? plantKind : undefined),
      'data-plant-kind': isPot ? plantKind : undefined,
      'data-plant-layered': isPot ? 'true' : undefined,
      'data-pot-style': isPot ? customize?.plant.potStyle : undefined,
      'data-plant-species': isPot ? customize?.plant.species : undefined,
      'data-watered': isPot && !isGardenPot ? (houseWateredAt ? 'true' : 'false') : undefined,
      style: { left: `${st.x}%`, top: `${st.y}%`, height: `${sizePct}%` } as React.CSSProperties,
      onPointerDown: (e: ReactPointerEvent<HTMLDivElement>) => {
        onObjPointerDown(e, d, st);
        startLongPress(e, spinnerOpen);
      },
      onPointerMove: onObjPointerMove,
      onPointerUp: onObjPointerUp,
      onPointerCancel: onObjPointerUp,
      onDoubleClick: (e: React.MouseEvent) => {
        e.stopPropagation();
        suppressClickRef.current = Date.now() + 400;
        spinnerOpen();
      },
      onClick: (e: React.MouseEvent) => {
        if (Date.now() < suppressClickRef.current) return;
        e.stopPropagation();
        if (isChar) {
          setPetCard(null);
          triggerRespond(d.id);
          onCharacterClick(d.id as 'male' | 'female');
        } else if (isPet) {
          const id = d.id as 'cat' | 'dog';
          setPetCard(id);
          petReact(id, 'tail-wag-head-up', id === 'cat' ? 'meow' : 'bark');
          onPetClick(id);
        } else if (isPot) {
          spinnerOpen();
        } else {
          spinnerOpen();
        }
      },
    };

    if (isChar || isPet) {
      return (
        <div {...shared} data-state={isChar ? (respondId === d.id ? 'responding' : 'idle') : petAction[d.id] || 'idle'} data-action={isPet ? petAction[d.id] || '' : undefined} data-together={isTogether ? 'true' : undefined} data-speaking={speaking ? 'true' : 'false'}>
          <span className="contact-shadow char-shadow" data-shadow="true" aria-hidden="true" />
          <div
            className="actor-canvas-wrap"
            style={{
              transform: `scaleY(${(growthScale * bodyTypeFactor).toFixed(3)})`,
              filter: growth && growth.hairGrey > 0 ? `grayscale(${Math.min(0.75, growth.hairGrey).toFixed(2)})` : undefined,
            }}
          >
            <PixiSpineActor actor={actorKey} anim={anim} speaking={speaking} />
            {isChar && (
              <>
                <span className="actor-mask actor-hair-tint" aria-hidden="true" style={{ backgroundColor: hairHex, WebkitMaskImage: `url(${base}/assets/stage6/spine/${actorKey}.hairmask.png)`, maskImage: `url(${base}/assets/stage6/spine/${actorKey}.hairmask.png)` }} />
                <span className="actor-mask actor-skin-tint" aria-hidden="true" style={{ backgroundColor: skinHex, WebkitMaskImage: `url(${base}/assets/stage6/spine/${actorKey}.skinmask.png)`, maskImage: `url(${base}/assets/stage6/spine/${actorKey}.skinmask.png)` }} />
              </>
            )}
          </div>
          <span className="char-name-tag" data-testid={`name-${d.id}`}>
            {label}
            {isChar && growth ? ` · ${growth.ageYears.toFixed(0)}` : ''}
          </span>
          {isPet && petAction[d.id] && (
            <span className="pet-hearts" data-testid={`pet-hearts-${d.id}`} aria-hidden="true"><i>💛</i><i>✨</i><i>💛</i></span>
          )}
          {isChar && (
            <span className="sr-only" data-testid={`actor-mouth-${d.id}`} data-speaking={speaking ? 'true' : 'false'}>{speaking ? 'open' : 'closed'}</span>
          )}
        </div>
      );
    }

    const potStyleKey = customize?.plant.potStyle || 'terracotta';
    const imgSrc = isPot
      ? (isGardenPot && !plot ? `${base}/assets/stage6/plants/empty-seed-0.webp` : `${base}/assets/stage6/plants/scene/${plantKind}-${plantStage}-${potStyleKey}.webp`)
      : `${base}/${objectAssetPath(d, { angle: st.angle })}`;
    return (
      <div {...shared} data-watered={isPot && !isGardenPot ? (houseWateredAt ? 'true' : 'false') : undefined} data-watering={waterPulse > 0 && isPot && !isGardenPot ? 'true' : undefined}>
        <span className="contact-shadow" data-shadow="true" aria-hidden="true" />
        <span className={`object-img-wrap${isPot ? ` pot-plant-wrap${isGardenPot && !plot ? ' is-empty-pot' : ''}` : ''}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={imgSrc} alt="" draggable={false} style={undefined} />
          {isGardenPot && plot && (
            <span className="garden-pot-label">
              {t(kindKey(plot.kind))}・{t(stageKey(plantStage))}
            </span>
          )}
          {isPot && !isGardenPot && houseWateredAt && waterPulse > 0 && (
            <span key={waterPulse} className="water-drops" data-testid="water-drops" aria-hidden="true"><i>💧</i><i>💧</i></span>
          )}
        </span>
        {isPot && <span className="sr-only" data-testid={`plant-green-${d.id}`}>{plantKind}-{plantStage}</span>}
        {isChar && (
          <span className="sr-only" data-testid={`actor-mouth-${d.id}`} data-speaking={speaking ? 'true' : 'false'}>{speaking ? 'open' : 'closed'}</span>
        )}
      </div>
    );
  };

  const sculptLayer = (filter: (d: WorldObjDef) => boolean, parallax: number, cls: string) => (
    <div className={`world-layer ${cls}`} data-layer={cls} style={{ transform: `translateX(${(yaw * parallax).toFixed(2)}px)` }}>
      {defs.filter(filter).map(renderObject)}
    </div>
  );

  return (
    <div
      ref={worldRef}
      className={`scene-world scene-${scene}`}
      data-testid="scene-world"
      data-scene={scene}
      data-period={period}
      data-style={homeStyle}
      data-view-angle="0"
      style={{ ['--pano-yaw' as string]: String(yaw) }}
    >
      <div className="scene-viewport" data-testid="scene-viewport">
        <PanoramaScene scene={scene} onYawChange={setPanoYaw} />
      </div>
      <div className="scene-lighting" aria-hidden="true" />
      <div className="lamp-glow" aria-hidden="true" />
      <div className="style-overlay" aria-hidden="true" />
      <div className="festival-lights" aria-hidden="true">
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <span key={i} style={{ left: `${8 + i * 12}%`, animationDelay: `${i * 0.3}s` }} />
        ))}
      </div>

      {/* 背景/家具/人物動物/前景 分層（PSV yaw 視差） */}
      {sculptLayer((d) => d.type === 'furniture', 0.35, 'layer-furniture')}
      {sculptLayer((d) => d.type === 'character' || d.type === 'pet', 0.8, 'layer-actors')}
      {sculptLayer((d) => d.type === 'plant', 1.3, 'layer-foreground')}

      {scene === 'bathroom' && (
        <div className="scene-hint bathroom-hint" data-testid="bathroom-empty-hint" role="status">
          <span aria-hidden="true">🛁</span> {t('bathroomEmptyHint')}
        </div>
      )}
      {togetherAction && (
        <div className={`together-overlay together-${togetherAction.kind}`} data-testid="together-overlay" data-kind={togetherAction.kind} data-target={togetherAction.target} role="status">
          <span className="together-emoji" aria-hidden="true">
            {togetherAction.kind === 'tea' ? '🍵 ☕ 💛' : togetherAction.kind === 'read' ? '📖 ✨' : togetherAction.kind === 'music' ? '🎵 🎶' : togetherAction.kind === 'play' ? '🎾 💛' : '🧹 ✨'}
          </span>
          <span className="together-label">{t(togetherAction.kind === 'tea' ? 'togetherTeaLabel' : togetherAction.kind === 'read' ? 'togetherReadLabel' : togetherAction.kind === 'music' ? 'togetherMusicLabel' : togetherAction.kind === 'play' ? 'togetherPlayLabel' : 'togetherTidyLabel')}</span>
        </div>
      )}

      <nav className="scene-rail" data-testid="scene-rail" aria-label={t('sceneRailLabel')}>
        <button type="button" className="scene-arrow" data-testid="scene-prev" aria-label={t('scenePrev')} onClick={() => switchScene(prevScene)}>‹</button>
        {SCENE_IDS.map((id) => (
          <button key={id} type="button" className={`scene-btn${scene === id ? ' is-active' : ''}`} data-testid={`scene-btn-${id}`} aria-pressed={scene === id} onClick={() => switchScene(id)}>
            {t(SCENES[id].nameKey)}
          </button>
        ))}
        <button type="button" className="scene-arrow" data-testid="scene-next" aria-label={t('sceneNext')} onClick={() => switchScene(nextScene)}>›</button>
      </nav>
      <span className="view-angle-badge" data-testid="view-angle" title={t('rotateHint')} data-yaw={yaw}>
        {t('viewAngle', { deg: String(((yaw % 360) + 360) % 360) })}
      </span>

      {isCourtyard && festival.id !== 'none' && (
        <div className="festival-banner" data-testid="festival-banner">
          <span className="festival-name">{festival.emoji} {t('festivalBanner', { name: t(festival.nameKey) })}</span>
          <button type="button" className="chip-btn chip-primary festival-btn" data-testid="festival-activity-btn" onClick={doFestivalActivity}>{t(festival.activityKey)}</button>
        </div>
      )}
      {isCourtyard && festivalMessage && (<div className="festival-message" data-testid="festival-message" role="status">{festivalMessage}</div>)}

      {isCourtyard && (
        <section className="pond-zone" data-testid="pond" data-fish-reaction={pondState.reaction} data-pond-seq={pondState.seq} aria-label={t('pondLabel')}>
          <div className="pond-water">
            {pondState.seq > 0 && <span key={pondState.seq} className="pond-ripple" aria-hidden="true" />}
            <Koi color="#f08a4b" variant="a" feeding={pondState.reaction === 'feeding'} startled={pondState.reaction === 'startled'} testid="pond-koi-a" />
            <Koi color="#f4efe6" variant="b" feeding={pondState.reaction === 'feeding'} startled={pondState.reaction === 'startled'} testid="pond-koi-b" />
            <Turtle startled={pondState.reaction === 'startled'} />
          </div>
          <div className="pond-controls">
            <span className="zone-title">🪷 {t('pondTitle')}</span>
            <button type="button" className="chip-btn pond-btn" data-testid="pond-throw-btn" onClick={(e) => { e.stopPropagation(); pondAction('throw'); }}>🪨 {t('pondThrow')}</button>
            <button type="button" className="chip-btn pond-btn" data-testid="pond-feed-btn" onClick={(e) => { e.stopPropagation(); pondAction('feed'); }}>🍞 {t('pondFeed')}</button>
          </div>
          {pondState.message && (<div className="zone-message" data-testid="pond-message" role="status">{pondState.message}</div>)}
        </section>
      )}

      {isCourtyard && (
        <section className="pavilion-zone" data-testid="pavilion" aria-label={t('pavilionTitle')}>
          <button type="button" className="chip-btn pavilion-btn" data-testid="pavilion-tea-btn" onClick={(e) => { e.stopPropagation(); setPavilionMessage(t('pavilionTeaMsg')); onAudioEvent('tea'); onAffinityPlus(1); onLog('recordTea'); }}>🍵 {t('pavilionTea')}</button>
          {pavilionMessage && (<div className="zone-message" data-testid="pavilion-message" role="status">{pavilionMessage}</div>)}
        </section>
      )}

      {petCard && (
        <section className={`pet-card pet-card-${petCard}`} data-testid="pet-card" data-pet-id={petCard} role="dialog" aria-label={petNameFor(petCard)}>
          <div className="pet-card-head">
            <span className="pet-card-title">{petCard === 'cat' ? '🐱' : '🐶'} {petNameFor(petCard)}</span>
            <button type="button" className="icon-close" data-testid="pet-card-close" aria-label={t('genericClose')} onClick={() => setPetCard(null)}>✕</button>
          </div>
          <div className="pet-card-meta">{t('petCardSpecies')}：{petSpeciesLabel} · {t('petCardMood')}：{petAction[petCard] ? t('petCardHappy') : t('petCardCalm')}</div>
          <p className="pet-card-text">{petCard === 'cat' ? t('petCardCatLine', { name: petNameFor('cat') }) : t('petCardDogLine', { name: petNameFor('dog') })}</p>
          <div className="pet-card-actions">
            <button type="button" className="chip-btn chip-primary" data-testid={`pet-feed-btn-${petCard}`} onClick={(e) => { e.stopPropagation(); petReact(petCard, 'eat-happy', petCard === 'cat' ? 'meow' : 'bark'); onPetFeed?.(petCard); }}>🍖 {t('petFeed')}</button>
            <button type="button" className="chip-btn" data-testid={`pet-pet-btn-${petCard}`} onClick={(e) => { e.stopPropagation(); petReact(petCard, 'purr-nuzzle', petCard === 'cat' ? 'meow' : 'bark'); onPetPet?.(petCard); }}>🤚 {t('petPet')}</button>
          </div>
        </section>
      )}
      {bubbles.male && <div className="fab-bubble" data-testid="character-bubble-male" role="status">{bubbles.male}</div>}
      {bubbles.female && <div className="fab-bubble" data-testid="character-bubble-female" role="status">{bubbles.female}</div>}
      {bubbles.cat && <div className="fab-bubble" data-testid="pet-bubble-cat" role="status">{bubbles.cat}</div>}
      {bubbles.dog && <div className="fab-bubble" data-testid="pet-bubble-dog" role="status">{bubbles.dog}</div>}

      {seedPlotId !== null && (
        <div className="modal-backdrop" data-testid="seed-chooser" onClick={(e) => { if (e.target === e.currentTarget) setSeedPlotId(null); }}>
          <section className="modal-panel seed-panel" role="dialog" aria-label={t('gardenSowTitle')}>
            <div className="card-head">
              <span className="card-head-title">🌱 {t('gardenSowTitle')}</span>
              <button type="button" className="icon-close" data-testid="seed-close" aria-label={t('genericClose')} onClick={() => setSeedPlotId(null)}>✕</button>
            </div>
            <p className="muted">{t('gardenSowHint')}</p>
            <div className="seed-grid">
              {SEED_KINDS.map((kind) => (
                <button key={kind} type="button" className="seed-card" data-testid={`seed-${kind}`} onClick={() => handleSow(seedPlotId, kind)}>
                  <span className="seed-art" aria-hidden="true">{kind === 'rose' ? '🌹' : kind === 'sunflower' ? '🌻' : kind === 'lavender' ? '💜' : kind === 'tomato' ? '🍅' : '🌿'}</span>
                  <span>{t(kindKey(kind))}</span>
                </button>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* 第五階段：8 格 sprite sheet 320° 檢視卡（無角度按鈕；拖曳連續旋轉；卡片 92vw/70vh、z-index 最高） */}
      {spinner && (
        <ObjectSpinner
          objectId={spinner.objectId}
          sheetId={spinner.sheetId}
          title={spinner.title}
          initialFrame={0}
          onClose={() => setSpinner(null)}
        >
          {plantCardFacts && (
            <div className="plant-card-inline" data-testid="plant-card" data-watered={plantCardFacts.wateredAt ? 'true' : 'false'} data-watering={waterPulse > 0 ? 'true' : 'false'}>
              <div className="plant-card-title">🌿 {plantCardFacts.title}</div>
              <dl className="plant-facts">
                <div><dt>{t('plantCardKind')}</dt><dd data-testid="plant-card-kind">{plantCardFacts.kind}</dd></div>
                <div><dt>{t('plantCardStage')}</dt><dd data-testid="plant-card-stage">{plantCardFacts.stage}</dd></div>
                <div><dt>{t('plantCardDays', { days: String(plantCardFacts.days) })}</dt><dd data-testid="plant-card-next">{plantCardFacts.next > 0 ? t('plantCardNext', { days: String(plantCardFacts.next) }) : t('plantStageBloom')}</dd></div>
                <div><dt>{t('waterPlant')}</dt><dd data-testid="plant-card-watered">{plantCardFacts.wateredAt ? t('plantCardWatered', { when: new Date(plantCardFacts.wateredAt).toLocaleTimeString(lang === 'zh' ? 'zh-TW' : 'en-US', { hour: '2-digit', minute: '2-digit' }) }) : t('plantCardNeverWatered')}</dd></div>
              </dl>
              <div className="plant-card-actions">
                {spinner.plotId !== null && plants[spinner.plotId] ? (
                  <button type="button" className="chip-btn chip-primary" data-testid="water-plant-btn" data-plot-water="true" onClick={() => handleWater(spinner.plotId as number)}>💧 {t('waterPlant')}</button>
                ) : spinner.housePlant ? (
                  <button type="button" className="chip-btn chip-primary" data-testid="water-plant-btn" data-house-water="true" onClick={handleWaterHouse}>💧 {t('waterPlant')}</button>
                ) : spinner.plotId !== null ? (
                  <button type="button" className="chip-btn chip-primary" data-testid="pot-sow-btn" onClick={() => { setSeedPlotId(spinner.plotId); setSpinner(null); }}>🌱 {t('potViewSow')}</button>
                ) : null}
              </div>
            </div>
          )}
          {spinner.plotId !== null && !plantCardFacts && (
            <button type="button" className="chip-btn chip-primary" data-testid="pot-sow-btn" onClick={() => { setSeedPlotId(spinner.plotId); setSpinner(null); }}>🌱 {t('potViewSow')}</button>
          )}
        </ObjectSpinner>
      )}

      <span className="sr-only" data-testid="scene-meta">
        {scene}|{effectiveDateLabel}|{festival.id}|{gardenDayLabel}|{t('characterMaleName')}={maleName}|{t('characterFemaleName')}={femaleName}|{t('petCatName')}={catName}|{t('petDogName')}={dogName}
      </span>
    </div>
  );
}
