'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { translate } from '@/lib/i18n';
import type { Lang } from '@/lib/i18n';
import type { Period } from '@/lib/life';
import { SCENES, SCENE_IDS, isSceneId } from '@/lib/scenes';
import type { SceneId } from '@/lib/scenes';
import { characterAsset, characterNameKey } from '@/lib/characters';
import { FESTIVALS, getFestival } from '@/lib/festival';
import type { FestivalInfo } from '@/lib/festival';
import {
  SEED_KINDS,
  effectiveElapsedDays,
  getDaysSince,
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
  onCharacterClick: (id: 'male' | 'female') => void;
  onPetClick: (id: 'cat' | 'dog') => void;
  onAffinityPlus: (n: number) => void;
  onAudioEvent: (kind: 'meow' | 'bark' | 'splash' | 'tea' | 'magic') => void;
  onLog: (key: string) => void;
  onToast: (msg: string) => void;
  gardenDayOverride: number | null;
}

interface LayerPos {
  x: number;
  y: number;
  size: number;
}

const LAYOUT: Record<
  SceneId,
  {
    male?: LayerPos;
    female?: LayerPos;
    cat?: LayerPos;
    dog?: LayerPos;
  }
> = {
  living: {
    male: { x: 33, y: 82, size: 52 },
    female: { x: 64, y: 82, size: 50 },
    cat: { x: 15, y: 86, size: 14 },
    dog: { x: 86, y: 87, size: 14 },
  },
  bedroom: {
    male: { x: 32, y: 82, size: 48 },
    female: { x: 64, y: 82, size: 46 },
    cat: { x: 82, y: 86, size: 12 },
    dog: { x: 16, y: 87, size: 12 },
  },
  kitchen: {
    male: { x: 38, y: 80, size: 46 },
    female: { x: 66, y: 80, size: 44 },
  },
  bathroom: {},
  courtyard: {
    male: { x: 36, y: 46, size: 34 },
    female: { x: 62, y: 46, size: 32 },
    cat: { x: 22, y: 56, size: 9 },
    dog: { x: 78, y: 56, size: 9 },
  },
};

const SEED_COLORS: Record<SeedKind, { petal: string; center: string }> = {
  rose: { petal: '#e98a9e', center: '#f7d98c' },
  sunflower: { petal: '#f2c44d', center: '#9a6a3a' },
  lavender: { petal: '#a48bd8', center: '#f4e6b8' },
  tomato: { petal: '#e26548', center: '#f2c05c' },
  herb: { petal: '#7fbe7a', center: '#e9f1c9' },
};

function PlantArt({ stage, kind }: { stage: PlantStage; kind: SeedKind }) {
  const c = SEED_COLORS[kind];
  if (stage === 'seed') {
    return (
      <svg viewBox="0 0 100 100" className="plant-art" aria-hidden="true">
        <ellipse cx="50" cy="84" rx="26" ry="8" fill="#5b3d29" opacity="0.55" />
        <ellipse cx="50" cy="80" rx="7" ry="5" fill="#8b5e3a" />
        <path d="M50 78 q-2 -8 3 -12" stroke="#7fae6a" strokeWidth="3" fill="none" />
      </svg>
    );
  }
  if (stage === 'sprout') {
    return (
      <svg viewBox="0 0 100 100" className="plant-art" aria-hidden="true">
        <path d="M50 86 V56" stroke="#5f8d52" strokeWidth="4" strokeLinecap="round" />
        <path d="M50 66 Q26 58 24 42 Q44 42 50 60 Z" fill="#7fbe7a" stroke="#4f7a49" strokeWidth="2.5" />
        <path d="M50 60 Q74 50 78 34 Q56 36 50 56 Z" fill="#8fc988" stroke="#4f7a49" strokeWidth="2.5" />
      </svg>
    );
  }
  if (stage === 'bud') {
    return (
      <svg viewBox="0 0 100 100" className="plant-art" aria-hidden="true">
        <path d="M50 88 V48" stroke="#5f8d52" strokeWidth="4.5" strokeLinecap="round" />
        <path d="M50 72 Q24 66 22 48 Q44 46 50 66 Z" fill="#7fbe7a" stroke="#4f7a49" strokeWidth="2.5" />
        <path d="M50 64 Q76 56 80 38 Q58 40 50 60 Z" fill="#8fc988" stroke="#4f7a49" strokeWidth="2.5" />
        <ellipse cx="50" cy="38" rx="13" ry="18" fill={c.petal} stroke="#9a6a5a" strokeWidth="2.5" />
        <path d="M50 21 Q58 34 50 46 Q42 34 50 21 Z" fill="#ffffff" opacity="0.25" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 100 100" className="plant-art" aria-hidden="true">
      <path d="M50 88 V46" stroke="#5f8d52" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M50 74 Q22 68 20 50 Q44 46 50 68 Z" fill="#7fbe7a" stroke="#4f7a49" strokeWidth="2.5" />
      <path d="M50 64 Q78 56 82 38 Q58 40 50 60 Z" fill="#8fc988" stroke="#4f7a49" strokeWidth="2.5" />
      {[0, 60, 120, 180, 240, 300].map((deg) => (
        <ellipse
          key={deg}
          cx="50"
          cy="34"
          rx="9"
          ry="15"
          fill={c.petal}
          stroke="#9a6a5a"
          strokeWidth="2"
          transform={`rotate(${deg} 50 42)`}
          opacity="0.95"
        />
      ))}
      <circle cx="50" cy="42" r="9" fill={c.center} stroke="#9a6a5a" strokeWidth="2" />
    </svg>
  );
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

export default function GameWorld({
  lang,
  period,
  nowMs,
  daysTogether,
  profileName,
  homeStyle,
  activeTarget,
  bubbles,
  onCharacterClick,
  onPetClick,
  onAffinityPlus,
  onAudioEvent,
  onLog,
  onToast,
  gardenDayOverride,
}: Props) {
  const t = useCallback((key: string, vars?: Record<string, string>) => translate(lang, key, vars), [lang]);
  const tRef = useRef(t);
  tRef.current = t;

  const [scene, setScene] = useState<SceneId>('living');
  const [sceneLoaded, setSceneLoaded] = useState(false);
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

  const worldRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const rotatorRef = useRef<HTMLDivElement | null>(null);
  const angleLabelRef = useRef<HTMLSpanElement | null>(null);
  const angleRef = useRef(0);
  const tileWRef = useRef(1200);
  const dragRef = useRef<{ pointerId: number; startX: number; startAngle: number } | null>(null);
  const charTimerRef = useRef<number | null>(null);
  const petTimerRef = useRef<number | null>(null);
  const pondTimerRef = useRef<number | null>(null);
  const pavilionTimerRef = useRef<number | null>(null);
  const festivalTimerRef = useRef<number | null>(null);

  /* ---------------- 場景與 360 環視 ---------------- */
  const applyAngle = useCallback((angle: number) => {
    const vp = viewportRef.current;
    const rot = rotatorRef.current;
    const a = ((angle % 360) + 360) % 360;
    angleRef.current = a;
    if (!vp || !rot) return;
    const vw = vp.clientWidth;
    const vh = vp.clientHeight;
    const tileW = vh * (16 / 9);
    tileWRef.current = tileW;
    const baseLeft = (vw - tileW) / 2;
    const shift = baseLeft - (a / 360) * 2 * tileW;
    rot.style.transform = `translate3d(${shift}px, 0, 0)`;
    rot.style.width = `${tileW * 4}px`;
    vp.setAttribute('data-view-angle', String(Math.round(a)));
    worldRef.current?.setAttribute('data-view-angle', String(Math.round(a)));
    if (angleLabelRef.current) {
      angleLabelRef.current.textContent = tRef.current('viewAngle', { deg: String(Math.round(a)) });
    }
  }, []);

  const switchScene = useCallback(
    (id: SceneId) => {
      setScene(id);
      writeString(KEYS.scene, id);
      setPlantCard(null);
      setSeedPlotId(null);
      setFestivalMessage('');
      setPavilionMessage('');
      window.requestAnimationFrame(() => applyAngle(0));
    },
    [applyAngle]
  );

  useEffect(() => {
    const saved = readString(KEYS.scene);
    if (isSceneId(saved)) setScene(saved);
    const params = new URLSearchParams(window.location.search);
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
    setSceneLoaded(true);
    const onResize = () => applyAngle(angleRef.current);
    window.addEventListener('resize', onResize);
    const onDataCleared = () => {
      setPlots([null, null, null]);
      setScene('living');
      setSeedPlotId(null);
      setPlantCard(null);
      setPondState({ reaction: 'idle', message: '', seq: 0 });
      setPavilionMessage('');
      setFestivalMessage('');
      applyAngle(0);
    };
    window.addEventListener('kw-data-cleared', onDataCleared);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('kw-data-cleared', onDataCleared);
    };
  }, [applyAngle]);

  useEffect(() => {
    if (!sceneLoaded) return;
    const id = window.requestAnimationFrame(() => applyAngle(0));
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
    if (target.closest('button, a, input, [data-interactive="true"]')) return;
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
      setRespondingId(id);
      if (charTimerRef.current !== null) window.clearTimeout(charTimerRef.current);
      charTimerRef.current = window.setTimeout(() => setRespondingId(null), 2600);
      onCharacterClick(id);
    },
    [onCharacterClick]
  );

  const handlePet = useCallback(
    (id: 'cat' | 'dog') => {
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

  /* ---------------- 顯示衍生資料 ---------------- */
  const def = SCENES[scene];
  const layout = LAYOUT[scene];
  const base = process.env.NEXT_PUBLIC_BASE_PATH || '';
  const bgSrc = `${base}/${def.bg}`;
  const maleName = profileName.trim() || t('characterMaleName');
  const femaleName = t('characterFemaleName');
  const now = nowMs || Date.now();
  const effectiveDateLabel = dateOverride || new Date(now).toISOString().slice(0, 10);
  const isCourtyard = scene === 'courtyard';
  const gardenDayLabel = gardenDayOverride !== null ? `?gardenDay=${gardenDayOverride}` : '';

  const plantCardContent = useMemo(() => {
    if (!plantCard) return null;
    if (plantCard.mode === 'house') {
      const stage = getPlantStage(daysTogether);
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
      {/* 360° 鏡像接續寬景 */}
      <div ref={viewportRef} className="scene-viewport" data-testid="scene-viewport" data-view-angle="0">
        <div ref={rotatorRef} className="scene-rotator" data-testid="scene-rotator">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className={`scene-tile${i % 2 === 1 ? ' scene-tile-mirror' : ''}`}>
              <img src={bgSrc} alt="" draggable={false} />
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
      <span className="view-angle-badge" ref={angleLabelRef} data-testid="view-angle" title={t('rotateHint')}>
        {t('viewAngle', { deg: '0' })}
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

      {/* 人物（一男一女） */}
      {def.showCharacters && layout.male && (
        <button
          type="button"
          className={`character-layer char-male${activeTarget === 'male' ? ' is-selected' : ''}`}
          data-testid="character-male"
          data-state={respondingId === 'male' ? 'responding' : 'idle'}
          aria-label={t('characterLabelMale')}
          style={{ left: `${layout.male.x}%`, top: `${layout.male.y}%`, height: `${layout.male.size}%` }}
          onClick={(e) => {
            e.stopPropagation();
            handleCharacter('male');
          }}
        >
          <span className="char-sprite">
            <img src={`${base}/${characterAsset('male')}`} alt="" draggable={false} />
          </span>
          <span className="char-name-tag">{maleName}</span>
          {bubbles.male && (
            <span className="char-bubble" data-testid="character-bubble-male" role="status">
              {bubbles.male}
            </span>
          )}
        </button>
      )}
      {def.showCharacters && layout.female && (
        <button
          type="button"
          className={`character-layer char-female${activeTarget === 'female' ? ' is-selected' : ''}`}
          data-testid="character-female"
          data-state={respondingId === 'female' ? 'responding' : 'idle'}
          aria-label={t('characterLabelFemale')}
          style={{ left: `${layout.female.x}%`, top: `${layout.female.y}%`, height: `${layout.female.size}%` }}
          onClick={(e) => {
            e.stopPropagation();
            handleCharacter('female');
          }}
        >
          <span className="char-sprite">
            <img src={`${base}/${characterAsset('female')}`} alt="" draggable={false} />
          </span>
          <span className="char-name-tag">{femaleName}</span>
          {bubbles.female && (
            <span className="char-bubble" data-testid="character-bubble-female" role="status">
              {bubbles.female}
            </span>
          )}
        </button>
      )}

      {/* 貓與狗 */}
      {def.showPets && layout.cat && (
        <button
          type="button"
          className={`pet-layer pet-cat${activeTarget === 'cat' ? ' is-selected' : ''}`}
          data-testid="pet-cat"
          data-state={petReactId === 'cat' ? 'reacting' : 'idle'}
          aria-label={t('petCatLabel')}
          style={{ left: `${layout.cat.x}%`, top: `${layout.cat.y}%`, width: `${layout.cat.size}%` }}
          onClick={(e) => {
            e.stopPropagation();
            handlePet('cat');
          }}
        >
          <img src={`${base}/assets/stage3/pet-cat.webp`} alt="" draggable={false} />
          <span className="pet-name-tag">{t('petCatName')}</span>
          {bubbles.cat && (
            <span className="pet-bubble" data-testid="pet-bubble-cat" role="status">
              {bubbles.cat}
            </span>
          )}
        </button>
      )}
      {def.showPets && layout.dog && (
        <button
          type="button"
          className={`pet-layer pet-dog${activeTarget === 'dog' ? ' is-selected' : ''}`}
          data-testid="pet-dog"
          data-state={petReactId === 'dog' ? 'reacting' : 'idle'}
          aria-label={t('petDogLabel')}
          style={{ left: `${layout.dog.x}%`, top: `${layout.dog.y}%`, width: `${layout.dog.size}%` }}
          onClick={(e) => {
            e.stopPropagation();
            handlePet('dog');
          }}
        >
          <img src={`${base}/assets/stage3/pet-dog.webp`} alt="" draggable={false} />
          <span className="pet-name-tag">{t('petDogName')}</span>
          {bubbles.dog && (
            <span className="pet-bubble" data-testid="pet-bubble-dog" role="status">
              {bubbles.dog}
            </span>
          )}
        </button>
      )}

      {/* 室內植物（碰一下看生長卡） */}
      {def.housePlant && (
        <button
          type="button"
          className="plant-hotspot"
          data-testid="plant-hotspot"
          aria-label={t('housePlantLabel')}
          title={t('housePlantLabel')}
          onClick={(e) => {
            e.stopPropagation();
            openPlantCard({ mode: 'house' });
          }}
        >
          🌿
        </button>
      )}

      {/* 庭院：花圃菜圃 */}
      {isCourtyard && (
        <section className="garden-zone" data-testid="garden-zone" aria-label={t('gardenTitle')}>
          <div className="zone-title">🌱 {t('gardenTitle')}</div>
          <div className="garden-plots">
            {plots.map((plot, idx) => {
              const elapsed = plot ? effectiveElapsedDays(plot.plantedAt, now, gardenDayOverride) : 0;
              const stage = plot ? getPlantStage(elapsed) : 'seed';
              return (
                <button
                  key={idx}
                  type="button"
                  className={`garden-plot${plot ? ' is-planted' : ' is-empty'}`}
                  data-testid={`garden-plot-${idx}`}
                  data-stage={plot ? stage : 'empty'}
                  data-kind={plot ? plot.kind : ''}
                  aria-label={t('gardenPlotLabel', { n: String(idx + 1) })}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!plot) setSeedPlotId(idx);
                    else openPlantCard({ mode: 'plot', plotId: idx });
                  }}
                >
                  {plot ? (
                    <>
                      <PlantArt stage={stage} kind={plot.kind} />
                      <span className="garden-plot-label">
                        {t(kindKey(plot.kind))}・{t(stageKey(stage))}
                      </span>
                    </>
                  ) : (
                    <span className="garden-empty-text">＋<br />{t('gardenPlotEmptyShort')}</span>
                  )}
                </button>
              );
            })}
          </div>
        </section>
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
            {pondState.seq > 0 && (
              <span key={pondState.seq} className="pond-ripple" aria-hidden="true" />
            )}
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

      {/* 種子選擇卡 */}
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
                    <PlantArt stage="bloom" kind={kind} />
                  </span>
                  <span>{t(kindKey(kind))}</span>
                </button>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* 植物生長狀況卡 */}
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
              <div className="plant-card-art" data-stage={plantCardContent.stageRaw}>
                {plantCardContent.kindRaw ? (
                  <PlantArt stage={plantCardContent.stageRaw as PlantStage} kind={plantCardContent.kindRaw} />
                ) : (
                  <PlantArt stage={plantCardContent.stageRaw as PlantStage} kind="herb" />
                )}
              </div>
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
