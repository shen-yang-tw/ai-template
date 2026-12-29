# SDD — 酷酷窩「動畫小樣原型」規格說明書

> 註：第二階段（MVP 最小核心：角色即時生活、自有 OpenRouter OAuth 真實 AI 任務、個人化邀請、PWA）延伸規格見 `SDD-STAGE2.md` v1.1（規格閘門 95 PASS）；本檔保留為第一階段動畫小樣之基準規格。

> 撰寫者：專案監督者（`openrouter/deepseek/deepseek-v4.1-flash-1214`）；依據《酷酷窩需求規劃最新版》與 6 張風格參考圖。本文件為派工與驗收唯一依據。

## 1. 需求與目標
### 1.1 背景需求
需求規劃「動畫先做小樣驗證（2026-12-28）」：「正式開發前先做一個小樣原型：一個房間、一個角色、一隻小精靈飛到畫面正前方回應再飛回去工作，手機可開。先確認動畫感覺對了、不失望，才擴大開發」；「動畫品質門檻」要求質感接近參考圖水準：柔和水彩繪本房間＋立體發光小精靈，人物好看、畫面溫暖細膩，像素風與低質感一律不合格。畫面視角定案為完整室內場景、像站在房間裡看生活，不是娃娃屋剖面或等距俯視。

### 1.2 原型目標
1. **感官驗證**：讓使用者在手機與電腦點開連結，30 秒內感受到「完整水彩動漫房間＋活著的角色＋立體發光小精靈面對面回應」的質感與動畫節奏。
2. **核心流程跑通**：口語說一句需求 → 小精靈飛到正前方點頭、複述重點、提供選項卡 → 飛回工作位置 → 任務板進度前進 → 完成後成品上架 → 點成品架全螢幕預覽。
3. **可控制感**：點小精靈出控制卡（暫停、換一個來做、看紀錄、取消）；點任務板／成品架鏡頭推近全螢幕並可返回；點角色有生活化互動。
4. **質感護欄**：所有美術以參考圖定錨（場景人物看 06、小精靈看 01）；程式動作有緩入緩出、鏡頭呼吸感、運鏡與音效，不用像素風。

### 1.3 範圍边界
- 本版為**單頁展示原型**，無帳號、無後端、無模型 API 呼叫（以本機模擬任務流程呈現動畫與互動感）。
- 不做多角色自訂、商店、同步、金流；相關需求僅在文案預留位置，不假裝已實作。

## 2. 功能規格（模組化）
| 模組 | 職責 | 介面／行為 | 驗收 |
| --- | --- | --- | --- |
| M-Scene 場景 | 呈現完整室內水彩動漫房間 | 16:9 插畫背景（`assets/room.webp`），疊加光點粒子、蒸氣、窗光呼吸、鏡頭緩慢微移（10–20 秒週期，不暈） | 桌機 1440×900、手機 390×844 滿版不裁切、不變形、非剖面 |
| M-Character 角色 | 角色在房間生活 | 背景內建角色（閱讀、咖啡、貓）；點角色浮現白話對話泡泡（「今天過得還不錯…」），不擋操作 | 點擊有回應、可關閉、不干擾小精靈 |
| M-Sprite 小精靈 | Q 版立體半透明發光小生物（參考圖 01），小翅膀 | 狀態機：`idle`（工作位待命）→ `toFront`（飛到畫面正前方面對使用者，放大）→ `respond`（點頭＋舉手＋複述）→ `toWork`（飛回工作位）→ `working`（狀態牌查資料中／整理中）→ `done`（施法完成）；CSS keyframes／WAAPI，緩入緩出 | 動線順暢、正面放大可見、回工作位後狀態牌更新；不遮住主要按鈕；行動裝置 60fps 目標 |
| M-Task 任務 | 口語一句話變成一件任務 | 底部單一說話入口（輸入框＋語音按鈕）；送出後小精靈到正前方，複述使用者的話並產出 2–3 張漂浮選項卡（如「好，開始吧」「只整理照片」「先不用」）；點卡或再口語皆可 | 任何一句話皆有回應；選項卡可點、不選自動消失；取消會回報 |
| M-Board 任務板 | 牆上板子顯示進行中任務與進度光條 | 房間右上／牆面可點擊的板子；點擊鏡頭推近成全螢幕清單（含進度條、狀態）；再點返回回到房間 | 可點、可返回、手機不溢出 |
| M-Shelf 成品架 | 完成品排在書架 | 完成後成品卡片上架；點擊推近全螢幕，含預覽圖示／摘要與「繼續修改」按鈕（回到說話入口） | 完成流程後一定出現；可點開與返回 |
| M-Control 控制卡 | 點小精靈像遊戲道具卡 | 卡片：暫停／繼續、換一個來做、看紀錄、取消、進階（顯示模型名稱與額度白話文字）；不跳頁 | 點小精靈可開關；按鈕都有效果回饋 |
| M-Model 模型卡 | 「換一個來做」後變出模型選項卡 | 卡片顯示白話標籤（最聰明／最快／免費）、真實模型名稱小字、擅長、剩餘額度；最後一張「找不到想要的？」可開啟搜尋輸入；點卡片卡片發光、其他化成光點消失、小精靈外觀色調微變 | 可切換、有口語確認、不中斷任務進度 |
| M-Audio 音效 | 背景 lo-fi 環境音與事件音效 | Web Audio API 程式合成（合法、無外部檔）；預設關閉（避免瀏覽器自動播放政策），首次互動可開啟；圖示可開關；音效：飛行、施法、完成、點擊 | 可開關、無外部請求、無版權音檔 |
| M-I18n 語系 | 繁中預設、英文支援 | 首次依 `navigator.language` 自動選 zh-Hant 或 en；口語「換英文」「switch to Chinese」可切換並記憶；文案集中在 `I18N` 物件 | 雙語不破版、無禁用大陸用詞 |
| M-Demo 新手 demo | 第一次開啟短 demo，可跳過、可重看 | 4 幕字幕／角色生活 → 說一句需求 → 小精靈到正面回應 → 工作與成品上架 → 提示「換你說一句試試」；結束無縫接回同一房間，不填設定 | 可跳過、可重看、不阻塞輸入 |
| M-A11y 無障礙 | 大字、色弱友善、鍵盤可操作 | 主要按鈕 ≥ 44px 觸控區、對比清楚、`aria-label`、`prefers-reduced-motion` 降載、語音輸入（Web Speech API：不支援時語音鈕顯示白話提示「這個瀏覽器不支援語音，先用打字也可以」並聚焦輸入框；口語換語言在無語音時改由輸入框打「換英文」執行；皆寫入操作提示） | 鍵盤可送訊息、可開關控制卡 |
| M-Next Next.js 前端 | 唯一前端來源，符合工廠硬性技術棧 | `package.json`（next/react/typescript/tailwindcss）、`tsconfig.json`、`src/app/*.tsx`、Tailwind 設定；`npm run build` 靜態輸出 `out/` 並由 postbuild 複製根 `index.html` | `frontend_stack_check.py` 全 PASS、`next build` PASS |
| M-Deploy 部署 | GitHub Pages 自動部署＋本機 nohup 預覽 | `.github/workflows/deploy-pages.yml` 推送後 `npm ci && npm run build`（`NEXT_PUBLIC_BASE_PATH=/ai-template`）上傳 `out/`；本機以 `setsid nohup python3 projects/kukuwow-prototype-20261230/scripts/serve.py <port> 0.0.0.0` 常駐（gzip＋keep-alive＋安全標頭） | 部署連結 HTTP 200、`server_keepalive_check.py` PASS |

## 3. 使用介面與視覺規格
- **畫面**：一隻手機直式（390×844）與電腦橫式（1440×900）皆呈現完整房間；主場景比例 16:9 以 `object-fit: cover` 置中，重點元素（角色、任務板、小精靈路徑）落在安全區域，不被系統列／輸入列遮擋。
- **小精靈**：造型依參考圖 01（Q 版立體半透明發光圓潤生物、小翅膀、貝雷帽）；素材用生成圖（純黑底）以 `mix-blend-mode: screen` 疊進場景，飛行時加入發光光暈與拖尾光點；「換模型」以 CSS hue-rotate 微調色調＋口語確認。
- **房間質感**：以 AI 圖像生成（參考圖 06 為風格錨點）產生 16:9 水彩動漫混合風房間，存成 WebP（單檔 < 2MB）；若質感不足退回重生成。
- **舞台**：房間鋪滿視窗（100dvh），上方輕量狀態列（可隱藏），底部固定說話入口；不用多層選單。
- **運鏡**：點任務板／成品架以 CSS transform 推近成全螢幕面板；關閉拉回；小精靈回應時放大到畫面正前方 1.15–1.25 倍。

## 4. 技術架構（單一前端來源）
- **唯一來源＝Next.js App Router 專案**（Next.js 16.5.3 + React 19.3.1 + TypeScript 5.5.4 + Tailwind CSS 3.4.1；原 Next 14.2.35 經 `npm audit` 發現 high／critical 相依漏洞，升級至修補版後複掃 0 vulnerabilities）：`src/app/{layout.tsx,page.tsx,globals.css}`、`src/components/*.tsx`、`next.config.mjs`（`output: 'export'`、`images.unoptimized: true`、`basePath/assetPrefix` 由環境變數 `NEXT_PUBLIC_BASE_PATH` 控制，GitHub Pages 建置時設 `/ai-template`，本機為空）、Tailwind 設定與 `package.json`。
- **靜態輸出＝`out/`**：`npm run build` 產生 `out/`（含 `index.html`、`_next/`、`assets/`）；GitHub Pages workflow 直接上傳 `out/`，本機預覽伺服器直接服務 `out/`，**沒有另寫第二套手寫 HTML**。
- **根 `index.html`**：由 `scripts/postbuild.mjs` 在 build 後自動從 `out/index.html` 複製（同一份建置产物，供全廠閘門檢查存在與 lang／禁用詞；不手動編輯）。`screenshots/`、`evidence/` 不進部署包。
- **素材**：放 `public/assets/`，建置時自動進 `out/assets/`；圖片用相對路徑 `assets/xxx.webp` 以支援子路徑部署。素材由 AI 圖像生成（參考圖 01／06），人工檢查—不合格重畫；不使用未授權素材。
- **小精靈透明化與備援**：生成圖若為純黑底，以離線腳本（`scripts/prepare_assets.py`）轉成 RGBA 透明 PNG（亮度→alpha，保留發光邊），同時保留黑底原圖；若 screen 混合在淺色房間泛白，直接改用透明 PNG＋`drop-shadow` 光暈（兩方案皆實拍比較後擇優，不靠單一方案）。
- **資料**：`localStorage` 僅存語系與 demo 看過標記（不收集個資）。

## 5. 隱私與安全
- 隱私等級 **T1**；不連任何後端或第三方 API；無外部字型／CDN／分析追蹤。
- 不使用 `innerHTML` 插入使用者輸入（改用 `textContent`）；無 `eval`；無金鑰。
- 語音輸入使用瀏覽器內建 Web Speech API（若瀏覽器支援），不錄音上傳；不支援時以白話提示改用打字。
- 對外連結（成品預覽）皆為站內；若有公開部署連結，交付報告加註「知道連結的人都能看」。

## 6. 效能預算與量測方式
- `index.html` ≤ 500KB；每張圖片 ≤ 2MB（壓成 WebP/JPEG，目標房間圖 ≤ 500KB、小精靈 ≤ 150KB）。
- 首屏在一般 4G 手機 ≤ 3 秒可互動（定義：DOMContentLoaded + 主圖 loaded + React hydrate 完成且輸入框可按）；量測方式：本機 Chrome headless 以 CDP `Performance.getMetrics` 與 `performance.now()` 記錄 `domContentLoadedEventEnd` 與「輸入框可互動時間」，並以 CDP 網路節流（4G 等效）重測；結果寫入 `evidence/perf.json`。
- 動畫流暢度：以 CDP `Page.startScreencast` 或 JS `requestAnimationFrame` 取樣 3 秒飛行段，計算平均 FPS，目標 ≥ 50fps（桌機 headless）；另以 CSS transform/opacity 為主、避免版面重排（layout thrash），`prefers-reduced-motion` 下停用大幅位移並改淡入淡出。結果寫入 `evidence/perf.json`。
- 小精靈「飛到正面 ≤ 4 秒」量測：送出訊息時記錄 `t0`，以 DOM MutationObserver 量到小精靈 `data-phase="respond"` 的 `t1`，要求 `t1-t0 ≤ 4000ms`（T09 自動測試斷言）。
- 零外部網路請求（除 GitHub Pages 站內資源）；以 CDP `Network.requestWillBeSent` 攔截驗證無第三方網域。

## 7. 驗收標準（原型小樣）
1. 手機 390×844 與桌機 1440×900 開啟後，房間主視覺完整、不裁切關鍵內容（角色、小精靈、說話入口、任務板、成品架）；無水平滾動、無遮擋主要按鈕。
2. 送出「幫我整理昨天的檔案」後 4 秒內小精靈飛到畫面正前方、點頭、以口語複述重點並出現選項卡；點「好，開始吧」後小精靈飛回工作位，狀態牌顯示工作狀態，任務板進度前進；流程結束成品上架。
3. 點小精靈可開控制卡：暫停／繼續、換一個來做（出現模型選項卡且可切換、外觀變色）、看紀錄（顯示任務紀錄）、取消；點任務板／成品架可全螢幕推近與返回；點角色有對話回應。
4. 首次開啟有可跳過 demo；重看按鈕可用；音效可開關；語言自動偵測與口語切換可用。
5. 美術對照參考圖：房間為完整室內場景水彩動漫混合風、非剖面等距、非像素；小精靈為 Q 版立體發光生物而非人類仙女。
6. 所有程式檢查通過：`frontend_stack_check.py`、`full_factory_gate.py`、`hardgate_check.py`、`run_all_gates.py`、Next build、`next lint`（或等效）與弱掃（無金鑰、無外部 CDN）。
7. GitHub Pages 部署連結與本機 nohup 伺服器皆 HTTP 200 實測；交付報告含角色、模型、完整評分、部署連結、預設值與未完成限制。

## 8. 部署與封裝
- 預設採 **GitHub Pages** 自動部署：`.github/workflows/deploy-pages.yml` 於 push `main` 時在專案目錄執行 `npm ci && npm run build`（`NEXT_PUBLIC_BASE_PATH=/ai-template`），以 `actions/upload-pages-artifact` 上傳 `out/`，`actions/deploy-pages` 發佈；推送即更新。建置失敗不部署。
- 本機預覽：`setsid nohup python3 projects/kukuwow-prototype-20261230/scripts/serve.py 8931 0.0.0.0 > /tmp/opencode/kukuwow-proto.log 2>&1 &`（gzip／keep-alive／CSP 等安全標頭），交付報告記 PID、日誌與區網 URL。
- 交付產生截圖：`screenshots/desktop-1440x900.png`、`screenshots/mobile-390x844.png`（Chrome headless 實拍，由 `scripts/e2e.mjs` 產生）。
- **派工證據產生方式**：本文件完成後由專案監督者以 `opencode run -m opencode/deepseek-v4.1-flash-free` 派工工人（子會話 ID 與煙霧測試輸出存入 `HANDOVER-STATE.md`）；驗收與交付評分由工廠監督者 `opencode run -m openrouter/qwen/qwen3.8-flash` 獨立執行（輸出存 `evidence/*-score-qwen.txt`），不得由工人自評。
- **手機通知產生方式**：完成時執行 `python3 factory/notify_phone.py --message "..."` 實際發送 ntfy，並跑 `notify_phone_check.py --send` 留證於 `factory/evidence/phone-notify.log`。

## 9. 測試策略
- 自動：`node --check`（若有獨立 JS）、HTML 靜態檢查（無外部 script/link、無禁用詞、lang zh-Hant）、Grep 弱掃（無 eval/innerHTML/金鑰）、`frontend_stack_check.py`、`full_factory_gate.py`。
- 手動實跑：Chrome headless 1440×900 與 390×844 截圖；以 JavaScript 檢查主要元素在視窗內、無水平溢出；模擬送出指令流程；console 無致命錯誤。
- 視覺：對照參考圖 01／06 檢查畫風、角色完整、小精靈造型。
- 測試腳本與輸出存 `evidence/`。

## 10. 預設值（不詢問使用者）
- 單頁靜態原型為正式部署入口；Next.js 技術棧同專案並通過 build。
- 背景音樂與音效以 Web Audio 程式合成，預設關閉、首次互動可開。
- 舞台 e2e 流程以本機模擬（不呼叫真實模型 API，避免產生費用與金鑰需求）。
- 語言預設依瀏覽器偵測，繁中為主、英文為輔。
- 文字與介面採台灣用語（繁體中文）。
