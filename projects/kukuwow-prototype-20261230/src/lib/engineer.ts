// engineer.ts — 酷酷窩工程師模式安全指令（純函式，不執行真實 shell）
// 工具鏈限定：僅使用可抹除的 TypeScript 語法，Node 24 可直接執行單元測試。

export type EngineerLang = 'zh' | 'en';

export interface EngineerContext {
  lang: EngineerLang;
  scene: string;
  model: string;
  aiConnected: boolean;
  tasks: number;
  products: number;
  name: string;
  time?: number;
}

export interface EngineerEffect {
  type:
    | 'scene'
    | 'lang'
    | 'model'
    | 'time'
    | 'theme'
    | 'sprite'
    | 'export'
    | 'reset'
    | 'reset_confirm'
    | 'none';
  value?: string;
}

export interface EngineerOutcome {
  ok: boolean;
  output: string;
  effect: EngineerEffect;
}

const SCENE_LIST = ['living', 'bedroom', 'kitchen', 'bathroom', 'courtyard'] as const;
const THEME_LIST = ['default', 'night', 'festival'] as const;

function pick(lang: EngineerLang, zh: string, en: string): string {
  return lang === 'en' ? en : zh;
}

function none(): EngineerEffect {
  return { type: 'none' };
}

function ok(output: string, effect: EngineerEffect = none()): EngineerOutcome {
  return { ok: true, output, effect };
}

function fail(output: string): EngineerOutcome {
  return { ok: false, output, effect: none() };
}

function helpText(lang: EngineerLang): string {
  return pick(
    lang,
    [
      '可用指令（前端安全虛擬指令，不會執行真正的系統程式）：',
      '/help — 顯示這份說明',
      '/whoami — 顯示你的名字、目前場景、模型與 AI 連結狀態',
      '/model [slug] — 顯示或切換 AI 模型代號',
      '/scene <living|bedroom|kitchen|bathroom|courtyard> — 切換場景',
      '/time <0-23> — 設定顯示時間（整點）',
      '/lang <zh|en> — 切換繁體中文或英文',
      '/ai status — 查看 AI 是否已連結或示範模式',
      '/tasks — 查看目前任務數',
      '/products — 查看目前成品數',
      '/theme <default|night|festival> — 切換家的風格',
      '/sprite show|hide — 顯示或隱藏小精靈',
      '/export — 匯出本機資料（不含 AI 金鑰）',
      '/reset — 顯示清除警告；再輸入 /reset confirm 才會真的清除',
      'ls — 列出原型可用場景（不是真的系統檔案）',
      'pwd — 顯示原型虛擬路徑',
      'date — 顯示目前時間',
      'echo <text> — 原樣顯示你輸入的文字',
    ].join('\n'),
    [
      'Available commands (safe virtual front-end commands; no real system programs are run):',
      '/help — show this help',
      '/whoami — show your name, current scene, model and AI connection status',
      '/model [slug] — show or switch the AI model slug',
      '/scene <living|bedroom|kitchen|bathroom|courtyard> — switch scene',
      '/time <0-23> — set the displayed hour',
      '/lang <zh|en> — switch between Traditional Chinese and English',
      '/ai status — check whether AI is linked or in demo mode',
      '/tasks — show the number of tasks',
      '/products — show the number of finished results',
      '/theme <default|night|festival> — switch the home style',
      '/sprite show|hide — show or hide the sprite',
      '/export — export local data (without the AI key)',
      '/reset — show a warning; type /reset confirm to actually clear data',
      'ls — list available prototype scenes (not real system files)',
      'pwd — show the virtual prototype path',
      'date — show the current time',
      'echo <text> — repeat your text as typed',
    ].join('\n'),
  );
}

export function runEngineerCommand(raw: string, ctx: EngineerContext): EngineerOutcome {
  const lang: EngineerLang = ctx && ctx.lang === 'en' ? 'en' : 'zh';
  const input = typeof raw === 'string' ? raw.trim() : '';
  const tokens = input.length > 0 ? input.split(/\s+/) : [];
  const cmd = tokens.length > 0 ? tokens[0].toLowerCase() : '';
  const args = tokens.slice(1);

  // echo 需保留內文原始空白，因此單獨以正規表達式解析（指令本身大小寫不敏感）。
  const echoMatch = /^echo(?:\s+([\s\S]*))?$/i.exec(input);
  if (echoMatch) {
    const text = (echoMatch[1] ?? '').trim();
    return ok(text);
  }

  switch (cmd) {
    case '/help': {
      if (args.length > 0) {
        return fail(
          pick(
            lang,
            '用法：/help（不需要其他參數）。',
            'Usage: /help (no extra arguments).',
          ),
        );
      }
      return ok(helpText(lang));
    }

    case '/whoami': {
      if (args.length > 0) {
        return fail(pick(lang, '用法：/whoami（不需要其他參數）。', 'Usage: /whoami (no extra arguments).'));
      }
      const name = ctx.name || pick(lang, '訪客', 'guest');
      const scene = ctx.scene || '-';
      const model = ctx.model || '-';
      const ai = ctx.aiConnected
        ? pick(lang, '已連結', 'linked')
        : pick(lang, '示範模式（未連結）', 'demo mode (not linked)');
      return ok(
        pick(
          lang,
          `操作者：${name}\n目前場景：${scene}\n目前模型：${model}\nAI 狀態：${ai}`,
          `User: ${name}\nCurrent scene: ${scene}\nCurrent model: ${model}\nAI status: ${ai}`,
        ),
      );
    }

    case '/model': {
      if (args.length === 0) {
        return ok(pick(lang, `目前模型：${ctx.model}`, `Current model: ${ctx.model}`));
      }
      if (args.length > 1) {
        return fail(
          pick(lang, '用法：/model [slug]（模型代號不可含空白）。', 'Usage: /model [slug] (no spaces in the model slug).'),
        );
      }
      const slug = args[0];
      return ok(
        pick(lang, `已切換模型為：${slug}`, `Model switched to: ${slug}`),
        { type: 'model', value: slug },
      );
    }

    case '/scene': {
      if (args.length !== 1) {
        return fail(
          pick(
            lang,
            `用法：/scene <${SCENE_LIST.join('|')}>`,
            `Usage: /scene <${SCENE_LIST.join('|')}>`,
          ),
        );
      }
      const scene = args[0].toLowerCase();
      if (!(SCENE_LIST as readonly string[]).includes(scene)) {
        return fail(
          pick(
            lang,
            `找不到場景「${args[0]}」。可用場景：${SCENE_LIST.join('、')}。`,
            `Unknown scene "${args[0]}". Available scenes: ${SCENE_LIST.join(', ')}.`,
          ),
        );
      }
      return ok(
        pick(lang, `已切換到場景：${scene}`, `Scene switched to: ${scene}`),
        { type: 'scene', value: scene },
      );
    }

    case '/time': {
      if (args.length !== 1 || !/^\d+$/.test(args[0])) {
        return fail(pick(lang, '用法：/time <0-23> 的整數。', 'Usage: /time <integer 0-23>.'));
      }
      const hour = Number(args[0]);
      if (!Number.isInteger(hour) || hour < 0 || hour > 23) {
        return fail(
          pick(
            lang,
            `時間「${args[0]}」不合法，請輸入 0 到 23 的整數。`,
            `Time "${args[0]}" is invalid; enter an integer from 0 to 23.`,
          ),
        );
      }
      return ok(
        pick(lang, `已把時間設定為 ${hour}:00。`, `Time set to ${hour}:00.`),
        { type: 'time', value: String(hour) },
      );
    }

    case '/lang': {
      if (args.length !== 1) {
        return fail(pick(lang, '用法：/lang <zh|en>。', 'Usage: /lang <zh|en>.'));
      }
      const next = args[0].toLowerCase();
      if (next !== 'zh' && next !== 'en') {
        return fail(
          pick(
            lang,
            `語言「${args[0]}」不支援，請用 zh（繁體中文）或 en（英文）。`,
            `Language "${args[0]}" is not supported; use zh (Traditional Chinese) or en (English).`,
          ),
        );
      }
      return ok(
        pick(lang, `已切換語言為：${next === 'zh' ? '繁體中文' : '英文'}。`, `Language switched to: ${next === 'zh' ? 'Traditional Chinese' : 'English'}.`),
        { type: 'lang', value: next },
      );
    }

    case '/ai': {
      if (args.length !== 1 || args[0].toLowerCase() !== 'status') {
        return fail(pick(lang, '用法：/ai status。', 'Usage: /ai status.'));
      }
      return ok(
        ctx.aiConnected
          ? pick(lang, 'AI 狀態：已連結（可即時對話）。', 'AI status: linked (live chat enabled).')
          : pick(lang, 'AI 狀態：示範模式（尚未連結，使用本機示範回覆）。', 'AI status: demo mode (not linked, using local demo replies).'),
      );
    }

    case '/tasks': {
      if (args.length > 0) {
        return fail(pick(lang, '用法：/tasks（不需要其他參數）。', 'Usage: /tasks (no extra arguments).'));
      }
      return ok(pick(lang, `目前任務數：${ctx.tasks}`, `Current tasks: ${ctx.tasks}`));
    }

    case '/products': {
      if (args.length > 0) {
        return fail(pick(lang, '用法：/products（不需要其他參數）。', 'Usage: /products (no extra arguments).'));
      }
      return ok(pick(lang, `目前成品數：${ctx.products}`, `Current finished results: ${ctx.products}`));
    }

    case '/theme': {
      if (args.length !== 1) {
        return fail(
          pick(lang, `用法：/theme <${THEME_LIST.join('|')}>`, `Usage: /theme <${THEME_LIST.join('|')}>`),
        );
      }
      const theme = args[0].toLowerCase();
      if (!(THEME_LIST as readonly string[]).includes(theme)) {
        return fail(
          pick(
            lang,
            `找不到風格「${args[0]}」。可用風格：${THEME_LIST.join('、')}。`,
            `Unknown theme "${args[0]}". Available themes: ${THEME_LIST.join(', ')}.`,
          ),
        );
      }
      return ok(
        pick(lang, `已切換家的風格為：${theme}。`, `Home style switched to: ${theme}.`),
        { type: 'theme', value: theme },
      );
    }

    case '/sprite': {
      if (args.length !== 1) {
        return fail(pick(lang, '用法：/sprite show|hide。', 'Usage: /sprite show|hide.'));
      }
      const action = args[0].toLowerCase();
      if (action !== 'show' && action !== 'hide') {
        return fail(
          pick(lang, `不支援「${args[0]}」，請用 /sprite show 或 /sprite hide。`, `Unsupported "${args[0]}"; use /sprite show or /sprite hide.`),
        );
      }
      return ok(
        action === 'show'
          ? pick(lang, '小精靈已顯示。', 'Sprite shown.')
          : pick(lang, '小精靈已隱藏。', 'Sprite hidden.'),
        { type: 'sprite', value: action },
      );
    }

    case '/export': {
      if (args.length > 0) {
        return fail(pick(lang, '用法：/export（不需要其他參數）。', 'Usage: /export (no extra arguments).'));
      }
      return ok(
        pick(lang, '已開始匯出本機資料（不含 AI 金鑰）。', 'Exporting your local data (without the AI key).'),
        { type: 'export' },
      );
    }

    case '/reset': {
      // /reset confirm 必須先於 /reset 判斷。
      if (args.length === 1 && args[0].toLowerCase() === 'confirm') {
        return ok(
          pick(lang, '已清除全部本機資料。', 'All local data cleared.'),
          { type: 'reset_confirm' },
        );
      }
      return ok(
        pick(
          lang,
          '⚠️ 這會清除全部本機資料，目前尚未清除任何資料。若確定要清除，請再輸入 /reset confirm。',
          '⚠️ This will clear all local data; nothing has been cleared yet. To confirm, type /reset confirm.',
        ),
        { type: 'reset' },
      );
    }

    case 'ls': {
      if (args.length > 0) {
        return fail(pick(lang, '用法：ls（不需要其他參數）。', 'Usage: ls (no extra arguments).'));
      }
      return ok(
        pick(
          lang,
          `原型可用場景（前端示範清單，不是真的系統檔案）：${SCENE_LIST.join('、')}`,
          `Available prototype scenes (front-end demo list, not real system files): ${SCENE_LIST.join(', ')}`,
        ),
      );
    }

    case 'pwd': {
      if (args.length > 0) {
        return fail(pick(lang, '用法：pwd（不需要其他參數）。', 'Usage: pwd (no extra arguments).'));
      }
      return ok(
        pick(
          lang,
          '目前位置：/home/kukuwow（原型虛擬路徑，不是真的系統資料夾）。',
          'Current location: /home/kukuwow (prototype virtual path, not a real system folder).',
        ),
      );
    }

    case 'date': {
      if (args.length > 0) {
        return fail(pick(lang, '用法：date（不需要其他參數）。', 'Usage: date (no extra arguments).'));
      }
      let now = new Date();
      if (typeof ctx.time === 'number' && Number.isFinite(ctx.time)) {
        const mocked = new Date(ctx.time);
        if (!Number.isNaN(mocked.getTime())) now = mocked;
      }
      const stamp = now.toISOString();
      return ok(pick(lang, `目前時間：${stamp}`, `Current time: ${stamp}`));
    }

    case '': {
      return fail(
        pick(
          lang,
          '請先輸入指令；輸入 /help 可以看可用指令。',
          'Please enter a command; type /help to see available commands.',
        ),
      );
    }

    default: {
      return fail(
        pick(
          lang,
          `不認得指令「${cmd}」。請輸入 /help 查看可用指令（工程師模式是前端安全虛擬指令，不會執行真正的系統程式）。`,
          `Unknown command "${cmd}". Type /help to see available commands (engineer mode is a safe virtual front-end command set; no real system programs are run).`,
        ),
      );
    }
  }
}

// ---------------------------------------------------------------------------
// 以下為既有介面相容層（供目前 UI 使用；不影響上方安全指令解析 API）。
// ---------------------------------------------------------------------------

export type EngineerAction =
  | { type: 'none' }
  | { type: 'lang'; lang: 'zh' | 'en' }
  | { type: 'scene'; scene: 'living' | 'bedroom' | 'kitchen' | 'bathroom' | 'courtyard' }
  | { type: 'time'; hour: number }
  | { type: 'theme'; style: 'default' | 'night' | 'festival' }
  | { type: 'model'; slug: string | null }
  | { type: 'sprite'; visible: boolean }
  | { type: 'export' }
  | { type: 'reset'; confirm: boolean };

export interface LegacyEngineerContext {
  whoami?: string;
  tasks?: number;
  products?: number;
  aiConnected?: boolean;
  model?: string;
  now?: Date;
}

export interface EngineerResult {
  ok: boolean;
  command: string;
  messageKey: string;
  messageVars?: Record<string, string>;
  action?: EngineerAction;
}

const LEGACY_SCENES = ['living', 'bedroom', 'kitchen', 'bathroom', 'courtyard'] as const;
const MODEL_SLUG_RE = /^[A-Za-z0-9._/-]{1,80}$/;
const INTEGER_RE = /^\d+$/;

type LegacyScene = (typeof LEGACY_SCENES)[number];

function legacyResult(
  command: string,
  isOk: boolean,
  messageKey: string,
  action: EngineerAction = { type: 'none' },
  messageVars?: Record<string, string>,
): EngineerResult {
  const out: EngineerResult = { ok: isOk, command, messageKey, action };
  if (messageVars) out.messageVars = messageVars;
  return out;
}

function isLegacyScene(value: string): value is LegacyScene {
  return (LEGACY_SCENES as readonly string[]).includes(value);
}

/** 工程師模式安全指令解析（舊介面，回傳 i18n messageKey 與白名單 action）。 */
export function parseEngineerCommand(input: string, ctx?: LegacyEngineerContext): EngineerResult {
  const trimmed = typeof input === 'string' ? input.trim() : '';
  const tokens = trimmed.length > 0 ? trimmed.split(/\s+/) : [];
  const cmd = tokens.length > 0 ? tokens[0].toLowerCase() : '';
  const args = tokens.slice(1);

  switch (cmd) {
    case '/help': {
      if (args.length > 0) break;
      return legacyResult(cmd, true, 'engHelp');
    }
    case '/whoami': {
      if (args.length > 0) break;
      const name = ctx?.whoami || 'guest';
      return legacyResult(cmd, true, 'engWhoami', { type: 'none' }, { name });
    }
    case '/model': {
      if (args.length === 0) {
        const model = ctx?.model || 'openrouter/auto';
        return legacyResult(cmd, true, 'engModelCurrent', { type: 'none' }, { model });
      }
      if (args.length !== 1) return legacyResult(cmd, false, 'engModelUsage');
      const slug = args[0];
      if (!MODEL_SLUG_RE.test(slug)) return legacyResult(cmd, false, 'engModelUsage');
      return legacyResult(cmd, true, 'engModelSet', { type: 'model', slug }, { model: slug });
    }
    case '/scene': {
      if (args.length !== 1) return legacyResult(cmd, false, 'engSceneUsage');
      const scene = args[0].toLowerCase();
      if (!isLegacyScene(scene)) return legacyResult(cmd, false, 'engSceneUsage');
      return legacyResult(cmd, true, 'engSceneSet', { type: 'scene', scene }, { scene });
    }
    case '/time': {
      if (args.length !== 1 || !INTEGER_RE.test(args[0])) return legacyResult(cmd, false, 'engTimeUsage');
      const hour = Number(args[0]);
      if (!Number.isInteger(hour) || hour < 0 || hour > 23) return legacyResult(cmd, false, 'engTimeUsage');
      return legacyResult(cmd, true, 'engTimeSet', { type: 'time', hour }, { hour: String(hour) });
    }
    case '/lang': {
      if (args.length !== 1) return legacyResult(cmd, false, 'engLangUsage');
      const lang = args[0].toLowerCase();
      if (lang !== 'zh' && lang !== 'en') return legacyResult(cmd, false, 'engLangUsage');
      return legacyResult(cmd, true, 'engLangSet', { type: 'lang', lang }, { lang });
    }
    case '/ai': {
      if (args.length !== 1 || args[0].toLowerCase() !== 'status') return legacyResult(cmd, false, 'engAiUsage');
      return legacyResult(cmd, true, ctx?.aiConnected ? 'engAiConnected' : 'engAiDemo');
    }
    case '/tasks': {
      if (args.length > 0) break;
      return legacyResult(cmd, true, 'engTasksList', { type: 'none' }, { count: String(ctx?.tasks ?? 0) });
    }
    case '/products': {
      if (args.length > 0) break;
      return legacyResult(cmd, true, 'engProductsList', { type: 'none' }, { count: String(ctx?.products ?? 0) });
    }
    case '/theme': {
      if (args.length !== 1) return legacyResult(cmd, false, 'engThemeUsage');
      const style = args[0].toLowerCase();
      if (style !== 'default' && style !== 'night' && style !== 'festival') {
        return legacyResult(cmd, false, 'engThemeUsage');
      }
      return legacyResult(cmd, true, 'engThemeSet', { type: 'theme', style }, { theme: style });
    }
    case '/sprite': {
      if (args.length !== 1) return legacyResult(cmd, false, 'engSpriteUsage');
      const sub = args[0].toLowerCase();
      if (sub === 'show') return legacyResult(cmd, true, 'engSpriteShown', { type: 'sprite', visible: true });
      if (sub === 'hide') return legacyResult(cmd, true, 'engSpriteHidden', { type: 'sprite', visible: false });
      return legacyResult(cmd, false, 'engSpriteUsage');
    }
    case '/export': {
      if (args.length > 0) break;
      return legacyResult(cmd, true, 'engExportStarted', { type: 'export' });
    }
    case '/reset': {
      if (args.length === 1 && args[0].toLowerCase() === 'confirm') {
        return legacyResult(cmd, true, 'engResetDone', { type: 'reset', confirm: true });
      }
      return legacyResult(cmd, true, 'engResetWarn', { type: 'reset', confirm: false });
    }
    case 'ls': {
      if (args.length > 0) break;
      return legacyResult(
        cmd,
        true,
        'engLs',
        { type: 'none' },
        { items: 'board  bookshelf  garden  logs  products  profile  sprite  tasks' },
      );
    }
    case 'pwd': {
      if (args.length > 0) break;
      return legacyResult(cmd, true, 'engPwd', { type: 'none' }, { path: '/home/kukuwow' });
    }
    case 'date': {
      if (args.length > 0) break;
      const now = ctx?.now ?? new Date();
      const time = now.toLocaleString('zh-TW', { hour12: false });
      return legacyResult(cmd, true, 'engDate', { type: 'none' }, { time });
    }
    case 'echo': {
      const text = args.join(' ');
      return legacyResult(cmd, true, 'engEcho', { type: 'none' }, { text });
    }
    default:
      break;
  }

  return legacyResult(cmd, false, 'engUnknown');
}

/** 支援的工程師指令說明清單（虛擬前端指令，不執行真實系統）。 */
export function engineerCommands(): string[] {
  return [
    '/help',
    '/whoami',
    '/model [slug]',
    '/scene <living|bedroom|kitchen|bathroom|courtyard>',
    '/time <0-23>',
    '/lang <zh|en>',
    '/ai status',
    '/tasks',
    '/products',
    '/theme <default|night|festival>',
    '/sprite show|hide',
    '/export',
    '/reset [confirm]',
    'ls',
    'pwd',
    'date',
    'echo [text]',
  ];
}
