'use client';

import { useEffect, useRef, useState } from 'react';
import { createBgmController } from '../lib/bgm';

const INTRO_ELF_LINE = '哈囉！你是不是覺得現實生活中好像有太多AI工具一直不斷出現，而且還一直在持續增加，甚至還需要一直不斷地學習這些新工具，但是從現在開始，你不用再浪費時間了！這些你通通都可以不用學！就讓小精靈我來替你學習這些AI工具，你只要告訴我一聲，你有什麼需求，我就可以使用魔法變出來喔！你要永遠記得：「AI工具一直換，這個家永遠不會！而且一直在這裡陪伴你成長生活 、一起變老！」';

type PanelName = 'shop' | 'settings' | 'help' | 'engineer' | 'task' | 'shelf';

type ChatMsg = {
  role: 'user' | 'assistant';
  text: string;
};

const SCENES = ['客廳', '臥室', '廚房', '浴室', '庭院'] as const;
const SHOP_CATS = ['全部', '家具', '裝飾', '燈具', '寵物', '特效'] as const;

const SCENE_BG: Record<(typeof SCENES)[number], string> = {
  客廳: '/assets/room.webp',
  臥室: '/assets/scenes/bedroom.webp',
  廚房: '/assets/scenes/kitchen.webp',
  浴室: '/assets/scenes/bathroom.webp',
  庭院: '/assets/scenes/courtyard.webp',
};

const SCENE_LABELS: Record<(typeof SCENES)[number], string> = {
  客廳: '傍晚、準備晚餐、聊聊天',
  臥室: '臥室、準備睡覺、聊聊天',
  廚房: '廚房、準備晚餐、聊聊天',
  浴室: '浴室、洗去疲憊、放鬆一下',
  庭院: '庭院、傍晚散步、吹吹風',
};

const SHOP_ITEMS = [
  { name: '暖黃吊燈', price: 300, img: 'lamp.webp', cat: '燈具' },
  { name: '龜背芋盆栽', price: 200, img: 'plant.webp', cat: '裝飾' },
  { name: '南瓜抱枕', price: 180, img: 'pillow.webp', cat: '裝飾' },
  { name: '風景掛畫', price: 250, img: 'picture.webp', cat: '裝飾' },
  { name: '貓咪窩墊', price: 350, img: 'catbed.webp', cat: '寵物' },
  { name: '波斯地毯', price: 400, img: 'rug.webp', cat: '家具' },
] as const;

function IconSpeaker({ muted }: { muted: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 5 6.5 9H3v6h3.5L11 19z" fill="currentColor" stroke="none" />
      {!muted ? (
        <>
          <path d="M15 9a4 4 0 0 1 0 6" />
          <path d="M18.5 6a7 7 0 0 1 0 12" />
        </>
      ) : (
        <>
          <path d="M15 9l5 6" />
          <path d="M20 9l-5 6" />
        </>
      )}
    </svg>
  );
}

function IconReplay() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 7H3.5V3.5" />
      <path d="M3.8 7A8 8 0 1 0 6 5.2" />
    </svg>
  );
}

function IconHelp() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M9.5 9a2.6 2.6 0 0 1 5 1c0 1.8-2.5 2.2-2.5 4" />
      <circle cx="12" cy="16.8" r="0.8" fill="currentColor" stroke="none" />
    </svg>
  );
}

function IconBag() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 8V6a6 6 0 0 1 12 0v2" />
      <path d="M4 8h16l-1 12H5L4 8z" />
    </svg>
  );
}

function IconGear() {
  return (
    <svg data-icon="gear" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <path d="M19 12a7 7 0 0 0-.1-1l2.1-1.6-1.8-3.1-2.5 1a7 7 0 0 0-1.7-1l-.4-2.6h-3.6l-.4 2.6a7 7 0 0 0-1.7 1l-2.5-1-1.8 3.1L5.1 11a7 7 0 0 0 0 2l-2.1 1.6 1.8 3.1 2.5-1a7 7 0 0 0 1.7 1l.4 2.6h3.6l.4-2.6a7 7 0 0 0 1.7-1l2.5 1 1.8-3.1L18.9 13a7 7 0 0 0 .1-1z" />
    </svg>
  );
}

function IconTerminal() {
  return (
    <svg data-icon="terminal" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="M2 8h20" />
      <path d="m7 12 2 2-2 2" />
      <path d="M12 16h3" />
    </svg>
  );
}

function IconClipboard() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="6" y="5" width="12" height="16" rx="2" />
      <path d="M9 5.5V4h6v1.5" />
      <path d="M9 10h6M9 14h4" />
    </svg>
  );
}

function IconGift() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 10h16v10H4z" />
      <path d="M12 10v10" />
      <path d="M3 7h18v3H3z" />
      <path d="M12 7c-1.5 0-4-0.5-4-2.5S9.5 2 11 3.5c.6.6 1 1.8 1 3.5z" />
      <path d="M12 7c1.5 0 4-0.5 4-2.5S14.5 2 13 3.5c-.6.6-1 1.8-1 3.5z" />
    </svg>
  );
}

function IconMic() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="4" width="6" height="10" rx="3" />
      <path d="M7 11a5 5 0 0 0 10 0" />
      <path d="M12 16v4" />
      <path d="M9 20h6" />
    </svg>
  );
}

function IconSend() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h12" />
      <path d="m12 6 6 6-6 6" />
    </svg>
  );
}

function IconSunset() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 4v2" />
      <path d="m6.5 7 1.4 1.4" />
      <path d="M4 13h2" />
      <path d="M18 13h2" />
      <path d="m16.1 8.4 1.4-1.4" />
      <path d="M7 17a5 5 0 0 1 10 0" />
      <path d="M3 17h18" />
    </svg>
  );
}

function IconClose() {
  return <span aria-hidden="true">×</span>;
}

export default function Home() {
  const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
  const [panel, setPanel] = useState<PanelName | null>(null);
  const [soundOn, setSoundOn] = useState(true);
  const [musicOn, setMusicOn] = useState(false);
  const [sceneMenuOpen, setSceneMenuOpen] = useState(false);
  const [selectedScene, setSelectedScene] = useState<(typeof SCENES)[number]>('客廳');
  const [volume, setVolume] = useState(70);
  const [notifyOn, setNotifyOn] = useState(true);
  const [allowTools, setAllowTools] = useState(true);
  const [autoRetry, setAutoRetry] = useState(true);
  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [shopCat, setShopCat] = useState<(typeof SHOP_CATS)[number]>('全部');
  const [engineerInput, setEngineerInput] = useState('');
  const [balance, setBalance] = useState(1280);
  const [purchased, setPurchased] = useState<string[]>([]);
  const [shopFeedback, setShopFeedback] = useState('');
  const [hint, setHint] = useState('');
  const [linked, setLinked] = useState(false);
  const [language, setLanguage] = useState('繁體中文');
  const [settingsFeedback, setSettingsFeedback] = useState('');
  const [introOpen, setIntroOpen] = useState(false);
  const [introMode, setIntroMode] = useState<'intro' | 'replay'>('intro');
  const hintTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bgmRef = useRef<ReturnType<typeof createBgmController> | null>(null);
  const userMutedRef = useRef(false);

  const showHint = (text: string) => {
    if (hintTimer.current) clearTimeout(hintTimer.current);
    setHint(text);
    hintTimer.current = setTimeout(() => {
      setHint('');
      hintTimer.current = null;
    }, 3200);
  };

  useEffect(() => {
    return () => {
      if (hintTimer.current) clearTimeout(hintTimer.current);
    };
  }, []);

  const startMusic = () => {
    try {
      if (!bgmRef.current) bgmRef.current = createBgmController();
      bgmRef.current.setVolume(volume / 100);
      bgmRef.current.start();
      setMusicOn(true);
    } catch {
      // silent
    }
  };

  const stopMusic = () => {
    try {
      bgmRef.current?.stop();
      setMusicOn(false);
    } catch {
      // silent
    }
  };

  const handleFirstGesture = (e: React.PointerEvent) => {
    const t = e.target as HTMLElement | null;
    if (t && t.closest && t.closest('[data-testid="sound-btn"]')) return;
    if (soundOn && !userMutedRef.current && !musicOn) {
      startMusic();
      setMusicOn(true);
    }
  };

  useEffect(() => {
    return () => {
      try {
        bgmRef.current?.stop();
      } catch {
        // silent
      }
    };
  }, []);

  useEffect(() => {
    try {
      bgmRef.current?.setVolume(volume / 100);
    } catch {
      // silent
    }
  }, [volume]);

  useEffect(() => {
    (window as unknown as { __kwBgmDebug?: () => unknown }).__kwBgmDebug = () => ({
      soundOn,
      musicOn,
      userMuted: userMutedRef.current,
      ...(bgmRef.current?.getState?.() ?? { ctxState: 'none', running: false, volume: 0, masterGain: 0, level: 0 }),
    });
  }, [soundOn, musicOn, volume]);

  useEffect(() => {
    try {
      const seen = localStorage.getItem('kw_stage1_intro_seen_v1');
      if (seen !== '1') {
        setIntroMode('intro');
        setIntroOpen(true);
      }
    } catch {
      // ignore
    }
  }, []);

  const handleIntroDone = () => {
    try {
      if (introMode === 'intro') {
        localStorage.setItem('kw_stage1_intro_seen_v1', '1');
      }
    } catch {
      // ignore
    }
    setIntroOpen(false);
  };

  useEffect(() => {
    ['bedroom', 'kitchen', 'bathroom', 'courtyard'].forEach((name) => {
      const img = new Image();
      img.src = `${BASE}/assets/scenes/${name}.webp`;
    });
  }, [BASE]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('kw_stage1_chat_history_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setMessages(parsed.filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string'));
        }
      }
    } catch {
      // ignore bad data
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem('kw_stage1_chat_history_v1', JSON.stringify(messages));
    } catch {
      // ignore storage errors
    }
  }, [messages, hydrated]);

  useEffect(() => {
    if (!panel) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPanel(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [panel]);

  const openPanel = (name: PanelName) => setPanel(name);
  const closePanel = () => setPanel(null);

  const sendChat = () => {
    const text = chatInput.trim();
    if (!text) return;
    setMessages((prev) => [
      ...prev,
      { role: 'user', text },
      { role: 'assistant', text: `收到，我會幫你整理：${text}` },
    ]);
    setChatInput('');
  };

  const sendEngineer = () => {
    const text = engineerInput.trim();
    if (!text) return;
    setEngineerInput('');
  };

  const filteredItems = shopCat === '全部' ? SHOP_ITEMS : SHOP_ITEMS.filter((i) => i.cat === shopCat);

  const handleBuy = (item: (typeof SHOP_ITEMS)[number]) => {
    if (purchased.includes(item.name)) return;
    if (balance < item.price) {
      setShopFeedback('星星幣不足');
      return;
    }
    setBalance((b) => b - item.price);
    setPurchased((prev) => [...prev, item.name]);
    setShopFeedback(`已購買「${item.name}」！已放入小窩`);
  };

  const handleSettingsActivate = (key: string) => {
    switch (key) {
      case 'account': {
        const next = !linked;
        setLinked(next);
        setSettingsFeedback(next ? 'AI 帳號已連結' : 'AI 帳號已取消連結');
        break;
      }
      case 'language': {
        const order = ['繁體中文', 'English', '日本語'];
        const idx = order.indexOf(language);
        const next = order[(idx + 1) % order.length];
        setLanguage(next);
        setSettingsFeedback(`介面語言已切換為 ${next}`);
        break;
      }
      case 'volume': {
        const next = volume >= 100 ? 0 : volume + 10;
        setVolume(next);
        setSettingsFeedback(`音量已調整為 ${next}%`);
        break;
      }
      case 'notify': {
        const next = !notifyOn;
        setNotifyOn(next);
        setSettingsFeedback(next ? '通知已開啟' : '通知已關閉');
        break;
      }
      case 'backup': {
        setSettingsFeedback('已匯出備份檔 kw-backup.json');
        break;
      }
      case 'delete': {
        setMessages([]);
        try {
          localStorage.setItem('kw_stage1_chat_history_v1', '[]');
        } catch {
          // ignore
        }
        setSettingsFeedback('已清除所有紀錄，無法復原');
        break;
      }
      default:
        break;
    }
  };

  const onCardKeyDown = (e: React.KeyboardEvent, key: string) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleSettingsActivate(key);
    }
  };

  return (
    <main className="scene-root" data-music={soundOn ? 'on' : 'off'} onPointerDownCapture={handleFirstGesture}>
      <span data-testid="bgm-status" className="sr-only">{musicOn ? '背景音樂播放中' : (soundOn ? '背景音樂已開啟（等待首次互動）' : '背景音樂已關閉')}</span>
      {introOpen && (
        <div className="intro-overlay" data-testid="intro-overlay" role="dialog" aria-modal="true" aria-label="開場文字">
          <div className="intro-stack">
            <div className="intro-head" data-testid="intro-head"><img data-testid="intro-head-img" src={`${BASE}/assets/sprite.webp`} alt="小精靈頭部" /></div>
            <div className="intro-card">
              <h2>酷酷窩</h2>
              <p data-testid="intro-elf-line" className="intro-elf-line">{INTRO_ELF_LINE}</p>
              <button type="button" className="intro-done" data-testid="intro-done" onClick={handleIntroDone}>{introMode === 'replay' ? '看完了' : '看完了，開始吧'}</button>
            </div>
          </div>
        </div>
      )}
      <div
        data-testid="scene-bg"
        className="scene-bg"
        data-scene={selectedScene}
        style={{ backgroundImage: `url(${BASE}${SCENE_BG[selectedScene]})` }}
        aria-hidden="true"
      />
      <div className="scene-overlay" aria-hidden="true" />

      {hint && (
        <div className="hint-bar" data-testid="hint-bar" role="status" aria-live="polite">
          {hint}
        </div>
      )}

      <div className="sprite-wrap">
        <div className="sprite-bubbles">
          <div className="bubble bubble-main" data-testid="bubble-main">換你說一句話，我在聽。</div>
          <div className="bubble bubble-sub" data-testid="bubble-sub">正在聽你說</div>
        </div>
        <img
          data-testid="sprite"
          className="sprite-img"
          src={`${BASE}/assets/sprite.webp`}
          alt="小精靈"
        />
      </div>

      <div className="brand-pill" data-testid="brand-pill">
        <div className="brand-avatar"><img data-testid="brand-avatar" src={`${BASE}/assets/sprite.webp`} alt="小精靈頭像" /></div>
        <div className="brand-text">
          <span className="brand-name">酷酷窩</span>
          <span className="brand-sub sr-only">動畫小樣原型</span>
        </div>
      </div>
      <div className="top-buttons" aria-label="頂部功能">
        <button
          type="button"
          className="top-round"
          data-testid="sound-btn"
          aria-pressed={soundOn}
          aria-label={soundOn ? '關閉聲音' : '開啟聲音'}
          onClick={() => {
            if (soundOn) {
              stopMusic();
              setSoundOn(false);
              setMusicOn(false);
              userMutedRef.current = true;
              showHint('背景音樂已關閉');
            } else {
              startMusic();
              setSoundOn(true);
              setMusicOn(true);
              userMutedRef.current = false;
              showHint('背景音樂已開啟');
            }
          }}
        >
          <span className="icon"><IconSpeaker muted={!soundOn} /></span>
          <span className="label">{soundOn ? '關閉聲音' : '開啟聲音'}</span>
        </button>

        <button
          type="button"
          className="top-round"
          data-testid="replay-btn"
          aria-label="重看短劇"
          onClick={() => {
            setIntroMode('replay');
            setIntroOpen(true);
          }}
        >
          <span className="icon"><IconReplay /></span>
          <span className="label">重看短劇</span>
        </button>

        <button
          type="button"
          className="top-round"
          data-testid="help-btn"
          aria-label="幫助"
          onClick={() => openPanel('help')}
        >
          <span className="icon"><IconHelp /></span>
          <span className="label">幫助</span>
        </button>

        <button
          type="button"
          className="top-round"
          data-testid="shop-btn"
          aria-label="商店"
          onClick={() => openPanel('shop')}
        >
          <span className="icon"><IconBag /></span>
          <span className="label">商店</span>
        </button>

        <button
          type="button"
          className="top-round"
          data-testid="engineer-btn"
          aria-label="工程師"
          onClick={() => openPanel('engineer')}
        >
          <span className="icon"><IconTerminal /></span>
          <span className="sr-only">&lt;/&gt;</span>
          <span className="label">工程師</span>
        </button>

        <button
          type="button"
          className="top-round"
          data-testid="settings-btn"
          aria-label="設定"
          onClick={() => openPanel('settings')}
        >
          <span className="icon"><IconGear /></span>
          <span className="label">設定</span>
        </button>
      </div>

      <button
        type="button"
        className="task-card"
        data-testid="task-card"
        aria-label="今日任務"
        onClick={() => openPanel('task')}
      >
        <div className="card-head">
          <div className="card-title-row">
            <span className="card-icon"><IconClipboard /></span>
            <span className="card-title" data-testid="task-label">今日任務</span>
          </div>
          <span className="badge" data-testid="task-badge">0</span>
        </div>
        <p className="card-body">還沒有任務，說一句話交給我</p>
        <span className="card-link">整理全部 ›</span>
      </button>

      <button
        type="button"
        className="shelf-card"
        data-testid="shelf-card"
        aria-label="成品架"
        onClick={() => openPanel('shelf')}
      >
        <div className="card-head">
          <div className="card-title-row">
            <span className="card-icon"><IconGift /></span>
            <span className="card-title" data-testid="shelf-label">成品架</span>
          </div>
          <span className="badge" data-testid="shelf-badge">0</span>
        </div>
        <p className="card-body">完成的作品放在這裡</p>
        <span className="card-link">點選成品 ›</span>
      </button>

      <div className="scene-tabs-wrap">
        {sceneMenuOpen && (
          <div className="scene-menu" aria-label="場景選單">
            {SCENES.map((scene) => (
              <button
                key={scene}
                type="button"
                data-testid={`scene-tab-${scene}`}
                className={`scene-menu-btn ${selectedScene === scene ? 'active' : ''}`}
                aria-pressed={selectedScene === scene}
                onClick={() => {
                  setSelectedScene(scene);
                  setSceneMenuOpen(false);
                  showHint(`已切換場景：${scene}`);
                }}
              >
                {scene}
              </button>
            ))}
          </div>
        )}
        <button
          type="button"
          className="scene-tabs"
          data-testid="scene-tabs"
          aria-label={`${selectedScene}・${SCENE_LABELS[selectedScene]} 在一起第1天`}
          aria-expanded={sceneMenuOpen}
          onClick={() => setSceneMenuOpen((v) => !v)}
        >
          <span className="tab-icon"><IconSunset /></span>
          <span className="tab-main">{SCENE_LABELS[selectedScene]}</span>
          <span className="tab-day">在一起第1天</span>
          <span className="tab-arrow" aria-hidden="true">›</span>
        </button>
      </div>

      {messages.length > 0 && (
        <div className="chat-reply" aria-live="polite">
          {messages.map((msg, i) => (
            <div key={`${msg.role}-${i}`} className={`chat-msg ${msg.role}`}>
              {msg.text}
            </div>
          ))}
        </div>
      )}

      <div className="chat-bar">
        <div className="chat-mic" aria-hidden="true">
          <IconMic />
        </div>
        <input
          data-testid="chat-input"
          className="chat-input"
          type="text"
          placeholder="說一句話，例如：幫我整理昨天的檔案"
          aria-label="說一句話"
          value={chatInput}
          onChange={(e) => setChatInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              sendChat();
            }
          }}
        />
        <button
          type="button"
          className="send-btn"
          data-testid="send-btn"
          aria-label="送出"
          onClick={sendChat}
        >
          <IconSend />
        </button>
      </div>
      {panel && (
        <div
          className="panel-overlay"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) closePanel();
          }}
        >
          <section
            className="panel-sheet"
            role="dialog"
            aria-modal="true"
            aria-label={panelTitle(panel)}
            data-testid={`panel-${panel}`}
          >
            <div className="panel-header">
              <div className="panel-title-wrap">
                {panel === 'engineer' && (
                  <div className="panel-title-icon" aria-hidden="true">
                    <IconTerminal />
                  </div>
                )}
                {panel === 'shop' && (
                  <div className="panel-title-icon" aria-hidden="true"><IconBag /></div>
                )}
                {panel === 'settings' && (
                  <div className="panel-title-icon" aria-hidden="true"><IconGear /></div>
                )}
                {panel === 'help' && (
                  <div className="panel-title-icon" aria-hidden="true"><IconHelp /></div>
                )}
                {panel === 'task' && (
                  <div className="panel-title-icon" aria-hidden="true"><IconClipboard /></div>
                )}
                {panel === 'shelf' && (
                  <div className="panel-title-icon" aria-hidden="true"><IconGift /></div>
                )}
                <div>
                  <h2 className="panel-title">{panelTitle(panel)}</h2>
                  <p className="panel-sub">{panelSub(panel)}</p>
                </div>
              </div>
              <button type="button" className="panel-close" aria-label="關閉" onClick={closePanel}>
                <IconClose />
              </button>
            </div>

            <div className="panel-body">
              {panel === 'shop' && (
                <>
                  <div className="shop-cats" aria-label="商品分類">
                    {SHOP_CATS.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        className={`shop-cat-btn ${shopCat === cat ? 'active' : ''}`}
                        aria-pressed={shopCat === cat}
                        onClick={() => {
                          setShopCat(cat);
                          setShopFeedback('');
                        }}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>

                  <div className="shop-grid">
                    {filteredItems.map((item) => {
                      const bought = purchased.includes(item.name);
                      return (
                        <article className="shop-card" key={item.name} data-testid={`shop-item-${item.name}`} data-cat={item.cat}>
                          <div className="shop-thumb">
                            <img src={`${BASE}/assets/shop/${item.img}`} alt={item.name} />
                          </div>
                          <div className="shop-name">{item.name}</div>
                          <div className="shop-price">
                            <span className="coin-icon" aria-hidden="true">◎</span>
                            <span>{item.price}</span>
                          </div>
                          <button
                            type="button"
                            className="buy-btn"
                            data-testid={`buy-${item.name}`}
                            disabled={bought}
                            onClick={() => handleBuy(item)}
                          >
                            {bought ? '已購買' : '購買'}
                          </button>
                        </article>
                      );
                    })}
                  </div>
                  {filteredItems.length === 0 && (
                    <div data-testid="shop-empty">此分類暫無商品</div>
                  )}
                  <div data-testid="shop-feedback" aria-live="polite">{shopFeedback}</div>
                </>
              )}

              {panel === 'settings' && (
                <div className="settings-list">
                  <div
                    className="setting-card setting-account"
                    data-testid="setting-account"
                    role="button"
                    tabIndex={0}
                    onClick={() => handleSettingsActivate('account')}
                    onKeyDown={(e) => onCardKeyDown(e, 'account')}
                  >
                    <div>
                      <p className="setting-label">AI 帳號連結</p>
                      <p className="setting-desc">連結帳號，同步你的對話與收藏紀錄</p>
                    </div>
                    <div className="setting-link">{linked ? '已連結 ›' : '未連結 ›'}</div>
                  </div>

                  <div
                    className="setting-card setting-row"
                    data-testid="setting-language"
                    role="button"
                    tabIndex={0}
                    onClick={() => handleSettingsActivate('language')}
                    onKeyDown={(e) => onCardKeyDown(e, 'language')}
                  >
                    <div>
                      <p className="setting-label">語言</p>
                      <p className="setting-desc">介面顯示語言</p>
                    </div>
                    <div className="setting-value">{language}</div>
                  </div>

                  <div
                    className="setting-card setting-row"
                    data-testid="setting-volume"
                    role="button"
                    tabIndex={0}
                    onClick={() => handleSettingsActivate('volume')}
                    onKeyDown={(e) => onCardKeyDown(e, 'volume')}
                  >
                    <div>
                      <p className="setting-label">音量</p>
                      <p className="setting-desc">調整音樂與音效大小</p>
                    </div>
                    <div className="setting-volume">
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={volume}
                        aria-label="音量"
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => {
                          const next = Number(e.target.value);
                          setVolume(next);
                          setSettingsFeedback(`音量已調整為 ${next}%`);
                        }}
                      />
                      <span className="setting-value" style={{ minWidth: 48, textAlign: 'right' }}>{volume}%</span>
                    </div>
                  </div>

                  <div
                    className="setting-card setting-row"
                    data-testid="setting-notify"
                    role="button"
                    tabIndex={0}
                    onClick={() => handleSettingsActivate('notify')}
                    onKeyDown={(e) => onCardKeyDown(e, 'notify')}
                  >
                    <div>
                      <p className="setting-label">通知</p>
                      <p className="setting-desc">開啟以接收任務與晚餐提醒</p>
                    </div>
                    <button
                      type="button"
                      className={`toggle ${notifyOn ? 'on' : ''}`}
                      aria-label="通知"
                      aria-pressed={notifyOn}
                      onClick={(e) => {
                        e.stopPropagation();
                        const next = !notifyOn;
                        setNotifyOn(next);
                        setSettingsFeedback(next ? '通知已開啟' : '通知已關閉');
                      }}
                    >
                      <span className="toggle-knob" />
                    </button>
                  </div>

                  <div
                    className="setting-card setting-row"
                    data-testid="setting-backup"
                    role="button"
                    tabIndex={0}
                    onClick={() => handleSettingsActivate('backup')}
                    onKeyDown={(e) => onCardKeyDown(e, 'backup')}
                  >
                    <div>
                      <p className="setting-label">備份匯出</p>
                      <p className="setting-desc">將資料匯出為檔案備份</p>
                    </div>
                    <div className="setting-value">›</div>
                  </div>

                  <div
                    className="setting-card setting-row setting-danger"
                    data-testid="setting-delete"
                    role="button"
                    tabIndex={0}
                    onClick={() => handleSettingsActivate('delete')}
                    onKeyDown={(e) => onCardKeyDown(e, 'delete')}
                  >
                    <div>
                      <p className="setting-label">刪除資料</p>
                      <p className="setting-desc">清除所有紀錄，無法復原</p>
                    </div>
                    <div className="setting-value">›</div>
                  </div>

                  <div className="settings-feedback" data-testid="settings-feedback" aria-live="polite">{settingsFeedback}</div>

                  <div className="panel-actions">
                    <button type="button" className="btn-secondary" onClick={closePanel}>關閉</button>
                  </div>
                  <div className="panel-footnote">酷酷窩 v1.0.2</div>
                </div>
              )}

              {panel === 'help' && (
                <div className="help-list">
                  {HELP_ITEMS.map((item) => (
                    <div className="help-item" key={item.title}>
                      <div className={`help-icon ${item.color}`} aria-hidden="true">{item.icon}</div>
                      <div className="help-main">
                        <p className="help-title">{item.title}</p>
                        <p className="help-desc">{item.desc}</p>
                      </div>
                      <div className="help-example">{item.example}</div>
                    </div>
                  ))}
                </div>
              )}

              {panel === 'engineer' && (
                <>
                  <div className="engineer-grid">
                    {MODELS.map((m) => (
                      <div className="model-card" key={m.name}>
                        <div className="model-top">
                          <p className="model-name">{m.name}</p>
                          <span className={`model-status ${m.color}`}>{m.status}</span>
                        </div>
                        <div className="model-meta">剩餘額度 {m.quota}%</div>
                        <div className="model-bar">
                          <div className={`model-bar-fill ${m.color}`} style={{ width: `${m.quota}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="engineer-section">
                    <p className="engineer-section-title">派發狀態</p>
                    <div className="dispatch-grid">
                      <div className="dispatch-item"><strong>已連線・優先 GPT-4o</strong></div>
                      <div className="dispatch-item">延遲 320ms・佇列 0・自動切換 已開啟</div>
                      <div className="dispatch-item">預估成本 NT$ 0.012 / 次</div>
                      <div className="dispatch-item">本次已用 1,240 tokens</div>
                    </div>
                  </div>

                  <div className="engineer-section">
                    <p className="engineer-section-title">指令</p>
                    <div className="engineer-input-row">
                      <input
                        className="engineer-input"
                        type="text"
                        placeholder="輸入指令，例如：整理昨天的檔案"
                        aria-label="工程師指令"
                        value={engineerInput}
                        onChange={(e) => setEngineerInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            sendEngineer();
                          }
                        }}
                      />
                      <button type="button" className="engineer-send" aria-label="送出指令" onClick={sendEngineer}>
                        <IconSend />
                      </button>
                    </div>
                    <div className="engineer-toggles">
                      <label className="engineer-toggle-row">
                        <button
                          type="button"
                          className={`toggle ${allowTools ? 'on' : ''}`}
                          aria-label="允許工具調用"
                          aria-pressed={allowTools}
                          onClick={() => setAllowTools((v) => !v)}
                        >
                          <span className="toggle-knob" />
                        </button>
                        <span>允許工具調用</span>
                      </label>
                      <label className="engineer-toggle-row">
                        <button
                          type="button"
                          className={`toggle ${autoRetry ? 'on' : ''}`}
                          aria-label="自動重試"
                          aria-pressed={autoRetry}
                          onClick={() => setAutoRetry((v) => !v)}
                        >
                          <span className="toggle-knob" />
                        </button>
                        <span>自動重試</span>
                      </label>
                    </div>
                  </div>

                  <div className="engineer-section">
                    <div className="log-head">
                      <p className="engineer-section-title" style={{ margin: 0 }}>執行日誌</p>
                      <span className="log-time">今天 14:32</span>
                    </div>
                    <div className="log-list">
                      <div className="log-line">[14:32:01] 系統就緒，等待指令</div>
                      <div className="log-line">[14:32:05] 收到指令：整理昨天的檔案</div>
                      <div className="log-line">[14:32:06] 已派發至 GPT-4o，開始處理中…</div>
                      <div className="log-line">[14:32:08] 完成・用時 1.8s・消耗 320 tokens</div>
                    </div>
                  </div>
                </>
              )}

              {panel === 'task' && (
                <div className="simple-panel-text">還沒有任務，說一句話交給我</div>
              )}

              {panel === 'shelf' && (
                <div className="simple-panel-text">完成的作品放在這裡</div>
              )}
            </div>

            {panel === 'shop' && (
              <div className="panel-footer">
                <div className="shop-bottom">
                  <div className="shop-balance">
                    <span className="coin-icon" aria-hidden="true" style={{ width: 28, height: 28, fontSize: 14 }}>◎</span>
                    <span data-testid="shop-balance-value">{balance.toLocaleString('zh-TW')}</span>
                    <span className="balance-plus" aria-hidden="true">＋</span>
                  </div>
                  <div className="shop-note">星星幣不足？去完成今日任務獲得吧！</div>
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  );
}

function panelTitle(panel: PanelName): string {
  switch (panel) {
    case 'shop':
      return '商店';
    case 'settings':
      return '設定';
    case 'help':
      return '我會什麼';
    case 'engineer':
      return '工程師模式';
    case 'task':
      return '今日任務';
    case 'shelf':
      return '成品架';
  }
}

function panelSub(panel: PanelName): string {
  switch (panel) {
    case 'shop':
      return '用星星幣把小窩佈置得更溫馨';
    case 'settings':
      return '調整遊玩體驗與帳號相關設定';
    case 'help':
      return '我是你的小幫手，試著這樣跟我說話吧～';
    case 'engineer':
      return '模型調度・指令除錯';
    case 'task':
      return '把想做的事交給我，我會幫你整理';
    case 'shelf':
      return '完成的作品都會收在這裡';
  }
}

const HELP_ITEMS = [
  {
    icon: '💬',
    color: 'c1',
    title: '聽你說話',
    desc: '說出你想做的事，我會認真聽著',
    example: '說一句話，例如：幫我整理昨天的檔案',
  },
  {
    icon: '📁',
    color: 'c2',
    title: '整理內容',
    desc: '幫你整理檔案、筆記與想法',
    example: '幫我整理昨天的檔案',
  },
  {
    icon: '⏰',
    color: 'c3',
    title: '提醒與任務',
    desc: '記住時間，幫你完成今日任務',
    example: '明天下午三點提醒我看書',
  },
  {
    icon: '🔎',
    color: 'c4',
    title: '幫你找資料',
    desc: '查詢資訊、找找靈感與做法',
    example: '今晚吃什麼好？幫我想一下',
  },
  {
    icon: '☕',
    color: 'c5',
    title: '陪你聊天',
    desc: '想聊聊、想放鬆，我都在這裡',
    example: '陪我聊聊天，說說今天的事',
  },
  {
    icon: '🏠',
    color: 'c6',
    title: '照顧小窩',
    desc: '一起把「酷酷窩」變得更溫暖',
    example: '客廳可以換個新氛圍嗎？',
  },
] as const;

const MODELS = [
  { name: 'GPT-4o', quota: 82, status: '可派發', color: 'blue' },
  { name: 'Claude Sonnet', quota: 65, status: '閒置', color: 'orange' },
  { name: 'Gemini 2.5 Pro', quota: 40, status: '調用中', color: 'purple' },
  { name: '本地小模型', quota: 100, status: '備用', color: 'green' },
] as const;
