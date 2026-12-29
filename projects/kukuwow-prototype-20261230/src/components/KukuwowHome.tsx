'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, FormEvent } from 'react';
import { detectLang, translate } from '@/lib/i18n';
import type { Lang } from '@/lib/i18n';
import { getAudio } from '@/lib/audio';
import {
  getPeriod,
  getClockOverride,
  getDayOverride,
  periodActivityKey,
  computeDaysTogether,
  plantStage,
  petStage,
  affinityLevel,
  nextAffinity,
  describeAway,
} from '@/lib/life';
import type { Period } from '@/lib/life';
import { detectSensitive } from '@/lib/dlp';
import {
  AUTO_MODEL,
  buildAuthUrl,
  clearPkce,
  createPkce,
  exchangeCode,
  loadPkce,
  runChatCompletion,
  savePkce,
} from '@/lib/openrouter';
import type { ChatMessage } from '@/lib/openrouter';
import {
  KEYS,
  clearAllAppData,
  clearApiKey,
  collectExportData,
  loadApiKey,
  readJSON,
  readString,
  removeKey,
  saveApiKey,
  writeJSON,
  writeString,
} from '@/lib/storage';

type Phase = 'idle' | 'toFront' | 'respond' | 'toWork' | 'working' | 'done';
type TaskStatus = 'working' | 'done' | 'cancelled';

interface TaskItem {
  id: number;
  text: string;
  progress: number;
  status: TaskStatus;
}

interface ProductItem {
  id: number;
  name: string;
  desc: string;
  body?: string;
  isAi?: boolean;
  model?: string;
}

type Relation = 'partner' | 'bestfriend' | 'family' | 'roommate';
type HomeStyle = 'default' | 'night' | 'festival';
type Outfit = 'cardigan' | 'tee' | 'stripe';

interface Profile {
  name: string;
  relation: Relation;
  style: HomeStyle;
  outfit: Outfit;
  firstVisit: string;
  lastVisit: string;
  affinity: number;
  invited: boolean;
}

interface ChatMsg {
  id: number;
  from: 'me' | 'char';
  text: string;
  isAi?: boolean;
}

const RELATIONS: Relation[] = ['partner', 'bestfriend', 'family', 'roommate'];
const STYLES: HomeStyle[] = ['default', 'night', 'festival'];
const OUTFITS: Outfit[] = ['cardigan', 'tee', 'stripe'];
const RELATION_KEY: Record<Relation, string> = {
  partner: 'relationPartner',
  bestfriend: 'relationBestfriend',
  family: 'relationFamily',
  roommate: 'relationRoommate',
};
const STYLE_KEY: Record<HomeStyle, string> = {
  default: 'styleDefault',
  night: 'styleNight',
  festival: 'styleFestival',
};
const OUTFIT_KEY: Record<Outfit, string> = {
  cardigan: 'outfitCardigan',
  tee: 'outfitTee',
  stripe: 'outfitStripe',
};

function emptyProfile(firstVisit = ''): Profile {
  return {
    name: '',
    relation: 'partner',
    style: 'default',
    outfit: 'cardigan',
    firstVisit,
    lastVisit: '',
    affinity: 0,
    invited: false,
  };
}

function sanitizeProfile(raw: unknown, nowIso: string): Profile {
  const base = emptyProfile(nowIso);
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<Profile>;
  return {
    name: typeof r.name === 'string' ? r.name.slice(0, 24) : base.name,
    relation: RELATIONS.includes(r.relation as Relation) ? (r.relation as Relation) : base.relation,
    style: STYLES.includes(r.style as HomeStyle) ? (r.style as HomeStyle) : base.style,
    outfit: OUTFITS.includes(r.outfit as Outfit) ? (r.outfit as Outfit) : base.outfit,
    firstVisit: typeof r.firstVisit === 'string' && r.firstVisit ? r.firstVisit : nowIso,
    lastVisit: typeof r.lastVisit === 'string' ? r.lastVisit : '',
    affinity: typeof r.affinity === 'number' && Number.isFinite(r.affinity)
      ? Math.max(0, Math.min(100, Math.floor(r.affinity)))
      : 0,
    invited: Boolean(r.invited),
  };
}

interface LogItem {
  id: number;
  time: string;
  text: string;
}

interface ModelDef {
  id: string;
  zh: string;
  en: string;
  real: string;
  strengthZh: string;
  strengthEn: string;
  quotaZh: string;
  quotaEn: string;
  hue: number;
  icon: string;
}

const MODELS: ModelDef[] = [
  {
    id: 'smart',
    zh: '最聰明',
    en: 'Smartest',
    real: 'DeepSeek V4.1 Flash',
    strengthZh: '規劃、寫程式、讀長文件都強',
    strengthEn: 'Great at planning, coding and long docs',
    quotaZh: '免費額度充足',
    quotaEn: 'Plenty of free quota',
    hue: 0,
    icon: '🌟',
  },
  {
    id: 'fast',
    zh: '最快',
    en: 'Fastest',
    real: 'Gemini Flash',
    strengthZh: '回應快，適合日常大小事',
    strengthEn: 'Quick replies for everyday tasks',
    quotaZh: '免費（每週剩 72%）',
    quotaEn: 'Free (72% left this week)',
    hue: 48,
    icon: '⚡',
  },
  {
    id: 'free',
    zh: '免費',
    en: 'Free',
    real: 'Qwen 3.8 Flash',
    strengthZh: '免費、穩定，額度用完會自動換下一個',
    strengthEn: 'Free and steady; auto-switches when used up',
    quotaZh: '免費額度充足',
    quotaEn: 'Plenty of free quota',
    hue: 130,
    icon: '🍀',
  },
  {
    id: 'writer',
    zh: '寫文章強',
    en: 'Great writer',
    real: 'Claude Sonnet',
    strengthZh: '長文整理、語氣自然',
    strengthEn: 'Long-form writing with a natural tone',
    quotaZh: '你的付費帳號',
    quotaEn: 'Your paid account',
    hue: -70,
    icon: '✍️',
  },
];

interface SpeechResultLike {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechResultLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
}
type SpeechCtor = new () => SpeechRecognitionLike;

function taskPrompt(lang: Lang): string {
  return lang === 'zh'
    ? '你是酷酷窩小精靈，請用繁體中文以 1 到 2 句完成使用者的生活任務，語氣自然精簡，適合直接放進成品卡片。不要編造不存在的檔案名稱或個人資料；不確定就誠實說明。'
    : 'You are the Kukuwow sprite. Complete the user\'s everyday task in 1-2 concise sentences in English, suitable for a finished-result card. Do not invent file names or personal data; say so honestly if unsure.';
}

function characterPrompt(name: string, relation: string, activity: string, lang: Lang): string {
  return lang === 'zh'
    ? `你是${name}，使用者的${relation}，住在酷酷窩的家。個性溫柔自然，回覆 1 到 2 句生活化繁體中文，不提及你是 AI 模型。現在正在：${activity}。`
    : `You are ${name}, the user\'s ${relation}, living in the Kukuwow home. Reply naturally in 1-2 short English sentences; never mention being an AI model. Right now: ${activity}.`;
}

const MOTES = [
  { left: '18%', top: '22%', delay: '0s', dur: '9s' },
  { left: '36%', top: '14%', delay: '1.4s', dur: '11s' },
  { left: '56%', top: '20%', delay: '2.6s', dur: '10s' },
  { left: '72%', top: '16%', delay: '0.8s', dur: '12s' },
  { left: '84%', top: '34%', delay: '3.2s', dur: '9s' },
  { left: '26%', top: '52%', delay: '2s', dur: '13s' },
  { left: '64%', top: '48%', delay: '4s', dur: '10s' },
  { left: '48%', top: '36%', delay: '1s', dur: '12s' },
];

const DEMO_TEXT = '幫我整理昨天的檔案';
const DEMO_PROGRESS = [0, 0, 32, 68, 100];
const DEMO_PHASES: Phase[] = ['idle', 'toFront', 'respond', 'working', 'done'];

export default function KukuwowHome() {
  const [lang, setLang] = useState<Lang>('zh');
  const langRef = useRef<Lang>('zh');
  langRef.current = lang;

  const [phase, setPhase] = useState<Phase>('idle');
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [currentId, setCurrentId] = useState<number | null>(null);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [logs, setLogs] = useState<LogItem[]>([]);
  const [bubble, setBubble] = useState('');
  const [optionsVisible, setOptionsVisible] = useState(false);
  const [paused, setPaused] = useState(false);

  const [controlOpen, setControlOpen] = useState(false);
  const [recordsOpen, setRecordsOpen] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [modelsOpen, setModelsOpen] = useState(false);
  const [pickedModelId, setPickedModelId] = useState<string | null>(null);
  const [selectedModelId, setSelectedModelId] = useState('smart');
  const [modelSearchOpen, setModelSearchOpen] = useState(false);
  const [modelSearchText, setModelSearchText] = useState('');

  const [boardOpen, setBoardOpen] = useState(false);
  const [shelfOpen, setShelfOpen] = useState(false);
  const [capsOpen, setCapsOpen] = useState(false);

  const [charBubble, setCharBubble] = useState('');
  const [toast, setToast] = useState('');
  const [input, setInput] = useState('');
  const [listening, setListening] = useState(false);
  const [soundOn, setSoundOn] = useState(false);

  const [demoActive, setDemoActive] = useState(false);
  const [demoScene, setDemoScene] = useState(0);
  const [demoSeen, setDemoSeen] = useState(true);

  // ---- Stage 2 狀態 ----
  const [nowMs, setNowMs] = useState(0);
  const [clockOverride, setClockOverride] = useState<number | null>(null);
  const [dayOverride, setDayOverride] = useState<number | null>(null);
  const [profile, setProfile] = useState<Profile>(() => emptyProfile());
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [interactionOpen, setInteractionOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMsgs, setChatMsgs] = useState<ChatMsg[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatThinking, setChatThinking] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [outfitOpen, setOutfitOpen] = useState(false);
  const [personalizeOpen, setPersonalizeOpen] = useState(false);
  const [personalizeName, setPersonalizeName] = useState('');
  const [aiKey, setAiKey] = useState<string | null>(null);
  const [aiModelSlug, setAiModelSlug] = useState('');
  const [aiModelInput, setAiModelInput] = useState('');
  const [aiAccountOpen, setAiAccountOpen] = useState(false);
  const [oauthPendingUrl, setOauthPendingUrl] = useState<string | null>(null);
  const [oauthMsg, setOauthMsg] = useState('');
  const [online, setOnline] = useState(true);
  const [deleteArmed, setDeleteArmed] = useState(false);

  const timersRef = useRef<number[]>([]);
  const charTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const deleteTimerRef = useRef<number | null>(null);
  const progressIntervalRef = useRef<number | null>(null);
  const finishedTaskRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const charIdxRef = useRef(0);
  const profileRef = useRef<Profile>(emptyProfile());
  const currentIdRef = useRef<number | null>(null);
  const aiKeyRef = useRef<string | null>(null);
  const aiModelSlugRef = useRef('');
  const aiPendingRef = useRef<number | null>(null);
  const pendingResultRef = useRef<{ taskId: number; body: string; isAi: boolean; model: string } | null>(null);
  const pendingSummaryRef = useRef('');
  const inviteShownRef = useRef(false);
  const oauthProcessingRef = useRef(false);
  const handleSubmitTextRef = useRef<(text: string) => void>(() => {});
  const profileRefSet = (next: Profile) => {
    profileRef.current = next;
    setProfile(next);
  };
  profileRef.current = profile;
  currentIdRef.current = currentId;
  aiKeyRef.current = aiKey;
  aiModelSlugRef.current = aiModelSlug;

  const t = useCallback(
    (key: string, vars?: Record<string, string>) => translate(lang, key, vars),
    [lang]
  );

  const addTimer = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    if (progressIntervalRef.current !== null) {
      window.clearInterval(progressIntervalRef.current);
      progressIntervalRef.current = null;
    }
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(''), 3400);
  }, []);

  const addLog = useCallback(
    (key: string, vars?: Record<string, string>) => {
      const text = translate(langRef.current, key, vars);
      const time = new Date().toLocaleTimeString(
        langRef.current === 'zh' ? 'zh-TW' : 'en-US',
        { hour: '2-digit', minute: '2-digit', second: '2-digit' }
      );
      setLogs((prev) => {
        const next = [{ id: Date.now() + Math.random(), time, text }, ...prev].slice(0, 30);
        writeJSON(KEYS.logs, next.slice(0, 20));
        return next;
      });
    },
    []
  );

  const updateProfile = useCallback((partial: Partial<Profile>) => {
    const next = { ...profileRef.current, ...partial };
    profileRef.current = next;
    setProfile(next);
    writeJSON(KEYS.profile, next);
    return next;
  }, []);

  const currentTask = useMemo(
    () => tasks.find((task) => task.id === currentId) ?? null,
    [tasks, currentId]
  );
  const selectedModel = useMemo(
    () => MODELS.find((m) => m.id === selectedModelId) ?? MODELS[0],
    [selectedModelId]
  );

  const hourNow = clockOverride ?? (nowMs ? new Date(nowMs).getHours() : 12);
  const period: Period = nowMs ? getPeriod(hourNow) : 'afternoon';
  const daysTogether = computeDaysTogether(
    profile.firstVisit || null,
    nowMs || Date.now(),
    dayOverride
  );
  const displayName = profile.name.trim() || t('personalizeDefaultName');
  const activityText = t(periodActivityKey(period));
  const periodIcon = period === 'morning' ? '🌅' : period === 'afternoon' ? '☀️' : period === 'evening' ? '🌇' : '🌙';
  const plantInfo = plantStage(daysTogether);
  const petInfo = petStage(daysTogether);
  const affinityInfo = affinityLevel(profile.affinity);
  const aiConnected = Boolean(aiKey);
  const aiModelRef = aiModelSlug || AUTO_MODEL;

  /* ------------------------- 初始載入與新手短劇 ------------------------- */
  const startDemo = useCallback(() => {
    clearTimers();
    setControlOpen(false);
    setModelsOpen(false);
    setOptionsVisible(false);
    setPaused(false);
    setBubble('');
    setInteractionOpen(false);
    setChatOpen(false);
    setStatusOpen(false);
    setOutfitOpen(false);
    setPersonalizeOpen(false);
    setAiAccountOpen(false);
    setDemoScene(0);
    setDemoActive(true);
  }, [clearTimers]);

  const finishDemo = useCallback(
    (markSeen: boolean) => {
      setDemoActive(false);
      if (markSeen) {
        try {
          window.localStorage.setItem('kw_demo_seen', '1');
        } catch {
          /* 私密瀏覽忽略 */
        }
        setDemoSeen(true);
      }
      setPhase('toFront');
      addTimer(() => {
        setPhase('respond');
        setBubble(pendingSummaryRef.current || translate(langRef.current, 'inviteBubble'));
        pendingSummaryRef.current = '';
        inputRef.current?.focus();
      }, 950);
    },
    [addTimer]
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-kw-ready', '1');
    const now = Date.now();
    const nowIso = new Date(now).toISOString();
    const search = window.location.search;
    const ck = getClockOverride(search);
    const dy = getDayOverride(search);
    setClockOverride(ck);
    setDayOverride(dy);
    setNowMs(now);

    const storedLang = readString(KEYS.lang);
    if (storedLang === 'zh' || storedLang === 'en') {
      setLang(storedLang);
      langRef.current = storedLang;
    } else {
      const detected = detectLang();
      setLang(detected);
      langRef.current = detected;
    }
    const seen = readString(KEYS.demoSeen) === '1';
    setDemoSeen(seen);

    const rawProfile = readJSON<unknown>(KEYS.profile, null);
    const prev = sanitizeProfile(rawProfile, nowIso);
    const hour = ck ?? new Date(now).getHours();
    const periodNow = getPeriod(hour);
    const daysNow = computeDaysTogether(prev.firstVisit, now, dy);
    const prevVisitMs = prev.lastVisit ? Date.parse(prev.lastVisit) : Number.NaN;
    const away = describeAway(Number.isFinite(prevVisitMs) ? prevVisitMs : null, now);
    if (away.shouldSummarize) {
      const duration =
        away.hours > 0
          ? translate(langRef.current, 'offlineDurationHoursMinutes', {
              hours: String(away.hours),
              minutes: String(away.minutes),
            })
          : translate(langRef.current, 'offlineDurationMinutes', { minutes: String(away.minutes) });
      const displName = prev.name.trim() || translate(langRef.current, 'personalizeDefaultName');
      pendingSummaryRef.current = translate(langRef.current, 'offlineSummary', {
        duration,
        name: displName,
        activity: translate(langRef.current, periodActivityKey(periodNow)),
        plant: translate(langRef.current, plantStage(daysNow).i18nKey),
        pet: translate(langRef.current, petStage(daysNow).i18nKey),
      });
    }
    const nextProfile: Profile = { ...prev, firstVisit: prev.firstVisit || nowIso, lastVisit: nowIso };
    profileRef.current = nextProfile;
    setProfile(nextProfile);
    setProfileLoaded(true);
    writeJSON(KEYS.profile, nextProfile);

    const key = loadApiKey();
    setAiKey(key);
    aiKeyRef.current = key;
    const model = readString(KEYS.aiModel) || '';
    setAiModelSlug(model);
    aiModelSlugRef.current = model;
    setAiModelInput(model);
    const savedProducts = readJSON<ProductItem[]>(KEYS.products, []);
    if (Array.isArray(savedProducts) && savedProducts.length) {
      setProducts(savedProducts.filter((p) => p && typeof p.id === 'number').slice(0, 12));
    }
    const savedLogs = readJSON<LogItem[]>(KEYS.logs, []);
    if (Array.isArray(savedLogs) && savedLogs.length) {
      setLogs(savedLogs.filter((l) => l && typeof l.text === 'string').slice(0, 20));
    }

    if (!seen) {
      setDemoScene(0);
      setDemoActive(true);
    } else {
      setPhase('toFront');
      const id = window.setTimeout(() => {
        setPhase('respond');
        setBubble(pendingSummaryRef.current || translate(langRef.current, 'inviteBubble'));
        pendingSummaryRef.current = '';
        inputRef.current?.focus();
      }, 800);
      return () => window.clearTimeout(id);
    }
  }, []);

  // 每 60 秒更新生活時段，順手把 lastVisit 記到本機（回來時可算離開摘要）
  useEffect(() => {
    const id = window.setInterval(() => {
      const tNow = Date.now();
      setNowMs(tNow);
      if (profileRef.current.firstVisit) {
        profileRef.current = { ...profileRef.current, lastVisit: new Date(tNow).toISOString() };
        writeJSON(KEYS.profile, profileRef.current);
      }
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  // 離線／上線提示
  useEffect(() => {
    if (typeof navigator !== 'undefined') setOnline(navigator.onLine !== false);
    const onOnline = () => {
      setOnline(true);
      showToast(translate(langRef.current, 'onlineRestored'));
    };
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [showToast]);

  // OpenRouter OAuth PKCE 回跳處理（單次使用 verifier，finally 清除）
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const state = params.get('state');
    const oauthError = params.get('error');
    if (!code && !state && !oauthError) return;
    if (oauthProcessingRef.current) return;
    oauthProcessingRef.current = true;
    const cleanUrl = () => {
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete('code');
        url.searchParams.delete('state');
        url.searchParams.delete('error');
        window.history.replaceState({}, '', url.pathname + (url.search ? url.search : ''));
      } catch {
        /* ignore */
      }
    };
    (async () => {
      try {
        if (oauthError) {
          clearPkce();
          setOauthMsg(translate(langRef.current, 'aiConnectFailed'));
          setAiAccountOpen(true);
          cleanUrl();
          return;
        }
        const rec = loadPkce();
        if (!code || !rec || state !== rec.state) {
          clearPkce();
          setOauthMsg(translate(langRef.current, 'aiStateMismatch'));
          setAiAccountOpen(true);
          cleanUrl();
          return;
        }
        let result: Awaited<ReturnType<typeof exchangeCode>>;
        try {
          result = await exchangeCode(code, rec.verifier);
        } finally {
          clearPkce();
        }
        cleanUrl();
        if (result.ok) {
          saveApiKey(result.key);
          setAiKey(result.key);
          aiKeyRef.current = result.key;
          const msg = translate(langRef.current, 'aiConnectSuccess');
          setOauthMsg(msg);
          showToast(msg);
          setBubble(msg);
          setAiAccountOpen(true);
          addLog('recordAI');
        } else {
          setOauthMsg(translate(langRef.current, 'aiConnectFailed'));
          setAiAccountOpen(true);
        }
      } finally {
        oauthProcessingRef.current = false;
      }
    })();
  }, [addLog, showToast]);

  useEffect(() => {
    if (!demoActive) return;
    const id = window.setTimeout(
      () => {
        if (demoScene >= 4) {
          finishDemo(true);
        } else {
          setDemoScene((s) => s + 1);
        }
      },
      demoScene >= 4 ? 3200 : 2900
    );
    return () => window.clearTimeout(id);
  }, [demoActive, demoScene, finishDemo]);

  useEffect(() => {
    return () => {
      clearTimers();
      if (charTimerRef.current !== null) window.clearTimeout(charTimerRef.current);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      getAudio().disable();
    };
  }, [clearTimers]);

  /* ------------------------------ 任務流程 ------------------------------ */
  const openModels = useCallback(() => {
    setControlOpen(false);
    setRecordsOpen(false);
    setAdvancedOpen(false);
    setPickedModelId(null);
    setModelSearchOpen(false);
    setModelSearchText('');
    setModelsOpen(true);
    getAudio().magic();
  }, []);

  /* ------------------------- Stage 2：個人化與互動 ------------------------- */
  const openPersonalize = useCallback(() => {
    setInteractionOpen(false);
    setControlOpen(false);
    setPersonalizeName(profileRef.current.name);
    setPersonalizeOpen(true);
    setPhase('respond');
    setBubble(translate(langRef.current, 'personalizeInvite'));
    getAudio().magic();
  }, []);

  const closePersonalize = useCallback(() => {
    setPersonalizeOpen(false);
    updateProfile({ invited: true });
    setPhase('idle');
    setBubble('');
    getAudio().click();
  }, [updateProfile]);

  const savePersonaName = useCallback(
    (raw: string) => {
      const name = raw.trim().slice(0, 24);
      if (!name) return;
      updateProfile({ name });
      setPersonalizeName(name);
      const msg = translate(langRef.current, 'personalizeSavedName', { name });
      setBubble(msg);
      showToast(msg);
      addLog('recordPersonalize');
      getAudio().click();
    },
    [addLog, showToast, updateProfile]
  );

  const saveRelation = useCallback(
    (relation: Relation) => {
      updateProfile({ relation });
      const msg = translate(langRef.current, 'personalizeSavedRelation', {
        relation: translate(langRef.current, RELATION_KEY[relation]),
      });
      setBubble(msg);
      showToast(msg);
      addLog('recordPersonalize');
      getAudio().click();
    },
    [addLog, showToast, updateProfile]
  );

  const saveHomeStyle = useCallback(
    (style: HomeStyle) => {
      updateProfile({ style });
      const msg = translate(langRef.current, 'personalizeSavedStyle', {
        style: translate(langRef.current, STYLE_KEY[style]),
      });
      setBubble(msg);
      showToast(msg);
      addLog('recordPersonalize');
      getAudio().click();
    },
    [addLog, showToast, updateProfile]
  );

  const saveOutfit = useCallback(
    (outfit: Outfit) => {
      updateProfile({ outfit });
      const msg = translate(langRef.current, 'outfitChanged', {
        outfit: translate(langRef.current, OUTFIT_KEY[outfit]),
      });
      setBubble(msg);
      showToast(msg);
      addLog('recordOutfit');
      setOutfitOpen(false);
      getAudio().click();
    },
    [addLog, showToast, updateProfile]
  );

  const openChat = useCallback(() => {
    setInteractionOpen(false);
    setChatOpen(true);
    setChatMsgs((prev) => {
      if (prev.length > 0) return prev;
      const greetingKey =
        period === 'morning'
          ? 'chatGreetingMorning'
          : period === 'evening'
            ? 'chatGreetingEvening'
            : period === 'night'
              ? 'chatGreetingNight'
              : 'chatGreetingAfternoon';
      return [{ id: Date.now(), from: 'char' as const, text: translate(langRef.current, greetingKey) }];
    });
    getAudio().click();
  }, [period]);

  const sendChat = useCallback(async () => {
    const text = chatInput.trim();
    if (!text || chatThinking) return;
    setChatInput('');
    const myMsg: ChatMsg = { id: Date.now(), from: 'me', text };
    setChatMsgs((prev) => [...prev, myMsg].slice(-30));
    updateProfile({ affinity: nextAffinity(profileRef.current.affinity) });
    addLog('recordChat');
    const keyNow = aiKeyRef.current;
    const offlineNow = typeof navigator !== 'undefined' && navigator.onLine === false;
    const name = profileRef.current.name.trim() || translate(langRef.current, 'personalizeDefaultName');
    if (keyNow && !offlineNow) {
      setChatThinking(true);
      const relationLabel = translate(langRef.current, RELATION_KEY[profileRef.current.relation]);
      const messages: ChatMessage[] = [
        {
          role: 'system',
          content: characterPrompt(name, relationLabel, translate(langRef.current, periodActivityKey(period)), langRef.current),
        },
        { role: 'user', content: text },
      ];
      const res = await runChatCompletion({
        apiKey: keyNow,
        model: aiModelSlugRef.current || AUTO_MODEL,
        messages,
        maxTokens: 220,
      });
      setChatThinking(false);
      if (res.ok && res.text) {
        setChatMsgs((prev) => [...prev, { id: Date.now() + 1, from: 'char' as const, text: res.text as string, isAi: true }].slice(-30));
        return;
      }
      if (res.kind === 'auth') {
        clearApiKey();
        setAiKey(null);
        aiKeyRef.current = null;
        showToast(translate(langRef.current, 'aiErrorAuth'));
      }
      setChatMsgs((prev) => [
        ...prev,
        { id: Date.now() + 2, from: 'char' as const, text: translate(langRef.current, 'chatFallback') },
      ].slice(-30));
      return;
    }
    const pool = ['chatLocal2', 'chatLocal3', 'chatLocal4'];
    const pick = pool[Math.floor(Math.random() * pool.length)];
    setChatMsgs((prev) => [
      ...prev,
      { id: Date.now() + 3, from: 'char' as const, text: translate(langRef.current, pick) },
    ].slice(-30));
  }, [addLog, chatInput, chatThinking, period, showToast, updateProfile]);

  const handleDoTogether = useCallback(() => {
    setInteractionOpen(false);
    updateProfile({ affinity: nextAffinity(profileRef.current.affinity) });
    addLog('recordInteraction');
    handleSubmitTextRef.current(translate(langRef.current, 'doTogetherTask'));
  }, [addLog, updateProfile]);

  /* ------------------------- Stage 2：自有 AI 帳號 ------------------------- */
  const startConnectAI = useCallback(async () => {
    setOauthMsg(translate(langRef.current, 'aiConnectBusy'));
    try {
      const pair = await createPkce();
      const callbackUrl = window.location.origin + window.location.pathname;
      savePkce({ verifier: pair.verifier, state: pair.state, createdAt: Date.now(), callbackUrl });
      setOauthPendingUrl(buildAuthUrl(pair.challenge, pair.state, callbackUrl));
      setOauthMsg('');
    } catch {
      setOauthMsg(translate(langRef.current, 'aiConnectFailed'));
    }
  }, []);

  const cancelConnectAI = useCallback(() => {
    clearPkce();
    setOauthPendingUrl(null);
    setOauthMsg('');
  }, []);

  const disconnectAI = useCallback(() => {
    clearApiKey();
    removeKey(KEYS.aiModel);
    clearPkce();
    setAiKey(null);
    aiKeyRef.current = null;
    setAiModelSlug('');
    aiModelSlugRef.current = '';
    setAiModelInput('');
    setOauthPendingUrl(null);
    const msg = translate(langRef.current, 'aiDisconnectedToast');
    setOauthMsg(msg);
    showToast(msg);
  }, [showToast]);

  const saveAiModel = useCallback(() => {
    const slug = aiModelInput.trim();
    if (slug) {
      writeString(KEYS.aiModel, slug);
      setAiModelSlug(slug);
      aiModelSlugRef.current = slug;
    } else {
      removeKey(KEYS.aiModel);
      setAiModelSlug('');
      aiModelSlugRef.current = '';
    }
    showToast(translate(langRef.current, 'aiModelSaved'));
  }, [aiModelInput, showToast]);

  /* ------------------------- Stage 2：資料匯出與刪除 ------------------------- */
  const handleExportData = useCallback(() => {
    try {
      const data = collectExportData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `kukuwow-data-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast(translate(langRef.current, 'exportDone'));
    } catch {
      /* ignore */
    }
  }, [showToast]);

  const handleDeleteData = useCallback(() => {
    if (!deleteArmed) {
      setDeleteArmed(true);
      if (deleteTimerRef.current !== null) window.clearTimeout(deleteTimerRef.current);
      deleteTimerRef.current = window.setTimeout(() => setDeleteArmed(false), 5000);
      return;
    }
    clearTimers();
    clearAllAppData();
    if (deleteTimerRef.current !== null) window.clearTimeout(deleteTimerRef.current);
    setDeleteArmed(false);
    const reset = emptyProfile('');
    profileRef.current = reset;
    setProfile(reset);
    setTasks([]);
    setCurrentId(null);
    setProducts([]);
    setLogs([]);
    setAiKey(null);
    aiKeyRef.current = null;
    setAiModelSlug('');
    aiModelSlugRef.current = '';
    setAiModelInput('');
    setAiAccountOpen(false);
    setInteractionOpen(false);
    setChatOpen(false);
    setChatMsgs([]);
    setStatusOpen(false);
    setOutfitOpen(false);
    setPersonalizeOpen(false);
    setControlOpen(false);
    setModelsOpen(false);
    setCapsOpen(false);
    setBoardOpen(false);
    setShelfOpen(false);
    setOauthPendingUrl(null);
    setOauthMsg('');
    setPhase('idle');
    setBubble('');
    setOptionsVisible(false);
    setPaused(false);
    showToast(translate(langRef.current, 'dataDeleted'));
  }, [clearTimers, deleteArmed, showToast]);

  const handleSubmitText = useCallback(
    (raw: string) => {
      const text = raw.trim();
      if (!text) return;
      setInput('');

      const lower = text.toLowerCase();
      const wantsEn = text.includes('換英文') || lower.includes('switch to english') || lower === 'english';
      const wantsZh = text.includes('換中文') || lower.includes('switch to chinese') || lower === 'chinese' || lower === '中文';
      if (wantsEn) {
        setLang('en');
        langRef.current = 'en';
        try {
          window.localStorage.setItem('kw_lang', 'en');
        } catch {
          /* ignore */
        }
        setBubble(translate('en', 'langSwitchedEn'));
        return;
      }
      if (wantsZh) {
        setLang('zh');
        langRef.current = 'zh';
        try {
          window.localStorage.setItem('kw_lang', 'zh');
        } catch {
          /* ignore */
        }
        setBubble(translate('zh', 'langSwitchedZh'));
        return;
      }

      if (text.includes('換模型') || text.includes('換一個') || lower.includes('switch model')) {
        openModels();
        return;
      }
      if (
        text.includes('我會什麼') ||
        text.includes('你會什麼') ||
        lower.includes('what can you do')
      ) {
        setCapsOpen(true);
        return;
      }
      if (
        text.includes('改造我的家') ||
        text.includes('佈置我的家') ||
        text.includes('裝潢我的家') ||
        lower.includes('decorate my home')
      ) {
        openPersonalize();
        return;
      }
      if (text.includes('看狀態') || text.includes('角色狀態') || lower.includes('view status')) {
        setStatusOpen(true);
        setInteractionOpen(false);
        return;
      }
      if (text.includes('換衣服') || lower.includes('change outfit')) {
        setOutfitOpen(true);
        setInteractionOpen(false);
        return;
      }

      if (demoActive) {
        setDemoActive(false);
      }

      // DLP：敏感資料 Fail-Closed，不送出也不記原文
      const findings = detectSensitive(text);
      if (findings.length > 0) {
        addLog('recordSensitiveBlocked');
        showToast(t('sensitiveToast'));
        const busyDlp = phase !== 'idle' && phase !== 'done' && currentId !== null;
        if (busyDlp) {
          setBubble(t('sensitiveBlocked'));
          return;
        }
        clearTimers();
        setOptionsVisible(false);
        setControlOpen(false);
        setModelsOpen(false);
        setInteractionOpen(false);
        setPhase('respond');
        setBubble(t('sensitiveBlocked'));
        addTimer(() => {
          setPhase('idle');
          setBubble('');
        }, 4200);
        return;
      }

      const busy = phase !== 'idle' && phase !== 'done';
      if (busy && currentId !== null) {
        setBubble(t('busyBubble'));
        return;
      }

      clearTimers();
      setPaused(false);
      setOptionsVisible(false);
      setControlOpen(false);
      setModelsOpen(false);
      setShelfOpen(false);
      setInteractionOpen(false);
      setChatOpen(false);
      setStatusOpen(false);
      setOutfitOpen(false);
      setPersonalizeOpen(false);
      setAiAccountOpen(false);

      const id = Date.now();
      const newTask: TaskItem = { id, text, progress: 0, status: 'working' };
      setTasks((prev) => [newTask, ...prev].slice(0, 20));
      setCurrentId(id);
      finishedTaskRef.current = null;
      setBubble('');
      setPhase('toFront');
      addLog('recordTaskStart');
      getAudio().fly();

      addTimer(() => {
        setPhase('respond');
        setBubble(translate(langRef.current, 'respondRepeat', { text }));
        setOptionsVisible(true);
        addLog('recordFront');
        getAudio().magic();
      }, 1000);
    },
    [addLog, addTimer, clearTimers, currentId, demoActive, openModels, openPersonalize, phase, showToast, t]
  );
  handleSubmitTextRef.current = handleSubmitText;

  const runAiTask = useCallback(
    async (taskId: number, text: string, langNow: Lang) => {
      const key = aiKeyRef.current;
      if (!key) return;
      aiPendingRef.current = taskId;
      const baseModel = aiModelSlugRef.current || AUTO_MODEL;
      const messages: ChatMessage[] = [
        { role: 'system', content: taskPrompt(langNow) },
        { role: 'user', content: text },
      ];
      let res = await runChatCompletion({ apiKey: key, model: baseModel, messages, maxTokens: 400 });
      let usedModel = baseModel;
      if (!res.ok && res.kind === 'rate_limit' && baseModel !== AUTO_MODEL) {
        res = await runChatCompletion({ apiKey: key, model: AUTO_MODEL, messages, maxTokens: 400 });
        usedModel = AUTO_MODEL;
        if (res.ok) showToast(translate(langRef.current, 'aiFallbackTried'));
      }
      if (aiPendingRef.current !== taskId) return;
      aiPendingRef.current = null;
      if (currentIdRef.current !== taskId) return;
      if (res.ok && res.text) {
        pendingResultRef.current = { taskId, body: res.text, isAi: true, model: usedModel };
        addLog('recordAI');
        setTasks((prev) =>
          prev.map((item) =>
            item.id === taskId ? { ...item, progress: 100, status: 'done' as TaskStatus } : item
          )
        );
        return;
      }
      const kind = res.kind;
      if (kind === 'auth') {
        clearApiKey();
        setAiKey(null);
        aiKeyRef.current = null;
        setOauthMsg(translate(langRef.current, 'aiErrorAuth'));
      }
      const errKey =
        kind === 'rate_limit'
          ? 'aiErrorRateLimit'
          : kind === 'timeout'
            ? 'aiErrorTimeout'
            : kind === 'network'
              ? 'aiErrorNetwork'
              : kind === 'server'
                ? 'aiErrorServer'
                : kind === 'auth'
                  ? 'aiErrorAuth'
                  : 'aiErrorEmpty';
      const errMsg = translate(langRef.current, errKey);
      setBubble(errMsg);
      showToast(errMsg);
      addLog('recordAIFallback');
      pendingResultRef.current = {
        taskId,
        body: translate(langRef.current, 'aiDemoTaskResult', { text }),
        isAi: false,
        model: 'local-demo',
      };
      setTasks((prev) =>
        prev.map((item) =>
          item.id === taskId ? { ...item, progress: 100, status: 'done' as TaskStatus } : item
        )
      );
    },
    [addLog, showToast]
  );

  const chooseOption = useCallback(
    (kind: 'start' | 'only' | 'later') => {
      if (currentId === null) return;
      const task = tasks.find((item) => item.id === currentId);
      if (!task) return;
      setOptionsVisible(false);
      getAudio().click();
      if (kind === 'later') {
        addLog('recordCancel');
        setTasks((prev) =>
          prev.map((item) =>
            item.id === currentId ? { ...item, status: 'cancelled', progress: 0 } : item
          )
        );
        setBubble(t('cancelBubble'));
        setPhase('toWork');
        addTimer(() => {
          setPhase('idle');
          setBubble('');
        }, 900);
        return;
      }
      setBubble(langRef.current === 'zh' ? '好，馬上辦！' : 'Okay, on it!');
      addLog('recordWorkStart');
      setPhase('toWork');
      getAudio().fly();
      addTimer(() => {
        setPhase('working');
        const keyNow = aiKeyRef.current;
        const offlineNow = typeof navigator !== 'undefined' && navigator.onLine === false;
        if (keyNow && !offlineNow) {
          aiPendingRef.current = task.id;
          setBubble(translate(langRef.current, 'aiThinking'));
          void runAiTask(task.id, task.text, langRef.current);
        } else if (keyNow && offlineNow) {
          setBubble(translate(langRef.current, 'aiOfflineNoCall'));
        } else {
          setBubble(translate(langRef.current, 'workingBubble', { text: task.text }));
        }
      }, 950);
    },
    [addLog, addTimer, currentId, runAiTask, t, tasks]
  );

  // 工作進度：每 80ms 前進 2.5%（約 3.2 秒完成）；暫停時停止
  useEffect(() => {
    if (phase !== 'working' || paused || demoActive || currentId === null) return;
    if (progressIntervalRef.current !== null) return;
    progressIntervalRef.current = window.setInterval(() => {
      const aiPending = aiPendingRef.current === currentId;
      setTasks((prev) =>
        prev.map((item) => {
          if (item.id !== currentId || item.status !== 'working') return item;
          const cap = aiPending ? 88 : 100;
          const next = Math.min(cap, Math.round((item.progress + 2.5) * 10) / 10);
          return {
            ...item,
            progress: next,
            status: !aiPending && next >= 100 ? 'done' : 'working',
          };
        })
      );
    }, 80);
    return () => {
      if (progressIntervalRef.current !== null) {
        window.clearInterval(progressIntervalRef.current);
        progressIntervalRef.current = null;
      }
    };
  }, [phase, paused, demoActive, currentId]);

  // 任務完成：成品上架、小精靈慶祝，再回到待命
  useEffect(() => {
    if (phase !== 'working' || !currentTask) return;
    if (currentTask.status !== 'done') return;
    if (finishedTaskRef.current === currentTask.id) return;
    finishedTaskRef.current = currentTask.id;
    if (progressIntervalRef.current !== null) {
      window.clearInterval(progressIntervalRef.current);
      progressIntervalRef.current = null;
    }
    const pending = pendingResultRef.current && pendingResultRef.current.taskId === currentTask.id
      ? pendingResultRef.current
      : null;
    pendingResultRef.current = null;
    aiPendingRef.current = null;
    setPhase('done');
    setBubble(translate(langRef.current, 'doneBubble'));
    setProducts((prev) => {
      if (prev.some((p) => p.id === currentTask.id)) return prev;
      const next: ProductItem[] = [
        {
          id: currentTask.id,
          name: translate(langRef.current, 'productName', { text: currentTask.text }),
          desc: translate(langRef.current, 'productDesc'),
          body:
            pending?.body ??
            translate(langRef.current, 'aiDemoTaskResult', { text: currentTask.text }),
          isAi: pending?.isAi ?? false,
          model: pending?.model,
        },
        ...prev,
      ].slice(0, 12);
      writeJSON(KEYS.products, next);
      return next;
    });
    addLog('recordDone');
    getAudio().complete();
    addTimer(() => {
      if (!profileRef.current.invited && !inviteShownRef.current) {
        inviteShownRef.current = true;
        updateProfile({ invited: true });
        setPhase('respond');
        setBubble(translate(langRef.current, 'personalizeInvite'));
        setPersonalizeName(profileRef.current.name);
        setPersonalizeOpen(true);
        getAudio().magic();
      } else {
        setPhase('idle');
        setBubble('');
      }
    }, 2600);
  }, [addLog, addTimer, currentTask, phase, updateProfile]);

  const cancelTask = useCallback(() => {
    clearTimers();
    aiPendingRef.current = null;
    pendingResultRef.current = null;
    if (currentId !== null) {
      setTasks((prev) =>
        prev.map((item) =>
          item.id === currentId && item.status === 'working'
            ? { ...item, status: 'cancelled', progress: 0 }
            : item
        )
      );
    }
    setOptionsVisible(false);
    setControlOpen(false);
    setModelsOpen(false);
    setRecordsOpen(false);
    setPaused(false);
    setInteractionOpen(false);
    setPersonalizeOpen(false);
    setBubble(t('cancelBubble'));
    addLog('recordCancel');
    getAudio().click();
    setPhase('toWork');
    addTimer(() => {
      setPhase('idle');
      setBubble('');
    }, 950);
  }, [addLog, addTimer, clearTimers, currentId, t]);

  const togglePause = useCallback(() => {
    if (phase !== 'working') return;
    setPaused((prev) => {
      const next = !prev;
      addLog(next ? 'recordPause' : 'recordResume');
      showToast(t(next ? 'controlPausedToast' : 'controlResumedToast'));
      getAudio().click();
      return next;
    });
  }, [addLog, phase, showToast, t]);

  const pickModel = useCallback(
    (modelId: string) => {
      const model = MODELS.find((m) => m.id === modelId);
      if (!model) return;
      setPickedModelId(modelId);
      setSelectedModelId(modelId);
      setBubble(translate(langRef.current, 'modelConfirm'));
      addLog('recordSwitch');
      getAudio().magic();
      addTimer(() => {
        setModelsOpen(false);
        setPickedModelId(null);
      }, 1250);
    },
    [addLog, addTimer]
  );

  const submitModelSearch = useCallback(() => {
    const text = modelSearchText.trim();
    if (!text) return;
    const lower = text.toLowerCase();
    const found = MODELS.find(
      (m) => m.real.toLowerCase().includes(lower) || m.id.includes(lower)
    );
    if (found) {
      setModelSearchText('');
      pickModel(found.id);
      return;
    }
    setModelSearchText('');
    if (aiKeyRef.current && /^[a-z0-9._-]+\/[a-zA-Z0-9._:-]+$/.test(text)) {
      writeString(KEYS.aiModel, text);
      setAiModelSlug(text);
      aiModelSlugRef.current = text;
      setAiModelInput(text);
      setModelsOpen(false);
      showToast(translate(langRef.current, 'aiModelSaved'));
      setBubble(translate(langRef.current, 'modelConfirm'));
      addLog('recordSwitch');
      return;
    }
    setModelsOpen(false);
    showToast(translate(langRef.current, 'modelSearchAdded'));
    addLog('recordSwitch');
  }, [addLog, modelSearchText, pickModel, showToast]);

  /* ------------------------------ 角色互動 ------------------------------ */
  const onCharacterClick = useCallback(() => {
    charIdxRef.current += 1;
    const pick = (charIdxRef.current - 1) % 3;
    const lines =
      period === 'morning'
        ? ['characterMorning1', 'characterMorning2', 'characterMorning3']
        : period === 'evening'
          ? ['characterEvening1', 'characterEvening2', 'characterEvening3']
          : period === 'night'
            ? ['characterNight1', 'characterNight2', 'characterNight3']
            : ['characterBubble1', 'characterBubble2', 'characterBubble3'];
    setCharBubble(t(lines[pick]));
    setInteractionOpen(true);
    setChatOpen(false);
    setStatusOpen(false);
    setOutfitOpen(false);
    updateProfile({ affinity: nextAffinity(profileRef.current.affinity) });
    getAudio().click();
    if (charTimerRef.current !== null) window.clearTimeout(charTimerRef.current);
    charTimerRef.current = window.setTimeout(() => setCharBubble(''), 5000);
  }, [period, t, updateProfile]);

  /* ------------------------------ 聲音開關 ------------------------------ */
  const toggleSound = useCallback(async () => {
    const audio = getAudio();
    if (soundOn) {
      audio.disable();
      setSoundOn(false);
    } else {
      await audio.enable();
      audio.click();
      setSoundOn(true);
    }
  }, [soundOn]);

  /* ------------------------------ 語音輸入 ------------------------------ */
  const startVoice = useCallback(() => {
    if (typeof window === 'undefined') return;
    const w = window as unknown as {
      SpeechRecognition?: SpeechCtor;
      webkitSpeechRecognition?: SpeechCtor;
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) {
      showToast(t('micUnsupported'));
      inputRef.current?.focus();
      return;
    }
    if (listening) return;
    try {
      const rec = new Ctor();
      rec.lang = lang === 'zh' ? 'zh-TW' : 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (event) => {
        const said = event.results?.[0]?.[0]?.transcript ?? '';
        if (said) handleSubmitText(said);
      };
      rec.onerror = () => {
        setListening(false);
        showToast(t('micDenied'));
      };
      rec.onend = () => setListening(false);
      rec.start();
      setListening(true);
      showToast(t('listening'));
    } catch {
      setListening(false);
      showToast(t('micUnsupported'));
      inputRef.current?.focus();
    }
  }, [handleSubmitText, lang, listening, showToast, t]);

  const onSubmit = useCallback(
    (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      handleSubmitText(input);
    },
    [handleSubmitText, input]
  );

  /* ------------------------------ 顯示衍生狀態 ------------------------------ */
  const effectivePhase: Phase = demoActive ? DEMO_PHASES[demoScene] : phase;
  const effectiveProgress = demoActive
    ? DEMO_PROGRESS[demoScene]
    : (currentTask?.progress ?? 0);

  const displayTasks: TaskItem[] = useMemo(() => {
    if (demoActive) {
      if (demoScene === 0) return [];
      return [
        {
          id: -1,
          text: translate(lang, 'quickTry1'),
          progress: DEMO_PROGRESS[demoScene],
          status: demoScene >= 4 ? 'done' : 'working',
        },
      ];
    }
    return tasks;
  }, [demoActive, demoScene, lang, tasks]);

  const displayProducts: ProductItem[] = useMemo(() => {
    if (demoActive) {
      if (demoScene < 4) return products;
      return [
        {
          id: -1,
          name: translate(lang, 'productName', { text: translate(lang, 'quickTry1') }),
          desc: translate(lang, 'productDesc'),
        },
        ...products,
      ];
    }
    return products;
  }, [demoActive, demoScene, lang, products, tasks]);

  const effectiveBubble = useMemo(() => {
    if (!demoActive) return bubble;
    if (demoScene === 2) {
      return translate(lang, 'respondRepeat', { text: translate(lang, 'quickTry1') });
    }
    if (demoScene === 4) return translate(lang, 'doneBubble');
    return '';
  }, [bubble, demoActive, demoScene, lang]);

  const plaqueText = useMemo(() => {
    if (demoActive) {
      const keys = ['phaseIdle', 'phaseToFront', 'phaseRespond', 'phaseWorking', 'phaseDone'];
      return translate(lang, keys[demoScene]);
    }
    if (paused && phase === 'working') return t('phasePaused');
    if (phase === 'respond' && optionsVisible) return t('phaseRespond');
    const map: Record<Phase, string> = {
      idle: 'phaseIdle',
      toFront: 'phaseToFront',
      respond: 'phaseRespond',
      toWork: 'phaseToWork',
      working: 'phaseWorking',
      done: 'phaseDone',
    };
    return t(map[phase]);
  }, [demoActive, demoScene, lang, optionsVisible, paused, phase, t]);

  const showOptions = optionsVisible && !demoActive;
  const spriteHue = `${selectedModel.hue}deg`;

  const capCards = useMemo(
    () => [
      { icon: '🧹', title: 'capTask', desc: 'capTaskDesc', action: 'task', exampleKey: 'quickTry1' },
      { icon: '⏰', title: 'capAutomation', desc: 'capAutomationDesc', action: 'task', exampleKey: 'quickTry2', tag: 'capGroupAuto' },
      { icon: '🔌', title: 'capConnect', desc: 'capConnectDesc', action: 'toast' },
      { icon: '✨', title: 'capSwitch', desc: 'capSwitchDesc', action: 'models' },
      { icon: '🗂️', title: 'capFiles', desc: 'capFilesDesc', action: 'task', exampleKey: 'quickTry1' },
      { icon: '🏡', title: 'capLife', desc: 'capLifeDesc', action: 'character' },
      { icon: '🎨', title: 'capPersonalize', desc: 'capPersonalizeDesc', action: 'personalize' },
      { icon: '🔑', title: 'capAI', desc: 'capAIDesc', action: 'ai' },
      { icon: '🎬', title: 'capDemo', desc: 'capDemoDesc', action: 'demo' },
    ],
    []
  );

  return (
    <main
      className="stage"
      data-testid="stage"
      data-period={period}
      data-style={profile.style}
      data-ai={aiConnected ? 'connected' : 'demo'}
      data-online={online ? '1' : '0'}
    >
      {/* 房間場景 */}
      <div className="room-layer" aria-hidden="true">
        <img className="room-img" src={`${process.env.NEXT_PUBLIC_BASE_PATH || ''}/assets/room.webp`} alt="" draggable={false} />
        <div className="period-overlay" />
        <div className="style-overlay" />
        <div className="festival-lights">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <span key={i} style={{ left: `${8 + i * 12}%`, animationDelay: `${i * 0.3}s` }} />
          ))}
        </div>
        <div className="room-sun" />
        <div className="room-vignette" />
        <div className="motes">
          {MOTES.map((m, i) => (
            <span
              key={i}
              className="mote"
              style={{ left: m.left, top: m.top, animationDelay: m.delay, animationDuration: m.dur }}
            />
          ))}
        </div>
        <div className="steam" />
      </div>

      {/* 頂部列 */}
      <header className="topbar">
        <div className="brand">
          <span className="brand-dot" aria-hidden="true">✦</span>
          <span className="brand-name">{t('brand')}</span>
          <span className="brand-sub">{t('brandSub')}</span>
        </div>
        <div className="top-actions">
          <button
            type="button"
            className="top-btn"
            data-testid="sound-btn"
            aria-label={soundOn ? t('soundOff') : t('soundOn')}
            title={soundOn ? t('soundOff') : t('soundOn')}
            onClick={toggleSound}
          >
            <span aria-hidden="true">{soundOn ? '🔔' : '🔕'}</span>
            <span className="top-btn-label">{soundOn ? t('soundOff') : t('soundOn')}</span>
          </button>
          <button
            type="button"
            className="top-btn"
            data-testid="replay-demo-btn"
            aria-label={t('replayDemo')}
            title={t('replayDemo')}
            onClick={startDemo}
          >
            <span aria-hidden="true">🎬</span>
            <span className="top-btn-label">{t('replayDemo')}</span>
          </button>
          <button
            type="button"
            className="top-btn"
            data-testid="capabilities-btn"
            aria-label={t('capabilities')}
            title={t('capabilities')}
            onClick={() => setCapsOpen(true)}
          >
            <span aria-hidden="true">💡</span>
            <span className="top-btn-label">{t('capabilities')}</span>
          </button>
        </div>
      </header>

      {!online && (
        <div className="offline-banner" data-testid="offline-banner" role="status">
          📴 {t('offlineBanner')}
        </div>
      )}

      {/* 角色互動熱區 */}
      <button
        type="button"
        className="character-hotspot"
        data-testid="character-hotspot"
        aria-label={t('characterLabel')}
        onClick={onCharacterClick}
      />
      {charBubble && (
        <div className="character-bubble" data-testid="character-bubble" role="status">
          {charBubble}
        </div>
      )}

      {!interactionOpen && !chatOpen && !statusOpen && !outfitOpen && !personalizeOpen && !aiAccountOpen && !capsOpen && !modelsOpen && !controlOpen && (
        <button
          type="button"
          className="life-status"
          data-testid="life-status"
          aria-label={t('lifeStatusLabel')}
          onClick={onCharacterClick}
        >
          <span className="life-status-icon" aria-hidden="true">{periodIcon}</span>
          <span className="life-status-text">{activityText}</span>
          <span className="life-status-days">{t('daysTogether', { days: String(daysTogether) })}</span>
        </button>
      )}

      {/* 任務板 */}
      <button
        type="button"
        className="board-widget"
        data-testid="task-board"
        aria-label={t('boardModalTitle')}
        onClick={() => {
          getAudio().click();
          setBoardOpen(true);
        }}
      >
        <span className="board-pin" aria-hidden="true" />
        <span className="board-head">
          <span>📋 {t('boardTitle')}</span>
          <span className="board-count">{displayTasks.length}</span>
        </span>
        {displayTasks.length === 0 ? (
          <span className="board-empty">{t('boardEmpty')}</span>
        ) : (
          <span className="board-list">
            {displayTasks.slice(0, 2).map((task) => (
              <span key={task.id} className="board-task">
                <span className="board-task-text">{task.text}</span>
                <span className="bar">
                  <span className="bar-fill" style={{ width: `${task.progress}%` }} />
                </span>
              </span>
            ))}
          </span>
        )}
        <span className="widget-hint">{t('boardHint')} ›</span>
      </button>

      {/* 成品架 */}
      <button
        type="button"
        className="shelf-widget"
        data-testid="shelf"
        aria-label={t('shelfModalTitle')}
        onClick={() => {
          getAudio().click();
          setShelfOpen(true);
        }}
      >
        <span className="shelf-head">
          <span>🗄️ {t('shelfTitle')}</span>
          <span className="board-count">{displayProducts.length}</span>
        </span>
        {displayProducts.length === 0 ? (
          <span className="board-empty">{t('shelfEmpty')}</span>
        ) : (
          <span className="shelf-list">
            {displayProducts.slice(0, 2).map((p) => (
              <span key={p.id} className="shelf-item">
                <span aria-hidden="true">📦</span>
                <span className="shelf-item-name">{p.name}</span>
              </span>
            ))}
          </span>
        )}
        <span className="widget-hint">{t('shelfHint')} ›</span>
      </button>

      {/* 小精靈 */}
      <div className="sprite-layer">
        <div
          className={`sprite-anchor${paused && effectivePhase === 'working' ? ' is-paused' : ''}`}
          data-testid="sprite"
          data-phase={effectivePhase}
          data-model={selectedModel.id}
          style={{ '--sprite-hue': spriteHue } as CSSProperties}
        >
          <span className="sprite-plaque" data-testid="sprite-plaque">
            {plaqueText}
          </span>
          {effectiveBubble && (
            <div className="sprite-bubble" data-testid="sprite-bubble" role="status" aria-live="polite">
              {effectiveBubble}
            </div>
          )}
          <button
            type="button"
            className="sprite-btn"
            data-testid="sprite-btn"
            aria-label={t('spriteLabel')}
            onClick={() => {
              getAudio().click();
              setRecordsOpen(false);
              setAdvancedOpen(false);
              setControlOpen((v) => !v);
            }}
          >
            <span className="sprite-bob">
              <img
                className="sprite-img"
                src={`${process.env.NEXT_PUBLIC_BASE_PATH || ''}/assets/sprite.webp`}
                alt=""
                draggable={false}
              />
            </span>
            <span className="sprite-glow" aria-hidden="true" />
            {effectivePhase === 'done' && (
              <span className="sprite-sparkles" aria-hidden="true">
                <i>✦</i>
                <i>✧</i>
                <i>✦</i>
                <i>✧</i>
              </span>
            )}
          </button>
        </div>

        {showOptions && (
          <div className="options" data-testid="options" role="group" aria-label={t('phaseRespond')}>
            <button
              type="button"
              className="option-card option-primary"
              data-testid="option-start"
              onClick={() => chooseOption('start')}
            >
              <span className="option-icon" aria-hidden="true">✨</span>
              <span className="option-title">{t('optionStart')}</span>
              <span className="option-desc">{t('optionStartDesc')}</span>
            </button>
            <button
              type="button"
              className="option-card"
              data-testid="option-only"
              onClick={() => chooseOption('only')}
            >
              <span className="option-icon" aria-hidden="true">📝</span>
              <span className="option-title">{t('optionOnly')}</span>
              <span className="option-desc">{t('optionOnlyDesc')}</span>
            </button>
            <button
              type="button"
              className="option-card"
              data-testid="option-later"
              onClick={() => chooseOption('later')}
            >
              <span className="option-icon" aria-hidden="true">🌙</span>
              <span className="option-title">{t('optionLater')}</span>
              <span className="option-desc">{t('optionLaterDesc')}</span>
            </button>
          </div>
        )}
      </div>

      {/* 控制卡 */}
      {controlOpen && (
        <section className="control-card" data-testid="control-card" aria-label={t('controlTitle')}>
          <div className="card-head">
            <span className="card-head-title">
              <span aria-hidden="true">🧚</span> {t('controlTitle')}
            </span>
            <button
              type="button"
              className="icon-close"
              data-testid="control-close"
              aria-label={t('controlClose')}
              onClick={() => setControlOpen(false)}
            >
              ✕
            </button>
          </div>
          <div className="control-grid">
            <button
              type="button"
              className="chip-btn"
              data-testid="control-pause"
              disabled={phase !== 'working'}
              onClick={togglePause}
            >
              {paused ? `▶️ ${t('controlResume')}` : `⏸️ ${t('controlPause')}`}
            </button>
            <button type="button" className="chip-btn" data-testid="control-switch" onClick={openModels}>
              🔁 {t('controlSwitch')}
            </button>
            <button
              type="button"
              className="chip-btn"
              data-testid="control-ai"
              onClick={() => {
                setControlOpen(false);
                setOauthPendingUrl(null);
                setAiAccountOpen(true);
              }}
            >
              🔑 {t('controlAi')}
            </button>
            <button
              type="button"
              className="chip-btn"
              data-testid="control-records"
              onClick={() => setRecordsOpen((v) => !v)}
            >
              📜 {t('controlRecords')}
            </button>
            <button
              type="button"
              className="chip-btn chip-danger"
              data-testid="control-cancel"
              onClick={cancelTask}
            >
              🗑️ {t('controlCancel')}
            </button>
            <button
              type="button"
              className="chip-btn chip-ghost"
              data-testid="control-advanced"
              onClick={() => setAdvancedOpen((v) => !v)}
            >
              🛠️ {t('controlAdvanced')}
            </button>
          </div>
          {recordsOpen && (
            <div className="card-sub" data-testid="records-list">
              <div className="card-sub-title">{t('recordsTitle')}</div>
              {logs.length === 0 ? (
                <p className="muted">{t('recordsEmpty')}</p>
              ) : (
                <ul className="log-list">
                  {logs.slice(0, 8).map((item) => (
                    <li key={item.id}>
                      <span className="log-time">{item.time}</span> {item.text}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {advancedOpen && (
            <div className="card-sub">
              <div className="card-sub-title">{t('modelAdvancedTitle')}</div>
              <p className="advanced-line">
                模型：{selectedModel.real}（{selectedModel.quotaZh}）
              </p>
              <p className="advanced-line">
                {t('statusAIMode')}：{aiConnected ? t('aiStatusConnected') : t('aiStatusDemo')}
              </p>
              <p className="advanced-line">{t('modelRefLabel', { ref: aiModelRef })}</p>
              <p className="muted">{t('modelAdvancedHint')}</p>
            </div>
          )}
        </section>
      )}

      {/* 角色互動選項卡 */}
      {interactionOpen && !personalizeOpen && !chatOpen && !statusOpen && !outfitOpen && (
        <section className="interaction-card" data-testid="interaction-card" aria-label={t('interactionTitle')}>
          <div className="card-head">
            <span className="card-head-title">💬 {t('interactionTitle')}</span>
            <button
              type="button"
              className="icon-close"
              data-testid="interaction-close"
              aria-label={t('interactionClose')}
              onClick={() => setInteractionOpen(false)}
            >
              ✕
            </button>
          </div>
          <div className="interaction-grid">
            <button type="button" className="interaction-btn" data-testid="interaction-chat" onClick={openChat}>
              <span className="interaction-icon" aria-hidden="true">💬</span>
              <span className="interaction-label">{t('interactionChat')}</span>
              <span className="interaction-desc">{t('interactionChatDesc')}</span>
            </button>
            <button type="button" className="interaction-btn" data-testid="interaction-do" onClick={handleDoTogether}>
              <span className="interaction-icon" aria-hidden="true">☕</span>
              <span className="interaction-label">{t('interactionDo')}</span>
              <span className="interaction-desc">{t('interactionDoDesc')}</span>
            </button>
            <button
              type="button"
              className="interaction-btn"
              data-testid="interaction-status"
              onClick={() => {
                setInteractionOpen(false);
                setStatusOpen(true);
              }}
            >
              <span className="interaction-icon" aria-hidden="true">🧾</span>
              <span className="interaction-label">{t('interactionStatus')}</span>
              <span className="interaction-desc">{t('interactionStatusDesc')}</span>
            </button>
            <button
              type="button"
              className="interaction-btn"
              data-testid="interaction-outfit"
              onClick={() => {
                setInteractionOpen(false);
                setOutfitOpen(true);
              }}
            >
              <span className="interaction-icon" aria-hidden="true">👕</span>
              <span className="interaction-label">{t('interactionOutfit')}</span>
              <span className="interaction-desc">{t('interactionOutfitDesc')}</span>
            </button>
          </div>
        </section>
      )}

      {/* 聊天面板 */}
      {chatOpen && (
        <section className="side-panel chat-panel" data-testid="chat-panel" aria-label={t('chatTitle', { name: displayName })}>
          <div className="card-head">
            <span className="card-head-title">💬 {t('chatTitle', { name: displayName })}</span>
            <button
              type="button"
              className="icon-close"
              data-testid="chat-close"
              aria-label={t('chatClose')}
              onClick={() => setChatOpen(false)}
            >
              ✕
            </button>
          </div>
          <div className="chat-list" data-testid="chat-list">
            {chatMsgs.map((m) => (
              <div key={m.id} className={`chat-msg ${m.from === 'me' ? 'chat-me' : 'chat-char'}`}>
                <span>{m.text}</span>
                {m.from === 'char' && m.isAi && (
                  <span className="ai-badge" data-testid="chat-ai-badge">{t('chatAiLabel')}</span>
                )}
              </div>
            ))}
            {chatThinking && <div className="chat-msg chat-char chat-thinking">{t('chatThinking')}</div>}
          </div>
          {aiConnected && <div className="muted chat-ai-note">{t('chatAiBadge')}</div>}
          <form
            className="chat-form"
            onSubmit={(e) => {
              e.preventDefault();
              void sendChat();
            }}
          >
            <input
              className="text-input"
              data-testid="chat-input"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder={t('chatInputPlaceholder')}
              aria-label={t('chatInputPlaceholder')}
            />
            <button type="submit" className="chip-btn chip-primary" data-testid="chat-send">
              {t('chatSend')}
            </button>
          </form>
        </section>
      )}

      {/* 角色狀態面板 */}
      {statusOpen && (
        <section className="side-panel status-panel" data-testid="status-panel" aria-label={t('statusTitle', { name: displayName })}>
          <div className="card-head">
            <span className="card-head-title">🧾 {t('statusTitle', { name: displayName })}</span>
            <button
              type="button"
              className="icon-close"
              data-testid="status-close"
              aria-label={t('statusClose')}
              onClick={() => setStatusOpen(false)}
            >
              ✕
            </button>
          </div>
          <dl className="status-grid">
            <div>
              <dt>{t('statusActivity')}</dt>
              <dd data-testid="status-activity">{activityText}</dd>
            </div>
            <div>
              <dt>{t('statusAffinity')}</dt>
              <dd data-testid="status-affinity">
                {t(affinityInfo.i18nKey)}（{t('affinityPoints', { points: String(profile.affinity) })}）
              </dd>
            </div>
            <div>
              <dt>{t('statusDays')}</dt>
              <dd data-testid="status-days">{daysTogether}</dd>
            </div>
            <div>
              <dt>{t('plantLabel')}</dt>
              <dd data-testid="status-plant">{t(plantInfo.i18nKey)}</dd>
            </div>
            <div>
              <dt>{t('petLabel')}</dt>
              <dd data-testid="status-pet">{t(petInfo.i18nKey)}</dd>
            </div>
            <div>
              <dt>{t('statusOutfit')}</dt>
              <dd data-testid="status-outfit">{t(OUTFIT_KEY[profile.outfit])}</dd>
            </div>
            <div>
              <dt>{t('statusAIMode')}</dt>
              <dd data-testid="status-ai">{aiConnected ? t('statusAIConnected') : t('statusAIDemo')}</dd>
            </div>
          </dl>
        </section>
      )}

      {/* 換衣服選項卡 */}
      {outfitOpen && (
        <section className="side-panel outfit-panel" data-testid="outfit-panel" aria-label={t('interactionOutfit')}>
          <div className="card-head">
            <span className="card-head-title">👕 {t('interactionOutfit')}</span>
            <button
              type="button"
              className="icon-close"
              data-testid="outfit-close"
              aria-label={t('genericClose')}
              onClick={() => setOutfitOpen(false)}
            >
              ✕
            </button>
          </div>
          <div className="outfit-grid">
            {OUTFITS.map((o) => (
              <button
                key={o}
                type="button"
                className={`outfit-card${profile.outfit === o ? ' is-active' : ''}`}
                data-testid={`outfit-${o}`}
                onClick={() => saveOutfit(o)}
              >
                <span aria-hidden="true">{o === 'cardigan' ? '🧶' : o === 'tee' ? '👕' : '👔'}</span>
                <span>{t(OUTFIT_KEY[o])}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 個人化邀請 */}
      {personalizeOpen && (
        <div
          className="modal-backdrop"
          data-testid="personalization-panel"
          onClick={(e) => {
            if (e.target === e.currentTarget) closePersonalize();
          }}
        >
          <section className="modal-panel personalize-panel" role="dialog" aria-label={t('personalizeTitle')}>
            <div className="card-head">
              <span className="card-head-title">🎨 {t('personalizeTitle')}</span>
              <button type="button" className="icon-close" aria-label={t('genericClose')} onClick={closePersonalize}>
                ✕
              </button>
            </div>
            <p className="muted">{t('personalizeSub')}</p>
            <label className="field-label" htmlFor="personalize-name">{t('personalizeNameLabel')}</label>
            <div className="model-search-row">
              <input
                id="personalize-name"
                className="text-input"
                data-testid="personalize-name-input"
                value={personalizeName}
                onChange={(e) => setPersonalizeName(e.target.value)}
                placeholder={t('personalizeNamePlaceholder')}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    savePersonaName(personalizeName);
                  }
                }}
              />
              <button
                type="button"
                className="chip-btn chip-primary"
                data-testid="personalize-name-save"
                onClick={() => savePersonaName(personalizeName)}
              >
                {t('personalizeNameSave')}
              </button>
            </div>
            <div className="field-label">{t('personalizeRelationLabel')}</div>
            <div className="pill-grid">
              {RELATIONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  className={`choice-pill${profile.relation === r ? ' is-active' : ''}`}
                  data-testid={`relation-${r}`}
                  onClick={() => saveRelation(r)}
                >
                  {t(RELATION_KEY[r])}
                </button>
              ))}
            </div>
            <div className="field-label">{t('personalizeStyleLabel')}</div>
            <div className="pill-grid">
              {STYLES.map((st) => (
                <button
                  key={st}
                  type="button"
                  className={`choice-pill${profile.style === st ? ' is-active' : ''}`}
                  data-testid={`style-${st}`}
                  onClick={() => saveHomeStyle(st)}
                >
                  {t(STYLE_KEY[st])}
                </button>
              ))}
            </div>
            <div className="personalize-foot">
              <button type="button" className="chip-btn" data-testid="personalize-later" onClick={closePersonalize}>
                {t('personalizeLater')}
              </button>
            </div>
          </section>
        </div>
      )}

      {/* 我的 AI 帳號 */}
      {aiAccountOpen && (
        <div
          className="modal-backdrop"
          data-testid="ai-account-panel"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAiAccountOpen(false);
          }}
        >
          <section className="modal-panel ai-panel" role="dialog" aria-label={t('aiTitle')}>
            <div className="card-head">
              <span className="card-head-title">🔑 {t('aiTitle')}</span>
              <button
                type="button"
                className="icon-close"
                data-testid="ai-close"
                aria-label={t('genericClose')}
                onClick={() => setAiAccountOpen(false)}
              >
                ✕
              </button>
            </div>
            <p className="ai-intro">{t('aiIntro')}</p>
            <div className="ai-status-row">
              <span className="field-label">{t('aiStatusLabel')}</span>
              <span className={`ai-status-badge${aiConnected ? ' is-on' : ''}`} data-testid="ai-status">
                {aiConnected ? t('aiStatusConnected') : t('aiStatusDemo')}
              </span>
            </div>
            {!aiConnected && !oauthPendingUrl && (
              <button
                type="button"
                className="chip-btn chip-primary ai-connect-btn"
                data-testid="ai-connect-btn"
                onClick={() => {
                  void startConnectAI();
                }}
              >
                🔗 {t('aiConnect')}
              </button>
            )}
            {oauthPendingUrl && (
              <div className="ai-auth-box" data-testid="ai-auth-instructions">
                <p>{t('aiAuthInstructions')}</p>
                <div className="model-search-row">
                  <a
                    className="chip-btn chip-primary"
                    data-testid="ai-auth-link"
                    href={oauthPendingUrl}
                    rel="noopener noreferrer"
                  >
                    {t('aiAuthOpenLink')}
                  </a>
                  <button type="button" className="chip-btn" data-testid="ai-auth-cancel" onClick={cancelConnectAI}>
                    {t('aiAuthCancel')}
                  </button>
                </div>
              </div>
            )}
            {oauthMsg && (
              <p className="ai-msg" data-testid="ai-msg" role="status">
                {oauthMsg}
              </p>
            )}
            {aiConnected && (
              <>
                <div className="field-label">{t('aiModelLabel')}</div>
                <div className="model-search-row">
                  <input
                    className="text-input"
                    data-testid="ai-model-input"
                    value={aiModelInput}
                    onChange={(e) => setAiModelInput(e.target.value)}
                    placeholder={t('aiModelPlaceholder')}
                    aria-label={t('aiModelLabel')}
                  />
                  <button type="button" className="chip-btn" data-testid="ai-model-save" onClick={saveAiModel}>
                    {t('personalizeNameSave')}
                  </button>
                </div>
                <button
                  type="button"
                  className="chip-btn chip-danger ai-disconnect-btn"
                  data-testid="ai-disconnect-btn"
                  onClick={disconnectAI}
                >
                  🔓 {t('aiDisconnect')}
                </button>
              </>
            )}
            <p className="muted">{t('aiPrivacyNote')}</p>
          </section>
        </div>
      )}

      {/* 模型選項卡 */}
      {modelsOpen && (
        <div
          className="magic-layer"
          data-testid="models-layer"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModelsOpen(false);
          }}
        >
          <section className="models-panel" role="dialog" aria-label={t('modelsTitle')}>
            <div className="card-head">
              <span className="card-head-title">✨ {t('modelsTitle')}</span>
              <button
                type="button"
                className="icon-close"
                aria-label={t('controlClose')}
                onClick={() => setModelsOpen(false)}
              >
                ✕
              </button>
            </div>
            <p className="muted models-sub">{t('modelsSub')}</p>
            <div className="model-grid">
              {MODELS.map((model) => {
                const isPicked = pickedModelId === model.id;
                const isGone = pickedModelId !== null && pickedModelId !== model.id;
                const isCurrent = selectedModelId === model.id;
                return (
                  <button
                    key={model.id}
                    type="button"
                    className={`model-card${isPicked ? ' is-picked' : ''}${isGone ? ' is-gone' : ''}${
                      model.id === 'writer' ? ' model-paid' : ''
                    }`}
                    data-testid={`model-card-${model.id}`}
                    disabled={pickedModelId !== null}
                    onClick={() => pickModel(model.id)}
                  >
                    <span className="model-top">
                      <span className="model-icon" aria-hidden="true">
                        {model.icon}
                      </span>
                      <span className="model-label">{lang === 'zh' ? model.zh : model.en}</span>
                      {isCurrent && <span className="model-badge">{t('modelCurrent')}</span>}
                    </span>
                    <span className="model-real">{model.real}</span>
                    <span className="model-meta">
                      {lang === 'zh' ? model.strengthZh : model.strengthEn}
                    </span>
                    <span className="model-quota">
                      {lang === 'zh' ? model.quotaZh : model.quotaEn}
                    </span>
                  </button>
                );
              })}
              <button
                type="button"
                className="model-card model-search-trigger"
                data-testid="model-card-search"
                onClick={() => setModelSearchOpen((v) => !v)}
              >
                <span className="model-top">
                  <span className="model-icon" aria-hidden="true">🔎</span>
                  <span className="model-label">{t('modelNotFound')}</span>
                </span>
                <span className="model-meta">{t('modelSearchTip')}</span>
              </button>
            </div>
            {modelSearchOpen && (
              <div className="model-search" data-testid="model-search">
                <p className="muted">{t('modelNotFoundHint')}</p>
                <div className="model-search-row">
                  <input
                    className="text-input"
                    value={modelSearchText}
                    onChange={(e) => setModelSearchText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        submitModelSearch();
                      }
                    }}
                    placeholder={t('modelSearchPlaceholder')}
                    aria-label={t('modelSearchPlaceholder')}
                  />
                  <button
                    type="button"
                    className="chip-btn chip-primary"
                    onClick={submitModelSearch}
                  >
                    {t('modelSearchGo')}
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* 任務板全螢幕 */}
      {boardOpen && (
        <div className="modal-backdrop" data-testid="board-modal" onClick={(e) => {
          if (e.target === e.currentTarget) setBoardOpen(false);
        }}>
          <section className="modal-panel" role="dialog" aria-label={t('boardModalTitle')}>
            <div className="card-head">
              <span className="card-head-title">📋 {t('boardModalTitle')}</span>
              <button type="button" className="chip-btn" data-testid="board-back" onClick={() => setBoardOpen(false)}>
                ← {t('backToRoom')}
              </button>
            </div>
            {displayTasks.length === 0 ? (
              <p className="muted modal-empty">{t('boardEmpty')}</p>
            ) : (
              <ul className="board-modal-list">
                {displayTasks.map((task) => (
                  <li key={task.id} className="board-modal-item">
                    <div className="board-modal-row">
                      <span className="board-modal-text">{task.text}</span>
                      <span className="task-status">
                        {task.status === 'done'
                          ? t('taskDone')
                          : task.status === 'cancelled'
                            ? t('taskCancelled')
                            : t('taskWorking')}
                      </span>
                    </div>
                    <span className="bar bar-lg">
                      <span
                        className={`bar-fill${task.status === 'cancelled' ? ' bar-cancelled' : ''}`}
                        style={{ width: `${task.progress}%` }}
                      />
                    </span>
                    <span className="progress-num">{Math.round(task.progress)}%</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* 成品架全螢幕 */}
      {shelfOpen && (
        <div className="modal-backdrop" data-testid="shelf-modal" onClick={(e) => {
          if (e.target === e.currentTarget) setShelfOpen(false);
        }}>
          <section className="modal-panel" role="dialog" aria-label={t('shelfModalTitle')}>
            <div className="card-head">
              <span className="card-head-title">🗄️ {t('shelfModalTitle')}</span>
              <button type="button" className="chip-btn" data-testid="shelf-back" onClick={() => setShelfOpen(false)}>
                ← {t('backToRoom')}
              </button>
            </div>
            {displayProducts.length === 0 ? (
              <p className="muted modal-empty">{t('shelfModalEmpty')}</p>
            ) : (
              <ul className="shelf-modal-list">
                {displayProducts.map((p) => (
                  <li key={p.id} className="product-card" data-testid="product-item">
                    <div className="product-thumb" aria-hidden="true">📁</div>
                    <div className="product-info">
                      <div className="product-name">{p.name}</div>
                      <div className="product-badges">
                        <span className={`result-badge${p.isAi ? ' result-badge-ai' : ''}`}>
                          {p.isAi ? t('aiResultBadgeShort') : t('aiDemoResultBadge')}
                        </span>
                        {p.isAi && <span className="result-badge-note">{t('chatAiBadge')}</span>}
                      </div>
                      <div className="muted">{p.desc}</div>
                      {p.body && <div className="product-body" data-testid="product-body">{p.body}</div>}
                      <button
                        type="button"
                        className="chip-btn chip-primary"
                        data-testid="product-edit"
                        onClick={() => {
                          setShelfOpen(false);
                          showToast(t('continueEditHint'));
                          inputRef.current?.focus();
                        }}
                      >
                        ✏️ {t('continueEdit')}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* 我會什麼 */}
      {capsOpen && (
        <div className="modal-backdrop" data-testid="caps-modal" onClick={(e) => {
          if (e.target === e.currentTarget) setCapsOpen(false);
        }}>
          <section className="modal-panel caps-panel" role="dialog" aria-label={t('capabilitiesTitle')}>
            <div className="card-head">
              <span className="card-head-title">💡 {t('capabilitiesTitle')}</span>
              <button type="button" className="chip-btn" data-testid="caps-back" onClick={() => setCapsOpen(false)}>
                ← {t('backToRoom')}
              </button>
            </div>
            <p className="muted">{t('capabilitiesSub')}</p>
            <div className="caps-grid">
              {capCards.map((card) => (
                <button
                  key={card.title}
                  type="button"
                  className="cap-card"
                  onClick={() => {
                    setCapsOpen(false);
                    if (card.action === 'models') {
                      openModels();
                    } else if (card.action === 'demo') {
                      startDemo();
                    } else if (card.action === 'character') {
                      onCharacterClick();
                    } else if (card.action === 'personalize') {
                      openPersonalize();
                    } else if (card.action === 'ai') {
                      setAiAccountOpen(true);
                    } else if (card.action === 'task' && card.exampleKey) {
                      showToast(t('chooseCapToast', { name: t(card.title) }));
                      setInput(t(card.exampleKey));
                      inputRef.current?.focus();
                    } else {
                      showToast(t('chooseCapToast', { name: t(card.title) }));
                    }
                  }}
                >
                  <span className="cap-icon" aria-hidden="true">{card.icon}</span>
                  <span className="cap-title">{t(card.title)}</span>
                  <span className="cap-desc">{t(card.desc)}</span>
                </button>
              ))}
            </div>
            <div className="data-actions" data-testid="data-actions">
              <div className="card-sub-title">🔐 {t('dataTitle')}</div>
              <div className="data-actions-row">
                <button
                  type="button"
                  className="chip-btn"
                  data-testid="export-data-btn"
                  onClick={handleExportData}
                >
                  ⬇️ {t('exportData')}
                </button>
                <button
                  type="button"
                  className={`chip-btn${deleteArmed ? ' chip-danger' : ''}`}
                  data-testid="delete-data-btn"
                  onClick={handleDeleteData}
                >
                  🗑️ {deleteArmed ? t('deleteDataConfirm') : t('deleteData')}
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* 新手短劇字幕 */}
      {demoActive && (
        <section className="demo-caption" data-testid="demo-caption" aria-live="polite">
          <div className="demo-step">
            {demoScene + 1} / 5
          </div>
          <p className="demo-text">{t(`demoCaption${demoScene}`)}</p>
          <div className="demo-dots" aria-hidden="true">
            {[0, 1, 2, 3, 4].map((i) => (
              <span key={i} className={i === demoScene ? 'is-active' : ''} />
            ))}
          </div>
          <button
            type="button"
            className="chip-btn"
            data-testid="demo-skip"
            onClick={() => finishDemo(true)}
          >
            {t('demoSkip')} ⏭
          </button>
        </section>
      )}

      {/* 提示訊息 */}
      {toast && (
        <div className="toast" data-testid="toast" role="status">
          {toast}
        </div>
      )}

      {/* 底部說話入口 */}
      <form className="dock" data-testid="dock" onSubmit={onSubmit}>
        <button
          type="button"
          className="dock-btn mic-btn"
          data-testid="mic-btn"
          aria-label={t('mic')}
          title={t('mic')}
          onClick={startVoice}
        >
          {listening ? '🔴' : '🎙️'}
        </button>
        <input
          ref={inputRef}
          className="dock-input"
          data-testid="input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={t('inputPlaceholder')}
          aria-label={t('inputLabel')}
          autoComplete="off"
          enterKeyHint="send"
        />
        <button
          type="submit"
          className="dock-btn send-btn"
          data-testid="send-btn"
          aria-label={t('send')}
          title={t('send')}
        >
          <span aria-hidden="true">➤</span>
        </button>
      </form>

      <span className="sr-only" data-testid="demo-seen-flag">{demoSeen ? '1' : '0'}</span>
      <span className="sr-only" data-testid="phase-readout">{effectivePhase}</span>
      <span className="sr-only" data-testid="progress-readout">{Math.round(effectiveProgress)}</span>
    </main>
  );
}
