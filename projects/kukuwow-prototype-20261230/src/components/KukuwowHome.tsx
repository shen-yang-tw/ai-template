'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, FormEvent } from 'react';
import { detectLang, translate } from '@/lib/i18n';
import type { Lang } from '@/lib/i18n';
import { getAudio } from '@/lib/audio';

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

  const timersRef = useRef<number[]>([]);
  const charTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const progressIntervalRef = useRef<number | null>(null);
  const finishedTaskRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const charIdxRef = useRef(0);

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
      setLogs((prev) =>
        [{ id: Date.now() + Math.random(), time, text }, ...prev].slice(0, 30)
      );
    },
    []
  );

  const currentTask = useMemo(
    () => tasks.find((task) => task.id === currentId) ?? null,
    [tasks, currentId]
  );
  const selectedModel = useMemo(
    () => MODELS.find((m) => m.id === selectedModelId) ?? MODELS[0],
    [selectedModelId]
  );

  /* ------------------------- 初始載入與新手短劇 ------------------------- */
  const startDemo = useCallback(() => {
    clearTimers();
    setControlOpen(false);
    setModelsOpen(false);
    setOptionsVisible(false);
    setPaused(false);
    setBubble('');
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
        setBubble(translate(langRef.current, 'inviteBubble'));
        inputRef.current?.focus();
      }, 950);
    },
    [addTimer]
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-kw-ready', '1');
    let storedLang: string | null = null;
    let seen = false;
    try {
      storedLang = window.localStorage.getItem('kw_lang');
      seen = window.localStorage.getItem('kw_demo_seen') === '1';
    } catch {
      /* ignore */
    }
    if (storedLang === 'zh' || storedLang === 'en') {
      setLang(storedLang);
      langRef.current = storedLang;
    } else {
      const detected = detectLang();
      setLang(detected);
      langRef.current = detected;
    }
    setDemoSeen(seen);
    if (!seen) {
      setDemoScene(0);
      setDemoActive(true);
    } else {
      setPhase('toFront');
      const id = window.setTimeout(() => {
        setPhase('respond');
        setBubble(translate(langRef.current, 'inviteBubble'));
        inputRef.current?.focus();
      }, 800);
      return () => window.clearTimeout(id);
    }
  }, []);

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

      if (demoActive) {
        setDemoActive(false);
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
    [addLog, addTimer, clearTimers, currentId, demoActive, openModels, phase, t]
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
        setBubble(translate(langRef.current, 'workingBubble', { text: task.text }));
      }, 950);
    },
    [addLog, addTimer, currentId, t, tasks]
  );

  // 工作進度：每 80ms 前進 2.5%（約 3.2 秒完成）；暫停時停止
  useEffect(() => {
    if (phase !== 'working' || paused || demoActive || currentId === null) return;
    if (progressIntervalRef.current !== null) return;
    progressIntervalRef.current = window.setInterval(() => {
      setTasks((prev) =>
        prev.map((item) => {
          if (item.id !== currentId || item.status !== 'working') return item;
          const next = Math.min(100, Math.round((item.progress + 2.5) * 10) / 10);
          return {
            ...item,
            progress: next,
            status: next >= 100 ? 'done' : 'working',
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
    setPhase('done');
    setBubble(translate(langRef.current, 'doneBubble'));
    setProducts((prev) => {
      if (prev.some((p) => p.id === currentTask.id)) return prev;
      return [
        {
          id: currentTask.id,
          name: translate(langRef.current, 'productName', { text: currentTask.text }),
          desc: translate(langRef.current, 'productDesc'),
        },
        ...prev,
      ].slice(0, 12);
    });
    addLog('recordDone');
    getAudio().complete();
    addTimer(() => {
      setPhase('idle');
      setBubble('');
    }, 2600);
  }, [addLog, addTimer, currentTask, phase]);

  const cancelTask = useCallback(() => {
    clearTimers();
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
    setModelsOpen(false);
    showToast(translate(langRef.current, 'modelSearchAdded'));
    addLog('recordSwitch');
  }, [addLog, modelSearchText, pickModel, showToast]);

  /* ------------------------------ 角色互動 ------------------------------ */
  const onCharacterClick = useCallback(() => {
    charIdxRef.current += 1;
    const idx = ((charIdxRef.current - 1) % 3) + 1;
    setCharBubble(t(`characterBubble${idx}`));
    getAudio().click();
    if (charTimerRef.current !== null) window.clearTimeout(charTimerRef.current);
    charTimerRef.current = window.setTimeout(() => setCharBubble(''), 5000);
  }, [t]);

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
      { icon: '🎬', title: 'capDemo', desc: 'capDemoDesc', action: 'demo' },
    ],
    []
  );

  return (
    <main className="stage" data-testid="stage">
      {/* 房間場景 */}
      <div className="room-layer" aria-hidden="true">
        <img className="room-img" src={`${process.env.NEXT_PUBLIC_BASE_PATH || ''}/assets/room.webp`} alt="" draggable={false} />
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
              <p className="muted">{t('modelAdvancedHint')}</p>
            </div>
          )}
        </section>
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
                      <div className="muted">{p.desc}</div>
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
