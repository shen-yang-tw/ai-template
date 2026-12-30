// intent.ts — 酷酷窩 Stage 3 意圖分類純函式（見 SDD-STAGE3.md §1.1、§2）
// 工具鏈限定：僅使用可抹除的 TypeScript 語法（type／interface／function），
// 不使用 enum／namespace，以便 Node 24 `node --test scripts/unit/*.test.ts` 直接執行。

export type Intent = 'chat' | 'task' | 'clarify';

const IDENTITY_ZH: string[] = [
  '你是誰',
  '你叫什麼',
  '你的名字',
  '你是什麼',
  '你是機器人嗎',
  '你是一個機器人嗎',
  '自我介紹',
  '介紹你自己',
  '介紹一下你自己',
];

const IDENTITY_EN: RegExp[] = [
  /\bwho\s+are\s+you\b/i,
  /\bwhat\s+are\s+you\b(?!\s+doing\b)/i,
  /\byour\s+name\b/i,
  /\bintroduce\s+yourself\b/i,
  /\bare\s+you\s+(?:a\s+)?robot\b/i,
  /\bare\s+you\s+(?:a\s+)?human\b/i,
];

const TASK_ZH: string[] = [
  '幫我',
  '幫忙',
  '整理',
  '收拾',
  '寫一',
  '寫個',
  '查一下',
  '搜尋',
  '找一下',
  '安排',
  '規劃',
  '計畫',
  '提醒我',
  '翻譯',
  '計算',
  '摘要',
  '總結',
  '報告',
  '寄信',
  '文件',
  '檔案',
  '清單',
  '補貨',
  '訂購',
  '預約',
  '記一下',
  '生成',
  '修改',
  '檢查',
  '比較',
  '分析',
];

const TASK_EN_RE =
  /\b(?:help\s+me|write|writing|find|search|organize|organise|tidy|remind|translate|plan|planning|schedule|calculate|summarize|summarise|report|send|email|check|review|fix|create|analyze|analyse|compare)\b/i;

const CHAT_ZH: string[] = [
  '你好',
  '嗨',
  '哈囉',
  '早安',
  '午安',
  '晚安',
  '謝謝',
  '再見',
  '我喜歡你',
  '想你',
  '陪我聊',
  '聊聊天',
  '說說話',
  '今天好嗎',
  '心情',
  '好累',
  '好開心',
  '無聊',
  '愛你',
  '抱抱',
  '在嗎',
  '你在做什麼',
  '你在幹嘛',
];

const CHAT_EN_RE =
  /\b(?:hello|hi|hey|good\s+morning|good\s+night|thanks|thank\s+you|how\s+are\s+you|how\s+are\s+you\s+doing|what\s+are\s+you\s+doing|chat\s+with\s+me|tired|bye|goodbye|i\s+like\s+you|miss\s+you|love\s+you)\b/i;

// 僅由「請求但沒有具體動作」的模糊片語組成時才視為 clarify。
const CLARIFY_PHRASES_RAW: string[] = [
  '可以幫我嗎',
  '可以幫忙嗎',
  '可以幫幫我嗎',
  '能不能幫我',
  '能幫我嗎',
  '拜託幫我',
  '拜託你幫我',
  '請幫我',
  '請幫幫我',
  '請幫忙',
  '麻煩幫我',
  '麻煩你幫我',
  '麻煩幫忙',
  '幫幫我',
  '幫我',
  '幫忙',
  '拜託',
  'can you help me',
  'could you help me',
  'would you help me',
  'please help me',
  'please help',
  'help me please',
  'help me',
];

const PUNCT_RE =
  /[\s.,!?;:'"`~@#$%^&*()_+\-=\[\]{}\\|<>\/，。！？、；：…～「」『』（）【】《》〈〉·—–－＿]/g;

function stripPunctAndSpace(text: string): string {
  return text.toLowerCase().replace(PUNCT_RE, '');
}

const CLARIFY_TOKENS: string[] = CLARIFY_PHRASES_RAW.map(stripPunctAndSpace)
  .filter((token) => token.length > 0)
  .sort((a, b) => b.length - a.length);

function normalizeText(text: string): string {
  return typeof text === 'string' ? text.trim() : '';
}

export function isIdentityQuestion(text: string): boolean {
  const trimmed = normalizeText(text);
  if (trimmed.length === 0) return false;
  for (const keyword of IDENTITY_ZH) {
    if (trimmed.includes(keyword)) return true;
  }
  const lower = trimmed.toLowerCase();
  for (const pattern of IDENTITY_EN) {
    if (pattern.test(lower)) return true;
  }
  return false;
}

function hasTaskKeyword(text: string): boolean {
  for (const keyword of TASK_ZH) {
    if (text.includes(keyword)) return true;
  }
  return TASK_EN_RE.test(text);
}

function hasChatKeyword(text: string): boolean {
  for (const keyword of CHAT_ZH) {
    if (text.includes(keyword)) return true;
  }
  return CHAT_EN_RE.test(text);
}

function isClarifyOnly(text: string): boolean {
  let rest = stripPunctAndSpace(text);
  if (rest.length === 0) return false;
  let changed = true;
  while (changed && rest.length > 0) {
    changed = false;
    for (const token of CLARIFY_TOKENS) {
      if (rest.includes(token)) {
        rest = rest.replace(token, '');
        changed = true;
        break;
      }
    }
  }
  return rest.length === 0;
}

export function isTaskRequest(text: string): boolean {
  const trimmed = normalizeText(text);
  if (trimmed.length === 0) return false;
  if (isIdentityQuestion(trimmed)) return false;
  if (isClarifyOnly(trimmed)) return false;
  return hasTaskKeyword(trimmed);
}

export function classifyIntent(text: string): Intent {
  const trimmed = normalizeText(text);
  if (trimmed.length === 0) return 'chat';

  // 1. 身份／自我介紹問題一律視為聊天。
  if (isIdentityQuestion(trimmed)) return 'chat';

  // 2. 只有模糊請求、沒有具體動作 → clarify。
  if (isClarifyOnly(trimmed)) return 'clarify';

  // 3. 具體工作任務（混合句如「你好，幫我整理檔案」也走 task）。
  if (hasTaskKeyword(trimmed)) return 'task';

  // 4. 明確聊天語句與其餘一般句子一律為聊天。
  if (hasChatKeyword(trimmed)) return 'chat';
  return 'chat';
}
