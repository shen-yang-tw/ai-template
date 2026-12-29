# 酷酷窩動畫小樣原型 — 一頁交付報告

> 手機與電腦點開連結即可體驗；本原型依《酷酷窩需求規劃最新版》「動畫先做小樣驗證（2026-12-28）」與 `factory/DELIVERY.md` 製作。

## 1. 做了什麼（白話摘要）
照酷酷窩需求規劃做了一個手機可開的「一間房、一個人、一隻小精靈」動畫小樣原型：
- **完整室內水彩動漫房間**：依參考圖 06 生成（午後陽光、沙發看書的人、睡著的貓、植物、書架），不是剖面、不是等距、不是像素風；鏡頭緩慢呼吸、光點與熱茶蒸氣有生活動態，點角色會回一句生活話。
- **Q 版立體半透明發光小精靈**：依參考圖 01 生成（圓潤公仔、小翅膀、貝雷帽、工具腰帶），不是仙女／人類少女。
- **核心動畫流程**：說一句生活話（打字或語音）→ 小精靈飛到畫面正前方、點頭複述重點、變出漂浮選項卡 → 選「好，開始吧」飛回工作位、任務板進度光條前進 → 完成後施法慶祝，成品自動上架到成品架。
- **可控制感**：點小精靈開控制卡（暫停／繼續、換一個來做、看紀錄、取消、進階）；模型選項卡（白話標籤＋真實模型名＋額度、最後一張「找不到想要的？」搜尋卡）；點任務板／成品架推近全螢幕再返回；首次開啟可跳過短劇（可重看）；「我會什麼」能力卡一次講清。
- **聲音與語系**：Web Audio 程式合成 lo-fi 背景音與飛行／施法／完成音效（可開關、無版權影音檔）；自動偵測瀏覽器中／英文，口語說「換英文／換中文」即切換。無後端、無追蹤、無第三方請求（T1 隱私）。

## 2. 角色與模型
| 角色 | 模型 / 來源 | 會話或證據 |
| --- | --- | --- |
| 工廠監督者 | `openrouter/qwen/qwen3.8-flash`（strong，Qwen；Gemini 免費 0% 不可用依偏好規則改用 Qwen） | 登記檔 `factory/supervisor-registry.md`；煙霧測試 `ses_d3d6689ecffe5EvBh5S4X3cYtx` 回 `SMOKE_OK`；SDD 評分 `ses_d3d65ef05ffe5WBrnsMgsk80Gr`（90 FAIL）→ `ses_d3d65490effeM9T6uMl2CYezNb`（95 PASS）；驗收／交付獨立評分見第 4 節 |
| 專案監督者 | `openrouter/deepseek/deepseek-v4.1-flash-1214`（strong，DeepSeek；本會話） | 會話 `ses_d3d6711c6ffeNgrfZv0UF5S5Wk`；撰寫 SDD／TDD／整合與驗收 |
| 工人（免費優先） | `opencode/deepseek-v4.1-flash-free`（weak 僅工人，不當監督者） | 煙霧測試 `ses_d3d668a05ffe9Gs6pANRRkwXxA` → `SMOKE_OK 6*7=42`；派工子會話 `ses_d3d64fe09ffe9xwVecMfYpGwtK` 建立 Next.js 專案骨架（cost 0.000676，檔案清單見 `evidence/worker-scaffold.json`） |
| 美術素材 | 圖像生成工具（參考圖 06 定場景／人物、01 定小精靈） | 原圖 `assets-src/`；處理後 `public/assets/room.webp`、`sprite.webp`；`scripts/prepare_assets.py` 去背與壓縮 |

## 3. 預覽連結與開啟方式
- **部署連結（GitHub Pages）**：https://shen-yang-tw.github.io/ai-template/ （已實測 HTTP 200，HTML／CSS／JS／圖片皆 200，`evidence/deploy-check.txt`；GitHub Actions run `52565767690` 自動建置部署成功）。
- **手機可開本機連結（同一區網）**：http://192.168.72.119:8931/ （**伺服器已開啟**，以 `setsid nohup python3 projects/kukuwow-prototype-20261230/scripts/serve.py 8931 0.0.0.0` 背景常駐，PID `3346570`，日誌檔 `/tmp/opencode/kukuwow-proto.log`；`server_keepalive_check.py` 實測 PASS：SIGHUP 已忽略、無 TTY、HTTP 200）。
- **開啟方式**：手機或電腦瀏覽器直接點連結即可，無需安裝、無需註冊。第一次打開會播 12 秒左右短劇（右下可「跳過短劇」），之後直接在同一個房間對小精靈說話（底部輸入框打字或按麥克風語音）；不說話看著角色生活也可以。
- ⚠️ **公開連結提醒**：GitHub Pages 是公開連結，**知道這個連結的人都能看，請勿放置機密或個人資料**（本原型不收集任何個資、無後端、無追蹤、無第三方請求）。

## 4. 評分與退回紀錄
| 閘門 | 結果 | 門檻 | 評分者與證據 |
| --- | --- | --- | --- |
| 規格閘門 | **95 PASS**（v1.1） | ≥95 | 工廠監督者 `openrouter/qwen/qwen3.8-flash`：v1.0 90 FAIL → 修正複評 95 PASS（`evidence/spec-score-qwen.json`、`spec-score-qwen-v1.1.json`） |
| 派工閘門 | **通過** | — | 監督≠工人不同模型／不同會話、煙霧測試、SDD 模組邊界與 TDD 皆已記錄（見第 2 節與 `HANDOVER-STATE.md`） |
| 驗收閘門 | **92 PASS**（目標 38/40、品質 19/20、驗證 18/20、合規 17/20） | ≥90（L1） | 工廠監督者 `openrouter/qwen/qwen3.8-flash` 獨立複評（非執行工人），`evidence/acceptance-score-qwen-v2.json`；扣分：總帳／技術棧文字待同步(-3)、無實機手機(-2)、公開提醒與報告待寫(-1)、舊證據待刷新(-2)，本輪已同步補齊 |
| 交付閘門 | **94 PASS**（目標 38/40、品質 19/20、驗證 18/20、合規 19/20） | ≥90（L1） | 工廠監督者 `openrouter/qwen/qwen3.8-flash` 獨立評分（非執行工人），評分者並自行實測部署與本機連結皆 200；證據見 `evidence/delivery-score-qwen-final.json` |

**退回重做與修正紀錄**：
1. SDD v1.0 初評 90 FAIL（雙前端來源、screen 混合無備援、缺量測工具、通知／派工證據產生方式、Web Speech 降級含糊）→ 改單一 Next.js 來源、透明 PNG 備援、加入 CDP 量測與通知／派工流程 → 95 PASS。
2. 首輪 e2e 效能未過：4G 等效首屏 4810ms（>3000ms）、FPS 25（<50）→ 壓縮房間圖至 178KB、小精靈改 480px 透明 WebP 24KB、移除高成本 `backdrop-filter`／`drop-shadow`／`mix-blend-mode` 動畫、預覽伺服器改 gzip＋keep-alive → 複測 4G 首屏 2095ms、FPS 60.3，全數 PASS。
3. 首輪 `npm audit` 發現 Next 14.2.35／PostCSS 高風險與重大漏洞 → 升級 Next 16.5.3、React 19.3.1、PostCSS 8.5.35 → 複掃 **0 vulnerabilities**，建置與 31 項 e2e 全部重跑 PASS。
4. 首次驗收評分 91 PASS 指出：小精靈光暈邊緣碎屑／方框殘影、桌機頂部按鈕 42px<44px、總帳待補／版本不一致、公開連結提醒未見 → 已清理小精靈 alpha（只保留最大主體＋內縮柔化）、按鈕統一 44px、補齊本報告與總帳、加上公開連結提醒 → 複評 92 PASS。
5. 手機 390×844 首次排版任務板／成品架與小精靈氣泡重疊 → 手機版兩面板改頂部精簡列、小精靈正面位置下移、氣泡與面板留淨空 → 實拍確認無重疊、無裁切。

## 5. 程式檢查與測試結果
- **前端技術棧硬閘門** `frontend_stack_check.py`：Next.js／React／TypeScript＋tsconfig／Tailwind CSS／TSX 原始碼／src 目錄 **全 PASS**。
- **全廠硬閘門** `full_factory_gate.py`：S1 技術模板～S9 前端技術棧 **全 PASS**。
- **型別與建置**：`npx tsc --noEmit` PASS（0 錯）；`npm run build`（Next 16.5.3 靜態輸出 `out/`＋postbuild 複製根 `index.html`）PASS。
- **弱掃**：`npm audit` **0 vulnerabilities**（升級後複掃）；靜態掃描無 `eval()`／`innerHTML`／`dangerouslySetInnerHTML`／外部 script 或 CDN／金鑰樣式／追蹤器；HTML `lang="zh-Hant"`、無禁用大陸用詞（`evidence/security-scan.txt`）。
- **e2e 自動測試（Chrome headless CDP，`scripts/e2e.mjs`）31／31 PASS**（`evidence/flow-test.txt`、`flow-test.json`）：
  - 桌機 1440×900 與手機 390×844：主要元素全在視窗內、無水平溢出、無裁切／遮擋、按鈕觸控目標 ≥44px（`evidence/dom-desktop.json`、`dom-mobile.json`、`dom-mobile-options.json`）。
  - 核心流程：送出「幫我整理昨天的檔案」→ 小精靈 1020ms 飛到正面（≤4000ms）→ 口語複述 → 選項卡 → 起飛工作 → 暫停時進度停止／繼續後前進 → 換模型（外觀變色、任務不中斷）→ 看紀錄／進階資訊 → 進度 100% → 成品上架 → 成品架／任務板推近與返回 → 角色互動 → 能力卡 → 中英語系切換 → 取消 → 模型搜尋卡 → 重看短劇，全程 **0 console 錯誤、0 第三方請求**。
  - 效能（`evidence/perf.json`）：4G 等效（1.6Mbps／150ms、冷快取）首屏可互動 **2095ms**（預算 ≤3000ms）；飛行段平均 **60.3 fps**（門檻 ≥50）；飛到正面 **約 1.0s**。
- **伺服器常駐**：`server_keepalive_check.py` PASS（nohup、SIGHUP 已忽略、無 TTY、HTTP 200）；`server_delivery_check.py` PASS。
- **部署實測**：GitHub Pages HTTP 200（HTML 10489B、CSS 200、JS 200、圖片 200），`evidence/deploy-check.txt`；推送 main 後 workflow 自動建置部署。
- **手機通知**：`notify_phone_check.py --send` 實際送出成功（`status=2xx`，`factory/evidence/phone-notify.log`）；公開 ntfy topic 提醒：知道的人都能看，勿含機密。
- **截圖證據**（`screenshots/`）：`desktop-1440x900.png`、`mobile-390x844.png`（必附）；另有 `desktop-demo.png`、`desktop-respond.png`、`desktop-working.png`、`desktop-models.png`、`desktop-done.png`、`desktop-board-modal.png`、`desktop-shelf-modal.png`、`desktop-caps.png`、`mobile-390x844-options.png`、`mobile-390x844-working.png`、`mobile-390x844-done.png`。
- **美術對照**：房間對照參考圖 06（完整室內水彩動漫混合、非剖面／等距／像素）；小精靈對照參考圖 01（Q 版立體半透明發光生物、非仙女）；兩者原始生成圖與處理後檔案都在 `assets-src/`、`public/assets/`。
- **入口總閘門** `run_all_gates.py`：**11／11 全數 PASS**（登記、監督者選擇／強度／偏好、規格、全廠、交付硬閘門、伺服器、nohup 常駐、免費先付費、手機通知；輸出存 `evidence/run-all-gates.txt`）。

## 6. 預設值清單（可逆、不花錢、不涉個資，直接採用不詢問）
- 正式部署採 **GitHub Pages**（推送 main 由 `.github/workflows/deploy-pages.yml` 建置 Next 靜態輸出 `out/` 上線）。
- 本機預覽以 `scripts/serve.py`（Python 標準庫、gzip／keep-alive／安全標頭）`setsid nohup` 常駐，不使用需另裝套件的框架伺服器。
- 原型以本機模擬任務流程（不呼叫真實模型 API、不需金鑰、不產生費用）；模型卡以白話標籤＋示意模型名稱呈現切換概念。
- 背景音樂與音效以 Web Audio 程式合成，預設關閉（符合瀏覽器自動播放政策），首次點「開啟聲音」才啟動，無版權風險。
- 素材以 AI 圖像生成（參考圖 01／06 定錨），小精靈去背保留透明 PNG/WebP；不使用未授權素材。
- 語系依瀏覽器自動偵測（繁體中文 zh-Hant／英文），預設繁中、fallback 英文，記住使用者選擇。
- 技術棧版本：Next.js 16.5.3 + React 19.3.1 + TypeScript 5.5.4 + Tailwind CSS 3.4.1（為修補 `npm audit` 高風險升級；SDD/TDD 已同步）。
- 文字與介面採台灣用語；隱私等級 T1；免費優先模型；公開連結必提醒。

## 7. 各階段用量
| 階段 | 模型來源 | 額度／費用 | 備註 |
| --- | --- | --- | --- |
| 規格撰寫（專案監督者） | `openrouter/deepseek/deepseek-v4.1-flash-1214` | 本會話內建（未查到即時計費） | 本會話 `ses_d3d6711c6ffeNgrfZv0UF5S5Wk` |
| 規格審查（工廠監督者） | `openrouter/qwen/qwen3.8-flash` | 初評 cost 0.00173；複評檔內有紀錄 | 2 次審查（90 FAIL → 95 PASS） |
| 工人煙霧＋派工骨架 | `opencode/deepseek-v4.1-flash-free` | 煙霧 0.000664；派工 0.000676（免費池） | 途中一次 429 自動重試成功 |
| 驗收／交付獨立評分 | `openrouter/qwen/qwen3.8-flash` | 依 `evidence/*-score-qwen*.json` step_finish 紀錄 | 非執行工人 |
| 美術素材生成 | 圖像生成工具 | 未查到即時費用 | 房間＋小精靈（＋1 張未用備用已刪） |
| 測試、部署、通知 | 本地 Node/Chrome、GitHub Actions、ntfy | 0（GitHub Pages 公開專案免費；ntfy 公開服務） | 0 外部模型費用 |

## 8. 未完成或風險限制
1. **無實機手機驗證**：本環境僅能以 Chrome headless 手機模擬（390×844、觸控目標與 DOM 邊界檢查）與桌機 1440×900 實拍，未在實體 iOS／Android 手機上跑過；Safari 語音輸入（Web Speech API）支援度可能不同，已實作不支援時白話提示改用打字。建議交付後用實機各開一次連結確認。
2. **原型模擬範圍**：本版是需求規劃的「動畫小樣原型」，任務流程與模型卡為本機模擬，未接真實模型 API、帳號註冊、跨裝置同步、雲端存檔、商店、自訂角色生成、角色／寵物／植物多樣化等（屬後續擴大開發階段）；模型卡顯示的是示意名稱與額度。
3. **音效未在 headless 實聽**：Web Audio 以程式合成、音訊路徑經程式碼與互動狀態檢查，但 headless 靜音無法人工聽感驗收；已提供開關且預設關閉。建議實機點「開啟聲音」試聽。
4. **公開連結**：GitHub Pages 連結與本機區網連結皆為知道即可看，已於本報告與畫面提醒勿放機密個資。
