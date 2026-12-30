// intent.test.ts — Stage 3 意圖分類單元測試（SDD-STAGE3.md §1.1、§2、§7）
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  isIdentityQuestion,
  isTaskRequest,
  classifyIntent,
} from '../../src/lib/intent.ts';

test('空白與純空白字串 → chat，且不是 identity／task', () => {
  for (const text of ['', '   ', '\t\n ']) {
    assert.equal(classifyIntent(text), 'chat');
    assert.equal(isIdentityQuestion(text), false);
    assert.equal(isTaskRequest(text), false);
  }
});

test('中文身份問題 → chat（identity 優先）', () => {
  const cases = [
    '你是誰',
    '你是誰呀？',
    '你叫什麼名字',
    '你的名字是什麼',
    '你是什麼',
    '你是機器人嗎',
    '請自我介紹一下',
  ];
  for (const text of cases) {
    assert.equal(classifyIntent(text), 'chat', text);
    assert.equal(isIdentityQuestion(text), true, text);
    assert.equal(isTaskRequest(text), false, text);
  }
});

test('英文身份問題 → chat（identity 優先）', () => {
  const cases = [
    'Who are you?',
    'who are you',
    'What are you?',
    'What is your name?',
    'Introduce yourself!',
    'Are you a robot?',
  ];
  for (const text of cases) {
    assert.equal(classifyIntent(text), 'chat', text);
    assert.equal(isIdentityQuestion(text), true, text);
    assert.equal(isTaskRequest(text), false, text);
  }
});

test('中文聊天／情緒句 → chat，不可誤判 task', () => {
  const cases = [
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
    '陪我聊聊',
    '聊聊天',
    '說說話',
    '今天好嗎',
    '心情不太好',
    '好累',
    '好開心',
    '無聊',
    '愛你',
    '抱抱',
    '你在做什麼',
  ];
  for (const text of cases) {
    assert.equal(classifyIntent(text), 'chat', text);
    assert.equal(isTaskRequest(text), false, text);
  }
  assert.equal(isIdentityQuestion('你在做什麼'), false);
});

test('英文聊天／情緒句 → chat，不可誤判 task', () => {
  const cases = [
    'hello',
    'hi',
    'hey',
    'good morning',
    'good night',
    'thanks',
    'thank you',
    'how are you?',
    'what are you doing?',
    'chat with me',
    'I am tired',
    'bye',
    'I like you',
  ];
  for (const text of cases) {
    assert.equal(classifyIntent(text), 'chat', text);
    assert.equal(isTaskRequest(text), false, text);
  }
});

test('what are you doing 是聊天不是 identity 問題；what are you 才是 identity', () => {
  assert.equal(isIdentityQuestion('what are you doing'), false);
  assert.equal(classifyIntent('what are you doing'), 'chat');
  assert.equal(isIdentityQuestion('what are you'), true);
  assert.equal(classifyIntent('what are you'), 'chat');
});

test('中文任務句 → task（isTaskRequest 為 true）', () => {
  const cases = [
    '幫我整理昨天的檔案',
    '幫我收拾房間',
    '寫一封email給老闆',
    '查一下明天台北天氣',
    '搜尋附近的咖啡廳',
    '找一下我的充電器',
    '安排明天下午的會議',
    '規劃週末小旅行',
    '計畫這個月的預算',
    '提醒我晚上八點吃藥',
    '翻譯這段英文',
    '計算這個月的開銷',
    '摘要這篇文章',
    '總結今天的會議',
    '幫我寫報告',
    '寄信給客戶',
    '整理文件',
    '建立購物清單',
    '幫我補貨衛生紙',
    '訂購兩張電影票',
    '預約下週看牙醫',
    '幫我記一下停車位',
    '生成一張活動海報',
    '修改這份簡報',
    '檢查履約進度',
    '比較這兩台電腦',
    '分析上個月的銷售',
  ];
  for (const text of cases) {
    assert.equal(classifyIntent(text), 'task', text);
    assert.equal(isTaskRequest(text), true, text);
    assert.equal(isIdentityQuestion(text), false, text);
  }
});

test('英文任務句 → task（isTaskRequest 為 true）', () => {
  const cases = [
    'help me organize files',
    'write a report',
    'please find my keys',
    'search for a restaurant',
    'organize my desktop',
    'tidy up my desk',
    'remind me at 8pm',
    'translate this sentence',
    'plan my weekend',
    'schedule a meeting',
    'calculate the total',
    'summarize this article',
    'send an email',
    'check my calendar',
    'review this document',
    'fix the bug',
    'create a checklist',
    'analyze the data',
    'compare these two options',
  ];
  for (const text of cases) {
    assert.equal(classifyIntent(text), 'task', text);
    assert.equal(isTaskRequest(text), true, text);
    assert.equal(isIdentityQuestion(text), false, text);
  }
});

test('中文模糊請求 → clarify；isTaskRequest 為 false', () => {
  const cases = [
    '幫我',
    '  幫忙！！ ',
    '拜託',
    '可以幫我嗎？',
    '幫幫我',
    '拜託拜託',
    '請幫我',
    '麻煩你幫我。',
  ];
  for (const text of cases) {
    assert.equal(classifyIntent(text), 'clarify', text);
    assert.equal(isTaskRequest(text), false, text);
    assert.equal(isIdentityQuestion(text), false, text);
  }
});

test('英文模糊請求 → clarify', () => {
  const cases = [
    'help me',
    'Help me!',
    'please help',
    'Please help me!',
    'can you help me?',
    'help me please',
  ];
  for (const text of cases) {
    assert.equal(classifyIntent(text), 'clarify', text);
    assert.equal(isTaskRequest(text), false, text);
  }
});

test('混合句：聊天招呼＋具體任務 → task', () => {
  const cases = [
    '你好，幫我整理檔案',
    '早安，提醒我十點開會',
    '謝謝你，幫我查一下資料',
    '嗨！幫我寫一封請假信',
    'hi, can you help me write a report',
    'hello please send an email to my boss',
  ];
  for (const text of cases) {
    assert.equal(classifyIntent(text), 'task', text);
    assert.equal(isTaskRequest(text), true, text);
  }
});

test('混合句：身份問題優先於任務（identity 優先 → chat）', () => {
  assert.equal(classifyIntent('你是誰？幫我整理檔案'), 'chat');
  assert.equal(isIdentityQuestion('你是誰？幫我整理檔案'), true);
  assert.equal(isTaskRequest('你是誰？幫我整理檔案'), false);
  assert.equal(classifyIntent('who are you? help me write a report'), 'chat');
});

test('一般句子（無關鍵字）預設 → chat', () => {
  assert.equal(classifyIntent('今天天氣真不錯'), 'chat');
  assert.equal(classifyIntent('The sky is blue today'), 'chat');
  assert.equal(isTaskRequest('今天天氣真不錯'), false);
});

test('意圖案例總數 ≥ 18（實際覆蓋中英 identity／chat／task／clarify／混合）', () => {
  const allCases: Array<[string, 'chat' | 'task' | 'clarify']> = [
    ['你是誰', 'chat'],
    ['早安', 'chat'],
    ['陪我聊聊', 'chat'],
    ['who are you', 'chat'],
    ['hello', 'chat'],
    ['幫我整理昨天的檔案', 'task'],
    ['提醒我晚上八點吃藥', 'task'],
    ['write a report', 'task'],
    ['幫我', 'clarify'],
    ['help me', 'clarify'],
    ['你好，幫我整理檔案', 'task'],
    ['你是誰？幫我整理檔案', 'chat'],
    ['今天好累', 'chat'],
    ['what are you doing', 'chat'],
    ['compare these two options', 'task'],
    ['please help', 'clarify'],
    ['', 'chat'],
    ['今天天氣真不錯', 'chat'],
  ];
  assert.ok(allCases.length >= 18);
  for (const [text, expected] of allCases) {
    assert.equal(classifyIntent(text), expected, text);
  }
});
