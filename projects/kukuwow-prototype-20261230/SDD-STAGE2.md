# SDD-STAGE2 — 酷酷窩「MVP 最小核心」第二階段規格說明書

> 撰寫者：專案監督者（`openrouter/deepseek/deepseek-v4.1-flash-1214`）；承接已驗收之第一階段動畫小樣（`SDD.md` v1.1，規格 95 PASS、驗收 92 PASS、交付 94 PASS）。本階段依《酷酷窩需求規劃最新版》「分階段開發：先做最小核心（一個家、角色即時生活、一件真實 AI 任務完成），再逐步擴充」與「不問問題、最佳預設直接做」原則執行。

## 1. 需求與階段目標
### 1.1 為何做這一階段
第一階段已用動畫小樣驗證「完整室內場景＋角色＋立體發光小精靈面對面回應」的質感與節奏。下一階段依需求規劃把**最小核心**跑通並接上真實生活與真實 AI：
1. **角色即時生活**：角色依真實時間作息、房間光影隨日夜變化、寵物植物隨相處天數成長、離線返回有口語摘要。
2. **一件真實 AI 任務（使用者自己的帳號）**：平台不替使用者付 AI 模型費；以 OpenRouter OAuth PKCE 一鍵授權（不複製金鑰、不經手密碼），用使用者自己的額度完成任務；未連結時維持本機示範流程，不卡死。
3. **個人化是邀請不是門檻**：第一次任務完成後才邀請「想把這裡變成你自己的家嗎？」，可口語或點卡設定角色名字／關係／家的風格，之後可隨時再改。
4. **手機完整＋PWA**：可安裝成桌面圖示、離線可看快取房間並有明確離線提示；資料可匯出與刪除。
### 1.2 本階段不做（後續階段）
- 正式帳號系統／雲端跨裝置同步、多角色自訂素材庫、寵物與植物圖層替換、商店、語音克隆、n8n 與企業系統串接、自訂角色 AI 生圖流程（保留「看圖挑、口語改」擴充介面，不在本階段假裝完成）。
- 不在本階段收費或要求任何平台金鑰。

## 2. 功能規格（模組化）
| 模組 | 職責 | 介面／行為 | 驗收 |
| --- | --- | --- | --- |
| M1-Life 即時生活 | 以裝置真實時間驅動角色生活 | 依在地時間分四時段：早晨 06–10:59（起床／早餐）、午後 11–16:59（喝茶看書／工作）、傍晚 17–21:59（做晚餐／聊天）、夜晚 22–05:59（準備休息）。`<main data-period>` 驅動房間光影 overlay（晨光暖黃／午後金暖／傍晚橘霞／夜晚深藍＋暖燈），角色旁顯示白話生活狀態牌（`data-testid="life-status"`）。每 60 秒自動更新；支援 `?clock=HH`（0–23 整數）僅供測試與截圖鎖定時段，非法值忽略改用真實時間。「在一起第 N 天」由首次開啟日起算（localStorage）。 | 桌機與手機皆顯示正確時段、狀態牌在安全區不遮擋主要操作；`?clock=08` 顯示早晨、`?clock=23` 顯示夜晚 |
| M2-LifeState 寵物植物與日誌 | 寵物、植物隨真實時間成長；保留生活紀錄 | 依相處天數顯示植物階段（第 1–2 天「小芽」、3–6 天「小盆」、7 天以上「開花」）與寵物階段（幼貓 1–13 天／成貓 14–59 天／穩重貓 60 天以上），溫柔呈現不製造焦慮；生活日誌保留最近 20 筆（時間＋事件白話）。**確定性測試鉤**：支援 `?day=N`（N=1–3650 整數，僅供測試／截圖覆寫「在一起天數」；非法值忽略用真實首次開啟日；與 `?clock=HH` 相同不清除或改寫使用者真實資料，只在記憶體覆寫顯示計算）。 | 看狀態面板可看到天數、階段、親密度；`?day=1` 小芽／幼貓、`?day=5` 小盆／幼貓、`?day=20` 開花／成貓、`?day=70` 開花／穩重貓；資料持久化 localStorage |
| M3-OfflineSummary 離線摘要 | 離開期間的變化，回來由小精靈口語摘要 | 首次載入記錄 `lastVisit`；再次開啟若距上次 ≥30 分鐘，小精靈飛到正前方用一句白話摘要（離開約 N 小時、角色剛剛在做什麼、寵物植物變化），不堆紅點；<30 分鐘沿用一般邀請。 | 設定舊 `lastVisit` 重載後 bubble 含「離開」摘要；不重複洗版 |
| M4-Interaction 角色互動 | 點角色有回應與互動選項 | 點角色（或熱區）出現四個互動選項卡（`data-testid="interaction-card"`）：**聊天**（開啟對話面板，輸入後角色回一句；已連結 AI 時可由模型回覆並標示「AI 回覆」，失敗／逾時／離線自動退回預設生活台詞，不空白卡死）、**一起做事**（送出生活任務讓小精靈走完整流程）、**看狀態**（角色狀態／親密度等級／在一起天數／寵物植物階段／今日穿搭／AI 模式）、**換衣服**（三張穿搭選項卡：奶油針織／白色 T 恤／居家條紋，選擇後記錄並由狀態牌與角色氣泡呈現；本階段以文字紀錄與狀態呈現，正式分層圖層替換列後續）。每次互動親密度 +1（0–100，等級：初識 0–9／熟悉 10–29／好朋友 30–59／摯友 60+）。 | 四個選項可開可關；聊天有回覆與標示；親密度增加並持久化 |
| M5-AIAccount 自有 AI 帳號（OpenRouter OAuth PKCE） | 一鍵授權、不複製金鑰、用使用者自己額度 | 控制卡／AI 帳號卡提供「連結我的 OpenRouter 帳號」。**PKCE 生命週期（防缺口）**：按下連結時以 Web Crypto 產生 `code_verifier`（64 字元隨機 base64url）、`code_challenge=base64url(SHA-256(verifier))`、`state`（32 字元隨機）；`code_verifier`、`state`、建立時間與 `callback_url` 一併寫入 **sessionStorage**（`kw_oauth_pkce_v1`，不落 localStorage、不同分頁不共用，TTL 10 分鐘）；導向 `https://openrouter.ai/auth?callback_url=<目前頁面 URL>&code_challenge=...&code_challenge_method=S256&state=...`。回跳時：①先驗 `state` 與 sessionStorage 相符且未逾 10 分鐘，不符／逾期立即清除並白話說明，不發換鑰請求；②通過後以 `POST https://openrouter.ai/api/v1/auth/keys` 送 `{code, code_verifier}`；③成功或失敗**都在 finally 立即刪除 sessionStorage 的 verifier/state**（單次使用、不可重播）；④成功拿到金鑰後存 origin-scoped localStorage `kw_ai_key_v1`，只供前端直接呼叫 OpenRouter，**絕不送至酷酷窩伺服器、不寫入日誌、不進匯出檔、不顯示完整金鑰（只顯示「已連結 OpenRouter」狀態）**；⑤「中斷連結」清除金鑰、verifier/state 與自訂模型 slug；⑥清除 URL 的 `?code=` 與 `?state=`（history.replaceState）避免留在瀏覽紀錄。**與需求原文差異說明**：需求規劃「金鑰由授權流程自動產生並存入平台」指正式有帳號後端的加密儲存；本階段無平台後端（純靜態 T1 原型），故「平台」即使用者本機這個 App 的 origin-scoped localStorage，金鑰不離開使用者裝置，比未加密送上伺服器更安全；正式帳號階段再改為伺服器端加密保管並列入後續規格，不假裝已具備雲端保管能力。 | 未連結可用本機示範；授權 URL 含正確 PKCE S256、state 與 callback_url；verifier 僅存 sessionStorage 且用後即刪；state 不符／逾期不發請求；以 CDP 攔截模擬交換與完成呼叫可全流程通過；中斷後金鑰清除；金鑰不出現在 DOM／console／匯出檔 |
| M6-AITask 真實 AI 任務 | 用已連結帳號完成一件真任務 | 已連結時送出任務會呼叫 `https://openrouter.ai/api/v1/chat/completions`（預設模型 `openrouter/auto`；模型卡選「自訂」可用搜尋卡輸入 model slug），帶 `Authorization: Bearer <key>`、25 秒 `AbortController` 逾時。小精靈流程照常：飛到正面→選項卡→工作→完成上架；成品卡片顯示模型回覆摘要／全文（可展開）並標「AI 回覆・由你的帳號產生」。呼叫失敗分類白話處理：401→「授權失效，請重新連結」（清除金鑰提示）；429→自動改用備援模型 `openrouter/auto`（若原本就是 auto 則直接退回本機示範）並說明；網路／逾時→退回本機示範成品並說明「先用示範結果頂著，網路恢復可再試」，不中斷畫面；不顯示原始錯誤碼或堆疊。 | 已連結＋攔截成功：成品含 AI 文字與標示；401/429/逾時皆白話降級且有成品；未連結不發任何外部請求 |
| M7-DLP 敏感資料護欄 | T1 原則與外送前遮罩／阻擋 | 送出真實 AI 前掃描使用者輸入：台灣身分證字號樣式、信用卡號（13–19 碼數＋Luhn）、`password=`／`api_key=`／`sk-...`／私鑰片段 → 立即**不送出**（Fail-Closed），小精靈白話說明「這段看起來是私人敏感資料，我不會把它送到外部模型」，建議改用本機示範或移除後再試；不把敏感字串寫入紀錄（日誌只記「已阻擋敏感資料」）。 | 單元測試涵蓋身分證／卡號／密碼／金鑰皆阻擋；正常句子可通過 |
| M8-Personalize 個人化邀請 | 第一件任務完成後才邀請佈置自己的家 | 首次任務完成後（每次 session 只主動邀請一次，可用「之後再說」關閉）小精靈飛到正面：「想把這裡變成你自己的家嗎？」並出選項卡：**幫角色取名**（口語或輸入，如「叫他阿晨」）、**關係**（伴侶／摯友／家人／室友）、**家的風格**（預設／暖夜燈／節慶燈飾，切換房內 overlay 與小燈光）。「之後再說」不強迫，之後可口語「我想改造我的家」或從能力卡再開。名字／關係／風格持久化，角色狀態與對話台詞會使用。**與需求規劃差距說明**：規劃完整個人化（換角色外觀、年紀、性別、完整寵物／植物種類、房間格局、搬家城市）需要分層角色／場景素材庫與多套 AI 生成素材（80 張以上圖層與品質檢查），超出本階段「MVP 最小核心」的素材與工期；本階段先落地「邀請機制＋可持久化的名字／關係／家風格」三項真實可驗證的個人化，其餘明確列後續階段，不以假按鈕或文字假裝完成。 | 完成任務後邀請出現；取名／關係／風格生效並持久化；可略過 |
| M9-PWA 安裝與離線 | 可安裝、更新自動、離線有提示 | `public/manifest.webmanifest`（名稱酷酷窩、standalone、theme/background、192/512 圖示）；`public/sw.js` 版本化快取 app shell 與站內靜態資產（cache-first 資產、navigation network-first + 快取 fallback）；註冊於正式站與本機（含 basePath）；`navigator.onLine=false` 或 offline 事件顯示固定離線提示條（`data-testid="offline-banner"`）：「目前離線：可看快取房間，AI 任務與同步需連線」；恢復連線顯示白話提示並隱藏。Service Worker 不攔截 OpenRouter API 請求（cross-origin 直接放行）。 | manifest 可讀、SW 註冊成功、離線事件顯示／隱藏提示條；不影響既有 e2e 無第三方請求檢查 |
| M10-Privacy 資料匯出與刪除 | 符合隱私法規精神（本機資料） | 能力卡／設定提供「匯出我的資料」：下載 JSON（設定、任務、成品、日誌、親密度、名字、關係、風格、時段；**不含 AI 金鑰**）；「刪除我的全部資料」：需再點一次確認（兩段式按鈕，不用原生 confirm），清除 localStorage 全部 `kw_` 鍵並重設畫面、顯示白話完成提示。 | 匯出按鈕存在且可觸發；刪除後 localStorage `kw_*` 為 0 筆且畫面重置 |
| M11-I18n 增補 | 新功能全部中英雙語 | 所有新文案加入 `I18N` zh／en 字典；AI 回覆標示、離線提示、OAuth 說明、DLP 訊息、個人化卡片皆雙語；語言切換後既有狀態保留。 | 英文模式新功能文案無中文漏字、不破版 |
| M12-CI/CD 與文件 | 推送自動建置部署、文件同步 | 沿用 `.github/workflows/deploy-pages.yml`；更新 `SDD.md`／`SDD-STAGE2.md`／`TDD.md`／`HANDOVER-STATE.md`／`README-DELIVERY.md`；版本與實作一致；`public/` 資產進部署包。 | Workflow 成功、部署 URL HTTP 200、文件與版本一致 |

## 3. 使用介面與視覺
- 沿用第一階段舞台：完整室內水彩場景、底部單一說話入口、頂部極簡圖示；新增元素不超過既有版面密度，不新增多層選單。
- 時段光影以覆蓋層 `mix-blend-mode: multiply` 等低成本的 CSS 漸層呈現（尊重 `prefers-reduced-motion`）；避免再次引入高成本 `backdrop-filter`／大型動態濾鏡，維持 60fps 目標。
- 角色互動選項卡採漂浮紙卡風格（沿用選項卡／模型卡元件樣式），手機 390×844 上方任務板與成品架維持精簡列，新增狀態牌縮小置於角色旁安全區，不遮擋說話入口與主要按鈕。
- PWA 圖示與 manifest 沿用參考圖 01 小精靈去背素材延伸 192／512 PNG；不新增未授權素材。

## 4. 技術架構與資料
- 仍為單一 Next.js 靜態輸出（`out/`）零後端；新增純前端模組：
  - `src/lib/life.ts`：時段計算（`getPeriod(hour)`）、活動文案 key、寵物／植物階段、離開摘要、親密度等級（純函式，以 Node 單元測試驗證）。
  - `src/lib/dlp.ts`：敏感資料偵測（身分證／信用卡 Luhn／密碼／API key 樣式，純函式＋單元測試）。
  - `src/lib/openrouter.ts`：PKCE 產生、授權 URL 組裝、code 換金鑰、chat completion 呼叫（含逾時與錯誤分類）；金鑰只讀寫 localStorage，任何 log 不輸出。
  - `src/lib/storage.ts`（或集中於元件）：`kw_` 前綴 localStorage 包裝（JSON 安全解析、匯出、清除）。
  - `public/sw.js`、`public/manifest.webmanifest`、`src/components/ServiceWorkerRegister.tsx`。
- localStorage 鍵：`kw_lang`、`kw_demo_seen`、`kw_profile_v1`（name/relation/style/outfit/firstVisit/lastVisit/affinity）、`kw_ai_key_v1`、`kw_ai_model_v1`（可選 slug）、`kw_logs_v1`、`kw_tasks_v1`、`kw_products_v1`（保留最近 12 筆）。皆為 T1 展示資料，無個資蒐集。
- CSP（雙軌）：①本機預覽伺服器（`scripts/serve.py`）送 HTTP 標頭加入 `connect-src 'self' https://openrouter.ai`、`worker-src 'self'`；②GitHub Pages 無法設定回應標頭，故於 `src/app/layout.tsx` 的 `<head>` 加入等效 `<meta httpEquiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' https://openrouter.ai; worker-src 'self'; base-uri 'self'">`（`frame-ancestors` 在 meta 無效故不列；Next 靜態頁內嵌 hydration script 需 `'unsafe-inline'`／或以 Next 產生之 script 為主），部署後以 headless 檢查 meta 存在且無 CSP console 錯誤。不新增其他外部來源；OpenRouter 僅於使用者主動連結並執行真實任務時呼叫。金鑰防護另靠：React 文字節點輸出（無 `innerHTML`／`dangerouslySetInnerHTML`／`eval`）、不把金鑰寫入任何 DOM 或 log、匯出排除金鑰。
- 音效仍由既有 Web Audio 合成；新增事件音（角色聊天／個人化）沿用既有 `magic`／`click`。

## 5. 隱私與安全
- 隱私等級維持 **T1**（試用原型；使用者自願輸入的任務文字僅留在本機，若連結 AI 帳號則直接送至 OpenRouter 由使用者帳號處理，不經平台伺服器）。
- 使用者明確知情：連結前白話說明「模型費由你的 OpenRouter 帳號與額度負擔，酷酷窩不替你付費」；AI 回覆一律標示；敏感資料 DLP 阻擋且不記錄原文；匯出檔不含金鑰；刪除可一鍵清空本機資料；金鑰遮罩顯示（只顯示前後 3 碼或不顯示）。
- 無平台後端、無追蹤、無第三方 CDN；OpenRouter 為唯一可選外部連線且僅在已連結並執行真實任務時發生。
- 防提示詞注入：模型回傳視為資料純文字顯示（React 文字節點），不插入 HTML、不執行指令；不將模型輸出當作 UI 指令。

## 6. 效能預算與量測
- 沿用第一階段門檻：4G 等效首屏可互動 ≤3000ms、飛行段 FPS ≥50、飛到正面 respond ≤4000ms、`index.html` ≤500KB、圖片單檔 ≤2MB、0 第三方請求（未連結模式）、0 console 錯誤；由 `scripts/e2e.mjs` 實測寫入 `evidence/perf.json`。
- 新增功能在 idle 不增加動畫迴圈；計時器以 60 秒一次更新時段；SW 首次註冊不阻塞互動。
- 量測方法：沿用 CDP `Emulation.setDeviceMetricsOverride` 1440×900／390×844、`Network.emulateNetworkConditions` 1.6Mbps/150ms、`requestAnimationFrame` 3 秒取樣、DOM `getBoundingClientRect` 與 `scrollWidth` 檢查。

## 7. 驗收標準（Stage 2）
1. 既有第一階段 31 項 e2e 全部維持 PASS（不被新功能破壞）。
2. 新增 e2e ≥14 項全 PASS：時段切換（`?clock=08` 早晨 / `?clock=23` 夜晚 `data-period` 與狀態牌）、點角色出現四互動選項、聊天（示範模式）有回覆且親密度增加、看狀態面板顯示天數／階段／親密度／AI 模式、換衣服選項生效、一起做事觸發完整任務流程、離線摘要（舊 lastVisit 重載出現口語摘要）、首次任務完成後個人化邀請出現且改名／關係／風格持久化、「之後再說」可跳過、OpenRouter 未連結時零外部請求、連結按鈕產生含 PKCE `code_challenge_method=S256` 的授權網址（以 CDP 攔截不真的離開頁面）、模擬 OAuth 回跳＋換金鑰＋真實 AI 任務完成（CDP Fetch 模擬 OpenRouter 回應，成品含「AI 回覆」）、401/429 白話降級仍完成成品、敏感資料（身分證／信用卡／密碼）被 DLP 阻擋不送出、中斷連結清除金鑰、離線事件顯示／隱藏提示條、匯出按鈕與刪除全部資料（localStorage `kw_*` 歸零）、能力卡與雙語新文案不破版。
3. 手機 390×844 與桌機 1440×900 所有新元件（互動卡、聊天面板、狀態面板、個人化卡、AI 帳號卡）皆在視窗內、無裁切／溢出／遮擋、按鈕 ≥44px。
4. 效能門檻維持：4G 首屏 ≤3000ms、FPS ≥50、無第三方請求（示範模式）、console 0 錯誤。
5. 安全與文件：`npm audit` 0 vulnerabilities、靜態掃描乾淨（無金鑰寫死、無 `innerHTML`／`eval`、無外部 CDN）、CSP 更新且不影響頁面；`frontend_stack_check.py`、`full_factory_gate.py`、`hardgate_check.py`、`run_all_gates.py` 全 PASS；SDD/TDD/HANDOVER/README-DELIVERY 與版本一致。
6. 獨立評分：工廠監督者以 `factory/SCORING.md` L1（≥90）獨立評分驗收與交付，達標且扣分項修正；完成手機通知並推送 GitHub Pages 自動更新。

## 8. 部署與封裝
- 沿用 GitHub Pages（`https://shen-yang-tw.github.io/ai-template/`）與 `.github/workflows/deploy-pages.yml`；推送 main 後自動 `npm ci`、`tsc --noEmit`、`npm run build`（`NEXT_PUBLIC_BASE_PATH=/ai-template`）、上傳 `out/`。
- 本機預覽沿用 `setsid nohup python3 projects/kukuwow-prototype-20261230/scripts/serve.py 8931 0.0.0.0`（更新 CSP 標頭以允許 OpenRouter 連線與 service worker）；交付報告記錄 PID 與日誌。
- Service Worker scope 使用相對路徑以支援 `/ai-template/` 子路徑部署；`manifest.webmanifest` 以相對路徑引用圖示。

## 9. 測試策略與工具
- 單元測試（工具鏈已定案）：Node.js 24 內建 TypeScript type stripping，直接以 `node --test scripts/unit/*.test.ts` 執行（純函式模組 `src/lib/life.ts`、`src/lib/dlp.ts` 只用可抹除的 TS 語法：type／interface／function，不用 enum／namespace）；若執行環境不支援則退路為 `npx tsc` 編譯至 `/tmp/kw-unit` 後 `node --test`，並在 TDD 記錄實際指令與輸出。
- e2e：擴充 `scripts/e2e.mjs`（Chrome headless CDP）：加入 M1–M10 測試案例、CDP `Fetch.enable` 攔截 `https://openrouter.ai/api/v1/auth/keys` 與 `/chat/completions` 模擬 JSON（不需真金鑰、不花費），驗證請求 header／body 與成品文字；測試 401／429 路由降級；OpenRouter 網域在攔截下不列為外部請求。
- 視覺：新增手機／桌機截圖（時段夜晚、角色互動卡、個人化卡、AI 帳號卡）存 `screenshots/`，檢查無重疊。
- 弱掃：沿用 `evidence/security-scan.txt` 重跑（新增檔案、CSP、無金鑰外洩）；`npm audit`。
- 獨立評分：工廠監督者 `openrouter/qwen/qwen3.8-flash` 針對 Stage 2 增量與整體做驗收／交付評分，輸出存 `evidence/stage2-*.json`；不足 90 依退回分類修正複評。
- 重試上限：美術若需重生成最多 2 次；測試修正最多 3 輪，未達標由專案監督者處理。

## 10. 預設值（直接採用、不詢問）
- 本階段以「MVP 最小核心：真實時間生活＋自有帳號真實 AI 任務＋個人化邀請＋PWA」為下個階段；自訂角色素材庫、同步雲端、商店等列後續。
- 外部 AI 僅整合 OpenRouter OAuth PKCE（一把鑰匙多模型，符合需求規劃預設），不要求使用者複製貼上金鑰；未連結時維持本機示範。
- 模型預設 `openrouter/auto`（不寫死單一模型；模型卡可再自訂 slug）；費用由使用者帳號自付，平台不經手。
- 真實 AI 任務在瀏覽器直連 OpenRouter（無平台後端、金鑰不經伺服器）；逾時 25 秒；失敗自動退回本機示範成品不中斷體驗。
- 生活時段以裝置本地時間為準；`?clock=HH` 僅為測試與截圖輔助，正式使用者不需操作。
- 換衣服本階段先以選項紀錄與狀態呈現，分層圖層替換與更多造型列後續擴充（不假裝已做完整圖層）。
- 音效維持程式合成、預設關閉；新增文案繁中優先＋英文；台灣用語；T1 隱私。

## 11. 風險與限制
- 無實機手機與 Safari 語音／PWA 安裝實測（僅 Chrome headless 模擬），列交付風險；交付報告附「實機 5 分鐘驗收清單」（安裝 PWA、離線開關、語音按鈕、開啟聲音、OpenRouter 授權）供使用者用實機一次確認。
- OpenRouter OAuth / API 於真實帳號的行為無法在無金鑰環境實測；以攔截模擬完整驗證請求和降級流程，並在報告明確揭露。
- 若第三方模型供應商更改 slug 或 CORS 政策，將以白話失敗降級處理，不讓畫面卡死。
