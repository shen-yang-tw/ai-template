# HANDOVER-STATE — 酷酷窩動畫小樣原型 專案總帳

> 單一總帳存檔；每階段完成更新。本專案依《酷酷窩需求規劃最新版》「動畫先做小樣驗證（2026-12-28）」執行。

## 一、開工必讀勾選紀錄（8 檔，皆已讀）

- [x] `factory/FACTORY-README.md`（總覽與完整索引）
- [x] `factory/SECURITY-AND-MODELS.md`（隱私三級、免費／付費／本地端、防提示詞注入）
- [x] `factory/QUOTA.md`（額度、預算、本地算力、非 AI 鬧鐘與重排）
- [x] `factory/LOCALE-TERMS.md`（台灣用語與工程術語轉生活白話）
- [x] `factory/AUTOMATION.md`（一句話自動化、白話確認卡、六大護欄、終端機同意）
- [x] `factory/SCORING.md`（三閘門評分、美術把關、三次升級）
- [x] `factory/DISPATCH.md`（登記確認、自動挑模、圖片實測、跨模型派工與備援）
- [x] `factory/DELIVERY.md`（雙端預覽、一頁報告、打包部署與一鍵 CI/CD）

### 開工前強制檢查（硬閘門）—— 證據（開工前完成）
- [x] 監督者登記程式檢查（`preflight_registry_check.py --handover projects/kukuwow-prototype-20261230/HANDOVER-STATE.md`，已執行並通過）
- [x] 已讀取 `factory/supervisor-registry.md`（登記檔）
- [x] 監督者選擇程式檢查（`supervisor_selection_check.py --repo-root . --handover projects/kukuwow-prototype-20261230/HANDOVER-STATE.md`，已執行並通過）
- [x] 監督者強度／偏好檢查（`supervisor_strength_check.py`、`supervisor_preference_check.py`，皆已執行通過）
- [x] 本次身分：專案監督者（本會話 `ses_d3d6711c6ffeNgrfZv0UF5S5Wk`，模型 `openrouter/deepseek/deepseek-v4.1-flash-1214`，strong）；工人由 `opencode/deepseek-v4.1-flash-free` 子會話執行
- [x] 登記檢查時間：2026-12-30（Asia/Taipei），於開工前完成

> 專案隔離：僅讀取使用者指定的 `projects/kukuwow/`（需求規劃與參考圖）作為依據；未參考或修改其他既有專案內容。

## 二、角色與派工證據（派工閘門必填）

| 項目 | 內容 | 證據 |
|---|---|---|
| 工廠監督者（登記檔） | `openrouter/qwen/qwen3.8-flash`（strong，Qwen；Gemini 免費 0% 不可用依偏好規則改用 Qwen） | `factory/supervisor-registry.md` |
| 專案監督者（登記檔／本會話） | `openrouter/deepseek/deepseek-v4.1-flash-1214`（strong，DeepSeek；本會話 `ses_d3d6711c6ffeNgrfZv0UF5S5Wk`） | `factory/supervisor-registry.md`、registry 偏好檢查 PASS |
| 工人（免費優先） | `opencode/deepseek-v4.1-flash-free`（weak 僅當工人，不當監督者） | 煙霧測試 `ses_d3d668a05ffe9Gs6pANRRkwXxA` → `SMOKE_OK 6*7=42`（成本 0.000664，途中 429 自動重試成功） |
| 工廠監督者實測 | `openrouter/qwen/qwen3.8-flash`：`ses_d3d6689ecffe5EvBh5S4X3cYtx` 回 `SMOKE_OK`；SDD 初評 `ses_d3d65ef05ffe5WBrnsMgsk80Gr`（90 FAIL）→ 複評 `ses_d3d65490effeM9T6uMl2CYezNb`（95 PASS）；驗收 91 PASS → 複評 92 PASS；交付獨立評分見第 5.3 節 | `evidence/spec-score-qwen*.json`、`evidence/acceptance-score-qwen*.json`、`evidence/delivery-score-qwen.json` |
| 工人派工子會話 | `ses_d3d64fe09ffe9xwVecMfYpGwtK`（`opencode/deepseek-v4.1-flash-free`，cost 0.000676），依 SDD 第 4 節建立 Next.js 專案骨架（package.json、tsconfig、next.config、Tailwind、layout/page/globals.css、postbuild 腳本） | `evidence/worker-scaffold.json` |
| 嚴禁兼任檢查 | 工廠監督者 Qwen ≠ 專案監督者 DeepSeek ≠ 工人 deepseek-free（不同模型／不同會話；監督者皆 strong，弱模型僅工人） | 三者不同模型、不同會話 |

## 三、專案規格與鎖死清單

| 項目 | 設定 |
|---|---|
| 隱私等級 | **T1 一般／公開**（無個資、無帳號、無後端；只用 localStorage 存語系與 demo 標記，不收集、不外傳） |
| 模型起手式 | 免費優先（T1）；本原型不呼叫真實模型 API，以本機任務流程呈現動畫 |
| 啟用 SDLC 模組 | 輕量級核心 M1–M6（需求分級、SDD、開發審查、測試驗收、弱掃、評分交付/CI-CD）＋前端技術棧、多語系、隱私、備份還原、監控告警 |
| 前端技術棧 | **唯一來源：Next.js 16.5.3 + React 19.3.1 + TypeScript 5.5.4 + Tailwind CSS 3.4.1**（原 Next 14.2.35 經 `npm audit` 發現 high/critical 漏洞，升級修補版後複掃 0 vulnerabilities）；`output: 'export'` 產生 `out/` 部署，postbuild 複製根 `index.html` 供閘門檢查 |
| 已鎖死項目 | 完整室內水彩動漫場景（參考圖 06）、立體發光 Q 版小精靈（參考圖 01）、小精靈飛到正前方回應再飛回工作、手機可開、繁中優先＋英文、GitHub Pages 部署、nohup 本機伺服器、完工手機通知 |
| 美術依據 | `projects/kukuwow/01-hybrid-composite-room-and-elves.webp`、`projects/kukuwow/06-anime-watercolor-hybrid.jpg`（原圖皆未上傳；生成結果存 `assets-src/`、`public/assets/`） |

## 四、規格與派工閘門

- SDD 撰寫：**專案監督者**依需求規劃撰寫 `SDD.md`（v1.0 → 依工廠監督者退回修正為 v1.1，並同步技術棧版本與 `scripts/serve.py` 預覽方式）。
- 規格閘門評分：**95 PASS**（門檻 ≥95；工廠監督者 `openrouter/qwen/qwen3.8-flash` 獨立複評，初評 90 FAIL 扣分已修正；`evidence/spec-score-qwen-v1.1.json`）。
- 可派工：是（規格閘門通過後才派工）。
- 派工閘門：**通過**（監督／工人不同模型、子會話 ID、煙霧測試、任務拆分與模組邊界已記錄）。

## 五、驗證、弱掃與三閘門評分表

### 5.1 派工閘門
- 任務拆分清晰（M-Scene／Character／Sprite／Task／Board／Shelf／Control／Model／Audio／I18n／Demo／A11y／Next／Deploy 模組介面與驗收見 SDD）✓
- 模組邊界明確（單一 Next.js 來源、靜態輸出、無後端）✓
- 隱私等級 T1 正確✓
- 監督模型 ≠ 工人模型、監督者皆 strong✓
- 子會話 ID 與煙霧測試結果已記錄✓
- **結果：派工閘門通過**

### 5.2 驗收閘門（工廠監督者獨立評分）
- 工人交件後實跑測試：e2e 31／31 PASS（`evidence/flow-test.txt`、`flow-test.json`）✓
- 弱掃：`npm audit` 0 vulnerabilities；靜態掃描無 eval／innerHTML／外部 script／金鑰／追蹤器（`evidence/security-scan.txt`）✓
- 美術素材：房間對照參考圖 06、小精靈對照 01；去背清理邊緣殘影；手機與桌機實拍無裁切／重疊✓
- 零技術 30 秒檢查：單一說話入口＋語音，無選單／無設定，短劇可跳過✓
- 前端技術棧檢查 PASS、Next 16.5.3 建置與 tsc PASS✓
- 工廠監督者獨立複評：**92 PASS**（目標 38/40、品質 19/20、驗證 18/20、合規 17/20；`evidence/acceptance-score-qwen-v2.json`）；扣分項（總帳／技術棧文字、無實機、公開提醒／報告、舊證據）已於本輪全部同步（無實機列風險限制）。
- **結果：驗收閘門通過**

### 5.3 交付閘門（工廠監督者獨立評分）
| 評分項目 | 配分 | 分數 | 說明 |
| --- | --- | --- | --- |
| 目標達成／功能正確 | 40 | 38 | 核心動畫流程完整、e2e 實證；模型卡／任務為本機模擬（屬小樣範圍）、Safari 語音未實機驗證（-2） |
| 品質與清晰度 | 20 | 19 | 一頁報告 8 節、白話清楚、美術對照與退回紀錄完整；typecheck.txt 空檔佐證較弱（-1） |
| 驗證與測試 | 20 | 18 | e2e 31/31、弱掃 0、建置 PASS、截圖無裁切、評分者實測 Pages／本機皆 200；無實機手機、音效未實聽（工具限制，-2） |
| 合規與安全 | 20 | 19 | T1、公開連結提醒、派工／通知／免費優先／署名列齊；ntfy 公開 topic 已知風險（-1） |
| **總分** | **100** | **94 PASS** | 門檻 L1 ≥90，**交付閘門通過** |

> 獨立評分由工廠監督者 `openrouter/qwen/qwen3.8-flash` 完成（非執行工人，工人為 deepseek-free 不同模型），含評分者自行實測部署與本機伺服器連線核證，證據 `evidence/delivery-score-qwen-final.json`（取代先前未完成之 `delivery-score-qwen.json` log）。

### 5.4 退回重做紀錄（分類）
1. SDD 初評 90 FAIL（`指令不清`：雙前端來源／screen 無備援／量測方式未寫／通知派工證據產生方式未寫）→ 修正 SDD v1.1 → 複評 95 PASS。
2. e2e 效能首輪 FAIL（`工具限制／效能未達標`：4G 首屏 4810ms、FPS 25）→ 圖片壓縮（room 178KB、sprite 24KB WebP）、移除 backdrop-filter／drop-shadow／mix-blend-mode、Python gzip＋keep-alive 伺服器 → 4G 2095ms、60.3fps PASS。
3. 弱掃高風險（`工具限制／相依漏洞`：Next 14.2.35 + PostCSS high/critical）→ 升級 Next 16.5.3＋React 19.3.1＋PostCSS 8.5.35 → npm audit 0、重跑全部測試 PASS。
4. 手機版首拍重疊（`模型能力`：任務板／成品架與氣泡重疊）→ 行動版面重排、小精靈正面位置下移 → 實拍 PASS。
5. 驗收初評 91 PASS 扣分（小精靈光暈邊緣碎屑、桌機按鈕 42px、總帳待補、公開提醒未見）→ alpha 清理（只保留最大主體＋內縮 2px 柔化）、按鈕 44px、補齊報告與總帳 → 複評 92 PASS。

### 5.5 煙霧測試紀錄
```
工人：timeout 30 opencode run -m opencode/deepseek-v4.1-flash-free --format json "請只回覆 SMOKE_OK 6*7=42，不要讀寫檔案。"
→ 第一次 429 provider.free-limit 自動重試，第二次回覆 "SMOKE_OK 6*7=42"（session ses_d3d668a05ffe9Gs6pANRRkwXxA，cost 0.000664）
工廠監督者：timeout 30 opencode run -m openrouter/qwen/qwen3.8-flash --format json "..."
→ 回覆 "SMOKE_OK"（session ses_d3d6689ecffe5EvBh5S4X3cYtx，cost 0.001964）
派工：opencode run -m opencode/deepseek-v4.1-flash-free --title kukuwow-proto-scaffold
→ 子會話 ses_d3d64fe09ffe9xwVecMfYpGwtK 完成骨架 9 檔（cost 0.000676，見 evidence/worker-scaffold.json）
```

## 六、各階段額度用量與預設值清單

| 階段 | 模型來源 | 額度／費用 | 預設值與理由 |
|---|---|---|---|
| 規格撰寫（專案監督者） | 本會話 `openrouter/deepseek/deepseek-v4.1-flash-1214` | 本會話內建（未查到即時費用） | 依需求規劃與參考圖直接採最佳預設，不逐條詢問 |
| 規格審查（工廠監督者） | `openrouter/qwen/qwen3.8-flash` | 初評 cost 0.00173；複評見 json | Gemini 免費 0% → 依偏好用 Qwen |
| 工人煙霧＋派工 | `opencode/deepseek-v4.1-flash-free` | 煙霧 0.000664、派工 0.000676（免費池） | 免費優先 |
| 驗收／交付獨立評分 | `openrouter/qwen/qwen3.8-flash` | 見 `evidence/*-score-qwen*.json` | 非執行工人獨立評分 |
| 美術素材 | 圖像生成工具（參考圖 01／06） | 未查到即時費用 | 生成房間與小精靈素材；不合格重畫 |
| 部署與通知 | GitHub Pages、ntfy、本機 Python 伺服器 | 0 | DELIVERY 硬閘門 |
| 隱私等級 | T1 | — | 無個資、免費優先可用 |

## 七、備份與回復點

| 點 | 位置／狀態 | 說明 |
|---|---|---|
| 基準備份 | `.backups/`（工廠既有備份機制） | 開工前未覆蓋任何既有檔案 |
| Git Commit | `main`：`2c6eaab`（初版）→ `4e50bf0`（升級修補＋清理＋44px＋gzip 伺服器）→ 本最終交付 commit | 每階段提交並推送 `origin/main` |
| GitHub Pages | 已上線：https://shen-yang-tw.github.io/ai-template/ （Actions run `52565767690` 成功，HTTP 200 實測） | push main 自動建置部署，失敗不部署、可回滾上一版 |
| 本機伺服器 | `setsid nohup python3 projects/kukuwow-prototype-20261230/scripts/serve.py 8931 0.0.0.0`，PID `3346570`，日誌 `/tmp/opencode/kukuwow-proto.log` | `server_keepalive_check.py` PASS |
| 回復方式 | `git revert` 上一 commit（或 GitHub Actions 重新部署上一版）＋重新啟動 `serve.py` | 即可回復上一階段 |
| 下一輪第一個具體動作 | 實機手機（iOS Safari／Android Chrome）開連結驗收動畫質感與語音/音效；確認後再擴大開發下一模組（真實模型 API／自訂角色） | — |

## 八、監控與告警
- 靜態原型無後端；瀏覽器 console 錯誤與 HTTP 404 於 e2e 自動測試檢查（0 錯誤、0 第三方請求）；GitHub Actions 建置／部署失敗會擋下不部署。
- 工廠端依 `factory/QUOTA.md` 額度告警規則，完工／需同意／額度用完／失敗以 ntfy 手機通知（公開 topic：知道的人都能看，勿含機密）。

## 九、交付證據（皆已補齊）
- 部署連結（GitHub Pages）：https://shen-yang-tw.github.io/ai-template/ （HTTP 200；HTML／CSS／JS／圖片皆 200，`evidence/deploy-check.txt`）
- 手機可開連結：GitHub Pages 連結＋本機區網 http://192.168.72.119:8931/ （伺服器已開啟，PID 3346570，日誌 `/tmp/opencode/kukuwow-proto.log`）
- 桌面截圖：`screenshots/desktop-1440x900.png`（1440×900）
- 手機截圖：`screenshots/mobile-390x844.png`（390×844）；另有流程／選項卡／模型卡／成品架等截圖
- 裁切／溢出／遮擋檢查：DOM 檢查桌面與手機皆 0 失敗（`evidence/dom-desktop.json`、`dom-mobile.json`、`dom-mobile-options.json`）；實拍目視無重疊／裁切
- e2e 測試：31／31 PASS（`evidence/flow-test.txt`）；效能（`evidence/perf.json`）：4G 首屏 2095ms、FPS 60.3、respond ~1.0s
- 弱掃：`npm audit` 0 vulnerabilities、靜態掃描乾淨（`evidence/security-scan.txt`）
- 評分：規格 95 PASS、派工通過、驗收 92 PASS、交付見 5.3 節（獨立評分：工廠監督者 Qwen）
- 手機通知：已實送成功（`factory/evidence/phone-notify.log`）
- 入口總閘門 `run_all_gates.py`：**11／11 全數 PASS**（preflight_registry、supervisor_selection、supervisor_strength、supervisor_preference、spec_gate、full_factory_gate、delivery_hardgate、server_delivery、server_keepalive、free_before_paid、notify_phone；結果見 `evidence/run-all-gates.txt`）
- 未完成／風險限制：無實機手機（僅 Chrome headless 390×844 手機模擬）、語音與音效未在實機聽感驗收（詳見 `README-DELIVERY.md` 第 8 節）。
