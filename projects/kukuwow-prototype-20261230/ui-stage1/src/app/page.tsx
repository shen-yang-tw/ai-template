'use client';

import { useEffect, useRef, useState } from 'react';
import { createBgmController } from '../lib/bgm';

const INTRO_ELF_LINE = '哈囉！你是不是覺得現實生活中好像有太多AI工具一直不斷出現，而且還一直在持續增加，甚至還需要一直不斷地學習這些新工具，但是從現在開始，你不用再浪費時間了！這些你通通都可以不用學！就讓小精靈我來替你學習這些AI工具，你只要告訴我一聲，你有什麼需求，我就可以使用魔法變出來喔！你要永遠記得：「AI工具一直換，這個家永遠不會！而且一直在這裡陪伴你成長生活 、一起變老！」';

type PanelName = 'shop' | 'settings' | 'help' | 'engineer' | 'task' | 'shelf' | 'news';
type Lang = 'zh' | 'en';

type ChatMsg = {
  role: 'user' | 'assistant';
  text: string;
};

type TaskItem = { id: number; title: string; status: string };

const SCENES = ['客廳', '臥室', '廚房', '浴室', '庭院'] as const;
const SHOP_CATS = ['全部', '家具', '裝飾', '燈具', '寵物', '特效'] as const;

const SCENE_BG: Record<(typeof SCENES)[number], string> = {
  客廳: '/assets/room.webp',
  臥室: '/assets/scenes/bedroom.webp',
  廚房: '/assets/scenes/kitchen.webp',
  浴室: '/assets/scenes/bathroom.webp',
  庭院: '/assets/scenes/courtyard.webp',
};

const SCENE_NAME: Record<Lang, Record<(typeof SCENES)[number], string>> = {
  zh: { 客廳: '客廳', 臥室: '臥室', 廚房: '廚房', 浴室: '浴室', 庭院: '庭院' },
  en: { 客廳: 'Living Room', 臥室: 'Bedroom', 廚房: 'Kitchen', 浴室: 'Bathroom', 庭院: 'Courtyard' },
};

const SCENE_LABELS: Record<Lang, Record<(typeof SCENES)[number], string>> = {
  zh: {
    客廳: '傍晚、窩在沙發、聊聊天',
    臥室: '夜晚、準備睡覺、說晚安',
    廚房: '晚餐時間、一起下廚、聊聊天',
    浴室: '夜晚、泡個熱水澡、放鬆一下',
    庭院: '傍晚、院子散步、吹吹風',
  },
  en: {
    客廳: 'Evening, cozy on the sofa, chatting',
    臥室: 'Night, getting ready for bed, good night',
    廚房: 'Dinner time, cooking together, chatting',
    浴室: 'Night, warm bath, relax',
    庭院: 'Evening, stroll in the yard, enjoy the breeze',
  },
};

const SHOP_ITEMS = [
  { name: '暖黃吊燈', nameEn: 'Warm Pendant', price: 300, img: 'lamp.webp', cat: '燈具' },
  { name: '龜背芋盆栽', nameEn: 'Monstera Pot', price: 200, img: 'plant.webp', cat: '裝飾' },
  { name: '南瓜抱枕', nameEn: 'Pumpkin Pillow', price: 180, img: 'pillow.webp', cat: '裝飾' },
  { name: '風景掛畫', nameEn: 'Landscape Art', price: 250, img: 'picture.webp', cat: '裝飾' },
  { name: '貓咪窩墊', nameEn: 'Cat Bed', price: 350, img: 'catbed.webp', cat: '寵物' },
  { name: '波斯地毯', nameEn: 'Persian Rug', price: 400, img: 'rug.webp', cat: '家具' },
] as const;

type ShopItem = (typeof SHOP_ITEMS)[number];

const T = {
  zh: {
    soundOn: '關閉聲音',
    soundOff: '開啟聲音',
    replay: '觀看說明',
    help: '幫助',
    shop: '商店',
    engineer: '工程師',
    settings: '設定',
    taskTitle: '今日任務',
    taskEmpty: '還沒有任務，說一句話交給我',
    taskLink: '整理全部 ›',
    taskPending: (n: number) => `${n} 個任務等待處理`,
    shelfTitle: '成品架',
    shelfBody: '完成的作品放在這裡',
    shelfLink: '點選成品 ›',
    placeholder: '說一句話，例如：幫我整理昨天的檔案',
    send: '送出',
    assistantPrefix: '收到，我會幫你整理：',
    sceneTabs: '傍晚、準備晚餐、聊聊天',
    dayCount: '在一起第1天',
    shopTitle: '商店',
    shopSub: '用星星幣把小窩佈置得更溫馨',
    settingsTitle: '設定',
    settingsSub: '調整遊玩體驗與帳號相關設定',
    helpTitle: '我會什麼',
    helpSub: '我是你的小幫手，試著這樣跟我說話吧～',
    engineerTitle: '工程師模式',
    engineerSub: '模型調度・指令除錯',
    taskSub: '把想做的事交給我，我會幫你整理',
    shelfSub: '完成的作品都會收在這裡',
    close: '關閉',
    buy: '購買',
    owned: '已購買',
    buyConfirmTitle: '購買確認',
    deleteConfirmTitle: '刪除確認',
    buyConfirmBody: (name: string, price: number) => `確定要購買「${name}」（${price} 星星幣）嗎？`,
    deleteConfirmBody: '確定要刪除所有紀錄嗎？此操作無法復原。',
    confirmCancel: '取消',
    confirmOk: '確定',
    shopInsufficient: '星星幣不足',
    shopBought: (name: string) => `已購買「${name}」！已放入小窩`,
    shopEmpty: '此分類暫無商品',
    shopNote: '星星幣不足？去完成今日任務獲得吧！',
    settingAccountLabel: 'AI 帳號連結',
    settingAccountDesc: '連結帳號，同步你的對話與收藏紀錄',
    settingAccountLinked: '已連結 ›',
    settingAccountUnlinked: '未連結 ›',
    settingLanguageLabel: '語言',
    settingLanguageDesc: '介面顯示語言',
    settingVolumeLabel: '音量',
    settingVolumeDesc: '調整音樂與音效大小',
    settingNotifyLabel: '通知',
    settingNotifyDesc: '開啟以接收任務與晚餐提醒',
    settingBackupLabel: '備份匯出',
    settingBackupDesc: '將資料匯出為檔案備份',
    settingDeleteLabel: '刪除資料',
    settingDeleteDesc: '清除所有紀錄，無法復原',
    version: '酷酷窩 v1.0.2',
    feedbackLinked: 'AI 帳號已連結',
    feedbackUnlinked: 'AI 帳號已取消連結',
    feedbackLang: '介面語言已切換為 English',
    feedbackVolume: (v: number) => `音量已調整為 ${v}%`,
    feedbackNotifyOn: '通知已開啟',
    feedbackNotifyOff: '通知已關閉',
    feedbackBackup: '已匯出備份檔 kw-backup.json',
    feedbackDeleted: '已清除所有紀錄，無法復原',
    bgmOff: '背景音樂已關閉',
    bgmOn: '背景音樂已開啟',
    bgmStatusPlaying: '背景音樂播放中',
    bgmStatusWaiting: '背景音樂已開啟（等待首次互動）',
    bgmStatusOff: '背景音樂已關閉',
    sceneSwitched: (s: string) => `已切換場景：${s}`,
    bubbleMain: '換你說一句話，我在聽。',
    bubbleSub: '正在聽你說',
    introDone: '看完了，開始吧',
    introReplayDone: '看完了',
    introAria: '開場文字',
    saySomething: '說一句話',
    dispatchTitle: '派發狀態',
    commandTitle: '指令',
    commandPlaceholder: '輸入指令，例如：整理昨天的檔案',
    commandAria: '工程師指令',
    sendCommand: '送出指令',
    allowTools: '允許工具調用',
    autoRetry: '自動重試',
    logTitle: '執行日誌',
    logTime: '今天 14:32',
    quotaLabel: '剩餘額度',
    models: [
      { name: 'GPT-4o', quota: 82, status: '可派發', color: 'blue' },
      { name: 'Claude Sonnet', quota: 65, status: '閒置', color: 'orange' },
      { name: 'Gemini 2.5 Pro', quota: 40, status: '調用中', color: 'purple' },
      { name: '本地小模型', quota: 100, status: '備用', color: 'green' },
    ],
    dispatch: ['已連線・優先 GPT-4o', '延遲 320ms・佇列 0・自動切換 已開啟', '預估成本 NT$ 0.012 / 次', '本次已用 1,240 tokens'],
    logs: ['[14:32:01] 系統就緒，等待指令', '[14:32:05] 收到指令：整理昨天的檔案', '[14:32:06] 已派發至 GPT-4o，開始處理中…', '[14:32:08] 完成・用時 1.8s・消耗 320 tokens'],
    helpItems: [
      { icon: '💬', color: 'c1', title: '聽你說話', desc: '說出你想做的事，我會認真聽著', example: '說一句話，例如：幫我整理昨天的檔案' },
      { icon: '📁', color: 'c2', title: '整理內容', desc: '幫你整理檔案、筆記與想法', example: '幫我整理昨天的檔案' },
      { icon: '⏰', color: 'c3', title: '提醒與任務', desc: '記住時間，幫你完成今日任務', example: '明天下午三點提醒我看書' },
      { icon: '🔎', color: 'c4', title: '幫你找資料', desc: '查詢資訊、找找靈感與做法', example: '今晚吃什麼好？幫我想一下' },
      { icon: '☕', color: 'c5', title: '陪你聊天', desc: '想聊聊、想放鬆，我都在這裡', example: '陪我聊聊天，說說今天的事' },
      { icon: '🏠', color: 'c6', title: '照顧小窩', desc: '一起把「酷酷窩」變得更溫暖', example: '客廳可以換個新氛圍嗎？' },
    ],
    shopCats: { '全部': '全部', '家具': '家具', '裝飾': '裝飾', '燈具': '燈具', '寵物': '寵物', '特效': '特效' } as Record<string, string>,
  },
  en: {
    soundOn: 'Sound Off',
    soundOff: 'Sound On',
    replay: 'How to Play',
    help: 'Help',
    shop: 'Shop',
    engineer: 'Engineer',
    settings: 'Settings',
    taskTitle: "Today's Tasks",
    taskEmpty: 'No tasks yet — tell me what to do',
    taskLink: 'View all ›',
    taskPending: (n: number) => `${n} task(s) pending`,
    shelfTitle: 'Shelf',
    shelfBody: 'Finished works live here',
    shelfLink: 'Open works ›',
    placeholder: "Say something, e.g. organize yesterday's files",
    send: 'Send',
    assistantPrefix: "Got it, I'll organize: ",
    sceneTabs: 'Evening · Dinner · Chat',
    dayCount: 'Day 1 together',
    shopTitle: 'Shop',
    shopSub: 'Use star coins to warm up your home',
    settingsTitle: 'Settings',
    settingsSub: 'Adjust your experience and account',
    helpTitle: 'What I Can Do',
    helpSub: 'I am your helper — try talking to me like this',
    engineerTitle: 'Engineer Mode',
    engineerSub: 'Model dispatch · command debug',
    taskSub: 'Tell me what to do and I will organize it',
    shelfSub: 'Finished works are collected here',
    close: 'Close',
    buy: 'Buy',
    owned: 'Owned',
    buyConfirmTitle: 'Purchase Confirmation',
    deleteConfirmTitle: 'Delete Confirmation',
    buyConfirmBody: (name: string, price: number) => `Buy "${name}" for ${price} star coins?`,
    deleteConfirmBody: 'Delete all records? This cannot be undone.',
    confirmCancel: 'Cancel',
    confirmOk: 'Confirm',
    shopInsufficient: 'Not enough star coins',
    shopBought: (name: string) => `Purchased "${name}"! Placed in your home`,
    shopEmpty: 'No items in this category',
    shopNote: 'Not enough coins? Finish tasks to earn more!',
    settingAccountLabel: 'AI Account Link',
    settingAccountDesc: 'Link your account to sync chats and favorites',
    settingAccountLinked: 'Linked ›',
    settingAccountUnlinked: 'Not linked ›',
    settingLanguageLabel: 'Language',
    settingLanguageDesc: 'Interface display language',
    settingVolumeLabel: 'Volume',
    settingVolumeDesc: 'Adjust music and sound effects',
    settingNotifyLabel: 'Notifications',
    settingNotifyDesc: 'Turn on task and dinner reminders',
    settingBackupLabel: 'Export Backup',
    settingBackupDesc: 'Export your data as a backup file',
    settingDeleteLabel: 'Delete Data',
    settingDeleteDesc: 'Clear all records. This cannot be undone.',
    version: 'KukuWow v1.0.2',
    feedbackLinked: 'AI account linked',
    feedbackUnlinked: 'AI account unlinked',
    feedbackLang: 'Language switched to 繁體中文',
    feedbackVolume: (v: number) => `Volume set to ${v}%`,
    feedbackNotifyOn: 'Notifications turned on',
    feedbackNotifyOff: 'Notifications turned off',
    feedbackBackup: 'Backup exported as kw-backup.json',
    feedbackDeleted: 'All records cleared. This cannot be undone.',
    bgmOff: 'Background music turned off',
    bgmOn: 'Background music turned on',
    bgmStatusPlaying: 'Background music playing',
    bgmStatusWaiting: 'Background music on (waiting for first interaction)',
    bgmStatusOff: 'Background music off',
    sceneSwitched: (s: string) => `Switched scene: ${s}`,
    bubbleMain: "Say something, I'm listening.",
    bubbleSub: 'Listening to you',
    introDone: "Done, let's start",
    introReplayDone: 'Done',
    introAria: 'Intro',
    saySomething: 'Say something',
    dispatchTitle: 'Dispatch Status',
    commandTitle: 'Command',
    commandPlaceholder: "Type a command, e.g. organize yesterday's files",
    commandAria: 'Engineer command',
    sendCommand: 'Send command',
    allowTools: 'Allow tool calls',
    autoRetry: 'Auto retry',
    logTitle: 'Run Log',
    logTime: 'Today 14:32',
    quotaLabel: 'Quota remaining',
    models: [
      { name: 'GPT-4o', quota: 82, status: 'Ready', color: 'blue' },
      { name: 'Claude Sonnet', quota: 65, status: 'Idle', color: 'orange' },
      { name: 'Gemini 2.5 Pro', quota: 40, status: 'Running', color: 'purple' },
      { name: 'Local Model', quota: 100, status: 'Standby', color: 'green' },
    ],
    dispatch: ['Connected · GPT-4o preferred', 'Latency 320ms · Queue 0 · Auto switch On', 'Estimated cost NT$ 0.012 / call', 'Tokens used 1,240'],
    logs: ['[14:32:01] System ready, waiting for command', "[14:32:05] Received command: organize yesterday's files", '[14:32:06] Dispatched to GPT-4o, processing…', '[14:32:08] Done · 1.8s · 320 tokens used'],
    helpItems: [
      { icon: '💬', color: 'c1', title: 'Listen to you', desc: 'Tell me what you want to do and I will listen', example: "Say something, e.g. organize yesterday's files" },
      { icon: '📁', color: 'c2', title: 'Organize things', desc: 'Help organize files, notes, and ideas', example: "Organize yesterday's files" },
      { icon: '⏰', color: 'c3', title: 'Reminders & tasks', desc: "Remember time and help finish today's tasks", example: 'Remind me to read at 3pm tomorrow' },
      { icon: '🔎', color: 'c4', title: 'Find info', desc: 'Look up info, ideas, and how-tos', example: 'What should I eat tonight? Give me ideas' },
      { icon: '☕', color: 'c5', title: 'Chat with you', desc: 'Want to chat or relax? I am here', example: 'Chat with me about today' },
      { icon: '🏠', color: 'c6', title: 'Care for home', desc: 'Make "KukuWow" warmer together', example: 'Can we refresh the living room vibe?' },
    ],
    shopCats: { '全部': 'All', '家具': 'Furniture', '裝飾': 'Decor', '燈具': 'Lighting', '寵物': 'Pets', '特效': 'FX' } as Record<string, string>,
  },
};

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

const OR_KEY_STORAGE = 'kw_stage1_or_key_v1';

function getStoredOrKey(): string {
  try {
    return localStorage.getItem(OR_KEY_STORAGE) || sessionStorage.getItem(OR_KEY_STORAGE) || '';
  } catch {
    return '';
  }
}

function saveOrKey(key: string) {
  try { localStorage.setItem(OR_KEY_STORAGE, key); } catch {}
  try { sessionStorage.setItem(OR_KEY_STORAGE, key); } catch {}
  try { localStorage.setItem('kw_stage1_ai_connected_v1', '1'); } catch {}
}

function clearOrKey() {
  try { localStorage.removeItem(OR_KEY_STORAGE); } catch {}
  try { sessionStorage.removeItem(OR_KEY_STORAGE); } catch {}
  try { localStorage.setItem('kw_stage1_ai_connected_v1', '0'); } catch {}
}

function hasPendingOrStoredLink(): boolean {
  if (getStoredOrKey()) return true;
  try {
    return new URLSearchParams(window.location.search).has('code');
  } catch {
    return false;
  }
}

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// 平台指定最優秀穩定的前三個免費模型，輪替起始、失敗自動備援到下一個；絕不用付費模型。
const FREE_MODELS = ['z-ai/glm-5.3:free', 'google/gemma-4-31b-it:free', 'nvidia/nemotron-3-ultra-550b-a55b:free'] as const;
let freeModelCursor = Math.floor(Math.random() * FREE_MODELS.length);

async function requestOpenRouter(prompt: string): Promise<{ text: string | null; attempts: number; model?: string }> {
  const key = getStoredOrKey();
  if (!key) return { text: null, attempts: 0 };
  let attempts = 0;
  const start = freeModelCursor;
  freeModelCursor = (freeModelCursor + 1) % FREE_MODELS.length;
  for (let i = 0; i < FREE_MODELS.length; i += 1) {
    const model = FREE_MODELS[(start + i) % FREE_MODELS.length];
    for (let retry = 0; retry < 2; retry += 1) {
      attempts += 1;
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 45000);
        const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          signal: ctrl.signal,
          headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ model, messages: [{ role: 'user', content: prompt }], max_tokens: 400 }),
        });
        clearTimeout(timer);
        if (res.ok) {
          const json = await res.json().catch(() => null);
          const content = json?.choices?.[0]?.message?.content;
          if (typeof content === 'string' && content.trim()) return { text: content.trim(), attempts, model };
        }
        if (res.status === 401 || res.status === 403) return { text: null, attempts, model };
        if (retry === 0 && (res.status === 429 || res.status >= 500)) { await sleepMs(1500); continue; }
        break; // 換下一個免費模型備援
      } catch {
        if (retry === 0) { await sleepMs(1200); continue; }
        break;
      }
    }
  }
  return { text: null, attempts };
}

async function requestPollinations(prompt: string): Promise<{ text: string | null; attempts: number }> {
  // 未連結 OpenRouter 時的免費示範 AI（真 AI，非預設台詞）；額度用完就誠實回報失敗。
  let attempts = 0;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    attempts += 1;
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 40000);
      const res = await fetch('https://text.pollinations.ai/' + encodeURIComponent(prompt), { signal: ctrl.signal });
      clearTimeout(timer);
      const raw = (await res.text()).trim();
      const blocked = res.status === 402 || res.status === 429 || res.status === 403 || res.status === 404 || raw.includes('Free limit reached');
      if (!blocked && res.ok && raw && !raw.startsWith('<')) return { text: raw, attempts };
      if (blocked) { if (attempt < 1) { await sleepMs(47000); continue; } return { text: null, attempts }; }
      if (attempt < 1) await sleepMs(1500);
    } catch {
      if (attempt < 1) await sleepMs(1500);
    }
  }
  return { text: null, attempts };
}

type AiCallResult = { text: string | null; source: string; attempts: number; model?: string };

async function requestAiText(prompt: string): Promise<AiCallResult> {
  let totalAttempts = 0;
  if (getStoredOrKey()) {
    const or = await requestOpenRouter(prompt);
    totalAttempts += or.attempts;
    if (or.text) return { text: or.text, source: 'openrouter', attempts: totalAttempts, model: or.model };
  }
  const poll = await requestPollinations(prompt);
  totalAttempts += poll.attempts;
  if (poll.text) return { text: poll.text, source: 'pollinations-demo', attempts: totalAttempts };
  return { text: null, source: 'error', attempts: totalAttempts };
}

function parseAiIntent(raw: string): { intent: 'command' | 'chat' | null; reply: string } {
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start >= 0 && end > start) {
    try {
      const obj = JSON.parse(raw.slice(start, end + 1));
      const intent = obj?.intent === 'command' ? 'command' : obj?.intent === 'chat' ? 'chat' : null;
      const reply = typeof obj?.reply === 'string' ? obj.reply.trim() : '';
      if (intent) return { intent, reply };
    } catch {
      // fall through to tolerant parse
    }
  }
  const m = raw.match(/"?intent"?\s*:\s*"?(command|chat)\b/i);
  if (m) return { intent: m[1].toLowerCase() as 'command' | 'chat', reply: '' };
  return { intent: null, reply: '' };
}

// 保守原則：問句/閒聊/否定意圖一律聊天，不建任務；只有明確交辦動作才算 command。
function looksLikeChatOnly(text: string): boolean {
  const t = text.trim();
  if (/不要(幫我)?(做|建立|新增)|只想聊天|不用做|先不要/.test(t)) return true;
  const explicitCommand = /(幫我|請你|麻煩你).{0,6}(做|建立|新增|整理|安排|製作|寫|提醒|記下|查一下資料並|訂|買)|提醒我|記得提醒|建立一個|新增一個|做一個|寫一個|整理一下|安排一下/.test(t);
  if (explicitCommand) return false;
  if (/[?？]$/.test(t)) return true;
  if (/^(你是誰|你叫什麼|你好|哈囉|嗨|早安|晚安|謝謝|為什麼|怎麼|什麼|誰|哪裡|哪個|幾點|今天.*(星期|幾號)|可以嗎|是不是|有沒有)/.test(t)) return true;
  if (/(嗎|呢|是什麼|是誰|為什麼|怎麼樣|好不好)$/.test(t)) return true;
  return false;
}

async function classifyAndReply(text: string, lang: Lang): Promise<{ kind: 'command' | 'chat'; reply: string; source: string; attempts: number; weather?: string; model?: string }> {
  const lower = text.toLowerCase();
  let weatherData = '';
  if (/天氣|weather/i.test(text)) {
    const city = /台中|taichung/.test(lower) ? 'Taichung' : /高雄|kaohsiung/.test(lower) ? 'Kaohsiung' : 'Taipei';
    try {
      const wr = await fetch(`https://wttr.in/${city}?format=j1`, { headers: { Accept: 'application/json' } });
      const wj = await wr.json().catch(() => null);
      const cc = wj?.current_condition?.[0];
      if (wr.ok && cc) {
        weatherData = `${city} ${cc.temp_C}C ${cc.weatherDesc?.[0]?.value || ''} humidity ${cc.humidity}%`;
      }
    } catch {
      // ignore weather fetch failure
    }
  }
  const instruction = lang === 'zh'
    ? '你是酷酷窩小精靈。判斷是command(明確交辦做事/提醒/整理)或chat(問答聊天)。保守原則：問句、閒聊、你是誰、否定不要做，一律chat；不確定一律chat。只輸出JSON：{"intent":"command或chat","reply":"chat時繁中最多2句；command時空字串"}'
    : 'You are Kukuwow helper. Classify command (do/remind/organize) or chat. JSON only: {"intent":"command or chat","reply":"chat: English max 2 sentences; command: empty"}';
  const prompt = `${instruction}${weatherData ? (lang === 'zh' ? ` 即時天氣資料：${weatherData}，請依此回答。` : ` Live weather: ${weatherData}. Use it.`) : ''}\nUser input: ${text}`;
  const ai = await requestAiText(prompt);
  if (!ai.text) {
    return {
      kind: 'chat',
      reply: lang === 'zh'
        ? '我剛剛試了幾次都連不上 AI（免費模型忙碌或額度用完）。請稍後再問我一次；到設定連結你的 OpenRouter，回答會更穩定。'
        : 'AI is temporarily unavailable after retries. Please try again later or link OpenRouter in Settings.',
      source: 'error',
      attempts: ai.attempts,
      weather: weatherData || undefined,
    };
  }
  const parsed = parseAiIntent(ai.text);
  if (parsed.intent === 'command' && looksLikeChatOnly(text)) {
    const fallback = /你是誰|你叫什麼/.test(text)
      ? (lang === 'zh' ? '我是酷酷窩的小精靈，住在這個家裡陪你生活、幫你做事。你想先聊聊天，還是交給我一件事？' : 'I am the Kukuwow elf, living here to keep you company and help with tasks.')
      : (parsed.reply || (lang === 'zh' ? '好，我們先聊天，不建立任務。你想聊什麼？' : 'Okay, let us just chat, no task created.'));
    return { kind: 'chat', reply: fallback.slice(0, 600), source: ai.source, attempts: ai.attempts, weather: weatherData || undefined, model: ai.model };
  }
  if (parsed.intent === 'command') {
    return { kind: 'command', reply: '', source: ai.source, attempts: ai.attempts, weather: weatherData || undefined, model: ai.model };
  }
  const trimmed = ai.text.trim();
  let reply = parsed.reply;
  if (parsed.intent === 'chat' && !reply) {
    reply = trimmed.startsWith('{') ? (lang === 'zh' ? '小精靈暫時沒有回覆，請再試一次。' : 'The helper had no reply. Please try again.') : trimmed;
  }
  if (!parsed.intent) reply = trimmed;
  return { kind: 'chat', reply: reply.slice(0, 600), source: ai.source, attempts: ai.attempts, weather: weatherData || undefined, model: ai.model };
}

function base64url(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

async function validateOpenRouterKey(key: string): Promise<'valid' | 'invalid' | 'error'> {
  try {
    const r = await fetch('https://openrouter.ai/api/v1/key', {
      headers: { Authorization: `Bearer ${key}` },
    });
    const j = await r.json().catch(() => null);
    if (r.ok && j) return 'valid';
    if (r.status === 401 || r.status === 403) return 'invalid';
    return 'error';
  } catch {
    return 'error';
  }
}

async function validateOpenRouterKeyWithRetry(key: string): Promise<'valid' | 'invalid' | 'error'> {
  let state = await validateOpenRouterKey(key);
  for (let attempt = 0; attempt < 2 && state === 'error'; attempt += 1) {
    await sleepMs(attempt === 0 ? 900 : 1800);
    state = await validateOpenRouterKey(key);
  }
  return state;
}

async function startOpenRouterOAuth() {
  try {
    const random = crypto.getRandomValues(new Uint8Array(32));
    const verifier = base64url(random);
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
    const challenge = base64url(digest);
    sessionStorage.setItem('kw_stage1_or_pkce_v1', verifier);
    try { localStorage.setItem('kw_stage1_or_pkce_v1', verifier); } catch {}
    const callback = window.location.origin + window.location.pathname.replace(/index\.html$/, '').split('?')[0];
    window.location.href = `https://openrouter.ai/auth?callback_url=${encodeURIComponent(callback)}&code_challenge=${challenge}&code_challenge_method=S256`;
  } catch {
    // ignore
  }
}

type NewsCat = 'world' | 'taiwan' | 'tech' | 'finance';
type NewsItem = { title: string; source: string; date: string; url: string; cat: NewsCat; mood: string };
const NEWS_CATS: { id: NewsCat; zh: string; en: string; query: string }[] = [
  { id: 'world', zh: '全球', en: 'World', query: '(world OR international)' },
  { id: 'taiwan', zh: '台灣', en: 'Taiwan', query: 'Taiwan' },
  { id: 'tech', zh: '科技', en: 'Tech', query: '(technology OR AI)' },
  { id: 'finance', zh: '財經', en: 'Finance', query: '(economy OR markets)' },
];
function newsMood(title: string): string {
  if (/地震|颱風|災|火災|戰爭|攻擊|earthquake|typhoon|war|attack/i.test(title)) return 'alert';
  if (/節|慶|新年|聖誕|festival|celebrat|new year/i.test(title)) return 'festive';
  if (/雨|雪|天氣|rain|snow|weather/i.test(title)) return 'weather';
  return 'calm';
}
async function fetchJson(url: string): Promise<any | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) return null;
    return await res.json().catch(() => null);
  } catch { return null; } finally { clearTimeout(timer); }
}
function stripHtml(x: string): string { return x.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(); }

// 真實來源（皆可瀏覽器直連、CORS 開放）：全球=英文維基 In the news、科技/財經=Hacker News、台灣=中文維基最新更新。
// 讀不到就回空陣列，介面誠實顯示，不假造新聞。之後可換成正式新聞 API，接口不變。
async function fetchNewsCat(cat: (typeof NEWS_CATS)[number]): Promise<NewsItem[]> {
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, '0');
  const dd = String(today.getDate()).padStart(2, '0');
  if (cat.id === 'world') {
    const json = await fetchJson(`https://api.wikimedia.org/feed/v1/wikipedia/en/featured/${yyyy}/${mm}/${dd}`);
    const news = Array.isArray(json?.news) ? json.news : [];
    return news.slice(0, 5).map((n: any) => {
      const title = stripHtml(String(n?.story || ''));
      const link = Array.isArray(n?.links) && n.links[0]?.content_urls?.desktop?.page ? String(n.links[0].content_urls.desktop.page) : 'https://en.wikipedia.org/wiki/Portal:Current_events';
      return { title, source: 'Wikipedia In the news', date: `${yyyy}-${mm}-${dd}`, url: link, cat: cat.id, mood: newsMood(title) };
    }).filter((n: NewsItem) => n.title);
  }
  if (cat.id === 'taiwan') {
    const json = await fetchJson('https://zh.wikipedia.org/w/api.php?action=query&list=search&srsearch=' + encodeURIComponent('台灣') + '&srsort=last_edit_desc&srlimit=5&format=json&origin=*');
    const rows = Array.isArray(json?.query?.search) ? json.query.search : [];
    return rows.map((x: any) => ({
      title: `${String(x.title || '')}：${stripHtml(String(x.snippet || '')).slice(0, 80)}`,
      source: '中文維基百科最新更新',
      date: String(x.timestamp || '').slice(0, 10),
      url: `https://zh.wikipedia.org/wiki/${encodeURIComponent(String(x.title || ''))}`,
      cat: cat.id,
      mood: newsMood(String(x.title || '')),
    })).filter((n: NewsItem) => n.title.length > 2);
  }
  const q = cat.id === 'tech' ? 'tags=front_page' : 'query=' + encodeURIComponent('economy markets') + '&tags=story';
  const json = await fetchJson(`https://hn.algolia.com/api/v1/search?${q}&hitsPerPage=5`);
  const hits = Array.isArray(json?.hits) ? json.hits : [];
  return hits.filter((h: any) => h && typeof h.title === 'string' && h.title.trim()).map((h: any) => ({
    title: String(h.title).trim(),
    source: 'Hacker News',
    date: String(h.created_at || '').slice(0, 10),
    url: typeof h.url === 'string' && h.url ? h.url : `https://news.ycombinator.com/item?id=${h.objectID}`,
    cat: cat.id,
    mood: newsMood(String(h.title)),
  }));
}

export default function Home() {
  const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
  const [panel, setPanel] = useState<PanelName | null>(null);
  const [soundOn, setSoundOn] = useState(true);
  const [musicOn, setMusicOn] = useState(false);
  const [sceneMenuOpen, setSceneMenuOpen] = useState(false);
  const [selectedScene, setSelectedScene] = useState<(typeof SCENES)[number]>('客廳');
  const [volume, setVolume] = useState(40);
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
  const [authCallbackPending, setAuthCallbackPending] = useState(false);
  const [lang, setLang] = useState<Lang>('zh');
  const [settingsFeedback, setSettingsFeedback] = useState('');
  const [introOpen, setIntroOpen] = useState(false);
  const [introMode, setIntroMode] = useState<'intro' | 'replay'>('intro');
  const [confirmState, setConfirmState] = useState<{type:'buy'; name:string; displayName:string; price:number} | {type:'delete'} | {type:'clearTasks'} | null>(null);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [storeHydrated, setStoreHydrated] = useState(false);
  const [aiToastMsg, setAiToastMsg] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const [aiCardOpen, setAiCardOpen] = useState(false);
  const [aiCancelOpen, setAiCancelOpen] = useState(false);
  const [narrow, setNarrow] = useState(false);
  const [chatBusy, setChatBusy] = useState(false);
  const [bubbleText, setBubbleText] = useState('');
  const [bubbleSubText, setBubbleSubText] = useState('');
  const [now, setNow] = useState<Date | null>(null);
  const [streamLines, setStreamLines] = useState<string[]>([]);
  const [fontScale, setFontScale] = useState(100);
  const [highContrast, setHighContrast] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [engineerMode, setEngineerMode] = useState(true);
  const [newsItems, setNewsItems] = useState<NewsItem[]>([]);
  const [newsLoading, setNewsLoading] = useState(false);
  const [newsFetchedAt, setNewsFetchedAt] = useState('');
  const [newsCatsOn, setNewsCatsOn] = useState<Record<NewsCat, boolean>>({ world: true, taiwan: true, tech: true, finance: false });
  const bubbleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const aiToastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const chatCardRef = useRef<HTMLDivElement | null>(null);
  const musicOnRef = useRef(false);
  const soundOnRef = useRef(true);
  const volumeRef = useRef(40);
  const resumeMusicRef = useRef(false);
  const oauthHandledRef = useRef(false);
  const hintTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bgmRef = useRef<ReturnType<typeof createBgmController> | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const userMutedRef = useRef(false);
  const t = T[lang];

  const showHint = (text: string) => {
    if (hintTimer.current) clearTimeout(hintTimer.current);
    setHint(text);
    hintTimer.current = setTimeout(() => {
      setHint('');
      hintTimer.current = null;
    }, 3200);
  };

  const showAiToast = () => {
    if (linked || hasPendingOrStoredLink()) return;
    const msg = lang === 'zh'
      ? '尚未串接 OpenRouter：目前使用免費示範 AI 回覆；連結 OpenRouter 後可使用你的 AI 額度與對話功能'
      : 'OpenRouter is not linked yet: using the free demo AI; link OpenRouter to use your own AI quota and chat.';
    setAiToastMsg(msg);
    if (aiToastTimer.current) clearTimeout(aiToastTimer.current);
    aiToastTimer.current = setTimeout(() => setAiToastMsg(''), 3200);
  };

  const showBubble = (main: string, sub: string, hideAfterMs: number) => {
    if (bubbleTimer.current) clearTimeout(bubbleTimer.current);
    setBubbleText(main);
    setBubbleSubText(sub);
    if (hideAfterMs > 0) {
      bubbleTimer.current = setTimeout(() => { setBubbleText(''); setBubbleSubText(''); }, hideAfterMs);
    }
  };
  const pushStream = (line: string) => {
    const ts = new Date().toLocaleTimeString(lang === 'zh' ? 'zh-TW' : 'en-US', { hour12: false });
    setStreamLines((prev) => [...prev.slice(-60), `[${ts}] ${line}`]);
  };

  // 真實生活同步時鐘：每秒更新，使用者裝置時區
  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  // 開場暫時提示：只顯示幾秒就消失，不常駐擋畫面
  useEffect(() => {
    const t1 = setTimeout(() => {
      showBubble(T[lang].bubbleMain, '', 5000);
    }, 600);
    return () => clearTimeout(t1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 無障礙設定載入/保存
  useEffect(() => {
    try {
      const raw = localStorage.getItem('kw_stage1_a11y_v1');
      if (raw) {
        const o = JSON.parse(raw);
        if (typeof o.fontScale === 'number') setFontScale(Math.min(130, Math.max(90, o.fontScale)));
        if (typeof o.highContrast === 'boolean') setHighContrast(o.highContrast);
        if (typeof o.reduceMotion === 'boolean') setReduceMotion(o.reduceMotion);
        if (typeof o.engineerMode === 'boolean') setEngineerMode(o.engineerMode);
      }
      const rawCats = localStorage.getItem('kw_stage1_news_cats_v1');
      if (rawCats) setNewsCatsOn((prev) => ({ ...prev, ...JSON.parse(rawCats) }));
    } catch {}
  }, []);
  useEffect(() => {
    try { localStorage.setItem('kw_stage1_a11y_v1', JSON.stringify({ fontScale, highContrast, reduceMotion, engineerMode })); } catch {}
  }, [fontScale, highContrast, reduceMotion, engineerMode]);
  useEffect(() => {
    try { localStorage.setItem('kw_stage1_news_cats_v1', JSON.stringify(newsCatsOn)); } catch {}
  }, [newsCatsOn]);

  const loadNews = async () => {
    setNewsLoading(true);
    const cats = NEWS_CATS.filter((c) => newsCatsOn[c.id]);
    const results: NewsItem[] = [];
    for (const c of cats) {
      const items = await fetchNewsCat(c);
      results.push(...items);
    }
    setNewsItems(results);
    setNewsFetchedAt(new Date().toLocaleString(lang === 'zh' ? 'zh-TW' : 'en-US', { hour12: false }));
    setNewsLoading(false);
    if (results.length > 0) {
      const mood = results[0].mood;
      pushStream(lang === 'zh' ? `晨報更新 ${results.length} 則，場景氛圍：${mood}` : `Morning news updated: ${results.length} items, mood ${mood}`);
    }
  };

  useEffect(() => {
    return () => {
      if (hintTimer.current) clearTimeout(hintTimer.current);
      if (aiToastTimer.current) clearTimeout(aiToastTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!linked) return;
    setAiToastMsg('');
    if (aiToastTimer.current) {
      clearTimeout(aiToastTimer.current);
      aiToastTimer.current = null;
    }
  }, [linked]);

  useEffect(() => {
    const check = () => setNarrow(window.innerWidth <= 420);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('kw_stage1_lang_v1');
      if (saved === 'en') setLang('en');
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const run = async () => {
      if (oauthHandledRef.current) return;
      oauthHandledRef.current = true;
      const clearStoredLink = () => { clearOrKey(); };
      try {
        const params = new URLSearchParams(window.location.search);
        const code = params.get('code');
        const authError = params.get('error');
        const verifier = sessionStorage.getItem('kw_stage1_or_pkce_v1') || localStorage.getItem('kw_stage1_or_pkce_v1');
        if (code || authError) {
          setAuthCallbackPending(true);
          let key = '';
          try {
            if (code && verifier) {
              const res = await fetch('https://openrouter.ai/api/v1/auth/keys', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ code, code_verifier: verifier, code_challenge_method: 'S256' }),
              });
              const json = await res.json().catch(() => null);
              key = json && typeof json.key === 'string' ? json.key : '';
              if (res.ok && key) {
                // Save the freshly exchanged key immediately: the auth code is
                // one-time, so a transient validation error must not discard it.
                saveOrKey(key);
                const keyState = await validateOpenRouterKeyWithRetry(key);
                if (keyState !== 'invalid') {
                  saveOrKey(key);
                  setLinked(true);
                  try { window.history.replaceState({}, '', window.location.pathname); } catch {}
                  try { sessionStorage.removeItem('kw_stage1_or_pkce_v1'); } catch {}
                  try { localStorage.removeItem('kw_stage1_or_pkce_v1'); } catch {}
                  const savedLang = (() => { try { return localStorage.getItem('kw_stage1_lang_v1'); } catch { return null; } })();
                  setSettingsFeedback(savedLang === 'en' ? 'AI account linked' : 'AI 帳號已連結');
                  setAuthCallbackPending(false);
                  return;
                }
              }
            }
          } catch {
            // fall through to failure feedback
          }
          setLinked(false);
          clearStoredLink();
          const savedLang = (() => { try { return localStorage.getItem('kw_stage1_lang_v1'); } catch { return null; } })();
          setSettingsFeedback(savedLang === 'en' ? 'Authorization was not confirmed. Please re-authorize.' : '授權回傳未確認或失敗，請重新授權。');
          try { window.history.replaceState({}, '', window.location.pathname); } catch {}
          try { sessionStorage.removeItem('kw_stage1_or_pkce_v1'); } catch {}
          try { localStorage.removeItem('kw_stage1_or_pkce_v1'); } catch {}
          setAuthCallbackPending(false);
          return;
        }
      } catch {
        setAuthCallbackPending(false);
      }
      try {
        const key = getStoredOrKey();
        if (key) {
          const keyState = await validateOpenRouterKey(key);
          if (keyState !== 'invalid') {
            saveOrKey(key);
            setLinked(true);
          } else {
            setLinked(false);
            clearOrKey();
          }
        } else {
          setLinked(false);
          clearOrKey();
        }
      } catch {
        setLinked(false);
      }
    };
    void run();
  }, []);

  useEffect(() => {
    let active = true;
    const refreshLink = async () => {
      const key = getStoredOrKey();
      if (!key) {
        if (active) setLinked(false);
        return;
      }
      const keyState = await validateOpenRouterKey(key);
      if (!active) return;
      if (keyState !== 'invalid') {
        saveOrKey(key);
        setLinked(true);
      } else {
        setLinked(false);
        clearOrKey();
      }
    };
    const onVisible = () => { if (document.visibilityState === 'visible') void refreshLink(); };
    const onFocus = () => { void refreshLink(); };
    const onPageShow = () => { void refreshLink(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onFocus);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('kw_stage1_lang_v1', lang);
    } catch {
      // ignore
    }
    document.documentElement.lang = lang === 'zh' ? 'zh-Hant' : 'en';
  }, [lang]);

  const startMusic = () => {
    try {
      if (!bgmRef.current && audioRef.current) bgmRef.current = createBgmController(audioRef.current);
      bgmRef.current?.setVolume(volume / 100);
      bgmRef.current?.start();
      setMusicOn(true);
      musicOnRef.current = true;
    } catch {
      // silent
    }
  };

  const stopMusic = () => {
    try {
      bgmRef.current?.stop();
      setMusicOn(false);
      musicOnRef.current = false;
    } catch {
      // silent
    }
  };

  const handleFirstGesture = (e: React.PointerEvent) => {
    const target = e.target as HTMLElement | null;
    if (target && target.closest && target.closest('[data-testid="sound-btn"]')) return;
    if (soundOn && !userMutedRef.current && !musicOn) {
      startMusic();
      setMusicOn(true);
    }
  };

  useEffect(() => { musicOnRef.current = musicOn; }, [musicOn]);
  useEffect(() => { soundOnRef.current = soundOn; }, [soundOn]);
  useEffect(() => { volumeRef.current = volume; }, [volume]);

  useEffect(() => {
    const pauseMusicForHide = () => {
      if (!musicOnRef.current) return;
      resumeMusicRef.current = true;
      try { bgmRef.current?.stop(); } catch {}
      setMusicOn(false);
      musicOnRef.current = false;
    };
    const resumeMusicForShow = () => {
      if (!resumeMusicRef.current) return;
      if (document.visibilityState === 'hidden') return;
      resumeMusicRef.current = false;
      if (!soundOnRef.current || userMutedRef.current) return;
      try {
        if (!bgmRef.current && audioRef.current) bgmRef.current = createBgmController(audioRef.current);
        bgmRef.current?.setVolume(volumeRef.current / 100);
        bgmRef.current?.start();
        setMusicOn(true);
        musicOnRef.current = true;
      } catch {
        // silent
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') pauseMusicForHide();
      else resumeMusicForShow();
    };
    const onPageHide = () => pauseMusicForHide();
    const onPageShow = () => resumeMusicForShow();
    const onBlur = () => pauseMusicForHide();
    const onFocus = () => resumeMusicForShow();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('pageshow', onPageShow);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('pageshow', onPageShow);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  useEffect(() => {
    if (!bgmRef.current && audioRef.current) {
      bgmRef.current = createBgmController(audioRef.current);
      bgmRef.current.setVolume(volume / 100);
    }
  }, [volume]);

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
      if (audioRef.current) audioRef.current.volume = volume / 100;
    } catch {
      // silent
    }
  }, [volume]);

  useEffect(() => {
    (window as unknown as { __kwBgmDebug?: () => unknown }).__kwBgmDebug = () => ({
      soundOn,
      musicOn,
      userMuted: userMutedRef.current,
      resumePending: resumeMusicRef.current,
      ...(bgmRef.current?.getState?.() ?? { paused: true, currentTime: 0, duration: 0, readyState: 0, volume: volume / 100, running: false }),
    });
  }, [soundOn, musicOn, volume]);

  useEffect(() => {
    try {
      const savedScene = localStorage.getItem('kw_stage1_scene_v1');
      if (savedScene && (SCENES as readonly string[]).includes(savedScene)) {
        setSelectedScene(savedScene as (typeof SCENES)[number]);
      }
    } catch {
      // ignore
    }
  }, []);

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
    if (!sceneMenuOpen) return;
    const handler = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('.scene-tabs-wrap')) return;
      setSceneMenuOpen(false);
    };
    document.addEventListener('pointerdown', handler, true);
    document.addEventListener('click', handler, true);
    return () => {
      document.removeEventListener('pointerdown', handler, true);
      document.removeEventListener('click', handler, true);
    };
  }, [sceneMenuOpen]);

  useEffect(() => {
    if (!showHistory) return;
    const handler = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-testid="chat-history-card"]') || target?.closest('[data-testid="history-toggle"]')) return;
      setShowHistory(false);
    };
    document.addEventListener('pointerdown', handler, true);
    document.addEventListener('click', handler, true);
    return () => {
      document.removeEventListener('pointerdown', handler, true);
      document.removeEventListener('click', handler, true);
    };
  }, [showHistory]);

  useEffect(() => {
    const handler = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (panel && !target.closest('.panel-sheet')) setPanel(null);
      if (aiCardOpen && !target.closest('.ai-card')) {
        setAiCardOpen(false);
        setAiCancelOpen(false);
      }
      if (aiCancelOpen && !target.closest('.confirm-card')) setAiCancelOpen(false);
      if (confirmState && !target.closest('.confirm-card')) setConfirmState(null);
      if (introOpen && !target.closest('.intro-card')) {
        setIntroOpen(false);
        try {
          if (introMode === 'intro') localStorage.setItem('kw_stage1_intro_seen_v1', '1');
        } catch {}
      }
    };
    document.addEventListener('click', handler, true);
    return () => {
      document.removeEventListener('click', handler, true);
    };
  }, [panel, aiCardOpen, aiCancelOpen, confirmState, introOpen, introMode]);

  useEffect(() => {
    if (!showHistory) return;
    const el = chatCardRef.current;
    if (!el) return;
    const scrollToLatest = () => {
      el.scrollTop = el.scrollHeight;
    };
    scrollToLatest();
    const raf = requestAnimationFrame(scrollToLatest);
    const timer = setTimeout(scrollToLatest, 80);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
    };
  }, [messages, showHistory, chatBusy]);

  useEffect(() => {
    try {
      localStorage.removeItem('kw_stage1_chat_history_v1');
    } catch {
      // ignore
    }
    try {
      const raw = localStorage.getItem('kw_stage1_chat_history_v2');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setMessages(parsed.filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string'));
        }
      }
    } catch {
      // ignore bad data
    }
    try {
      const rawTasks = localStorage.getItem('kw_stage1_tasks_v1');
      if (rawTasks) {
        const parsedTasks = JSON.parse(rawTasks);
        if (Array.isArray(parsedTasks)) {
          setTasks(parsedTasks.filter((x) => x && typeof x.id === 'number' && typeof x.title === 'string' && typeof x.status === 'string'));
        }
      }
    } catch {
      // ignore bad data
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    try {
      const rawStore = localStorage.getItem('kw_stage1_store_v1');
      if (rawStore) {
        const parsed = JSON.parse(rawStore);
        if (parsed && typeof parsed === 'object') {
          if (typeof parsed.balance === 'number' && Number.isFinite(parsed.balance)) setBalance(parsed.balance);
          if (Array.isArray(parsed.purchased) && parsed.purchased.every((x: unknown) => typeof x === 'string')) setPurchased(parsed.purchased);
        }
      }
    } catch {
      // ignore bad data
    } finally {
      setStoreHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem('kw_stage1_chat_history_v2', JSON.stringify(messages));
    } catch {
      // ignore storage errors
    }
  }, [messages, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem('kw_stage1_tasks_v1', JSON.stringify(tasks));
    } catch {
      // ignore storage errors
    }
  }, [tasks, hydrated]);

  useEffect(() => {
    if (!storeHydrated) return;
    try {
      localStorage.setItem('kw_stage1_store_v1', JSON.stringify({ balance, purchased }));
    } catch {
      // ignore storage errors
    }
  }, [balance, purchased, storeHydrated]);

  useEffect(() => {
    if (!panel) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPanel(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [panel]);

  useEffect(() => {
    if (!confirmState) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setConfirmState(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [confirmState]);

  const closeModals = () => {
    setPanel(null);
    setConfirmState(null);
    setAiCardOpen(false);
    setAiCancelOpen(false);
    setIntroOpen(false);
    setSceneMenuOpen(false);
    setShowHistory(false);
  };
  const openPanel = (name: PanelName) => {
    setPanel(name);
    setConfirmState(null);
    setAiCardOpen(false);
    setAiCancelOpen(false);
    setIntroOpen(false);
    setSceneMenuOpen(false);
    setShowHistory(false);
  };
  const closePanel = () => setPanel(null);

  const sendChat = async () => {
    const text = chatInput.trim();
    if (!text || chatBusy) return;
    if (!linked && !hasPendingOrStoredLink()) showAiToast();
    setMessages((prev) => [...prev, { role: 'user', text }]);
    setChatInput('');
    setChatBusy(true);
    showBubble(lang === 'zh' ? '我想想喔…' : 'Let me think…', '', 0);
    pushStream(lang === 'zh' ? `收到訊息，判斷意圖中…` : 'Message received, classifying intent…');
    const result = await classifyAndReply(text, lang);
    pushStream(`AI source=${result.source}${result.model ? ` model=${result.model}` : ''} attempts=${result.attempts} intent=${result.kind}`);
    if (result.kind === 'command') {
      setTasks((prev) => prev.some((t) => t.title === text) ? prev : [...prev, { id: Date.now() + prev.length, title: text, status: lang === 'zh' ? '待處理' : 'Pending' }]);
      const reply = lang === 'zh' ? `好，我記下來了：「${text}」，會幫你處理。` : `Got it, noted: "${text}". I will take care of it.`;
      setMessages((prev) => [...prev, { role: 'assistant', text: reply }]);
      showBubble(reply, '', 12000);
    } else {
      setMessages((prev) => [...prev, { role: 'assistant', text: result.reply }]);
      showBubble(result.reply, '', 20000);
    }
    setChatBusy(false);
  };

  const updateTaskStatus = (id: number, status: string) => {
    setTasks((prev) => {
      const next = prev.map((x) => (x.id === id ? { ...x, status } : x));
      try { localStorage.setItem('kw_stage1_tasks_v1', JSON.stringify(next)); } catch {}
      return next;
    });
  };

  const continueTask = async (task: TaskItem) => {
    if (chatBusy) return;
    setPanel(null);
    updateTaskStatus(task.id, lang === 'zh' ? '進行中' : 'In progress');
    const ask = lang === 'zh' ? `繼續處理任務：「${task.title}」` : `Continue task: "${task.title}"`;
    setMessages((prev) => [...prev, { role: 'user', text: ask }]);
    setChatBusy(true);
    showBubble(lang === 'zh' ? `好，我們繼續：「${task.title}」，我想想下一步…` : `Okay, continuing: "${task.title}"…`, '', 0);
    pushStream(lang === 'zh' ? `繼續任務：${task.title}（狀態→進行中）` : `Continue task: ${task.title}`);
    const result = await classifyAndReply(lang === 'zh' ? `請接續處理這個未完成任務，告訴我目前進展和下一步具體怎麼做：「${task.title}」` : `Continue this unfinished task and tell me progress and concrete next steps: "${task.title}"`, lang);
    pushStream(`AI source=${result.source}${result.model ? ` model=${result.model}` : ''} attempts=${result.attempts} intent=${result.kind}`);
    const reply = result.kind === 'command' || !result.reply
      ? (lang === 'zh' ? `我正在繼續處理「${task.title}」，進展會顯示在訊息紀錄的工程師串流裡。` : `I am continuing "${task.title}"; progress shows in the engineer stream.`)
      : result.reply;
    setMessages((prev) => [...prev, { role: 'assistant', text: reply }]);
    showBubble(reply, '', 20000);
    setChatBusy(false);
  };

  const sendEngineer = async () => {
    const text = engineerInput.trim();
    if (!text || chatBusy) return;
    setEngineerInput('');
    setChatBusy(true);
    pushStream(lang === 'zh' ? `工程師指令：${text}` : `Engineer command: ${text}`);
    pushStream(lang === 'zh' ? '派發至免費模型（前三輪替/備援）…' : 'Dispatching to free models (top-3 rotation/fallback)…');
    const result = await classifyAndReply(text, lang);
    pushStream(`AI source=${result.source}${result.model ? ` model=${result.model}` : ''} attempts=${result.attempts} intent=${result.kind}`);
    const reply = result.kind === 'command'
      ? (lang === 'zh' ? `已建立任務：「${text}」` : `Task created: "${text}"`)
      : result.reply;
    if (result.kind === 'command') {
      setTasks((prev) => prev.some((t) => t.title === text) ? prev : [...prev, { id: Date.now() + prev.length, title: text, status: lang === 'zh' ? '待處理' : 'Pending' }]);
    }
    setMessages((prev) => [...prev, { role: 'user', text }, { role: 'assistant', text: reply }]);
    pushStream(lang === 'zh' ? `完成：${reply.slice(0, 60)}` : `Done: ${reply.slice(0, 60)}`);
    showBubble(reply, '', 15000);
    setChatBusy(false);
  };

  const filteredItems = shopCat === '全部' ? SHOP_ITEMS : SHOP_ITEMS.filter((i) => i.cat === shopCat);

  const handleBuy = (item: ShopItem) => {
    if (purchased.includes(item.name)) return;
    if (balance < item.price) {
      setShopFeedback(T[lang].shopInsufficient);
      return;
    }
    const displayName = lang === 'en' ? item.nameEn : item.name;
    setConfirmState({ type: 'buy', name: item.name, displayName, price: item.price });
    setPanel(null);
    setAiCardOpen(false);
    setAiCancelOpen(false);
  };

  const confirmOk = () => {
    if (!confirmState) return;
    if (confirmState.type === 'buy') {
      if (balance < confirmState.price) {
        setShopFeedback(T[lang].shopInsufficient);
      } else {
        setBalance((b) => b - confirmState.price);
        setPurchased((prev) => [...prev, confirmState.name]);
        setShopFeedback(T[lang].shopBought(confirmState.displayName));
      }
    }
    if (confirmState.type === 'clearTasks') {
      setTasks([]);
      try { localStorage.setItem('kw_stage1_tasks_v1', '[]'); } catch {}
    }
    if (confirmState.type === 'delete') {
      setMessages([]);
      setTasks([]);
      setBalance(1280);
      setPurchased([]);
      try {
        localStorage.setItem('kw_stage1_chat_history_v2', '[]');
        localStorage.removeItem('kw_stage1_chat_history_v1');
        localStorage.setItem('kw_stage1_tasks_v1', '[]');
        localStorage.setItem('kw_stage1_store_v1', JSON.stringify({ balance: 1280, purchased: [] }));
      } catch {
        // ignore
      }
      setSettingsFeedback(T[lang].feedbackDeleted);
    }
    setConfirmState(null);
  };

  const confirmCancel = () => {
    setConfirmState(null);
  };

  const handleSettingsActivate = (key: string) => {
    switch (key) {
      case 'account': {
        if (linked) {
          setPanel(null);
          setAiCardOpen(false);
          setConfirmState(null);
          setAiCancelOpen(true);
        } else if (hasPendingOrStoredLink()) {
          setAiCardOpen(false);
          setAiCancelOpen(false);
          setConfirmState(null);
          setSettingsFeedback(lang === 'zh' ? 'AI 帳號連結處理中，請稍候…' : 'Completing AI link, please wait…');
        } else {
          setPanel(null);
          setConfirmState(null);
          setAiCancelOpen(false);
          setAiCardOpen(true);
        }
        break;
      }
      case 'language': {
        const next = lang === 'zh' ? 'en' : 'zh';
        setLang(next);
        setSettingsFeedback(lang === 'zh' ? '介面語言已切換為 English' : 'Language switched to 繁體中文');
        break;
      }
      case 'volume': {
        const nextVol = volume >= 100 ? 0 : volume + 10;
        setVolume(nextVol);
        setSettingsFeedback(T[lang].feedbackVolume(nextVol));
        break;
      }
      case 'notify': {
        const next = !notifyOn;
        setNotifyOn(next);
        setSettingsFeedback(next ? T[lang].feedbackNotifyOn : T[lang].feedbackNotifyOff);
        break;
      }
      case 'backup': {
        setSettingsFeedback(T[lang].feedbackBackup);
        break;
      }
      case 'delete': {
        setConfirmState({ type: 'delete' });
        setPanel(null);
        setAiCardOpen(false);
        setAiCancelOpen(false);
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

  const hour = now ? now.getHours() : 12;
  const daypart = hour >= 5 && hour < 11 ? 'morning' : hour >= 11 && hour < 17 ? 'day' : hour >= 17 && hour < 20 ? 'evening' : 'night';
  const daypartLabel = lang === 'zh'
    ? { morning: '早晨', day: '白天', evening: '傍晚', night: '夜晚' }[daypart]
    : { morning: 'Morning', day: 'Daytime', evening: 'Evening', night: 'Night' }[daypart];
  const clockDate = now ? now.toLocaleDateString(lang === 'zh' ? 'zh-TW' : 'en-US', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' }) : '';
  const clockTime = now ? now.toLocaleTimeString(lang === 'zh' ? 'zh-TW' : 'en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }) : '';
  const newsMood = newsItems.length > 0 ? newsItems[0].mood : 'calm';

  return (
    <main className={`scene-root${highContrast ? ' kw-contrast' : ''}${reduceMotion ? ' kw-reduce-motion' : ''}`} data-daypart={daypart} data-news-mood={newsMood} style={{ ['--kw-font-scale' as string]: fontScale / 100 }} data-music={soundOn ? 'on' : 'off'} data-layer-open={panel || aiCardOpen || aiCancelOpen || confirmState || introOpen || authCallbackPending ? 'true' : 'false'} onPointerDownCapture={handleFirstGesture}>
      <audio data-testid="bgm-audio" ref={audioRef} src={`${BASE}/assets/audio/meditation-impromptu-02.mp3`} loop preload="auto" className="sr-only" aria-hidden="true" />
      <span data-testid="bgm-status" className="sr-only">{musicOn ? t.bgmStatusPlaying : (soundOn ? t.bgmStatusWaiting : t.bgmStatusOff)}</span>
      {introOpen && (
        <div className="intro-overlay" data-testid="intro-overlay" role="dialog" aria-modal="true" aria-label={t.introAria} onClick={(e) => { if (e.target === e.currentTarget) handleIntroDone(); }}>
          <div className="intro-stack">
            <div className="intro-head" data-testid="intro-head"><img data-testid="intro-head-img" src={`${BASE}/assets/elves/head-02.png`} alt="小精靈頭部" /></div>
            <div className="intro-card">
              <h2>酷酷窩</h2>
              <p data-testid="intro-elf-line" className="intro-elf-line">{INTRO_ELF_LINE}</p>
              <button type="button" className="intro-done" data-testid="intro-done" onClick={handleIntroDone}>{introMode === 'replay' ? t.introReplayDone : t.introDone}</button>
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
        onClick={() => setSceneMenuOpen(false)}
      />
      <div className="scene-overlay" aria-hidden="true" />

      {hint && (
        <div className="hint-bar" data-testid="hint-bar" role="status" aria-live="polite">
          {hint}
        </div>
      )}

      {aiToastMsg && (
        <div className="ai-toast" data-testid="ai-toast" role="status" aria-live="polite">{aiToastMsg}</div>
      )}

      <div className="sprite-wrap">
        <div className="sprite-bubbles" aria-live="polite">
          {bubbleText && <div className="bubble bubble-main" data-testid="bubble-main">{bubbleText}</div>}
          {bubbleSubText && <div className="bubble bubble-sub" data-testid="bubble-sub">{bubbleSubText}</div>}
        </div>
        <div className="elf-float">
          <img
            data-testid="sprite"
            className="sprite-img"
            src={`${BASE}/assets/sprite.webp`}
            alt="小精靈"
          />
          <span className="elf-sparkle s1" aria-hidden="true">✦</span>
          <span className="elf-sparkle s2" aria-hidden="true">✦</span>
          <span className="elf-sparkle s3" aria-hidden="true">✦</span>
        </div>
        <div className="elf-shadow" aria-hidden="true" />
      </div>

      <div className="brand-pill" data-testid="brand-pill">
        <div className="brand-avatar"><img data-testid="brand-avatar" src={`${BASE}/assets/elves/head-01.png`} alt="小精靈頭像" /></div>
        <div className="brand-text">
          <span className="brand-name">酷酷窩</span>
          <span className="brand-sub sr-only">動畫小樣原型</span>
        </div>
      </div>
      <div className="clock-pill" data-testid="clock-pill" aria-label={lang === 'zh' ? '現在日期時間' : 'Current date and time'}>
        <div className="clock-main">
          <span className="clock-date" data-testid="clock-date">{clockDate}</span>
          <span className="clock-time" data-testid="clock-time">{clockTime}</span>
          <span className="clock-daypart">{daypartLabel}</span>
        </div>
        <button type="button" className="news-btn" data-testid="news-btn" aria-label={lang === 'zh' ? '小精靈晨報' : 'Morning news'} onClick={() => { openPanel('news'); if (newsItems.length === 0 && !newsLoading) void loadNews(); }}>
          📰 {lang === 'zh' ? '晨報' : 'News'}
        </button>
      </div>
      <div className="top-buttons" aria-label={lang === 'zh' ? '頂部功能' : 'Top actions'}>
        <button
          type="button"
          className="top-round"
          data-testid="sound-btn"
          aria-pressed={soundOn}
          aria-label={soundOn ? t.soundOn : t.soundOff}
          onClick={() => {
            if (soundOn) {
              stopMusic();
              setSoundOn(false);
              setMusicOn(false);
              userMutedRef.current = true;
              showHint(t.bgmOff);
            } else {
              startMusic();
              setSoundOn(true);
              setMusicOn(true);
              userMutedRef.current = false;
              showHint(t.bgmOn);
            }
          }}
        >
          <span className="icon"><IconSpeaker muted={!soundOn} /></span>
          <span className="label">{soundOn ? t.soundOn : t.soundOff}</span>
        </button>

        <button
          type="button"
          className="top-round"
          data-testid="replay-btn"
          aria-label={t.replay}
          onClick={() => {
            setPanel(null);
            setConfirmState(null);
            setAiCardOpen(false);
            setAiCancelOpen(false);
            setSceneMenuOpen(false);
            setIntroMode('replay');
            setIntroOpen(true);
          }}
        >
          <span className="icon"><IconReplay /></span>
          <span className="label">{t.replay}</span>
        </button>

        <button
          type="button"
          className="top-round"
          data-testid="help-btn"
          aria-label={t.help}
          onClick={() => openPanel('help')}
        >
          <span className="icon"><IconHelp /></span>
          <span className="label">{t.help}</span>
        </button>

        <button
          type="button"
          className="top-round"
          data-testid="shop-btn"
          aria-label={t.shop}
          onClick={() => openPanel('shop')}
        >
          <span className="icon"><IconBag /></span>
          <span className="label">{t.shop}</span>
        </button>

        {engineerMode && (
        <button
          type="button"
          className="top-round"
          data-testid="engineer-btn"
          aria-label={t.engineer}
          onClick={() => openPanel('engineer')}
        >
          <span className="icon"><IconTerminal /></span>
          <span className="sr-only">&lt;/&gt;</span>
          <span className="label">{t.engineer}</span>
        </button>
        )}

        <button
          type="button"
          className="top-round"
          data-testid="settings-btn"
          aria-label={t.settings}
          onClick={() => openPanel('settings')}
        >
          <span className="icon"><IconGear /></span>
          <span className="label">{t.settings}</span>
        </button>
      </div>

      <button
        type="button"
        className="task-card"
        data-testid="task-card"
        aria-label={t.taskTitle}
        onClick={() => openPanel('task')}
      >
        <div className="card-head">
          <div className="card-title-row">
            <span className="card-icon"><IconClipboard /></span>
            <span className="card-title" data-testid="task-label">{t.taskTitle}</span>
          </div>
          <span className="badge" data-testid="task-badge">{tasks.filter((x) => x.status !== '已完成' && x.status !== 'Done').length}</span>
        </div>
        <p className="card-body">{tasks.filter((x) => x.status !== '已完成' && x.status !== 'Done').length > 0 ? t.taskPending(tasks.filter((x) => x.status !== '已完成' && x.status !== 'Done').length) : tasks.length > 0 ? (lang === 'zh' ? '任務都完成了，點開可以清除' : 'All tasks done — open to clear') : t.taskEmpty}</p>
        <span className="card-link">{t.taskLink}</span>
      </button>

      <button
        type="button"
        className="shelf-card"
        data-testid="shelf-card"
        aria-label={t.shelfTitle}
        onClick={() => openPanel('shelf')}
      >
        <div className="card-head">
          <div className="card-title-row">
            <span className="card-icon"><IconGift /></span>
            <span className="card-title" data-testid="shelf-label">{t.shelfTitle}</span>
          </div>
          <span className="badge" data-testid="shelf-badge">0</span>
        </div>
        <p className="card-body">{t.shelfBody}</p>
        <span className="card-link">{t.shelfLink}</span>
      </button>

      <div className="scene-tabs-wrap">
        {sceneMenuOpen && (
          <div className="scene-menu" aria-label={lang === 'zh' ? '場景選單' : 'Scene menu'}>
            {SCENES.map((scene) => (
              <button
                key={scene}
                type="button"
                data-testid={`scene-tab-${scene}`}
                className={`scene-menu-btn ${selectedScene === scene ? 'active' : ''}`}
                aria-pressed={selectedScene === scene}
                aria-label={SCENE_NAME[lang][scene]}
                onClick={() => {
                  setSelectedScene(scene);
                  try { localStorage.setItem('kw_stage1_scene_v1', scene); } catch {}
                  setSceneMenuOpen(false);
                  showHint(T[lang].sceneSwitched(SCENE_NAME[lang][scene]));
                }}
              >
                {SCENE_NAME[lang][scene]}
              </button>
            ))}
          </div>
        )}
        <button
          type="button"
          className="scene-tabs"
          data-testid="scene-tabs"
          aria-label={`${SCENE_NAME[lang][selectedScene]}・${SCENE_LABELS[lang][selectedScene]} ${t.dayCount}`}
          aria-expanded={sceneMenuOpen}
          onClick={() => setSceneMenuOpen((v) => !v)}
        >
          <span className="tab-icon"><IconSunset /></span>
          <span className="tab-main">{daypartLabel}・{SCENE_NAME[lang][selectedScene]}</span>
          <span className="tab-day">{t.dayCount}</span>
          <span className="tab-arrow" aria-hidden="true">›</span>
        </button>
      </div>

      {showHistory && (
        <div ref={chatCardRef} className="chat-reply" data-testid="chat-history-card" aria-live="polite">
          <div className="chat-card-head">
            <span>{lang === 'zh' ? '訊息紀錄' : 'Messages'}</span>
            <button
              type="button"
              className="chat-clear-btn"
              data-testid="chat-clear-btn"
              onClick={() => {
                setMessages([]);
                try {
                  localStorage.setItem('kw_stage1_chat_history_v2', '[]');
                  localStorage.removeItem('kw_stage1_chat_history_v1');
                } catch {}
              }}
            >
              {lang === 'zh' ? '清除' : 'Clear'}
            </button>
          </div>
          {messages.length === 0 ? (
            <div className="chat-empty">{lang === 'zh' ? '還沒有訊息' : 'No messages yet'}</div>
          ) : (
            messages.map((msg, i) => (
              <div key={`${msg.role}-${i}`} className={`chat-msg ${msg.role}`}>
                {msg.text}
              </div>
            ))
          )}
          <div className="chat-busy" data-testid="chat-busy" hidden={!chatBusy}>{lang === 'zh' ? '小精靈思考中…' : 'Thinking…'}</div>
          {engineerMode && (
          <div className="engineer-stream" data-testid="engineer-stream">
            <div className="engineer-stream-head">{lang === 'zh' ? '工程師串流' : 'Engineer stream'}</div>
            {streamLines.length === 0 ? (
              <div className="engineer-stream-empty">{lang === 'zh' ? '尚無串流訊息，送出訊息或工程師指令後會即時顯示在這裡。' : 'No stream yet. Send a message or engineer command.'}</div>
            ) : streamLines.map((line, i) => (
              <div key={i} className="engineer-stream-line">{line}</div>
            ))}
          </div>
          )}
        </div>
      )}

      <div className="chat-bar">
        <div className="chat-mic" aria-hidden="true">
          <IconMic />
        </div>
        <button
          type="button"
          className="history-toggle"
          data-testid="history-toggle"
          aria-label={lang === 'zh' ? '顯示或隱藏訊息紀錄' : 'Toggle message history'}
          aria-expanded={showHistory}
          onClick={() => setShowHistory((v) => !v)}
        >
          <span aria-hidden="true">💬</span>
        </button>
        <input
          data-testid="chat-input"
          className="chat-input"
          type="text"
          placeholder={narrow ? (lang === 'zh' ? '說一句話…' : 'Say something…') : T[lang].placeholder}
          aria-label={t.saySomething}
          value={chatInput}
          onChange={(e) => setChatInput(e.target.value)}
          onFocus={() => { showAiToast(); }}
          onClick={() => { showAiToast(); }}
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
          aria-label={t.send}
          disabled={chatBusy}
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
            aria-label={panelTitle(panel, lang)}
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
                {panel === 'news' && (
                <div className="news-panel" data-testid="news-panel">
                  <div className="news-cats">
                    {NEWS_CATS.map((c) => (
                      <button key={c.id} type="button" className={`shop-cat-btn ${newsCatsOn[c.id] ? 'active' : ''}`} aria-pressed={newsCatsOn[c.id]} data-testid={`news-cat-${c.id}`} onClick={() => setNewsCatsOn((prev) => ({ ...prev, [c.id]: !prev[c.id] }))}>
                        {lang === 'zh' ? c.zh : c.en}
                      </button>
                    ))}
                    <button type="button" className="shop-cat-btn" data-testid="news-refresh" disabled={newsLoading} onClick={() => void loadNews()}>
                      {newsLoading ? (lang === 'zh' ? '讀取中…' : 'Loading…') : (lang === 'zh' ? '更新晨報' : 'Refresh')}
                    </button>
                  </div>
                  <p className="news-note">
                    {lang === 'zh'
                      ? '新聞會影響家裡的氛圍與小精靈的話題；每則都標來源與日期，讀不到就誠實顯示，不假造。'
                      : 'News shapes the home mood and elf topics. Every item shows source and date; nothing is fabricated.'}
                    {newsFetchedAt ? ` ${lang === 'zh' ? '更新於' : 'Updated'} ${newsFetchedAt}` : ''}
                  </p>
                  {newsLoading && <div className="simple-panel-text" data-testid="news-loading">{lang === 'zh' ? '小精靈正在讀今天的新聞…' : 'Reading today\'s news…'}</div>}
                  {!newsLoading && newsItems.length === 0 && (
                    <div className="simple-panel-text" data-testid="news-empty">{lang === 'zh' ? '目前讀不到新聞（來源忙碌或類別全關）。請稍後按「更新晨報」再試，我不會編造新聞給你。' : 'No news could be read right now. Please refresh later; I will not fabricate news.'}</div>
                  )}
                  <div className="news-list">
                    {newsItems.map((n, i) => (
                      <article key={`${n.url}-${i}`} className="news-item" data-testid="news-item">
                        <div className="news-item-cat">{lang === 'zh' ? NEWS_CATS.find((c) => c.id === n.cat)?.zh : NEWS_CATS.find((c) => c.id === n.cat)?.en}・{n.mood}</div>
                        <p className="news-item-title">{n.title}</p>
                        <p className="news-item-meta">{n.source}{n.date ? `・${n.date}` : ''}</p>
                        <div className="news-item-actions">
                          {n.url && <a href={n.url} target="_blank" rel="noreferrer">{lang === 'zh' ? '看原文' : 'Source'}</a>}
                          <button type="button" onClick={() => { closePanel(); showBubble(lang === 'zh' ? `我看到一則新聞：「${n.title.slice(0, 60)}」想跟我聊聊嗎？` : `I saw a headline: "${n.title.slice(0, 60)}" Want to talk about it?`, '', 20000); }}>
                            {lang === 'zh' ? '跟小精靈聊這則' : 'Chat about this'}
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              )}

              {panel === 'task' && (
                  <div className="panel-title-icon" aria-hidden="true"><IconClipboard /></div>
                )}
                {panel === 'shelf' && (
                  <div className="panel-title-icon" aria-hidden="true"><IconGift /></div>
                )}
                <div>
                  <h2 className="panel-title">{panelTitle(panel, lang)}</h2>
                  <p className="panel-sub">{panelSub(panel, lang)}</p>
                </div>
              </div>
              <button type="button" className="panel-close" aria-label={t.close} onClick={closePanel}>
                <IconClose />
              </button>
            </div>

            <div className="panel-body">
              {panel === 'shop' && (
                <>
                  <div className="shop-cats" aria-label={lang === 'zh' ? '商品分類' : 'Categories'}>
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
                        {t.shopCats[cat]}
                      </button>
                    ))}
                  </div>

                  <div className="shop-grid">
                    {filteredItems.map((item) => {
                      const bought = purchased.includes(item.name);
                      const displayName = lang === 'en' ? item.nameEn : item.name;
                      return (
                        <article className="shop-card" key={item.name} data-testid={`shop-item-${item.name}`} data-cat={item.cat}>
                          <div className="shop-thumb">
                            <img src={`${BASE}/assets/shop/${item.img}`} alt={displayName} />
                          </div>
                          <div className="shop-name">{displayName}</div>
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
                            {bought ? t.owned : t.buy}
                          </button>
                        </article>
                      );
                    })}
                  </div>
                  {filteredItems.length === 0 && (
                    <div data-testid="shop-empty">{t.shopEmpty}</div>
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
                      <p className="setting-label">{t.settingAccountLabel}</p>
                      <p className="setting-desc">{t.settingAccountDesc}</p>
                    </div>
                    <div className="setting-link" data-testid="ai-connected">{linked ? (lang === 'zh' ? '已連結 ›' : 'Linked ›') : (lang === 'zh' ? '未連結 ›' : 'Not linked ›')}</div>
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
                      <p className="setting-label">{t.settingLanguageLabel}</p>
                      <p className="setting-desc">{t.settingLanguageDesc}</p>
                    </div>
                    <div className="setting-value">{lang === 'zh' ? '繁體中文' : 'English'}</div>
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
                      <p className="setting-label">{t.settingVolumeLabel}</p>
                      <p className="setting-desc">{t.settingVolumeDesc}</p>
                    </div>
                    <div className="setting-volume">
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={volume}
                        aria-label={t.settingVolumeLabel}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => {
                          const next = Number(e.target.value);
                          setVolume(next);
                          setSettingsFeedback(T[lang].feedbackVolume(next));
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
                      <p className="setting-label">{t.settingNotifyLabel}</p>
                      <p className="setting-desc">{t.settingNotifyDesc}</p>
                    </div>
                    <button
                      type="button"
                      className={`toggle ${notifyOn ? 'on' : ''}`}
                      aria-label={t.settingNotifyLabel}
                      aria-pressed={notifyOn}
                      onClick={(e) => {
                        e.stopPropagation();
                        const next = !notifyOn;
                        setNotifyOn(next);
                        setSettingsFeedback(next ? T[lang].feedbackNotifyOn : T[lang].feedbackNotifyOff);
                      }}
                    >
                      <span className="toggle-knob" />
                    </button>
                  </div>

                  <div className="setting-card setting-row" data-testid="setting-font-size">
                    <div>
                      <p className="setting-label">{lang === 'zh' ? '介面文字大小' : 'Text size'}</p>
                      <p className="setting-desc">{lang === 'zh' ? '調整泡泡、訊息與面板文字' : 'Bubble, message and panel text'}</p>
                    </div>
                    <div className="setting-volume">
                      <input type="range" min={90} max={130} step={5} value={fontScale} aria-label={lang === 'zh' ? '介面文字大小' : 'Text size'} onChange={(e) => setFontScale(Number(e.target.value))} />
                      <span className="setting-value" style={{ minWidth: 48, textAlign: 'right' }}>{fontScale}%</span>
                    </div>
                  </div>

                  <div className="setting-card setting-row" data-testid="setting-contrast">
                    <div>
                      <p className="setting-label">{lang === 'zh' ? '高對比' : 'High contrast'}</p>
                      <p className="setting-desc">{lang === 'zh' ? '文字與邊框更清楚' : 'Clearer text and borders'}</p>
                    </div>
                    <button type="button" className={`toggle ${highContrast ? 'on' : ''}`} aria-label={lang === 'zh' ? '高對比' : 'High contrast'} aria-pressed={highContrast} onClick={() => setHighContrast((v) => !v)}>
                      <span className="toggle-knob" />
                    </button>
                  </div>

                  <div className="setting-card setting-row" data-testid="setting-reduce-motion">
                    <div>
                      <p className="setting-label">{lang === 'zh' ? '減少動態' : 'Reduce motion'}</p>
                      <p className="setting-desc">{lang === 'zh' ? '小精靈與介面動畫變安靜' : 'Calmer elf and UI animation'}</p>
                    </div>
                    <button type="button" className={`toggle ${reduceMotion ? 'on' : ''}`} aria-label={lang === 'zh' ? '減少動態' : 'Reduce motion'} aria-pressed={reduceMotion} onClick={() => setReduceMotion((v) => !v)}>
                      <span className="toggle-knob" />
                    </button>
                  </div>

                  <div className="setting-card setting-row" data-testid="setting-engineer-mode">
                    <div>
                      <p className="setting-label">{lang === 'zh' ? '工程師模式' : 'Engineer mode'}</p>
                      <p className="setting-desc">{lang === 'zh' ? '關閉後隱藏工程師按鈕與指令串流紀錄' : 'Hide engineer button and command stream'}</p>
                    </div>
                    <button type="button" className={`toggle ${engineerMode ? 'on' : ''}`} data-testid="engineer-mode-toggle" aria-label={lang === 'zh' ? '工程師模式' : 'Engineer mode'} aria-pressed={engineerMode} onClick={() => { setEngineerMode((v) => !v); if (engineerMode && panel === 'engineer') setPanel(null); }}>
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
                      <p className="setting-label">{t.settingBackupLabel}</p>
                      <p className="setting-desc">{t.settingBackupDesc}</p>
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
                      <p className="setting-label">{t.settingDeleteLabel}</p>
                      <p className="setting-desc">{t.settingDeleteDesc}</p>
                    </div>
                    <div className="setting-value">›</div>
                  </div>

                  <div className="settings-feedback" data-testid="settings-feedback" aria-live="polite">{settingsFeedback}</div>

                  <div className="panel-actions">
                    <button type="button" className="btn-secondary" onClick={closePanel}>{t.close}</button>
                  </div>
                  <div className="panel-footnote">{t.version}</div>
                </div>
              )}

              {panel === 'help' && (
                <div className="help-list">
                  {t.helpItems.map((item) => (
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
                  <div className="engineer-grid" data-testid="free-models">
                    {FREE_MODELS.map((m, i) => (
                      <div className="model-card" key={m}>
                        <div className="model-top">
                          <p className="model-name">{m}</p>
                          <span className="model-status blue">{lang === 'zh' ? `免費・優先 ${i + 1}` : `Free · #${i + 1}`}</span>
                        </div>
                        <div className="model-meta">{lang === 'zh' ? 'OpenRouter 免費模型，輪替/備援，絕不用付費模型' : 'OpenRouter free model, rotation/fallback, never paid'}</div>
                      </div>
                    ))}
                    <div className="model-card">
                      <div className="model-top">
                        <p className="model-name">{lang === 'zh' ? '免費示範 AI' : 'Free demo AI'}</p>
                        <span className="model-status green">{linked ? (lang === 'zh' ? '備援' : 'Fallback') : (lang === 'zh' ? '未連結時使用' : 'When unlinked')}</span>
                      </div>
                      <div className="model-meta">{lang === 'zh' ? '未連結 OpenRouter 時的真 AI 示範，額度有限' : 'Real-AI demo when OpenRouter is unlinked, limited quota'}</div>
                    </div>
                  </div>

                  <div className="engineer-section">
                    <p className="engineer-section-title">{t.dispatchTitle}</p>
                    <div className="dispatch-grid">
                      <div className="dispatch-item"><strong>{linked ? (lang === 'zh' ? 'OpenRouter 已連結・前三免費模型輪替' : 'OpenRouter linked · top-3 free rotation') : (lang === 'zh' ? 'OpenRouter 未連結・免費示範 AI' : 'OpenRouter unlinked · free demo AI')}</strong></div>
                      <div className="dispatch-item">{lang === 'zh' ? '失敗自動重試並備援下一個免費模型' : 'Auto retry and fallback to next free model'}</div>
                      <div className="dispatch-item">{lang === 'zh' ? '費用：免費模型，不花錢' : 'Cost: free models only'}</div>
                      <div className="dispatch-item">{lang === 'zh' ? '完整派工/評分/成品流程為後續階段' : 'Full dispatch/scoring pipeline is a later stage'}</div>
                    </div>
                  </div>

                  <div className="engineer-section">
                    <p className="engineer-section-title">{t.commandTitle}</p>
                    <div className="engineer-input-row">
                      <input
                        className="engineer-input"
                        type="text"
                        placeholder={t.commandPlaceholder}
                        aria-label={t.commandAria}
                        value={engineerInput}
                        onChange={(e) => setEngineerInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            sendEngineer();
                          }
                        }}
                      />
                      <button type="button" className="engineer-send" aria-label={t.sendCommand} onClick={sendEngineer}>
                        <IconSend />
                      </button>
                    </div>
                    <div className="engineer-toggles">
                      <label className="engineer-toggle-row">
                        <button
                          type="button"
                          className={`toggle ${allowTools ? 'on' : ''}`}
                          aria-label={t.allowTools}
                          aria-pressed={allowTools}
                          onClick={() => setAllowTools((v) => !v)}
                        >
                          <span className="toggle-knob" />
                        </button>
                        <span>{t.allowTools}</span>
                      </label>
                      <label className="engineer-toggle-row">
                        <button
                          type="button"
                          className={`toggle ${autoRetry ? 'on' : ''}`}
                          aria-label={t.autoRetry}
                          aria-pressed={autoRetry}
                          onClick={() => setAutoRetry((v) => !v)}
                        >
                          <span className="toggle-knob" />
                        </button>
                        <span>{t.autoRetry}</span>
                      </label>
                    </div>
                  </div>

                  <div className="engineer-section">
                    <div className="log-head">
                      <p className="engineer-section-title" style={{ margin: 0 }}>{t.logTitle}</p>
                      <span className="log-time">{t.logTime}</span>
                    </div>
                    <div className="log-list" data-testid="engineer-log-list">
                      {streamLines.length === 0 ? (
                        <div className="log-line">{lang === 'zh' ? '尚無串流，送出指令後即時顯示。' : 'No stream yet. Send a command.'}</div>
                      ) : streamLines.map((line, i) => (
                        <div className="log-line" key={i}>{line}</div>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {panel === 'task' && (
                tasks.length === 0 ? (
                  <div className="simple-panel-text">{t.taskEmpty}</div>
                ) : (
                  <>
                    <div className="task-panel-head">
                      <span>{t.taskPending(tasks.length)}</span>
                      <button
                        type="button"
                        className="chat-clear-btn"
                        data-testid="task-clear-btn"
                        onClick={() => setConfirmState({ type: 'clearTasks' })}
                      >
                        {lang === 'zh' ? '清除' : 'Clear'}
                      </button>
                    </div>
                    <ul data-testid="task-list" className="task-list">
                      {tasks.map((task) => (
                        <li key={task.id} data-testid="task-item" className="task-item">
                          <div className="task-item-main">
                          <span className="task-item-title">{task.title}</span>
                          <span className="task-item-status">{task.status}</span>
                          <button
                            type="button"
                            className="task-delete-btn"
                            data-testid="task-delete-btn"
                            aria-label={lang === 'zh' ? `刪除任務：${task.title}` : `Delete task: ${task.title}`}
                            onClick={() => {
                              setTasks((prev) => {
                                const next = prev.filter((x) => x.id !== task.id);
                                try { localStorage.setItem('kw_stage1_tasks_v1', JSON.stringify(next)); } catch {}
                                return next;
                              });
                            }}
                          >
                            ✕
                          </button>
                          </div>
                          {task.status !== '已完成' && task.status !== 'Done' && (
                            <div className="task-item-actions">
                              <button
                                type="button"
                                className="task-continue-btn"
                                data-testid="task-continue-btn"
                                disabled={chatBusy}
                                onClick={() => void continueTask(task)}
                              >
                                {lang === 'zh' ? '▶ 繼續' : '▶ Continue'}
                              </button>
                              <button
                                type="button"
                                className="task-done-btn"
                                data-testid="task-done-btn"
                                onClick={() => {
                                  updateTaskStatus(task.id, lang === 'zh' ? '已完成' : 'Done');
                                  showBubble(lang === 'zh' ? `完成了：「${task.title}」🎉` : `Done: "${task.title}" 🎉`, '', 8000);
                                }}
                              >
                                {lang === 'zh' ? '✓ 完成' : '✓ Done'}
                              </button>
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                  </>
                )
              )}

              {panel === 'shelf' && (
                <div className="simple-panel-text">{t.shelfBody}</div>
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
                  <div className="shop-note">{t.shopNote}</div>
                </div>
              </div>
            )}
          </section>
        </div>
      )}
      {aiCardOpen && !aiCancelOpen && (
        <div
          className="ai-card-overlay"
          data-testid="ai-connect-card"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setAiCardOpen(false);
              setAiCancelOpen(false);
              setConfirmState(null);
            }
          }}
        >
          <div className="ai-card">
            <h3>{lang === 'zh' ? '連結 OpenRouter AI 帳號' : 'Link OpenRouter AI Account'}</h3>
            <p className="ai-warning">{lang === 'zh' ? '未連結 OpenRouter 時使用免費示範 AI；連結 OpenRouter 後即可使用你的 AI 即時對話與額度。' : 'When OpenRouter is not linked, a free demo AI is used; link OpenRouter to use your own AI real-time chat and quota.'}</p>
            <p className="ai-privacy">{lang === 'zh' ? 'OpenRouter 註冊不涉及任何個人隱私的資安問題，請您安心註冊。' : 'OpenRouter signup does not involve any personal privacy or security issue — you can register with confidence.'}</p>
            <div className="or-shot">
              <img data-testid="openrouter-signup-shot" className="or-real-shot" src={`${BASE}/assets/openrouter-signup-real.png`} alt="OpenRouter 註冊頁面真實截圖" />
              <div className="or-indicator" data-testid="openrouter-authorize-hint" aria-hidden="true">{lang === 'zh' ? '⬇ 請點擊註冊/授權頁面右下方的「授權」按鈕' : '⬇ Click the bottom-right Authorize button on the sign-up page'}</div>
              <div className="or-pulse-ring" aria-hidden="true"></div>
            </div>
            <div className="ai-card-actions">
              <a
                data-testid="openrouter-signup-link"
                className="ai-card-link"
                href="https://openrouter.ai/auth"
                onClick={(e) => {
                  e.preventDefault();
                  void startOpenRouterOAuth();
                }}
              >
                {lang === 'zh' ? '前往 OpenRouter 註冊／授權' : 'Go to OpenRouter Sign Up / Authorize'}
              </a>
            </div>
            <button
              type="button"
              className="ai-card-close"
              data-testid="ai-card-close"
              aria-label="關閉"
              onClick={() => {
                setAiCancelOpen(true);
                setConfirmState(null);
              }}
            >×</button>
          </div>
        </div>
      )}
      {aiCancelOpen && (
        <div className="confirm-overlay" data-testid="ai-cancel-confirm" role="dialog" aria-modal="true" onClick={(e) => { if (e.target === e.currentTarget) setAiCancelOpen(false); }}>
          <div className="confirm-card">
            <h3>{linked ? (lang === 'zh' ? '取消連結確認' : 'Unlink Confirmation') : (lang === 'zh' ? '取消授權確認' : 'Cancel Authorization')}</h3>
            <p>{linked ? (lang === 'zh' ? '確定要取消連結 OpenRouter AI 帳號嗎？' : 'Unlink your OpenRouter AI account?') : (lang === 'zh' ? '確定要取消 OpenRouter 授權嗎？' : 'Cancel OpenRouter authorization?')}</p>
            <div className="confirm-actions">
              {linked && (
                <button
                  type="button"
                  className="confirm-cancel ai-reauth-btn"
                  data-testid="ai-reauth-btn"
                  onClick={() => {
                    setAiCancelOpen(false);
                    setAiCardOpen(false);
                    void startOpenRouterOAuth();
                  }}
                >
                  {lang === 'zh' ? '重新授權' : 'Re-authorize'}
                </button>
              )}
              <button type="button" className="confirm-cancel" data-testid="ai-cancel-keep" onClick={() => setAiCancelOpen(false)}>{lang === 'zh' ? '繼續' : 'Keep'}</button>
              <button
                type="button"
                className="confirm-ok"
                data-testid="ai-cancel-ok"
                onClick={() => {
                  setAiCancelOpen(false);
                  if (linked) {
                    setLinked(false);
                    clearOrKey();
                    setSettingsFeedback(T[lang].feedbackUnlinked);
                  } else {
                    setAiCardOpen(false);
                    try { sessionStorage.removeItem('kw_stage1_or_pkce_v1'); } catch {}
                    try { localStorage.removeItem('kw_stage1_or_pkce_v1'); } catch {}
                  }
                }}
              >
                {lang === 'zh' ? '確定取消' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
      {authCallbackPending && (
        <div className="confirm-overlay" data-testid="auth-callback-pending" role="status" aria-live="polite" style={{ zIndex: 160 }}>
          <div className="confirm-card">
            <h3>{lang === 'zh' ? '正在完成 OpenRouter 授權' : 'Completing OpenRouter authorization'}</h3>
            <p>{lang === 'zh' ? '已收到授權回傳，正在確認並保存連結，請稍候…' : 'Authorization callback received. Confirming and saving your link…'}</p>
          </div>
        </div>
      )}
      {confirmState && (
        <div
          className="confirm-overlay"
          data-testid="confirm-dialog"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfirmState(null);
          }}
        >
          <div className="confirm-card">
            <h3>{confirmState.type === 'buy' ? t.buyConfirmTitle : confirmState.type === 'clearTasks' ? (lang === 'zh' ? '清除全部任務？' : 'Clear all tasks?') : t.deleteConfirmTitle}</h3>
            <p>{confirmState.type === 'buy' ? t.buyConfirmBody(confirmState.displayName, confirmState.price) : confirmState.type === 'clearTasks' ? (lang === 'zh' ? `將清除 ${tasks.length} 個任務，無法復原。訊息紀錄不會受影響。` : `This clears ${tasks.length} task(s) and cannot be undone. Messages are kept.`) : t.deleteConfirmBody}</p>
            <div className="confirm-actions">
              <button type="button" className="confirm-cancel" data-testid="confirm-cancel" onClick={() => setConfirmState(null)}>{t.confirmCancel}</button>
              <button type="button" className="confirm-ok" data-testid="confirm-ok" onClick={confirmOk}>{t.confirmOk}</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
function panelTitle(panel: PanelName, lang: Lang): string {
  const t = T[lang];
  switch (panel) {
    case 'shop':
      return t.shopTitle;
    case 'settings':
      return t.settingsTitle;
    case 'help':
      return t.helpTitle;
    case 'engineer':
      return t.engineerTitle;
    case 'task':
      return t.taskTitle;
    case 'shelf':
      return t.shelfTitle;
    case 'news':
      return lang === 'zh' ? '小精靈晨報' : 'Morning News';
  }
}

function panelSub(panel: PanelName, lang: Lang): string {
  const t = T[lang];
  switch (panel) {
    case 'shop':
      return t.shopSub;
    case 'settings':
      return t.settingsSub;
    case 'help':
      return t.helpSub;
    case 'engineer':
      return t.engineerSub;
    case 'task':
      return t.taskSub;
    case 'shelf':
      return t.shelfSub;
    case 'news':
      return lang === 'zh' ? '全球新聞，同步影響這個家' : 'World news shaping this home';
  }
}
