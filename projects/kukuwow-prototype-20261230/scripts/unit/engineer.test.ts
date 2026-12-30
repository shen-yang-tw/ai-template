// engineer.test.ts — 工程師模式安全指令解析單元測試（node:test）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { runEngineerCommand } from '../../src/lib/engineer.ts';
import type { EngineerContext, EngineerOutcome } from '../../src/lib/engineer.ts';

const zhCtx: EngineerContext = {
  lang: 'zh',
  scene: 'living',
  model: 'openrouter/auto',
  aiConnected: false,
  tasks: 3,
  products: 2,
  name: '小晨',
};

const enCtx: EngineerContext = { ...zhCtx, lang: 'en' };
const SCENES = ['living', 'bedroom', 'kitchen', 'bathroom', 'courtyard'];
const NONE = { type: 'none' } as const;

function run(raw: string, ctx: EngineerContext = zhCtx): EngineerOutcome {
  return runEngineerCommand(raw, ctx);
}

test('/help：zh 列出可用指令與安全說明', () => {
  const res = run('/help');
  assert.equal(res.ok, true);
  assert.deepEqual(res.effect, NONE);
  assert.match(res.output, /\/help/);
  assert.match(res.output, /\/whoami/);
  assert.match(res.output, /\/scene/);
  assert.match(res.output, /\/reset confirm/);
  assert.match(res.output, /安全虛擬指令/);
});

test('/help：en 以英文列出可用指令', () => {
  const res = run('/help', enCtx);
  assert.equal(res.ok, true);
  assert.deepEqual(res.effect, NONE);
  assert.match(res.output, /Available commands/);
  assert.match(res.output, /safe virtual/i);
  assert.doesNotMatch(res.output, /可用指令/);
});

test('/whoami：顯示名字、場景、模型與 AI 狀態（zh/en，含已連結）', () => {
  const demo = run('/whoami');
  assert.equal(demo.ok, true);
  assert.deepEqual(demo.effect, NONE);
  assert.match(demo.output, /小晨/);
  assert.match(demo.output, /living/);
  assert.match(demo.output, /openrouter\/auto/);
  assert.match(demo.output, /示範模式/);

  const linked = run('/whoami', { ...enCtx, aiConnected: true });
  assert.equal(linked.ok, true);
  assert.match(linked.output, /小晨/);
  assert.match(linked.output, /linked/);
  assert.match(linked.output, /openrouter\/auto/);
  assert.match(linked.output, /living/);
});

test('/model：無 slug 顯示目前模型，不產生 effect', () => {
  const res = run('/model');
  assert.equal(res.ok, true);
  assert.match(res.output, /openrouter\/auto/);
  assert.deepEqual(res.effect, NONE);

  const en = run('/MODEL', enCtx);
  assert.equal(en.ok, true);
  assert.match(en.output, /Current model/);
});

test('/model <slug>：切換模型 effect 並保留大小寫', () => {
  const res = run('/model OpenRouter/Model-1.2');
  assert.equal(res.ok, true);
  assert.deepEqual(res.effect, { type: 'model', value: 'OpenRouter/Model-1.2' });
  assert.match(res.output, /OpenRouter\/Model-1\.2/);

  const en = run('  /model   test/slug  ', enCtx);
  assert.equal(en.ok, true);
  assert.deepEqual(en.effect, { type: 'model', value: 'test/slug' });
  assert.match(en.output, /Model switched/);
});

test('/scene：五個合法場景皆成功並回傳 scene effect', () => {
  for (const scene of SCENES) {
    const res = run(`/scene ${scene}`);
    assert.equal(res.ok, true, scene);
    assert.deepEqual(res.effect, { type: 'scene', value: scene });
    assert.match(res.output, new RegExp(scene));
  }
  const upper = run('  /SCENE   Kitchen  ', enCtx);
  assert.equal(upper.ok, true);
  assert.deepEqual(upper.effect, { type: 'scene', value: 'kitchen' });
});

test('/scene：非法場景或缺少參數回白話錯誤且無 effect', () => {
  for (const input of ['/scene mars', '/scene', '/scene living bedroom', '/scene <living>']) {
    const res = run(input);
    assert.equal(res.ok, false, input);
    assert.deepEqual(res.effect, NONE, input);
    assert.ok(res.output.length > 0, input);
  }
  const en = run('/scene mars', enCtx);
  assert.equal(en.ok, false);
  assert.match(en.output, /Unknown scene/);
});

test('/time：0 與 23 等合法整點成功並轉成字串 effect', () => {
  for (const [raw, hour] of [['/time 0', '0'], ['/time 7', '7'], ['/time 23', '23'], ['/time 08', '8']] as const) {
    const res = run(raw);
    assert.equal(res.ok, true, raw);
    assert.deepEqual(res.effect, { type: 'time', value: hour });
  }
  const en = run('/time 12', enCtx);
  assert.equal(en.ok, true);
  assert.match(en.output, /12:00/);
});

test('/time：非整數、超範圍、小數、文字皆錯誤且無 effect', () => {
  for (const input of ['/time', '/time -1', '/time 24', '/time 3.5', '/time abc', '/time 1e1', '/time 1 2']) {
    const res = run(input);
    assert.equal(res.ok, false, input);
    assert.deepEqual(res.effect, NONE, input);
  }
  assert.match(run('/time 99', enCtx).output, /invalid/i);
});

test('/lang：zh/en 成功、其他語言錯誤且依 ctx.lang 輸出', () => {
  const zh = run('/lang zh');
  assert.equal(zh.ok, true);
  assert.deepEqual(zh.effect, { type: 'lang', value: 'zh' });
  assert.match(zh.output, /繁體中文/);

  const en = run('/lang EN', enCtx);
  assert.equal(en.ok, true);
  assert.deepEqual(en.effect, { type: 'lang', value: 'en' });
  assert.match(en.output, /English/);
  assert.match(run('/lang EN').output, /英文/);

  for (const input of ['/lang', '/lang fr', '/lang zh en', '/lang zh-TW']) {
    const res = run(input);
    assert.equal(res.ok, false, input);
    assert.deepEqual(res.effect, NONE, input);
  }
});

test('/ai status：顯示已連結或示範模式，語系正確', () => {
  const demo = run('/ai status');
  assert.equal(demo.ok, true);
  assert.deepEqual(demo.effect, NONE);
  assert.match(demo.output, /示範模式/);

  const linked = run('/ai status', { ...zhCtx, aiConnected: true });
  assert.equal(linked.ok, true);
  assert.match(linked.output, /已連結/);

  const enLinked = run('/AI STATUS', { ...enCtx, aiConnected: true });
  assert.equal(enLinked.ok, true);
  assert.match(enLinked.output, /linked/i);

  const enDemo = run('/ai status', enCtx);
  assert.equal(enDemo.ok, true);
  assert.match(enDemo.output, /demo mode/i);

  for (const input of ['/ai', '/ai state', '/ai status extra']) {
    const res = run(input);
    assert.equal(res.ok, false, input);
    assert.deepEqual(res.effect, NONE, input);
  }
});

test('/tasks 與 /products：顯示計數且無 effect（zh/en）', () => {
  const tasks = run('/tasks');
  assert.equal(tasks.ok, true);
  assert.match(tasks.output, /3/);
  assert.deepEqual(tasks.effect, NONE);

  const products = run('/products');
  assert.equal(products.ok, true);
  assert.match(products.output, /2/);
  assert.deepEqual(products.effect, NONE);

  const enTasks = run('/tasks', { ...enCtx, tasks: 0 });
  assert.equal(enTasks.ok, true);
  assert.match(enTasks.output, /Current tasks: 0/);

  const enProducts = run('/products', { ...enCtx, products: 9 });
  assert.equal(enProducts.ok, true);
  assert.match(enProducts.output, /Current finished results: 9/);

  for (const input of ['/tasks foo', '/products foo']) {
    const res = run(input);
    assert.equal(res.ok, false, input);
    assert.deepEqual(res.effect, NONE, input);
  }
});

test('/theme：三個合法風格成功並回傳 theme effect；非法風格錯誤', () => {
  for (const theme of ['default', 'night', 'festival']) {
    const res = run(`/theme ${theme}`);
    assert.equal(res.ok, true, theme);
    assert.deepEqual(res.effect, { type: 'theme', value: theme });
  }
  const upper = run('/theme NIGHT', enCtx);
  assert.equal(upper.ok, true);
  assert.deepEqual(upper.effect, { type: 'theme', value: 'night' });

  for (const input of ['/theme', '/theme dark', '/theme night festival']) {
    const res = run(input);
    assert.equal(res.ok, false, input);
    assert.deepEqual(res.effect, NONE, input);
  }
});

test('/sprite show|hide：回傳 sprite effect；非法參數錯誤', () => {
  const show = run('/sprite show');
  assert.equal(show.ok, true);
  assert.deepEqual(show.effect, { type: 'sprite', value: 'show' });
  assert.match(show.output, /顯示/);

  const hide = run('/SPRITE HIDE', enCtx);
  assert.equal(hide.ok, true);
  assert.deepEqual(hide.effect, { type: 'sprite', value: 'hide' });
  assert.match(hide.output, /hidden/i);

  for (const input of ['/sprite', '/sprite toggle', '/sprite show hide']) {
    const res = run(input);
    assert.equal(res.ok, false, input);
    assert.deepEqual(res.effect, NONE, input);
  }
});

test('/export：回傳 export effect 且無 value', () => {
  const res = run('/export');
  assert.equal(res.ok, true);
  assert.deepEqual(res.effect, { type: 'export' });
  assert.match(res.output, /匯出/);

  const en = run('/export', enCtx);
  assert.equal(en.ok, true);
  assert.deepEqual(en.effect, { type: 'export' });
  assert.match(en.output, /Export/);

  const extra = run('/export all');
  assert.equal(extra.ok, false);
  assert.deepEqual(extra.effect, NONE);
});

test('/reset 第一段：ok、effect reset、警告需 /reset confirm 才能清除', () => {
  for (const ctx of [zhCtx, enCtx]) {
    const res = run('/reset', ctx);
    assert.equal(res.ok, true);
    assert.deepEqual(res.effect, { type: 'reset' });
    assert.match(res.output, /\/reset confirm/);
    assert.match(res.output, ctx.lang === 'en' ? /nothing has been cleared/i : /尚未清除/);
  }
});

test('/reset confirm 第二段：優先於 /reset 判斷，回傳 reset_confirm effect', () => {
  const zh = run('/reset confirm');
  assert.equal(zh.ok, true);
  assert.deepEqual(zh.effect, { type: 'reset_confirm' });
  assert.match(zh.output, /已清除/);

  const en = run('  /RESET   CONFIRM  ', enCtx);
  assert.equal(en.ok, true);
  assert.deepEqual(en.effect, { type: 'reset_confirm' });
  assert.match(en.output, /cleared/i);
});

test('ls：列出五個原型場景並白話說明不是真的系統檔案', () => {
  const zh = run('ls');
  assert.equal(zh.ok, true);
  assert.deepEqual(zh.effect, NONE);
  for (const scene of SCENES) assert.match(zh.output, new RegExp(scene));
  assert.match(zh.output, /不是真的系統檔案/);

  const en = run('LS', enCtx);
  assert.equal(en.ok, true);
  assert.match(en.output, /not real system files/i);

  assert.equal(run('ls -la').ok, false);
});

test('pwd：回傳 /home/kukuwow 並說明是原型虛擬路徑', () => {
  const zh = run('pwd');
  assert.equal(zh.ok, true);
  assert.deepEqual(zh.effect, NONE);
  assert.match(zh.output, /\/home\/kukuwow/);
  assert.match(zh.output, /虛擬路徑/);

  const en = run('PWD', enCtx);
  assert.equal(en.ok, true);
  assert.match(en.output, /\/home\/kukuwow/);
  assert.match(en.output, /virtual path/i);
});

test('date：使用 ctx.time 時回傳對應時間字串，未提供時回傳合法時間', () => {
  const fixed = Date.UTC(2024, 0, 2, 3, 4, 5);
  const zh = run('date', { ...zhCtx, time: fixed });
  assert.equal(zh.ok, true);
  assert.deepEqual(zh.effect, NONE);
  assert.match(zh.output, /2024-01-02T03:04:05\.000Z/);

  const en = run('DATE', { ...enCtx, time: fixed });
  assert.equal(en.ok, true);
  assert.match(en.output, /Current time/);
  assert.match(en.output, /2024-01-02T03:04:05\.000Z/);

  const live = runEngineerCommand('date', zhCtx);
  assert.equal(live.ok, true);
  assert.match(live.output, /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
});

test('echo：原樣回傳文字、去除前後空白、指令大小寫不敏感', () => {
  const plain = run('echo Hello 酷酷窩');
  assert.equal(plain.ok, true);
  assert.equal(plain.output, 'Hello 酷酷窩');
  assert.deepEqual(plain.effect, NONE);

  const spaced = run('  ECHO    Keep   Spaces  ');
  assert.equal(spaced.ok, true);
  assert.equal(spaced.output, 'Keep   Spaces');

  const empty = run('echo');
  assert.equal(empty.ok, true);
  assert.equal(empty.output, '');
});

test('未知指令：ok:false、白話錯誤＋提示 /help、effect 為 none', () => {
  for (const input of ['/bogus', 'touch /tmp/x', 'rm -rf /', '   ']) {
    const res = run(input);
    assert.equal(res.ok, false, JSON.stringify(input));
    assert.deepEqual(res.effect, NONE, JSON.stringify(input));
    if (input.trim().length > 0) assert.match(res.output, /\/help/);
  }
  const en = run('/bogus', enCtx);
  assert.equal(en.ok, false);
  assert.match(en.output, /Unknown command/);
  assert.match(en.output, /\/help/);
});

test('指令前後空白與大小寫不敏感', () => {
  assert.deepEqual(run('   /HELP   ').effect, NONE);
  assert.equal(run('   /HELP   ').ok, true);
  assert.deepEqual(run(' /Scene BathRoom ').effect, { type: 'scene', value: 'bathroom' });
  assert.deepEqual(run(' /Lang EN ').effect, { type: 'lang', value: 'en' });
  assert.deepEqual(run(' /Theme Festival ').effect, { type: 'theme', value: 'festival' });
  assert.deepEqual(run(' /Sprite SHOW ').effect, { type: 'sprite', value: 'show' });
});

test('安全：shell 風格輸入只當文字，不執行任何效果', () => {
  const payload = '$(touch /tmp/pwned) && rm -rf / # echo hi';
  const res = run(`echo ${payload}`);
  assert.equal(res.ok, true);
  assert.equal(res.output, payload);
  assert.deepEqual(res.effect, NONE);

  const unix = run('ls; cat /etc/passwd');
  assert.equal(unix.ok, false);
  assert.deepEqual(unix.effect, NONE);
});

test('安全：engineer.ts 原始碼未使用禁用 APIs', () => {
  const source = readFileSync(new URL('../../src/lib/engineer.ts', import.meta.url), 'utf8');
  const forbidden = [
    ['ev', 'al('].join(''),
    ['new ', 'Fun', 'ction'].join(''),
    ['inner', 'HTML'].join(''),
    ['child', 'process'].join('_'),
    ['from ', "'no", "de:", "chi", "ld_", "pro", "cess'"].join(''),
  ];
  for (const token of forbidden) {
    assert.equal(source.includes(token), false, `source should not contain ${token}`);
  }
});
