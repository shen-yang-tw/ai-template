'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { translate } from '@/lib/i18n';
import type { Lang } from '@/lib/i18n';
import type { Period } from '@/lib/life';
import { SCENES, SCENE_DIRS, SCENE_IDS, isSceneId } from '@/lib/scenes';
import type { SceneDir, SceneId } from '@/lib/scenes';
import { getFestival } from '@/lib/festival';
import type { FestivalInfo } from '@/lib/festival';
import {
  SEED_KINDS,
  effectiveElapsedDays,
  getDaysToNextStage,
  getGardenOverride,
  getPlantStage,
  kindKey,
  sowPlot,
  stageKey,
  waterPlot,
} from '@/lib/garden';
import type { GardenPlot, PlantStage, SeedKind } from '@/lib/garden';
import { KEYS, readJSON, readString, writeJSON, writeString } from '@/lib/storage';
import {
  OBJECT_ANGLES,
  angleName,
  clampPos,
  getObjectState,
  getSceneObjects,
  normalizeAngle,
  objectAssetPath,
  readWorldState,
  setObjectState,
  writeWorldState,
} from '@/lib/world';
import type { ObjectAngle, ObjectState, WorldObjDef, WorldState } from '@/lib/world';
import MouthLayer from '@/components/MouthLayer';

export type GameTarget = 'sprite' | 'male' | 'female' | 'cat' | 'dog';

type Outfit = 'cardigan' | 'tee' | 'stripe';

interface Props {
  lang: Lang;
  period: Period;
  nowMs: number;
  daysTogether: number;
  profileName: string;
  homeStyle: 'default' | 'night' | 'festival';
  activeTarget: GameTarget;
  bubbles: { male: string; female: string; cat: string; dog: string };
  outfit: Outfit;
  onCharacterClick: (id: 'male' | 'female') => void;
  onPetClick: (id: 'cat' | 'dog') => void;
  onAffinityPlus: (n: number) => void;
  onAudioEvent: (kind: 'meow' | 'bark' | 'splash' | 'tea' | 'magic') => void;
  onLog: (key: string) => void;
  onToast: (msg: string) => void;
  gardenDayOverride: number | null;
}

function Koi({ color, feeding, startled, variant }: { color: string; feeding: boolean; startled: boolean; variant: 'a' | 'b' }) {
  return (
    <span className={`koi koi-${variant} ${feeding ? 'koi-feed' : ''} ${startled ? 'koi-startle' : ''}`} aria-hidden="true">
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
    <span className={`turtle ${startled ? 'turtle-hide' : ''}`} aria-hidden="true">
      <svg viewBox="0 0 84 56">
        <ellipse cx="40" cy="32" rx="26" ry="17" fill="#7da36a" stroke="#4f6f42" strokeWidth="2.5" />
        <path d="M28 24 q12 -8 26 0 M26 34 q16 8 30 0 M40 18 v28" stroke="#4f6f42" strokeWidth="2" fill="none" opacity="0.6" />
        {!startled && (
          <>
            <circle cx="70" cy="26" r="7" fill="#8fb67a" stroke="#4f6f42" strokeWidth="2" />
            <circle cx="72" cy="24" r="1.8" fill="#2f2a20" />
          </>
        )}
        <path d="M16 38 q-8 4 -6 10 M52 42 q4 6 -2 10" stroke="#4f6f42" strokeWidth="5" strokeLinecap="round" />
      </svg>
    </span>
  );
}

function housePlantStage(days: number): PlantStage {
  if (days <= 1) return 'seed';
  if (days <= 3) return 'sprout';
  if (days <= 6) return 'bud';
  return 'bloom';
}

function dirIndex(angle: number): number {
  return Math.floor((((angle % 360) + 360) % 360) / 90) % 4;
}

export default function GameWorld({
  lang,
  period,
  nowMs,
  daysTogether,
  profileName,
  homeStyle,
  activeTarget,
  bubbles,
  outfit,
  onCharacterClick,
  onPetClick,
  onAffinityPlus,
  onAudioEvent,
  onLog,
  onToast,
  gardenDayOverride,
}: Props) {
  const t = useCallback((key: string, vars?: Record<string, string>) => translate(lang, key, vars), [lang]);

  const [scene, setScene] = useState<SceneId>('living');
  const sceneRef = useRef<SceneId>('living');
  sceneRef.current = scene;
  const [sceneLoaded, setSceneLoaded] = useState(false);
  const [frontLoaded, setFrontLoaded] = useState(false);
  const [dirsLoaded, setDirsLoaded] = useState(false);
  const [respondingId, setRespondingId] = useState<'male' | 'female' | null>(null);
  const [petReactId, setPetReactId] = useState<'cat' | 'dog' | null>(null);
  const [plots, setPlots] = useState<(GardenPlot | null)[]>([null, null, null]);
  const [seedPlotId, setSeedPlotId] = useState<number | null>(null);
  const [plantCard, setPlantCard] = useState<{ mode: 'plot'; plotId: number } | { mode: 'house' } | null>(null);
  const [pondState, setPondState] = useState<{ reaction: 'idle' | 'startled' | 'feeding'; message: string; seq: number }>({
    reaction: 'idle',
    message: '',
    seq: 0,
  });
  const [pavilionMessage, setPavilionMessage] = useState('');
  const [festivalMessage, setFestivalMessage] = useState('');
  const [dateOverride, setDateOverride] = useState('');
  const [worldState, setWorldState] = useState<WorldState>({});
  const [viewer, setViewer] = useState<{ def: WorldObjDef; angle: ObjectAngle; view: 'side' | 'top'; plotId: number | null } | null>(null);
  const [angleLabel, setAngleLabel] = useState(0);

  const worldRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const rotatorRef = useRef<HTMLDivElement | null>(null);
  const dirRefs = useRef<Array<HTMLDivElement | null>>([]);
  const angleRef = useRef(0);
  const tileWRef = useRef(1200);
  const dragRef = useRef<{ pointerId: number; startX: number; startAngle: number } | null>(null);
  const objDragRef = useRef<{
    pointerId: number;
    id: string;
    startX: number;
    startY: number;
    startPctX: number;
    startPctY: number;
    startMs: number;
    moved: boolean;
  } | null>(null);
  const suppressClickRef = useRef(0);
  const charTimerRef = useRef<number | null>(null);
  const petTimerRef = useRef<number | null>(null);
  const pondTimerRef = useRef<number | null>(null);
  const pavilionTimerRef = useRef<number | null>(null);
  const festivalTimerRef = useRef<number | null>(null);

  /* ---------------- 場景與真 4 方向 360 環視 ---------------- */
  const applyAngle = useCallback((angle: number) => {
    const a = ((angle % 360) + 360) % 360;
    angleRef.current = a;
    const vp = viewportRef.current;
    if (vp) {
      const tileW = (vp.clientHeight || 720) * (16 / 9);
      tileWRef.current = tileW;
    }
    const idx = dirIndex(a);
    const nextIdx = (idx + 1) % 4;
    const seg = (((a % 90) + 90) % 90) / 90;
    const weights = [0, 0, 0, 0];
    weights[idx] = 1 - seg;
    weights[nextIdx] += seg;
    for (let i = 0; i < 4; i += 1) {
      const el = dirRefs.current[i];
      if (!el) continue;
      const w = weights[i];
      el.style.opacity = w.toFixed(3);
      const shift = i === idx ? -seg * 4 : (1 - seg) * 4;
      el.style.transform = `translate3d(${shift.toFixed(2)}%, 0, 0) scale(1.04)`;
      el.style.zIndex = w > 0.5 ? '3' : w > 0 ? '2' : '1';
      el.style.visibility = w > 0.001 ? 'visible' : 'hidden';
    }
    if (rotatorRef.current) {
      rotatorRef.current.style.transform = `translate3d(${(-a * 0.03).toFixed(2)}px, 0, 0)`;
    }
    vp?.setAttribute('data-view-angle', String(Math.round(a)));
    worldRef.current?.setAttribute('data-view-angle', String(Math.round(a)));
    setAngleLabel(Math.round(a));
  }, []);

  const switchScene = useCallback(
    (id: SceneId) => {
      if (id !== sceneRef.current) {
        setFrontLoaded(false);
        setDirsLoaded(false);
      }
      setScene(id);
      writeString(KEYS.scene, id);
      try {
        window.dispatchEvent(new CustomEvent('kw-scene-changed', { detail: id }));
      } catch {
        /* ignore */
      }
      setPlantCard(null);
      setSeedPlotId(null);
      setFestivalMessage('');
      setPavilionMessage('');
      setViewer(null);
      window.requestAnimationFrame(() => applyAngle(0));
    },
    [applyAngle]
  );

  useEffect(() => {
    if (!sceneLoaded) return;
    const img = viewportRef.current?.querySelector('[data-testid="scene-dir-front"] img') as HTMLImageElement | null;
    if (img && img.complete && img.naturalWidth > 0) setFrontLoaded(true);
  }, [scene, sceneLoaded]);

  useEffect(() => {
    const saved = readString(KEYS.scene);
    const params = new URLSearchParams(window.location.search);
    const sceneParam = params.get('scene');
    if (isSceneId(sceneParam)) {
      setScene(sceneParam);
    } else if (isSceneId(saved)) {
      setScene(saved);
    }
    const angleParam = Number(params.get('angle'));
    if (Number.isFinite(angleParam)) {
      angleRef.current = ((angleParam % 360) + 360) % 360;
    }
    const d = params.get('date') || '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(d)) setDateOverride(d);
    const savedGarden = readJSON<(GardenPlot | null)[] | null>(KEYS.garden, null);
    if (Array.isArray(savedGarden) && savedGarden.length === 3) {
      setPlots(savedGarden);
    } else {
      const init: (GardenPlot | null)[] = [sowPlot(0, 'herb', Date.now()), null, null];
      setPlots(init);
      writeJSON(KEYS.garden, init);
    }
    setWorldState(readWorldState());
    setSceneLoaded(true);
    const onResize = () => applyAngle(angleRef.current);
    window.addEventListener('resize', onResize);
    const onSetScene = (ev: Event) => {
      const detail = (ev as CustomEvent<string>).detail;
      if (isSceneId(detail)) switchScene(detail);
    };
    window.addEventListener('kw-set-scene', onSetScene as EventListener);
    const onDataCleared = () => {
      setPlots([null, null, null]);
      setScene('living');
      setSeedPlotId(null);
      setPlantCard(null);
      setPondState({ reaction: 'idle', message: '', seq: 0 });
      setPavilionMessage('');
      setFestivalMessage('');
      setViewer(null);
      setWorldState({});
      applyAngle(0);
    };
    window.addEventListener('kw-data-cleared', onDataCleared);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('kw-set-scene', onSetScene as EventListener);
      window.removeEventListener('kw-data-cleared', onDataCleared);
    };
  }, [applyAngle, switchScene]);

  useEffect(() => {
    if (!sceneLoaded) return;
    const raf = window.requestAnimationFrame(() => applyAngle(angleRef.current));
    return () => window.cancelAnimationFrame(raf);
  }, [scene, sceneLoaded, applyAngle]);

  useEffect(() => {
    if (!frontLoaded) return;
    const idle =
      typeof window.requestIdleCallback === 'function'
        ? window.requestIdleCallback(() => setDirsLoaded(true), { timeout: 900 })
        : window.setTimeout(() => setDirsLoaded(true), 350);
    return () => {
      if (typeof window.cancelIdleCallback === 'function' && typeof idle === 'number') {
        window.cancelIdleCallback(idle);
      } else if (typeof idle === 'number') {
        window.clearTimeout(idle);
      }
    };
  }, [frontLoaded]);

  useEffect(() => {
    if (!sceneLoaded) return;
    const id = window.requestAnimationFrame(() => applyAngle(angleRef.current));
    return () => window.cancelAnimationFrame(id);
  }, [scene, sceneLoaded, applyAngle]);

  useEffect(() => {
    return () => {
      if (charTimerRef.current !== null) window.clearTimeout(charTimerRef.current);
      if (petTimerRef.current !== null) window.clearTimeout(petTimerRef.current);
      if (pondTimerRef.current !== null) window.clearTimeout(pondTimerRef.current);
      if (pavilionTimerRef.current !== null) window.clearTimeout(pavilionTimerRef.current);
      if (festivalTimerRef.current !== null) window.clearTimeout(festivalTimerRef.current);
    };
  }, []);

  const onPointerDown = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (
      target.closest(
        'button, a, input, [data-interactive="true"], [data-world-object="true"], .object-viewer, .modal-backdrop'
      )
    ) {
      return;
    }
    dragRef.current = { pointerId: e.pointerId, startX: e.clientX, startAngle: angleRef.current };
    worldRef.current?.setAttribute('data-dragging', 'true');
    try {
      worldRef.current?.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  }, []);

  const onPointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      const tileW = tileWRef.current || 600;
      const dx = e.clientX - drag.startX;
      applyAngle(drag.startAngle - (dx / tileW) * 180);
    },
    [applyAngle]
  );

  const endDrag = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    if (dragRef.current && dragRef.current.pointerId === e.pointerId) {
      dragRef.current = null;
      worldRef.current?.setAttribute('data-dragging', 'false');
      try {
        worldRef.current?.releasePointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
    }
  }, []);

  /* ---------------- 節日 ---------------- */
  const festival: FestivalInfo = useMemo(() => {
    if (dateOverride) {
      const d = new Date(`${dateOverride}T12:00:00`);
      if (!Number.isNaN(d.getTime())) return getFestival(d);
    }
    return getFestival(new Date(nowMs || Date.now()));
  }, [dateOverride, nowMs]);

  /* ---------------- 人物與寵物點擊 ---------------- */
  const handleCharacter = useCallback(
    (id: 'male' | 'female') => {
      if (Date.now() < suppressClickRef.current) return;
      setRespondingId(id);
      if (charTimerRef.current !== null) window.clearTimeout(charTimerRef.current);
      charTimerRef.current = window.setTimeout(() => setRespondingId(null), 2600);
      onCharacterClick(id);
    },
    [onCharacterClick]
  );

  const handlePet = useCallback(
    (id: 'cat' | 'dog') => {
      if (Date.now() < suppressClickRef.current) return;
      setPetReactId(id);
      if (petTimerRef.current !== null) window.clearTimeout(petTimerRef.current);
      petTimerRef.current = window.setTimeout(() => setPetReactId(null), 1800);
      onPetClick(id);
    },
    [onPetClick]
  );

  /* ---------------- 花圃種植（真實時間） ---------------- */
  const savePlots = useCallback((next: (GardenPlot | null)[]) => {
    setPlots(next);
    writeJSON(KEYS.garden, next);
  }, []);

  const handleSow = useCallback(
    (plotId: number, kind: SeedKind) => {
      const next = [...plots];
      next[plotId] = sowPlot(plotId, kind, Date.now());
      savePlots(next);
      setSeedPlotId(null);
      setPlantCard({ mode: 'plot', plotId });
      onToast(t('gardenSownToast', { kind: t(kindKey(kind)) }));
      onAudioEvent('tea');
      onLog('recordPlantCard');
    },
    [onAudioEvent, onLog, onToast, plots, savePlots, t]
  );

  const handleWater = useCallback(
    (plotId: number) => {
      const plot = plots[plotId];
      if (!plot) return;
      const next = [...plots];
      next[plotId] = waterPlot(plot, Date.now());
      savePlots(next);
      onToast(t('wateredToast'));
      onAudioEvent('splash');
      onLog('recordPlantCard');
    },
    [onAudioEvent, onLog, onToast, plots, savePlots, t]
  );

  const openPlantCard = useCallback(
    (mode: { mode: 'plot'; plotId: number } | { mode: 'house' }) => {
      setViewer(null);
      setPlantCard(mode);
      onLog('recordPlantCard');
      onAudioEvent('tea');
    },
    [onAudioEvent, onLog]
  );

  /* ---------------- 池塘 ---------------- */
  const pondAction = useCallback(
    (action: 'throw' | 'feed') => {
      const msg = t(action === 'throw' ? 'pondThrowMsg' : 'pondFeedMsg');
      setPondState((prev) => ({
        reaction: action === 'throw' ? 'startled' : 'feeding',
        message: msg,
        seq: prev.seq + 1,
      }));
      onAudioEvent('splash');
      onLog(action === 'throw' ? 'recordPondThrow' : 'recordPondFeed');
      if (pondTimerRef.current !== null) window.clearTimeout(pondTimerRef.current);
      pondTimerRef.current = window.setTimeout(() => {
        setPondState((prev) => ({ ...prev, reaction: 'idle' }));
      }, 2800);
    },
    [onAudioEvent, onLog, t]
  );

  /* ---------------- 涼亭喝茶 ---------------- */
  const drinkTea = useCallback(() => {
    setPavilionMessage(t('pavilionTeaMsg'));
    onAudioEvent('tea');
    onAffinityPlus(1);
    onLog('recordTea');
    if (pavilionTimerRef.current !== null) window.clearTimeout(pavilionTimerRef.current);
    pavilionTimerRef.current = window.setTimeout(() => setPavilionMessage(''), 5000);
  }, [onAffinityPlus, onAudioEvent, onLog, t]);

  /* ---------------- 節日活動 ---------------- */
  const doFestivalActivity = useCallback(() => {
    if (festival.id === 'none') return;
    setFestivalMessage(t(festival.messageKey));
    onAudioEvent('magic');
    onAffinityPlus(2);
    onLog('recordFestival');
    if (festivalTimerRef.current !== null) window.clearTimeout(festivalTimerRef.current);
    festivalTimerRef.current = window.setTimeout(() => setFestivalMessage(''), 6000);
  }, [festival, onAffinityPlus, onAudioEvent, onLog, t]);

  /* ---------------- 物件系統（拖動、存檔、旋轉檢視） ---------------- */
  const defs = useMemo(() => getSceneObjects(scene), [scene]);
  const base = process.env.NEXT_PUBLIC_BASE_PATH || '';
  const now = nowMs || Date.now();
  const effectiveDateLabel = dateOverride || new Date(now).toISOString().slice(0, 10);
  const isCourtyard = scene === 'courtyard';
  const gardenDayLabel = gardenDayOverride !== null ? `?gardenDay=${gardenDayOverride}` : '';

  const stageForPlot = useCallback(
    (idx: number): PlantStage => {
      const plot = plots[idx];
      if (!plot) return 'seed';
      const elapsed = effectiveElapsedDays(plot.plantedAt, now, gardenDayOverride);
      return getPlantStage(elapsed);
    },
    [gardenDayOverride, now, plots]
  );

  const assetForDef = useCallback(
    (def: WorldObjDef, angle: number, view: 'side' | 'top' = 'side', plotIdx: number | null = null): string => {
      const norm = angleName(angle);
      void norm;
      if (def.type === 'character') {
        return `${base}/${objectAssetPath(def, { angle, outfit: outfit as Outfit })}`;
      }
      if (def.type === 'pet') {
        return `${base}/${objectAssetPath(def, { angle })}`;
      }
      if (def.type === 'plant') {
        if (def.id.startsWith('pot-garden')) {
          const idx = plotIdx ?? Number(def.id.split('-').pop());
          return `${base}/${objectAssetPath(def, { angle, stage: stageForPlot(idx), view })}`;
        }
        return `${base}/${objectAssetPath(def, { angle, stage: housePlantStage(daysTogether), view })}`;
      }
      if (def.type === 'sprite') {
        return `${base}/${objectAssetPath(def, { angle })}`;
      }
      return `${base}/${objectAssetPath(def, { angle })}`;
    },
    [base, daysTogether, outfit, stageForPlot]
  );

  const updateObject = useCallback((sceneId: SceneId, id: string, patch: Partial<ObjectState>) => {
    const latest = readWorldState();
    const defForObj = getSceneObjects(sceneId).find((o) => o.id === id);
    if (!defForObj) return;
    const current = getObjectState(latest, sceneId, defForObj);
    const next = setObjectState(latest, sceneId, id, { ...current, ...patch });
    writeWorldState(next);
    setWorldState(next);
  }, []);

  const onObjPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>, def: WorldObjDef, st: ObjectState) => {
      const target = e.target as HTMLElement;
      if (target.closest('button')) return;
      e.stopPropagation();
      objDragRef.current = {
        pointerId: e.pointerId,
        id: def.id,
        startX: e.clientX,
        startY: e.clientY,
        startPctX: st.x,
        startPctY: st.y,
        startMs: Date.now(),
        moved: false,
      };
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
    },
    []
  );

  const onObjPointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const drag = objDragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      if (!drag.moved && Math.hypot(dx, dy) < 6) return;
      drag.moved = true;
      const world = worldRef.current;
      if (!world) return;
      const rect = world.getBoundingClientRect();
      const nx = drag.startPctX + (dx / Math.max(1, rect.width)) * 100;
      const ny = drag.startPctY + (dy / Math.max(1, rect.height)) * 100;
      const clamped = clampPos(nx, ny);
      e.currentTarget.style.left = `${clamped.x}%`;
      e.currentTarget.style.top = `${clamped.y}%`;
      updateObject(scene, drag.id, { x: clamped.x, y: clamped.y });
    },
    [scene, updateObject]
  );

  const onObjPointerUp = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const drag = objDragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      const wasMoved = drag.moved;
      const elapsed = Date.now() - drag.startMs;
      objDragRef.current = null;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
      if (wasMoved || elapsed >= 350) {
        suppressClickRef.current = Date.now() + 260;
      }
    },
    []
  );

  const openObjectViewer = useCallback(
    (def: WorldObjDef, angle: number, plotId: number | null = null) => {
      setViewer({ def, angle: normalizeAngle(angle), view: 'side', plotId });
      onLog('recordObjectInspect');
    },
    [onLog]
  );

  const rotateViewer = useCallback(
    (delta: number) => {
      setViewer((prev) => {
        if (!prev) return prev;
        const nextAngle = normalizeAngle(prev.angle + delta);
        updateObject(scene, prev.def.id, { angle: nextAngle });
        return { ...prev, angle: nextAngle, view: 'side' };
      });
    },
    [scene, updateObject]
  );

  const setViewerAngle = useCallback(
    (angle: ObjectAngle) => {
      setViewer((prev) => {
        if (!prev) return prev;
        updateObject(scene, prev.def.id, { angle });
        return { ...prev, angle, view: 'side' };
      });
    },
    [scene, updateObject]
  );

  /* ---------------- 顯示衍生資料 ---------------- */
  const def = SCENES[scene];
  const maleName = profileName.trim() || t('characterMaleName');
  const femaleName = t('characterFemaleName');

  const plantCardContent = useMemo(() => {
    if (!plantCard) return null;
    if (plantCard.mode === 'house') {
      const stage = housePlantStage(daysTogether);
      return {
        title: t('plantCardHouseTitle'),
        kind: t('housePlantKind'),
        stageKey: stageKey(stage),
        stageRaw: stage,
        days: daysTogether,
        elapsed: daysTogether,
        next: getDaysToNextStage(daysTogether),
        wateredAt: null as number | null,
        plotId: null as number | null,
        progress: Math.min(100, Math.round((daysTogether / 5) * 100)),
      };
    }
    const plot = plots[plantCard.plotId];
    if (!plot) return null;
    const elapsed = effectiveElapsedDays(plot.plantedAt, now, gardenDayOverride);
    const stage = getPlantStage(elapsed);
    return {
      title: t('plantCardTitle'),
      kind: t(kindKey(plot.kind)),
      stageKey: stageKey(stage),
      stageRaw: stage,
      kindRaw: plot.kind,
      days: Math.floor(elapsed),
      elapsed,
      next: getDaysToNextStage(elapsed),
      wateredAt: plot.wateredAt,
      plotId: plantCard.plotId,
      progress: Math.min(100, Math.round((elapsed / 5) * 100)),
    };
  }, [daysTogether, gardenDayOverride, now, plantCard, plots, t]);

  const sceneIdx = SCENE_IDS.indexOf(scene);
  const prevScene = SCENE_IDS[(sceneIdx - 1 + SCENE_IDS.length) % SCENE_IDS.length];
  const nextScene = SCENE_IDS[(sceneIdx + 1) % SCENE_IDS.length];

  const viewerStage: PlantStage | null = useMemo(() => {
    if (!viewer || viewer.def.type !== 'plant') return null;
    if (viewer.def.id.startsWith('pot-garden')) {
      const idx = viewer.plotId ?? Number(viewer.def.id.split('-').pop());
      return stageForPlot(idx);
    }
    return housePlantStage(daysTogether);
  }, [daysTogether, stageForPlot, viewer]);

  const viewerPlotIdx = viewer && viewer.def.id.startsWith('pot-garden') ? viewer.plotId ?? Number(viewer.def.id.split('-').pop()) : null;

  return (
    <div
      ref={worldRef}
      className={`scene-world scene-${scene}`}
      data-testid="scene-world"
      data-scene={scene}
      data-period={period}
      data-style={homeStyle}
      data-view-angle="0"
      data-dragging="false"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      {/* 真 4 方向 360° 環視：front/right/back/left 各自獨立 AI 生成圖 */}
      <div ref={viewportRef} className="scene-viewport" data-testid="scene-viewport" data-view-angle="0">
        <div ref={rotatorRef} className="scene-rotator" data-testid="scene-rotator">
          {SCENE_DIRS.map((dirName: SceneDir, i: number) => (
            <div
              key={dirName}
              ref={(el) => {
                dirRefs.current[i] = el;
              }}
              className={`scene-dir scene-dir-${dirName}`}
              data-dir={dirName}
              data-testid={`scene-dir-${dirName}`}
              style={{ opacity: i === 0 ? 1 : 0 }}
            >
              <img
                src={i === 0 || dirsLoaded ? `${base}/${def.dirs[dirName]}` : undefined}
                data-dir-img={dirName}
                alt=""
                draggable={false}
                loading={i === 0 ? 'eager' : 'lazy'}
                decoding="async"
                onLoad={i === 0 ? () => setFrontLoaded(true) : undefined}
              />
            </div>
          ))}
        </div>
      </div>
      <div className="window-tint" aria-hidden="true" />
      <div className="lamp-glow" aria-hidden="true" />
      <div className="style-overlay" aria-hidden="true" />
      <div className="festival-lights" aria-hidden="true">
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <span key={i} style={{ left: `${8 + i * 12}%`, animationDelay: `${i * 0.3}s` }} />
        ))}
      </div>

      {/* 場景列 */}
      <nav className="scene-rail" data-testid="scene-rail" aria-label={t('sceneRailLabel')}>
        <button
          type="button"
          className="scene-arrow"
          data-testid="scene-prev"
          aria-label={t('scenePrev')}
          onClick={() => switchScene(prevScene)}
        >
          ‹
        </button>
        {SCENE_IDS.map((id) => (
          <button
            key={id}
            type="button"
            className={`scene-btn${scene === id ? ' is-active' : ''}`}
            data-testid={`scene-btn-${id}`}
            aria-pressed={scene === id}
            onClick={() => switchScene(id)}
          >
            {t(SCENES[id].nameKey)}
          </button>
        ))}
        <button
          type="button"
          className="scene-arrow"
          data-testid="scene-next"
          aria-label={t('sceneNext')}
          onClick={() => switchScene(nextScene)}
        >
          ›
        </button>
      </nav>
      <span className="view-angle-badge" data-testid="view-angle" title={t('rotateHint')} data-angle={angleLabel}>
        {t('viewAngle', { deg: String(angleLabel) })}
      </span>

      {/* 庭院節日旗幟 */}
      {isCourtyard && festival.id !== 'none' && (
        <div className="festival-banner" data-testid="festival-banner">
          <span className="festival-name">
            {festival.emoji} {t('festivalBanner', { name: t(festival.nameKey) })}
          </span>
          <button
            type="button"
            className="chip-btn chip-primary festival-btn"
            data-testid="festival-activity-btn"
            onClick={doFestivalActivity}
          >
            {t(festival.activityKey)}
          </button>
        </div>
      )}
      {isCourtyard && festivalMessage && (
        <div className="festival-message" data-testid="festival-message" role="status">
          {festivalMessage}
        </div>
      )}

      {/* 所有獨立物件圖層：人物、貓狗、盆栽、家具（可拖動、可旋轉、位置保存） */}
      {defs
        .filter((d) => d.type !== 'sprite')
        .map((d) => {
          const st = getObjectState(worldState, scene, d);
          const isChar = d.type === 'character';
          const isPet = d.type === 'pet';
          const isPot = d.type === 'plant';
          const label = t(d.labelKey);
          const speaking =
            isChar && (respondingId === d.id || Boolean(bubbles[d.id as 'male' | 'female']));
          const imgSrc = assetForDef(d, st.angle, 'side', d.id.startsWith('pot-garden') ? Number(d.id.split('-').pop()) : null);
          const className =
            d.type === 'character'
              ? `character-layer char-${d.id} world-object${activeTarget === d.id ? ' is-selected' : ''}`
              : isPet
                ? `pet-layer pet-${d.id} world-object${activeTarget === d.id ? ' is-selected' : ''}`
                : isPot
                  ? `pot-object world-object${d.id.startsWith('pot-garden') ? ' is-garden-pot' : ' is-house-pot'}`
                  : `furniture-object world-object object-${d.id}`;
          const testId =
            isChar || isPet
              ? `${isChar ? 'character' : 'pet'}-${d.id}`
              : d.id === 'pot-house'
                ? 'pot-house'
                : d.id.startsWith('pot-garden')
                  ? d.id
                  : `object-${d.id}`;
          return (
            <div
              key={d.id}
              className={className}
              data-world-object="true"
              data-testid={testId}
              data-object-id={d.id}
              data-object-type={d.type}
              data-angle={st.angle}
              data-outfit={isChar ? outfit : undefined}
              data-stage={
                isPot
                  ? d.id.startsWith('pot-garden')
                    ? stageForPlot(Number(d.id.split('-').pop()))
                    : housePlantStage(daysTogether)
                  : undefined
              }
              data-kind={
                isPot && d.id.startsWith('pot-garden')
                  ? plots[Number(d.id.split('-').pop())]?.kind || ''
                  : undefined
              }
              data-state={isChar && respondingId === d.id ? 'responding' : isPet && petReactId === d.id ? 'reacting' : 'idle'}
              aria-label={label}
              style={{ left: `${st.x}%`, top: `${st.y}%`, height: `${d.size}%` }}
              onPointerDown={(e) => onObjPointerDown(e, d, st)}
              onPointerMove={onObjPointerMove}
              onPointerUp={onObjPointerUp}
              onPointerCancel={onObjPointerUp}
              onClick={(e) => {
                if (Date.now() < suppressClickRef.current) return;
                e.stopPropagation();
                if (isChar) {
                  handleCharacter(d.id as 'male' | 'female');
                } else if (isPet) {
                  handlePet(d.id as 'cat' | 'dog');
                } else if (isPot) {
                  openObjectViewer(d, st.angle, d.id.startsWith('pot-garden') ? Number(d.id.split('-').pop()) : null);
                } else {
                  openObjectViewer(d, st.angle, null);
                }
              }}
            >
              <span className="object-img-wrap">
                {isChar ? (
                  <>
                    <img src={frontLoaded ? imgSrc : undefined} alt="" draggable={false} />
                    <MouthLayer variant={d.id as 'male' | 'female'} speaking={speaking} />
                  </>
                ) : (
                  <img src={frontLoaded ? imgSrc : undefined} alt="" draggable={false} />
                )}
                {isPot && d.id.startsWith('pot-garden') && plots[Number(d.id.split('-').pop())] && (
                  <span className="garden-pot-label">
                    {t(kindKey(plots[Number(d.id.split('-').pop())]!.kind))}・{t(stageKey(stageForPlot(Number(d.id.split('-').pop()))))}
                  </span>
                )}
              </span>
              {(isChar || isPet) && (
                <span className="char-name-tag">
                  {isChar ? (d.id === 'male' ? maleName : femaleName) : t(d.id === 'cat' ? 'petCatName' : 'petDogName')}
                </span>
              )}
              <button
                type="button"
                className="object-rotate-btn"
                data-testid={`object-rotate-${d.id}`}
                aria-label={t('objectRotate', { name: label })}
                title={t('objectRotate', { name: label })}
                onClick={(e) => {
                  e.stopPropagation();
                  openObjectViewer(d, st.angle, d.id.startsWith('pot-garden') ? Number(d.id.split('-').pop()) : null);
                }}
              >
                ⟳
              </button>
            </div>
          );
        })}

      {/* 物件 360° 檢視 / 盆栽檢視 */}
      {viewer && (
        <div
          className="object-viewer"
          data-testid={viewer.def.type === 'plant' ? 'pot-viewer' : 'object-viewer'}
          data-object-id={viewer.def.id}
          data-object-angle={viewer.angle}
          data-view={viewer.view}
          role="dialog"
          aria-label={viewer.def.type === 'plant' ? t('potViewerTitle') : t('objectViewerTitle', { name: t(viewer.def.labelKey) })}
          onClick={(e) => e.stopPropagation()}
        >
          {viewer.def.type === 'plant' && (
            <div
              data-testid="object-viewer"
              data-object-id={viewer.def.id}
              data-object-angle={viewer.angle}
              data-view={viewer.view}
              className="sr-only"
            >
              {viewer.angle}
            </div>
          )}
          <div className="object-viewer-head">
            <span className="card-head-title">
              🔄 {viewer.def.type === 'plant' ? t('potViewerTitle') : t('objectViewerTitle', { name: t(viewer.def.labelKey) })}
            </span>
            <button
              type="button"
              className="icon-close"
              data-testid="object-viewer-close"
              aria-label={viewer.def.type === 'plant' ? t('potViewClose') : t('objectViewerClose')}
              onClick={() => setViewer(null)}
            >
              ✕
            </button>
          </div>
          <div className="object-viewer-stage">
            <img
              data-testid="object-viewer-img"
              src={assetForDef(viewer.def, viewer.angle, viewer.view, viewerPlotIdx)}
              alt={t(viewer.def.labelKey)}
              draggable={false}
            />
          </div>
          <div className="object-viewer-meta" data-testid="object-viewer-angle">
            {t(viewer.def.type === 'plant' ? 'potViewAngle' : 'objectViewerAngle', { deg: String(viewer.angle) })}
            {' · '}
            {viewer.view === 'top' ? t('plantCardStage') : angleName(viewer.angle)}
          </div>
          <div className="object-viewer-controls">
            <button type="button" className="chip-btn" data-testid="object-viewer-prev" onClick={() => rotateViewer(-90)}>
              ↺ 90°
            </button>
            {OBJECT_ANGLES.map((a) => (
              <button
                key={a}
                type="button"
                className={`chip-btn${viewer.angle === a && viewer.view === 'side' ? ' chip-primary' : ''}`}
                data-testid={`object-angle-${a}`}
                onClick={() => setViewerAngle(a)}
              >
                {a}°
              </button>
            ))}
            <button type="button" className="chip-btn" data-testid="object-viewer-next" onClick={() => rotateViewer(90)}>
              90° ↻
            </button>
          </div>
          {viewer.def.type === 'plant' && (
            <div className="object-viewer-controls pot-controls">
              {viewerStage === 'seed' && (
                <button
                  type="button"
                  className={`chip-btn${viewer.view === 'top' ? ' chip-primary' : ''}`}
                  data-testid="pot-top-btn"
                  onClick={() =>
                    setViewer((prev) => (prev ? { ...prev, view: prev.view === 'top' ? 'side' : 'top' } : prev))
                  }
                >
                  🌱 {t('potViewTop')}
                </button>
              )}
              {viewerPlotIdx !== null && plots[viewerPlotIdx] ? (
                <button
                  type="button"
                  className="chip-btn chip-primary"
                  data-testid="pot-record-btn"
                  onClick={() => openPlantCard({ mode: 'plot', plotId: viewerPlotIdx })}
                >
                  🌿 {t('potViewRecord')}
                </button>
              ) : viewerPlotIdx === null ? (
                <button
                  type="button"
                  className="chip-btn chip-primary"
                  data-testid="pot-record-btn"
                  onClick={() => openPlantCard({ mode: 'house' })}
                >
                  🌿 {t('potViewRecord')}
                </button>
              ) : (
                <button
                  type="button"
                  className="chip-btn chip-primary"
                  data-testid="pot-sow-btn"
                  onClick={() => {
                    setSeedPlotId(viewerPlotIdx);
                    setViewer(null);
                  }}
                >
                  🌱 {t('potViewSow')}
                </button>
              )}
            </div>
          )}
          {viewer.def.type !== 'plant' && (
            <p className="muted object-viewer-hint">{t('objectViewerHint')}</p>
          )}
        </div>
      )}

      {/* 庭院：池塘（魚與水中動物） */}
      {isCourtyard && (
        <section
          className="pond-zone"
          data-testid="pond"
          data-fish-reaction={pondState.reaction}
          data-pond-seq={pondState.seq}
          aria-label={t('pondLabel')}
        >
          <div className="pond-water">
            {pondState.seq > 0 && <span key={pondState.seq} className="pond-ripple" aria-hidden="true" />}
            <Koi color="#f08a4b" variant="a" feeding={pondState.reaction === 'feeding'} startled={pondState.reaction === 'startled'} />
            <Koi color="#f4efe6" variant="b" feeding={pondState.reaction === 'feeding'} startled={pondState.reaction === 'startled'} />
            <Turtle startled={pondState.reaction === 'startled'} />
          </div>
          <div className="pond-controls">
            <span className="zone-title">🪷 {t('pondTitle')}</span>
            <button
              type="button"
              className="chip-btn pond-btn"
              data-testid="pond-throw-btn"
              onClick={(e) => {
                e.stopPropagation();
                pondAction('throw');
              }}
            >
              🪨 {t('pondThrow')}
            </button>
            <button
              type="button"
              className="chip-btn pond-btn"
              data-testid="pond-feed-btn"
              onClick={(e) => {
                e.stopPropagation();
                pondAction('feed');
              }}
            >
              🍞 {t('pondFeed')}
            </button>
          </div>
          {pondState.message && (
            <div className="zone-message" data-testid="pond-message" role="status">
              {pondState.message}
            </div>
          )}
        </section>
      )}

      {/* 庭院：涼亭喝茶 */}
      {isCourtyard && (
        <section className="pavilion-zone" data-testid="pavilion" aria-label={t('pavilionTitle')}>
          <button
            type="button"
            className="chip-btn pavilion-btn"
            data-testid="pavilion-tea-btn"
            onClick={(e) => {
              e.stopPropagation();
              drinkTea();
            }}
          >
            🍵 {t('pavilionTea')}
          </button>
          {pavilionMessage && (
            <div className="zone-message" data-testid="pavilion-message" role="status">
              {pavilionMessage}
            </div>
          )}
        </section>
      )}

      {/* 人物／寵物對話泡泡 */}
      {bubbles.male && (
        <div className="fab-bubble" data-testid="character-bubble-male" role="status">
          {bubbles.male}
        </div>
      )}
      {bubbles.female && (
        <div className="fab-bubble" data-testid="character-bubble-female" role="status">
          {bubbles.female}
        </div>
      )}
      {bubbles.cat && (
        <div className="fab-bubble" data-testid="pet-bubble-cat" role="status">
          {bubbles.cat}
        </div>
      )}
      {bubbles.dog && (
        <div className="fab-bubble" data-testid="pet-bubble-dog" role="status">
          {bubbles.dog}
        </div>
      )}

      {/* 種子選擇卡（文字與簡化圖示，不用 SVG） */}
      {seedPlotId !== null && (
        <div
          className="modal-backdrop"
          data-testid="seed-chooser"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSeedPlotId(null);
          }}
        >
          <section className="modal-panel seed-panel" role="dialog" aria-label={t('gardenSowTitle')}>
            <div className="card-head">
              <span className="card-head-title">🌱 {t('gardenSowTitle')}</span>
              <button
                type="button"
                className="icon-close"
                data-testid="seed-close"
                aria-label={t('genericClose')}
                onClick={() => setSeedPlotId(null)}
              >
                ✕
              </button>
            </div>
            <p className="muted">{t('gardenSowHint')}</p>
            <div className="seed-grid">
              {SEED_KINDS.map((kind) => (
                <button
                  key={kind}
                  type="button"
                  className="seed-card"
                  data-testid={`seed-${kind}`}
                  onClick={() => handleSow(seedPlotId, kind)}
                >
                  <span className="seed-art" aria-hidden="true">
                    {kind === 'rose' ? '🌹' : kind === 'sunflower' ? '🌻' : kind === 'lavender' ? '💜' : kind === 'tomato' ? '🍅' : '🌿'}
                  </span>
                  <span>{t(kindKey(kind))}</span>
                </button>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* 植物生長狀況卡（只呈現文字紀錄，不放插圖） */}
      {plantCard && plantCardContent && (
        <div
          className="modal-backdrop"
          data-testid="plant-card"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPlantCard(null);
          }}
        >
          <section className="modal-panel plant-panel" role="dialog" aria-label={plantCardContent.title}>
            <div className="card-head">
              <span className="card-head-title">🌿 {plantCardContent.title}</span>
              <button
                type="button"
                className="icon-close"
                data-testid="plant-card-close"
                aria-label={t('plantCardClose')}
                onClick={() => setPlantCard(null)}
              >
                ✕
              </button>
            </div>
            <div className="plant-card-body">
              <dl className="plant-facts">
                <div>
                  <dt>{t('plantCardKind')}</dt>
                  <dd data-testid="plant-card-kind">{plantCardContent.kind}</dd>
                </div>
                <div>
                  <dt>{t('plantCardStage')}</dt>
                  <dd data-testid="plant-card-stage">{t(plantCardContent.stageKey)}</dd>
                </div>
                <div>
                  <dt>{t('plantCardDays', { days: String(plantCardContent.days) })}</dt>
                  <dd data-testid="plant-card-next">
                    {plantCardContent.next > 0
                      ? t('plantCardNext', { days: String(plantCardContent.next) })
                      : t('plantStageBloom')}
                  </dd>
                </div>
                <div>
                  <dt>{t('waterPlant')}</dt>
                  <dd data-testid="plant-card-watered">
                    {plantCardContent.wateredAt
                      ? t('plantCardWatered', {
                          when: new Date(plantCardContent.wateredAt).toLocaleTimeString(
                            lang === 'zh' ? 'zh-TW' : 'en-US',
                            { hour: '2-digit', minute: '2-digit' }
                          ),
                        })
                      : t('plantCardNeverWatered')}
                  </dd>
                </div>
              </dl>
            </div>
            <div className="plant-progress" aria-hidden="true">
              <span style={{ width: `${plantCardContent.progress}%` }} />
            </div>
            <div className="plant-card-actions">
              {plantCardContent.plotId !== null && (
                <button
                  type="button"
                  className="chip-btn chip-primary"
                  data-testid="water-plot-btn"
                  onClick={() => handleWater(plantCardContent.plotId as number)}
                >
                  💧 {t('waterPlant')}
                </button>
              )}
              <button type="button" className="chip-btn" data-testid="plant-card-close-btn" onClick={() => setPlantCard(null)}>
                {t('genericClose')}
              </button>
            </div>
          </section>
        </div>
      )}

      <span className="sr-only" data-testid="scene-meta">
        {scene}|{effectiveDateLabel}|{festival.id}|{gardenDayLabel}|{t('characterMaleName')}={maleName}|{t('characterFemaleName')}={femaleName}
      </span>
    </div>
  );
}
