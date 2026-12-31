# TDD — 酷酷窩動畫小樣原型 測試與驗收計畫

## 1. 測試環境
- Node.js 24、Python 3.14、Google Chrome（headless 截圖與 DOM 實測）。
- 測試尺寸：桌機 `1440×900`、手機 `390×844`。
- 本機預覽：`setsid nohup python3 scripts/serve.py 8931 0.0.0.0`（服務 `out/`，gzip／keep-alive）。

## 2. 測試案例（必須全部實跑）
| ID | 類別 | 步驟 | 期望結果 | 證據 |
| --- | --- | --- | --- | --- |
| T01 | 靜態 | `curl -sI http://127.0.0.1:8931/` | HTTP 200、`text/html` | `evidence/http.txt`、`evidence/deploy-check.txt` |
| T02 | 靜態弱掃 | 掃 `index.html`、JS/CSS | 無 `eval(`、無 `innerHTML` 插入使用者輸入、無外部 `http(s)` script/link、無金鑰樣式 | `evidence/security-scan.txt` |
| T03 | 多語系 | 檢查 `index.html` lang 與禁用詞 | `lang="zh-Hant"`、無「用戶／數據／視頻／軟件／項目／默認」 | `evidence/locale-check.txt` |
| T04 | 前端技術棧 | `python3 factory/frontend_stack_check.py --project projects/kukuwow-prototype-20261230` | 全 PASS | 終端輸出 |
| T05 | Next 建置 | `npx tsc --noEmit` + `npm run build`（Next 16.5.3／React 19.3.1） | 建置成功、無 TypeScript 錯誤 | `evidence/typecheck.txt`、`evidence/next-build.txt` |
| T06 | 全廠閘門 | `python3 factory/full_factory_gate.py --repo-root . --project projects/kukuwow-prototype-20261230` | 全 PASS | 終端輸出 |
| T07 | 桌機畫面 | `scripts/e2e.mjs` 以 Chrome headless CDP 1440×900 載入首頁，跳過 demo 後截圖 | 房間完整、小精靈／角色／說話入口／任務板皆在視窗內（`getBoundingClientRect` 全部在視窗內）、`scrollWidth ≤ innerWidth`、console 無致命錯誤、無第三方網路請求 | `screenshots/desktop-1440x900.png`、`evidence/dom-desktop.json` |
| T08 | 手機畫面 | 同上，390×844（`deviceScaleFactor=1`、mobile emulation） | 同上、主要按鈕／輸入框高度 ≥ 44px、不裁切主要按鈕 | `screenshots/mobile-390x844.png`、`evidence/dom-mobile.json` |
| T09 | 核心流程 | `scripts/e2e.mjs` 以 Runtime.evaluate 操作 DOM：輸入「幫我整理昨天的檔案」送出 → MutationObserver 量 `t1-t0`（`data-phase="respond"`）→ 選項卡出現 → 點「好，開始吧」→ 等 `data-phase="done"` | 狀態依序 `toFront → respond → toWork → working → done`；`t1-t0 ≤ 4000ms`；任務板進度 >0；完成後成品架出現成品；全程 console 無錯誤 | `evidence/flow-test.txt` |
| T09b | 效能 | Chrome headless CDP `Performance.getMetrics`＋4G 網路節流（`Network.emulateNetworkConditions` 1.6Mbps/150ms）＋`requestAnimationFrame` 3 秒取樣 | 首屏可互動 ≤ 3000ms（4G 等效）；飛行段平均 FPS ≥ 50（無節流）；無第三方網域請求 | `evidence/perf.json` |
| T10 | 控制卡／模型卡 | 點小精靈、點「換一個來做」、點一張模型卡 | 控制卡出現；模型卡出現；選卡後小精靈色調變化並口語確認；任務不中斷 | `evidence/flow-test.txt` |
| T11 | 鏡頭推近 | 點任務板／成品架再返回 | 全螢幕面板開啟與關閉、可返回房間 | `evidence/flow-test.txt` |
| T12 | 無障礙／降載 | 鍵盤送訊息、`prefers-reduced-motion` | 可操作、主要按鈕有 aria-label | 人工檢視 |
| T13 | 美術對照 | 對照參考圖 01／06 | 完整室內場景、非剖面等距；水彩動漫混合；小精靈 Q 版半透明發光非人類仙女 | 截圖＋審查紀錄 |
| T14 | 部署 | GitHub Pages workflow 執行完成、`curl -sI` 部署連結 | HTTP 200、頁面出現原型標題 | `evidence/deploy-check.txt` |
| T15 | 伺服器常駐 | `server_keepalive_check.py --url ... --port 8931` | PASS（nohup、忽略 SIGHUP、無 TTY、HTTP 200） | 終端輸出 |
| T16 | 交付硬閘門 | `hardgate_check.py ...` 與 `run_all_gates.py ...` | 全 PASS | 終端輸出 |
| T17 | 手機通知 | `notify_phone_check.py --send` | `status=2xx` 成功 | `factory/evidence/phone-notify.log` |

## 3. 美術把關
- 房間：以參考圖 06 為風格錨點生成；檢查是否完整室內視角（非剖面、非等距）、人物比例正常、線條與水彩融合；不合格重生成或退回。
- 小精靈：以參考圖 01 為造型錨點生成；Q 版立體半透明發光圓潤生物、有小翅膀、不是仙女／人類少女；以 screen 混合疊進場景時不得有黑邊方塊。
- 動作節奏：小精靈飛到正面需有加速／緩停（ease-in-out），點頭與舉手分明，回應停留可讀，再飛回工作位；不得一閃即逝。

## 4. 風險與對策
- **圖片生成質感不穩**：不合格立即重畫並換提示詞；最終以實拍截圖對照參考圖評分。
- **手機首屏比例**：以 `object-fit: cover` + 安全區配置避免關鍵元素被裁；用 390×844 實拍確認。
- **自動播放限制**：音效預設關閉，首次點擊「開啟聲音」才啟動 Web Audio。
- **免費工人額度 429**：已實測自動重試成功；若再遇 429 依 `factory/QUOTA.md` 切換備援並留證。

## 5. 通過門檻
- 功能測試 T01–T12、T14–T17 全數 PASS；T13 美術檢視通過。
- 交付閘門評分依 `factory/SCORING.md` L1 門檻 ≥ 90 分，且由非執行工人之監督者獨立評分（本專案由工廠監督者 `openrouter/qwen/qwen3.8-flash` 獨立複核）。

## 6. 實跑結果摘要（2026-12-30）
- e2e 自動測試共 31 項全 PASS（`evidence/flow-test.txt`、`evidence/flow-test.json`）；4G 等效首屏可互動 2132ms（預算 3000ms）、飛行段 60.1 fps（門檻 50）、飛到正面 respond 約 1.0s（預算 4s）、0 第三方請求、0 console 錯誤。
- 弱掃：`npm audit` 0 vulnerabilities（升級 Next 16.5.3 / React 19.3.1 / PostCSS 8.5.35 後複掃）；靜態掃描無 eval／innerHTML／外部 script／金鑰／追蹤器。
- 全廠閘門、前端技術棧、伺服器常駐、手機通知與部署 HTTP 200 均通過（見 `README-DELIVERY.md` 與 `HANDOVER-STATE.md`）。

---

## 7. 第二階段（MVP 最小核心）測試與實跑結果（2026-12-30）

> 對應 `SDD-STAGE2.md` v1.1（規格 95 PASS）。第一階段 31 項 e2e 全部保留且維持 PASS，第二階段新增 31 項，合計 **62／62 PASS**。

### 7.1 單元測試（Node 24 內建 TypeScript type stripping）
- 指令：`node --test scripts/unit/*.test.ts`（於專案目錄）
- 結果：**20／20 PASS**（`evidence/unit-test.txt`）；涵蓋 `life.ts`（時段、`?clock`／`?day` 測試鉤、天數、植物／寵物階段、親密度、離線摘要 29／30 分界）與 `dlp.ts`（台灣身分證、Luhn 信用卡、密碼、API key、私鑰、一般句子不誤報、去重）。
- 備註：Node 會印 `MODULE_TYPELESS_PACKAGE_JSON` 效能提醒（不影響結果；因 `postcss.config.js` 仍為 CommonJS 故不設 `type: module`）。

### 7.2 靜態檢查與建置
- `npx tsc --noEmit` → EXIT_CODE=0（`evidence/typecheck-stage2.txt`）。
- `npm run build`（Next 16.5.3 靜態輸出 `out/`）→ PASS（`evidence/next-build-stage2.txt`）。
- `python3 factory/frontend_stack_check.py --project projects/kukuwow-prototype-20261230` → 全 PASS。
- `python3 factory/full_factory_gate.py --repo-root . --project projects/kukuwow-prototype-20261230` → 全 PASS。
- 弱掃：`npm audit` 0 vulnerabilities；靜態掃描無 eval／innerHTML／外部 script／金鑰樣式／追蹤器（`evidence/security-scan.txt`）。

### 7.3 e2e 第二階段新增案例（Chrome headless CDP；`scripts/e2e.mjs`）
| 對應模組 | 實測斷言 | 結果 |
| --- | --- | --- |
| M3 離線摘要 | 將 lastVisit 改為 3 小時 12 分前、firstVisit 改 10 天前重載 → 小精靈 bubble 含「離開」與時長 | PASS |
| M1 時段 | `?clock=08` → `data-period=morning`、狀態牌含早晨／早餐；`?clock=23&day=20` → `night`、狀態牌含夜晚 | PASS |
| M4 互動 | 點角色出現聊天／一起做事／看狀態／換衣服四選項；狀態面板顯示開花／成貓／第 20 天／親密度／本機示範 | PASS |
| M4 聊天 | 本機示範聊天有回覆、親密度 +1 | PASS |
| M4 換衣服 | 選白色 T 恤 → bubble 確認且 localStorage 記住 `outfit=tee` | PASS |
| M4 一起做事 | 觸發完整任務流程（任務板出現「一起準備下午茶」） | PASS |
| M9 離線 | dispatch offline → 離線提示條出現；online → 消失 | PASS |
| M8 個人化 | 口語「我想改造我的家」開啟面板、改名「阿晨」、切節慶風格 → `data-style=festival` 且持久化；首次任務完成主動邀請、可略過 | PASS |
| M7 DLP | 身分證 `A123456789` 與卡號 `4111 1111 1111 1111` 被阻擋、不送出、不記原文（log 只記已阻擋） | PASS |
| M5 OAuth PKCE | 產生授權網址含 `code_challenge_method=S256`、`code_challenge=SHA-256(verifier)`、`state`、`callback_url`；verifier 存 sessionStorage；中文說明英文頁面；取消清除 verifier | PASS |
| M5 回跳 | CDP Fetch 攔截 `POST /api/v1/auth/keys`：驗 `code` 與 `code_verifier`；回傳金鑰存 localStorage、verifier 用後即刪、URL `?code&state` 清除、金鑰不出現在畫面 | PASS |
| M6 真實任務 | 已連結＋攔截 `/chat/completions`：Authorization Bearer 使用者金鑰、model `openrouter/auto`、messages 含任務；成品顯示 AI 文字與「AI 回覆」標示 | PASS |
| M6 429 | 自訂模型 slug 回 429 → 自動改 `openrouter/auto` 重試成功（2 次請求序列） | PASS |
| M6 401 | 回 401 → 白話 toast 說明授權失效、清除金鑰、改用本機示範成品完成 | PASS |
| M5 中斷 | 重連後按中斷連結 → 金鑰清除、狀態回本機示範 | PASS |
| M9 PWA | manifest link 存在且可讀（名稱酷酷窩）、Service Worker `ready.active=true`、scope 正確 | PASS |
| M10 隱私 | 匯出 JSON 含 profile 與「阿晨」且不含測試金鑰；刪除資料需兩段確認，localStorage `kw_*` 4→0、狀態重置 | PASS |
| M11 手機 | 390×844：個人化面板／角色互動卡（四選項按鈕 ≥44px）／狀態面板皆在視窗內、無水平溢出、實拍截圖 | PASS |
| 效能 | 4G 等效（1.6Mbps／150ms，繞過並清除 SW 快取之冷啟動）首屏可互動 **2176ms** ≤3000ms；飛行段 **60.2 fps** ≥50；respond **1019ms** ≤4000ms；console 0、非 mock HTTP 錯誤 0、第三方網域 0（僅允許使用者主動連結之 OpenRouter，測試以 CDP mock） | PASS |

### 7.4 部署實測（GitHub Pages，最終）
- Workflow `Deploy 酷酷窩原型 to GitHub Pages` 最終 run `52575624687` 成功（commit `e323e93`，Next 16 靜態輸出上傳部署；前次 run `52573582619` 為第二階段初版，已由最終版取代）。
- `https://shen-yang-tw.github.io/ai-template/` HTTP 200；HTML／CSS／JS／room.webp／sprite.webp／icon-192.png／manifest.webmanifest／sw.js 皆 200（`evidence/deploy-check.txt`；`evidence/deploy-dom.txt`）。
- 部署站 Chrome headless 390×844 檢查（`evidence/deploy-dom.txt`，`?clock=23`）：`data-period=night`、生活狀態牌顯示夜晚、點角色 bubble 為夜晚台詞「夜深了，我把燈調柔一點剛剛好。」、互動卡出現、換衣服 toast rect y=138..170 不與任務板 y=61..117 重疊、CSP meta 存在、manifest 可讀（酷酷窩、2 icons）、Service Worker 啟用且 scope 為 `https://shen-yang-tw.github.io/ai-template/`、無水平溢出、console 0 錯誤、HTTP 錯誤 0。

---

## 8. 第三階段（12 項修正）測試與實跑結果（2026-12-30）

> 對應 `SDD-STAGE3.md` v1.1（規格 96 PASS）。舊第二階段 e2e 已由第三階段整合版 `scripts/e2e.mjs` 取代（覆蓋核心回歸＋新 12 項）。

### 8.1 指令與結果
- `node scripts/e2e.mjs`（本機）與 `E2E_URL=https://shen-yang-tw.github.io/ai-template/ node scripts/e2e.mjs`（部署站）：**75／75 PASS**（`evidence/flow-test.txt`、`flow-test.json`；console 0、非 mock HTTP 錯誤 0、第三方網域 0；桌面 1440×900＋手機 390×844）。
- `node --test scripts/unit/*.test.ts`：**68／68 PASS**（`evidence/unit-test.txt`；life/dlp/intent/festival/garden/pets）。
- `npx tsc --noEmit` EXIT_CODE=0（`evidence/typecheck-stage3.txt`）；`npm run build` PASS（`evidence/next-build-stage3.txt`）。
- `node scripts/perf-check.mjs`：4G（1.6Mbps/150ms）冷啟動首屏 **2865ms** ≤3000、FPS **60.0** ≥50（`evidence/perf.json`）。
- `python3 scripts/brightness-check.py`：night/day = **0.990**（場景 0.985）≥0.88（`evidence/night-brightness.txt`）。
- `python3 scripts/seam-check.py`：五角度無黑邊、359° vs 0° 相似度 **0.9680** ≥0.95（`evidence/seam-check.txt`）。
- `node scripts/lang-e2e.mjs <url>`：zh-TW 與 en-US 全新 Chrome 設定檔，navigator.language／html lang／placeholder／呼叫按鈕／5 場景按鈕／kw_lang=null 全部 PASS；截圖 `screenshots/lang-zh-390x844.png`、`lang-en-390x844.png`（`evidence/lang-check.txt`）。
- `node scripts/mouth-modularization-audit.mjs`：如實輸出「嘴巴不會動、部分模組化」（`evidence/mouth-modularization-audit.txt`）。
- 弱掃：npm audit 0、靜態掃描 0（`evidence/security-scan.txt`）；`full_factory_gate.py`、`frontend_stack_check.py`、`hardgate_check.py`、`run_all_gates.py` 全 PASS；手機通知實送（`factory/evidence/phone-notify.log`）。

### 8.2 e2e 75 項覆蓋摘要
- 基礎／第 2、3、7 項：demo 顯示→跳過後精靈隱藏、唯一輸入框 1 個、無 chat-input、呼叫按鈕→飛到中央放大說話、回覆後 `?spriteHide=600` 自動隱藏、一男一女在場、精靈正面朝前、`?ambient=2` 短暫飛過上方不擋中央並自動消失。
- 第 1 項：你是誰→自我介紹不成品／不出選項卡；幫我→意圖澄清卡可選聊天或交辦；幫我整理昨天的檔案→完整任務（複述、選項卡、暫停/繼續、換模型、完成成品）；已連結＋mock OpenRouter：一般聊天真呼叫 chat/completions 回 AI 回覆且不成品、你是誰仍本地回答不呼叫、真實 AI 任務成品含 AI 內容。
- 第 4 項：人物點擊 responding＋transform 改變＋bubble＋唯一輸入框切換對象；人物卡片無 input/textarea 且看狀態／換衣服／一起做事有效；貓 meow／狗 bark 音效事件＋log＋文字；底部對話寵物回覆喵／汪；植物卡顯示種類／階段／天數／澆水；池塘投石 startled（koi×2/turtle/ripple/msg/splash）＋餵魚 feeding；涼亭喝茶＋親密度+1。
- 第 5、6 項：夜景樣式檢查＋亮度腳本 PASS；音效 playing/running ↔ hidden/pagehide paused/suspended ↔ visible/pageshow playing/running。
- 第 8 項：五場景切換與背景載入、浴室無人其餘兩人、場景箭頭循環；中秋/聖誕節日活動與平日無旗幟；花圃播種→localStorage→改 plantedAt 6 天前重載不用 hook 自動開花→澆水；涼亭／池塘。
- 第 9 項：場景列切換；pointer 旋轉 0/90/180/270/359/0 截圖＋seam-check；手機 CDP 觸控滑動角度 29°、拖曳 FPS 60.1。
- 帳號／隱私／PWA 回歸：OAuth PKCE URL 與 mock 回跳換金鑰／verifier 刪除／URL 清理／金鑰不顯示；匯出含花圃／profile 不含金鑰；刪除兩段確認清空 kw_* 並重置場景與對話；PWA manifest/SW active；離線提示條。
- 手機：主畫面唯一輸入框、精靈隱藏、所有主要元件在視窗內且按鈕 ≥44px、無水平溢出；庭院所有熱點在視窗內；意圖卡／呼叫精靈／寵物／人物／種子卡／植物卡皆手機實測與截圖。

## 9. 第四階段（18 項修正）測試與實跑結果（2026-12-30）
### 9.1 指令與結果
- 型別：`npx tsc --noEmit` → EXIT 0（`evidence/typecheck-stage4.txt`）
- 建置：`npm run build` → PASS（`evidence/next-build-stage4.txt`）
- 單元：`node --test scripts/unit/*.test.ts` → **112/112 PASS**（新增 `world.test.ts` 19、`engineer.test.ts` 25，既有 68；`evidence/unit-test.txt`）
- e2e：`node scripts/e2e.mjs` → 本機 **109/109 PASS**；部署站 `E2E_URL=https://shen-yang-tw.github.io/ai-template/ node scripts/e2e.mjs` → **109/109 PASS**（`evidence/flow-test.txt/.json` base 為部署站）
- 效能：`node scripts/perf-check.mjs` → 4G 首屏 **2603ms** ≤3000、FPS **59.8** ≥50（`evidence/perf.json`）
- 真四方向：`python3 scripts/seam-check.py` → PASS（像素差 >20、鏡像相似度 <0.90、359°/0° **0.9713**、無黑邊；`evidence/seam-check.txt`）
- 方向稽核：`python3 scripts/stage4-direction-audit.py` → PASS（20 張背景互異/非 SVG/≤150KB/風格直方圖/語意重複人工審核；`evidence/stage4-direction-audit.txt`、`screenshots/stage4-dir-*-sheet.png`）
- 嘴型：`python3 scripts/stage4-mouth-pixel-diff.py` → PASS（人物 max diff 0.104、小精靈 1.125；`evidence/stage4-mouth-pixel-diff.txt`）；`node scripts/mouth-modularization-audit.mjs` → 嘴型分層元件存在（`evidence/stage4-mouth-audit.txt`）
- 夜景：`python3 scripts/brightness-check.py` → PASS（full 0.981、scene 0.971 ≥0.88；`evidence/night-brightness.txt`）
- 國際化：本機 `node scripts/lang-e2e.mjs` → **19/19 PASS**（`evidence/stage4-lang-check.txt`）；部署站 → **19/19 PASS**（`evidence/lang-check.txt`）；`stage4-lang-shots.mjs` 產出 zh/en 引導截圖；i18n zh/en 各 525 keys 對齊（`evidence/stage4-i18n-audit.txt`）
- 真連線聊天（非 mock）：`node scripts/stage4-live-chat.mjs` → PASS（真實 OpenRouter API HTTP 200、nonce 回覆命中、AI 回覆標示、金鑰不外洩；`evidence/stage4-live-chat.txt/.json`、`screenshots/stage4-live-chat.png`）
- OAuth 官方頁與錯誤回應：`node scripts/stage4-oauth-live.mjs` → PASS（授權 URL 參數齊全、動態動畫完成、實際導向官方頁截圖；curl OPTIONS 204／假 code POST 400 Invalid code CORS `*`；`evidence/stage4-oauth-live.txt/.json`）
- 弱掃：`npm audit --omit=dev` 0 vulnerabilities、靜態掃描 0（`evidence/security-scan-stage4.txt`）
- 全廠與入口閘門：見 `evidence/run-all-gates-stage4.txt`（11/11 PASS）與 `factory/evidence/phone-notify.log`

### 9.2 e2e 109 項覆蓋摘要（第四階段新增）
1. 新 demo：視窗風暴 5 視窗＋使用者抱頭 → 逐字定案台詞（zh 完全比對）＋小精靈說話嘴型 → 視窗消失回客廳 → 精靈自動隱藏 → 主動 AI 引導（原因/費用/跳過）。
2. AI 帳號：topbar 常駐入口；OAuth 引導（4 步驟＋4 關鍵字＋3 預填）、動畫完成前 disabled、完成後 auth URL 含 `code_challenge_method=S256`/`state`/`key_label`/`limit=5`/`expiration=30-days`、取消清 PKCE；拒絕/state 不符/400 各自白話錯誤且維持示範；成功回跳存金鑰、URL 清理、verifier 刪除、立即真金鑰對話驗證、金鑰不顯示；已連結時小精靈聊天真呼叫 `/chat/completions` 並標「AI 回覆」；AI 任務成品。
3. 真四方向 360：4 張方向圖 URL 互異、0→90→180→270→359→0、opacity 對應 front/right/back/left、無 mirror tile、seam-check PASS、手機觸控滑動旋轉。
4. 單物件：吉他旋轉按鈕 0→90 換 `guitar-right.webp`；拖曳家具寫入 `kw_world_v1`，重載後位置與 tee 服裝保留；盆栽拖曳不誤開檢視、點盆栽 `pot-viewer` 0/90/180/270 換圖、種子階段俯視 `seed-top.webp`、植物卡純文字無 SVG/IMG；小精靈 4 角度檢視。
5. 嘴型：人物與小精靈 `data-speaking=true`、600ms 內至少 2 種 `data-mouth`＋連拍截圖＋像素差 PASS。
6. 人物卡片：換衣服 tee src 改變且持久化；一起做事只人物泡泡＋不呼叫小精靈/不建任務/不出選項卡；平台唯一輸入框。
7. 控制卡：`control-hide` 文字「隱藏小精靈」、點後 sprite hidden、任務仍 working。
8. 工程師模式：同一輸入框 `/help`、`/whoami`、`/scene kitchen`、`/lang en`→zh、`/ai status`、`echo`、未知指令、`/reset` 二段確認清空 `kw_*`；關閉回一般模式。
9. 五場景：各 4 方向圖 loaded＋互異、浴室無人其餘人物/盆栽/物件齊全；庭院 `pot-garden-0` 種子、播種向日葵、6 天後 bloom、澆水保存、節日/池塘/涼亭回歸。
10. 手機 390×844：主畫面元件全部在視窗內無溢出、按鈕 ≥44px、信箱/盆栽卡在視窗內、拖曳 FPS ≥45、意圖卡、人物卡、貓互動全 PASS。

### 9.3 測試鉤（僅供測試與截圖，不影響一般資料）
`?clock=HH`、`?day=N`、`?gardenDay=N`、`?date=YYYY-MM-DD`、`?ambient=秒`、`?spriteHide=毫秒`、`?angle=度`、`?scene=sceneId`、`?demoMs=毫秒`、`?oauthDemoMs=毫秒`。


## 10. 第五階段（分層可動物件＋真360°＋手機版按鈕優化）測試與實作
- **模組**：`src/components/{PanoramaScene,PixiSpineActor,ObjectSpinner,Stage5UI}.tsx`；`src/lib/{security,objectSpinner,customize,packages,usage,growth,sync,voice}.ts`；`GameWorld.tsx` 整合 PSV 全景＋Pixi/Spine 角色（8 actor×11 圖層）＋三層視差＋接觸陰影/場景 anchor/姿勢＋ObjectSpinner 卡片；`KukuwowHome.tsx` 整合六圓鈕/商店/自訂/語音/額度/寵物 AI/備份/成長/節日。
- **素材腳本**：`scripts/make_panoramas.py`（5 張 2048×1024 2:1 全景，8% 重疊＋左右循環混合）；`scripts/build_spine_assets.py`（8 actor×11 圖層＋Spine JSON/atlas）；`scripts/make_sprite_sheets.py`（27 張 2048×256 8 格；角色由設定圖人工框選，家具/盆栽程式 3D 透視轉向）。
- **單元測試**：`scripts/unit/stage5-core.test.ts`＋`stage5-security.test.ts` **63/63 PASS**（objectSpinner frame 計算/循環/background-position 正向百分比；customize 選項/持久化；packages pack/install/uninstall/update/rollback/權限隔離；usage 80%/100%；growth 年齡階段；sync 匯出/匯入/合併/舊版；security sanitize/wrap/validatePackage 惡意包/chatErrorHumanKey）。
- **e2e**：`scripts/e2e-stage5.mjs` **45 組（100+ 斷言）PASS**：PSV 載入/yaw 拖曳/五全景 200/三層視差；8 Spine JSON；Pixi canvas/idle/respond/speak/blink；五場景姿勢/陰影/anchor/手機無溢出；ObjectSpinner 尺寸/關閉鈕 44px/固定按鈕下層/拖曳 frames 2→4→7→1＋sprite 圖層載入；時間/節日/成長；自訂即時套用＋重載保留；成品包自動上架/安裝/移除/更新/rollback；寵物 mock 注入防護＋記憶；語音權限/波形/字幕/自動送出/嘴型/打斷；額度 80/100；工程師面板；備份匯出/匯入；手機六鈕 44×44/icon 32px/狀態不截斷/商店/360 卡片。
- **媒體稽核**：`scripts/stage5-media-audit.py`（全景 2:1/接縫/邊緣亮度；27 精靈圖 8 格 α/相鄰內容差/鏡像相似度；8×8 角度切圖非空白/色調/非鏡像；動畫與旋轉連拍像素差；GIF 輸出）。
- **真連線**：`scripts/stage5-live-chat.mjs`（寵物貓＋人物真實 OpenRouter 免費模型 HTTP 200、nonce、AI 標示、金鑰不外洩）。
- **已知限制**：語音實機（無麥克風/聲線）與跨裝置雲端同步未完成；其餘見 README-DELIVERY 第 6 節。

## 11. 第六階段（視覺與體驗 12 項修正）測試與實作
- **素材腳本**：`scripts/make_panoramas_v6.py`（4 方向中央直立投影＋48px 重疊＋wrap，5 場景 2048×1024）；`scripts/build_stage6_spine.py`（16 組 512 高解析 Spine：2 角色×5 服裝＋5 寵物＋小精靈、11 圖層、局部膚色羽化臉部、髮色/膚色遮罩）；`scripts/build_stage6_plants.py`（6 植物×4 階段×8 角度＋8 格 sheet）；`scripts/stage6-media-audit.py`（GIF/像素差/臉部/綠葉/夜景稽核）。
- **模組**：`src/lib/persona.ts`（人設×主題×4 變化＋personaInfo）；`customize.ts` 新增 `pet.names{cat,dog}`、`petDisplayName`；`PixiSpineActor.tsx` 512 畫布＋服裝變體；`GameWorld.tsx` 新立面錨點、真盆栽、澆水、寵物卡、together overlay、浴室提示、光影層、中立圖層；`KukuwowHome.tsx` 一鍵切換對話對象、人設對話/記憶、共同動作、商店白話；`Stage5UI.tsx` 商店縮圖/價格、自訂真圖預覽與貓狗名字欄。
- **e2e**：`scripts/e2e-stage6.mjs` **52/52 PASS**（涵蓋 12 項：全景 SHA/無矩形/無空帶/浴室提示、腳底/陰影/家具不重疊、臉部圖層與 speak/blink、貓狗卡片/命中區/動畫、盆栽綠葉/360 置中/澆水、自訂預覽/套用/保存、人設 4 變化/記憶/共同動作、召喚切換/隱藏一致、夜間濾鏡與亮度一致、膠囊 4 寬度/卡片不遮/z-index、商店縮圖/價格/術語掃描、英文 8 面板 CJK clean、手機五場景）。
- **單元**：`scripts/unit/stage6.test.ts` 7 tests（服裝 5、獨立名字/en、舊資料相容、人設 4 變化、personaInfo、553 鍵對齊、新字串）；全部 `scripts/unit/*.test.ts` **182/182 PASS**。
- **稽核**：`stage6-i18n.mjs` PASS（zh/en 553 keys、en 8 面板 clean）；`stage6-media-audit.py` PASS；`perf-check.mjs` 2934ms/60.1fps；`lang-e2e.mjs` PASS。

## 12. 第七階段（三工人客廳場景模組預覽版）測試與流程
- 隔離模板 `/tmp/opencode/s7-template`：`src/lib/livingScene.ts` 模組 + 骨架整合（GameWorld 讀 characters/props/z/parallax；PanoramaScene 讀 seamBlend/defaultYaw；baseline 使用重現接縫的 `public/assets/stage7/living-seam.webp`）；`scripts/unit/livingScene.test.ts` 5 項（比例/落地/視差/z 與不重疊/全景）供工人自檢。
- 稽核 `scripts/stage7-preview-audit.mjs`：對 URL 以 CDP 量 DOM 比例、anchor y、contact-shadow、PSV drag 240px 後三層 transform 位移、z-index、人物×家具重疊、elementFromPoint、pano variant/seamBlend/yawDelta，輸出 `evidence/stage7-audit-{label}.json` 與 desktop/mobile/rotated 截圖。
- 三工人預覽：`/tmp/opencode/s7-workers/worker-{a,b,c}`；A iceman-free、C hy4-flash-free、B 指定 glm 429 後白名單內 hy4 備援；三者僅改 `livingScene.ts`、unit 5/5 PASS、audit PASS；baseline FAIL。
- 比較圖/GIF：`screenshots/stage7-compare-{a,b,c}.png`、`stage7-compare.gif`、`stage7-*-rotation.gif`；獨立評分 Qwen A 94/B 93/C 92；正式站未合併。

## 13. 第八階段（還原至第二階段完成版本預覽）流程與驗證
- 目標 commit `587b083`（Stage2 最後）；隔離 repo `/tmp/opencode/s8-restore-repo`（`git archive 587b083:projects/kukuwow-prototype-20261230` + 同版 node_modules + `npm run build`）。
- `scripts/stage8-restore-audit.mjs`：Chrome headless 對 before（現行 Stage6 app 8931）與 after（Stage2 預覽 8936）各桌面 1440×900/手機 390×844 截圖並量 DOM 特徵；`evidence/stage8-restore-verify.json` 計算像素差（57.18/52.04 >15）、before/after 特徵計數（before shop-btn=1/panorama=1/character-male=1/pixi=5/top-btn=6；after input=1/dock=1/top-btn=3、shop/panorama/character/pet-card/pixi=0）、console/http errors 0、pass=true。
- 伺服器：`setsid nohup python3 scripts/serve.py 8936 0.0.0.0`（PID 487805），`server_keepalive_check.py` PASS；隔離副本 `full_factory_gate.py` PASS；正式 repo app 無變更（`git diff 5b1fdda..HEAD -- src public package.json` 空）。
- 工人 smoke 存 `evidence/stage8-smoke-*.json`；工人還原/build 會話 `ses_d3904045bffesMsvXuFJ37maBH`（opencode/iceman-free，cost0）；規格 Qwen v1.4 97 PASS；獨立驗證 Qwen 96 PASS；版本紀錄 `evidence/stage8-version-record.txt`；等待確認旗標 `stage8-restore-preview.flag`。

## 14. 第九階段（第一階段最上層 UI 公開獨立路徑預覽）流程與驗證
- 新 UI 獨立子應用 `ui-stage1/`（Next.js 16.5.3 + React 19.3.1 + TypeScript 5.5.4 + Tailwind 3.4.1，`output: 'export'`）；既有正式站 app `src/public/package.json/next.config.mjs` 不變更。
- 部署：`.github/workflows/deploy-pages.yml` 建置正式站 root（`NEXT_PUBLIC_BASE_PATH=/ai-template`）與 `ui-stage1`（`/ai-template/ui-stage1`），複製 `ui-stage1/out/.` 至 `out/ui-stage1/` 後上傳同一 Pages artifact；驗證 `! grep -q 'ui-stage1' out/index.html`；公開預覽 `https://shen-yang-tw.github.io/ai-template/ui-stage1/`，正式站 root 未被覆蓋（`evidence/stage9-official-unchanged.txt`：長度 25745、正規化 build id 後相同、特徵計數不變）。
- `scripts/stage9-ui-audit.mjs`：Chrome headless CDP 1440×900／390×844，72 項檢查（六按鈕數量與順序、工程師 `</>`、設定 `[data-icon="gear"]`、品牌/任務/成品架/場景/對話框、角標 0、所有必要文案、四面板精確內容與開關、聲音/重看/場景/送出/Esc 互動、無水平溢出、觸控 ≥44px、手機卡片收合 ≤72px、桌機／手機相對位置、console/HTTP/外部請求 0）；本機與公開站各 72/72 PASS（`evidence/stage9-ui-audit.json`、`stage9-deploy-audit.json`）。
- `scripts/stage9-make-compare.py`：版型圖內層 app 裁切與實拍並排輸出 `screenshots/stage9-compare-{desktop,mobile}.png`（公開站重拍 `stage9-deploy-compare-*`）。
- 派工：白名單三免費模型 smoke（iceman PASS/hy4 PASS/glm 40s timeout 429重試，cost0）；UI 實作工人 `opencode/iceman-free`（`ses_d38c971d8ffeZSGM1FyJr1GmCy`，cost0）；無付費工人；Qwen 規格 95 PASS／驗收 91 PASS／交付 89 FAIL→補件複評 92 PASS；花費 `evidence/stage9-cost-evidence.txt`；`full_factory_gate.py` PASS；通知 `xeBSymd80Jfa`。

---

## 第十階段（ui-stage1 三處 UI 修正）測試與驗收紀錄（2026-12-30）
- 範圍：只改 `ui-stage1/src/app/page.tsx`（`task-label`／`shelf-label`）與 `globals.css`（設定面板左右排列、手機卡片可見文字標籤、桌機／手機底部間距）；正式站 app 原始碼不變。
- 型別／建置：root 與 ui-stage1 `npx tsc --noEmit` exit 0（`evidence/stage10-typecheck.txt`）；`NEXT_PUBLIC_BASE_PATH=/ai-template/ui-stage1 npm run build` exit 0（`evidence/stage10-build-local.txt`）。
- 稽核：`scripts/stage10-ui-audit.mjs` 本機 84/84 PASS（`evidence/stage10-ui-audit.json`）、公開站 84/84 PASS（`evidence/stage10-deploy-audit.json`）；新增檢查涵蓋設定卡 `flex-direction: row` 與左右並排幾何（6 列）、task/shelf 文字標籤 visible、scene-chat ≥16px、shelf-chat ≥24px、四組 bounding box 零交集、回覆氣泡不遮擋。
- 公開部署：GitHub Actions run `52772757343` success，commit `1ab34f9`；https://shen-yang-tw.github.io/ai-template/ui-stage1/ HTTP 200；正式站 root 未覆蓋（`evidence/stage10-official-unchanged.txt`）。
- 評分：規格 95 PASS、驗收 95 PASS（獨立工廠監督者 Qwen）；交付獨立評分 95 PASS（`evidence/stage10-delivery-score-qwen.json`）。
- 閘門：`full_factory_gate.py` PASS、`run_all_gates.py` 11/11 PASS、手機通知已送（`evidence/stage10-run-all-gates.txt`、`evidence/stage10-notify.txt`）。

---

## 第十一階段（ui-stage1 七項互動修正，監督者 DeepSeek V4.1／1214 不用 Qwen）測試與驗收紀錄（2026-12-30）
- 範圍：`ui-stage1/src/app/page.tsx`、`globals.css`（商店過濾/購買回饋、場景真換、聊天歷史、膠囊間距、Logo 不重疊、提示條不蓋卡、設定列可點）；監督者複製既有 4 張場景素材至 `ui-stage1/public/assets/scenes/`；正式站 app 原始碼不變。
- 型別／建置：root 與 ui-stage1 `npx tsc --noEmit` exit 0（`evidence/stage11-typecheck.txt`）；`NEXT_PUBLIC_BASE_PATH=/ai-template/ui-stage1 npm run build` exit 0（`evidence/stage11-build-local.txt`）。
- 稽核：`scripts/stage11-ui-audit.mjs` 本機 130/130 PASS（`evidence/stage11-ui-audit.json`）、公開站 130/130 PASS（`evidence/stage11-deploy-audit.json`）；新增 46 項檢查涵蓋商店分類過濾與購買回饋、四場景背景切換、聊天累加＋重整持久化、膠囊間距、Logo/小精靈零交集、hint-bar 不遮擋、設定六列點擊與鍵盤操作。
- 公開部署：GitHub Actions run `52780335759` success，commit `b4230bf`；https://shen-yang-tw.github.io/ai-template/ui-stage1/ HTTP 200；正式站 root 未覆蓋（`evidence/stage11-official-unchanged.txt`）。
- 評分：規格 89 FAIL → 97 PASS；驗收 93 PASS（工廠監督者 DeepSeek V4.1 獨立評分）；交付獨立評分 92 PASS（`evidence/stage11-delivery-score-deepseek.json`）。
- 閘門：`full_factory_gate.py` PASS、`run_all_gates.py` 11/11 PASS、手機通知已送（`evidence/stage11-run-all-gates.txt`、`evidence/stage11-notify.txt`）。

---

## 第十二階段（ui-stage1 七項體驗修正，監督者 DeepSeek V4.1／1214 不用 Qwen）測試與驗收紀錄（2026-12-31）
- 範圍：`ui-stage1/src/app/page.tsx`、`globals.css`、新增 `src/lib/bgm.ts`（Logo/膠囊間距/提示條不遮擋/卡片不被切/工程師終端機 icon/Web Audio 背景音樂/開場文字等看完）；正式站 app 原始碼不變、未新增素材。
- 型別／建置：root 與 ui-stage1 `npx tsc --noEmit` exit 0（`evidence/stage12-typecheck.txt`）；`NEXT_PUBLIC_BASE_PATH=/ai-template/ui-stage1 npm run build` exit 0（`evidence/stage12-build-local.txt`）。
- 稽核：`scripts/stage12-ui-audit.mjs` 本機 209/209 PASS（`evidence/stage12-ui-audit.json`）、公開站 209/209 PASS（`evidence/stage12-deploy-audit.json`）；涵蓋 intro 首次/等待 3.5 秒/關閉/重看、工程師終端機 icon、bgm 狀態切換與靜態檢查、320×700～1440×900 七種視窗 Logo/間距/hint/卡片/聊天零遮擋、商店/場景/聊天/設定回歸。
- 公開部署：GitHub Actions run `52788337407` success，commit `e8263f6`；https://shen-yang-tw.github.io/ai-template/ui-stage1/ HTTP 200；正式站 root 未覆蓋（`evidence/stage12-official-unchanged.txt`）。
- 評分：規格 96 PASS、驗收 93 PASS（工廠監督者 DeepSeek V4.1 獨立評分）；交付獨立評分 94 PASS（`evidence/stage12-delivery-score-deepseek.json`）。
- 閘門：`full_factory_gate.py` PASS、`run_all_gates.py` 11/11 PASS、手機通知已送（`evidence/stage12-run-all-gates.txt`、`evidence/stage12-notify.txt`）。

---

## 第十三階段（底部膠囊安全間距、開場指定台詞全文等看完、Logo 小精靈、背景音樂真有聲）測試與驗收紀錄（2026-12-31）
- 範圍：`ui-stage1/src/app/page.tsx`、`globals.css`、`src/lib/bgm.ts`；正式站 app 原始碼不變、未新增素材。
- 型別／建置：root 與 ui-stage1 `npx tsc --noEmit` exit 0（`evidence/stage13-typecheck.txt`）；`NEXT_PUBLIC_BASE_PATH=/ai-template/ui-stage1 npm run build` exit 0（`evidence/stage13-build-local.txt`）。
- 稽核：`scripts/stage13-ui-audit.mjs` 本機 229/229 PASS（`evidence/stage13-ui-audit.json`）、公開站 229/229 PASS（`evidence/stage13-deploy-audit.json`）；涵蓋四種手機視窗底部對話框安全間距、intro 指定台詞全文逐字＋等待 3.5 秒＋小視窗可捲動、Logo 八視窗零交集、背景音樂 AudioContext running＋Analyser level>0.0001＋音量同步＋三次按鈕切換。
- 背景音樂實測：`evidence/stage13-bgm-runtime.txt`（桌面 on level≈0.005、手機 on level≈0.0011、音量 80% masterGain=0.176）。
- 公開部署：GitHub Actions run `52806937803` success，commit `efd0419`；https://shen-yang-tw.github.io/ai-template/ui-stage1/ HTTP 200；正式站 root 未覆蓋（`evidence/stage13-official-unchanged.txt`）。
- 評分：規格 FAIL→95 PASS；驗收 92 PASS（工廠監督者 DeepSeek V4.1 獨立評分）；交付獨立評分 95 PASS（`evidence/stage13-delivery-score-deepseek.json`）。
- 閘門：`full_factory_gate.py` PASS、`run_all_gates.py` 11/11 PASS、手機通知已送（`evidence/stage13-run-all-gates.txt`、`evidence/stage13-notify.txt`）。

---

## 第十四階段（品牌頭像＋酷酷窩、6 按鈕卡片與底部膠囊同時完整顯示、背景音樂首次互動即出聲）測試與驗收紀錄（2026-12-31）
- 範圍：`ui-stage1/src/app/page.tsx`、`globals.css`、`src/lib/bgm.ts`；正式站 app 原始碼不變、未新增素材。
- 型別／建置：root 與 ui-stage1 `npx tsc --noEmit` exit 0（`evidence/stage14-typecheck.txt`）；`NEXT_PUBLIC_BASE_PATH=/ai-template/ui-stage1 npm run build` exit 0（`evidence/stage14-build-local.txt`）。
- 稽核：`scripts/stage14-ui-audit.mjs` 本機 261/261 PASS（`evidence/stage14-ui-audit.json`）、公開站 261/261 PASS（`evidence/stage14-deploy-audit.json`）；涵蓋品牌頭像（sprite.webp sha256 不變、無可見 ✦）、六按鈕卡片＋對話框同時完整顯示（桌機/手機/320×568/360×640）、bgm 首次手勢自動播放（30ms running、masterGain/level 門檻、OfflineAudioContext offlineRms>0.01、音量 40/70/80、重整後點聊天框）、第十三階段全部回歸。
- 背景音樂實測：`evidence/stage14-bgm-runtime.txt`（intro-done level 0.118、offlineRms 0.0915、手機 0.052、重整後聊天框 0.034；全部 ctxState=running、masterGain=0.245）。
- 公開部署：GitHub Actions run `52827054747` success，commit `fe8c7a6`；https://shen-yang-tw.github.io/ai-template/ui-stage1/ HTTP 200；正式站 root 未覆蓋（`evidence/stage14-official-unchanged.txt`）。
- 評分：規格 92 FAIL→90 FAIL→96 PASS；驗收 92 PASS（工廠監督者 DeepSeek V4.1 獨立評分）；交付獨立評分 95 PASS（`evidence/stage14-delivery-score-deepseek.json`）。
- 閘門：`full_factory_gate.py` PASS、`run_all_gates.py` 11/11 PASS、手機通知已送（`evidence/stage14-run-all-gates.txt`、`evidence/stage14-notify.txt`）。

---

## 第十五階段（品牌小精靈頭部最大化無圓框、開場卡片文字齊左＋上方頭像垂直居中＋刪除重看文字、舒壓療癒背景音樂預設開啟聲音）測試與驗收紀錄（2026-12-31）
- 範圍：`ui-stage1/src/app/page.tsx`、`globals.css`、`src/lib/bgm.ts`；正式站 app 原始碼不變、未新增素材。
- 型別／建置：root 與 ui-stage1 `npx tsc --noEmit` exit 0（`evidence/stage15-typecheck.txt`）；`NEXT_PUBLIC_BASE_PATH=/ai-template/ui-stage1 npm run build` exit 0（`evidence/stage15-build-local.txt`）。
- 稽核：`scripts/stage15-ui-audit.mjs` 本機 271/271 PASS（`evidence/stage15-ui-audit.json`）、公開站 271/271 PASS（`evidence/stage15-deploy-audit.json`）；涵蓋品牌頭部無圓框裁切/最大化/多視窗、intro head 裁切/無圓框/stack 垂直居中/文字齊左/無「正在重看短劇」/等 3.5 秒/replay、bgm 預設 soundOn=true＋首次手勢 30ms running＋Analyser/OfflineAudioContext 波形＋音量 40/70/80＋手機/重整後聊天框手勢、第十四階段回歸。
- 背景音樂實測：`evidence/stage15-bgm-runtime.txt`（公開站 intro-done level 0.0966、offlineRms 0.0539、masterGain 0.245、ctxState running）。
- 公開部署：GitHub Actions run `52833837779` success，commit `f3539f5`；https://shen-yang-tw.github.io/ai-template/ui-stage1/ HTTP 200；正式站 root 未覆蓋（`evidence/stage15-official-unchanged.txt`）。
- 評分：規格 96 PASS；驗收第1次 87 FAIL（缺交付文件）→ 補齊重評 90 PASS；交付獨立評分 94 PASS（`evidence/stage15-acceptance-score-deepseek-v2.json`、`stage15-delivery-score-deepseek.json`）。
- 閘門：`full_factory_gate.py` PASS、`run_all_gates.py` 11/11 PASS、手機通知已送（`evidence/stage15-run-all-gates.txt`、`evidence/stage15-notify.txt`）。

---

## 第十六階段（assets 指定頭部圖、購買/刪除先確認、語言真切換、聊天產生任務、CC0 療癒曲庫音樂）測試與驗收紀錄（2026-12-31）
- 範圍：`ui-stage1/src/app/page.tsx`、`globals.css`、`src/lib/bgm.ts`；監督者提供 `public/assets/elves/elf-head-{brand,intro}.webp` 與 `public/assets/audio/relaxing-calm-loop.mp3`；正式站 app 不變。
- 型別／建置：root 與 ui-stage1 tsc exit0（`evidence/stage16-typecheck.txt`）；build exit0（`evidence/stage16-build-local.txt`）。
- 稽核：`scripts/stage16-ui-audit.mjs` 本機 70/70 PASS、公開站 70/70 PASS；涵蓋頭部圖 sha256/無圓框/尺寸、intro 居中/齊左/等 3.5 秒/無重看文字、確認框取消/確認/餘額、語言切換/重整保留、聊天任務/持久化/刪除清空、音樂載入/播放 currentTime 遞增/聲音開關/重整後手勢、多視窗回歸。
- 音樂實測：`evidence/stage16-bgm-runtime.txt`（paused=false、currentTime 0.44→0.89、duration 19.31、readyState 4、volume 0.7）。
- 部署：run `52848055063` success、commit `d4b1022`、HTTP 200；正式站未覆蓋（`evidence/stage16-official-unchanged.txt`）。
- 評分：規格 97 PASS；驗收 96 PASS、交付 95 PASS（`evidence/stage16-acceptance-score-deepseek.json`、`stage16-delivery-score-deepseek.json`）；閘門 PASS（`stage16-run-all-gates.txt`）。

---

## 第十七階段（head-01/02.png、購買不保存、聊天任務意圖、訊息不遮擋、預設音量40；音樂候選三首待試聽）測試紀錄（2026-12-31）
- scripts/stage17-ui-audit.mjs 本機 24/24 PASS、公開站 24/24 PASS；typecheck/build exit0；音樂 still relaxing-calm-loop.mp3 volume 0.4 currentTime 遞增（evidence/stage17-bgm-runtime.txt）；audition 頁 3 首 CC BY 3.0 候選可播；App 音樂替換暫停等使用者試聽。

## 第十八階段測試紀錄（2026-12-31）
stage18-ui-audit 本機/公開站 31/31 PASS；typecheck/build exit0；音樂 meditation-impromptu-02.mp3 duration 249.1s、readyState 4、volume 0.4、currentTime 遞增；購買保存 reload、刪除重置、AI Toast 串接後不再出現、訊息固定高捲動零遮擋、聊天不生任務、audition 三首保留皆通過。

## 第十九階段測試紀錄（2026-12-31）
stage19-ui-audit 本機/公開站 11/11 PASS：favicon.png/觀看說明、AI Toast 緊貼對話框上方且 linked 後消失、history 卡片預設隱藏+麥克風右側按鈕顯示、固定高度 180/150 捲動零遮擋、AI 連結說明卡片含警示/隱私強調/示意截圖+動態授權指示/OpenRouter 連結；typecheck/build exit0。獨立評分會話未完成，未編造。

## 第二十階段測試紀錄（2026-12-31）
stage20-ui-audit 本機/公開站 9/9 PASS：真實截圖 img 載入+動態脈衝/彈跳授權指示、無象徵圖與假完成按鈕、取消授權確認保留/關閉、OAuth 導向含 callback_url/code_challenge/S256、callback 交換後已連結重載保持且 Toast 不顯示、解除連結先確認並清除 key；typecheck/build exit0。

## 第二十一階段測試紀錄（2026-12-31）
stage21-ui-audit 本機/公開站 6/6 PASS：舊 v1 測試訊息清除且遷移 v2、點背景關閉場景選單、scene 切換正常、聊天卡片空狀態與清除按鈕、清除後 messages 0/v2=[]；typecheck/build exit0。

## 第二十二階段測試紀錄（2026-12-31）
stage22-ui-audit 本機/公開站 13/13 PASS：假 localStorage flag 不連結、無效 key 經 OpenRouter /api/v1/key 驗證失敗並移除、ai-card/取消確認/購買確認互斥且 keep 恢復、有效 OAuth callback 驗證連結且 reload 保持、解除連結確認清 key 恢復 Toast、聊天閒聊/需求回覆一致且不建任務；typecheck/build exit0。

## 第二十三階段測試紀錄（2026-12-31）
stage23-ui-audit 本機/公開站 20/20 PASS：四視窗新場景文案、手機 scene-menu fixed 於 top62 與所有卡片/對話框/按鈕/氣泡零交集且可切換場景、320/360/390 輸入 placeholder 縮短、input 寬≥150 與所有控制項在對話框內；typecheck/build exit0。

## 第二十四階段測試紀錄（2026-12-31）
stage24-ui-audit 本機 4/4 PASS：指令「提醒我明天看書」建立任務/回覆已建立任務/不呼叫 AI；聊天「今天台北天氣如何？」呼叫 wttr.in 與真實 AI（Pollinations）得回覆「今天台北 22 度，濕度 67%，天氣晴朗。☀️」且不建立任務；任務面板僅指令任務；console 0。公開站同測 3/4（第三方 AI 限流），typecheck/build exit0。

## 第二十五階段測試紀錄（2026-12-31）
- stage25-ui-audit 本機 9/9 PASS、公開站 9/9 PASS：無關鍵字分類器原始碼檢查、AI 語意 command 建任務、AI 語意 chat 不建任務、AI 500→200 重試成功（2 次請求）、OAuth callback 存 localStorage、清 sessionStorage 重載仍已連結且 authCallsReload=0、已連結帳號只顯示解除確認不顯示註冊卡、連結後聊天使用 OpenRouter 金鑰（orChat=1/poll=0）、console error 0。
- stage25-live-ai-audit 真實 AI 3/3 PASS：指令「明天下午三點叫我起床讀書」→ 建立任務；天氣聊天「今天台北天氣如何？」→ wttr.in 即時資料＋真實 AI 回覆，badge 維持 1 未建任務。typecheck/build exit0。

## 第二十六階段測試紀錄（2026-12-31）
stage26-ui-audit 本機 14/14 PASS、公開站 14/14 PASS：stage25 AI 語意分類原始碼保留；開場卡外部點擊關閉；場景選浴室後 reload 還原；背景音樂 pointer 啟動 on→hidden 自動暫停（resumePending=true、paused=true）→visible 自動恢復（musicOn=true、paused=false）；六個面板外部點擊皆關閉；場景選單/訊息紀錄/AI 卡/解除確認/購買確認外部點擊皆關閉；OAuth 只兌換一次 auth=1，回站設定顯示「已連結 ›」且不重複兌換，清 sessionStorage 重載仍已連結 auth=0；console error 0。typecheck/build exit0。

## 第二十七階段測試紀錄（2026-12-31）
stage27-ui-audit 本機 8/8 PASS、公開站 8/8 PASS：verifier 只存 localStorage 仍成功兌換 code（auth=1）、金鑰存 localStorage+sessionStorage、pkce 清除、URL code 清除；已連結點訊息框無未註冊 toast（未連結控制組有 toast）；設定顯示「已連結 ›」且點帳號只出現解除確認不出現註冊卡；重載 /key 延遲 1.3 秒期間立即點訊息框無 toast，之後已連結 auth=0；/key 500 時保留已保存金鑰仍顯示已連結；解除連結後點訊息框恢復未註冊提醒、金鑰清除；console error 0。stage26 回歸 14/14 PASS。typecheck/build exit0。

## 第二十八階段測試紀錄（2026-12-31）
stage28-ui-audit 本機 8/8 PASS、公開站 8/8 PASS：來源無關鍵字分類器；AI 語意 command 建任務/chat 不建任務（AI 請求各 1 次）；OAuth 回傳 verifier 只存 localStorage 仍兌換一次、金鑰存 local+session、清 verifier 與 URL code、設定已連結、點帳號只顯示解除確認、點訊息框無未註冊 toast；z-index 實測 chatBar90 < panel100 < aiCard110 < confirm120 < aiCancel130 < toast140/intro150，真實滑鼠點聊天列位置命中面板遮罩並關閉面板；選庭院 reload 還原；預載 30 則訊息開啟即捲到底（scrollTop+clientHeight≥scrollHeight-4），送出後 32 則仍捲到最新；console error 0。stage26 回歸 14/14、stage27 回歸 8/8、真實 AI 3/3 PASS；typecheck/build exit0。

## 第二十九階段測試紀錄（2026-12-31）
stage29-ui-audit 本機 7/7 PASS、公開站 7/7 PASS：面板開啟 data-layer-open=true 且 chat-bar pointer-events=none，聊天列位置 elementFromPoint 命中 panel-overlay，真實滑鼠點擊後 panel 關閉、focus 不在 chat-input、無 AI toast；click 外部關閉 scene menu/history/AI card 且 layer flag 回復 false；缺少 verifier 的 code 回傳會清除舊金鑰/flag 且 auth=0；/auth/keys 500 清除舊連結 auth=1；延遲回傳期間 auth-callback-pending 顯示、key=null/flag=0，回傳成功後 key local+session 保存、flag=1、URL 清空、pkce 清除、auth=1、點訊息框無提醒；已連結設定顯示已連結且解除確認卡有重新授權按鈕、不顯示註冊卡；console error 0。回歸 stage26 14/14、stage27 8/8、stage28 8/8（共 30/30 PASS）；typecheck/build exit0。
