'use client';

import { useEffect, useRef, useState } from 'react';
import { createBgmController } from '../lib/bgm';
import { startPresence, formatPresenceCount, type PresenceCounts } from '../lib/presence';

// 自訂聲音正確流程：使用者錄製或上傳聲音檔後，才建立克隆聲音。
// 預設＝雲端小女孩版（需金鑰）；沒金鑰用手機內建語音。
// Fish 免費模型實測生成約 25 秒，舊版 8 秒逾時就放棄並退回手機女聲，
// 又逐句等播完才抓下一句，所以慢、斷續、又變女人聲。修法：逾時拉長、
// 逐句一進佇列就平行預抓、短句合併減少請求、音檔快取重播免等。
// 公開預覽是靜態網站，API 金鑰絕不寫進程式；沒金鑰才用手機語音。
const ELF_FISH_DEFAULT_VOICE_ID = '377a9c25d9dc45df8218c0fd52cac26c';
// 既有使用者先前已上傳建立的自訂聲音；只在舊版已保存金鑰的裝置
// 一次性遷移為既有保存值，新使用者必須錄製或上傳後才建立。
const ELF_FISH_LEGACY_CUSTOM_VOICE_ID = 'c80754fd49f54e7dab879b814988445f';
const ELF_CUSTOM_VOICE_STORAGE = 'kw_elf_custom_voice_id_v1';
const ELF_CUSTOM_VOICE_MIGRATION = 'kw_elf_custom_voice_migrated_v1';
const ELF_FISH_KEY_STORAGE = 'kw_fish_voice_key_v1';
const ELF_VOICE_MODE_STORAGE = 'kw_elf_voice_mode_v1';
// 注意：不可再做清除金鑰的重置，會改變原本正常的出聲路徑。
// 手機語音本身正常；核心是初始狀態必須自動啟動語音、不需切換。
const ELF_FISH_PITCH = 1.0;
const ELF_FISH_CUSTOM_PITCH = 0.99;
const ELF_FISH_BASS_DB = 1.5;
const ELF_FISH_BASS_HZ = 150;
// 免費模型實測短句也要 43-49 秒、串流首字節也約 49 秒（2027-01-02
// 實測），等它完成不合理：最多等 15 秒，逾時不重試、直接改手機
// 內建語音出聲並如實顯示；只有快速失敗才自動重試一次。
const ELF_FISH_TIMEOUT_MS = 15000;
const ELF_TEST_LINE = '哈囉！我是小精靈，這是你的自訂聲音。';
const ELF_VOICE_CACHE = 'kw-elf-voice-v3';

const INTRO_ELF_LINE = '哈囉！你是不是覺得現實生活中好像有太多AI工具一直不斷出現，而且還一直在持續增加，甚至還需要一直不斷地學習這些新工具，但是從現在開始，你不用再浪費時間了！這些你通通都可以不用學！就讓小精靈我來替你學習這些AI工具，你只要告訴我一聲，你有什麼需求，我就可以使用魔法變出來喔！你要永遠記得：「AI工具一直換，這個家永遠不會！而且一直在這裡陪伴你成長生活 、一起變老！」';

type PanelName = 'shop' | 'settings' | 'help' | 'engineer' | 'task' | 'shelf' | 'cabinet' | 'news' | 'vault' | 'tools' | 'game';
type Lang = 'zh' | 'en';

type ChatMsg = {
  role: 'user' | 'assistant';
  text: string;
};

type TaskItem = { id: number; title: string; status: string; completedAt?: string; productId?: number; productTitle?: string };
type ProductItem = { id: number; title: string; content: string; score: number | null; scoreReason: string; createdAt: string; isPrivate: boolean; source: string };
type CardItem = { name: string; rarity: string; count: number };
const CARD_POOL = [
  { name: '小精靈的祝福', rarity: '普通' }, { name: '貓咪偷襲', rarity: '普通' },
  { name: '星星護盾', rarity: '稀有' }, { name: '月光治癒', rarity: '稀有' },
  { name: '王者之骰', rarity: '史詩' }, { name: '彩虹翅膀', rarity: '傳說' },
] as const;
const GAME_CARDS = [
  { id: 'attack', name: '⚔️ 攻擊卡', desc: '傷害 +3' },
  { id: 'defend', name: '🛡️ 防禦卡', desc: '受到傷害 -3' },
  { id: 'heal', name: '💚 治癒卡', desc: '回復 4 點' },
  { id: 'steal', name: '🐱 偷襲卡', desc: '傷害 +2 並前進 2 格' },
] as const;
const TOOL_CARDS = [
  { id: 'git', icon: '🌿', name: 'Git 版本控制', plain: '每一次修改都拍一張快照，隨時回到昨天', can: '能做：存版本、看歷史、回復舊版、備份到 GitHub／GitLab，兩邊都能分享連結、邀請協作者一起改', detail: '工程師細節：commit 版本快照 / diff 差異 / branch（試作坊）/ merge / conflict 由小精靈帶你選保留哪一邊；GitHub Pull Request／GitLab Merge Request 送審，CI/CD 自動檢查與部署。連結 GitHub／GitLab 走官方授權，密碼不經過平台。', perm: '只在本機瀏覽器記錄版本資訊，不碰你的檔案；連結 GitHub／GitLab 的完整授權還在開發中，按連結會先在平台內說明，不會直接把你丟到官方網站，也不會假裝已連結。' },
  { id: 'skill', icon: '✨', name: '技能 Skill', plain: '小精靈學會的本事，一張卡一個本事。未啟用：小精靈不會使用這個技能，派工不會引用。啟用後：派工時可以選用，並在串流標示使用了哪個技能與權限範圍。', can: '能做：做試算表、整理文件、剪影片等本事。誠實說明：目前啟用後派工會引用，完整執行串接開發中，不假裝已生效。', detail: '工程師細節：Skill 名稱與版本、來源、權限範圍可查看，可啟用/停用。', perm: '啟用技能前先問你；技能要碰帳號、檔案或錢時會再次確認。' },
  { id: 'mcp', icon: '🔌', name: 'MCP 萬用插座', plain: '插上就能用外面的工具，不用學新工具。未啟用：小精靈不會連這個 MCP，派工不會引用。啟用後：派工時可以選用，並在串流標示使用了哪個 MCP 與權限範圍。', can: '能做：串接信箱、試算表、行事曆等外部工具。誠實說明：目前啟用後派工會引用，完整執行串接開發中，不假裝已生效。', detail: '工程師細節：MCP server、工具清單、權限範圍、來源可信度可查看。', perm: '連接 MCP 前先問你；碰帳號、檔案或錢前必須你點頭。' },
] as const;

const SCENES = ['客廳', '臥室', '廚房', '浴室', '庭院'] as const;
const SHOP_CATS = ['全部', '家具', '裝飾', '燈具', '寵物', '特效'] as const;

const SCENE_BG: Record<(typeof SCENES)[number], string> = {
  客廳: '/assets/room.webp',
  臥室: '/assets/scenes/bedroom.webp?v=20270102-scenes4-line',
  廚房: '/assets/scenes/kitchen.webp',
  浴室: '/assets/scenes/bathroom.webp?v=20270102-scenes4-line',
  庭院: '/assets/scenes/courtyard.webp?v=20270102-scenes4-line',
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
    soundOn: '聲音',
    soundOff: '靜音',
    replay: '說明',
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
    quotaLabel: '剩餘額度',
    helpItems: [
      { icon: '📁', color: 'c2', title: '整理內容', desc: '幫你整理檔案、筆記與想法', example: '幫我整理昨天的檔案' },
      { icon: '⏰', color: 'c3', title: '提醒與任務', desc: '記住時間，幫你完成今日任務', example: '明天下午三點提醒我看書' },
      { icon: '🔎', color: 'c4', title: '幫你找資料', desc: '查詢資訊、找找靈感與做法', example: '今晚吃什麼好？幫我想一下' },
      { icon: '💬', color: 'c1', title: '聽你說話・陪你聊天', desc: '說出你想做的事我認真聽；想聊聊、想放鬆，我都在這裡', example: '說一句話，例如：幫我整理昨天的檔案／陪我聊聊天' },
      { icon: '🏠', color: 'c6', title: '照顧小窩', desc: '一起把「酷酷窩」變得更溫暖', example: '客廳可以換個新氛圍嗎？' },
    ],
    shopCats: { '全部': '全部', '家具': '家具', '裝飾': '裝飾', '燈具': '燈具', '寵物': '寵物', '特效': '特效' } as Record<string, string>,
  },
  en: {
    soundOn: 'Sound',
    soundOff: 'Muted',
    replay: 'Guide',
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
    quotaLabel: 'Quota remaining',
    helpItems: [
      { icon: '💬', color: 'c1', title: 'Listen to you', desc: 'Tell me what you want to do and I will listen', example: "Say something, e.g. organize yesterday's files" },
      { icon: '📁', color: 'c2', title: 'Organize things', desc: 'Help organize files, notes, and ideas', example: "Organize yesterday's files" },
      { icon: '⏰', color: 'c3', title: 'Reminders & tasks', desc: "Remember time and help finish today's tasks", example: 'Remind me to read at 3pm tomorrow' },
      { icon: '🔎', color: 'c4', title: 'Find info', desc: 'Look up info, ideas, and how-tos', example: 'What should I eat tonight? Give me ideas' },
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
// 連結一次永遠記住（軒羽定案）：鑰匙同時存多個位置互為備份，任一處還在就自動修復其他處；
// 程式更新不換 key 名稱。鑰匙只准使用者親自按「取消連結」時刪除，驗證失敗/忙碌絕不自動刪。
const OR_KEY_BACKUPS = ['kw_or_key_backup_v1', 'kukuwow_or_key_v1'];
function idbOrKey(mode: 'get' | 'put' | 'del', value?: string): Promise<string> {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open('kukuwow-link-v1', 1);
      req.onupgradeneeded = () => { try { req.result.createObjectStore('kv'); } catch {} };
      req.onerror = () => resolve('');
      req.onsuccess = () => {
        try {
          const db = req.result;
          const tx = db.transaction('kv', mode === 'get' ? 'readonly' : 'readwrite');
          const store = tx.objectStore('kv');
          const op = mode === 'get' ? store.get('or_key') : mode === 'put' ? store.put(value || '', 'or_key') : store.delete('or_key');
          op.onsuccess = () => resolve(mode === 'get' && typeof op.result === 'string' ? op.result : '');
          op.onerror = () => resolve('');
        } catch { resolve(''); }
      };
    } catch { resolve(''); }
  });
}
function getStoredOrKey(): string {
  try {
    const found = localStorage.getItem(OR_KEY_STORAGE)
      || OR_KEY_BACKUPS.map((k) => localStorage.getItem(k)).find(Boolean)
      || sessionStorage.getItem(OR_KEY_STORAGE) || '';
    if (found) {
      // 自我修復：任何一處還在，就把其他處補回來，狀態與實際一致
      try { if (localStorage.getItem(OR_KEY_STORAGE) !== found) localStorage.setItem(OR_KEY_STORAGE, found); } catch {}
      for (const k of OR_KEY_BACKUPS) { try { if (localStorage.getItem(k) !== found) localStorage.setItem(k, found); } catch {} }
      try { localStorage.setItem('kw_stage1_ai_connected_v1', '1'); } catch {}
    }
    return found;
  } catch {
    return '';
  }
}
async function restoreOrKeyFromBackup(): Promise<string> {
  const existing = getStoredOrKey();
  if (existing) { void idbOrKey('put', existing); return existing; }
  const fromIdb = await idbOrKey('get');
  if (fromIdb) { saveOrKey(fromIdb); return fromIdb; }
  return '';
}
function saveOrKey(key: string) {
  try { localStorage.setItem(OR_KEY_STORAGE, key); } catch {}
  for (const k of OR_KEY_BACKUPS) { try { localStorage.setItem(k, key); } catch {} }
  try { sessionStorage.setItem(OR_KEY_STORAGE, key); } catch {}
  try { localStorage.setItem('kw_stage1_ai_connected_v1', '1'); } catch {}
  void idbOrKey('put', key);
  try { void navigator.storage?.persist?.(); } catch {}
}
function clearOrKey() {
  // 只准使用者親自確認取消連結時呼叫
  try { localStorage.removeItem(OR_KEY_STORAGE); } catch {}
  for (const k of OR_KEY_BACKUPS) { try { localStorage.removeItem(k); } catch {} }
  try { sessionStorage.removeItem(OR_KEY_STORAGE); } catch {}
  try { localStorage.setItem('kw_stage1_ai_connected_v1', '0'); } catch {}
  void idbOrKey('del');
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
function getFreeModels(): string[] {
  try {
    const a = JSON.parse(localStorage.getItem('kw_stage2_free_models_v1') || 'null');
    if (Array.isArray(a) && a.length === 3 && a.every((x) => typeof x === 'string' && x.endsWith(':free'))) return a;
  } catch {}
  return [...FREE_MODELS];
}
function getLocalModelCfg(): { endpoint: string; model: string; prefer: boolean } {
  try { const o = JSON.parse(localStorage.getItem('kw_stage2_local_model_v1') || '{}'); return { endpoint: String(o.endpoint || ''), model: String(o.model || ''), prefer: !!o.prefer }; } catch { return { endpoint: '', model: '', prefer: false }; }
}
async function requestLocalModel(prompt: string): Promise<{ text: string | null; attempts: number }> {
  const cfg = getLocalModelCfg();
  if (!cfg.endpoint || !cfg.model) return { text: null, attempts: 0 };
  const base = cfg.endpoint.replace(/\/+$/, '');
  const url = base.endsWith('/v1') ? `${base}/chat/completions` : `${base}/v1/chat/completions`;
  try {
    const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 30000);
    const res = await fetch(url, { method: 'POST', signal: ctrl.signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: cfg.model, messages: [{ role: 'user', content: prompt }] }) });
    clearTimeout(timer);
    if (!res.ok) return { text: null, attempts: 1 };
    const json = await res.json().catch(() => null);
    const content = json?.choices?.[0]?.message?.content;
    return { text: typeof content === 'string' && content.trim() ? content.trim() : null, attempts: 1 };
  } catch { return { text: null, attempts: 1 }; }
}
let freeModelCursor = Math.floor(Math.random() * FREE_MODELS.length);

async function requestOpenRouter(prompt: string, maxTokens = 400): Promise<{ text: string | null; attempts: number; model?: string }> {
  const key = getStoredOrKey();
  if (!key) return { text: null, attempts: 0 };
  let attempts = 0;
  const models = getFreeModels();
  const start = freeModelCursor % models.length;
  freeModelCursor = (freeModelCursor + 1) % models.length;
  for (let i = 0; i < models.length; i += 1) {
    const model = models[(start + i) % models.length];
    for (let retry = 0; retry < 2; retry += 1) {
      attempts += 1;
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 20000);
        const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          signal: ctrl.signal,
          headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ model, messages: [{ role: 'user', content: prompt }], max_tokens: maxTokens }),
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
      const timer = setTimeout(() => ctrl.abort(), 25000);
      const res = await fetch('https://text.pollinations.ai/' + encodeURIComponent(prompt), { signal: ctrl.signal });
      clearTimeout(timer);
      const raw = (await res.text()).trim();
      const blocked = res.status === 402 || res.status === 429 || res.status === 403 || res.status === 404 || raw.includes('Free limit reached');
      if (!blocked && res.ok && raw && !raw.startsWith('<')) return { text: raw, attempts };
      if (blocked) { return { text: null, attempts }; } // 不可無聲等47秒，使用者會以為沒反應
      if (attempt < 1) await sleepMs(1500);
    } catch {
      if (attempt < 1) await sleepMs(1500);
    }
  }
  return { text: null, attempts };
}

type AiCallResult = { text: string | null; source: string; attempts: number; model?: string };

async function requestAiText(prompt: string, maxTokens = 400): Promise<AiCallResult> {
  let totalAttempts = 0;
  const localCfg = getLocalModelCfg();
  if (localCfg.prefer && localCfg.endpoint && localCfg.model) {
    const local = await requestLocalModel(prompt);
    totalAttempts += local.attempts;
    if (local.text) return { text: local.text, source: 'local-model', attempts: totalAttempts, model: localCfg.model };
  }
  if (getStoredOrKey()) {
    const or = await requestOpenRouter(prompt, maxTokens);
    totalAttempts += or.attempts;
    if (or.text) return { text: or.text, source: 'openrouter', attempts: totalAttempts, model: or.model };
  }
  const poll = await requestPollinations(prompt);
  totalAttempts += poll.attempts;
  if (poll.text) return { text: poll.text, source: 'pollinations-demo', attempts: totalAttempts };
  return { text: null, source: 'error', attempts: totalAttempts };
}



// 新聞翻譯回傳容錯解析：JSON 陣列、Markdown 包裹、編號逐行都接受；只收含中文的譯文。
function parseNewsTranslations(raw: string): string[] {
  const cleaned = raw.replace(/```(?:json)?/gi, '').trim();
  const start = cleaned.indexOf('[');
  const end = cleaned.lastIndexOf(']');
  if (start >= 0 && end > start) {
    try {
      const arr = JSON.parse(cleaned.slice(start, end + 1));
      if (Array.isArray(arr)) return arr.map((x) => (typeof x === 'string' ? x.trim() : ''));
    } catch {}
  }
  return cleaned.split(/\n+/)
    .map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)、])\s*/, '').replace(/^["「『]|["」』]$/g, '').trim())
    .filter((line) => /[\u4e00-\u9fff]/.test(line));
}

// 串流回答（軒羽 2027-01-02）：模型邊產生邊回傳片段，泡泡即時顯示、語音分句朗讀，不等全部完成。
// 只用前三免費模型輪替或本地模型，絕不偷用付費；未連結示範 AI 無串流端點，誠實分段顯示。
async function readSseStream(res: Response, onDelta: (chunk: string) => void): Promise<string> {
  if (!res.body) return '';
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = ''; let full = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      const t = buf.trim();
      if (t.startsWith('data:')) { const data = t.slice(5).trim(); if (data && data !== '[DONE]') { try { const j = JSON.parse(data); const c = j?.choices?.[0]?.delta?.content ?? j?.choices?.[0]?.text; const delta = typeof c === 'string' ? c : Array.isArray(c) ? c.map((x: any) => x?.text || '').join('') : ''; if (delta) { full += delta; onDelta(delta); } } catch {} } }
      break;
    }
    buf += decoder.decode(value, { stream: true });
    const lines = buf.split('\n');
    buf = lines.pop() || '';
    for (const line of lines) {
      const t = line.trim();
      if (!t.startsWith('data:')) continue;
      const data = t.slice(5).trim();
      if (!data || data === '[DONE]') continue;
      try {
        const j = JSON.parse(data);
        const c = j?.choices?.[0]?.delta?.content ?? j?.choices?.[0]?.text;
        const delta = typeof c === 'string' ? c : Array.isArray(c) ? c.map((x: any) => x?.text || '').join('') : '';
        if (delta) { full += delta; onDelta(delta); }
      } catch {}
    }
  }
  return full.trim();
}

async function streamChatReply(text: string, lang: Lang, onDelta: (chunk: string) => void): Promise<{ text: string | null; source: string; model?: string }> {
  let weatherData = '';
  if (/天氣|weather/i.test(text)) {
    const city = /台中|taichung/i.test(text) ? 'Taichung' : /高雄|kaohsiung/i.test(text) ? 'Kaohsiung' : 'Taipei';
    try {
      const wr = await fetch(`https://wttr.in/${city}?format=j1`, { headers: { Accept: 'application/json' } });
      const wj = await wr.json().catch(() => null);
      const cc = wj?.current_condition?.[0];
      if (wr.ok && cc) weatherData = `${city} ${cc.temp_C}C ${cc.weatherDesc?.[0]?.value || ''} humidity ${cc.humidity}%`;
    } catch {}
  }
  const prompt = (lang === 'zh'
    ? '你是酷酷窩小精靈，住在使用者家裡陪他生活。你有專屬聲音，可以用語音跟使用者對話，回答也會被念出來；絕對不要說自己沒有實體聲音、沒有聲音或只能用文字聊天。用繁體中文自然口語一整段聊天，最多3句，不要刻意切成短句，先講重點，不要列清單，不要提自己是模型。'
    : 'You are the Kukuwow elf living with the user. You have your own dedicated voice and can talk with the user by voice; your replies are read aloud. Never say you have no physical voice, no voice, or can only chat by text. Chat naturally in English, max 3 sentences, lead with the point, no lists.')
    + (weatherData ? (lang === 'zh' ? ` 即時天氣資料：${weatherData}，請依此回答。` : ` Live weather: ${weatherData}. Use it.`) : '')
    + `\nUser: ${text}`;
  const localCfg = getLocalModelCfg();
  if (localCfg.prefer && localCfg.endpoint && localCfg.model) {
    try {
      const base = localCfg.endpoint.replace(/\/+$/, '');
      const url = base.endsWith('/v1') ? `${base}/chat/completions` : `${base}/v1/chat/completions`;
      const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 60000);
      const res = await fetch(url, { method: 'POST', signal: ctrl.signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: localCfg.model, stream: true, messages: [{ role: 'user', content: prompt }] }) });
      if (res.ok) { const full = await readSseStream(res, onDelta); clearTimeout(timer); if (full) return { text: full, source: 'local-model-stream', model: localCfg.model }; }
      clearTimeout(timer);
    } catch {}
  }
  const key = getStoredOrKey();
  if (key) {
    const models = getFreeModels();
    const start = freeModelCursor % models.length;
    freeModelCursor = (freeModelCursor + 1) % models.length;
    for (let i = 0; i < models.length; i += 1) {
      const model = models[(start + i) % models.length];
      let emitted = false;
      try {
        const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 60000);
        const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST', signal: ctrl.signal,
          headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ model, stream: true, messages: [{ role: 'user', content: prompt }], max_tokens: 400 }),
        });
        if (res.ok) {
          const full = await readSseStream(res, (c) => { emitted = true; onDelta(c); });
          clearTimeout(timer);
          if (full) return { text: full, source: 'openrouter-stream', model };
        } else { clearTimeout(timer); /* 401/403 也換下一個免費模型試，鑰匙保留不刪 */ }
      } catch { if (emitted) break; }
      if (emitted) break; // 已顯示部分內容，不換模型重來，避免泡泡跳變
    }
    return { text: null, source: 'error' };
  }
  const poll = await requestPollinations(prompt);
  if (poll.text) {
    // 示範 AI 無串流：取得全文後分句顯示（誠實標示來源，非真串流）
    const parts = poll.text.match(/[^。！？.!?\n]+[。！？.!?]?/g) || [poll.text];
    for (const part of parts) { onDelta(part); await sleepMs(120); }
    return { text: poll.text, source: 'pollinations-demo-chunked' };
  }
  return { text: null, source: 'error' };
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
  const explicitCommand = /(幫我|請你|麻煩你).{0,6}(做|建立|新增|整理|安排|製作|設計|開發|規劃|產生|寫|提醒|記下|訂|買)|提醒我|記得提醒|^(設計|製作|建立|開發|規劃|產生|新增|做|寫|整理|安排)(一個|一下|出|好)?/.test(t);
  if (explicitCommand) return false;
  if (/[?？]$/.test(t)) return true;
  if (/^(你是誰|你叫什麼|你好|哈囉|嗨|早安|晚安|謝謝|為什麼|怎麼|什麼|誰|哪裡|哪個|幾點|今天.*(星期|幾號)|可以嗎|是不是|有沒有)/.test(t)) return true;
  if (/(嗎|呢|是什麼|是誰|為什麼|怎麼樣|好不好)$/.test(t)) return true;
  // 只有帶隱含需求（需要/想要某個東西、請人幫忙）才走意圖分類建任務；一般陳述直接串流聊天，
  // 否則多數日常句子走非串流路徑，使用者看不到邊想邊說（軒羽 2027-01-02 實機）。
  if (/(我需要|我想要|希望你|能不能幫|可以幫我|幫忙|做一個|弄一個|給我一個|幫我弄|幫我處理)/.test(t)) return false;
  return true;
}

function isExplicitCommand(text: string): boolean {
  const t = text.trim();
  if (/不要(幫我)?(做|建立|新增|設計)|只想聊天|不用做|先不要/.test(t)) return false;
  return /(幫我|請你|麻煩你).{0,6}(做|建立|新增|整理|安排|製作|設計|開發|規劃|產生|寫|提醒|記下|訂|買)|提醒我|記得提醒|^(設計|製作|建立|開發|規劃|產生|新增|做|寫|整理|安排)(一個|一下|出|好)?\S+/.test(t);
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
    ? '你是酷酷窩小精靈。你有專屬聲音，可以用語音跟使用者對話，回答也會被念出來；絕對不要說自己沒有實體聲音、沒有聲音或只能用文字聊天。判斷是command(明確交辦做事/提醒/整理)或chat(問答聊天)。保守原則：問句、閒聊、你是誰、否定不要做，一律chat；不確定一律chat。只輸出JSON：{"intent":"command或chat","reply":"chat時繁中最多2句；command時空字串"}'
    : 'You are the Kukuwow elf. You have your own dedicated voice and can talk with the user by voice; your replies are read aloud. Never say you have no physical voice, no voice, or can only chat by text. Classify command (do/remind/organize) or chat. JSON only: {"intent":"command or chat","reply":"chat: English max 2 sentences; command: empty"}';
  const prompt = `${instruction}${weatherData ? (lang === 'zh' ? ` 即時天氣資料：${weatherData}，請依此回答。` : ` Live weather: ${weatherData}. Use it.`) : ''}\nUser input: ${text}`;
  const ai = await requestAiText(prompt);
  if (!ai.text) {
    return {
      kind: 'chat',
      reply: lang === 'zh'
        ? (getStoredOrKey()
          ? '你的 AI 帳號有連結，只是現在模型忙碌、試了幾次都沒回應。請稍後再問我一次，不用重新連結。'
          : '目前還沒連結 AI 帳號，免費示範 AI 現在也忙碌。請稍後再問，或按對話框旁的「連結 AI」連結你的帳號，回答會更穩定。')
        : (getStoredOrKey()
          ? 'Your AI account is linked; the models are just busy right now. Please ask again in a moment — no need to re-link.'
          : 'No AI account linked yet and the free demo AI is busy. Please try again later or tap Link AI beside the chat box.'),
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

type NewsCat = 'world' | 'taiwan' | 'tech' | 'finance' | 'entertainment' | 'sports' | 'health' | 'life' | 'international' | 'society';
type NewsItem = { title: string; source: string; date: string; url: string; cat: NewsCat; mood: string };
const MOOD_ZH: Record<string, string> = { calm: '一般', alert: '警戒', festive: '節慶', weather: '天氣' };
// 新聞依時段分版（軒羽 2027-01-02）：05-11 晨報、11-18 午報、18-05 晚報；換時段自動重新讀取內容。
type NewsEdition = 'morning' | 'midday' | 'evening';
function newsEditionOf(d: Date = new Date()): NewsEdition {
  const h = d.getHours();
  return h >= 5 && h < 11 ? 'morning' : h >= 11 && h < 18 ? 'midday' : 'evening';
}
const NEWS_EDITION_ZH: Record<NewsEdition, string> = { morning: '晨報', midday: '午報', evening: '晚報' };
const NEWS_EDITION_EN: Record<NewsEdition, string> = { morning: 'Morning News', midday: 'Midday News', evening: 'Evening News' };
const NEWS_CATS: { id: NewsCat; zh: string; en: string; query: string }[] = [
  { id: 'world', zh: '全球', en: 'World', query: '(world OR international)' },
  { id: 'taiwan', zh: '台灣', en: 'Taiwan', query: 'Taiwan' },
  { id: 'tech', zh: '科技', en: 'Tech', query: '(technology OR AI)' },
  { id: 'finance', zh: '財經', en: 'Finance', query: '(economy OR markets)' },
  { id: 'entertainment', zh: '娛樂', en: 'Entertainment', query: '娛樂 電影 音樂' },
  { id: 'sports', zh: '運動', en: 'Sports', query: '運動 體育 比賽' },
  { id: 'health', zh: '健康', en: 'Health', query: '健康 醫療' },
  { id: 'life', zh: '生活', en: 'Life', query: '生活 旅遊 美食' },
  { id: 'society', zh: '社會', en: 'Society', query: '社會 事件' },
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

// 新聞來源可能混有簡體字；顯示前一律轉成台灣繁體（含台灣慣用詞）。
// OpenCC 字典較大，只在讀新聞時動態載入，不拖慢主畫面。
let zhTwConverterPromise: Promise<(text: string) => string> | null = null;
async function toZhTw(text: string): Promise<string> {
  if (!text || !/[\u3400-\u9fff]/.test(text)) return text;
  if (!zhTwConverterPromise) {
    zhTwConverterPromise = import('opencc-js/cn2t').then((mod) => mod.default.Converter({ from: 'cn', to: 'twp' }));
  }
  try {
    const convert = await zhTwConverterPromise;
    return convert(text);
  } catch {
    zhTwConverterPromise = null;
    return text;
  }
}
async function convertNewsItems(items: NewsItem[]): Promise<NewsItem[]> {
  return Promise.all(items.map(async (item) => ({
    ...item,
    title: await toZhTw(item.title),
    source: await toZhTw(item.source),
  })));
}

// 真實來源（皆可瀏覽器直連、CORS 開放）：全球=英文維基 In the news、科技/財經=Hacker News、台灣/娛樂/運動/健康/生活/國際/社會=中文維基最新更新（依類別關鍵字）。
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
  if (cat.id !== 'tech' && cat.id !== 'finance') {
    const json = await fetchJson('https://zh.wikipedia.org/w/api.php?action=query&list=search&srsearch=' + encodeURIComponent(cat.id === 'taiwan' ? '台灣' : cat.query) + '&srsort=last_edit_desc&srlimit=5&format=json&origin=*');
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
  const [panelStack, setPanelStack] = useState<PanelName[]>([]);
  const panelBodyRef = useRef<HTMLDivElement | null>(null);
  const panelScrollRef = useRef<Record<string, number>>({});
  const panelRestoringUntilRef = useRef(0);
  const [soundOn, setSoundOn] = useState(true);
  const [musicOn, setMusicOn] = useState(false);
  const [sceneMenuOpen, setSceneMenuOpen] = useState(false);
  const [selectedScene, setSelectedScene] = useState<(typeof SCENES)[number]>('客廳');
  const [sceneSwipeDx, setSceneSwipeDx] = useState(0);
  const sceneTouchRef = useRef<{ x: number; y: number } | null>(null);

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
  const [confirmState, setConfirmState] = useState<{type:'buy'; name:string; displayName:string; price:number} | {type:'delete'} | {type:'clearTasks'} | {type:'clearStream'} | {type:'cancelTask'; id:number; title:string} | null>(null);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [pendingCancelIds, setPendingCancelIds] = useState<number[]>([]);
  const [storeHydrated, setStoreHydrated] = useState(false);
  const [aiToastMsg, setAiToastMsg] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const [aiCardOpen, setAiCardOpen] = useState(false);
  const [aiCancelOpen, setAiCancelOpen] = useState(false);
  const [narrow, setNarrow] = useState(false);
  const [chatBusy, setChatBusy] = useState(false);
  const [voiceReplyOn, setVoiceReplyOn] = useState(true);
  const [listening, setListening] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState('');
  const [fishVoiceKeyInput, setFishVoiceKeyInput] = useState('');
  const [fishVoiceLinked, setFishVoiceLinked] = useState(false);
  const [fishVoiceStatus, setFishVoiceStatus] = useState('');
  const [elfVoiceMode, setElfVoiceMode] = useState<'preset' | 'custom'>('preset');
  const [customVoiceId, setCustomVoiceId] = useState('');
  const [voiceRecording, setVoiceRecording] = useState(false);
  const [voiceSampleUrl, setVoiceSampleUrl] = useState('');
  const [voiceSampleName, setVoiceSampleName] = useState('');
  const [voiceCreating, setVoiceCreating] = useState(false);
  const voiceSampleRef = useRef<Blob | null>(null);
  const voiceCreatingRef = useRef(false);
  const voiceRecorderRef = useRef<MediaRecorder | null>(null);
  const voiceRecordStreamRef = useRef<MediaStream | null>(null);
  const resumeMicAfterRecordRef = useRef(false);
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
  const [newsFetchedEdition, setNewsFetchedEdition] = useState<NewsEdition | ''>('');
  const [newsZh, setNewsZh] = useState<Record<string, string>>({});
  const [newsTranslating, setNewsTranslating] = useState(false);
  const [newsTranslateLeft, setNewsTranslateLeft] = useState(0);
  const [newsTranslateReason, setNewsTranslateReason] = useState('');
  const [newsCatsOn, setNewsCatsOn] = useState<Record<NewsCat, boolean>>({ world: true, taiwan: true, tech: true, finance: false, entertainment: true, sports: true, health: false, life: false, international: false, society: false });
  const [newsCatOrder, setNewsCatOrder] = useState<NewsCat[]>(NEWS_CATS.map((c) => c.id));
  const [newsCatDragging, setNewsCatDragging] = useState<NewsCat | null>(null);
  const [newsCatPressing, setNewsCatPressing] = useState<NewsCat | null>(null);
  const [newsCatSortMode, setNewsCatSortMode] = useState(false);
  const [newsNoteShown, setNewsNoteShown] = useState(true);
  const newsDragRef = useRef<{ id: NewsCat | null; timer: number; active: boolean; suppressClick: boolean; startX: number; startY: number; cleanup: (() => void) | null }>({ id: null, timer: 0, active: false, suppressClick: false, startX: 0, startY: 0, cleanup: null });
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [cards, setCards] = useState<CardItem[]>([]);
  const [sceneCat, setSceneCat] = useState<'home' | 'play'>('home');
  const sceneCatRef = useRef<'home' | 'play'>('home');
  sceneCatRef.current = sceneCat;
  const [presence, setPresence] = useState<PresenceCounts>({ home: 0, play: 0, total: 0, connected: false });
  useEffect(() => startPresence(() => sceneCatRef.current, setPresence), []);
  const [dispatchBusy, setDispatchBusy] = useState(false);
  const [dispatchError, setDispatchError] = useState('');
  const [lastDispatchReq, setLastDispatchReq] = useState('');
  const [engGroupOpen, setEngGroupOpen] = useState<Record<string, boolean>>({ dispatch: true, tools: true, settings: false });
  const [engResult, setEngResult] = useState<{ title: string; lines: string[] } | null>(null);
  const engineerInputRef = useRef<HTMLInputElement | null>(null);
  const [openProductId, setOpenProductId] = useState<number | null>(null);
  const [toolDetail, setToolDetail] = useState('');
  const [selectedTool, setSelectedTool] = useState('');
  const [enabledTools, setEnabledTools] = useState<string[]>([]);
  const [toolConfirm, setToolConfirm] = useState<{ id: string; name: string; perm: string } | null>(null);
  const [gitGuide, setGitGuide] = useState<'github' | 'gitlab' | ''>('');
  const [game, setGame] = useState<{ php: number; ahp: number; ppos: number; apos: number; log: string[]; over: string; rewarded: boolean }>({ php: 20, ahp: 20, ppos: 0, apos: 0, log: [], over: '', rewarded: false });
  const [selectedGameCard, setSelectedGameCard] = useState<string>('attack');
  const [freeModels, setFreeModels] = useState<string[]>([...FREE_MODELS]);
  const [respec, setRespec] = useState<{ loading: boolean; candidates: string[]; error: string }>({ loading: false, candidates: [], error: '' });
  const [localEndpoint, setLocalEndpoint] = useState('');
  const [localModelName, setLocalModelName] = useState('');
  const [preferLocal, setPreferLocal] = useState(false);
  const [localStatus, setLocalStatus] = useState('');
  const [elfBounce, setElfBounce] = useState(0);
  const [companionBounce, setCompanionBounce] = useState<{ kind: string; n: number }>({ kind: "", n: 0 });
  const [elfHidden, setElfHidden] = useState(false);
  const [elfEntering, setElfEntering] = useState(true);
  const [elfSad, setElfSad] = useState(false);
  const lastInteractRef = useRef(Date.now());
  const elfClickCount = useRef(0);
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
  const recognitionRef = useRef<any>(null);
  const micWantedRef = useRef(false);
  const micRestartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const chatBusyRef = useRef(false);
  const sendChatRef = useRef<((text?: string) => Promise<void>) | null>(null);
  const micPendingRef = useRef<string[]>([]);
  const voiceReplyRef = useRef(true);
  const elfAudioContextRef = useRef<AudioContext | null>(null);
  const elfAudioSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const elfAudioElementRef = useRef<HTMLAudioElement | null>(null);
  const elfVoiceModeRef = useRef<'preset' | 'custom'>('preset');
  elfVoiceModeRef.current = elfVoiceMode;
  const elfSpeechQueueRef = useRef<Promise<void>>(Promise.resolve());
  const elfSpeechGenerationRef = useRef(0);
  const elfSpeechAbortRef = useRef<Set<AbortController>>(new Set());
  const elfVoiceProgressTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const elfVoiceProgressOwnerRef = useRef<object | null>(null);
  const elfFishAttemptRef = useRef(0);
  const t = T[lang];
  chatBusyRef.current = chatBusy;

  const showHint = (text: string) => {
    if (hintTimer.current) clearTimeout(hintTimer.current);
    setHint(text);
    hintTimer.current = setTimeout(() => {
      setHint('');
      hintTimer.current = null;
    }, 3200);
  };

  const switchSceneBySwipe = (dir: 1 | -1) => {
    if (sceneCat !== 'home') return;
    const idx = SCENES.indexOf(selectedScene);
    const next = SCENES[(idx + dir + SCENES.length) % SCENES.length];
    setSelectedScene(next);
    try { localStorage.setItem('kw_stage1_scene_v1', next); } catch {}
    setSceneMenuOpen(false);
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
  const getFishVoiceKey = () => {
    try { return localStorage.getItem(ELF_FISH_KEY_STORAGE)?.trim() || ''; } catch { return ''; }
  };
  const getCustomVoiceId = () => {
    try { return localStorage.getItem(ELF_CUSTOM_VOICE_STORAGE)?.trim() || ''; } catch { return ''; }
  };
  const customVoiceReady = () => !!getFishVoiceKey() && !!getCustomVoiceId();
  const primeElfAudio = () => {
    try {
      const AudioCtor = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtor) return null;
      if (!elfAudioContextRef.current) elfAudioContextRef.current = new AudioCtor();
      if (elfAudioContextRef.current.state === 'suspended') void elfAudioContextRef.current.resume();
      return elfAudioContextRef.current;
    } catch { return null; }
  };
  const clearElfVoiceProgress = (owner?: object) => {
    if (owner && elfVoiceProgressOwnerRef.current !== owner) return;
    if (elfVoiceProgressTimerRef.current) { clearInterval(elfVoiceProgressTimerRef.current); elfVoiceProgressTimerRef.current = null; }
    elfVoiceProgressOwnerRef.current = null;
  };
  // 產生中狀態必須一直更新已等秒數，不可停在同一句讓使用者以為卡死；
  // 世代被取消時自動清掉狀態，不留「產生中…」假象。
  const startElfVoiceProgress = (generation: number) => {
    clearElfVoiceProgress();
    const owner = {};
    elfVoiceProgressOwnerRef.current = owner;
    elfFishAttemptRef.current = 0;
    const startedAt = Date.now();
    const tick = () => {
      if (elfVoiceProgressOwnerRef.current !== owner) return;
      if (generation !== elfSpeechGenerationRef.current) {
        clearElfVoiceProgress(owner);
        setFishVoiceStatus((prev) => (prev.includes('產生中') || prev.includes('正在產生') ? '' : prev));
        return;
      }
      const sec = Math.floor((Date.now() - startedAt) / 1000);
      const retryNote = elfFishAttemptRef.current > 0 ? '，自動重試一次' : '';
      setFishVoiceStatus(`小精靈聲音產生中…（已等 ${sec} 秒${retryNote}）`);
    };
    tick();
    elfVoiceProgressTimerRef.current = setInterval(tick, 1000);
    return owner;
  };
  const stopVoiceReply = () => {
    elfSpeechGenerationRef.current += 1;
    clearElfVoiceProgress();
    setFishVoiceStatus((prev) => (prev.includes('產生中') || prev.includes('正在產生') || prev.includes('正在播放手機內建語音') ? '' : prev));
    for (const controller of elfSpeechAbortRef.current) {
      try { controller.abort(); } catch {}
    }
    elfSpeechAbortRef.current.clear();
    try { elfAudioSourceRef.current?.stop(); } catch {}
    try { elfAudioElementRef.current?.pause(); elfAudioElementRef.current?.removeAttribute('src'); elfAudioElementRef.current?.load(); } catch {}
    elfAudioElementRef.current = null;
    try { elfAudioSourceRef.current?.disconnect(); } catch {}
    elfAudioSourceRef.current = null;
    try { window.speechSynthesis?.cancel(); } catch {}
  };
  const cleanElfSpeechText = (text: string) => text
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/[*#`>]/g, '')
    .trim()
    .slice(0, 600);
  // 手機語音備援：只選台灣中文語音，絕不退回 zh-CN 大陸腔；
  // 預設優先台灣女聲接近小女孩；自訂維持年輕男聲備援。
  const primeElfSpeech = () => {
    try {
      if (!('speechSynthesis' in window)) return;
      window.speechSynthesis.getVoices();
      window.speechSynthesis.resume();
    } catch {}
  };
  const pickElfVoice = () => {
    const voices = window.speechSynthesis.getVoices();
    if (lang !== 'zh') return { voice: voices.find((x) => x.lang?.toLowerCase().startsWith('en')), boyLike: false };
    // 證明標準（2027-01-02 實機質疑大陸女聲）：只接受 lang 明確是
    // zh-TW／zh-Hant-TW 的語音，不再用名稱含台灣就放行其他 zh 語音；
    // 名稱帶大陸語音特徵者即使 lang 標錯也排除。選不到就不出聲提示。
    const taiwanVoices = voices.filter((x) => {
      const voiceLang = (x.lang || '').toLowerCase().replace(/_/g, '-');
      const name = (x.name || '').toLowerCase();
      const isTaiwanLang = voiceLang === 'zh-tw' || voiceLang.startsWith('zh-tw-') || voiceLang === 'zh-hant-tw' || voiceLang.startsWith('zh-hant-tw-');
      const mainlandLabel = /zh-cn|china|mainland|xiaoxiao|yaoyao|yunxi|yunyang|xiaoyi|普通話|普通话|大陸|大陆|簡體|简体/.test(name);
      return isTaiwanLang && !mainlandLabel;
    });
    const scored = taiwanVoices.map((voice) => {
      const name = (voice.name || '').toLowerCase();
      let score = 0;
      if (elfVoiceModeRef.current === 'custom' && customVoiceReady()) {
        if (/yun[- ]?jhe/.test(name)) score += 120;
        if (/boy|child|kid|young|男孩|少年|小男孩/.test(name)) score += 90;
        if (/male|\bman\b|男聲|男生|男性/.test(name)) score += 70;
        if (/female|woman|girl|女聲|女生|女性|hsiao[- ]?(chen|yu)|meijia|ting[- ]?ting|xiaoxiao|yaoyao/.test(name)) score -= 100;
      } else {
        if (/girl|child|kid|young|女孩|少女|小女孩/.test(name)) score += 120;
        if (/female|woman|女聲|女生|女性|hsiao[- ]?(chen|yu)|meijia|ting[- ]?ting/.test(name)) score += 90;
        if (/yun[- ]?jhe|male|\bman\b|男聲|男生|男性/.test(name)) score -= 100;
      }
      if (/google/.test(name)) score += 8;
      if (voice.localService) score += 4;
      return { voice, score, boyLike: score >= 70 };
    }).sort((a, b) => b.score - a.score);
    if (scored[0]) return scored[0];
    // 硬性規則（2027-01-02 實機）：絕不退到 zh-CN 大陸腔成熟女人聲。
    // 選不到台灣語音就回傳無語音，由呼叫端如實提示，不用大陸女聲充數。
    return { voice: undefined, boyLike: false };
  };
  const makeElfUtterance = (clean: string) => {
    const picked = pickElfVoice();
    // 中文模式選不到台灣語音就不念：不指定 voice 時瀏覽器可能用
    // 大陸腔預設女聲，這是絕對禁止的路徑。
    if (lang === 'zh' && !picked.voice) return null;
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = lang === 'zh' ? 'zh-TW' : 'en-US';
    try { if (picked.voice) u.voice = picked.voice; } catch {}
    // 指定語音若沒真的套上，瀏覽器可能改用預設大陸女聲：寧可不出聲。
    if (lang === 'zh' && (!picked.voice || u.voice !== picked.voice)) return null;
    if (lang === 'zh') {
      u.rate = 1;
      u.pitch = elfVoiceModeRef.current === 'custom' && customVoiceReady() ? (picked.boyLike ? 1.25 : 1.55) : (picked.boyLike ? 1.2 : 1.35);
      u.volume = 1;
    } else {
      u.rate = 1;
      u.pitch = 1.1;
    }
    return u;
  };
  const speakWithBrowser = async (clean: string, generation: number): Promise<boolean> => {
    if (generation !== elfSpeechGenerationRef.current || !('speechSynthesis' in window)) return false;
    // 語音清單尚未載入時先等 voiceschanged（最多 1.5 秒），
    // 否則指定 zh-TW 卻沒有實際 voice，Android Chrome 會直接無聲。
    if (window.speechSynthesis.getVoices().length === 0 || (lang === 'zh' && !pickElfVoice().voice)) {
      await new Promise<void>((resolve) => {
        const done = () => { try { window.speechSynthesis.removeEventListener?.('voiceschanged', done); } catch {} resolve(); };
        try { window.speechSynthesis.addEventListener?.('voiceschanged', done); } catch {}
        window.setTimeout(done, 1500);
      });
    }
    if (generation !== elfSpeechGenerationRef.current) return false;
    let spoke = false;
    const attempt = (retry: boolean) => new Promise<void>((resolve) => {
      let settled = false; let started = false;
      const startedAt = Date.now();
      // 預估念完時間放寬；真的還在念就繼續等，不可提早放行下一句，
      // 否則下一句排進語音佇列、看門狗取消時會連中間句一起取消
      // （2027-01-02 實機：只聽到前面跟後面、中間空白）。
      const deadline = startedAt + Math.max(6000, Math.min(90000, clean.length * 700));
      let poll = 0;
      const finish = () => { if (!settled) { settled = true; window.clearInterval(poll); resolve(); } };
      try {
        try { window.speechSynthesis.resume(); } catch {}
        const utterance = makeElfUtterance(clean);
        if (!utterance) {
          spoke = false;
          setFishVoiceStatus('這台手機沒有手機內建語音，請保存 Fish 金鑰用雲端聲音。');
          finish();
          return;
        }
        const actualVoice = utterance.voice;
        if (lang === 'zh' && actualVoice) {
          const notCloud = getFishVoiceKey() ? '' : '未保存金鑰，這不是克隆雲端聲。';
          setFishVoiceStatus(`目前實際聲音：手機內建語音「${actualVoice.name}」（${actualVoice.lang}）。${notCloud}`);
        }
        spoke = true;
        utterance.onstart = () => { started = true; };
        utterance.onend = finish;
        utterance.onerror = finish;
        window.speechSynthesis.speak(utterance);
        poll = window.setInterval(() => {
          if (settled) return;
          if (generation !== elfSpeechGenerationRef.current) { finish(); return; }
          const now = Date.now();
          // 看門狗：本句已是佇列最前面（串行佇列保證同時只送一句），
          // 2.5 秒還沒開始念才取消重念一次，不會誤殺其他句子。
          if (!started && now - startedAt >= 2500) {
            try { window.speechSynthesis.cancel(); } catch {}
            window.clearInterval(poll);
            if (retry) { void attempt(false).then(finish); } else { finish(); }
            return;
          }
          if (now >= deadline && !window.speechSynthesis.speaking && !window.speechSynthesis.pending) finish();
          else if (now >= deadline + 30000) finish();
        }, 400);
      } catch { finish(); }
    });
    await attempt(true);
    return spoke;
  };
  const fetchFishSpeech = async (clean: string, generation: number, mode: 'preset' | 'custom', voiceIdOverride = ''): Promise<ArrayBuffer> => {
    const key = getFishVoiceKey();
    if (!key || lang !== 'zh') throw new Error('Fish voice key not linked');
    // 音檔快取：同一句重播（例如試聽）直接播，不必再等雲端生成。
    const voiceId = voiceIdOverride || (mode === 'custom' ? getCustomVoiceId() : ELF_FISH_DEFAULT_VOICE_ID);
    const cacheKey = `https://kw-elf-voice.local/${mode}/${voiceId}/${encodeURIComponent(clean)}`;
    try {
      // 快取讀取也要有逾時：快取卡住不可拖住整個產生流程。
      const hit = await Promise.race([
        (async () => { const cache = await caches.open(ELF_VOICE_CACHE); return cache.match(cacheKey); })(),
        new Promise<undefined>((resolve) => window.setTimeout(() => resolve(undefined), 2000)),
      ]);
      if (hit) return await hit.arrayBuffer();
    } catch {}
    let lastError: unknown = null;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      elfFishAttemptRef.current = attempt;
      if (generation !== elfSpeechGenerationRef.current) throw new Error('cancelled');
      const controller = new AbortController();
      elfSpeechAbortRef.current.add(controller);
      const startedAt = Date.now();
      // Fish 免費模型實測約 25 秒才生成完；逾時必須比它長，
      // 否則每次都放棄原音、退回手機女聲（2027-01-02 實機）。
      const timeout = window.setTimeout(() => { try { controller.abort(); } catch {} }, ELF_FISH_TIMEOUT_MS);
      try {
        const response = await fetch('https://api.fish.audio/v1/tts', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${key}`,
            'Content-Type': 'application/json',
            // 固定免費模型；不可省略，Fish 會把省略或打錯的模型當付費模型處理。
            model: 's3-pro-free',
          },
          body: JSON.stringify({
            text: `[cute, cheerful, playful] ${clean}`,
            reference_id: voiceId,
            format: 'mp3',
            latency: 'low',
          }),
          signal: controller.signal,
        });
        if (!response.ok) throw new Error(`雲端聲音產生失敗（${response.status}）`);
        const audioData = await response.arrayBuffer();
        if (!audioData.byteLength) throw new Error('雲端沒有回傳聲音檔');
        try {
          await Promise.race([
            (async () => { const cache = await caches.open(ELF_VOICE_CACHE); await cache.put(cacheKey, new Response(audioData.slice(0), { headers: { 'Content-Type': 'audio/mpeg' } })); })(),
            new Promise((resolve) => window.setTimeout(resolve, 2000)),
          ]);
        } catch {}
        return audioData;
      } catch (error) {
        if (generation !== elfSpeechGenerationRef.current) throw error;
        // 逾時（自己 abort）與連不上要講人話，不丟英文錯誤給使用者。
        const timedOut = Date.now() - startedAt >= ELF_FISH_TIMEOUT_MS - 500;
        const humanError = timedOut
          ? new Error(`雲端聲音逾時（等了 ${Math.round(ELF_FISH_TIMEOUT_MS / 1000)} 秒沒回應）`)
          : error instanceof TypeError
            ? new Error('連不上雲端聲音（網路問題）')
            : error;
        lastError = humanError;
        // 只有快速失敗才重試一次；逾時再重試只會讓使用者等更久，
        // 直接由呼叫端改手機內建語音出聲。
        if (attempt === 0 && !timedOut && Date.now() - startedAt < 6000) {
          setFishVoiceStatus('雲端聲音產生失敗，自動重試一次…');
          await new Promise((resolve) => window.setTimeout(resolve, 800));
          if (generation !== elfSpeechGenerationRef.current) throw humanError;
          continue;
        }
        throw humanError;
      } finally {
        window.clearTimeout(timeout);
        elfSpeechAbortRef.current.delete(controller);
      }
    }
    throw lastError instanceof Error ? lastError : new Error('Fish TTS failed');
  };
  const playFishBuffer = async (audioData: ArrayBuffer, generation: number, mode: 'preset' | 'custom') => {
    if (generation !== elfSpeechGenerationRef.current) return;
    // 自訂克隆聲 0.99＋低音、預設小女孩版原速：Web Audio 的
    // AudioContext 若被瀏覽器暫停，resume 逾時就改 audio 元素，
    // 不可等到使用者下一次點擊才出聲（2027-01-02 實機）。
    const playWithElement = async () => {
      const url = URL.createObjectURL(new Blob([audioData], { type: 'audio/mpeg' }));
      try {
        await new Promise<void>((resolve, reject) => {
          const el = new Audio(url);
          elfAudioElementRef.current = el;
          el.playbackRate = mode === 'custom' ? ELF_FISH_CUSTOM_PITCH : ELF_FISH_PITCH;
          try { (el as any).preservesPitch = false; } catch {}
          let settled = false;
          const done = (fn: () => void) => { if (!settled) { settled = true; window.clearInterval(poll); fn(); } };
          el.onended = () => done(resolve);
          el.onerror = () => done(() => reject(new Error('聲音檔播放失敗')));
          // 被 stopVoiceReply 暫停時 onended 不會觸發；世代改變就放行，
          // 否則串行佇列永久卡住、後面的句子全部無聲。
          // 另外加停滯看門狗：播放位置不再前進或一直沒開始，
          // 就放行佇列（已播一部分不重念，沒開始才丟給備援）。
          const playStartedAt = Date.now();
          let lastTime = -1;
          let lastAdvanceAt = Date.now();
          const poll = window.setInterval(() => {
            if (generation !== elfSpeechGenerationRef.current) { done(resolve); return; }
            const now = Date.now();
            if (el.currentTime > lastTime + 0.05) { lastTime = el.currentTime; lastAdvanceAt = now; }
            const durationMs = Number.isFinite(el.duration) && el.duration > 0 ? (el.duration / el.playbackRate) * 1000 + 10000 : 180000;
            if (now - playStartedAt > Math.min(durationMs, 180000)) {
              try { el.pause(); } catch {}
              if (lastTime > 0.2) done(resolve); else done(() => reject(new Error('聲音檔播放逾時')));
              return;
            }
            if (now - lastAdvanceAt > 6000) {
              try { el.pause(); } catch {}
              if (lastTime > 0.2) done(resolve); else done(() => reject(new Error('聲音檔播放卡住')));
            }
          }, 300);
          el.play().catch((error) => done(() => reject(error)));
        });
      } finally {
        if (elfAudioElementRef.current?.src === url) elfAudioElementRef.current = null;
        URL.revokeObjectURL(url);
      }
    };
    const context = primeElfAudio();
    if (!context) { await playWithElement(); return; }
    // resume 不可無限等：逾時仍暫停就改用 audio 元素，確保自動出聲。
    await Promise.race([
      context.resume().catch(() => {}),
      new Promise((resolve) => window.setTimeout(resolve, 800)),
    ]);
    if (context.state !== 'running') { await playWithElement(); return; }
    let buffer: AudioBuffer;
    try {
      buffer = await Promise.race([
        context.decodeAudioData(audioData.slice(0)),
        new Promise<never>((_resolve, reject) => window.setTimeout(() => reject(new Error('decode timeout')), 5000)),
      ]);
    } catch { await playWithElement(); return; }
    if (generation !== elfSpeechGenerationRef.current) return;
    await new Promise<void>((resolve, reject) => {
      const source = context.createBufferSource();
      const bass = context.createBiquadFilter();
      const gain = context.createGain();
      source.buffer = buffer;
      source.playbackRate.value = mode === 'custom' ? ELF_FISH_CUSTOM_PITCH : ELF_FISH_PITCH;
      bass.type = 'lowshelf';
      bass.frequency.value = ELF_FISH_BASS_HZ;
      bass.gain.value = mode === 'custom' ? ELF_FISH_BASS_DB : 0;
      gain.gain.value = 0.95;
      source.connect(bass);
      bass.connect(gain);
      gain.connect(context.destination);
      elfAudioSourceRef.current = source;
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        window.clearInterval(poll);
        if (elfAudioSourceRef.current === source) elfAudioSourceRef.current = null;
        resolve();
      };
      source.onended = finish;
      // onended 可能永遠不觸發（context 被系統暫停）：依音檔長度加
      // 緩衝設期限，逾時或世代改變就放行佇列，不可卡死後面全部無聲。
      const deadline = Date.now() + (buffer.duration / source.playbackRate.value) * 1000 + 5000;
      const poll = window.setInterval(() => {
        if (generation !== elfSpeechGenerationRef.current || Date.now() > deadline) {
          try { source.stop(); } catch {}
          finish();
        }
      }, 300);
      try { source.start(); } catch (error) { window.clearInterval(poll); reject(error); }
    });
  };
  const enqueueElfSpeech = (clean: string, force = false, forceBrowser = false, forceMode?: 'preset' | 'custom', forceVoiceId = '') => {
    // 世代與聲音模式在進佇列時就固定：stopVoiceReply 之後進來的才是新回覆，
    // 舊回覆排隊中的句子世代不同會被略過，不會混進新回覆。
    const generation = elfSpeechGenerationRef.current;
    const mode = (forceMode === 'custom' && (forceVoiceId || customVoiceReady())) ? 'custom' : (elfVoiceModeRef.current === 'custom' && customVoiceReady() ? 'custom' : 'preset');
    if (forceBrowser || !(lang === 'zh' && getFishVoiceKey())) {
      // 手機語音也必須串行排隊：一句念完才送下一句。舊版每句同時
      // 送進 speechSynthesis，排隊中的中間句 2.5 秒沒開始就被看門狗
      // cancel() 整串取消，只剩前面跟後面（2027-01-02 實機）。
      elfSpeechQueueRef.current = elfSpeechQueueRef.current
        .catch(() => {})
        .then(async () => {
          if (generation !== elfSpeechGenerationRef.current) return;
          if (!force && (!voiceReplyRef.current || !soundOnRef.current)) {
            setFishVoiceStatus((prev) => (prev.includes('正在播放手機內建語音') ? '' : prev));
            return;
          }
          await speakWithBrowser(clean, generation);
        });
      return;
    }
    // 平行預抓：句子一進佇列就立刻向 Fish 要音檔，不等上一句播完；
    // 播放仍依序排隊，所以後面的句子多半已備好，不會一句一停頓。
    const progressOwner = startElfVoiceProgress(generation);
    const prefetched = fetchFishSpeech(clean, generation, mode, mode === 'custom' ? forceVoiceId : '');
    prefetched.catch(() => {});
    elfSpeechQueueRef.current = elfSpeechQueueRef.current
      .catch(() => {})
      .then(async () => {
        try {
          if (generation !== elfSpeechGenerationRef.current) return;
          if (!force && (!voiceReplyRef.current || !soundOnRef.current)) {
            setFishVoiceStatus((prev) => (prev.includes('產生中') ? '' : prev));
            return;
          }
          try {
            const audioData = await prefetched;
            if (generation !== elfSpeechGenerationRef.current) return;
            clearElfVoiceProgress(progressOwner);
            await playFishBuffer(audioData, generation, mode);
            if (generation === elfSpeechGenerationRef.current) {
              setFishVoiceStatus(mode === 'custom' ? '目前實際聲音：自訂克隆雲端聲。' : '目前實際聲音：預設雲端小女孩版。');
            }
            return;
          } catch (error) {
            if (generation !== elfSpeechGenerationRef.current) return;
            clearElfVoiceProgress(progressOwner);
            const detail = error instanceof Error ? error.message : '雲端聲音產生失敗';
            setFishVoiceStatus(`${detail}，改用手機內建語音…`);
            const spoke = await speakWithBrowser(clean, generation);
            if (generation === elfSpeechGenerationRef.current && spoke) {
              setFishVoiceStatus(`${detail}，已改用手機內建語音。`);
            }
          }
        } finally {
          clearElfVoiceProgress(progressOwner);
        }
      });
  };
  const speakSentence = (text: string, first: boolean) => {
    if (!voiceReplyRef.current || !soundOnRef.current) return;
    const clean = cleanElfSpeechText(text);
    if (!clean) return;
    if (first) primeElfAudio();
    enqueueElfSpeech(clean);
  };
  const speakReply = (text: string) => {
    if (!voiceReplyRef.current || !soundOnRef.current) return;
    const clean = cleanElfSpeechText(text);
    if (!clean) return;
    stopVoiceReply();
    primeElfAudio();
    enqueueElfSpeech(clean);
  };
  const saveFishVoiceKey = () => {
    const key = fishVoiceKeyInput.trim();
    if (!key) {
      setFishVoiceStatus('請先貼上 Fish 金鑰（只存這台裝置）。');
      return false;
    }
    try { localStorage.setItem(ELF_FISH_KEY_STORAGE, key); } catch {}
    setFishVoiceKeyInput('');
    setFishVoiceLinked(true);
    primeElfAudio();
    setFishVoiceStatus('金鑰已保存。');
    // 背景預抓試聽句進快取，之後按試聽可立即重播，不必等雲端。
    if (customVoiceReady()) void fetchFishSpeech(ELF_TEST_LINE, elfSpeechGenerationRef.current, 'custom').catch(() => {});
    if (voiceSampleRef.current) void createCustomVoice(voiceSampleRef.current);
    return true;
  };
  const clearFishVoiceKey = () => {
    stopVoiceReply();
    try { localStorage.removeItem(ELF_FISH_KEY_STORAGE); } catch {}
    setFishVoiceKeyInput('');
    setFishVoiceLinked(false);
    setElfVoiceMode('preset'); elfVoiceModeRef.current = 'preset';
    try { localStorage.setItem(ELF_VOICE_MODE_STORAGE, 'preset'); } catch {}
    setFishVoiceStatus('金鑰已清除，自訂聲音已停用，改用手機內建語音。');
  };
  const testFishVoice = () => {
    if (!customVoiceReady()) {
      setFishVoiceStatus(lang === 'zh' ? '自訂聲音尚未建立：先錄製或上傳聲音並建立完成，才能試聽專屬聲音。' : 'Custom voice is not created yet: record or upload a voice and finish creating it first.');
      return;
    }
    primeElfAudio(); primeElfSpeech();
    stopVoiceReply();
    setFishVoiceStatus('正在產生試聽…');
    enqueueElfSpeech(ELF_TEST_LINE, true, false, 'custom');
  };
  const setVoiceSample = (blob: Blob, name: string) => {
    voiceSampleRef.current = blob;
    setVoiceSampleName(name);
    setVoiceSampleUrl((old) => { if (old) URL.revokeObjectURL(old); return URL.createObjectURL(blob); });
    if (blob.size > 20 * 1024 * 1024) {
      setFishVoiceStatus('聲音檔太大了，請用 20MB 以內的聲音檔再上傳。');
      return;
    }
    // 上傳／錄製完成就自動建立並套用，不必再按一次建立
    // （2027-01-02 實機：上傳後套用沒作用）。
    if (getFishVoiceKey()) void createCustomVoice(blob);
    else setFishVoiceStatus('聲音已上傳。保存 Fish 金鑰後會自動建立並套用自訂聲音。');
  };
  const startVoiceRecording = async () => {
    if (voiceRecording) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setFishVoiceStatus('這個瀏覽器不支援錄音，請改用上傳聲音檔。');
      return;
    }
    // 錄音與對話麥克風不要同時開：先停對話聆聽，錄完再恢復。
    resumeMicAfterRecordRef.current = micWantedRef.current;
    if (micWantedRef.current) {
      micWantedRef.current = false;
      if (micRestartTimerRef.current) { clearTimeout(micRestartTimerRef.current); micRestartTimerRef.current = null; }
      try { recognitionRef.current?.stop(); } catch {}
      setListening(false);
    }
    stopVoiceReply();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      voiceRecordStreamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        voiceRecordStreamRef.current = null;
        voiceRecorderRef.current = null;
        setVoiceRecording(false);
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size) setVoiceSample(blob, '錄音聲音檔');
        else setFishVoiceStatus('沒有錄到聲音，請再錄一次。');
        if (resumeMicAfterRecordRef.current) { resumeMicAfterRecordRef.current = false; window.setTimeout(() => startVoiceInput(), 300); }
      };
      voiceRecorderRef.current = recorder;
      recorder.start();
      setVoiceRecording(true);
      setFishVoiceStatus('錄音中…念完下面那句，再按停止錄音。');
    } catch {
      setFishVoiceStatus('麥克風打不開，請允許麥克風，或改用上傳聲音檔。');
      if (resumeMicAfterRecordRef.current) { resumeMicAfterRecordRef.current = false; window.setTimeout(() => startVoiceInput(), 300); }
    }
  };
  const stopVoiceRecording = () => { try { voiceRecorderRef.current?.stop(); } catch {} };
  // 建立自訂聲音前自動修剪前後空白靜音，保留 0.15 秒自然短停頓，
  // 避免克隆學到開頭好幾秒空白、生成開頭無聲（2027-01-02 實機疑問）。
  const trimVoiceSampleSilence = async (sample: Blob): Promise<{ blob: Blob; trimmedSeconds: number }> => {
    const AudioCtor = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtor) return { blob: sample, trimmedSeconds: 0 };
    const ctx = new AudioCtor();
    try {
      const buffer = await ctx.decodeAudioData(await sample.arrayBuffer());
      const channels = buffer.numberOfChannels;
      const frame = 256;
      let peak = 0;
      const framePeak: number[] = [];
      for (let i = 0; i < buffer.length; i += frame) {
        let m = 0;
        for (let ch = 0; ch < channels; ch += 1) {
          const data = buffer.getChannelData(ch);
          for (let j = i; j < Math.min(i + frame, buffer.length); j += 1) m = Math.max(m, Math.abs(data[j]));
        }
        framePeak.push(m); peak = Math.max(peak, m);
      }
      if (!peak) return { blob: sample, trimmedSeconds: 0 };
      const threshold = Math.max(0.008, peak * 0.06);
      let first = framePeak.findIndex((m) => m >= threshold);
      let last = framePeak.length - 1;
      while (last > first && framePeak[last] < threshold) last -= 1;
      if (first < 0) return { blob: sample, trimmedSeconds: 0 };
      const pad = Math.floor(buffer.sampleRate * 0.15);
      const start = Math.max(0, first * frame - pad);
      const end = Math.min(buffer.length, (last + 1) * frame + pad);
      const trimmedSeconds = (start + (buffer.length - end)) / buffer.sampleRate;
      if (trimmedSeconds < 0.3 || end - start < buffer.sampleRate * 0.5) return { blob: sample, trimmedSeconds: 0 };
      // 輸出 WAV（PCM16），格式明確、雲端好收。
      const length = end - start;
      const bytes = 44 + length * channels * 2;
      const wav = new ArrayBuffer(bytes);
      const view = new DataView(wav);
      const writeStr = (off: number, str: string) => { for (let i = 0; i < str.length; i += 1) view.setUint8(off + i, str.charCodeAt(i)); };
      writeStr(0, 'RIFF'); view.setUint32(4, bytes - 8, true); writeStr(8, 'WAVEfmt ');
      view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, channels, true);
      view.setUint32(24, buffer.sampleRate, true); view.setUint32(28, buffer.sampleRate * channels * 2, true);
      view.setUint16(32, channels * 2, true); view.setUint16(34, 16, true);
      writeStr(36, 'data'); view.setUint32(40, length * channels * 2, true);
      let off = 44;
      const datas = Array.from({ length: channels }, (_, ch) => buffer.getChannelData(ch));
      for (let i = start; i < end; i += 1) {
        for (let ch = 0; ch < channels; ch += 1) {
          const v = Math.max(-1, Math.min(1, datas[ch][i]));
          view.setInt16(off, v * 32767, true); off += 2;
        }
      }
      return { blob: new Blob([wav], { type: 'audio/wav' }), trimmedSeconds };
    } finally { try { await ctx.close(); } catch {} }
  };
  const createCustomVoice = async (sampleOverride?: Blob) => {
    const key = getFishVoiceKey();
    const sample = sampleOverride || voiceSampleRef.current;
    if (!key) { setFishVoiceStatus('先貼上並保存 Fish 金鑰，才能建立自訂聲音。'); return; }
    if (!sample) { setFishVoiceStatus('先錄製或上傳聲音，才能建立自訂聲音。'); return; }
    if (voiceCreatingRef.current) return;
    voiceCreatingRef.current = true;
    setVoiceCreating(true);
    setFishVoiceStatus('正在建立並套用自訂聲音…');
    try {
      let uploadSample = sample;
      let trimmedExt = '';
      try {
        const trimmed = await trimVoiceSampleSilence(sample);
        if (trimmed.trimmedSeconds >= 0.3) {
          uploadSample = trimmed.blob;
          trimmedExt = 'wav';
          setFishVoiceStatus(`已自動修剪前後空白約 ${trimmed.trimmedSeconds.toFixed(1)} 秒，保留自然短停頓，正在建立自訂聲音…`);
        }
      } catch {}
      // 檔名一律英文、格式依副檔名正規化：中文檔名或空格式
      // 可能讓雲端拒收，上傳看似完成卻沒套用。
      const nameExt = (voiceSampleName.split('.').pop() || '').toLowerCase();
      const ext = trimmedExt || (['mp3', 'm4a', 'wav', 'ogg', 'webm', 'flac'].includes(nameExt) ? nameExt
        : sample.type.includes('mp4') || sample.type.includes('m4a') ? 'm4a'
        : sample.type.includes('mpeg') || sample.type.includes('mp3') ? 'mp3'
        : sample.type.includes('wav') ? 'wav'
        : sample.type.includes('ogg') ? 'ogg'
        : sample.type.includes('flac') ? 'flac' : 'webm');
      const mime = ext === 'mp3' ? 'audio/mpeg' : ext === 'm4a' ? 'audio/mp4' : ext === 'wav' ? 'audio/wav' : ext === 'ogg' ? 'audio/ogg' : ext === 'flac' ? 'audio/flac' : 'audio/webm';
      const form = new FormData();
      form.append('type', 'tts');
      form.append('title', '小精靈自訂聲音');
      form.append('train_mode', 'fast');
      form.append('visibility', 'private');
      form.append('voices', new Blob([uploadSample], { type: mime }), `voice-sample.${ext}`);
      const createCtrl = new AbortController();
      const createTimer = window.setTimeout(() => { try { createCtrl.abort(); } catch {} }, 60000);
      let response: Response;
      try {
        response = await fetch('https://api.fish.audio/model', {
          method: 'POST',
          headers: { Authorization: `Bearer ${key}` },
          body: form,
          signal: createCtrl.signal,
        });
      } catch {
        throw new Error('建立自訂聲音逾時或連不上雲端，請確認網路後再按「建立並套用自訂聲音」。');
      } finally { window.clearTimeout(createTimer); }
      const data = await response.json().catch(() => ({} as any));
      const detailText = (value: any): string => {
        if (!value) return '';
        if (typeof value === 'string') return value;
        if (Array.isArray(value)) return value.map(detailText).filter(Boolean).join('；');
        if (typeof value === 'object') return detailText(value.message || value.msg || value.detail || value.error || '');
        return String(value);
      };
      if (!response.ok) throw new Error(`建立失敗（${response.status}）${detailText(data?.message || data?.detail || data?.error)}`);
      const id = String(data?._id || data?.id || '').trim();
      if (!id) throw new Error('建立失敗：雲端沒有回傳聲音編號。');
      // 等雲端真的訓練完成才套用，不假裝成功。
      let state = String(data?.state || '');
      for (let i = 0; state && state !== 'trained' && i < 20; i += 1) {
        if (state === 'failed' || state === 'error') throw new Error('建立失敗：雲端訓練失敗，請換一段清楚的聲音再上傳。');
        setFishVoiceStatus('自訂聲音建立中，雲端還在學習你的聲音…');
        await new Promise((resolve) => window.setTimeout(resolve, 3000));
        const checkCtrl = new AbortController();
        const checkTimer = window.setTimeout(() => { try { checkCtrl.abort(); } catch {} }, 15000);
        let check: Response;
        try {
          check = await fetch(`https://api.fish.audio/model/${id}`, { headers: { Authorization: `Bearer ${key}` }, signal: checkCtrl.signal });
        } catch { continue; } finally { window.clearTimeout(checkTimer); }
        const checkData = await check.json().catch(() => ({} as any));
        if (check.ok) state = String(checkData?.state || state);
      }
      if (state && state !== 'trained') throw new Error('自訂聲音還在建立中，請稍後再按「建立自訂聲音」。');
      try { localStorage.setItem(ELF_CUSTOM_VOICE_STORAGE, id); } catch {}
      setCustomVoiceId(id);
      setElfVoiceMode('custom'); elfVoiceModeRef.current = 'custom';
      try { localStorage.setItem(ELF_VOICE_MODE_STORAGE, 'custom'); } catch {}
      setFishVoiceStatus('自訂聲音建立完成，已套用，正在用你的聲音試聽…');
      // 立刻用新聲音編號試聽證明已套用（不讀舊快取／舊編號）。
      primeElfAudio(); primeElfSpeech();
      stopVoiceReply();
      enqueueElfSpeech(ELF_TEST_LINE, true, false, 'custom', id);
    } catch (error) {
      setFishVoiceStatus(error instanceof Error ? error.message : '建立自訂聲音失敗，請再試一次。');
    } finally { voiceCreatingRef.current = false; setVoiceCreating(false); }
  };
  const clearCustomVoice = () => {
    stopVoiceReply();
    try { localStorage.removeItem(ELF_CUSTOM_VOICE_STORAGE); } catch {}
    setCustomVoiceId('');
    setElfVoiceMode('preset'); elfVoiceModeRef.current = 'preset';
    try { localStorage.setItem(ELF_VOICE_MODE_STORAGE, 'preset'); } catch {}
    setFishVoiceStatus('自訂聲音已清除，回到未設定；重新錄製或上傳才能再建立。');
  };
  const testBrowserVoice = () => {
    primeElfSpeech();
    stopVoiceReply();
    setFishVoiceStatus('正在播放手機內建語音…');
    enqueueElfSpeech('哈囉，我是小精靈。這是手機內建語音，整段話一起念。', true, true);
  };
  useEffect(() => {
    // 預設自動開啟語音：沒存過設定就直接寫入開啟＋預設聲音，
    // 不必先進設定點一次才出聲（2027-01-02 實機）。
    try {
      const v = localStorage.getItem('kw_voice_reply_v1');
      if (v === null) { localStorage.setItem('kw_voice_reply_v1', '1'); setVoiceReplyOn(true); voiceReplyRef.current = true; }
      else { setVoiceReplyOn(v === '1'); voiceReplyRef.current = v === '1'; }
    } catch { setVoiceReplyOn(true); voiceReplyRef.current = true; }
    setFishVoiceLinked(!!getFishVoiceKey());
    try {
      if (!localStorage.getItem(ELF_CUSTOM_VOICE_MIGRATION)) {
        // 舊版已保存金鑰的裝置：先前已上傳建立的聲音視為既有保存值。
        if (getFishVoiceKey() && !getCustomVoiceId()) localStorage.setItem(ELF_CUSTOM_VOICE_STORAGE, ELF_FISH_LEGACY_CUSTOM_VOICE_ID);
        localStorage.setItem(ELF_CUSTOM_VOICE_MIGRATION, '1');
      }
    } catch {}
    setCustomVoiceId(getCustomVoiceId());
    try { localStorage.removeItem('kw_device_voice_uri_v1'); } catch {}
    try {
      const storedMode = localStorage.getItem(ELF_VOICE_MODE_STORAGE);
      if (storedMode === 'custom' && customVoiceReady()) { setElfVoiceMode('custom'); elfVoiceModeRef.current = 'custom'; }
      else { setElfVoiceMode('preset'); elfVoiceModeRef.current = 'preset'; if (storedMode !== 'preset') localStorage.setItem(ELF_VOICE_MODE_STORAGE, 'preset'); }
    } catch { setElfVoiceMode('preset'); elfVoiceModeRef.current = 'preset'; }
    const preloadVoices = () => { try { window.speechSynthesis?.getVoices(); } catch {} };
    preloadVoices();
    try { window.speechSynthesis?.addEventListener?.('voiceschanged', preloadVoices); } catch {}
    const stopAll = () => { stopVoiceReply(); micWantedRef.current = false; setListening(false); try { recognitionRef.current?.stop(); } catch {} };
    const onVis = () => { if (document.hidden) stopAll(); };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', stopAll);
    return () => { document.removeEventListener('visibilitychange', onVis); window.removeEventListener('pagehide', stopAll); try { window.speechSynthesis?.removeEventListener?.('voiceschanged', preloadVoices); } catch {} stopAll(); };
  }, []);
  const drainMicPending = () => {
    if (chatBusyRef.current) return;
    const next = micPendingRef.current.shift();
    if (next) void sendChatRef.current?.(next);
  };
  const startVoiceInput = () => {
    // 麥克風一直開啟：點一次開啟後持續聆聽，只有使用者再點一次才關閉。
    if (micWantedRef.current) {
      micWantedRef.current = false;
      if (micRestartTimerRef.current) { clearTimeout(micRestartTimerRef.current); micRestartTimerRef.current = null; }
      try { recognitionRef.current?.stop(); } catch {}
      setListening(false);
      setVoiceStatus(lang === 'zh' ? '已停止聆聽' : 'Stopped listening');
      return;
    }
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      const msg = lang === 'zh' ? '這個瀏覽器不支援語音辨識，請改用 Chrome，或用打字跟我說。' : 'Speech recognition is not supported in this browser. Please use Chrome or type instead.';
      setVoiceStatus(msg); showBubble(msg, '', 10000); showHint(msg); return;
    }
    micWantedRef.current = true;
    stopVoiceReply();
    setElfHidden(false); setElfSad(false); lastInteractRef.current = Date.now();
    const launch = () => {
      if (!micWantedRef.current) return;
      const rec = new SR();
      recognitionRef.current = rec;
      rec.lang = lang === 'zh' ? 'zh-TW' : 'en-US';
      rec.interimResults = true; rec.continuous = true; rec.maxAlternatives = 1;
      rec.onstart = () => { setListening(true); const msg = lang === 'zh' ? '麥克風開啟中，隨時說話；再點一次麥克風才關閉' : 'Microphone on. Speak anytime; tap again to turn off.'; setVoiceStatus(msg); };
      rec.onresult = (e: any) => {
        let interim = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const t = (e.results[i][0]?.transcript || '').trim();
          if (!t) continue;
          if (e.results[i].isFinal) {
            setChatInput(t);
            setVoiceStatus((lang === 'zh' ? '聽到：' : 'Heard: ') + t);
            micPendingRef.current.push(t);
            drainMicPending();
          } else interim += t;
        }
        if (interim) { setChatInput(interim); showBubble(lang === 'zh' ? '正在聽你說…' : 'Listening…', interim, 0); }
      };
      rec.onerror = (e: any) => {
        const code = e?.error || '';
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          micWantedRef.current = false;
          setListening(false);
          const msg = lang === 'zh' ? '麥克風權限被拒絕。請在瀏覽器設定允許麥克風，再點一次麥克風。' : 'Microphone permission denied. Allow it in browser settings and tap again.';
          setVoiceStatus(msg); showBubble(msg, '', 10000); showHint(msg);
        }
        // no-speech / aborted / network 等暫時錯誤：onend 會自動重新開啟，不用使用者再點。
      };
      rec.onend = () => {
        if (!micWantedRef.current) { setListening(false); return; }
        // 瀏覽器自動結束就立刻重開，保持一直開啟，直到使用者點擊關閉。
        if (micRestartTimerRef.current) clearTimeout(micRestartTimerRef.current);
        micRestartTimerRef.current = setTimeout(launch, 250);
      };
      try { rec.start(); } catch {
        if (micWantedRef.current) {
          if (micRestartTimerRef.current) clearTimeout(micRestartTimerRef.current);
          micRestartTimerRef.current = setTimeout(launch, 600);
        }
      }
    };
    launch();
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

  // 小精靈閒置隱藏：90 秒無互動先難過道別再淡出；工作/對話中不隱藏
  useEffect(() => {
    const bump = () => { lastInteractRef.current = Date.now(); };
    window.addEventListener('pointerdown', bump);
    window.addEventListener('keydown', bump);
    const id = setInterval(() => {
      if (elfHidden || chatBusy || dispatchBusy || panel || introOpen) return;
      if (Date.now() - lastInteractRef.current > 90000) {
        setElfSad(true);
        showBubble(lang === 'zh' ? '沒有人理我嗎？那我就不打擾你了…' : 'No one to talk to? I will leave you be…', '', 3500);
        setTimeout(() => { setElfHidden(true); setElfSad(false); }, 3600);
        lastInteractRef.current = Date.now();
      }
    }, 5000);
    return () => { window.removeEventListener('pointerdown', bump); window.removeEventListener('keydown', bump); clearInterval(id); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [elfHidden, chatBusy, dispatchBusy, panel, introOpen, lang]);

  const recallElf = () => {
    lastInteractRef.current = Date.now();
    if (!elfHidden) {
      // 小精靈在時點 Logo/對話框頭：不消失，只聚焦對話框
      const input = document.querySelector<HTMLInputElement>('.chat-input');
      if (input) input.focus();
      return;
    }
    setElfHidden(false);
    setElfSad(false);
    if (!reduceMotion) setElfEntering(true);
    setElfBounce((v) => v + 1);
    showBubble(lang === 'zh' ? '我回來了！想我了嗎？' : 'I am back! Missed me?', '', 6000);
  };

  // 進場動畫：右側滑入（看左方側面圖）→定位後切正面；減少動態直接正面
  useEffect(() => {
    if (!elfEntering) return;
    if (reduceMotion) { setElfEntering(false); return; }
    const t = setTimeout(() => setElfEntering(false), 1400);
    return () => clearTimeout(t);
  }, [elfEntering, reduceMotion]);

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
      const rawNote = localStorage.getItem('kw_stage1_news_note_v1');
      if (rawNote !== null) setNewsNoteShown(rawNote === '1');
      const rawCats = localStorage.getItem('kw_stage1_news_cats_v1');
      if (rawCats) setNewsCatsOn((prev) => ({ ...prev, ...JSON.parse(rawCats) }));
      const rawOrder = localStorage.getItem('kw_stage1_news_cat_order_v1');
      if (rawOrder) {
        const saved = JSON.parse(rawOrder);
        if (Array.isArray(saved)) {
          const valid = saved.filter((id: string) => NEWS_CATS.some((c) => c.id === id)) as NewsCat[];
          const missing = NEWS_CATS.map((c) => c.id).filter((id) => !valid.includes(id));
          setNewsCatOrder([...valid, ...missing]);
        }
      }
    } catch {}
  }, []);
  useEffect(() => {
    try { localStorage.setItem('kw_stage1_a11y_v1', JSON.stringify({ fontScale, highContrast, reduceMotion, engineerMode })); } catch {}
  }, [fontScale, highContrast, reduceMotion, engineerMode]);
  useEffect(() => {
    try { localStorage.setItem('kw_stage1_news_cats_v1', JSON.stringify(newsCatsOn)); } catch {}
  }, [newsCatsOn]);
  useEffect(() => {
    try { localStorage.setItem('kw_stage1_news_cat_order_v1', JSON.stringify(newsCatOrder)); } catch {}
  }, [newsCatOrder]);
  useEffect(() => {
    try { localStorage.setItem('kw_stage1_news_note_v1', newsNoteShown ? '1' : '0'); } catch {}
  }, [newsNoteShown]);

  // 第二階段持久化：成品/保險箱、卡牌收藏、場景大類、工具啟用
  useEffect(() => {
    try {
      const rawP = localStorage.getItem('kw_stage2_products_v1');
      if (rawP) { const a = JSON.parse(rawP); if (Array.isArray(a)) setProducts(a.filter((x) => x && typeof x.title === 'string')); }
      const rawC = localStorage.getItem('kw_stage2_cards_v1');
      if (rawC) { const a = JSON.parse(rawC); if (Array.isArray(a)) setCards(a.filter((x) => x && typeof x.name === 'string')); }
      const rawCat = localStorage.getItem('kw_stage2_scene_cat_v1');
      if (rawCat === 'play' || rawCat === 'home') { setSceneCat(rawCat); if (rawCat === 'play') setElfHidden(true); }
      setFreeModels(getFreeModels());
      const lc = getLocalModelCfg(); setLocalEndpoint(lc.endpoint); setLocalModelName(lc.model); setPreferLocal(lc.prefer);
      const rawT = localStorage.getItem('kw_stage2_tools_v1');
      if (rawT) { const a = JSON.parse(rawT); if (Array.isArray(a)) setEnabledTools(a.filter((x) => typeof x === 'string')); }
    } catch {}
  }, []);
  const saveProducts = (next: ProductItem[]) => { setProducts(next); try { localStorage.setItem('kw_stage2_products_v1', JSON.stringify(next)); } catch {} };
  const saveCards = (next: CardItem[]) => { setCards(next); try { localStorage.setItem('kw_stage2_cards_v1', JSON.stringify(next)); } catch {} };

  // 英文新聞翻譯（2027-01-02 修）：全部英文標題分批翻（舊版只翻前 8 則、其餘永遠未翻譯），
  // 失敗自動重試三輪並縮小批次（4→2→1），每批成功立刻更新畫面與快取；全失敗誠實顯示原因與重試按鈕。
  const translateNewsTitles = async (items: NewsItem[], initialCache: Record<string, string>) => {
    const cache: Record<string, string> = { ...initialCache };
    const need = Array.from(new Set(items.map((r) => r.title).filter((t) => t && !/[\u4e00-\u9fff]/.test(t) && !cache[t])));
    if (need.length === 0) { setNewsTranslateLeft(0); setNewsTranslateReason(''); return; }
    setNewsTranslating(true);
    setNewsTranslateLeft(need.length);
    let reason = '免費翻譯服務忙碌或連不上';
    try {
      for (const batchSize of [4, 2, 1]) {
        let remaining = need.filter((t) => !cache[t]);
        if (remaining.length === 0) break;
        for (let i = 0; i < remaining.length; i += batchSize) {
          const batch = remaining.slice(i, i + batchSize);
          const prompt = `你是翻譯員。把以下 ${batch.length} 則英文新聞標題逐則翻成台灣繁體中文。只輸出 JSON 字串陣列，長度必須是 ${batch.length}，順序相同，不要解釋、不要 Markdown：\n${JSON.stringify(batch)}`;
          const ai = await requestAiText(prompt, 900);
          if (!ai.text) { reason = '免費翻譯服務忙碌或連不上'; continue; }
          const arr = parseNewsTranslations(ai.text);
          let got = 0;
          for (let j = 0; j < batch.length; j += 1) {
            const zh = typeof arr[j] === 'string' ? arr[j].trim() : '';
            if (zh && /[\u4e00-\u9fff]/.test(zh) && zh !== batch[j]) { cache[batch[j]] = await toZhTw(zh); got += 1; }
          }
          if (got === 0) reason = '翻譯回傳格式不正確';
          if (got > 0) {
            setNewsZh({ ...cache });
            try { localStorage.setItem('kw_stage2_news_zh_v1', JSON.stringify(cache)); } catch {}
            setNewsTranslateLeft(need.filter((t) => !cache[t]).length);
          }
        }
        remaining = need.filter((t) => !cache[t]);
        if (remaining.length === 0) break;
        await sleepMs(1500);
      }
    } finally {
      const left = need.filter((t) => !cache[t]).length;
      setNewsTranslateLeft(left);
      setNewsTranslateReason(left > 0 ? reason : '');
      setNewsTranslating(false);
    }
  };

  const moveNewsCat = (id: NewsCat, targetId: NewsCat, after = false) => {
    if (id === targetId) return;
    setNewsCatOrder((prev) => {
      const next = prev.filter((x) => x !== id);
      const idx = next.indexOf(targetId);
      if (idx < 0) return prev;
      next.splice(after ? idx + 1 : idx, 0, id);
      return next;
    });
  };
  const moveNewsCatStep = (id: NewsCat, dir: -1 | 1) => {
    setNewsCatOrder((prev) => {
      const idx = prev.indexOf(id);
      const swap = idx + dir;
      if (idx < 0 || swap < 0 || swap >= prev.length) return prev;
      const next = [...prev];
      [next[idx], next[swap]] = [next[swap], next[idx]];
      return next;
    });
  };
  // 觸控拖曳（真手機可靠版）：短按放開＝開關篩選；按住移動超過 12px 或靜止按住 300ms＝開始拖曳。
  // 用 window 層級 pointer 事件 + setPointerCapture，手指滑出小標籤也持續追蹤；不再因手指微動取消。
  const newsCatPointerDown = (id: NewsCat) => (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button > 0) return;
    const d = newsDragRef.current;
    d.cleanup?.();
    d.id = id; d.active = false; d.startX = e.clientX; d.startY = e.clientY;
    setNewsCatPressing(id);
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
    const activate = () => {
      if (d.active || d.id !== id) return;
      d.active = true;
      setNewsCatDragging(id);
      try { navigator.vibrate?.(30); } catch {}
    };
    window.clearTimeout(d.timer);
    d.timer = window.setTimeout(activate, 300);
    const dragEl = e.currentTarget as HTMLButtonElement;
    let dropTarget: { id: NewsCat; after: boolean } | null = null;
    let highlighted: HTMLElement | null = null;
    const onMove = (ev: PointerEvent) => {
      if (d.id !== id) return;
      if (!d.active) {
        if (Math.hypot(ev.clientX - d.startX, ev.clientY - d.startY) > 12) activate();
        else return;
      }
      ev.preventDefault();
      // 視覺狀態：標籤放大、陰影、跟著手指移動（不是套件問題，是先前沒做跟隨）
      dragEl.style.transform = `translate(${ev.clientX - d.startX}px, ${ev.clientY - d.startY}px) scale(1.18)`;
      dragEl.style.zIndex = '50';
      dragEl.style.position = 'relative';
      dragEl.style.pointerEvents = 'none';
      const el = document.elementFromPoint(ev.clientX, ev.clientY)?.closest?.('[data-news-cat]') as HTMLElement | null;
      const targetId = el?.dataset.newsCat as NewsCat | undefined;
      if (highlighted && highlighted !== el) highlighted.classList.remove('news-cat-drop-target');
      if (el && targetId && targetId !== d.id) {
        const r = el.getBoundingClientRect();
        dropTarget = { id: targetId, after: ev.clientX > r.left + r.width / 2 };
        highlighted = el;
        el.classList.add('news-cat-drop-target');
      } else { dropTarget = null; highlighted = null; }
    };
    const onEnd = () => {
      window.clearTimeout(d.timer);
      if (d.active && dropTarget) moveNewsCat(id, dropTarget.id, dropTarget.after);
      highlighted?.classList.remove('news-cat-drop-target');
      dragEl.style.transform = ''; dragEl.style.zIndex = ''; dragEl.style.position = ''; dragEl.style.pointerEvents = '';
      if (d.active) {
        d.suppressClick = true;
        window.setTimeout(() => { d.suppressClick = false; }, 400);
      }
      d.id = null; d.active = false; d.cleanup = null;
      setNewsCatDragging(null);
      setNewsCatPressing(null);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);
    };
    d.cleanup = onEnd;
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onEnd);
    window.addEventListener('pointercancel', onEnd);
  };

  const loadNews = async (catsOverride?: Record<NewsCat, boolean>) => {
    const edition = newsEditionOf();
    setNewsFetchedEdition(edition);
    setNewsLoading(true);
    const catsOn = catsOverride || newsCatsOn;
    const cats = newsCatOrder.map((id) => NEWS_CATS.find((c) => c.id === id)).filter((c): c is (typeof NEWS_CATS)[number] => !!c && catsOn[c.id]);
    const perCat = await Promise.all(cats.map((c) => fetchNewsCat(c)));
    const results: NewsItem[] = perCat.flat();
    const convertedResults = await convertNewsItems(results);
    results.splice(0, results.length, ...convertedResults);
    setNewsItems(results);
    // 英文標題中文翻譯：免費 AI 批次翻譯 + 快取；失敗誠實顯示原文並標示未翻譯
    if (lang === 'zh') {
      let cache: Record<string, string> = {};
      try { cache = JSON.parse(localStorage.getItem('kw_stage2_news_zh_v1') || '{}'); } catch {}
      // 舊快取的中文翻譯也可能有簡體字，顯示前先轉台灣繁體。
      await Promise.all(Object.entries(cache).map(async ([key, value]) => {
        if (typeof value === 'string') cache[key] = await toZhTw(value);
      }));
      setNewsZh(cache);
      await translateNewsTitles(results, cache);
    }
    setNewsFetchedAt(new Date().toLocaleString(lang === 'zh' ? 'zh-TW' : 'en-US', { hour12: false }));
    setNewsLoading(false);
    if (results.length > 0) {
      const mood = results[0].mood;
      pushStream(lang === 'zh' ? `${NEWS_EDITION_ZH[edition]}更新 ${results.length} 則，場景氛圍：${MOOD_ZH[mood] || mood}` : `${NEWS_EDITION_EN[edition]} updated: ${results.length} items, mood ${mood}`);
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
          // 授權回傳失敗不准刪掉原本已連結的鑰匙（之前就是這樣把連結弄丟）
          setLinked(!!getStoredOrKey());
          const savedLang = (() => { try { return localStorage.getItem('kw_stage1_lang_v1'); } catch { return null; } })();
          setSettingsFeedback(savedLang === 'en' ? 'Authorization was not confirmed. Your previous link (if any) is kept.' : '這次授權回傳未確認；原本的連結有保留，不用擔心。');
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
        // 先同步以鑰匙是否存在決定狀態，再背景驗證；驗證失敗只提示、絕不刪鑰匙
        const key = (await restoreOrKeyFromBackup()) || getStoredOrKey();
        setLinked(!!key);
        if (key) {
          saveOrKey(key);
          const keyState = await validateOpenRouterKey(key);
          if (keyState === 'invalid') {
            const savedLang = (() => { try { return localStorage.getItem('kw_stage1_lang_v1'); } catch { return null; } })();
            setSettingsFeedback(savedLang === 'en' ? 'Link key is kept, but validation did not pass. You can re-authorize in Settings if replies keep failing.' : '連結鑰匙有保留，只是這次驗證沒通過；如果一直沒回應，可到設定按重新授權。');
          }
        }
      } catch {
        setLinked(!!getStoredOrKey());
      }
    };
    void run();
  }, []);

  useEffect(() => {
    let active = true;
    const refreshLink = async () => {
      const key = (await restoreOrKeyFromBackup()) || getStoredOrKey();
      if (!active) return;
      setLinked(!!key); // 鑰匙在 = 已連結；忙碌/驗證失敗不改狀態、不刪鑰匙
      if (key) saveOrKey(key);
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
    primeElfAudio(); primeElfSpeech();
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
      // kw-media-release-v1：就算音樂已被暫停也要釋放，否則播放通知會留著。
      const wasPlaying = musicOnRef.current || !!bgmRef.current?.isRunning();
      if (wasPlaying) resumeMusicRef.current = true;
      try {
        if (!bgmRef.current && audioRef.current) bgmRef.current = createBgmController(audioRef.current);
        bgmRef.current?.stop();
      } catch {}
      stopVoiceReply();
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
    document.addEventListener('freeze', onPageHide);
    window.addEventListener('beforeunload', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('pageshow', onPageShow);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('freeze', onPageHide);
      window.removeEventListener('beforeunload', onPageHide);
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

  // 刷新閃爍修復：layout 的同步 inline 腳本已先套保存場景背景；
  // React 狀態同步到保存場景後才移除覆蓋，移除前後背景相同、不閃爍。
  // 場景名修復（2027-01-02）：手機上 html dataset 可能在 hydration 時被清掉，
  // 只靠 dataset 比對會讓暫藏場景名的覆蓋樣式永遠不移除。改同時讀 window
  // 備份，並在首次掛載後兩個影格無條件移除作保險；此時保存場景已由掛載
  // effect 同步完成，背景與右下膠囊場景名都會是正確值。
  useEffect(() => {
    try {
      const w = window as unknown as { __kwInitialScene?: string; __kwInitialSceneCat?: string };
      const initScene = w.__kwInitialScene ?? document.documentElement.dataset.kwInitialScene;
      const initCat = w.__kwInitialSceneCat ?? document.documentElement.dataset.kwInitialSceneCat;
      if (initScene === selectedScene && initCat === sceneCat) {
        document.getElementById('kw-initial-scene-override')?.remove();
      }
    } catch {}
  }, [selectedScene, sceneCat]);

  useEffect(() => {
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        document.getElementById('kw-initial-scene-override')?.remove();
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      if (raf2) cancelAnimationFrame(raf2);
    };
  }, []);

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
      img.src = `${BASE}/assets/scenes/${name}.webp?v=20270102-scenes4-line`;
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
      if (panel && !target.closest('.panel-sheet') && !target.closest('.confirm-overlay') && !target.closest('.ai-card-overlay')) { setPanel(panelStack.length ? panelStack[panelStack.length - 1] : null); setPanelStack((prev) => prev.slice(0, -1)); }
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
  }, [panel, panelStack, aiCardOpen, aiCancelOpen, confirmState, introOpen, introMode]);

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
          setTasks(parsedTasks.filter((x) => x && typeof x.id === 'number' && typeof x.title === 'string' && typeof x.status === 'string').map((x) => ((x.status === '已完成' || x.status === 'Done') && !x.productId) ? { ...x, status: '待處理', completedAt: undefined } : x));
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
      if (e.key === 'Escape') { setPanel(panelStack.length ? panelStack[panelStack.length - 1] : null); setPanelStack((prev) => prev.slice(0, -1)); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [panel, panelStack]);

  useEffect(() => {
    if (!confirmState) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setConfirmState(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [confirmState]);

  useEffect(() => {
    if (!panel) return;
    const el = panelBodyRef.current;
    if (!el) return;
    const saved = panelScrollRef.current[panel] ?? 0;
    panelRestoringUntilRef.current = Date.now() + 250;
    const restore = () => { el.scrollTop = saved; };
    restore();
    const raf = requestAnimationFrame(restore);
    const timer = setTimeout(restore, 60);
    return () => { cancelAnimationFrame(raf); clearTimeout(timer); };
  }, [panel]);

  const closeModals = () => {
    setPanel(null);
    setPanelStack([]);
    setConfirmState(null);
    setAiCardOpen(false);
    setAiCancelOpen(false);
    setIntroOpen(false);
    setSceneMenuOpen(false);
    setShowHistory(false);
  };
  const openPanel = (name: PanelName) => {
    if (panel && panelBodyRef.current) panelScrollRef.current[panel] = panelBodyRef.current.scrollTop;
    if (panel && panel !== name) setPanelStack((prev) => [...prev, panel]);
    setPanel(name);
    setConfirmState(null);
    setAiCardOpen(false);
    setAiCancelOpen(false);
    setIntroOpen(false);
    setSceneMenuOpen(false);
    setShowHistory(false);
  };
  const closePanel = () => {
    if (panel && panelBodyRef.current) panelScrollRef.current[panel] = panelBodyRef.current.scrollTop;
    // 子卡片關閉回到上一層（如工程師卡片），逐層返回，不直接退出全部；返回時恢復上一層捲動位置
    setPanel(panelStack.length ? panelStack[panelStack.length - 1] : null);
    setPanelStack((prev) => prev.slice(0, -1));
  };

  const emptyHint = (msgZh: string, msgEn: string) => {
    showBubble(lang === 'zh' ? msgZh : msgEn, '', 7000);
    showHint(lang === 'zh' ? msgZh : msgEn);
  };
  const pokeElf = () => {
    elfClickCount.current += 1;
    setElfBounce((v) => v + 1);
    const hourNow = new Date().getHours();
    const lines = lang === 'zh' ? [
      hourNow < 11 ? '早安！今天想一起做什麼？' : hourNow < 17 ? '哈囉，我在這裡陪你喔！' : hourNow < 22 ? '晚上好，今天辛苦了，休息一下吧。' : '夜深了，我陪你，記得早點睡喔。',
      '嘿嘿，被你點到了！', '我在聽，說一句話給我吧。', '今天也要一起把家變溫暖喔。',
      '想看新聞，還是去遊樂場玩一局？', '你點我，我就跳一下給你看！',
    ] : ['Hello! I am here with you.', 'Hehe, you poked me!', 'I am listening, say something.'];
    showBubble(lines[elfClickCount.current % lines.length], '', 6000);
  };
  const pokeCompanion = (kind: string) => {
    setCompanionBounce((v) => ({ kind, n: v.n + 1 }));
    const lines: Record<string, string[]> = {
      cat: ['喵～貓咪蹭了蹭你的手。', '喵喵！貓咪開心地搖尾巴。'],
      plant: ['盆栽輕輕搖了搖葉子，好像在跟你打招呼。', '植物說：記得幫我澆水喔。'],
      dog: ['汪！狗狗興奮地跳了起來。', '狗狗搖著尾巴看著你。'],
    };
    const arr = lines[kind] || lines.cat;
    showBubble(arr[Math.floor(Math.random() * arr.length)], '', 6000);
  };

  const sendChat = async (overrideText?: string) => {
    const text = (overrideText ?? chatInput).trim();
    if (!text) return;
    primeElfAudio(); primeElfSpeech();
    if (chatBusy) { showHint(lang === 'zh' ? '小精靈正在處理上一句，等一下下喔' : 'Still working on the previous message'); return; }
    if (!linked && !hasPendingOrStoredLink()) showAiToast();
    setElfHidden(false); setElfSad(false); lastInteractRef.current = Date.now();
    setMessages((prev) => [...prev, { role: 'user', text }]);
    setChatInput('');
    // 口說/輸入取消任務（軒羽定案）：單一未完成直接取消，多個先問哪一個，不誤取消
    const openTasks = tasks.filter((x) => x.status !== '已完成' && x.status !== 'Done' && x.status !== '已取消' && x.status !== 'Cancelled');
    const doCancelTask = (task: TaskItem) => {
      setPendingCancelIds([]);
      updateTaskStatus(task.id, lang === 'zh' ? '已取消' : 'Cancelled');
      const msg = lang === 'zh' ? `好，已取消任務：「${task.title}」，狀態顯示已取消，不會派工。` : `Cancelled task: \"${task.title}\"`;
      setMessages((prev) => [...prev, { role: 'assistant', text: msg }]);
      showBubble(msg, '', 12000); speakReply(msg);
      pushStream(lang === 'zh' ? `口說取消任務：${task.title}` : `Spoken cancel task: ${task.title}`);
    };
    if (pendingCancelIds.length > 0) {
      const candidates = openTasks.filter((x) => pendingCancelIds.includes(x.id));
      if (/^(算了|不取消|不要取消|先不要)/.test(text)) {
        setPendingCancelIds([]);
        const msg = lang === 'zh' ? '好，先不取消，任務都保留。' : 'Okay, nothing cancelled.';
        setMessages((prev) => [...prev, { role: 'assistant', text: msg }]); showBubble(msg, '', 8000); speakReply(msg); return;
      }
      const numMatch = text.match(/第?\s*([1-9]\d*)\s*(個|项|項)?/);
      const byNum = numMatch ? candidates[Number(numMatch[1]) - 1] : undefined;
      const byTitle = candidates.find((x) => text.includes(x.title) || x.title.includes(text.replace(/取消|不用做了|不要做了/g, '').trim()) && text.replace(/取消|不用做了|不要做了/g, '').trim().length >= 2);
      const chosen = byTitle || byNum;
      if (chosen) { doCancelTask(chosen); return; }
      const msg = lang === 'zh' ? `我還不確定要取消哪一個，請說編號或任務名稱：${candidates.map((x, i) => `${i + 1}.「${x.title}」`).join(' ')}，或說「算了」不取消。` : 'Which one? Say the number or title, or say never mind.';
      setMessages((prev) => [...prev, { role: 'assistant', text: msg }]); showBubble(msg, '', 15000); speakReply(msg); return;
    }
    const cancelIntent = /(取消|不用做了|不要做了|這個不用做|不用做這個)/.test(text) && (/(任務|這個|它|不用做|不要做)/.test(text));
    if (cancelIntent) {
      if (openTasks.length === 0) {
        const msg = lang === 'zh' ? '目前沒有未完成的任務可以取消。' : 'No open task to cancel.';
        setMessages((prev) => [...prev, { role: 'assistant', text: msg }]); showBubble(msg, '', 8000); speakReply(msg); return;
      }
      const named = openTasks.filter((x) => text.includes(x.title));
      if (named.length === 1) { doCancelTask(named[0]); return; }
      if (openTasks.length === 1) { doCancelTask(openTasks[0]); return; }
      setPendingCancelIds(openTasks.map((x) => x.id));
      const msg = lang === 'zh' ? `你有 ${openTasks.length} 個未完成任務，要取消哪一個？請說編號或名稱：${openTasks.map((x, i) => `${i + 1}.「${x.title}」`).join(' ')}` : `Which of the ${openTasks.length} open tasks should I cancel? Say number or title.`;
      setMessages((prev) => [...prev, { role: 'assistant', text: msg }]); showBubble(msg, '', 15000); speakReply(msg); return;
    }
    // 明確交辦：立刻建任務+派工，不等 AI 分類，避免無聲等待（軒羽實機：設計一個日曆模組沒反應）
    if (isExplicitCommand(text)) {
      setTasks((prev) => prev.some((t) => t.title === text) ? prev : [...prev, { id: Date.now() + prev.length, title: text, status: lang === 'zh' ? '進行中' : 'In progress' }]);
      showBubble(lang === 'zh' ? `收到！「${text}」我馬上派工製作…` : `Got it! Dispatching: "${text}"…`, '', 0);
      pushStream(lang === 'zh' ? `收到明確交辦：「${text}」，已建立任務並派工` : `Explicit request received, task created and dispatched: ${text}`);
      await runDispatch(text, true);
      return;
    }
    setChatBusy(true);
    showBubble(lang === 'zh' ? '收到，我想想喔…' : 'Got it, let me think…', '', 0);
    if (looksLikeChatOnly(text)) {
      // 串流聊天：泡泡邊產生邊顯示，語音分句朗讀（軒羽 2027-01-02）
      stopVoiceReply();
      pushStream(lang === 'zh' ? '收到訊息，串流回答中…' : 'Message received, streaming reply…');
      setMessages((prev) => [...prev, { role: 'assistant', text: '' }]);
      let acc = ''; let spokenUpTo = 0; let firstSentence = true; let lastPaint = 0; let paintTimer: ReturnType<typeof setTimeout> | null = null;
      const doPaint = () => {
        lastPaint = Date.now();
        showBubble(acc, '', 0);
        setMessages((prev) => { const next = [...prev]; if (next.length && next[next.length - 1].role === 'assistant') next[next.length - 1] = { role: 'assistant', text: acc }; return next; });
      };
      const paint = () => {
        const wait = 40 - (Date.now() - lastPaint);
        if (wait <= 0) { if (paintTimer) { clearTimeout(paintTimer); paintTimer = null; } doPaint(); return; }
        if (!paintTimer) paintTimer = setTimeout(() => { paintTimer = null; doPaint(); }, wait);
      };
      const speakReady = (flush: boolean) => {
        // 自然連貫優先（2027-01-02 實機：逐句/逐子句朗讀聽起來像拼湊）：
        // 串流文字照常即時顯示，但語音不再切子句、也不一句一停。
        // 累積成一整段（至少 120 字且停在完整句尾）才一次送出朗讀，
        // 讓手機語音／Fish 用整段標點決定停頓與語調；一般短回覆等全文
        // 完成後整段一次念完。flush 時把剩餘全文一次送出，不漏中間。
        for (;;) {
          const rest = acc.slice(spokenUpTo);
          if (!rest.trim()) break;
          if (flush) {
            speakSentence(rest, firstSentence);
            firstSentence = false;
            spokenUpTo = acc.length;
            break;
          }
          const ends = [...rest.matchAll(/[。！？.!?\n]/g)];
          if (!ends.length) break;
          const lastEnd = (ends[ends.length - 1].index ?? -1) + 1;
          const paragraph = rest.slice(0, lastEnd);
          if (paragraph.trim().length < 120) break;
          speakSentence(paragraph, firstSentence);
          firstSentence = false;
          spokenUpTo += lastEnd;
        }
      };
      try {
        const streamed = await streamChatReply(text, lang, (chunk) => { acc += chunk; paint(); speakReady(false); });
        pushStream(`AI source=${streamed.source}${streamed.model ? ` model=${streamed.model}` : ''} intent=chat stream=1`);
        if (streamed.text) {
          acc = streamed.text.slice(0, 600);
          showBubble(acc, '', 20000);
          setMessages((prev) => { const next = [...prev]; if (next.length && next[next.length - 1].role === 'assistant') next[next.length - 1] = { role: 'assistant', text: acc }; return next; });
          speakReady(true);
        } else {
          const err = acc.trim()
            ? (lang === 'zh' ? `${acc.trim()}（後面連不上了，請再問我一次，我會接著回答。）` : `${acc.trim()} (Connection lost; please ask again.)`)
            : (lang === 'zh'
              ? (getStoredOrKey() ? '你的 AI 帳號有連結，只是現在模型忙碌、試了幾次都沒回應。請稍後再問我一次，不用重新連結。' : '目前還沒連結 AI 帳號，免費示範 AI 現在也忙碌。請稍後再問，或按對話框旁的「連結 AI」連結你的帳號，回答會更穩定。')
              : (getStoredOrKey() ? 'Your AI account is linked; the models are just busy right now. Please ask again in a moment — no need to re-link.' : 'No AI account linked yet and the free demo AI is busy. Please try again later or tap Link AI beside the chat box.'));
          setMessages((prev) => { const next = [...prev]; if (next.length && next[next.length - 1].role === 'assistant') next[next.length - 1] = { role: 'assistant', text: err }; return next; });
          showBubble(err, '', 20000); speakReply(err);
        }
      } catch {
        const err = lang === 'zh' ? '我剛剛處理時出錯了，請再說一次，我不會假裝沒事。' : 'Something went wrong; please say it again.';
        setMessages((prev) => { const next = [...prev]; if (next.length && next[next.length - 1].role === 'assistant') next[next.length - 1] = { role: 'assistant', text: err }; return next; });
        showBubble(err, '', 20000); speakReply(err);
      } finally { setChatBusy(false); chatBusyRef.current = false; setTimeout(drainMicPending, 80); }
      return;
    }
    pushStream(lang === 'zh' ? `收到訊息，判斷意圖中…` : 'Message received, classifying intent…');
    try {
    const result = await classifyAndReply(text, lang);
    pushStream(`AI source=${result.source}${result.model ? ` model=${result.model}` : ''} attempts=${result.attempts} intent=${result.kind}`);
    if (result.kind === 'command') {
      setTasks((prev) => prev.some((t) => t.title === text) ? prev : [...prev, { id: Date.now() + prev.length, title: text, status: lang === 'zh' ? '待處理' : 'Pending' }]);
      const reply = lang === 'zh' ? `好，我記下來了：「${text}」，會幫你處理。` : `Got it, noted: "${text}". I will take care of it.`;
      setMessages((prev) => [...prev, { role: 'assistant', text: reply }]);
      showBubble(reply, '', 12000); speakReply(reply);
    } else {
      setMessages((prev) => [...prev, { role: 'assistant', text: result.reply }]);
      showBubble(result.reply, '', 20000); speakReply(result.reply);
    }
    } catch {
      const err = lang === 'zh' ? '我剛剛處理時出錯了，請再說一次，我不會假裝沒事。' : 'Something went wrong; please say it again.';
      setMessages((prev) => [...prev, { role: 'assistant', text: err }]);
      showBubble(err, '', 20000); speakReply(err);
      pushStream(lang === 'zh' ? '對話處理錯誤，已白話告知使用者' : 'Chat error surfaced to user');
    } finally {
      setChatBusy(false); chatBusyRef.current = false; setTimeout(drainMicPending, 80);
    }
  };
  sendChatRef.current = sendChat;

  const updateTaskStatus = (id: number, status: string) => {
    setTasks((prev) => {
      const next = prev.map((x) => (x.id === id ? { ...x, status } : x));
      try { localStorage.setItem('kw_stage1_tasks_v1', JSON.stringify(next)); } catch {}
      return next;
    });
  };

  const continueTask = async (task: TaskItem) => {
    if (chatBusy || dispatchBusy) return;
    setPanel(null); setPanelStack([]);
    updateTaskStatus(task.id, lang === 'zh' ? '進行中' : 'In progress');
    const ask = lang === 'zh' ? `繼續處理任務：「${task.title}」` : `Continue task: \"${task.title}\"`;
    setMessages((prev) => [...prev, { role: 'user', text: ask }]);
    pushStream(lang === 'zh' ? `繼續任務並派工：${task.title}（完成只能由成品上架判定）` : `Continue and dispatch task: ${task.title}`);
    await runDispatch(task.title, true);
  };

  const saveLocalCfg = (endpoint: string, model: string, prefer: boolean) => {
    try { localStorage.setItem('kw_stage2_local_model_v1', JSON.stringify({ endpoint, model, prefer })); } catch {}
  };
  const testLocalModel = async () => {
    const endpoint = localEndpoint.trim(); const model = localModelName.trim();
    saveLocalCfg(endpoint, model, preferLocal);
    if (!endpoint || !model) { setLocalStatus(lang === 'zh' ? '未設定：請填本地端點與模型名稱' : 'Not set'); return; }
    setLocalStatus(lang === 'zh' ? '測試連線中…資料只送到你填的本地端點' : 'Testing…');
    const base = endpoint.replace(/\/+$/, '');
    const url = base.endsWith('/v1') ? `${base}/models` : `${base}/v1/models`;
    try {
      const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 10000);
      const res = await fetch(url, { signal: ctrl.signal }); clearTimeout(timer);
      setLocalStatus(res.ok ? (lang === 'zh' ? `已連線：${endpoint}（模型 ${model}）` : `Connected: ${endpoint}`) : (lang === 'zh' ? `連不上：端點回應 ${res.status}，請確認 Ollama/LM Studio 已開啟` : `Cannot connect: ${res.status}`));
      pushStream(res.ok ? `本地端模型已連線：${endpoint} ${model}` : `本地端模型連不上：${endpoint} status=${res.status}`);
    } catch {
      setLocalStatus(lang === 'zh' ? '連不上：請確認本地模型軟體已開啟、端點正確（例如 http://localhost:11434）' : 'Cannot connect. Check local model app and endpoint.');
      pushStream(`本地端模型連不上：${endpoint}`);
    }
  };
  const respecFreeModels = async () => {
    setRespec({ loading: true, candidates: [], error: '' });
    pushStream(lang === 'zh' ? '查詢 OpenRouter 目前免費模型清單…' : 'Fetching OpenRouter free models…');
    try {
      const res = await fetch('https://openrouter.ai/api/v1/models');
      if (!res.ok) throw new Error(String(res.status));
      const json = await res.json();
      const rows = Array.isArray(json?.data) ? json.data : [];
      const free = rows.filter((m: any) => typeof m?.id === 'string' && (m.id.endsWith(':free') || (Number(m?.pricing?.prompt) === 0 && Number(m?.pricing?.completion) === 0)));
      const familyScore = (id: string) => /glm|gemma|nemotron|qwen|deepseek|llama/i.test(id) ? 2 : 0;
      free.sort((a: any, b: any) => (familyScore(b.id) - familyScore(a.id)) || ((b.context_length || 0) - (a.context_length || 0)));
      const candidates = free.slice(0, 3).map((m: any) => String(m.id).endsWith(':free') ? String(m.id) : `${m.id}:free`);
      if (candidates.length < 3) throw new Error('not-enough');
      setRespec({ loading: false, candidates, error: '' });
      pushStream(`免費模型清單查詢完成，建議前三：${candidates.join('、')}（待使用者確認，未自動套用）`);
    } catch {
      setRespec({ loading: false, candidates: [], error: lang === 'zh' ? '查不到免費模型清單（網路或來源忙碌），保留目前指定，不會默默更換。請稍後再試。' : 'Could not fetch free model list; keeping current selection.' });
      pushStream('免費模型清單查詢失敗，保留舊指定');
    }
  };
  const applyRespec = () => {
    if (respec.candidates.length !== 3) return;
    setFreeModels(respec.candidates);
    try { localStorage.setItem('kw_stage2_free_models_v1', JSON.stringify(respec.candidates)); } catch {}
    pushStream(`使用者確認，套用新前三免費模型：${respec.candidates.join('、')}`);
    setRespec({ loading: false, candidates: [], error: '' });
    showHint(lang === 'zh' ? '已套用新的前三免費模型' : 'New top-3 free models applied');
  };

  const scoreWithAi = async (title: string, content: string): Promise<{ score: number | null; reason: string }> => {
    const prompt = lang === 'zh'
      ? `你是監工，評分這個成品。只輸出JSON：{"score":0到100整數,"reason":"一句繁中理由"}。需求：${title}\n成品：${content.slice(0, 1200)}`
      : `You are a supervisor scoring this product. JSON only: {"score":0-100,"reason":"one sentence"}. Request: ${title}\nProduct: ${content.slice(0, 1200)}`;
    const ai = await requestAiText(prompt);
    if (!ai.text) return { score: null, reason: lang === 'zh' ? '監工 AI 連不上，評分待重評（不假造分數）' : 'Scoring AI unavailable; score pending (not fabricated)' };
    const m = ai.text.match(/\{[\s\S]*\}/);
    try {
      const o = JSON.parse(m ? m[0] : ai.text);
      const sc = Math.max(0, Math.min(100, Math.round(Number(o.score))));
      if (Number.isFinite(sc)) return { score: sc, reason: String(o.reason || '').slice(0, 200) };
    } catch {}
    return { score: null, reason: lang === 'zh' ? '監工回覆無法解析，評分待重評' : 'Score reply unparsable; pending' };
  };

  const runDispatch = async (reqText?: string, fromChat = false) => {
    const text = (reqText ?? engineerInput).trim();
    if (!text || dispatchBusy) { if (!text) { setEngResult({ title: lang === 'zh' ? '🚀 派工製作' : '🚀 Dispatch', lines: [lang === 'zh' ? '還沒有需求。請先在下方「需求（一句話）」寫下想做什麼，再按一次派工製作。' : 'No request yet. Write one below first.'] }); engineerInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => engineerInputRef.current?.focus(), 350); } return; }
    setLastDispatchReq(text);
    setDispatchError('');
    setDispatchBusy(true);
    setChatBusy(true);
    setEngResult({ title: lang === 'zh' ? '🚀 派工製作中' : '🚀 Dispatching', lines: [lang === 'zh' ? `需求：「${text}」` : `Request: "${text}"`, lang === 'zh' ? '狀態：工人製作中，完成後監工評分，成品會上成品架。' : 'Status: worker making it, then scoring and shelf.'] });
    pushStream(lang === 'zh' ? `小精靈收到需求：「${text}」` : `Elf received request: "${text}"`);
    pushStream(lang === 'zh' ? '派工給工人（免費模型前三輪替/備援，絕不用付費）…' : 'Dispatching to worker (top-3 free models)…');
    pushStream(lang === 'zh' ? `本次派工引用工具：${enabledTools.length ? enabledTools.map((x) => x === 'skill' ? '技能 Skill（權限：碰帳號/檔案/錢前先確認）' : x === 'mcp' ? 'MCP 萬用插座（權限：碰帳號/檔案/錢前先確認）' : x === 'git' ? 'Git 版本控制（本機版本資訊）' : x).join('、') + '；完整執行串接開發中' : '無（未啟用的技能/MCP 不會被引用）'}` : `Dispatch tools: ${enabledTools.length ? enabledTools.join(', ') : 'none'}`);
    showBubble(lang === 'zh' ? `好，我派工製作：「${text}」，等我一下…` : `Dispatching: "${text}"…`, '', 0);
    const prompt = lang === 'zh'
      ? `你是工人，請直接完成這個需求，產出可用的成品內容（繁體中文，條列清楚，最多600字，不要只說好）：${text}`
      : `You are the worker. Produce the actual deliverable (max 600 words, clear list): ${text}`;
    const ai = await requestAiText(prompt);
    if (!ai.text) {
      const err = lang === 'zh' ? '工人 AI 連不上（免費模型忙碌或額度用完），成品沒有完成，我不會假裝做好。請按重試，或到設定連結 OpenRouter。' : 'Worker AI unavailable; product NOT completed. Please retry or link OpenRouter.';
      setDispatchError(err);
      setEngResult({ title: lang === 'zh' ? '🚀 派工未完成' : '🚀 Dispatch not completed', lines: [err, lang === 'zh' ? '任務已保留，可按下方重試。' : 'Task kept; retry below.'] });
      pushStream(lang === 'zh' ? `派工失敗：AI 連不上 attempts=${ai.attempts}，等待重試` : `Dispatch failed attempts=${ai.attempts}`);
      showBubble(err, '', 20000); if (fromChat) speakReply(err);
      setMessages((prev) => [...prev, { role: 'assistant', text: err + (lang === 'zh' ? ' 任務已保留在任務卡片，點「繼續」可重試。' : ' Task kept; tap Continue to retry.') }]);
      setDispatchBusy(false); setChatBusy(false);
      return;
    }
    pushStream(`工人完成 source=${ai.source}${ai.model ? ` model=${ai.model}` : ''} attempts=${ai.attempts}`);
    pushStream(lang === 'zh' ? '監工評分中…' : 'Supervisor scoring…');
    const scored = await scoreWithAi(text, ai.text);
    pushStream(scored.score !== null ? `監工評分 ${scored.score} 分：${scored.reason}` : `監工評分待重評：${scored.reason}`);
    const product: ProductItem = { id: Date.now(), title: text.slice(0, 60), content: ai.text.slice(0, 4000), score: scored.score, scoreReason: scored.reason, createdAt: new Date().toLocaleString(lang === 'zh' ? 'zh-TW' : 'en-US', { hour12: false }), isPrivate: false, source: ai.source + (ai.model ? ` ${ai.model}` : '') };
    saveProducts([product, ...products]);
    setTasks((prev) => prev.some((x) => x.title === text && x.status !== '已取消' && x.status !== 'Cancelled') ? prev.map((x) => x.title === text && x.status !== '已取消' && x.status !== 'Cancelled' ? { ...x, status: lang === 'zh' ? '已完成' : 'Done', completedAt: product.createdAt, productId: product.id, productTitle: product.title } : x) : [...prev, { id: Date.now() + 1, title: text, status: lang === 'zh' ? '已完成' : 'Done', completedAt: product.createdAt, productId: product.id, productTitle: product.title }]);
    pushStream(lang === 'zh' ? `成品已上成品架：「${product.title}」` : `Product on shelf: "${product.title}"`);
    const reply = lang === 'zh' ? `做好了！「${product.title}」已放上成品架${scored.score !== null ? `，監工評分 ${scored.score} 分` : '，評分待重評'}，點成品架就能看。` : `Done! "${product.title}" is on the shelf.`;
    setMessages((prev) => fromChat ? [...prev, { role: 'assistant', text: reply }] : [...prev, { role: 'user', text }, { role: 'assistant', text: reply }]);
    showBubble(reply, '', 20000); if (fromChat) speakReply(reply);
    setEngResult({ title: lang === 'zh' ? '🚀 派工完成' : '🚀 Dispatch done', lines: [reply] });
    setEngineerInput('');
    setDispatchBusy(false); setChatBusy(false);
  };

  const rescoreProduct = async (prod: ProductItem) => {
    if (dispatchBusy) return;
    setDispatchBusy(true);
    pushStream(lang === 'zh' ? `監工重新評分：「${prod.title}」` : `Rescoring: "${prod.title}"`);
    const scored = await scoreWithAi(prod.title, prod.content);
    saveProducts(products.map((x) => x.id === prod.id ? { ...x, score: scored.score, scoreReason: scored.reason } : x));
    pushStream(scored.score !== null ? `監工評分 ${scored.score} 分：${scored.reason}` : `評分仍待重評：${scored.reason}`);
    setEngResult({ title: lang === 'zh' ? '⭐ 監工評分' : '⭐ Score', lines: [lang === 'zh' ? `成品：「${prod.title}」` : `Product: "${prod.title}"`, scored.score !== null ? (lang === 'zh' ? `分數：${scored.score} 分` : `Score: ${scored.score}`) : (lang === 'zh' ? '分數：待重評（不假造分數）' : 'Score pending'), scored.reason] });
    setDispatchBusy(false);
  };

  const moveProduct = (prod: ProductItem, toPrivate: boolean) => {
    saveProducts(products.map((x) => x.id === prod.id ? { ...x, isPrivate: toPrivate } : x));
    pushStream(toPrivate ? `成品移入保險箱（不公開）：「${prod.title}」` : `成品移出保險箱到成品架：「${prod.title}」`);
    showHint(toPrivate ? (lang === 'zh' ? '已鎖進保險箱，不公開' : 'Locked in vault') : (lang === 'zh' ? '已放回成品架' : 'Back on shelf'));
  };

  const playGameTurn = () => {
    if (game.over) return;
    const dice = 1 + Math.floor(Math.random() * 6);
    const card = selectedGameCard;
    let dmg = dice + (card === 'attack' ? 3 : card === 'steal' ? 2 : 0);
    let php = game.php + (card === 'heal' ? 4 : 0);
    let ppos = game.ppos + dice + (card === 'steal' ? 2 : 0);
    let ahp = game.ahp - dmg;
    const log = [...game.log, `🎲 你擲出 ${dice}，用${GAME_CARDS.find((c) => c.id === card)?.name}，小精靈 -${dmg} 血，你走到第 ${ppos} 格`];
    let apos = game.apos;
    if (ahp > 0 && ppos < 20) {
      const adice = 1 + Math.floor(Math.random() * 6);
      let admg = adice + 1;
      if (card === 'defend') admg = Math.max(0, admg - 3);
      php -= admg; apos += adice;
      log.push(`小精靈擲出 ${adice}，你 -${admg} 血，小精靈走到第 ${apos} 格`);
    }
    php = Math.min(20, php);
    let over = '';
    if (ahp <= 0 || ppos >= 20) over = 'win';
    else if (php <= 0 || apos >= 20) over = 'lose';
    let rewarded = game.rewarded;
    if (over === 'win' && !rewarded) {
      rewarded = true;
      const roll = Math.random();
      const pool = CARD_POOL.filter((c) => roll < 0.05 ? c.rarity === '傳說' : roll < 0.2 ? c.rarity === '史詩' : roll < 0.5 ? c.rarity === '稀有' : c.rarity === '普通');
      const won = pool[Math.floor(Math.random() * pool.length)] || CARD_POOL[0];
      const existing = cards.find((c) => c.name === won.name);
      saveCards(existing ? cards.map((c) => c.name === won.name ? { ...c, count: c.count + 1 } : c) : [...cards, { name: won.name, rarity: won.rarity, count: 1 }]);
      log.push(`🏆 你贏了！獲得收藏卡「${won.name}」（${won.rarity}），已放進展示櫃`);
    }
    if (over === 'lose') log.push('💪 小精靈贏了這一局，再來一局復仇吧！');
    setGame({ php: Math.max(0, php), ahp: Math.max(0, ahp), ppos, apos, log: log.slice(-12), over, rewarded });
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
    if (confirmState.type === 'cancelTask') {
      updateTaskStatus(confirmState.id, lang === 'zh' ? '已取消' : 'Cancelled');
      showBubble(lang === 'zh' ? `好，已取消：「${confirmState.title}」` : `Cancelled: \"${confirmState.title}\"`, '', 8000);
      pushStream(lang === 'zh' ? `任務已取消（使用者按取消）：${confirmState.title}` : `Task cancelled by user: ${confirmState.title}`);
    }
    if (confirmState.type === 'clearStream') {
      setStreamLines([]);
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
          setAiCardOpen(false);
          setConfirmState(null);
          setAiCancelOpen(true);
        } else if (hasPendingOrStoredLink()) {
          setAiCardOpen(false);
          setAiCancelOpen(false);
          setConfirmState(null);
          setSettingsFeedback(lang === 'zh' ? 'AI 帳號連結處理中，請稍候…' : 'Completing AI link, please wait…');
        } else {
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
  const newsEdition = newsEditionOf(now ?? new Date());
  const newsEditionLabel = lang === 'zh' ? NEWS_EDITION_ZH[newsEdition] : NEWS_EDITION_EN[newsEdition];
  // 換時段（晨報→午報→晚報）時，若新聞面板開著，內容自動跟著更新，不用手動按。
  useEffect(() => {
    if (panel === 'news' && newsFetchedEdition && newsFetchedEdition !== newsEdition && !newsLoading) void loadNews();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panel, newsEdition, newsFetchedEdition, newsLoading]);
  const clockDate = now ? now.toLocaleDateString(lang === 'zh' ? 'zh-TW' : 'en-US', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' }) : '';
  const clockTime = now ? now.toLocaleTimeString(lang === 'zh' ? 'zh-TW' : 'en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }) : '';
  const newsMood = newsItems.length > 0 ? newsItems[0].mood : 'calm';

  return (
    <main className={`scene-root${highContrast ? ' kw-contrast' : ''}${reduceMotion ? ' kw-reduce-motion' : ''}`} data-daypart={daypart} data-news-mood={newsMood} style={{ ['--kw-font-scale' as string]: fontScale / 100 }} data-music={soundOn ? 'on' : 'off'} data-scene-cat={sceneCat} data-layer-open={panel || aiCardOpen || aiCancelOpen || confirmState || introOpen || authCallbackPending ? 'true' : 'false'} onPointerDownCapture={handleFirstGesture}>
      <audio data-testid="bgm-audio" ref={audioRef} src={`${BASE}/assets/audio/meditation-impromptu-02.mp3`} loop preload="none" className="sr-only" aria-hidden="true" />
      <span data-testid="bgm-status" className="sr-only">{musicOn ? t.bgmStatusPlaying : (soundOn ? t.bgmStatusWaiting : t.bgmStatusOff)}</span>
      {introOpen && (
        <div className="intro-overlay" data-testid="intro-overlay" role="dialog" aria-modal="true" aria-label={t.introAria} onClick={(e) => { if (e.target === e.currentTarget) handleIntroDone(); }}>
          <div className="intro-stack">
            <div className="intro-head" data-testid="intro-head"><img data-testid="intro-head-img" src={`${BASE}/assets/elves/head-02.png?v=20270102-elfall`} alt="小精靈頭部" /></div>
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
        key={`${sceneCat}-${selectedScene}`}
        style={{ backgroundImage: `url(${BASE}${sceneCat === 'play' ? '/assets/scenes/playground.webp' : SCENE_BG[selectedScene]})`, transform: sceneSwipeDx ? `translateX(${sceneSwipeDx}px)` : undefined, transition: sceneSwipeDx ? 'none' : 'transform .25s ease' }}
        aria-hidden="true"
        onClick={() => setSceneMenuOpen(false)}
        onTouchStart={(e) => { const t = e.touches[0]; sceneTouchRef.current = { x: t.clientX, y: t.clientY }; }}
        onTouchMove={(e) => { const st = sceneTouchRef.current; if (!st || sceneCat !== 'home') return; const t = e.touches[0]; const dx = t.clientX - st.x; const dy = t.clientY - st.y; if (Math.abs(dx) > Math.abs(dy)) setSceneSwipeDx(Math.max(-90, Math.min(90, dx * 0.45))); }}
        onTouchEnd={(e) => { const st = sceneTouchRef.current; sceneTouchRef.current = null; setSceneSwipeDx(0); if (!st || sceneCat !== 'home') return; const t = e.changedTouches[0]; const dx = t.clientX - st.x; const dy = t.clientY - st.y; if (Math.abs(dx) >= 50 && Math.abs(dx) > Math.abs(dy) * 1.4) switchSceneBySwipe(dx < 0 ? 1 : -1); }}
        onTouchCancel={() => { sceneTouchRef.current = null; setSceneSwipeDx(0); }}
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

      <div className={`sprite-wrap${elfHidden ? ' elf-hidden' : ''}${elfSad ? ' elf-sad' : ''}${elfEntering && !reduceMotion ? ' elf-entering' : ''}`} data-testid="sprite-wrap" data-elf-hidden={elfHidden ? 'true' : 'false'}>
        <div className="sprite-bubbles" aria-live="polite">
          {bubbleText && <div className="bubble bubble-main" data-testid="bubble-main">{bubbleText}</div>}
          {bubbleSubText && <div className="bubble bubble-sub" data-testid="bubble-sub">{bubbleSubText}</div>}
        </div>
        <div className="elf-float">
          <button type="button" className="elf-poke" data-testid="elf-poke" aria-label={lang === 'zh' ? '點小精靈' : 'Poke the elf'} onClick={pokeElf}>
          <img
            key={elfBounce}
            data-testid="sprite"
            className={`sprite-img${elfBounce > 0 ? ' elf-bounce' : ''}`}
            src={`${BASE}/assets/elves/${elfSad ? 'elf-sad.png?v=20270102-elfall' : elfEntering && !reduceMotion ? 'elf-side-left.png?v=20270102-elfall' : 'elf-front.png?v=20270102-wing6'}`}
            alt="小精靈"
          />
          <span className="elf-sparkle s1" aria-hidden="true">✦</span>
          <span className="elf-sparkle s2" aria-hidden="true">✦</span>
          <span className="elf-sparkle s3" aria-hidden="true">✦</span>
          </button>
        </div>
        <div className="elf-shadow" aria-hidden="true" />
      </div>

      <button type="button" className="brand-pill" data-testid="brand-pill" aria-label={lang === 'zh' ? '酷酷窩' : 'Kukuwow'} onClick={recallElf}>
        <div className="brand-avatar"><img data-testid="brand-avatar" src={`${BASE}/assets/elves/head-01.png?v=20270102-elfall`} alt="小精靈頭像" /></div>
        <div className="brand-text">
          <span className="brand-name">酷酷窩</span>
          <span className="brand-presence" data-testid="presence-home" title={presence.connected ? (lang === 'zh' ? `總上線 ${presence.total.toLocaleString()} 人（我的家＋遊樂場合計）` : `${presence.total.toLocaleString()} online in total (home + playground)`) : undefined}>{presence.connected ? (lang === 'zh' ? `總上線${formatPresenceCount(presence.total, lang)}人` : `${formatPresenceCount(presence.total, lang)} online total`) : (lang === 'zh' ? '連線中…' : 'Connecting…')}</span>
          <span className="brand-sub sr-only">動畫小樣原型</span>
        </div>
      </button>
      <div className="clock-pill" data-testid="clock-pill" aria-label={lang === 'zh' ? '現在日期時間' : 'Current date and time'}>
        <div className="clock-main">
          <span className="clock-date" data-testid="clock-date">{clockDate}</span>
          <span className="clock-time" data-testid="clock-time">{clockTime}</span>
          <span className="clock-daypart">{daypartLabel}</span>
        </div>
        <button type="button" className="news-btn" data-testid="news-btn" aria-label={lang === 'zh' ? `小精靈${newsEditionLabel}` : newsEditionLabel} onClick={() => { openPanel('news'); if (!newsLoading && (newsItems.length === 0 || newsFetchedEdition !== newsEdition)) void loadNews(); }}>
          📰 {newsEditionLabel}
        </button>
      </div>
      <div className="companions">
        <button type="button" className={`companion-btn${companionBounce.kind === 'cat' ? ' companion-bounce' : ''}`} key={`cat-${companionBounce.kind === 'cat' ? companionBounce.n : 0}`} data-testid="companion-cat" aria-label={lang === 'zh' ? '點貓咪' : 'Poke cat'} onClick={() => pokeCompanion('cat')}>🐱</button>
        <button type="button" className={`companion-btn${companionBounce.kind === 'dog' ? ' companion-bounce' : ''}`} key={`dog-${companionBounce.kind === 'dog' ? companionBounce.n : 0}`} data-testid="companion-dog" aria-label={lang === 'zh' ? '點狗狗' : 'Poke dog'} onClick={() => pokeCompanion('dog')}>🐶</button>
        <button type="button" className={`companion-btn${companionBounce.kind === 'plant' ? ' companion-bounce' : ''}`} key={`plant-${companionBounce.kind === 'plant' ? companionBounce.n : 0}`} data-testid="companion-plant" aria-label={lang === 'zh' ? '點盆栽' : 'Poke plant'} onClick={() => pokeCompanion('plant')}>🪴</button>
      </div>
      <div className="top-buttons" aria-label={lang === 'zh' ? '頂部功能' : 'Top actions'}>
        {sceneCat === 'play' ? (
          <div className="play-topbar" data-testid="play-topbar">
            <h2 className="play-top-title play-top-title-small">🎡 {lang === 'zh' ? '遊樂場・精靈王者棋盤' : 'Playground · Elf King Board'}</h2>
            <span className="play-presence" data-testid="presence-play" title={presence.connected ? (lang === 'zh' ? `遊樂場裡 ${presence.play.toLocaleString()} 人（只算在遊樂場的人；總上線看左上標誌下方）` : `${presence.play.toLocaleString()} in the playground (playground only; total is under the logo)`) : undefined}>{presence.connected ? (lang === 'zh' ? `遊樂場${formatPresenceCount(presence.play, lang)}人` : `${formatPresenceCount(presence.play, lang)} in playground`) : (lang === 'zh' ? '連線中…' : 'Connecting…')}</span>
            <button type="button" className="play-home-btn" data-testid="play-home-btn" onClick={() => { setSceneCat('home'); setElfHidden(false); if (!reduceMotion) setElfEntering(true); try { localStorage.setItem('kw_stage2_scene_cat_v1', 'home'); } catch {} setSceneMenuOpen(false); }}>🏠 {lang === 'zh' ? '我的家' : 'My Home'}</button>
          </div>
        ) : (<>
        <button
          type="button"
          className="top-round"
          data-testid="sound-btn"
          aria-pressed={soundOn}
          aria-label={soundOn ? (lang === 'zh' ? '聲音開啟中，點按靜音' : 'Sound on, tap to mute') : (lang === 'zh' ? '靜音中，點按開啟聲音' : 'Muted, tap for sound')}
          onClick={() => {
            if (soundOn) {
              stopMusic(); stopVoiceReply();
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
            setPanel(null); setPanelStack([]);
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
        </>)}
      </div>

      <button
        type="button"
        className="task-card"
        data-testid="task-card"
        aria-label={t.taskTitle}
        onClick={() => tasks.length === 0
          ? emptyHint('目前沒有任務（0）。跟小精靈說一句你想做的事，就會變成任務喔。', 'No tasks yet (0). Tell the elf what you want to do.')
          : openPanel('task')}
      >
        <div className="card-head">
          <div className="card-title-row">
            <span className="card-icon"><IconClipboard /></span>
            <span className="card-title" data-testid="task-label">{t.taskTitle}</span>
          </div>
          <span className="badge" data-testid="task-badge">{tasks.filter((x) => x.status !== '已完成' && x.status !== 'Done' && x.status !== '已取消' && x.status !== 'Cancelled').length}</span>
        </div>
        <p className="card-body">{tasks.filter((x) => x.status !== '已完成' && x.status !== 'Done' && x.status !== '已取消' && x.status !== 'Cancelled').length > 0 ? t.taskPending(tasks.filter((x) => x.status !== '已完成' && x.status !== 'Done' && x.status !== '已取消' && x.status !== 'Cancelled').length) : tasks.length > 0 ? (tasks.some((x) => x.status === '已完成' || x.status === 'Done') ? (lang === 'zh' ? '任務都完成了，點開可以清除' : 'All tasks done — open to clear') : (lang === 'zh' ? '沒有待處理任務，點開可以清除' : 'No open tasks — open to clear')) : t.taskEmpty}</p>
        <span className="card-link">{t.taskLink}</span>
      </button>

      <button
        type="button"
        className="shelf-card"
        data-testid="shelf-card"
        aria-label={t.shelfTitle}
        onClick={() => (products.filter((x) => !x.isPrivate).length === 0 && cards.length === 0)
          ? emptyHint(engineerMode ? '成品架目前是 0 件。到工程師模式按「派工製作」，成品會出現在這裡。' : '成品架目前是 0 件。跟小精靈說你想做什麼，成品會出現在這裡。', 'Shelf is empty (0). Tell the elf what to make.')
          : openPanel('shelf')}
      >
        <div className="card-head">
          <div className="card-title-row">
            <span className="card-icon"><IconGift /></span>
            <span className="card-title" data-testid="shelf-label">{t.shelfTitle}</span>
          </div>
          <span className="badge" data-testid="shelf-badge">{products.filter((x) => !x.isPrivate).length}</span>
        </div>
        <p className="card-body">{t.shelfBody}</p>
        <span className="card-link">{t.shelfLink}</span>
      </button>

      <button type="button" className="vault-btn" data-testid="vault-btn" aria-label={lang === 'zh' ? '保險箱' : 'Vault'} onClick={() => products.filter((x) => x.isPrivate).length === 0
          ? emptyHint('保險箱目前是 0 件。成品完成後，在成品架點「移入保險箱」就能把私人專案鎖進來。', 'Vault is empty (0). Move a finished product here from the shelf.')
          : openPanel('vault')}>
        🔐 <span>{lang === 'zh' ? '保險箱' : 'Vault'}</span>
        <span className="badge vault-badge" data-testid="vault-badge">{products.filter((x) => x.isPrivate).length}</span>
      </button>

      {sceneCat === 'play' && !panel && (
        <section className="playground-main" data-testid="playground-main" aria-label={lang === 'zh' ? '遊樂場' : 'Playground'}>
          <p className="news-note play-note">{lang === 'zh' ? '擲骰＋出牌，先到第 20 格或打倒小精靈獲勝，贏得收藏卡。' : 'Dice + cards. Reach tile 20 or KO the elf to win a card.'}</p>
          <div className="game-board" data-testid="game-board">
            <div className="game-side" data-testid="game-side-player"><div className="game-side-avatar" aria-hidden="true">🧑</div><div className="game-side-line">{lang === 'zh' ? '你' : 'You'} ❤️ {game.php}・{lang === 'zh' ? '第' : 'Tile'} {game.ppos} {lang === 'zh' ? '格' : ''}</div><div className="game-bar"><span style={{ width: `${Math.max(0, game.php * 5)}%` }} /></div></div>
            <div className="game-side" data-testid="game-side-elf"><div className="game-side-avatar" aria-hidden="true"><img className="game-elf-avatar" src={`${BASE}/assets/elves/head-01.png?v=20270102-elfall`} alt="" /></div><div className="game-side-line">{lang === 'zh' ? '小精靈' : 'Elf'} ❤️ {game.ahp}・{lang === 'zh' ? '第' : 'Tile'} {game.apos} {lang === 'zh' ? '格' : ''}</div><div className="game-bar ai"><span style={{ width: `${Math.max(0, game.ahp * 5)}%` }} /></div></div>
          </div>
          <div className="play-track" data-testid="play-track" aria-label={lang === 'zh' ? '棋盤跑道' : 'Board track'}>
            {[0,1,2,3,4,5,6,13,12,11,10,9,8,7,14,15,16,17,18,19,20].map((tile) => (
              <div key={tile} className={`play-tile${tile === 0 ? ' start' : ''}${tile === 20 ? ' finish' : ''}`} data-tile={tile}>
                <span className="play-tile-num">{tile === 0 ? (lang === 'zh' ? '起點' : 'Start') : tile}</span>
                {tile === 20 && <span className="play-finish-icon" aria-hidden="true">🏆</span>}
                <span className="play-pieces">
                  {game.ppos === tile && <span className="play-piece player" data-testid="play-piece-player" aria-label={lang === 'zh' ? '你的棋子' : 'Your piece'}>🧑</span>}
                  {game.apos === tile && <span className="play-piece elf" data-testid="play-piece-elf" aria-label={lang === 'zh' ? '小精靈棋子' : 'Elf piece'}><img className="play-piece-img" src={`${BASE}/assets/elves/elf-front.png?v=20270102-wing6`} alt="" /></span>}
                </span>
              </div>
            ))}
          </div>
          <div className="game-cards">
            {GAME_CARDS.map((c) => (
              <button key={c.id} type="button" data-testid={`game-card-${c.id}`} className={`game-card-btn ${selectedGameCard === c.id ? 'active' : ''}`} aria-pressed={selectedGameCard === c.id} onClick={() => setSelectedGameCard(c.id)}>
                <span>{c.name}</span><small>{c.desc}</small>
              </button>
            ))}
          </div>
          <div className="task-item-actions">
            <button type="button" className="task-continue-btn" data-testid="game-roll-btn" disabled={!!game.over} onClick={playGameTurn}>🎲 {lang === 'zh' ? '擲骰出牌' : 'Roll & play'}</button>
            <button type="button" className="task-done-btn" data-testid="game-reset-btn" onClick={() => setGame({ php: 20, ahp: 20, ppos: 0, apos: 0, log: [], over: '', rewarded: false })}>🔁 {lang === 'zh' ? '重新開始' : 'Restart'}</button>
            <button type="button" className="task-done-btn play-cards-btn" data-testid="play-cards-btn" onClick={() => { if (cards.length === 0) emptyHint('收藏展示櫃目前是 0 張。打贏精靈王者棋盤就能獲得收藏卡！', 'Card cabinet empty (0). Win the board game!'); else openPanel('cabinet'); }}>🃏 {lang === 'zh' ? '展示櫃' : 'Cabinet'}（{cards.reduce((a, c) => a + c.count, 0)}）</button>
          </div>
          <div className="game-result-slot">{game.over && <div className="simple-panel-text" data-testid="game-result">{game.over === 'win' ? (lang === 'zh' ? '🏆 你贏了！收藏卡已放進展示櫃。' : '🏆 You win! Card added to cabinet.') : (lang === 'zh' ? '小精靈贏了，再來一局！' : 'Elf wins. Rematch!')}</div>}</div>
          <div className="game-log" data-testid="game-log">
            {game.log.length === 0 ? <div>{lang === 'zh' ? '選一張牌，按擲骰出牌開始對戰！' : 'Pick a card and roll!'}</div> : game.log.map((l, i) => <div key={i}>{l}</div>)}
          </div>
        </section>
      )}

      <div className="scene-tabs-wrap">
        {sceneMenuOpen && (
          <div className="scene-menu" aria-label={lang === 'zh' ? '場景選單' : 'Scene menu'}>
            <div className="scene-cat-row">
            <button type="button" data-testid="scene-cat-play" className={`scene-menu-btn scene-cat-btn ${sceneCat === 'play' ? 'active' : ''}`} aria-pressed={sceneCat === 'play'} onClick={() => { setSceneCat('play'); setElfHidden(true); try { localStorage.setItem('kw_stage2_scene_cat_v1', 'play'); } catch {} setSceneMenuOpen(false); showHint(lang === 'zh' ? '歡迎來到遊樂場🎡' : 'Welcome to the playground'); }}>
              🎡 {lang === 'zh' ? '遊樂場' : 'Playground'}
            </button>
              <span className="scene-cat-divider" aria-hidden="true" />
            <button type="button" data-testid="scene-cat-home" className={`scene-menu-btn scene-cat-btn ${sceneCat === 'home' ? 'active' : ''}`} aria-pressed={sceneCat === 'home'} onClick={() => { setSceneCat('home'); setElfHidden(false); if (!reduceMotion) setElfEntering(true); try { localStorage.setItem('kw_stage2_scene_cat_v1', 'home'); } catch {} }}>
              🏠 {lang === 'zh' ? '我的家' : 'My Home'}
            </button>
            </div>
            <div className="scene-room-row">
            {sceneCat === 'play' ? (
              <span className="scene-menu-note">{lang === 'zh' ? '已在遊樂場，遊戲就在主畫面；選「我的家」回去選房間。' : 'You are in the playground; the game is on the main screen.'}</span>
            ) : SCENES.map((scene) => (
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
                }}
              >
                {SCENE_NAME[lang][scene]}
              </button>
            ))}
            </div>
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
          <span className="tab-main">{sceneCat === 'play' ? (lang === 'zh' ? '🎡 遊樂場' : '🎡 Playground') : `${daypartLabel}・${SCENE_NAME[lang][selectedScene]}`}</span>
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
        <button type="button" className={`chat-mic${listening ? ' listening' : ''}`} data-testid="mic-btn" aria-pressed={listening} aria-label={listening ? (lang === 'zh' ? '停止聆聽' : 'Stop listening') : (lang === 'zh' ? '語音輸入，點按開始說話' : 'Voice input, tap to speak')} onClick={startVoiceInput}>
          <IconMic />
        </button>
        <span className="sr-only" data-testid="voice-status" role="status" aria-live="polite">{voiceStatus}</span>
        <button
          type="button"
          className="history-toggle"
          data-testid="history-toggle"
          aria-label={lang === 'zh' ? '顯示或隱藏訊息紀錄' : 'Toggle message history'}
          aria-expanded={showHistory}
          onClick={() => { if (!showHistory && messages.length === 0) { emptyHint('訊息紀錄目前是 0 則。跟小精靈說一句話，對話就會記在這裡。', 'No messages yet (0). Say something to the elf.'); return; } setShowHistory((v) => !v); }}
        >
          <span aria-hidden="true">💬</span>
          <span className="badge history-badge" data-testid="history-badge">{messages.length}</span>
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
        {!linked && !hasPendingOrStoredLink() && (
          <button
            type="button"
            className="link-ai-btn"
            data-testid="link-ai-btn"
            onClick={() => { setAiCancelOpen(false); setConfirmState(null); setAiCardOpen(true); }}
          >
            {lang === 'zh' ? '連結 AI' : 'Link AI'}
          </button>
        )}
        <button
          type="button"
          className="elf-recall-btn show"
          data-testid="elf-recall-btn"
          aria-label={lang === 'zh' ? '呼叫小精靈' : 'Call the elf'}
          onClick={recallElf}
        >
          <img src={`${BASE}/assets/elves/head-01.png?v=20270102-elfall`} alt="" aria-hidden="true" />
        </button>
        <button
          type="button"
          className="send-btn"
          data-testid="send-btn"
          aria-label={t.send}
          aria-disabled={chatBusy}
          onClick={() => void sendChat()}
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
            aria-label={panelTitle(panel, lang, newsEdition)}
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
                  <h2 className="panel-title">{panelTitle(panel, lang, newsEdition)}</h2>
                  <p className="panel-sub">{panelSub(panel, lang, newsEdition)}</p>
                </div>
              </div>
              {panelStack.length > 0 && (
                <button type="button" className="panel-back" data-testid="panel-back" aria-label={lang === 'zh' ? '返回上一層' : 'Back'} onClick={closePanel}>
                  ‹ {lang === 'zh' ? '返回' : 'Back'}
                </button>
              )}
              <button type="button" className="panel-close" aria-label={t.close} onClick={closePanel}>
                <IconClose />
              </button>
            </div>

            <div className="panel-body" ref={panelBodyRef} onScroll={(e) => { if (panel && Date.now() > panelRestoringUntilRef.current) panelScrollRef.current[panel] = e.currentTarget.scrollTop; }}>
                {panel === 'news' && (
                <div className="news-panel" data-testid="news-panel">
                  <div className="news-cats">
                    <button type="button" className={`shop-cat-btn ${NEWS_CATS.every((c) => newsCatsOn[c.id]) ? 'active' : ''}`} aria-pressed={NEWS_CATS.every((c) => newsCatsOn[c.id])} data-testid="news-cat-all" onClick={() => { const next = Object.fromEntries(NEWS_CATS.map((c) => [c.id, true])) as Record<NewsCat, boolean>; setNewsCatsOn(next); void loadNews(next); }}>
                      {lang === 'zh' ? '全部' : 'All'}
                    </button>
                    {newsCatOrder.map((id) => NEWS_CATS.find((c) => c.id === id)).filter((c): c is (typeof NEWS_CATS)[number] => !!c).map((c, idx) => newsCatSortMode ? (
                      <span key={c.id} className={`shop-cat-btn news-cat-sort ${newsCatsOn[c.id] ? 'active' : ''}`} data-testid={`news-cat-${c.id}`} data-news-cat={c.id}>
                        <button type="button" className="news-cat-arrow" data-testid={`news-cat-left-${c.id}`} aria-label={`${lang === 'zh' ? c.zh : c.en} ${lang === 'zh' ? '往前移' : 'move earlier'}`} disabled={idx === 0} onClick={() => moveNewsCatStep(c.id, -1)}>◀</button>
                        <span>{lang === 'zh' ? c.zh : c.en}</span>
                        <button type="button" className="news-cat-arrow" data-testid={`news-cat-right-${c.id}`} aria-label={`${lang === 'zh' ? c.zh : c.en} ${lang === 'zh' ? '往後移' : 'move later'}`} disabled={idx === newsCatOrder.length - 1} onClick={() => moveNewsCatStep(c.id, 1)}>▶</button>
                      </span>
                    ) : (
                      <button key={c.id} type="button" className={`shop-cat-btn ${newsCatsOn[c.id] ? 'active' : ''} ${newsCatDragging === c.id ? 'news-cat-dragging' : ''} ${newsCatPressing === c.id ? 'news-cat-pressing' : ''}`} aria-pressed={newsCatsOn[c.id]} data-testid={`news-cat-${c.id}`} data-news-cat={c.id} title={lang === 'zh' ? '按住拖曳排序' : 'Press and drag to reorder'}
                        onPointerDown={newsCatPointerDown(c.id)} onContextMenu={(e) => e.preventDefault()}
                        onKeyDown={(e) => { if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; e.preventDefault(); moveNewsCatStep(c.id, e.key === 'ArrowLeft' ? -1 : 1); }}
                        onClick={() => { if (newsDragRef.current.suppressClick) { newsDragRef.current.suppressClick = false; return; } const next = { ...newsCatsOn, [c.id]: !newsCatsOn[c.id] }; setNewsCatsOn(next); void loadNews(next); }}>
                        {lang === 'zh' ? c.zh : c.en}
                      </button>
                    ))}
                    <button type="button" className={`shop-cat-btn ${newsCatSortMode ? 'active' : ''}`} aria-pressed={newsCatSortMode} data-testid="news-cat-sort-toggle" onClick={() => setNewsCatSortMode((v) => !v)}>
                      {newsCatSortMode ? (lang === 'zh' ? '完成排序' : 'Done') : (lang === 'zh' ? '調整順序' : 'Reorder')}
                    </button>
                    <button type="button" className="shop-cat-btn" data-testid="news-refresh" disabled={newsLoading} onClick={() => void loadNews()}>
                      {newsLoading ? (lang === 'zh' ? '讀取中…' : 'Loading…') : (lang === 'zh' ? `更新${newsEditionLabel}` : 'Refresh')}
                    </button>
                  </div>
                  <div className="news-note-toggle-row">
                    <button type="button" className="news-note-toggle" data-testid="news-note-toggle" aria-expanded={newsNoteShown} onClick={() => setNewsNoteShown((v) => !v)}>
                      {newsNoteShown ? (lang === 'zh' ? '隱藏說明 ▴' : 'Hide notes ▴') : (lang === 'zh' ? '顯示說明 ▾' : 'Show notes ▾')}
                    </button>
                    {newsFetchedAt ? <span className="news-note-updated">{lang === 'zh' ? '更新於' : 'Updated'} {newsFetchedAt}</span> : null}
                  </div>
                  {newsNoteShown && (
                    <p className="news-note" data-testid="news-note">
                      {lang === 'zh'
                        ? `小精靈會挑新聞跟你聊；現在是${newsEditionLabel}（早上晨報、中午午報、晚上晚報，換時段內容自動更新）；每則都標來源與日期，讀不到就誠實顯示，不假造。標籤可按住拖曳排序，或點「調整順序」用左右箭頭移動，「全部」固定第一個。`
                        : 'The elf picks today\'s news to chat about. Every item shows source and date; nothing is fabricated.'}
                    </p>
                  )}
                  {lang === 'zh' && newsTranslating && (
                    <p className="news-note" data-testid="news-translating">英文新聞翻譯中，還剩 {newsTranslateLeft} 則，翻好會自動換成中文。</p>
                  )}
                  {lang === 'zh' && !newsTranslating && newsTranslateLeft > 0 && (
                    <p className="news-note" data-testid="news-translate-failed">
                      有 {newsTranslateLeft} 則英文新聞還沒翻好（{newsTranslateReason || '翻譯失敗'}），先顯示原文。{' '}
                      <button type="button" className="shop-cat-btn" data-testid="news-retranslate" onClick={() => void translateNewsTitles(newsItems, newsZh)}>重新翻譯</button>
                    </p>
                  )}
                  {newsLoading && <div className="simple-panel-text" data-testid="news-loading">{lang === 'zh' ? '小精靈正在讀今天的新聞…' : 'Reading today\'s news…'}</div>}
                  {!newsLoading && newsItems.filter((n) => newsCatsOn[n.cat]).length === 0 && (
                    <div className="simple-panel-text" data-testid="news-empty">{lang === 'zh' ? '目前讀不到新聞（來源忙碌或類別全關）。請稍後按更新再試，我不會編造新聞給你。' : 'No news could be read right now. Please refresh later; I will not fabricate news.'}</div>
                  )}
                  <div className="news-list">
                    {newsItems.filter((n) => newsCatsOn[n.cat]).map((n, i) => (
                      <article key={`${n.url}-${i}`} className="news-item" data-testid="news-item">
                        <div className="news-item-cat">{lang === 'zh' ? NEWS_CATS.find((c) => c.id === n.cat)?.zh : NEWS_CATS.find((c) => c.id === n.cat)?.en}</div>
                        {lang === 'zh' && newsZh[n.title]
                          ? (<><p className="news-item-title" data-testid="news-title-zh">{newsZh[n.title]}</p><p className="news-item-meta">{n.title}</p></>)
                          : (<p className="news-item-title">{n.title}{lang === 'zh' && !/[\u4e00-\u9fff]/.test(n.title) ? <span className="news-untranslated" data-testid="news-untranslated">（{newsTranslating ? '翻譯中…' : '未翻譯'}）</span> : null}</p>)}
                        <p className="news-item-meta">{n.source}{n.date ? `・${n.date}` : ''}</p>
                        <div className="news-item-actions">
                          {n.url && <a href={n.url} target="_blank" rel="noreferrer">{lang === 'zh' ? '看原文' : 'Source'}</a>}
                          <button type="button" data-testid="news-chat-btn" onClick={() => {
                            // 跟小精靈聊這則（軒羽 2027-01-02 實機點擊沒反應）：
                            // 1) 小精靈閒置隱藏時泡泡一起透明，必須先召回；2) 關閉全部面板不只退一層；
                            // 3) 直接送出聊天問題真的開始聊，不只跳一句泡泡讓人以為沒反應。
                            const displayTitle = (lang === 'zh' && newsZh[n.title]) ? newsZh[n.title] : n.title;
                            setElfHidden(false); setElfSad(false); lastInteractRef.current = Date.now();
                            setPanel(null); setPanelStack([]);
                            void sendChat(lang === 'zh'
                              ? `我想聊這則新聞：「${displayTitle.slice(0, 120)}」（來源：${n.source}）。你覺得這則新聞在說什麼？`
                              : `I want to talk about this news: "${displayTitle.slice(0, 120)}" (source: ${n.source}). What do you think it means?`);
                          }}>
                            {lang === 'zh' ? '跟小精靈聊這則' : 'Chat about this'}
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              )}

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

                  <div className="setting-card setting-row" data-testid="setting-voice-reply">
                    <div>
                      <p className="setting-label">{lang === 'zh' ? '語音回覆朗讀' : 'Voice reply'}</p>
                      <p className="setting-desc">{lang === 'zh' ? '小精靈念出回覆（靜音時不唸）' : 'Elf reads replies aloud (silent when muted)'}</p>
                    </div>
                    <button type="button" className={`toggle ${voiceReplyOn ? 'on' : ''}`} data-testid="voice-reply-toggle" aria-label={lang === 'zh' ? '語音回覆朗讀' : 'Voice reply'} aria-pressed={voiceReplyOn} onClick={() => { const next = !voiceReplyOn; setVoiceReplyOn(next); voiceReplyRef.current = next; try { localStorage.setItem('kw_voice_reply_v1', next ? '1' : '0'); } catch {} if (!next) stopVoiceReply(); }}>
                      <span className="toggle-knob" />
                    </button>
                  </div>

                  <div className="setting-card fish-voice-card" data-testid="setting-fish-voice">
                    <div>
                      <p className="setting-label">{lang === 'zh' ? '小精靈專屬聲音' : 'Elf voice'}</p>
                      <p className="setting-desc">
                        {lang === 'zh'
                          ? '預設＝雲端小女孩版（需金鑰）；自訂＝先錄製或上傳你的聲音，建立後才能用；沒金鑰＝手機內建語音。金鑰只存這台裝置。'
                          : 'Preset = cloud girl voice (key needed); Custom = record or upload your voice first, then create it; No key = built-in device voice. The key stays on this device.'}
                      </p>
                    </div>
                    <div className="elf-voice-toggle" role="group" aria-label={lang === 'zh' ? '小精靈聲音選擇' : 'Elf voice choice'}>
                      <button type="button" className={'elf-voice-option' + (elfVoiceMode === 'preset' ? ' selected' : '')} data-testid="elf-voice-preset-btn" aria-pressed={elfVoiceMode === 'preset'} onClick={() => { setElfVoiceMode('preset'); elfVoiceModeRef.current = 'preset'; try { localStorage.setItem(ELF_VOICE_MODE_STORAGE, 'preset'); } catch {} setFishVoiceStatus('已選預設聲音（雲端小女孩版，需金鑰）。'); }}>{elfVoiceMode === 'preset' ? '● ' : '○ '}{lang === 'zh' ? '預設聲音' : 'Preset voice'}</button>
                      <button type="button" disabled={!(fishVoiceLinked && customVoiceId)} aria-disabled={!(fishVoiceLinked && customVoiceId)} title={!(fishVoiceLinked && customVoiceId) ? (lang === 'zh' ? '尚未建立：先錄製或上傳聲音並建立' : 'Not created yet: record or upload a voice first') : undefined} className={'elf-voice-option' + (elfVoiceMode === 'custom' && fishVoiceLinked && customVoiceId ? ' selected' : '')} data-testid="elf-voice-custom-btn" aria-pressed={elfVoiceMode === 'custom' && fishVoiceLinked && !!customVoiceId} onClick={() => { if (!(fishVoiceLinked && customVoiceId)) return; setElfVoiceMode('custom'); elfVoiceModeRef.current = 'custom'; try { localStorage.setItem(ELF_VOICE_MODE_STORAGE, 'custom'); } catch {} setFishVoiceStatus('已選自訂聲音（克隆雲端聲，需金鑰）。'); }}>{elfVoiceMode === 'custom' && fishVoiceLinked && customVoiceId ? '● ' : '○ '}{lang === 'zh' ? '自訂聲音' : 'Custom voice'}</button>
                    </div>
                    <p className="fish-voice-status fish-voice-status-main" data-testid="fish-voice-status" role="status" aria-live="polite">
                      {fishVoiceStatus || (fishVoiceLinked
                        ? (lang === 'zh' ? '狀態：已保存金鑰。' : 'Status: key saved; elf voice is preferred.')
                        : (lang === 'zh' ? '狀態：未保存金鑰，用手機內建語音（不用金鑰）。' : 'Status: no key saved; using the built-in device voice (no key needed).'))}
                    </p>
                    {!(fishVoiceLinked && customVoiceId) && (
                      <p className="fish-voice-status" data-testid="elf-voice-custom-hint">{lang === 'zh' ? '自訂聲音尚未建立：保存金鑰後，錄製或上傳聲音並建立完成，才能點選自訂聲音與試聽專屬聲音。' : 'Custom voice is not created yet: save the key, then record or upload a voice and finish creating it.'}</p>
                    )}
                    <input
                      className="engineer-input fish-voice-input"
                      data-testid="fish-voice-key-input"
                      type="password"
                      autoComplete="off"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      placeholder={fishVoiceLinked ? (lang === 'zh' ? '已保存；貼新金鑰可更換' : 'Key saved; paste a new key to replace it') : (lang === 'zh' ? '貼上 Fish Audio API 金鑰' : 'Paste Fish Audio API key')}
                      aria-label={lang === 'zh' ? 'Fish Audio API 金鑰' : 'Fish Audio API key'}
                      value={fishVoiceKeyInput}
                      onChange={(e) => setFishVoiceKeyInput(e.target.value)}
                    />
                    <div className="fish-voice-actions">
                      <button type="button" className="task-continue-btn" data-testid="fish-voice-save-btn" onClick={saveFishVoiceKey}>
                        {lang === 'zh' ? '保存金鑰' : 'Save key'}
                      </button>
                      <button type="button" disabled={!(fishVoiceLinked && customVoiceId)} aria-disabled={!(fishVoiceLinked && customVoiceId)} title={!(fishVoiceLinked && customVoiceId) ? (lang === 'zh' ? '尚未建立：先錄製或上傳聲音並建立' : 'Not created yet: record or upload a voice first') : undefined} className="task-continue-btn" data-testid="fish-voice-test-btn" onClick={testFishVoice}>
                        {lang === 'zh' ? '試聽專屬聲音' : 'Test elf voice'}
                      </button>
                      <button type="button" className="task-continue-btn" data-testid="elf-browser-voice-test-btn" onClick={testBrowserVoice}>
                        {lang === 'zh' ? '試聽手機內建語音' : 'Test built-in device voice'}
                      </button>
                      {fishVoiceLinked && (
                        <button type="button" className="task-done-btn" data-testid="fish-voice-clear-btn" onClick={clearFishVoiceKey}>
                          {lang === 'zh' ? '清除金鑰' : 'Clear key'}
                        </button>
                      )}
                    </div>
                    <p className="fish-voice-status">{lang === 'zh' ? '錄製自己的聲音：念「哈囉，我是小精靈，今天也要陪你一起生活喔，有什麼需要告訴我一聲就好。」' : 'Record your voice: say a short greeting sentence.'}</p>
                    <div className="fish-voice-actions">
                      {voiceRecording ? (
                        <button type="button" className="task-continue-btn" data-testid="elf-voice-record-stop-btn" onClick={stopVoiceRecording}>{lang === 'zh' ? '停止錄音' : 'Stop recording'}</button>
                      ) : (
                        <button type="button" className="task-continue-btn" data-testid="elf-voice-record-btn" onClick={() => void startVoiceRecording()}>{voiceSampleUrl ? (lang === 'zh' ? '重新錄製' : 'Record again') : (lang === 'zh' ? '開始錄製' : 'Start recording')}</button>
                      )}
                      <label className="task-continue-btn elf-voice-upload-label">
                        {lang === 'zh' ? '上傳聲音檔' : 'Upload voice file'}
                        <input type="file" accept="audio/*" data-testid="elf-voice-upload-input" style={{ display: 'none' }} onChange={(e) => { const f = e.target.files?.[0]; if (f) setVoiceSample(f, f.name); e.target.value = ''; }} />
                      </label>
                      <button type="button" disabled={!fishVoiceLinked || !voiceSampleUrl || voiceCreating || voiceRecording} className="task-continue-btn" data-testid="elf-voice-create-btn" onClick={() => void createCustomVoice()}>
                        {voiceCreating ? (lang === 'zh' ? '建立並套用中…' : 'Creating…') : (lang === 'zh' ? '建立並套用自訂聲音' : 'Create and apply custom voice')}
                      </button>
                      {!!customVoiceId && (
                        <button type="button" className="task-done-btn" data-testid="elf-voice-clear-custom-btn" onClick={clearCustomVoice}>{lang === 'zh' ? '清除自訂聲音' : 'Clear custom voice'}</button>
                      )}
                    </div>
                    {voiceSampleUrl && (
                      <audio className="elf-voice-sample" data-testid="elf-voice-sample-audio" controls src={voiceSampleUrl} />
                    )}
                  </div>

                  <div className="setting-card setting-row" data-testid="setting-engineer-mode">
                    <div>
                      <p className="setting-label">{lang === 'zh' ? (engineerMode ? '工程師模式' : '進階模式') : (engineerMode ? 'Engineer mode' : 'Advanced mode')}</p>
                      <p className="setting-desc">{lang === 'zh' ? (engineerMode ? '關閉後隱藏工程師按鈕與指令串流紀錄' : '開啟後顯示進階工具按鈕與紀錄') : (engineerMode ? 'Hide engineer button and command stream' : 'Show advanced tools and records')}</p>
                    </div>
                    <button type="button" className={`toggle ${engineerMode ? 'on' : ''}`} data-testid="engineer-mode-toggle" aria-label={lang === 'zh' ? (engineerMode ? '工程師模式' : '進階模式') : 'Advanced mode'} aria-pressed={engineerMode} onClick={() => setEngineerMode((v) => !v)}>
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
                    {freeModels.map((m, i) => (
                      <div className="model-card" key={m}>
                        <div className="model-top">
                          <p className="model-name">{m}</p>
                          <span className="model-status blue">{lang === 'zh' ? `免費・優先 ${i + 1}` : `Free · #${i + 1}`}</span>
                        </div>
                        <div className="model-meta">{lang === 'zh' ? 'OpenRouter 免費模型，輪替/備援，絕不用付費模型' : 'OpenRouter free model, rotation/fallback, never paid'}</div>
                      </div>
                    ))}
                    <div className="model-card" data-testid="demo-model-card">
                      <div className="model-top">
                        <p className="model-name">{lang === 'zh' ? '免費示範 AI' : 'Free demo AI'}</p>
                        <span className="model-status green">{linked ? (lang === 'zh' ? '備援' : 'Fallback') : (lang === 'zh' ? '未連結時使用' : 'When unlinked')}</span>
                      </div>
                      <div className="model-meta">{lang === 'zh' ? '未連結 OpenRouter 時的真 AI 示範，額度有限' : 'Real-AI demo when OpenRouter is unlinked, limited quota'}</div>
                    </div>
                    <div className="model-card local-model-card" data-testid="local-model-card">
                      <div className="model-top">
                        <span className="model-status purple">{localEndpoint && localModelName ? (lang === 'zh' ? '企業保密・本地' : 'Private · Local') : (lang === 'zh' ? '未設定' : 'Not set')}</span>
                        <p className="model-name">{lang === 'zh' ? '本地端模型' : 'Local Model'}</p>
                      </div>
                      <div className="model-meta">{lang === 'zh' ? '資料不出公司，適合企業保密。支援 Ollama / LM Studio 相容 API，端點只存你的瀏覽器。' : 'Data stays in your company. Ollama / LM Studio compatible API.'}</div>
                      <input className="engineer-input local-input" data-testid="local-endpoint-input" type="text" placeholder="http://localhost:11434" aria-label={lang === 'zh' ? '本地端點' : 'Local endpoint'} value={localEndpoint} onChange={(e) => { setLocalEndpoint(e.target.value); saveLocalCfg(e.target.value, localModelName, preferLocal); }} />
                      <input className="engineer-input local-input" data-testid="local-model-input" type="text" placeholder={lang === 'zh' ? '模型名稱，例如 qwen2.5' : 'Model name'} aria-label={lang === 'zh' ? '本地模型名稱' : 'Local model name'} value={localModelName} onChange={(e) => { setLocalModelName(e.target.value); saveLocalCfg(localEndpoint, e.target.value, preferLocal); }} />
                      <div className="task-item-actions">
                        <button type="button" className="task-continue-btn" data-testid="local-test-btn" onClick={() => void testLocalModel()}>{lang === 'zh' ? '測試連線' : 'Test'}</button>
                        <button type="button" className="task-done-btn" data-testid="local-prefer-btn" aria-pressed={preferLocal} onClick={() => { const next = !preferLocal; setPreferLocal(next); saveLocalCfg(localEndpoint, localModelName, next); showHint(next ? (lang === 'zh' ? '對話/派工優先使用本地模型，資料只送到你的本地端點' : 'Local model preferred') : (lang === 'zh' ? '已取消本地優先' : 'Local preference off')); }}>{preferLocal ? '✓ ' : ''}{lang === 'zh' ? '本地優先' : 'Prefer local'}</button>
                      </div>
                      <p className="product-meta" data-testid="local-status">{localStatus || (lang === 'zh' ? '狀態：未設定（填端點與模型後按測試連線）' : 'Status: not set')}</p>
                    </div>
                  </div>

                  <div className="engineer-section respec-section" data-testid="respec-section">
                    <button type="button" className="task-continue-btn" data-testid="respec-btn" disabled={respec.loading} onClick={() => void respecFreeModels()}>
                      🔄 {respec.loading ? (lang === 'zh' ? '查詢中…' : 'Checking…') : (lang === 'zh' ? '重新指定前三免費模型' : 'Re-select top-3 free models')}
                    </button>
                    {respec.error && <div className="dispatch-error" data-testid="respec-error" role="alert">{respec.error}</div>}
                    {respec.candidates.length === 3 && (
                      <div className="respec-compare" data-testid="respec-compare">
                        <p className="engineer-section-title">{lang === 'zh' ? '新舊對照（確認後才套用，不會默默更換）' : 'Compare (applies only after you confirm)'}</p>
                        {[0, 1, 2].map((i) => (
                          <p key={i} className="product-meta">{lang === 'zh' ? `優先 ${i + 1}` : `#${i + 1}`}：{freeModels[i]} → <strong>{respec.candidates[i]}</strong></p>
                        ))}
                        <div className="task-item-actions">
                          <button type="button" className="task-continue-btn" data-testid="respec-apply-btn" onClick={applyRespec}>{lang === 'zh' ? '確認套用' : 'Apply'}</button>
                          <button type="button" className="task-done-btn" data-testid="respec-cancel-btn" onClick={() => setRespec({ loading: false, candidates: [], error: '' })}>{lang === 'zh' ? '保留舊指定' : 'Keep current'}</button>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="engineer-section">
                    <p className="engineer-section-title">{t.dispatchTitle}</p>
                    <div className="dispatch-grid">
                      <div className="dispatch-item"><strong>{linked ? (lang === 'zh' ? 'OpenRouter 已連結・前三免費模型輪替' : 'OpenRouter linked · top-3 free rotation') : (lang === 'zh' ? 'OpenRouter 未連結・免費示範 AI' : 'OpenRouter unlinked · free demo AI')}</strong></div>
                      <div className="dispatch-item">{lang === 'zh' ? '失敗自動重試並備援下一個免費模型' : 'Auto retry and fallback to next free model'}</div>
                      <div className="dispatch-item">{lang === 'zh' ? '費用：免費模型，不花錢' : 'Cost: free models only'}</div>
                      <div className="dispatch-item">{lang === 'zh' ? '派工→工人製作→監工評分→成品上架' : 'Dispatch → worker → scoring → shelf'}</div>
                    </div>
                  </div>

                  <div className="engineer-section" data-testid="engineer-groups">
                    {([
                      { id: 'dispatch', title: lang === 'zh' ? '🚀 派工' : '🚀 Dispatch', items: [
                        { icon: '🚀', label: lang === 'zh' ? '派工製作' : 'Dispatch', testid: 'eng-dispatch-btn', onClick: () => void runDispatch() },
                        { icon: '📋', label: lang === 'zh' ? '查進度' : 'Progress', testid: 'eng-progress-btn', onClick: () => { const open = tasks.filter((x) => x.status !== '已完成' && x.status !== 'Done' && x.status !== '已取消' && x.status !== 'Cancelled'); const lines = lang === 'zh' ? [`目前狀態：${dispatchBusy ? '派工製作中…' : '閒置'}`, `任務：共 ${tasks.length} 個，未完成 ${open.length} 個`, ...open.slice(0, 5).map((x) => `・「${x.title}」${x.status}`), `成品架：${products.filter((x) => !x.isPrivate).length} 件，保險箱：${products.filter((x) => x.isPrivate).length} 件`] : [`Status: ${dispatchBusy ? 'dispatching…' : 'idle'}`, `Tasks: ${tasks.length}, open ${open.length}`, `Shelf: ${products.filter((x) => !x.isPrivate).length}, vault: ${products.filter((x) => x.isPrivate).length}`]; setEngResult({ title: lang === 'zh' ? '📋 目前進度' : '📋 Progress', lines }); pushStream(`進度：任務 ${tasks.length} 個、成品 ${products.filter((x) => !x.isPrivate).length} 件、保險箱 ${products.filter((x) => x.isPrivate).length} 件`); } },
                        { icon: '⭐', label: lang === 'zh' ? '監工評分' : 'Score', testid: 'eng-score-btn', onClick: () => { const latest = products[0]; if (!latest) { setEngResult({ title: lang === 'zh' ? '⭐ 監工評分' : '⭐ Score', lines: [lang === 'zh' ? '目前沒有成品，也就沒有評分。先在下方寫一句需求，按「派工製作」完成一件成品後，監工會評分。' : 'No product yet, so no score. Dispatch one first.'] }); return; } setEngResult({ title: lang === 'zh' ? '⭐ 監工評分中' : '⭐ Scoring', lines: [lang === 'zh' ? `正在評分：「${latest.title}」…` : `Scoring: "${latest.title}"…`, latest.score !== null && latest.score !== undefined ? (lang === 'zh' ? `上次分數：${latest.score} 分` : `Last score: ${latest.score}`) : (lang === 'zh' ? '上次：待重評' : 'Last: pending')] }); void rescoreProduct(latest); } },
                        { icon: '📦', label: lang === 'zh' ? '打包上架' : 'Shelf', testid: 'eng-shelf-btn', onClick: () => { const shelfCount = products.filter((x) => !x.isPrivate).length; if (shelfCount === 0) { setEngResult({ title: lang === 'zh' ? '📦 打包上架' : '📦 Shelf', lines: [lang === 'zh' ? '成品架目前是 0 件，沒有可上架的成品。先在下方寫一句需求，按「派工製作」，完成後會自動上架。' : 'Shelf is empty (0). Dispatch a job first.'] }); return; } setEngResult({ title: lang === 'zh' ? '📦 打包上架' : '📦 Shelf', lines: [lang === 'zh' ? `成品架已有 ${shelfCount} 件，已為你打開成品架。` : `Shelf has ${shelfCount} items; opening shelf.`] }); openPanel('shelf'); } },
                      ]},
                      { id: 'tools', title: lang === 'zh' ? '🧰 工具' : '🧰 Tools', items: [
                        { icon: '🌿', label: lang === 'zh' ? 'Git 版本控制' : 'Git', testid: 'eng-tool-git-btn', onClick: () => { setSelectedTool('git'); setToolDetail('git'); openPanel('tools'); } },
                        { icon: '✨', label: lang === 'zh' ? '技能 Skill' : 'Skill', testid: 'eng-tool-skill-btn', onClick: () => { setSelectedTool('skill'); setToolDetail('skill'); openPanel('tools'); } },
                        { icon: '🔌', label: lang === 'zh' ? 'MCP 萬用插座' : 'MCP', testid: 'eng-tool-mcp-btn', onClick: () => { setSelectedTool('mcp'); setToolDetail('mcp'); openPanel('tools'); } },
                      ]},
                    ] as const).map((group) => (
                      <div className="eng-group" key={group.id}>
                        <button type="button" className="eng-group-head" data-testid={`eng-group-${group.id}`} aria-expanded={!!engGroupOpen[group.id]} onClick={() => setEngGroupOpen((prev) => ({ ...prev, [group.id]: !prev[group.id] }))}>
                          <span>{group.title}</span><span aria-hidden="true">{engGroupOpen[group.id] ? '▾' : '▸'}</span>
                        </button>
                        {engGroupOpen[group.id] && (
                          <div className="eng-btn-grid">
                            {group.items.map((item) => (
                              <button key={item.testid} type="button" className="eng-btn" data-testid={item.testid} disabled={dispatchBusy && item.testid === 'eng-dispatch-btn'} onClick={item.onClick}>
                                <span className="eng-btn-icon" aria-hidden="true">{item.icon}</span>
                                <span className="eng-btn-label">{dispatchBusy && item.testid === 'eng-dispatch-btn' ? (lang === 'zh' ? '製作中…' : 'Working…') : item.label}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                    {engResult && (
                      <div className="eng-result-card" data-testid="eng-result-card" role="status">
                        <div className="eng-result-head"><strong>{engResult.title}</strong><button type="button" className="eng-result-close" data-testid="eng-result-close" aria-label={lang === 'zh' ? '關閉結果' : 'Close result'} onClick={() => setEngResult(null)}>✕</button></div>
                        {engResult.lines.map((line, i) => <p key={i} className="eng-result-line">{line}</p>)}
                      </div>
                    )}
                    {dispatchError && (
                      <div className="dispatch-error" data-testid="dispatch-error" role="alert">
                        <p>{dispatchError}</p>
                        <button type="button" className="task-continue-btn" data-testid="dispatch-retry-btn" disabled={dispatchBusy} onClick={() => void runDispatch(lastDispatchReq)}>
                          {lang === 'zh' ? '🔁 重試派工' : '🔁 Retry'}
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="engineer-section">
                    <p className="engineer-section-title">{lang === 'zh' ? '需求（一句話）' : 'Request (one sentence)'}</p>
                    <div className="engineer-input-row">
                      <input
                        ref={engineerInputRef}
                        data-testid="engineer-request-input"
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
                      <button type="button" className="chat-clear-btn" data-testid="eng-clear-stream-btn" disabled={streamLines.length === 0} onClick={() => setConfirmState({ type: 'clearStream' })}>{lang === 'zh' ? '🧹 清除串流' : '🧹 Clear stream'}</button>
                      <span className="log-time" data-testid="log-time">{(() => { const last = streamLines[streamLines.length - 1] || ''; const m = last.match(/^\[(\d{2}:\d{2})(?::\d{2})?\]/); return m ? (lang === 'zh' ? `今天 ${m[1]}` : `Today ${m[1]}`) : (lang === 'zh' ? '尚無紀錄' : 'No records yet'); })()}</span>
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
                      <span>{t.taskPending(tasks.filter((x) => x.status !== '已完成' && x.status !== 'Done' && x.status !== '已取消' && x.status !== 'Cancelled').length)}</span>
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
                          </div>
                          {(task.status === '已完成' || task.status === 'Done') && (
                            <div className="task-item-meta" data-testid="task-completed-meta">
                              <span>{lang === 'zh' ? `完成時間：${task.completedAt || '—'}` : `Completed: ${task.completedAt || '—'}`}</span>
                              {task.productId && (
                                <button type="button" className="task-continue-btn" data-testid="task-product-link" onClick={() => { const prod = products.find((x) => x.id === task.productId); setOpenProductId(task.productId || null); openPanel(prod && prod.isPrivate ? 'vault' : 'shelf'); }}>
                                  {lang === 'zh' ? `🎁 查看成品：${task.productTitle || task.title}` : `🎁 View product: ${task.productTitle || task.title}`}
                                </button>
                              )}
                            </div>
                          )}
                          {(task.status === '已取消' || task.status === 'Cancelled') && (
                            <div className="task-item-meta" data-testid="task-cancelled-meta">{lang === 'zh' ? '已取消，不會派工製作。' : 'Cancelled; will not be dispatched.'}</div>
                          )}
                          {task.status !== '已完成' && task.status !== 'Done' && task.status !== '已取消' && task.status !== 'Cancelled' && (
                            <div className="task-item-actions">
                              <button
                                type="button"
                                className="task-continue-btn"
                                data-testid="task-continue-btn"
                                disabled={chatBusy || dispatchBusy}
                                onClick={() => void continueTask(task)}
                              >
                                {lang === 'zh' ? '▶ 繼續' : '▶ Continue'}
                              </button>
                              <button
                                type="button"
                                className="task-done-btn"
                                data-testid="task-cancel-btn"
                                onClick={() => setConfirmState({ type: 'cancelTask', id: task.id, title: task.title })}
                              >
                                {lang === 'zh' ? '取消' : 'Cancel'}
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
                <div data-testid="shelf-panel">
                  {products.filter((x) => !x.isPrivate).length === 0 && <div className="simple-panel-text">{lang === 'zh' ? engineerMode ? '成品架還是空的。到工程師模式按「派工製作」，成品會出現在這裡。' : '成品架還是空的。跟小精靈說你想做什麼，成品會出現在這裡。' : engineerMode ? 'Shelf is empty. Dispatch a job in Engineer mode.' : 'Shelf is empty. Tell the elf what you want to make.'}</div>}
                  {products.filter((x) => !x.isPrivate).map((prod) => (
                    <article key={prod.id} className="product-card" data-testid="product-card">
                      <button type="button" className="product-head" onClick={() => setOpenProductId(openProductId === prod.id ? null : prod.id)} aria-expanded={openProductId === prod.id}>
                        <span>🎁 {prod.title}</span>
                        <span className="product-score">{prod.score !== null ? `⭐ ${prod.score} 分` : (lang === 'zh' ? '評分待重評' : 'Score pending')}</span>
                      </button>
                      <p className="product-meta">{prod.createdAt}{engineerMode ? `・${prod.source}` : ''}{prod.scoreReason ? `・${prod.scoreReason}` : ''}</p>
                      {openProductId === prod.id && <div className="product-content" data-testid="product-content">{prod.content}</div>}
                      <div className="task-item-actions">
                        <button type="button" className="task-continue-btn" data-testid="product-to-vault-btn" onClick={() => moveProduct(prod, true)}>🔐 {lang === 'zh' ? '移入保險箱' : 'To vault'}</button>
                        {prod.score === null && <button type="button" className="task-done-btn" data-testid="product-rescore-btn" disabled={dispatchBusy} onClick={() => void rescoreProduct(prod)}>⭐ {lang === 'zh' ? '重新評分' : 'Rescore'}</button>}
                      </div>
                    </article>
                  ))}
                </div>
              )}

              {panel === 'cabinet' && (
                <div data-testid="cabinet-panel">
                  {cards.length === 0
                    ? <div className="simple-panel-text">{lang === 'zh' ? '還沒有收藏卡。去遊樂場打贏精靈王者棋盤就能獲得！' : 'No cards yet. Win the board game!'}</div>
                    : <div className="card-cabinet" data-testid="card-cabinet">{cards.map((c) => <div key={c.name} className="collect-card" data-testid="collect-card">🃏 {c.name}<span>{c.rarity} ×{c.count}</span></div>)}</div>}
                </div>
              )}

              {panel === 'vault' && (
                <div data-testid="vault-panel">
                  <p className="news-note">{lang === 'zh' ? '保險箱裡的私人專案不公開、不上成品架，只有你看得到。' : 'Private projects in the vault are not public.'}</p>
                  {products.filter((x) => x.isPrivate).length === 0 && <div className="simple-panel-text">{lang === 'zh' ? '保險箱是空的。在成品架點「移入保險箱」就能把私人專案鎖進來。' : 'Vault is empty.'}</div>}
                  {products.filter((x) => x.isPrivate).map((prod) => (
                    <article key={prod.id} className="product-card" data-testid="vault-product-card">
                      <button type="button" className="product-head" onClick={() => setOpenProductId(openProductId === prod.id ? null : prod.id)} aria-expanded={openProductId === prod.id}>
                        <span>🔐 {prod.title}</span>
                        <span className="product-score">{prod.score !== null ? `⭐ ${prod.score} 分` : (lang === 'zh' ? '評分待重評' : 'Score pending')}</span>
                      </button>
                      <p className="product-meta">{prod.createdAt}{engineerMode ? `・${prod.source}` : ''}</p>
                      {openProductId === prod.id && <div className="product-content">{prod.content}</div>}
                      <div className="task-item-actions">
                        <button type="button" className="task-continue-btn" data-testid="product-from-vault-btn" onClick={() => moveProduct(prod, false)}>🎁 {lang === 'zh' ? '移出到成品架' : 'To shelf'}</button>
                      </div>
                    </article>
                  ))}
                </div>
              )}

              {panel === 'tools' && (
                <div data-testid="tools-panel">
                  <p className="news-note">{lang === 'zh' ? '連結前小精靈一定先問你，碰帳號、檔案或錢之前必須你點頭。不會假裝已連結。' : 'Always asks first, never fakes a link.'}</p>
                  {TOOL_CARDS.filter((tool) => !selectedTool || tool.id === selectedTool).map((tool) => {
                    const enabled = enabledTools.includes(tool.id);
                    return (
                      <article key={tool.id} className="product-card" data-testid={`tool-card-${tool.id}`}>
                        <div className="product-head" style={{ cursor: 'default' }}>
                          <span>{tool.icon} {tool.name}</span>
                          <span className="product-score">{enabled ? (lang === 'zh' ? '已啟用（本機）' : 'Enabled (local)') : (lang === 'zh' ? '未啟用' : 'Off')}</span>
                        </div>
                        <p className="product-meta">{tool.plain}</p>
                        <p className="product-meta">{tool.can}</p>
                        {tool.id === 'git' && (
                          <>
                            <p className="product-meta" data-testid="git-link-status">{lang === 'zh' ? 'GitHub：未連結（完整授權開發中）・GitLab：未連結（完整授權開發中）' : 'GitHub: not linked (full authorization in development) · GitLab: not linked (full authorization in development)'}</p>
                            <p className="product-meta" data-testid="git-link-steps">{lang === 'zh' ? '按「連結 GitHub／GitLab」會先在這裡顯示說明，不會直接跳到官方網站。完整授權還在開發中，目前狀態是未連結。' : 'Tapping Link GitHub/GitLab shows guidance here first; it will not jump straight to the official site. Full authorization is in development and status is not linked.'}</p>
                            {gitGuide && (
                              <div className="git-guide-card" data-testid="git-link-guide" role="note">
                                <p className="git-guide-title">{lang === 'zh' ? `連結 ${gitGuide === 'github' ? 'GitHub' : 'GitLab'}：完整授權開發中` : `Link ${gitGuide === 'github' ? 'GitHub' : 'GitLab'}: full authorization in development`}</p>
                                <p>{lang === 'zh' ? `為什麼之前會看到 ${gitGuide === 'github' ? 'GitHub Dashboard' : 'GitLab 首頁'}？因為你的瀏覽器已經登入 ${gitGuide === 'github' ? 'GitHub' : 'GitLab'}，開啟官方網站首頁就會直接顯示你帳號的畫面；平台還沒有註冊授權應用，所以不會出現授權頁。這不是你操作錯誤。` : 'You saw your account home page because your browser is already signed in and no authorization app is registered yet, so no authorization page appears. This is not your mistake.'}</p>
                                <p>{lang === 'zh' ? '目前不用在官方網站做任何事，也不用找授權按鈕。狀態維持「未連結（完整授權開發中）」。等完整授權做好後，會在這裡一步一步帶你完成，授權成功才會顯示已連結。' : 'You do not need to do anything on the official site now. Status stays not linked until full authorization is ready and verified.'}</p>
                                <div className="task-item-actions git-guide-actions">
                                  <button type="button" className="task-continue-btn" data-testid="git-guide-back-btn" onClick={() => setGitGuide('')}>{lang === 'zh' ? '返回' : 'Back'}</button>
                                  <button type="button" className="task-done-btn git-guide-official-btn" data-testid="git-guide-official-btn" onClick={() => { const siteName = gitGuide === 'github' ? 'GitHub' : 'GitLab'; window.open(gitGuide === 'github' ? 'https://github.com/' : 'https://gitlab.com/', '_blank', 'noopener,noreferrer'); showHint(lang === 'zh' ? `已開啟 ${siteName} 官方網站；已登入時會看到帳號首頁，不用做任何事，回平台按返回即可。` : `${siteName} official site opened; no action is needed there.`); }}>{lang === 'zh' ? '開啟官方網站（不用做任何事）' : 'Open official site (no action needed)'}</button>
                                </div>
                              </div>
                            )}
                          </>
                        )}
                        {toolDetail === tool.id && <div className="product-content" data-testid={`tool-detail-${tool.id}`}>{engineerMode ? tool.detail : tool.detail.replace('工程師細節：', '細節：')}</div>}
                        <div className="task-item-actions">
                          <button type="button" className="task-done-btn" data-testid={`tool-detail-btn-${tool.id}`} onClick={() => setToolDetail(toolDetail === tool.id ? '' : tool.id)}>{lang === 'zh' ? (engineerMode ? '工程師細節' : '更多細節') : 'Details'}</button>
                          <button type="button" className="task-continue-btn" data-testid={`tool-connect-btn-${tool.id}`} onClick={() => setToolConfirm({ id: tool.id, name: tool.name, perm: tool.perm })}>
                            {enabled ? (lang === 'zh' ? '停用' : 'Disable') : (lang === 'zh' ? '啟用' : 'Enable')}
                          </button>
                          {tool.id === 'git' && (
                            <>
                              <button type="button" className="task-done-btn" data-testid="tool-github-btn" onClick={() => { setGitGuide('github'); }}>
                                {lang === 'zh' ? '連結 GitHub' : 'Link GitHub'}
                              </button>
                              <button type="button" className="task-done-btn" data-testid="tool-gitlab-btn" onClick={() => { setGitGuide('gitlab'); }}>
                                {lang === 'zh' ? '連結 GitLab' : 'Link GitLab'}
                              </button>
                            </>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              {panel === 'game' && (
                <div data-testid="game-panel">
                  <p className="news-note">{lang === 'zh' ? '精靈王者棋盤：擲骰＋出牌，先到第 20 格或打倒小精靈獲勝，贏得收藏卡。' : 'Elf King Board: dice + cards. First to KO or reach tile 20 wins a collectible card.'}</p>
                  <div className="game-board" data-testid="game-board">
                    <div className="game-side" data-testid="game-side-player"><div className="game-side-avatar" aria-hidden="true">🧑</div><div className="game-side-line">{lang === 'zh' ? '你' : 'You'} ❤️ {game.php}・{lang === 'zh' ? '第' : 'Tile'} {game.ppos} {lang === 'zh' ? '格' : ''}</div><div className="game-bar"><span style={{ width: `${Math.max(0, game.php * 5)}%` }} /></div></div>
                    <div className="game-side" data-testid="game-side-elf"><div className="game-side-avatar" aria-hidden="true"><img className="game-elf-avatar" src={`${BASE}/assets/elves/head-01.png?v=20270102-elfall`} alt="" /></div><div className="game-side-line">{lang === 'zh' ? '小精靈' : 'Elf'} ❤️ {game.ahp}・{lang === 'zh' ? '第' : 'Tile'} {game.apos} {lang === 'zh' ? '格' : ''}</div><div className="game-bar ai"><span style={{ width: `${Math.max(0, game.ahp * 5)}%` }} /></div></div>
                  </div>
                  <div className="game-cards">
                    {GAME_CARDS.map((c) => (
                      <button key={c.id} type="button" data-testid={`game-card-${c.id}`} className={`game-card-btn ${selectedGameCard === c.id ? 'active' : ''}`} aria-pressed={selectedGameCard === c.id} onClick={() => setSelectedGameCard(c.id)}>
                        <span>{c.name}</span><small>{c.desc}</small>
                      </button>
                    ))}
                  </div>
                  <div className="task-item-actions">
                    <button type="button" className="task-continue-btn" data-testid="game-roll-btn" disabled={!!game.over} onClick={playGameTurn}>🎲 {lang === 'zh' ? '擲骰出牌' : 'Roll & play'}</button>
                    <button type="button" className="task-done-btn" data-testid="game-reset-btn" onClick={() => setGame({ php: 20, ahp: 20, ppos: 0, apos: 0, log: [], over: '', rewarded: false })}>🔁 {lang === 'zh' ? '重新開始' : 'Restart'}</button>
                  </div>
                  <div className="game-result-slot">{game.over && <div className="simple-panel-text" data-testid="game-result">{game.over === 'win' ? (lang === 'zh' ? '🏆 你贏了！收藏卡已放進展示櫃。' : '🏆 You win! Card added to cabinet.') : (lang === 'zh' ? '小精靈贏了，再來一局！' : 'Elf wins. Rematch!')}</div>}</div>
                  <div className="game-log" data-testid="game-log">
                    {game.log.length === 0 ? <div>{lang === 'zh' ? '選一張牌，按擲骰出牌開始對戰！' : 'Pick a card and roll!'}</div> : game.log.map((l, i) => <div key={i}>{l}</div>)}
                  </div>
                </div>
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
      {toolConfirm && (
        <div className="confirm-overlay" data-testid="tool-confirm" role="dialog" aria-modal="true" onClick={(e) => { if (e.target === e.currentTarget) setToolConfirm(null); }}>
          <div className="confirm-card">
            <h3>{lang === 'zh' ? `確認：${toolConfirm.name}` : `Confirm: ${toolConfirm.name}`}</h3>
            <p>{toolConfirm.perm}</p>
            <p>{lang === 'zh' ? '碰你的帳號、檔案或錢之前，我一定先問你，不會自己偷偷連。' : 'I will always ask before touching your account, files or money.'}</p>
            <div className="confirm-actions">
              <button type="button" className="confirm-cancel" data-testid="tool-confirm-cancel" onClick={() => setToolConfirm(null)}>{lang === 'zh' ? '先不要' : 'Not now'}</button>
              <button type="button" className="confirm-ok" data-testid="tool-confirm-ok" onClick={() => {
                const id = toolConfirm.id;
                setToolConfirm(null);
                if (id === 'github' || id === 'gitlab') {
                  setGitGuide(id as 'github' | 'gitlab');
                 
                } else {
                  const next = enabledTools.includes(id) ? enabledTools.filter((x) => x !== id) : [...enabledTools, id];
                  setEnabledTools(next);
                  try { localStorage.setItem('kw_stage2_tools_v1', JSON.stringify(next)); } catch {}
                  pushStream(`工具：${toolConfirm.name} ${next.includes(id) ? '已啟用（本機）' : '已停用'}`);
                }
              }}>{lang === 'zh' ? '我同意，繼續' : 'I agree'}</button>
            </div>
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
            <h3>{confirmState.type === 'buy' ? t.buyConfirmTitle : confirmState.type === 'clearTasks' ? (lang === 'zh' ? '清除全部任務？' : 'Clear all tasks?') : confirmState.type === 'clearStream' ? (lang === 'zh' ? '清除執行日誌串流？' : 'Clear run log stream?') : confirmState.type === 'cancelTask' ? (lang === 'zh' ? '取消這個任務？' : 'Cancel this task?') : t.deleteConfirmTitle}</h3>
            <p>{confirmState.type === 'buy' ? t.buyConfirmBody(confirmState.displayName, confirmState.price) : confirmState.type === 'clearTasks' ? (lang === 'zh' ? `將清除 ${tasks.length} 個任務，無法復原。訊息紀錄不會受影響。` : `This clears ${tasks.length} task(s) and cannot be undone. Messages are kept.`) : confirmState.type === 'clearStream' ? (lang === 'zh' ? '將清除目前執行日誌串流，無法復原。' : 'This clears the current run log stream.') : confirmState.type === 'cancelTask' ? (lang === 'zh' ? `「${confirmState.title}」將標示為已取消，不會顯示完成，也不會派工製作。` : `"${confirmState.title}" will be marked cancelled, not done.`) : t.deleteConfirmBody}</p>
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
function panelTitle(panel: PanelName, lang: Lang, edition: NewsEdition = 'morning'): string {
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
    case 'cabinet':
      return lang === 'zh' ? '收藏展示櫃' : 'Card Cabinet';
    case 'news':
      return lang === 'zh' ? `小精靈${NEWS_EDITION_ZH[edition]}` : NEWS_EDITION_EN[edition];
    case 'vault':
      return lang === 'zh' ? '保險箱' : 'Vault';
    case 'tools':
      return lang === 'zh' ? '工具' : 'Tools';
    case 'game':
      return lang === 'zh' ? '精靈王者棋盤' : 'Elf King Board';
  }
}

function panelSub(panel: PanelName, lang: Lang, edition: NewsEdition = 'morning'): string {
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
    case 'cabinet':
      return lang === 'zh' ? '打贏棋盤獲得的收藏卡都在這裡' : 'Collectible cards won from the board game';
    case 'news':
      return lang === 'zh' ? `現在是${NEWS_EDITION_ZH[edition]}，內容跟時段更新` : `${NEWS_EDITION_EN[edition]}, updated by time of day`;
    case 'vault':
      return lang === 'zh' ? '私人專案，不公開' : 'Private projects, not public';
    case 'tools':
      return lang === 'zh' ? 'Git・Skill・MCP，一句話串接' : 'Git, Skill, MCP in one sentence';
    case 'game':
      return lang === 'zh' ? '遊樂場桌遊，對戰小精靈' : 'Playground board game vs the elf';
  }
}
