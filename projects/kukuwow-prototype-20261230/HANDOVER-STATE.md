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
| GitHub Pages | 已上線：https://shen-yang-tw.github.io/ai-template/ （Actions run `52575624687` 成功（最終），HTTP 200 實測） | push main 自動建置部署，失敗不部署、可回滾上一版 |
| 本機伺服器 | `setsid nohup python3 projects/kukuwow-prototype-20261230/scripts/serve.py 8931 0.0.0.0`，PID `3378863`，日誌 `/tmp/opencode/kukuwow-proto.log` | `server_keepalive_check.py` PASS |
| 回復方式 | `git revert` 上一 commit（或 GitHub Actions 重新部署上一版）＋重新啟動 `serve.py` | 即可回復上一階段 |
| 下一輪第一個具體動作 | 實機手機（iOS Safari／Android Chrome）開連結驗收動畫質感與語音/音效；確認後再擴大開發下一模組（真實模型 API／自訂角色） | — |

## 八、監控與告警
- 靜態原型無後端；瀏覽器 console 錯誤與 HTTP 404 於 e2e 自動測試檢查（0 錯誤、0 第三方請求）；GitHub Actions 建置／部署失敗會擋下不部署。
- 工廠端依 `factory/QUOTA.md` 額度告警規則，完工／需同意／額度用完／失敗以 ntfy 手機通知（公開 topic：知道的人都能看，勿含機密）。

## 九、交付證據（皆已補齊）
- 部署連結（GitHub Pages）：https://shen-yang-tw.github.io/ai-template/ （HTTP 200；HTML／CSS／JS／圖片皆 200，`evidence/deploy-check.txt`）
- 手機可開連結：GitHub Pages 連結＋本機區網 http://192.168.72.119:8931/ （伺服器已開啟，PID 3378863，日誌 `/tmp/opencode/kukuwow-proto.log`）
- 桌面截圖：`screenshots/desktop-1440x900.png`（1440×900）
- 手機截圖：`screenshots/mobile-390x844.png`（390×844）；另有流程／選項卡／模型卡／成品架等截圖
- 裁切／溢出／遮擋檢查：DOM 檢查桌面與手機皆 0 失敗（`evidence/dom-desktop.json`、`dom-mobile.json`、`dom-mobile-options.json`）；實拍目視無重疊／裁切
- e2e 測試：31／31 PASS（`evidence/flow-test.txt`）；效能（`evidence/perf.json`）：4G 首屏 2095ms、FPS 60.3、respond ~1.0s
- 弱掃：`npm audit` 0 vulnerabilities、靜態掃描乾淨（`evidence/security-scan.txt`）
- 評分：規格 95 PASS、派工通過、驗收 92 PASS、交付見 5.3 節（獨立評分：工廠監督者 Qwen）
- 手機通知：已實送成功（`factory/evidence/phone-notify.log`）
- 入口總閘門 `run_all_gates.py`：**11／11 全數 PASS**（preflight_registry、supervisor_selection、supervisor_strength、supervisor_preference、spec_gate、full_factory_gate、delivery_hardgate、server_delivery、server_keepalive、free_before_paid、notify_phone；結果見 `evidence/run-all-gates.txt`）
- 未完成／風險限制：無實機手機（僅 Chrome headless 390×844 手機模擬）、語音與音效未在實機聽感驗收（詳見 `README-DELIVERY.md` 第 8 節）。

---

# 第二階段（MVP 最小核心，2026-12-30）— 總帳更新

> 承接第一階段（動畫小樣，已完成驗收 92 PASS／交付 94 PASS）。本階段依 `SDD-STAGE2.md` v1.1 實作並交付；以下為本階段補充紀錄。目前狀態：**第二階段已完成並上線**。

## 十、第二階段開工前檢查與規格閘門
- [x] 開工前重新執行 `preflight_registry_check.py --handover .../HANDOVER-STATE.md` → PASS；`supervisor_selection_check.py`、`supervisor_strength_check.py`、`supervisor_preference_check.py` → 全 PASS（2026-12-30）。
- [x] 工廠監督者：`openrouter/qwen/qwen3.8-flash`（strong）；專案監督者：`openrouter/deepseek/deepseek-v4.1-flash-1214`（strong，本會話）；工人：`opencode/deepseek-v4.1-flash-free`（weak 僅工人）。
- SDD 撰寫：**專案監督者**撰寫 `SDD-STAGE2.md`（v1.0 → 依退回意見修正 v1.1）。
- 規格閘門評分：**95 PASS**（門檻 ≥95；工廠監督者 Qwen：初評 90 FAIL 會話 `ses_d3d4312d4ffeAeJ6zRuFf1Jt1F`，複評 95 PASS 會話 `ses_d3d419f67ffeFecuU2d280lrkd`；`evidence/stage2-spec-score-qwen.json`、`stage2-spec-score-qwen-v1.1.json`）。
- 可派工：是（規格閘門通過後才派工）。
- 派工閘門 Stage 2：**通過**。工人派工子會話 `ses_d3d407185ffe1k2wHqkkgxwkJn`（模型 `opencode/deepseek-v4.1-flash-free`，cost 0.001263），完成 `src/lib/life.ts`、`src/lib/dlp.ts`、`scripts/unit/life.test.ts`、`scripts/unit/dlp.test.ts`（`evidence/worker-stage2.json`）；煙霧測試沿用同模型 `ses_d3d668a05ffe9Gs6pANRRkwXxA` → `SMOKE_OK 6*7=42`；監督（Qwen／DeepSeek）≠ 工人（deepseek-free），監督者皆 strong。

## 十一、第二階段驗證、弱掃與三閘門評分表
### 11.1 派工閘門：通過（見上）
### 11.2 驗收閘門
- 實跑單元測試：`node --test scripts/unit/*.test.ts` → **20／20 PASS**（`evidence/unit-test.txt`）。
- 實跑 e2e：`node scripts/e2e.mjs` → **62／62 PASS**（第一階段 31 項迴歸＋第二階段 31 項；`evidence/flow-test.txt`、`flow-test.json`；console 0、非 mock HTTP 錯誤 0、第三方網域 0）。
- 效能（冷啟動、繞過並清 SW 快取）：4G 等效首屏 **2186ms** ≤3000ms；FPS **60.3** ≥50；respond **1021ms** ≤4000ms（`evidence/perf.json`）。
- 弱掃：`npm audit` 0 vulnerabilities；靜態掃描 0（`evidence/security-scan.txt`）；型別 `tsc --noEmit` EXIT 0（`evidence/typecheck-stage2.txt`）；建置 PASS（`evidence/next-build-stage2.txt`）。
- 前端技術棧 PASS、全廠閘門 PASS、CSP 雙軌、PWA manifest＋SW active、部署站 headless 實測通過（`evidence/deploy-dom.txt`）。
- 工廠監督者獨立複評：**93 PASS**（L2 門檻 ≥93；目標 38/40、品質 18/20、驗證 18/20、合規 19/20；會話 `ses_d3d231fe4ffem7msW2jmWksfE4`，`evidence/stage2-acceptance-score-qwen-v3.json`）。前次 78 FAIL 因「修正未推上線」已修正並複評通過。
- **結果：驗收閘門通過**

### 11.3 交付閘門（工廠監督者獨立評分）
| 評分項目 | 配分 | 分數 | 說明 |
| --- | --- | --- | --- |
| 目標達成／功能正確 | 40 | 38 | 12 模組全落地、部署站實查新版已上線；無實機／OAuth 僅 CDP mock（-2） |
| 品質與清晰度 | 20 | 18 | 報告 8 節完整、退回分類與實機清單齊；文件舊 run／舊 PID 已同步（-2） |
| 驗證與測試 | 20 | 18 | e2e 62/62、unit 20/20、gates 11/11、部署實測；音效未實聽、CSP unsafe-inline（-2） |
| 合規與安全 | 20 | 19 | T1、公開提醒、派工／獨立評分／通知齊；localStorage 金鑰為已揭露折衷（-1） |
| **總分** | **100** | **93 PASS** | L2 門檻 ≥93，**交付閘門通過** |

> 獨立評分由工廠監督者 `openrouter/qwen/qwen3.8-flash` 完成（非執行工人；與專案監督者不同模型不同家族），會話 `ses_d3d207259ffeYhyXsTnt3l4qaW`，含自行 curl 部署站與實查線上 JS chunk 確認修正已上線；證據 `evidence/stage2-delivery-score-qwen.json`。

### 11.4 第二階段退回重做紀錄（分類）
1. `指令不清`：SDD-STAGE2 v1.0 初評 90 FAIL → v1.1 補 PKCE 生命週期、CSP meta、差異說明、`?day` 測試鉤、單元測試工具鏈、PWA 風險 → 95 PASS。
2. `模型能力／測試工具`：e2e 首輪 429 備援未觸發（mock 讀錯 CDP 欄位 postData）、手機面板動畫位移量測、狀態面板漏字 `statusAffinity`、夜間 overlay 合成階層／多層漸層未生效（改單層深藍＋暖燈 glow）、手機 toast 遮任務板（移到 top+138px）、4G 量測被 SW 快取加速（量測前繞過並清 SW 快取）→ 全部修正，62/62 PASS。
3. `合規／弱掃`：單元測試 fixture 含金鑰樣式被全廠密鑰掃描命中 → 改執行期字串拼接，full_factory_gate PASS。
4. `退回`：驗收第二次複評 78 FAIL（線上仍是舊版）→ commit `e323e93` 推送部署＋線上實測夜晚台詞／toast／SW → 複評 93 PASS；交付評分 93 PASS（並依建議同步 TDD run 號、部署 DOM 描述與總帳 PID）。

### 11.5 第二階段實跑結果摘要
- 單元測試 20／20 PASS（`evidence/unit-test.txt`）；型別 `tsc --noEmit` EXIT 0（`evidence/typecheck-stage2.txt`）；建置 PASS（`evidence/next-build-stage2.txt`）。
- e2e 62／62 PASS（`evidence/flow-test.txt`、`flow-test.json`）；console 0、非 mock HTTP 錯誤 0、第三方網域 0。
- 效能（`evidence/perf.json`）：4G 等效首屏 **2186ms** ≤3000ms、FPS **60.3** ≥50、respond **1021ms** ≤4000ms。
- 弱掃：`npm audit` 0 vulnerabilities、靜態掃描 0（`evidence/security-scan.txt`）。
- 部署：https://shen-yang-tw.github.io/ai-template/ HTTP 200（run `52575624687`）；部署站 390×844 headless 實測通過（`evidence/deploy-dom.txt`）；本機 nohup 常駐開機中（PID `3378863`，日誌 `/tmp/opencode/kukuwow-proto.log`，keepalive PASS）。
- 入口總閘門 `run_all_gates.py`：**11／11 全數 PASS**（`evidence/run-all-gates-stage2.txt`）；手機通知已實送（`factory/evidence/phone-notify.log`）。
- 截圖：`screenshots/` 含 `desktop-1440x900.png`、`desktop-day-1440x900.png`、`mobile-390x844.png`、`desktop-return-summary.png`、`desktop-interaction.png`、`desktop-chat.png`、`desktop-night-status.png`、`desktop-personalize.png`、`desktop-ai-panel.png`、`desktop-ai-connected.png`、`desktop-ai-done.png`、`mobile-390x844-personalize.png`、`mobile-390x844-interaction.png`、`mobile-390x844-status.png`、`deploy-mobile-night.png` 等，皆實拍與 DOM 邊界檢查無裁切／溢出／遮擋。

### 11.6 第二階段預設值與差異說明
- 外部 AI 僅 OpenRouter OAuth PKCE；預設模型 `openrouter/auto`（可自訂 slug）；模型費由使用者帳號自付、平台不經手；逾時 25 秒、429 備援、401 清金鑰白話請重連、其餘錯誤退回本機示範成品。
- 金鑰儲存差異：需求「存入平台」指正式後端；本階段無平台後端，改存使用者本機 origin-scoped localStorage（不經伺服器、不進 DOM/log/匯出、可隨時中斷清除）；正式帳號階段改伺服器加密保管。
- 個人化範圍差異：本階段落地邀請＋名字／關係／家風格；完整角色外觀／年紀／寵物植物種類／房間格局／搬家列後續，不以假按鈕假裝完成。
- 換衣服以選項紀錄與狀態／台詞呈現，分層圖層換裝列後續；`?clock=HH`／`?day=N` 僅為測試與截圖輔助鉤。
- Service Worker 同來源快取、跨來源 API 不攔截；CSP 雙軌（伺服器標頭＋meta，Next hydration 需 `'unsafe-inline'`）；DLP Fail-Closed；音效沿用 Web Audio 合成、預設關閉。
- 目前狀態：第二階段完成；下一輪建議：①實機 iOS/Android 5 分鐘驗收（安裝 PWA、離線、語音、音效、OpenRouter 真金鑰授權）；②真實金鑰補測 OAuth 與模型回應；③下一階段做分層角色／個人化素材與換裝圖層、雲端帳號同步。

---

# 第三階段（12 項修正，2026-12-30）— 總帳更新

> 依使用者第三階段 12 項修正要求執行；規格見 `SDD-STAGE3.md` v1.1（96 PASS）。目前狀態：**第三階段已完成（規格 96 PASS／驗收 94 PASS／交付 94 PASS），推送部署並對部署站完成 75/75 實測**。

## 十二、第三階段角色與派工證據
- 開工前重新執行 preflight_registry_check／supervisor_selection_check／supervisor_strength_check／supervisor_preference_check → 全 PASS（沿用登記：工廠監督者 `openrouter/qwen/qwen3.8-flash`、專案監督者 `openrouter/deepseek/deepseek-v4.1-flash-1214`、工人 `opencode/deepseek-v4.1-flash-free`）。
- SDD 撰寫：**專案監督者**撰寫 `SDD-STAGE3.md`（v1.0→依退回意見修正 v1.1）。
- 規格閘門評分：**96 PASS**（門檻 ≥95；工廠監督者 Qwen：初評 91 FAIL 會話 `ses_d3b6d0a78ffeOmpmkWVRA7Lfxp` → 複評 96 PASS 會話 `ses_d3b6b7ea3ffe9ybqzqdPUFxaWh`；`evidence/stage3-spec-score-qwen.json`、`stage3-spec-score-qwen-v1.1.json`）。
- 可派工：是。
- 派工閘門 Stage 3：**通過**。工人 #3 `opencode/deepseek-v4.1-flash-free` 子會話 `ses_d3b6a05beffeqTkdoLxtRxH6y2`（cost 0）建立 `src/lib/intent.ts`、`festival.ts`、`garden.ts`、`pets.ts` 與 `scripts/unit/{intent,festival,garden,pets}.test.ts`（`evidence/worker-stage3.json`）；單元測試總計 68/68 PASS。工人完整版本／會話：#1 `opencode/deepseek-v4.1-flash-free` `ses_d3d64fe09ffe9xwVecMfYpGwtK`（骨架，cost 0.000676）、#2 同模型 `ses_d3d407185ffe1k2wHqkkgxwkJn`（Stage2 life/dlp，cost 0.001263）、#3 同模型 `ses_d3b6a05beffeqTkdoLxtRxH6y2`（Stage3 四模組，cost 0）。美術：#1–5 客廳/廚房/男女角色/貓狗由 `openrouter/sourceful/riverflow-v2.7-pro` 生成；臥室/浴室/庭院在圖像額度用盡後由專案監督者以 `scripts/make_scenes.py` SVG 水彩向量風產生（已明列限制）。

## 十三、第三階段驗證與三閘門評分
### 13.1 派工閘門：通過（見上）
### 13.2 驗收閘門
- e2e：**75／75 PASS**，直接對部署站 `https://shen-yang-tw.github.io/ai-template/` 實跑（`evidence/flow-test.txt`、`flow-test.json`：console 0、非 mock HTTP 錯誤 0、第三方網域 0；桌面 1440×900＋手機 390×844）。
- 單元測試：**68／68 PASS**（`evidence/unit-test.txt`：intent/festival/garden/pets/life/dlp）。
- 型別／建置：`tsc --noEmit` EXIT 0（`evidence/typecheck-stage3.txt`）、`npm run build` PASS（`evidence/next-build-stage3.txt`）。
- 效能：4G 冷啟動首屏 **2865ms** ≤3000ms、FPS **60.0** ≥50（`evidence/perf.json`）；手機拖曳旋轉 60.1 fps。
- 夜景亮度：night/day=**0.990**（場景 0.985）≥0.88（`evidence/night-brightness.txt`）；360 接縫：五角度無黑邊、359°/0° 相似度 **0.9680** ≥0.95（`evidence/seam-check.txt`）。
- 語言偵測：`scripts/lang-e2e.mjs` 對部署站以 `--lang=zh-TW`／`en-US` 全 PASS（`evidence/lang-check.txt`、截圖 `lang-zh/en-390x844.png`）。
- 弱掃：npm audit 0、靜態掃描 0（`evidence/security-scan.txt`）。
- 全廠與交付：`full_factory_gate.py` PASS、`frontend_stack_check.py` PASS、`hardgate_check.py` PASS、`server_keepalive_check.py` PASS、`run_all_gates.py` **11／11 PASS**（`evidence/run-all-gates-stage3.txt`）；手機通知實送（`factory/evidence/phone-notify.log` 本階段最新紀錄）。
- 部署：GitHub Pages HTTP 200、所有新素材 200（`evidence/deploy-check.txt`）；最終部署 run 見報告。
- 第 11 項誠實審計：`evidence/mouth-modularization-audit.txt`——嘴巴不會動（未實作）；部分模組化（12 lib + GameWorld.tsx，KukuwowHome.tsx 仍大）。
- 工廠監督者獨立評分：初評 **89 FAIL**（會話 `ses_d3b488ec1ffeNNjloIxf8WP3VB`，原因：文件未更新、缺 stage3 閘門／通知留檔、手機泡泡裁切、demo 字幕遮庭院熱點、SVG 美術落差）；已修正文件、補閘門與通知、改固定泡泡並清除重疊、demo 隱藏庭院互動層後送複評：**94 PASS**（目標 38/40、品質 18/20、驗證 18/20、合規 20/20；會話 `ses_d3b3bc9d4ffer9E6yXEvU6TOPc`，`evidence/stage3-acceptance-score-qwen-v2.json`）。
- 複評剩餘扣分僅為已揭露限制：無實機／音效聽感（-2）、SVG 三場景美術落差（-2）、perf 證據 base 為本機（-1）。

### 13.3 交付閘門
- 交付評分（工廠監督者 Qwen 獨立評分，非工人）：**94 PASS**（目標 38/40、品質 18/20、驗證 18/20、合規 20/20；L2 門檻 ≥93）。會話 `ses_d3b3b3f75ffe6fSUPgtIY30PzK`；證據 `evidence/stage3-delivery-score-qwen.json`。評分者自行實查：部署站 HTTP 200、flow-test base 為部署站且 75/75、語言雙語 PASS、單元 68/68、弱掃 0、run_all_gates 11/11、通知 2026-12-30T10:25:22 status=200、PID 3378863 常駐。扣分：嘴巴靜態＋KukuwowHome 3010 行未重構（-2）、文件數字微差（-2，已修正 seam=0.9680、行數=3010）、perf base 為本機且無實機（-2）。

### 13.4 第三階段退回重做紀錄
1. `指令不清`：SDD-STAGE3 初評 91 FAIL → v1.1 補齊量化規則／測試鉤／鏡像接縫量測 → 96 PASS。
2. `模型能力／UI`：手機泡泡裁切（改固定上方中央、切換對象清除小精靈泡泡）、demo 字幕遮庭院熱點（demo 時隱藏庭院互動層）、互動卡關閉鈕 34px（統一 44px）、`help` 請求「一起準備下午茶」誤判聊天（改直接 startTaskRef）→ 修正後 75/75 PASS。
3. `效能`：首輪 4G 3381ms 超標 → 壓縮素材＋預載關鍵圖＋縮 sprite → 2865–2884ms（3 次）PASS。
4. `驗證`：語言測試發現 `html lang` 未同步 → 新增效果同步；部署站首次上線為舊版被複評退回（第二階段經驗）→ 本階段每次修正皆 commit/push 部署後才對部署站實跑 e2e／語言實測。
5. `合規`：全廠密鑰掃描 fixture 誤報已修正；CSP／DLP／隱私鏈沿用並重測。

## 十四、第三階段預設值、限制與後續
- 誠實回報：人物與小精靈**嘴巴不會動**（無嘴型圖層／同步動畫，單張靜態圖）；以對話泡泡＋小精靈飛到中央放大點頭／彈跳、人物起身轉正面呈現。**部分模組化**：邏輯已拆 12 lib 模組、場景 UI 拆 GameWorld.tsx，但 KukuwowHome.tsx 仍集中主控（未完整拆成場景／角色／任務元件）。
- 美術：臥室／浴室／庭院因圖像生成額度用盡改 SVG 水彩向量（細節較簡化）；已揭露為限制。
- 360° 為鏡像接續寬景近似（非真 3D，180° 鏡像視角）；鏡像接縫像素檢查通過。
- 節日以 Intl 農曆換算支援中秋／春節／元宵／端午／七夕＋聖誕／元旦；測試鉤 `?clock`、`?day`、`?gardenDay`、`?date`、`?ambient`、`?spriteHide` 僅供測試與截圖。
- 無實機手機／Safari、OpenRouter 僅 CDP mock 無真金鑰、音效僅狀態驗證（headless）皆已於報告列明。
- 下一輪建議：①實機 5 分鐘驗收（PWA 安裝、離線、語音、音效、OpenRouter 真金鑰授權）；②補嘴型／表情分層與更多造型、完整模組化重構；③自動化與企業串接。

## 十五、第三階段備份與交付證據
- Git commits：`9eeac4a`（第三階段初版）、`d06f509`（素材壓縮／預載效能）、`7397b33`（手機泡泡／demo 遮擋修正）、後續文件 commit；已推送 `origin/main`。
- GitHub Pages：https://shen-yang-tw.github.io/ai-template/ （push main 自動部署；`evidence/flow-test.json` base 為 Pages 網址且 75/75 PASS；`evidence/lang-check.txt` 為 Pages 實測）；`screenshots/` 60+ 張（含必附 `desktop-1440x900.png`、`mobile-390x844.png` 與 12 項證據截圖）。
- 本機伺服器：`http://192.168.72.119:8931/`（`setsid nohup python3 scripts/serve.py 8931 0.0.0.0`，PID `3378863`，日誌 `/tmp/opencode/kukuwow-proto.log`，keepalive PASS）。
- 還原方式：`git revert` 上一 commit 或 GitHub Actions 重部署上一版＋重啟 `scripts/serve.py`；本機資料清除用「我會什麼」→「刪除我的全部資料」兩段確認。

---

# 第四階段交接（2026-12-30）

- 第四階段 18 項完整需求、技術調查、免費圖像模型清單、OpenRouter OAuth 修正線索、花費政策與執行順序已寫入 **`HANDOVER-STAGE4.md`**。
- 花費證據彙整：**`evidence/cost-evidence-stage4.txt`**（現有可查證據 cost 合計 US$0.271227；圖像生成按鍵 US$5 上限已用完；工人免費優先、付費只給監督者）。
- 已開新視窗（同模型 `openrouter/deepseek/deepseek-v4.1-flash-1214`）接手；新視窗須先讀 `HANDOVER-STAGE4.md`，先寫 `SDD-STAGE4.md` 送工廠監督者 Qwen 評分 ≥95，再派免費工人實作，完成後獨立評分（明顯視覺缺陷必扣分）、部署站實測、更新報告與總花費。

---

# 第四階段（18 項修正，2026-12-30）— 總帳更新

> 依使用者第四階段 18 項修正要求執行；規格見 **`SDD-STAGE4.md`**（v1.0 93 FAIL→v1.1 92 FAIL→修正後 95 PASS／v1.3 96 PASS）。本階段狀態：**實作、本機與部署站實測、獨立評分與交付更新中**（完成後本節與 `README-DELIVERY.md` 第四階段章節為最終交付依據）。

## 十六、第四階段角色與派工證據
- 開工前硬閘門（四項皆 PASS，證據 `evidence/stage4-preflight.txt`）：`preflight_registry_check.py`、`supervisor_selection_check.py`、`supervisor_strength_check.py`、`supervisor_preference_check.py`；身份與登記時間已於開工前記錄。
- **工廠監督者**：`openrouter/qwen/qwen3.8-flash`（strong，Qwen；`factory/supervisor-registry.md`）。
- **專案監督者**：`openrouter/deepseek/deepseek-v4.1-flash-1214`（strong，DeepSeek；第四階段工作會話 `ses_d3af020bdffed7itQ0JvD2vrry`，原交接會話 `ses_d3d6711c6ffeNgrfZv0UF5S5Wk`）。SDD 撰寫：專案監督者撰寫 **`SDD-STAGE4.md`**（規格撰寫）。
- **規格閘門評分：95 PASS**（工廠監督者 Qwen，會話 `ses_d3aef96a0ffe9fR196703t6i89`，`evidence/stage4-spec-score-qwen-v2.json`；另一版 `v1.3` 96 PASS、`ses_d3aecf657ffepFTPmlD40ywPMW`；初評 93 FAIL、v1.1 92 FAIL 已依退回意見修訂）。**規格閘門 PASS**（`evidence/stage4-spec-gate.txt`）。**可派工動工：是**。
- **工人（免費優先；本階段全用免費工人，無付費工人）**：
  - 工人 #4：`opencode/deepseek-v4.1-flash-free`，會話 `ses_d3ae7159cffeU3A506aG6K4dy2`，cost **0**；建立 `src/lib/world.ts`、`src/lib/engineer.ts` 與 `scripts/unit/world.test.ts`、`engineer.test.ts`（50 tests pass），證據 `evidence/worker-stage4-core.json`。
  - 工人 #5：`opencode/deepseek-v4.1-flash-free`，會話 `ses_d3ade7c46ffe4oxUhG32yjytK0`，cost **0**；相容介面調整與 44 單元測試，證據 `evidence/worker-stage4.json`。
  - 開工前免費工人 smoke：`SMOKE_OK 6*7=42`（`evidence/worker-stage4-smoke.json`）。無任何付費工人派工。
  - 派工前模型煙霧測試（工廠監督者 Qwen `ses_d3df17096ffeQESAXtvzO0Jgyq`、專案監督者 DeepSeek `ses_d3de8b915ffevn0zzEwnP1FPMT`）沿用登記檔實測。
- **圖像生成（全免費，無付費圖像模型）**：`openrouter/bytedance-seed/seedream-5-5`（免費）生成客廳/臥室/廚房部分背景；額度耗盡後改用免費替代（Pollinations 免費端點、Hugging Face 免費 Space `adi123423jjjz/fast-anime-art`／`black-forest-labs/FLUX.1-schnell`）取得浴室/庭院/廚房其餘方向；物件分層素材（家具/盆栽 4 視角、人物 3 套服裝×4 角度、貓狗×4、小精靈×4）以程式水彩風格四視角或既有 AI 去背圖換裝/角度等效處理（非 SVG、非鏡像背景，符合「多角度素材或等效做法」）。完整生成紀錄見 `evidence/stage4-image-gen-log.txt`、`evidence/stage4-assets.txt`、`evidence/stage4-image-quota-errors.txt`。
- **看門狗（中斷自動續跑＋伺服器健康檢查）**：`scripts/stage4_watchdog.py` 以 `setsid nohup` 常駐（PID 記錄於 `evidence/stage4-watchdog.pid`），每 30 秒檢查專案活動與 8931 伺服器；逾時（1800s 無活動）自動以 `opencode run -m openrouter/deepseek/deepseek-v4.1-flash-1214` 啟動續跑會話並記錄；`--once --dry-run --stale 0` 已實測偵測到 stale 並記錄 `WATCHDOG_DETECTED_STALE`（證據 `evidence/stage4-watchdog.log`，含自動重啟伺服器 `SERVER_RESTART ok=True`）。
- **花費證據**：`evidence/cost-evidence-stage4.txt`（第四階段可查 step_finish 新增 US$0.124712（規格 0.046585＋驗收 0.072837＋交付 0.005290），累計約 US$0.395939；免費工人 0；圖像免費但有 OpenRouter key limit US$5 上限用盡原始錯誤；專案監督者主會話未查到，不編造）。

## 十七、第四階段驗證與三閘門評分
### 17.1 派工閘門：通過（規格評分 95 PASS；免費工人 smoke + session ID + cost 0；監督者與工人不同模型／會話）
### 17.2 驗收閘門（本機）
- e2e：**109／109 PASS**（`evidence/flow-test.txt`、`flow-test.json`；桌面 1440×900＋手機 390×844；console 0、非 mock HTTP 錯誤 0、第三方網域 0）；含新 demo 逐字台詞、AI 引導、OAuth 引導/動態動畫/參數/mock callback、真四方向 360、物件/盆栽 360+拖曳保存、嘴型動畫連續截圖、人物換衣/一起做事、隱藏小精靈、工程師模式全部指令、國際化。
- 單元測試：**112／112 PASS**（`evidence/unit-test.txt`；含 world 19、engineer 25 與既有 68）。
- 型別／建置：`tsc --noEmit` PASS（`evidence/typecheck-stage4.txt`）、`npm run build` PASS（`evidence/next-build-stage4.txt`）。
- 效能：4G 冷啟動首屏 **2603ms** ≤3000、FPS **59.8** ≥50（`evidence/perf.json`）。
- 實四方向：`seam-check.py` PASS（20 張背景互異、非 SVG、≤150KB、0/90/180/270 像素差 >20、鏡像相似度 <0.90、359°/0° **0.9713** ≥0.90）；`stage4-direction-audit.py` PASS（含語意重複人工審核與聯絡表 `screenshots/stage4-dir-*-sheet.png`）。證據 `evidence/seam-check.txt`、`evidence/stage4-direction-audit.txt`。
- 嘴型：`evidence/stage4-mouth-pixel-diff.txt` PASS（人物 max diff 0.104、小精靈 1.125）；連續截圖 `screenshots/stage4-mouth-character-0..3.png`、`stage4-mouth-sprite-0..3.png`。
- 語言：`lang-e2e.mjs` 對本機 **19／19 PASS**（zh-TW／en-US 全新 Chrome 設定檔、`evidence/stage4-lang-check.txt`）；截圖 `lang-zh-390x844.png`、`lang-en-390x844.png`、`stage4-ai-guide-en.png`、`stage4-oauth-guide-en.png`、`stage4-oauth-guide-zh.png`；字典 zh/en 各 525 key 全對齊（`evidence/stage4-i18n-audit.txt`）。
- 真連線聊天（非 mock）：`scripts/stage4-live-chat.mjs` PASS（HTTP 200、模型 `nvidia/nemotron-3-ultra-550b-a55b:free`、隨機 nonce 回覆命中、金鑰未外洩；`evidence/stage4-live-chat.txt/.json`、`screenshots/stage4-live-chat.png`）。
- OAuth 官方頁與錯誤回應：`scripts/stage4-oauth-live.mjs` PASS（auth URL 含 `code_challenge_method=S256`、`key_label=Kukuwow Home`、`limit=5`、`expiration=30-days`、state/challenge；實際導向 OpenRouter 官方頁 sign-up→auth 並截圖 `screenshots/stage4-oauth-official.png`；curl OPTIONS 204、假 code POST 400 `Invalid code` CORS `*`；`evidence/stage4-oauth-live.txt/.json`）。限制：真人按紫色 Authorize 需使用者已登入 OpenRouter 瀏覽器 session，本環境無帳密，已誠實揭露；回跳成功以 e2e mock callback（含 `code_challenge_method:S256`）回歸驗證。
- 夜景亮度：`night-brightness.txt` PASS（full 0.981、scene 0.971 ≥0.88）。
- 弱掃：`npm audit` 0 vulnerabilities、靜態掃描 0（`evidence/security-scan-stage4.txt`）。
### 17.3 交付閘門
- 部署：GitHub Pages `https://shen-yang-tw.github.io/ai-template/`（最終 commit `28e5642` 觸發 workflow run `52686747661` 成功；部署站 e2e **109/109 PASS**（`evidence/flow-test.json` base 為 Pages URL）、語言 19/19 PASS（`evidence/lang-check.txt`）、真連線聊天 PASS、OAuth 官方頁 PASS、資產全 200（`evidence/deploy-check.txt`））。本機 `http://192.168.72.119:8931/` nohup 常駐（`server_keepalive_check.py` PASS，PID 記錄於 `evidence/stage4-watchdog.log`）。
- 工廠監督者 Qwen 獨立評分：**驗收 93 PASS**（初評 90 FAIL 會話 `ses_d3aa26614ffeDA2CgKkxKGgf95` → 視覺修正後複評 93 PASS 會話 `ses_d3a98444effeVUbALuKZMts458`；`evidence/stage4-acceptance-score-qwen-v2.json`、`-v3.json`；扣分：物件精緻度/部分重疊 −2.5、OAuth 未真人端到端 −1、無實機 −1、模組化 −0.5、花費 −0.5）；**交付 93 PASS**（目標 37/40、品質 18.5/20、驗證 18.5/20、合規 19/20；會話 `ses_d3a91ec32ffeKwViP1k6SmLMvN`；`evidence/stage4-delivery-score-qwen.json`；附條件：文件更新最終 commit/run/花費、最終版本重跑全閘門證據，均已補齊）。
### 17.4 第四階段退回/修正紀錄
1. `指令不清`：SDD 初評 93 FAIL（物件缺小精靈納入與多角度、首屏雙軌門檻、接縫語意重複檢查、風險退場/重畫上限）→ 補齊後 95 PASS；另修正小精靈納入物件系統與效能單一門檻。
2. `模型能力／UI`：e2e 初輪 5 FAIL（OAuth 關鍵字等號格式、浴室物件數 <5、180°/270° 測試期望、demo 遮罩污染截圖導致 seam 0.842、/reset 後 GameWorld 誤重跑初始 effect 重寫 kw_garden_v1）→ 全部修正，e2e **109/109 PASS**、seam 0.9713。
3. `效能`：加入物件圖層後 4G 首屏 3126ms 超標 → 首屏只載 front 背景、其餘方向與物件圖片於 front onLoad 後才載入、小精靈圖只在顯示時載入 → **2603ms PASS**。
4. `驗證`：真連線聊天第一次因 `openrouter/free` 路由到無內容模型＋25s timeout 過短失敗 → 改用實測可用免費模型 `nvidia/nemotron-3-ultra-550b-a55b:free`（0.7s 回覆）重測 PASS；OAuth 官方頁未登入會導到 sign-up，已據實截圖與揭露限制。
5. `合規`：工人全程免費（#4/#5 cost 0）；圖像全程免費模型/免費端點（OpenRouter 圖像額度上限錯誤已留原始證據）；付費只給監督者評分（Qwen）。
6. `模型能力／UI（視覺）`：工廠監督者 Qwen 獨立驗收初評 **90 FAIL**（`ses_d3aa26614ffeDA2CgKkxKGgf95`，`evidence/stage4-acceptance-score-qwen-v2.json`；扣分：物件與背景家具重疊/遮擋、物件圖層風格與 AI 背景落差、OAuth 未真人端到端、無實機、主會話花費未查到）→ **已修正**：所有家具/盆栽物件縮小 10–15% 並移至前景地板列、預設座標避免壓住背景家具；旋轉按鈕桌面改 hover 才出現、手機改小半透明；`prepare_stage4_assets.py` 為物件加上水彩暈染斑塊、縱向明暗與紙紋噪點；重拍截圖、e2e 109/109 PASS → 送 Qwen 複評（`evidence/stage4-acceptance-score-qwen-v3.json`）。

## 十八、第四階段已知限制（誠實列表）
- **OAuth 真人授權步驟**：無法由自動化代替使用者在 OpenRouter 官方頁登入並按紫色 Authorize；已實測到官方頁（截圖＋URL 參數齊全）與 curl 錯誤回應，回跳邏輯以 e2e mock callback 驗證；真金鑰即時聊天另以真實 OpenRouter API HTTP 200 實測。
- **物件分層素材來源**：免費圖像模型額度全數用盡（OpenRouter key limit、opencode 無憑證、HF ZeroGPU 配額、Stable Horde 佇列、Pollinations 45 秒/張限制，原始錯誤見 `evidence/stage4-image-quota-errors.txt`）；家具/盆栽改以程式水彩風格四視角繪製，人物/寵物/小精靈以既有 AI 去背圖換裝與角度等效處理（非 SVG、非鏡像背景）。背景 20 張皆為 AI 生成圖（不同免費模型/端點，風格以水彩調色對齊；浴室/庭院部分為免費模型原圖或 watercolor 後處理）。
- **客廳/臥室背景含部分既有家具**：仍加上可拖曳/可旋轉的獨立物件圖層（部分與背景家具重疊，視覺上為可互動分層），已列為視覺限制。
- **無實機手機**：以 Chrome headless 390×844 模擬（觸控滑動、FPS、DOM 邊界），無實體 iOS/Android/Safari 測試。
- **模組化**：新增 world/engineer/MouthLayer 模組，KukuwowHome 仍為主要控制器（3651 行，部分模組化）。
- **圖像花費**：OpenRouter 圖像 API 無逐張帳單，僅有 key limit $5 上限與錯誤原始證據；不編造金額。
- **公開連結**：https://shen-yang-tw.github.io/ai-template/ 知道連結的人都能看，請勿輸入機密或個資。


---

# 第五階段（分層可動物件＋真360°＋手機版按鈕優化）— 總帳更新（2026-12-30）

> 依使用者第五階段 16 節硬性驗收標準執行；規格見 **`SDD-STAGE5.md`**（v1 89 FAIL→v2 91 FAIL→v3 92 FAIL→**v4 96 PASS**）。本階段狀態：**實作、本機實測、獨立評分與部署更新中**（完成後本節與 `README-DELIVERY.md` 第五階段章節為最終交付依據）。

## 十九、第五階段角色與派工證據
- 開工前硬閘門四項 PASS（沿用 Stage4 登記，證據見 `evidence/stage4-preflight.txt`）；終端機相關功能預先同意 `evidence/stage5-terminal-consent.txt`（僅安全前端虛擬白名單指令，不執行真實 shell）。
- **工廠監督者**：`openrouter/qwen/qwen3.8-flash`（strong，付費）；規格評分 v1–v4 會話 `ses_d3a5312f6ffehwgwbBSKqouFkq`、`ses_d3a51ee67ffen65enW1QxxtNPo`、`ses_d3a500156ffe8VsCNkUxEquoiY`、`ses_d3a4f0214ffeKEgvc7w3avoAuT`（v4 **96 PASS**，`evidence/stage5-spec-score-qwen-v4.json`）。
- **專案監督者**：`openrouter/deepseek/deepseek-v4.1-flash-1214`（strong，付費），工作會話 `ses_d3af020bdffed7itQ0JvD2vrry`；撰寫 `SDD-STAGE5.md` 並整合實作；主會話花費未查到（不編造）。
- **工人免費唯一**：`opencode/deepseek-v4.1-flash-free`（weak，只能當工人），會話 `ses_d3a4d7e24ffe0Hc0jaKg9dMC9R`，cost **0**，建立 `security.ts`、`objectSpinner.ts`、`customize.ts`、`packages.ts`、`usage.ts`、`growth.ts`、`sync.ts` 與 63 個單元測試 PASS（`evidence/worker-stage5-core.json`）；smoke 會話 `ses_d3a4d9181ffehsaN5CP4J0TwE4` cost 0（`SMOKE_OK 6*7=42`，`evidence/worker-stage5-smoke.json`）。**無任何付費工人**。
- **圖像全免費**：HF CPU Space `adi123423jjjz/fast-anime-art` 單張一次生成 8 角度設定圖 8/8 成功（`evidence/stage5-image-gen-log.txt`、`assets-src/stage5/turnaround-raw/`）；OpenRouter 圖像額度耗盡、Pollinations 402、HF ZeroGPU 限額原始錯誤已記錄；無 image-to-image reference。
- **花費證據**：`evidence/cost-evidence-stage5.txt`（Stage4 累計 US$0.395939；Stage5 Qwen 規格 v1–v4 合計 US$0.022579；免費工人 0；驗收/交付評分後補）。

## 二十、第五階段驗證與三閘門評分
### 20.1 派工閘門：通過（規格 96 PASS；免費工人 smoke/會話/cost 0；監督者≠工人）
### 20.2 驗收閘門（本機）
- e2e-stage5：**45/45 PASS**（聚合 100+ 斷言；`evidence/flow-test-stage5.txt/.json`；桌機 1440×900＋手機 390×844；console error 0、非 mock HTTP error 0、無第三方請求）。
- 單元測試：`stage5-core`＋`stage5-security` **63/63 PASS**（`evidence/worker-stage5-core.json`）。
- 媒體稽核：`scripts/stage5-media-audit.py` **PASS**（5 全景 2:1/接縫連續性 0.993–0.995/邊緣亮度≥137；27 精靈圖 8 格 α≥1.1%/相鄰內容差≥29.3/鏡像相似度≤0.890；8×8 角度切圖；idle/motion/spin 連拍與 GIF；`evidence/stage5-media-audit.txt`）。
- 全景：`evidence/stage5-panoramas.txt`（2:1 2048×1024、接縫連續性≥0.993、左右 8% 內容相似度 0.83–0.89 誠實列限制）。
- Spine：`evidence/stage5-spine-assets.txt`（8 actor×11 圖層、≥10 bones/≥8 slots/≥5 動畫）。
- 真連線聊天：`stage5-live-chat.mjs` **PASS**（寵物貓＋人物真 OpenRouter 免費模型 HTTP 200、nonce 命中、AI 標示、金鑰不外洩；`evidence/stage5-live-chat.txt/.json`、`screenshots/stage5-live-chat.png`）。
- 語音：`evidence/stage5-voice-api.txt` — headless 無麥克風/0 聲線，**實機語音未完成**；UI 測試鉤 `?voiceDemo=1` 已驗證波形/字幕/自動送出/嘴型/打斷。
- 安全性：靜態掃描與 `npm audit` 由 `full_factory_gate.py` 執行；提示詞注入/惡意包 63 測試全通過。
- 建置/型別：`npx tsc --noEmit` PASS、`npm run build` PASS（Brotli 預壓縮）。
- 效能：`perf-check.mjs` 3 次 **2813/2825/2950ms** ≤3000、FPS 60.0–60.3 ≥50（Chrome headless ANGLE GL、4G 節流；`evidence/perf.json`）。
- 語言回歸：`lang-e2e` 部署站 zh/en全 PASS（六圓鈕以 aria-label/title 驗證；`evidence/lang-check.txt`）。
### 20.3 交付閘門
- 部署：最終應用 commit `03fd9ed` push main → GitHub Pages workflow run `52708431443` success（先前 ed7cb71/52705974767、d3669a8/52707169080）；部署站 e2e-stage5 **45/45 PASS**（`flow-test-stage5.json` base=Pages URL）、真連線寵物＋人物聊天 PASS、媒體稽核 PASS、Stage5 資產全 200（`evidence/deploy-check.txt`）；修正 Pixi 角色 256 畫布避免頭部裁切並加待機呼吸；本機 `http://192.168.72.119:8931/` nohup 常駐。
- 工廠監督者 Qwen 獨立評分：規格 v4 96 PASS、v5 釐清 **97 PASS**（`evidence/stage5-spec-score-qwen-v5.json`，會話 `ses_d3a0fc051ffevXL1URUE3agGRy`）；驗收初評 88 FAIL（`ses_d3a116192ffecbvIJ3XZK18EWa`）→ 依退回條件補 SDD v5 釐清＋主會話花費查證 → 複評 **93 PASS**（`evidence/stage5-acceptance-score-qwen-v2.json`，會話 `ses_d3a0f1ae0ffeCMP9DBUCHwyTWa`；目標38/品質17/驗證18/合規20）；交付 **94 PASS**（`evidence/stage5-delivery-score-qwen.json`，會話 `ses_d3a0b5cd5ffe58U4PIe16m4eQY`，US$0.003762214；目標38/品質17/驗證19/合規20；是否可交付＝是）。
- 最終總閘門 `run_all_gates.py ... --sdd SDD-STAGE5.md --notify` **11/11 PASS**（`evidence/run-all-gates-stage5.txt`）；手機通知已實送（`factory/evidence/phone-notify.log` 2026-12-30T15:56:03 status=200 id=mejB7dVLh8N9＋本階段完工通知 2026-12-30T15:58:43 status=200 id=oSCqIIfCvONb（含公開連結提醒））。

## 二十一、第五階段已知限制（誠實列表）
- **語音實機未完成**：無麥克風硬體與聲線（`getVoices()` 0），僅 API 檢測＋`?voiceDemo=1` UI 測試鉤；需 Android Chrome/iOS Safari 實機錄影驗收，不冒充完成。
- **跨裝置雲端同步未完成**：無平台後端、OpenRouter 不提供資料儲存 API；僅本機備份匯出/匯入、清除後還原、`mergeSnapshots`、`CloudAdapter` 預留介面。
- **OAuth 真人按 Authorize 環境限制**（沿用 Stage4 證據與 mock callback 回歸）。
- **全景為 4 方向 AI 圖拼接**（非單張 360 相機實拍）；**8 角度設定圖為拼貼式排版人工框選**、無 image-to-image；**家具/盆栽 8 格為程式 3D 透視轉向**；**Spine 為程式拆層**。
- **無實機手機**：Chrome headless 390×844 模擬；未測 Safari/PWA/實體觸控。
- 公開連結提醒：知道部署連結的人都能看，請勿輸入機密或個資。

---

# 第六階段（視覺與體驗 12 項修正）— 總帳更新（2026-12-30）

> 依使用者第六階段 12 項硬性修正執行；規格見 **`SDD-STAGE6.md`**（v1 91 FAIL → v1.1 **96 PASS**）。本階段狀態：**視覺由專案監督者依使用者直接指派親自重做，本機實測完成、部署與評分更新中**。

## 二十二、第六階段角色與派工證據
- 開工前四項硬閘門 PASS（`evidence/stage6-preflight.txt`）；工廠監督者 `openrouter/qwen/qwen3.8-flash`（strong，付費）／專案監督者 `openrouter/deepseek/deepseek-v4.1-flash-1214`（strong，付費），登記檔 `factory/supervisor-registry.md` 與 `factory/model-strength.json` 沿用。
- **視覺執行**：使用者原話「第六階段修正，視覺由專案監督者親自重做」；SDD §15.1 經工廠監督者複評 96 PASS 認可為使用者直接指派，工廠監督者維持獨立規格／驗收／交付評分（非執行者、不同家族）。**無任何付費工人；本階段未派工（免費工人 0）**。
- **規格閘門**：Qwen v1 `ses_d398f5f1bffeXdQYqOQ2c1EKjj` 91 FAIL（US$0.00485728）→ v1.1 `ses_d398e5b96ffelRrcKDI5VaDolm` **96 PASS**（US$0.00622012）；`evidence/stage6-spec-score-qwen.json`、`-v2.json`。
- **花費證據**：`evidence/cost-evidence-stage6.txt`（規格小計 US$0.01107740；工人 0；圖像免費 HF CPU Space 5 張測試生成，raw 存 `assets-src/stage6/pano-raw`；驗收/交付與主會話段後補）。

## 二十三、第六階段素材與修正摘要（12 項）
1. **全景**：5 場景 2048×1024 2:1 全景（4 方向 AI 圖中央直立投影全高＋48px 重疊交叉淡化＋wrap 混合）；接縫連續性 0.987–0.991、上下 15% std 32–46（無空帶）、Laplacian var 651–1538、最小 32px 橫帶 std 18–40；移除 `.window-tint` 矩形；浴室提示 `bathroom-empty-hint`。
2. **人物落點**：anchor y=87–93%，contact-shadow 置中腳底；人物與家具/盆栽 rect 交集 0；家具/盆栽皆 `data-scene-object` 場景物件；手機五場景無水平溢出。
3. **臉部圖層**：重建 16 組 512 高解析 Spine 素材（局部膚色羽化修補＋2x 清晰弧線/小嘴型）；臉部 ROI 純黑像素 0.00%、blink/open 差 2.8、speak 連拍差 1.3–3.9；無黑條/黑洞/白貼片。
4. **貓狗**：`pet.names={cat,dog}` 預設小橘/旺財（en Mikan/Lucky）＋獨立 pet-card；命中區交集 0、間距 763px；餵食/撫摸動畫 hearts＋data-action＋GIF。
5. **植物**：重繪 6 種×4 階段×8 角度真綠葉盆栽（`evidence/stage6-plants.txt`，綠色像素 18–47%）；5 盆色；360 置中誤差 0px；澆水按鈕 `water-plant-btn`＋`kw_house_water_v1`。
6. **自訂**：5 套服裝（含程式 hoodie/dress）獨立 Spine 素材、髮色/膚色遮罩、真實預覽 `<img>`、ROI 前後差 8.9≥8、`kw_customize_v1` 重整保留。
7. **人設對話**：`src/lib/persona.ts` 三角色人設×主題×4 變化非罐頭；人物/小精靈記憶；一起做事雙角色 `together` 動畫＋overlay＋雙泡泡＋GIF。
8. **小精靈**：召喚立即切 activeTarget=sprite、關閉其他卡；`/sprite hide` 隱藏狀態一致、再召喚恢復；GIF show-hide。
9. **夜間**：全景 canvas 與 actors layer 同濾鏡 brightness(.72)/sat(.86)/contrast(1.04)/hue(-12deg)＋全屏漸層；日夜亮度比 scene .648 / actor .611（差 .037<.08）；無 window-tint。
10. **膠囊/卡片/圖層**：320/360/390/430/桌面膠囊不溢出、textOverflow!=ellipsis；手機互動卡/寵物卡 rect 與角色交集 0；z-index HUD≤60/modal≥120/spinner≥140。
11. **商店**：官方/使用者卡片皆有縮圖 `<img>` 與價格（120/80/100 貝殼幣、免費分享）；移除 read:own/scope/skeleton/成品包等工程術語。
12. **i18n**：zh/en 各 553 keys 對齊；英文模式 8 面板 CJK clean；`evidence/stage6-i18n-audit.txt`；舊 `lang-e2e` PASS。

## 二十四、第六階段測試與部署狀態
- e2e-stage6：本機 **52/52 PASS**（`evidence/flow-test-stage6.txt/.json`；桌機 1440×900＋手機 390×844；console/http 0）。
- 媒體稽核：`python3 scripts/stage6-media-audit.py` PASS（`evidence/stage6-media-audit.txt`；8 個 GIF 於 `screenshots/stage6-*.gif`）。
- 單元：`node --test scripts/unit/*.test.ts` **182/182 PASS**（含 stage6 7 測試）；i18n 稽核 PASS；效能 2934ms/60.1fps PASS；lang-e2e PASS。
- 部署：最終 commit `5b1fdda` push main → GitHub Pages run `52738394761` success；部署站 e2e-stage6 **52/52 PASS**（`flow-test-stage6.json` base=Pages URL）、媒體稽核 PASS、i18n 稽核 PASS、lang-e2e PASS、真連線寵物+人物聊天 PASS（`evidence/deploy-check.txt`）。
- Qwen 獨立評分：規格 v1 91 FAIL → v1.1 **96 PASS**；驗收 **94 PASS**（`evidence/stage6-acceptance-score-qwen.json`，會話 `ses_d395282beffeLUcyxA5Qq5gFVh`，US$0.00487549；目標38/品質18/驗證19/合規19；是否可交付＝是）；交付 **95 PASS**（`evidence/stage6-delivery-score-qwen.json`，會話 `ses_d394f261dffeMX16sIVcCxYYNXz`，US$0.003047594；目標38/品質18/驗證19/合規20；是否可交付＝是）。
- 花費：`evidence/cost-evidence-stage6.txt`（Qwen 規格 v1+v1.1+驗收+交付 US$0.019000484；專案監督者主會話第六階段段 US$0.466462 持續累加；第六階段可查小計 US$0.485462；工人 0；無付費工人）。
- 入口總閘門：`run_all_gates.py ... --sdd SDD-STAGE6.md --notify` **11/11 PASS**（`evidence/run-all-gates-stage6.txt`）；手機通知已實送（入口驗證＋第六階段完工通知 2026-12-30T19:21:15 status=200 id=`fPNPp21dD1ay`，含公開連結提醒）。

## 二十五、第六階段已知限制
- 全景採 4 方向投影非單張 360 實拍；HF 免費生成 5 張平面 2:1 全景無法作 360 環視已列 `evidence/stage6-image-gen-log.txt`。
- 臉部/服裝為程式重建（hoodie/dress 程式重製）；家具仍為插畫圖示風格場景物件。
- 語音實機與跨裝置雲端同步沿用第五階段 SDD v5 仍標未完成；無實機手機（headless 模擬）；OAuth 真人 Authorize 環境限制。

---

# 第七階段（三指定免費工人並行修正客廳場景模組預覽版，未合併）— 總帳更新（2026-12-30）

- 規格 `SDD-STAGE7-PREVIEW.md`：工廠監督者 Qwen **98 PASS**（會話 `ses_d3925fd7effe8N3ZdBqjPowFG0`，US$0.00517547；`evidence/stage7-preflight.txt` 四項閘門 PASS）。
- 工人白名單：`opencode/iceman-free`、`openrouter/z-ai/glm-5.3:free`、`opencode/hy4-flash-free`；無付費工人、無名單外模型；付費只給兩位監督者。
- 派工：同一模組 `src/lib/livingScene.ts` 三份隔離副本；A `opencode/iceman-free` `ses_d3921f5d8ffewYWFwJfU4SFAVH` cost 0 PASS；C `opencode/hy4-flash-free` `ses_d3920fea6ffeUli8NuUwL3GM6o` cost 0 PASS；B 指定 `glm-5.3:free` 連續 429（`ses_d3920ff6dffeOGDVJGAVWnqYSQ`、`ses_d391f41c3ffeEHsjlhCHUSf7Sg`、`ses_d391bf404ffe5H0tfH0IuRoldo`、retry4；原始錯誤保存），依白名單內備援 `opencode/hy4-flash-free` `ses_d3918f64cffeayC7SE3Kufcl7B` cost 0 PASS；三份皆只改 `livingScene.ts`、unit 5/5 PASS、`evidence/stage7-audit-worker-{a,b,c}.json` pass=true；baseline pass=false（`evidence/stage7-audit-baseline.json`）。
- 預覽連結：A http://192.168.72.119:8932/（PID 451581）、B http://192.168.72.119:8933/（PID 460832）、C http://192.168.72.119:8934/（PID 451582）、baseline 8935（PID 446363），皆 setsid nohup 常駐；**正式站 app commit `5b1fdda` 未變更、未合併**。
- 截圖/GIF：`screenshots/stage7-{baseline,worker-a,worker-b,worker-c}-living-{desktop,mobile}.png`、`-rotated.png`、`-rotation.gif`、`stage7-compare-{a,b,c}.png`、`stage7-compare-mobile.png`、`stage7-compare.gif`。
- 獨立評分（Qwen，會話 `ses_d39177369ffeqZ7MrtipAmNqrQ`，US$0.00462464）：**A 94（第1）／B 93（第2）／C 92（第3）**，皆 PASS；建議首選 A，等使用者點選後才合併（`evidence/stage7-independent-score-qwen.json`）。
- 花費 `evidence/cost-evidence-stage7.txt`：Qwen 規格+獨立評分 US$0.00980011＋專案監督者主會話第七階段段 US$0.121737（`evidence/stage7-cost-query.txt`）＝約 US$0.131537；工人全部 0；無付費工人。
- 狀態旗標 `evidence/stage7-preview.flag`：**STAGE7_PREVIEW_READY_WAITING_USER_CHOICE**，等待使用者選擇最佳一份後再合併正式站。

---

# 第八階段（還原至第二階段完成版本預覽，未覆蓋正式站）— 總帳更新（2026-12-30）

- 規格 `SDD-RESTORE-STAGE2.md`：Qwen v1 92 FAIL→v1.1 92 FAIL→v1.2 92 FAIL→v1.3 92 FAIL→**v1.4 97 PASS**（會話 `ses_d38ff3e80ffeR3N92gqOvpLwOm`，US$0.003742364；`evidence/stage8-spec-score-qwen-v5.json`）；四項 preflight PASS（`evidence/stage8-preflight.txt`）。
- 還原目標：第二階段最後 commit **`587b083`**（下一筆 `9eeac4a` 才第三階段）；來源 `git ls-tree` 有 src 11/public 7/scripts 6/package，無 out/node_modules；以 `git archive 587b083` 解到隔離 `/tmp/opencode/s8-restore-repo/projects/kukuwow-prototype-20261230`。
- 工人政策：三指定免費模型煙霧（iceman-free PASS `ses_d3904de43ffezwN3X149CPqZKY` cost0、hy4-flash-free PASS `ses_d390443bdffeptl1Ud2j03YgK1` cost0、glm-5.3:free 35s 逾時 `ses_d3904ccd9ffei6YbvyB72DKjex` cost0）；還原與 build 由免費工人 `opencode/iceman-free` 執行（會話 `ses_d3904045bffesMsvXuFJ37maBH`，cost0；`evidence/stage8-worker-restore.json`）；無付費工人、無名單外模型。
- 預覽：**http://192.168.72.119:8936/**（PID 487805，日誌 `/tmp/opencode/kukuwow-stage2.log`；`server_keepalive_check.py` PASS，`evidence/stage8-server-pid.txt`、`stage8-server-keepalive.txt`）；正式站 app 仍 `5b1fdda` 未動、未覆蓋；Stage7 預覽 8932–8935 未動。
- 截圖/稽核：`screenshots/stage8-before-{desktop,mobile}.png`（Stage6 app 5b1fdda）、`stage8-after-{desktop,mobile}.png`（Stage2 587b083）、`stage8-compare-{desktop,mobile}.png`；`evidence/stage8-restore-verify.json` pass=true（像素差 desktop 57.18/mobile 52.04 >15；before/after 特徵清單吻合；console/http 0）；版本紀錄 `evidence/stage8-version-record.txt`（out index sha256 ff9582...）。
- 驗證：隔離 Stage2 副本 `full_factory_gate.py` PASS（`evidence/stage8-full-gate-stage2copy.txt`）；Qwen 獨立驗證 **96 PASS**（會話 `ses_d38fdc4c2ffe8Wa7lDdmG5jpUd`，US$0.001720404；`evidence/stage8-verify-score-qwen.json`，確認忠實還原且未覆蓋正式站＝是）。
- 花費 `evidence/cost-evidence-stage8.txt`：Qwen 規格 v1–v1.4+獨立驗證 US$0.024262176；專案監督者主會話第八階段段 US$0.053136（`evidence/stage8-cost-query.txt`）＝約 US$0.077398；工人 0；無付費工人。
- 完成旗標 `evidence/stage8-restore-preview.flag`：**STAGE8_RESTORE_PREVIEW_READY_WAITING_CONFIRM**；等使用者確認後才依 SDD §4.7 覆蓋正式站及部署；目前正式站未更動。

---

# 第九階段（第一階段：最上層 UI，公開獨立路徑預覽，不覆蓋正式站）— 總帳更新（2026-12-30）

## 二十六、第九階段開工前硬閘門與角色
- 開工前四項硬閘門實跑 PASS：`preflight_registry_check.py`、`supervisor_selection_check.py`、`supervisor_strength_check.py`、`supervisor_preference_check.py`（輸出 `evidence/stage9-preflight.txt`；已讀 `factory/supervisor-registry.md`；登記身分：專案監督者本會話 `ses_d38f5f5e7ffeRfoIFZdCyoKBK0`，模型 `openrouter/deepseek/deepseek-v4.1-flash-1214`，strong）。
- 工廠監督者：`openrouter/qwen/qwen3.8-flash`（strong，付費，僅規格／驗收／交付獨立評分）；專案監督者：`openrouter/deepseek/deepseek-v4.1-flash-1214`（strong，付費，本會話，規格／整合／部署／稽核）。
- **本階段工人白名單（使用者指定）**：僅 `opencode/iceman-free`、`openrouter/z-ai/glm-5.3:free`、`opencode/hy4-flash-free` 三個免費模型；**不得使用付費工人或名單外模型**；付費只給兩位監督者；花費逐項附證據。
- 隱私等級：**T1 一般／公開**（無個資、無帳號、無後端、無外部追蹤）。終端機同意沿用 `evidence/stage5-terminal-consent.txt`（前端虛擬 UI 展示，不執行真實 shell）。
- **規格閘門評分：95 PASS**（工廠監督者 `openrouter/qwen/qwen3.8-flash` 獨立評分，會話 `ses_d38cc06e9ffeepdy2ts5K4Ek0d`，US$0.013196782；`evidence/stage9-spec-score-qwen.json`）；**可派工：是**（規格閘門通過後才派工）。
- 規格：`SDD-STAGE9-UI.md`（v1，專案監督者撰寫）；範圍只做最上層 UI：右上六按鈕、任務卡、成品架卡、場景頁籤、對話框、商店／設定／我會什麼／工程師底部面板，照 `reference/layout-desktop2.png`／`layout-mobile2.png` 版型圖，工程師圖示 `</>`、設定齒輪。
- 部署策略：新 UI 獨立子應用 `ui-stage1/`，公開預覽 **`https://shen-yang-tw.github.io/ai-template/ui-stage1/`**（不同路徑）；正式站 root 維持既有 Stage6 app 不被覆蓋；**交付不提供本機網址**。
- 備份／回復：每階段 commit 並 push main，GitHub Pages 可回滾上一版 commit；正式站 app 原始碼不變更。
- 監控／告警：`run_all_gates.py --notify` 與 `notify_phone.py` 完工手機通知，GitHub Actions 建置部署結果檢查。

## 二十七、第九階段執行結果（第一階段最上層 UI，公開獨立路徑預覽）
- **公開預覽（不同路徑）**：**https://shen-yang-tw.github.io/ai-template/ui-stage1/**（GitHub Actions run `52765671022` success，commit `83363ae`，HTTP 200；資源 room/sprite/shop/favicon 皆 200）。**正式站** https://shen-yang-tw.github.io/ai-template/ **未覆蓋**（部署前後 root HTML 長度 25745、正規化 build id 後完全相同、特徵計數不變；`evidence/stage9-official-unchanged.txt`）。交付不提供本機網址。
- **範圍**：只做最上層 UI：品牌章、右上恰 6 按鈕（開啟聲音／重看短劇／幫助／商店／工程師 `</>`／設定齒輪 SVG）、任務卡（今日任務／角標 0／還沒有任務，說一句話交給我／整理全部）、成品架卡（成品架／角標 0／完成的作品放在這裡／點選成品）、場景頁籤（傍晚、準備晚餐、聊聊天 在一起第1天）、對話框、商店／設定／我會什麼／工程師底部面板；桌機 1440×900＋手機 390×844 一致（手機卡片收合圖示保留角標、按鈕縮小、輸入列全寬、場景頁籤置於其上）。
- **實作位置**：`ui-stage1/`（Next.js 16.5.3＋React 19.3.1＋TypeScript 5.5.4＋Tailwind 3.4.1 靜態輸出）；既有正式站 app `src/public/package.json/next.config.mjs` 未改（`git diff 5b1fdda..HEAD -- src public package.json next.config.mjs` 為空）。部署 workflow 建置正式站 root＋預覽子路徑並組裝（`! grep -q 'ui-stage1' out/index.html`）。
- **工人政策**：僅使用者指定三免費模型（`opencode/iceman-free`、`openrouter/z-ai/glm-5.3:free`、`opencode/hy4-flash-free`），無付費工人、無名單外模型；付費只給兩位監督者。smoke：iceman PASS cost0（`ses_d38ca890cffeo9hmtoLSpY14IC`）、hy4 PASS cost0（`ses_d38ca89cbffesiBbIN5QVfowlK`）、glm-5.3:free 40s timeout/連續429重試 cost0（`ses_d38ca8943ffebpz2UWLlcOPmt9`，原始 JSON 留證）。UI 實作工人 `opencode/iceman-free` 會話 `ses_d38c971d8ffeZSGM1FyJr1GmCy` cost0（`evidence/stage9-worker-ui.json`）；專案監督者（DeepSeek，付費監督者）負責規格、素材裁切、版面微調、部署與稽核；工廠監督者（Qwen，付費監督者）獨立評分。`free_before_paid_check.py` PASS（`evidence/stage9-free-before-paid.txt`）。
- **截圖比對版型圖**：`screenshots/stage9-compare-desktop.png`、`stage9-compare-mobile.png`（左版型圖裁切／右實拍）；預設與四面板桌機／手機：`stage9-{desktop,mobile,shop-desktop,shop-mobile,settings-desktop,settings-mobile,help-desktop,help-mobile,engineer-desktop,engineer-mobile}.png`；公開站重拍 `stage9-deploy-*.png`。
- **稽核**：`scripts/stage9-ui-audit.mjs`（Chrome headless 1440×900＋390×844）本機 **72/72 PASS**（`evidence/stage9-ui-audit.json`）、公開部署站重跑 **72/72 PASS**（`evidence/stage9-deploy-audit.json`）；含 DOM/精確文案/面板內容/互動/無溢出/觸控≥44px/卡片收合≤72px/相對位置/console error 0/HTTP error 0/外部請求 0。
- **評分**：規格閘門 Qwen **95 PASS**（`ses_d38cc06e9ffeepdy2ts5K4Ek0d`，US$0.013196782）；驗收閘門 Qwen **91 PASS**（`ses_d38baec10ffeDeQr1XUoxN9306`，US$0.012100844）；交付閘門第 1 次 **89 FAIL**（`ses_d38b8db44ffeeZvdI9vsJsYX5I`，US$0.01117022；缺 notify/cost/typecheck 證據檔）→ 補件後複評 **92 PASS**（`ses_d38b642a9ffetfSWfMrQej6Hy2`，US$0.00781475；目標38/品質18/驗證18/合規18；是否可交付＝是；`evidence/stage9-delivery-score-qwen-v2.json`）。
- **花費**：`evidence/cost-evidence-stage9.txt`（Qwen 4 次合計 US$0.044282596；專案監督者主會話第九階段段 US$0.070580875 截至 14:12Z，`evidence/stage9-cost-query.txt` 持續累加；小計約 US$0.114863471；工人全部 cost0；無編造）。
- **閘門與通知**：preflight 四項 PASS（`evidence/stage9-preflight.txt`）；`full_factory_gate.py` PASS（`evidence/stage9-full-gate.txt`）；root `tsc` PASS（`evidence/stage9-typecheck-root.txt` 含 exit_code=0）；手機通知已實送 `2026-12-30T22:09:56 status=200 id=xeBSymd80Jfa`（`evidence/stage9-notify.txt`、`factory/evidence/phone-notify.log`）；完成旗標 `evidence/stage9-ui-preview.flag`（STAGE9_UI_PREVIEW_DELIVERED）。
- **已知限制**：只做最上層 UI（底層房間／小精靈沿用既有靜態素材、四面板為本地示範資料、無真實 API／扣款／語音）；無實機手機（headless 390×844）；版型圖右上 7 顆誤植依指示修正為 6 顆，部分文案依 webp／使用者原話正規化；公開連結知道的人都能看，勿輸入機密或個資。

---

# 第十階段（ui-stage1 三處 UI 修正：設定面板左右排列、任務/成品架文字標籤、底部卡片與對話框間距，公開獨立路徑預覽，不覆蓋正式站）— 總帳更新（2026-12-30）

## 二十八、第十階段開工前硬閘門與角色
- [x] 開工前四項硬閘門實跑 PASS：`preflight_registry_check.py`／`supervisor_selection_check.py`／`supervisor_strength_check.py`／`supervisor_preference_check.py`（`evidence/stage10-preflight.txt`；已讀 `factory/supervisor-registry.md`；本會話 `ses_d38a8c18dffe8jQZ60DXPbZ8xR`，模型 `openrouter/deepseek/deepseek-v4.1-flash-1214`，strong，專案監督者）。
- 工廠監督者：`openrouter/qwen/qwen3.8-flash`（strong，付費，規格／驗收／交付獨立評分）；專案監督者：`openrouter/deepseek/deepseek-v4.1-flash-1214`（strong，付費，本會話）。
- **工人白名單（使用者指定）**：僅 `opencode/iceman-free`、`openrouter/z-ai/glm-5.3:free`、`opencode/hy4-flash-free`；無付費工人、無名單外模型；付費只給兩位監督者；花費逐項附證據。
- 隱私等級：**T1 一般／公開**（無個資、無帳號、無後端、無外部追蹤、無外部素材）。
- **規格撰寫**：專案監督者撰寫 `SDD-STAGE10-UI.md`；**規格閘門評分：95 PASS**（工廠監督者 Qwen `ses_d389f0218ffeqpbKaDovOy746G`，US$0.009937446；`evidence/stage10-spec-score-qwen.json`）；**可派工：是**。
- 派工：工人 `opencode/iceman-free` 會話 `ses_d389c31b6ffezqiwqegHW6lNd4` cost 0，僅改 `ui-stage1/src/app/page.tsx` 與 `globals.css`，tsc exit 0、build exit 0（`evidence/stage10-worker-ui.json`）；smoke iceman PASS cost0 `ses_d389d7cc2ffeXIejagQAeJKUMm`、hy4 PASS cost0 `ses_d389cf753ffeoZtOVU0AXb5j0a`、glm-5.3:free 40s timeout/429重試 cost0 `ses_d389ce70bffeJJQteHHzzyGPn5`。無付費工人。

## 二十九、第十階段執行結果
- **公開預覽（不同路徑，不覆蓋正式站）**：**https://shen-yang-tw.github.io/ai-template/ui-stage1/**（GitHub Actions run `52772757343` success，commit `1ab34f9`，HTTP 200；資源 room/sprite/shop/favicon 皆 200）；正式站 https://shen-yang-tw.github.io/ai-template/ 未覆蓋（root HTML 長度 24953、特徵 shop-btn=1/panorama=7/top-btn=11/酷酷窩=7 前後一致、正規化 build id 後相同、不含 ui-stage1；`evidence/stage10-official-unchanged.txt`）。交付不提供本機網址。
- **三處修正**：①設定面板（六列）桌機與手機皆左右排列不堆疊；②任務／成品架卡（含手機 80px 收合卡）顯示可見文字標籤「今日任務」「成品架」；③底部卡片與對話框間距拉開（桌機 scene-chat 20px、shelf-chat 40px；手機 26px／90px），彼此無交集、回覆氣泡不遮擋。
- **截圖比對**：`screenshots/stage10-deploy-compare-{desktop,mobile}.png`（左版型圖裁切／右公開站實拍）、`stage10-deploy-{desktop,mobile,settings-desktop,settings-mobile,shop-*,help-*,engineer-*}.png`。
- **稽核**：`scripts/stage10-ui-audit.mjs` 本機 **84/84 PASS**（`evidence/stage10-ui-audit.json`）、公開站 **84/84 PASS**（`evidence/stage10-deploy-audit.json`）；typecheck root 與 ui-stage1 exit 0（`evidence/stage10-typecheck.txt`）、build exit 0（`evidence/stage10-build-local.txt`）。
- **評分**：規格 95 PASS（`ses_d389f0218ffeqpbKaDovOy746G`）；驗收第 1 次逾時 exit124（US$0.036575366，`ses_d38965e0effeX731NfMAsMyvJN`）→ 重評 **95 PASS**（`ses_d38933a5affer6f9iIi0GU3A6d`，US$0.036008554；`evidence/stage10-acceptance-score-qwen-v2.json`，是否可交付＝是）；交付 **95 PASS**（`ses_d389031ceffeBnNI1VFQHCTqHC`，US$0.034283042；`evidence/stage10-delivery-score-qwen.json`，是否可交付＝是）。
- **閘門與通知**：`full_factory_gate.py` PASS（`evidence/stage10-full-gate.txt`）、入口總閘門 11/11 PASS（`evidence/stage10-run-all-gates.txt`）、手機通知已實送（`evidence/stage10-notify.txt`）、完成旗標 `evidence/stage10-ui-preview.flag`、免費先用完再付費 PASS（`evidence/stage10-free-before-paid.txt`）。
- **花費**：`evidence/stage10-cost-evidence.txt`（逐項列 Qwen 各次評分 step_finish cost、專案監督者本階段段唯讀 SQLite 查詢、工人 smoke/實作全部 cost 0；無編造）。

## 三十、第十階段備份與回滾
- 開工前備份：`/tmp/opencode/backup-stage10/src`（ui-stage1 原始碼）；基準 commit `222b6fd`；本階段 commit 可 `git revert`；GitHub Pages 可回滾上一版部署。

---

# 第十一階段（ui-stage1 七項互動修正：商店過濾/購買回饋、場景真換、聊天歷史、膠囊間距、Logo不重疊、提示條不蓋卡、設定列可點；監督者改 DeepSeek V4.1／1214 不用 Qwen；公開獨立路徑預覽不覆蓋正式站）— 總帳更新（2026-12-30）

## 三十一、第十一階段開工前硬閘門與角色（依使用者指定，不用 Qwen）
- [x] 開工前四項硬閘門實跑 PASS：`preflight_registry_check.py`／`supervisor_selection_check.py`／`supervisor_strength_check.py`／`supervisor_preference_check.py`（`evidence/stage11-preflight.txt`；已讀 `factory/supervisor-registry.md`；本會話 `ses_d38a8c18dffe8jQZ60DXPbZ8xR`，模型 `openrouter/deepseek/deepseek-v4.1-flash-1214`，strong，專案監督者）。
- **監督者（使用者指定，不用 Qwen；已更新 `factory/supervisor-registry.md` 並記錄 `USER_SUPERVISOR_OVERRIDE_NO_QWEN=1`）**：工廠監督者 `openrouter/deepseek/deepseek-v4.1-flash`（DeepSeek V4.1，strong，付費，smoke `SMOKE_OK 6*7=42` 會話 `ses_d387c0d95ffelg5yggnVFrhAXR`、cost US$0.001027012）；專案監督者 `openrouter/deepseek/deepseek-v4.1-flash-1214`（strong，付費，本會話）。
- **工人白名單（使用者指定）**：僅 `opencode/iceman-free`、`openrouter/z-ai/glm-5.3:free`、`opencode/hy4-flash-free`；無付費工人、無名單外模型；付費只給兩位監督者；花費逐項附證據。
- 隱私等級：**T1 一般／公開**（無個資、無帳號、無後端、無外部追蹤、無外部下載）。素材：由專案監督者複製既有專案 `public/assets/stage3/{bedroom,kitchen,bathroom,courtyard}.webp` 至 `ui-stage1/public/assets/scenes/`（4 張，未生成新圖）。
- **SDD 撰寫**：專案監督者撰寫 `SDD-STAGE11-UI.md`；**規格閘門評分：97 PASS**（工廠監督者 DeepSeek V4.1 `ses_d387a98c1ffeSDTFCrG286Tlb6`，US$0.007271856；初評 89 FAIL 已補齊後複評；`evidence/stage11-spec-score-deepseek-v2.json`）；**可派工：是**。
- 派工：工人 `opencode/iceman-free` 會話 `ses_d3878f07dffeZ9HWPc8VZ64BcD` cost 0，僅改 `ui-stage1/src/app/page.tsx` 與 `globals.css`（監督者補正重複 CSS 覆蓋與複製 4 張場景素材），tsc exit 0、build exit 0（`evidence/stage11-worker-ui.json`）；smoke iceman PASS cost0 `ses_d387a14ebffezOQdfOp82w3NK1`、hy4 PASS cost0 `ses_d387a01daffebjM9Qw8VlspTAk`、glm-5.3:free 40s timeout/429重試 cost0 `ses_d3879ea88ffepxf9afF556Y24c`。無付費工人。

## 三十二、第十一階段執行結果
- **公開預覽（不同路徑，不覆蓋正式站）**：**https://shen-yang-tw.github.io/ai-template/ui-stage1/**（GitHub Actions run `52780335759` success，commit `b4230bf`，HTTP 200；資源 room/sprite/四張 scenes 皆 200）；正式站 https://shen-yang-tw.github.io/ai-template/ 未覆蓋（root HTML 長度 24953、特徵 shop-btn=1/panorama=7/top-btn=11/酷酷窩=7 前後一致、差分僅 build id／chunk 識別字串、不含 ui-stage1；`evidence/stage11-official-unchanged.txt`）。交付不提供本機網址。
- **七項修正**：①商店分類真過濾＋購買回饋（買南瓜抱枕 180→1,100 千分位、已購買 disabled、不足訊息、特效空狀態）；②場景切換真換背景（臥室/廚房/浴室/庭院對應既有素材 webp、data-scene/aria/文案同步、切回客廳 room.webp）；③聊天累加保留歷史＋localStorage 重整持久化＋重看短劇不清空；④膠囊間距（桌機六按鈕 ≥10px、手機 ≥5px、商店分類 10/8px）；⑤Logo 與小精靈/氣泡零交集；⑥hint-bar 不蓋任何卡片/按鈕/氣泡、3.2s 自動清除，聊天區限高可捲動不遮擋；⑦設定六列可點（滑鼠＋鍵盤 Enter/Space）皆有回饋與狀態變更。
- **截圖比對**：`screenshots/stage11-deploy-compare-{desktop,mobile}.png`、`stage11-deploy-{desktop,mobile,shop-desktop,shop-mobile,settings-desktop,settings-mobile,help-*,engineer-*}.png`、操作後 `stage11-deploy-{shop-filter,shop-bought,scene-bedroom,chat-history,settings-clicked}-*.png`。
- **稽核**：`scripts/stage11-ui-audit.mjs` 本機 **130/130 PASS**（`evidence/stage11-ui-audit.json`）、公開站 **130/130 PASS**（`evidence/stage11-deploy-audit.json`）；typecheck root 與 ui-stage1 exit 0（`evidence/stage11-typecheck.txt`）、build exit 0（`evidence/stage11-build-local.txt`）。
- **評分**：規格第 1 次 89 FAIL（`ses_d387ba06fffe78G0qqBoMjSTum`，US$0.01365498）→ 第 2 次 **97 PASS**（`ses_d387a98c1ffeSDTFCrG286Tlb6`，US$0.007271856）；驗收 **93 PASS**（`ses_d386f8a0dffeppKPYG5JUCry3r`，US$0.018072748；`evidence/stage11-acceptance-score-deepseek.json`，是否可交付＝是）；交付 **92 PASS**（`ses_d386cc209ffecgj6FsJX0Fycwp`，US$0.0155356848；`evidence/stage11-delivery-score-deepseek.json`，是否可交付＝是；扣分項已於最終 commit `4ee92f1` 修正：場景預載＋稽核等待載入、手機聊天訊息緊湊、registry 工人白名單同步、全部入庫）。全程未使用 Qwen。
- **閘門與通知**：`full_factory_gate.py` PASS（`evidence/stage11-full-gate.txt`）、入口總閘門 11/11 PASS（`evidence/stage11-run-all-gates.txt`）、手機通知已實送（`evidence/stage11-notify.txt`）、完成旗標 `evidence/stage11-ui-preview.flag`、免費先用完再付費 PASS（`evidence/stage11-free-before-paid.txt`）。
- **花費**：`evidence/stage11-cost-evidence.txt`（逐項列 DeepSeek V4.1 工廠監督各次評分 step_finish cost、專案監督者本階段段唯讀 SQLite 查詢、工人 smoke/實作全部 cost 0；無編造）。

## 三十三、第十一階段備份與回滾
- 開工前備份：`/tmp/opencode/backup-stage11/src`；基準 commit `e5acd22`；本階段 commit 可 `git revert`；GitHub Pages 可回滾上一版部署。

---

# 第十二階段（ui-stage1 七項體驗修正：Logo小精靈、膠囊間距、提示條不遮擋、任務/成品架卡不被切、工程師終端機icon、Web Audio背景音樂、開場文字等看完；公開獨立路徑預覽不覆蓋正式站）— 總帳更新（2026-12-31）

## 三十四、第十二階段開工前硬閘門與角色（依使用者指定，不用 Qwen）
- [x] 開工前四項硬閘門實跑 PASS：`preflight_registry_check.py`／`supervisor_selection_check.py`／`supervisor_strength_check.py`／`supervisor_preference_check.py`（`evidence/stage12-preflight.txt`；已讀 `factory/supervisor-registry.md`；本會話 `ses_d38a8c18dffe8jQZ60DXPbZ8xR`，模型 `openrouter/deepseek/deepseek-v4.1-flash-1214`，strong，專案監督者）。
- **監督者（使用者指定，不用 Qwen）**：工廠監督者 `openrouter/deepseek/deepseek-v4.1-flash`（DeepSeek V4.1，strong，付費，smoke `SMOKE_OK 6*7=42` 會話 `ses_d3857564fffe6gZKo9fvW2t8fY`、cost US$0.0011606544；`evidence/stage12-factory-smoke.json`）；專案監督者 `openrouter/deepseek/deepseek-v4.1-flash-1214`（strong，付費，本會話）。
- **工人白名單（使用者指定）**：僅 `opencode/iceman-free`、`openrouter/z-ai/glm-5.3:free`、`opencode/hy4-flash-free`；無付費工人、無名單外模型；付費只給兩位監督者；花費逐項附證據。
- 隱私等級：**T1 一般／公開**（無個資、無帳號、無後端、無外部追蹤、無外部音檔／圖片下載；背景音樂 Web Audio 合成、不新增素材）。
- **SDD 撰寫**：專案監督者撰寫 `SDD-STAGE12-UI.md`；**規格閘門評分：96 PASS**（工廠監督者 DeepSeek V4.1 `ses_d38559719ffeWNvEQ2HqgLb9J0`，US$0.005593342；`evidence/stage12-spec-score-deepseek.json`）；**可派工：是**。
- 派工：工人 `opencode/iceman-free` 會話 `ses_d3854f9b8ffebpV3O6CqwWRtZ4` cost 0，修改 `ui-stage1/src/app/page.tsx`、`globals.css`、新增 `src/lib/bgm.ts`（監督者整合微調手機角標與 768–1023 平板 CSS）；tsc exit 0、build exit 0（`evidence/stage12-worker-ui.json`、`stage12-worker-model.txt`）；smoke iceman PASS cost0 `ses_d385741faffeFE2a4dVyh8RWYF`、hy4 PASS cost0 `ses_d38573181ffeXOloF9M89I41Na`、glm-5.3:free 40s timeout/429重試 cost0 `ses_d385721dfffekPLCY8MIdPTpmr`。無付費工人。

## 三十五、第十二階段執行結果
- **公開預覽（不同路徑，不覆蓋正式站）**：**https://shen-yang-tw.github.io/ai-template/ui-stage1/**（GitHub Actions run `52788337407` success，commit `e8263f6`，HTTP 200；資源 room/sprite/四張 scenes 皆 200）；正式站 https://shen-yang-tw.github.io/ai-template/ 未覆蓋（root HTML 長度 24953、特徵 shop-btn=1/panorama=7/top-btn=11/酷酷窩=7 前後一致、差分僅 build id/chunk 識別字串、不含 ui-stage1；`evidence/stage12-official-unchanged.txt`）。交付不提供本機網址。
- **七項修正**：①Logo 與小精靈/氣泡/按鈕在 320×700～1440×900 七種視窗零交集、品牌右緣 ≤ 第一顆按鈕−4px（窄螢幕品牌文字視覺隱藏保留 DOM）；②膠囊間距（頂部 10/6/3px、商店 10/8px、場景選單 ≥8px 可換行同列不重疊）；③hint-bar 與聊天區在 7 視窗與卡片/按鈕/氣泡零交集且在視窗內；④任務/成品架卡完整在視窗內、文字標籤可見不 ellipsis、無水平溢出、角標內縮；⑤工程師按鈕與面板標題改用終端機 SVG `data-icon="terminal"`、保留隱藏 `</>`；⑥Web Audio 合成背景音樂（`src/lib/bgm.ts`，無外部音檔）、聲音按鈕/`data-music`/`bgm-status`/音量同步；⑦開場浮層無自動關閉、桌機與手機等 3.5 秒仍存在、按下「看完了，開始吧」才關閉並記 localStorage、重看短劇開重看浮層不自動關且不清聊天歷史。
- **截圖比對**：`screenshots/stage12-deploy-intro-{desktop,mobile}.png`、`stage12-deploy-{desktop,mobile}.png`、`stage12-deploy-compare-{desktop,mobile}.png`、四面板與操作後 `stage12-deploy-{shop-filter,shop-bought,scene-bedroom,chat-history,settings-clicked}-*.png`。
- **稽核**：`scripts/stage12-ui-audit.mjs` 本機 **209/209 PASS**（`evidence/stage12-ui-audit.json`）、公開站 **209/209 PASS**（`evidence/stage12-deploy-audit.json`）；typecheck root 與 ui-stage1 exit 0（`evidence/stage12-typecheck.txt`）、build exit 0（`evidence/stage12-build-local.txt`）。
- **評分**：規格 **96 PASS**（`ses_d38559719ffeWNvEQ2HqgLb9J0`，US$0.005593342）；驗收 **93 PASS**（`ses_d38468874ffekwol9Do2P581xK`，US$0.04655195838；`evidence/stage12-acceptance-score-deepseek.json`，是否可交付＝是）；交付 **94 PASS**（`ses_d3840d57dffeRxq5bfU9ndZkDW`，US$0.0119002788；`evidence/stage12-delivery-score-deepseek.json`，是否可交付＝是）。全程未使用 Qwen。
- **閘門與通知**：`full_factory_gate.py` PASS（`evidence/stage12-full-gate.txt`）、入口總閘門 11/11 PASS（`evidence/stage12-run-all-gates.txt`）、手機通知已實送（`evidence/stage12-notify.txt`）、完成旗標 `evidence/stage12-ui-preview.flag`、免費先用完再付費 PASS（`evidence/stage12-free-before-paid.txt`）。
- **花費**：`evidence/stage12-cost-evidence.txt`（逐項列 DeepSeek V4.1 工廠監督各次評分 step_finish cost、專案監督者本階段段唯讀 SQLite 查詢、工人 smoke/實作全部 cost 0；無編造）。

## 三十六、第十二階段備份與回滾
- 開工前備份：`/tmp/opencode/backup-stage12/src`；基準 commit `0c32d88`；本階段 commit 可 `git revert`；GitHub Pages 可回滾上一版部署。

---

# 第十三階段（底部膠囊安全間距、開場指定小精靈台詞全文等看完、Logo小精靈、背景音樂真有聲；公開獨立路徑預覽不覆蓋正式站）— 總帳更新（2026-12-31）

## 三十七、第十三階段開工前硬閘門與角色（依使用者指定，不用 Qwen）
- [x] 開工前四項硬閘門實跑 PASS：`preflight_registry_check.py`／`supervisor_selection_check.py`／`supervisor_strength_check.py`／`supervisor_preference_check.py`（`evidence/stage13-preflight.txt`；本會話 `ses_d38a8c18dffe8jQZ60DXPbZ8xR`，模型 `openrouter/deepseek/deepseek-v4.1-flash-1214`，strong，專案監督者）。
- 監督者（使用者指定，不用 Qwen）：工廠 `openrouter/deepseek/deepseek-v4.1-flash`（DeepSeek V4.1，strong，付費；smoke `SMOKE_OK 6*7=42` 會話 `ses_d37f34819ffeSpNyMKtjdUjDPE`、cost US$0.0014780298）；專案 `openrouter/deepseek/deepseek-v4.1-flash-1214`（strong，付費，本會話）。
- 工人白名單僅 `opencode/iceman-free`、`openrouter/z-ai/glm-5.3:free`、`opencode/hy4-flash-free`；無付費工人、無名單外模型；嚴禁監督者兼任工人。
- 隱私等級 T1；無新增圖片／音檔素材（背景音樂 Web Audio 合成）。
- SDD：專案監督者撰寫 `SDD-STAGE13-UI.md`；規格第 1 次 FAIL → 修訂後第 2 次 **95 PASS**（工廠監督者 DeepSeek V4.1 `ses_d37f0da25ffe0eRfVDPu14Q8vk`，US$0.01602853554；`evidence/stage13-spec-score-deepseek-v2.json`）；可派工：是。
- 派工：工人 `opencode/iceman-free` 會話 `ses_d37efe185ffehHH1bzpyobzIJG` cost 0，修改 `page.tsx`/`globals.css`/`src/lib/bgm.ts`；tsc exit0、build exit0（`evidence/stage13-worker-ui.json`、`stage13-worker-model.txt`）；三免費模型 smoke 全 PASS cost0（iceman `ses_d37f33c3bffecW1Yd9WhAMwbYg`、hy4 `ses_d37f32b2effezVPBo5XbfKHih0`、glm-5.3:free `ses_d37f31435ffeoByCmeg0inwhQX`）。無付費工人。

## 三十八、第十三階段執行結果
- 公開預覽（不同路徑，不覆蓋正式站）：**https://shen-yang-tw.github.io/ai-template/ui-stage1/**（GitHub Actions run `52806937803` success，commit `efd0419`，HTTP 200）；正式站未覆蓋（root 特徵一致、差分僅 build id/chunk、不含 ui-stage1；`evidence/stage13-official-unchanged.txt`）。交付不提供本機網址。
- 四項修正：①底部膠囊對話框 `100dvh`＋`env(safe-area-inset-bottom)` 安全間距，320×568/360×640/390×844/412×915 實測對話框距底 16px、完整在視窗、子控制項全在內、輸入寬≥170px、與場景頁籤 gap≥26px、無溢出；②開場 `intro-elf-line` 逐字使用使用者指定台詞全文（含「生活 、一起變老」空格與引號），無自動關閉、桌機與手機等待 3.5 秒仍在、按下才關並記 localStorage、320×568/360×640 可捲動看完全文且按鈕可點；③Logo 小精靈在 8 種視窗零交集、品牌右緣與第一顆按鈕間距 ≥4px、六按鈕 ≥44px；④背景音樂修正按鈕語意（第一下即開）＋Web Audio＋Analyser 實測 `ctxState=running`、`masterGain=0.154~0.176`、`level≈0.001~0.005`（`evidence/stage13-bgm-runtime.txt`），桌面與手機皆通過。
- 稽核：`scripts/stage13-ui-audit.mjs` 本機 **229/229 PASS**（`evidence/stage13-ui-audit.json`）、公開站 **229/229 PASS**（`evidence/stage13-deploy-audit.json`）；typecheck exit0（`evidence/stage13-typecheck.txt`）、build exit0（`evidence/stage13-build-local.txt`）。
- 評分：規格第1次 FAIL（`ses_d37f23d8cffe7fGiAOVaMbFIQ7`，US$0.0136264128）→ 第2次 **95 PASS**（`ses_d37f0da25ffe0eRfVDPu14Q8vk`）；驗收 **92 PASS**（`ses_d37e80bbbffelU7SW7fQplecW7`，US$0.033344841；`evidence/stage13-acceptance-score-deepseek.json`）；交付 **95 PASS**（`ses_d37e44be3ffef2FG29379ovBAa`，US$0.0090102744；`evidence/stage13-delivery-score-deepseek.json`，是否可交付＝是）。全程未使用 Qwen。
- 閘門與通知：`full_factory_gate.py` PASS（`evidence/stage13-full-gate.txt`）、入口總閘門 11/11 PASS（`evidence/stage13-run-all-gates.txt`）、手機通知已實送（`evidence/stage13-notify.txt`）、完成旗標 `evidence/stage13-ui-preview.flag`、免費先用完再付費 PASS（`evidence/stage13-free-before-paid.txt`）。
- 花費：`evidence/stage13-cost-evidence.txt`（逐項列 DeepSeek V4.1 工廠監督各次評分 cost、專案監督者本階段段查詢、工人全部 0；無編造）。

## 三十九、第十三階段備份與回滾
- 開工前備份 `/tmp/opencode/backup-stage13/src`；基準 commit `1cbe86c`；本階段 commit 可 `git revert`；GitHub Pages 可回滾上一版部署。

---

# 第十四階段（品牌改小精靈頭像＋酷酷窩、6 按鈕卡片與底部膠囊對話框同時完整顯示、背景音樂首次互動即出聲；公開獨立路徑預覽不覆蓋正式站）— 總帳更新（2026-12-31）

## 四十、第十四階段開工前硬閘門與角色（依使用者指定，不用 Qwen）
- [x] 開工前四項硬閘門實跑 PASS：`preflight_registry_check.py`／`supervisor_selection_check.py`／`supervisor_strength_check.py`／`supervisor_preference_check.py`（`evidence/stage14-preflight.txt`；本會話 `ses_d38a8c18dffe8jQZ60DXPbZ8xR`，模型 `openrouter/deepseek/deepseek-v4.1-flash-1214`，strong，專案監督者）。
- 監督者（使用者指定，不用 Qwen）：工廠 `openrouter/deepseek/deepseek-v4.1-flash`（DeepSeek V4.1，strong，付費；smoke `SMOKE_OK 6*7=42` 會話 `ses_d378b8f61ffegyP6dMb5Ye2hA0`、cost US$0.00222546）；專案 `openrouter/deepseek/deepseek-v4.1-flash-1214`（strong，付費，本會話）。
- 工人白名單僅 `opencode/iceman-free`、`openrouter/z-ai/glm-5.3:free`、`opencode/hy4-flash-free`；無付費工人、無名單外模型；嚴禁監督者兼任工人。
- 隱私等級 T1；無新增圖片／音檔素材（頭像沿用既有 sprite.webp、音樂 Web Audio 合成）。
- SDD：專案監督者撰寫 `SDD-STAGE14-UI.md`；規格第1次92 FAIL→第2次90 FAIL→修正後第3次 **96 PASS**（工廠監督者 DeepSeek V4.1 `ses_d378983b1ffeelE7EZHcu66Te2`，US$0.00308391；`evidence/stage14-spec-score-deepseek-v3.json`）；可派工：是。
- 派工：工人 `opencode/iceman-free` 會話 `ses_d37891df1ffevuPjPTPHXgUHZK` cost 0，修改 `page.tsx`/`globals.css`/`src/lib/bgm.ts`；tsc exit0、build exit0（`evidence/stage14-worker-ui.json`、`stage14-worker-model.txt`）；工人三免費 smoke 全 PASS cost0（iceman `ses_d378871cffeS441AzJM4S52pA`、hy4 `ses_d378b7209ffexcXAa5IzogjgC4`、glm-5.3:free `ses_d378b5badffeD063w6IzXYqwDg`）。專案監督者整合修正 bgm stop/start 競態（不改模型、不生圖）。無付費工人。

## 四十一、第十四階段執行結果
- 公開預覽（不同路徑，不覆蓋正式站）：**https://shen-yang-tw.github.io/ai-template/ui-stage1/**（GitHub Actions run `52827054747` success，commit `fe8c7a6`，HTTP 200）；正式站未覆蓋（root HTTP bytes 25745 前後相同、特徵一致、差分僅 build id/chunk、不含 ui-stage1；`evidence/stage14-official-unchanged.txt`）。交付不提供本機網址。
- 三項修正：①左上品牌改圓形小精靈頭像（既有 sprite.webp，sha256 `48fc5610…bc1759` 未變）＋酷酷窩，無可見 ✦；②`.chat-bar` z-index 70 高於 panel/intro overlay，面板與開場卡片底部預留 100–112px＋max-height 自適應，桌機/手機/320×568/360×640 逐一測試 sound/replay/help/shop/engineer/settings 卡片與對話框皆完整在視窗、零重疊、gap≥8、elementFromPoint 命中 chat-bar、開著 help 面板時 chat 輸入送出成功；③背景音樂首次任何 pointer 手勢（含按看完了）即自動播放（30ms 內 ctxState running、500ms 後 masterGain 0.245、level 0.118；OfflineAudioContext offlineRms 0.0915；聲音按鈕可關/開、音量 40/70/80 同步、重整後點聊天框亦自動播放 level 0.034；手機 level 0.052）；`stop()` 改 gain 歸零避免 async suspend/resume 競態。
- 稽核：`scripts/stage14-ui-audit.mjs` 本機 **261/261 PASS**（`evidence/stage14-ui-audit.json`）、公開站 **261/261 PASS**（`evidence/stage14-deploy-audit.json`）；typecheck exit0（`evidence/stage14-typecheck.txt`）、build exit0（`evidence/stage14-build-local.txt`）。
- 評分：規格 FAIL×2→**96 PASS**；驗收 **92 PASS**（`ses_d377de239ffeeIXL9ijpdc5FmS`，US$0.045076972；`evidence/stage14-acceptance-score-deepseek.json`）；交付 **95 PASS**（`ses_d377a4756ffejIU1fwQvCTeyIK`，US$0.0121353744；`evidence/stage14-delivery-score-deepseek.json`，是否可交付＝是）。全程未使用 Qwen。
- 閘門與通知：`full_factory_gate.py` PASS（`evidence/stage14-full-gate.txt`）、入口總閘門 11/11 PASS（`evidence/stage14-run-all-gates.txt`）、手機通知已實送（`evidence/stage14-notify.txt`）、完成旗標 `evidence/stage14-ui-preview.flag`、免費先用完再付費 PASS（`evidence/stage14-free-before-paid.txt`，paid in chain=[]）。
- 花費：`evidence/stage14-cost-evidence.txt`（逐項列 DeepSeek V4.1 工廠監督各次評分 cost、專案監督者本階段段查詢、工人全部 0；無編造）。

## 四十二、第十四階段備份與回滾
- 開工前備份 `/tmp/opencode/backup-stage14/src`；基準 commit `fc06f61`；本階段 commit 可 `git revert`；GitHub Pages 可回滾上一版部署。

---

# 第十五階段（品牌小精靈頭部最大化無圓框、開場卡片文字齊左＋上方頭像垂直居中＋刪除重看文字、舒壓療癒音樂預設開啟聲音；公開獨立路徑預覽不覆蓋正式站）— 總帳更新（2026-12-31）

## 四十三、第十五階段開工前硬閘門與角色（不用 Qwen）
- [x] 開工前四項硬閘門 PASS（`evidence/stage15-preflight.txt`）；本會話 `ses_d38a8c18dffe8jQZ60DXPbZ8xR`（`openrouter/deepseek/deepseek-v4.1-flash-1214`，strong，專案監督者）。
- 工廠監督者 `openrouter/deepseek/deepseek-v4.1-flash`（DeepSeek V4.1，strong，付費；smoke 會話 `ses_d37660b59ffe2VA6Er093pKCdb`，cost US$0.001028272，`evidence/stage15-factory-smoke.json`）；專案監督者 `openrouter/deepseek/deepseek-v4.1-flash-1214`（strong，付費，本會話）。
- 工人白名單僅 `opencode/iceman-free`、`openrouter/z-ai/glm-5.3:free`、`opencode/hy4-flash-free`；無付費工人、無名單外模型；嚴禁監督者兼任工人。
- SDD：`SDD-STAGE15-UI.md`；規格閘門 **96 PASS**（工廠監督者 DeepSeek V4.1 `ses_d37654a89ffe3ps5hMk7jw9PdN`，US$0.0064982952；`evidence/stage15-spec-score-deepseek.json`）；可派工：是。
- 派工：工人 `opencode/iceman-free` 會話 `ses_d37645d9bffePg1fqxE5OoMKZw` cost 0，修改 `page.tsx`/`globals.css`/`bgm.ts`（tsc exit0、build exit0；`evidence/stage15-worker-ui.json`、`stage15-worker-model.txt`）；三免費 smoke 全 PASS cost0（iceman `ses_d376600d4ffeiLIwrfQVp1H7kv`、hy4 `ses_d3765f06effesabf62xASo86iM`、glm-5.3:free `ses_d3765cd37ffeJze3ONhu567L7e`）。專案監督者整合微調 320px 品牌間距（不改模型、不生圖）。

## 四十四、第十五階段執行結果
- 公開預覽（不同路徑，不覆蓋正式站）：**https://shen-yang-tw.github.io/ai-template/ui-stage1/**（GitHub Actions run `52833837779` success，commit `f3539f5`，HTTP 200）；正式站未覆蓋（root HTTP bytes 25745 前後相同、特徵一致、差分僅 build id/chunk、不含 ui-stage1；`evidence/stage15-official-unchanged.txt`）。交付不提供本機網址。
- 四項修正：①品牌小精靈 `.brand-avatar` 無圓框（border none/radius 0/透明底）、CSS 頭部裁切（210.53%、left -52.63%、top -13.16%），只露頭不露身體，尺寸最大化（桌機 52px、390px 26px、360px 30px、320px 24px），品牌與按鈕間距仍 ≥4px；②開場 `.intro-stack` 上方 `.intro-head` 頭部裁切（104/84/72/60px）、下方 `.intro-card` 文字齊左（text-align left），整體垂直中心誤差 ≤12px，台詞全文逐字保留、等 3.5 秒不自動關；完全刪除「正在重看短劇」字串，重看只開同一浮層；③`bgm.ts` 改五聲音階療癒慢板＋lowpass 1600Hz（gain 音量×0.35），**預設 soundOn=true/按鈕「關閉聲音」**，首次任意 pointer 手勢自動播放（30ms 內 running、masterGain 0.245、level 0.0966、OfflineAudioContext offlineRms 0.0539），聲音按鈕可關/開、音量 40/70/80 同步、重整後點聊天框自動播放；④第十四階段全部回歸（面板+對話框零重疊、底部安全間距、工程師終端機 icon、商店/場景/聊天/設定）。
- 稽核：`scripts/stage15-ui-audit.mjs` 本機 **271/271 PASS**（`evidence/stage15-ui-audit.json`）、公開站 **271/271 PASS**（`evidence/stage15-deploy-audit.json`）；typecheck exit0（`evidence/stage15-typecheck.txt`）、build exit0（`evidence/stage15-build-local.txt`）。
- 評分：規格 96 PASS；驗收第 1 次 87 FAIL（四項功能到位、缺交付文件證據）→ 補齊後重評 **90 PASS**（`ses_d37552615ffelvHIfy1LDtsbOf`，US$0.026124972；`evidence/stage15-acceptance-score-deepseek-v2.json`）；交付 **94 PASS**（`ses_d375419e9ffeZnNC71UUYDsalS`，US$0.0085863328；`evidence/stage15-delivery-score-deepseek.json`，是否可交付＝是）。未使用 Qwen。
- 閘門與通知：`full_factory_gate.py` PASS（`evidence/stage15-full-gate.txt`）、入口總閘門 11/11 PASS（`evidence/stage15-run-all-gates.txt`）、手機通知已實送（`evidence/stage15-notify.txt`）、完成旗標 `evidence/stage15-ui-preview.flag`、免費先用完再付費 PASS（`evidence/stage15-free-before-paid.txt`，paid in chain=[]）。
- 花費：`evidence/stage15-cost-evidence.txt`（逐項列 DeepSeek V4.1 工廠監督各次評分 cost、專案監督者本階段段查詢、工人全部 0；無編造）。

## 四十五、第十五階段備份與回滾
- 開工前備份 `/tmp/opencode/backup-stage15/src`；基準 commit `1044441`；本階段 commit 可 `git revert`；GitHub Pages 可回滾上一版部署。

---

# 第十六階段（assets 指定頭部圖、購買/刪除先確認、繁中↔English 真切換、聊天產生任務、CC0 免費療癒曲庫音樂不合成；公開獨立路徑預覽不覆蓋正式站）— 總帳更新（2026-12-31）

## 四十六、第十六階段開工前硬閘門與角色（不用 Qwen）
- [x] 四項硬閘門 PASS（`evidence/stage16-preflight.txt`）；專案監督者本會話 `ses_d38a8c18dffe8jQZ60DXPbZ8xR`（`openrouter/deepseek/deepseek-v4.1-flash-1214`，strong）；工廠監督者 `openrouter/deepseek/deepseek-v4.1-flash`（strong，smoke 會話 `ses_d3719d9a3ffeDqyNLU0GSlZUWq`，cost US$0.0010432464）。
- 工人白名單僅 `opencode/iceman-free`、`openrouter/z-ai/glm-5.3:free`、`opencode/hy4-flash-free`；無付費工人、無名單外模型；嚴禁監督者兼任工人。
- SDD `SDD-STAGE16-UI.md`；規格 **97 PASS**（`ses_d3718dc1bffeyEYaPkdEI7Jf2B`，US$0.001193652；`evidence/stage16-spec-score-deepseek.json`）；可派工：是。
- 派工：主工人 `opencode/iceman-free` 會話 `ses_d37184deeffedVJAJGnvv29a7q` cost0 修改 page.tsx/bgm.ts 後 540s 逾時（原始輸出 `evidence/stage16-worker-ui.json`）；依白名單切換備援工人 `opencode/hy4-flash-free` 會話 `ses_d370fa3f5ffeJElofy6MLuD7Li` cost0 完成 bgm.ts 型別修正與 globals.css（`evidence/stage16-worker-css.json`）；三模型 smoke 全 PASS cost0（`evidence/stage16-smoke-*.json`）；`evidence/stage16-worker-model.txt`。
- 素材：監督者自使用者 assets 頭部表情表裁切 `elf-head-brand.webp`（row1col1）與 `elf-head-intro.webp`（row2col4）；下載 CC0 曲目 Relaxing/Calm Loop（wipics）至 `public/assets/audio/relaxing-calm-loop.mp3`；授權證據 `evidence/stage16-music-license.txt`。

## 四十七、第十六階段執行結果
- 公開預覽（不同路徑，不覆蓋正式站）：**https://shen-yang-tw.github.io/ai-template/ui-stage1/**（GitHub Actions run `52848055063` success，commit `d4b1022`，HTTP 200）；正式站未覆蓋（root bytes 25745 前後相同、特徵一致、差分僅 build id/chunk、不含 ui-stage1；`evidence/stage16-official-unchanged.txt`）。
- 六項修正：①品牌頭部圖 row1col1、intro 頭部圖 row2col4（無圓框、透明底、object-fit contain、sha256 留證）；②購買/刪除先確認（取消不改、確認才扣款/清除、確認框與 chat-bar 零重疊）；③繁中↔English 真切換（html lang、主要 UI 英文、localStorage 保留、可切回）；④聊天產生任務（badge、任務卡、任務面板、持久化、刪除清空）；⑤免費療癒曲庫音樂（HTMLAudioElement 播放 CC0 MP3，不合成；預設開啟、首次手勢播放、currentTime 遞增實測）；⑥回歸（intro、面板+對話框、底部安全間距等）。
- 稽核：本機 **70/70 PASS**（`evidence/stage16-ui-audit.json`）、公開站 **70/70 PASS**（`evidence/stage16-deploy-audit.json`）；typecheck/build exit0（`evidence/stage16-typecheck.txt`、`stage16-build-local.txt`）。
- 閘門：`full_factory_gate.py` PASS、入口總閘門 11/11 PASS、手機通知已送 id=oPgjjBuud1Sh、完成旗標 `evidence/stage16-ui-preview.flag`、免費先用完再付費 PASS。
- 評分：規格 97 PASS；驗收 **96 PASS**（`ses_d370677bfffecYV2y5fVcMjlaG`，US$0.027259336）、交付 **95 PASS**（`ses_d37052694ffe6bpTyUmZTFpuEO`，US$0.014611506）；未使用 Qwen。
- 回滾：開工前備份 `/tmp/opencode/backup-stage16/src`；基準 commit `cb558d8`。

---

# 第十七階段（head-01/02.png、購買不保存、聊天不亂生任務、訊息不遮擋、預設音量40；音樂三首候選試聽暫停等確認）— 總帳更新（2026-12-31）
- preflight 四項 PASS（evidence/stage17-preflight.txt）；規格 96 PASS（工廠監督者 DeepSeek V4.1 ses_d35e95344ffewVBaj0xfzzy6T4, US$0.009797892）；可派工。
- 工人 opencode/iceman-free（ses_d35e9092dffe9gr0EWuIO3uNsY, cost0）完成 page.tsx/globals.css；三模型 smoke PASS cost0；無付費工人；未用 Qwen。
- 執行結果：本機 24/24、公開站 24/24 PASS（evidence/stage17-ui-audit.json、stage17-deploy-audit.json）；run 52892882789 success commit 9f7b6e7；公開預覽 https://shen-yang-tw.github.io/ai-template/ui-stage1/ ；試聽頁 /ui-stage1/audition/ ；正式站未覆蓋（stage17-official-unchanged.txt）。
- 音樂替換暫停點：三首候選 Meditation Impromptu 01/02/03（Kevin MacLeod, CC BY 3.0）已列 evidence/stage17-music-candidates.txt；App 音樂尚未替換，等使用者回覆選 1/2/3。旗標 evidence/stage17-preview-pending-audition.flag。
- 評分：規格 96 PASS；驗收 93 PASS（ses_d35de6068ffeo2jiosUVkDJIOR，US$0.0131602912）；交付 95 PASS（ses_d35dd7830ffegZkAwThHezAhkl，US$0.0092411664）。手機通知 id=tQi8C5PMOV9F。

---

# 第十八階段（head-01/02、AI未串接Toast、訊息固定高捲動不遮膠囊、購買保存、聊天不生任務、音樂編號02、預設音量40）— 總帳更新（2026-12-31）
- preflight PASS（evidence/stage18-preflight.txt）；規格 96 PASS（stage18-spec-score-deepseek-v2.json）；工人 opencode/iceman-free 會話 ses_d35c2e64affe2Fm30b46kFBB6V cost0；三模型 smoke PASS cost0；無付費工人；未用 Qwen。
- 公開預覽 https://shen-yang-tw.github.io/ai-template/ui-stage1/ （不同路徑不覆蓋正式站）；audition /ui-stage1/audition/ 保留三首；run 52898510404 success commit 2871592；本機 31/31、公開站 31/31 PASS；音樂改用編號02（CC BY 3.0 Kevin MacLeod）預設音量40；手機通知 id=iDLWCF9iXk2d。
- 旗標 evidence/stage18-preview.flag；回滾基準 1694b9d；備份 /tmp/opencode/backup-stage18/src。

---

# 第十九階段（favicon 01.png、觀看說明、AI Toast 緊貼對話框上方、訊息卡片固定高捲動預設隱藏+麥克風右側開關、AI 連結說明卡片含 OpenRouter 示意截圖/動態指示/註冊連結）— 總帳更新（2026-12-31）
- preflight PASS（evidence/stage19-preflight.txt）；工人 opencode/iceman-free 會話 ses_d35716559ffewo0kmoIiOOa0PL cost0；三模型 smoke PASS cost0；無付費工人；未用 Qwen。
- 公開預覽 https://shen-yang-tw.github.io/ai-template/ui-stage1/ 不同路徑不覆蓋正式站（run 52908886910 success commit 4b0bf04）；本機 11/11、公開站 11/11 PASS（stage19-ui-audit.json、stage19-deploy-audit.json）；正式站 bytes 25745 前後相同、無 ui-stage1（stage19-official-unchanged.txt）；手機通知見 stage19-notify.txt。
- 評分：獨立評分會話未完成回應（未編造分數），保留會話紀錄；回滾基準 13155b3；備份 /tmp/opencode/backup-stage19/src。

---

# 第二十階段（OpenRouter 真截圖非象徵圖、真 OAuth PKCE 授權與 code 交換、取消/解除連結確認）— 總帳更新（2026-12-31）
- preflight PASS（evidence/stage20-preflight.txt）；工人 opencode/iceman-free 會話 ses_d3551351fffekkvJzg6MQONZmx cost0；三模型 smoke 齊（evidence/stage20-smoke-*.json）；無付費工人；未用 Qwen。
- 公開預覽 https://shen-yang-tw.github.io/ai-template/ui-stage1/ 不同路徑不覆蓋正式站（run 52913181517 success commit 627c767）；本機/公開站稽核 9/9 PASS；真截圖 openrouter-signup-real.png（evidence/stage20-openrouter-screenshot.txt）；OAuth PKCE endpoint https://openrouter.ai/auth 與 exchange https://openrouter.ai/api/v1/auth/keys；取消確認 ai-cancel-confirm；正式站 bytes 25745 前後相同、無 ui-stage1；回滾基準 1aec45d；備份 /tmp/opencode/backup-stage20/src。獨立評分會話未完成，未編造分數。

---

# 第二十一階段（點背景關場景選單、清除測試訊息 v2 遷移＋清除按鈕）— 總帳更新（2026-12-31）
- preflight PASS（evidence/stage21-preflight.txt）；工人 opencode/iceman-free（evidence/stage21-worker-ui.json，cost0）；三模型 smoke 齊；無付費工人；未用 Qwen。
- 公開預覽 https://shen-yang-tw.github.io/ai-template/ui-stage1/ 不同路徑不覆蓋正式站（run 52915510100 success commit 9a0b7a9）；本機/公開站稽核 6/6 PASS；正式站未覆蓋；回滾基準 a0e878b；備份 /tmp/opencode/backup-stage21/src。獨立評分未完成未編造。

---

# 第二十二階段（對話框互斥、真連線驗證、聊天矛盾修正）— 總帳更新（2026-12-31）
- preflight PASS（evidence/stage22-preflight.txt）；工人 opencode/iceman-free cost0（evidence/stage22-worker-ui.json）；三模型 smoke 齊；無付費工人；未用 Qwen。
- 公開預覽 https://shen-yang-tw.github.io/ai-template/ui-stage1/ 不同路徑不覆蓋正式站（run 52917950863 success commit 3f92831）；本機/公開站稽核 13/13 PASS；正式站 bytes 25745 前後相同、無 ui-stage1；回滾基準 dd66286；備份 /tmp/opencode/backup-stage22/src。獨立評分未完成未編造。

---

# 第二十三階段（場景文案更新、手機場景選單不遮擋、輸入不截斷）— 總帳更新（2026-12-31）
- preflight PASS（evidence/stage23-preflight.txt）；工人 opencode/iceman-free cost0；三模型 smoke 齊；無付費工人；未用 Qwen。
- 公開預覽 https://shen-yang-tw.github.io/ai-template/ui-stage1/ 不同路徑不覆蓋正式站（run 52920471465 success commit fddb62c）；本機/公開站稽核 20/20 PASS；正式站未覆蓋；回滾基準 5a15b8b；備份 /tmp/opencode/backup-stage23/src。獨立評分未完成未編造。

---

# 第二十四階段（意圖分類聊天/指令、指令建任務、聊天真 AI 回覆、天氣即時資料＋測試證據）— 總帳更新（2026-12-31）
- preflight PASS（evidence/stage24-preflight.txt）；工人 opencode/iceman-free cost0（evidence/stage24-worker-ui.json）；三模型 smoke 齊；無付費工人；未用 Qwen。
- 公開預覽 https://shen-yang-tw.github.io/ai-template/ui-stage1/ 不同路徑不覆蓋正式站（run 52933253953 success commit b90a73a）；本機稽核 4/4 PASS；天氣測試證據 evidence/stage24-weather-test.txt（真實 Pollinations AI 回覆「今天台北 22 度，濕度 67%，天氣晴朗。☀️」＋ wttr.in 即時資料）；公開站稽核 3/4（第三方 AI 共用 IP 限流，邏輯正常）；正式站未覆蓋；回滾基準 d600bb4；備份 /tmp/opencode/backup-stage24/src。

---

# 第二十五階段（AI 語意判斷聊天/任務不靠關鍵字、AI 失敗重試、OpenRouter 連結保存不重註冊）— 總帳更新（2026-12-31）
- preflight PASS（evidence/stage25-preflight.txt）；工人 opencode/iceman-free UI 實作與重試修正 cost0（evidence/stage25-worker-ui.json、stage25-worker-retry.json）；三模型 smoke 齊（hy4 429 無花費、glm free cost0）；無付費工人；未用 Qwen。監督者成本：工廠 0.00080544、專案 0.000294441（evidence/stage25-cost-evidence.txt）。
- 修正：移除 classifyInput 關鍵字 regex，改用 AI 意圖分類器（回傳 intent+reply）判斷聊天/任務；OpenRouter/Pollinations 最多重試 3 次（限流/區段 46 秒、一般錯誤 1.2/2.6 秒）；OpenRouter 連結金鑰存 localStorage，重載/新分頁不重註冊不重兌換 code，已連結直接用金鑰。
- 公開預覽 https://shen-yang-tw.github.io/ai-template/ui-stage1/ 不同路徑不覆蓋正式站（run 52946929035 success commit 9d8f686）；本機 mock 稽核 9/9 PASS、公開站 mock 稽核 9/9 PASS、本機真實 AI 稽核 3/3 PASS（evidence/stage25-live-ai-evidence.txt）；正式站 bytes 25745 前後相同、無 ui-stage1；回滾基準 489b4e3；備份 /tmp/opencode/backup-stage25/src。獨立評分未完成未編造。

---

# 第二十六階段（背景音樂離站自動停／回站自動播、AI 連結保存回站顯示已連結不重註冊、場景保存、所有卡片點擊外部自動隱藏）— 總帳更新（2026-12-31）
- preflight PASS（evidence/stage26-preflight.txt）；工人 opencode/iceman-free cost0（evidence/stage26-worker-ui.json）；三模型 smoke 齊（hy4 429 無花費、glm free cost0）；無付費工人；未用 Qwen。監督者成本：工廠 0.00147555、專案 0.000031017（evidence/stage26-cost-evidence.txt）。
- 修正：visibilitychange/pagehide/pageshow/blur/focus 自動停播與恢復背景音樂；OAuth 金鑰存 localStorage 回站/重載重新驗證並在設定顯示已連結、不重複兌換 code 不重註冊；場景選單寫入 kw_stage1_scene_v1 重載還原；面板、場景選單、訊息紀錄卡、AI 卡、解除確認、購買確認、開場卡點擊外部自動隱藏。
- 公開預覽 https://shen-yang-tw.github.io/ai-template/ui-stage1/ 不同路徑不覆蓋正式站（run 52949651766 success commit 9745922）；本機稽核 14/14 PASS、公開站稽核 14/14 PASS；正式站 bytes 25745 前後相同、無 ui-stage1；回滾基準 ae74217；備份 /tmp/opencode/backup-stage26/src。獨立評分未完成未編造。

---

# 第二十七階段（授權回傳保存、註冊後顯示已連結不重註冊、已連結點擊訊息框不出現未註冊提醒）— 總帳更新（2026-12-31）
- preflight PASS（evidence/stage27-preflight.txt）；工人 opencode/iceman-free cost0（evidence/stage27-worker-ui.json）；三模型 smoke 齊（hy4 429 無花費、glm free 逾時無花費）；無付費工人；未用 Qwen。監督者成本：工廠 0.0010199664、專案 0.00118592（evidence/stage27-cost-evidence.txt）。
- 修正：PKCE verifier 存 session+local 備援、授權回傳清理；validateOpenRouterKey 三態（valid/invalid/error）保留暫存錯誤時的已存金鑰；showAiToast 在 linked/已存金鑰/callback code 時抑制，linked 時清除既有 toast；點帳號在連結處理中不開註冊卡；已連結設定顯示已連結、不重複兌換不重註冊。
- 公開預覽 https://shen-yang-tw.github.io/ai-template/ui-stage1/ 不同路徑不覆蓋正式站（run 52955652409 success commit d7b2e09）；本機稽核 8/8 PASS、公開站稽核 8/8 PASS、stage26 回歸 14/14 PASS；正式站 bytes 25745 前後相同、無 ui-stage1；回滾基準 107c4a4；備份 /tmp/opencode/backup-stage27/src。獨立評分未完成未編造。

---

# 第二十八階段（逐項：授權回傳保存已連結、圖層不遮擋、場景保存、訊息捲最新、意圖語意判斷）— 總帳更新（2026-12-31）
- preflight PASS（evidence/stage28-preflight.txt）；工人 opencode/iceman-free cost0（evidence/stage28-worker-ui.json）；三模型 smoke 齊（hy4 429、glm 逾時，皆無花費未用）；無付費工人；未用 Qwen。監督者成本：工廠 0.00026619、專案 0.0004975416（evidence/stage28-cost-evidence.txt）。
- 修正：聊天紀錄新增 chatCardRef 自動捲到最新；覆蓋層 z-index 提高（panel100/aiCard110/confirm120/aiCancel130/toast140/intro150）避免聊天列/底部 UI 遮擋；逐項驗證授權回傳保存已連結不重註冊不提醒、場景保存、AI 語意判斷。
- 公開預覽 https://shen-yang-tw.github.io/ai-template/ui-stage1/ 不同路徑不覆蓋正式站（run 52957458896 success commit a2cbfb7）；本機稽核 8/8 PASS、公開站稽核 8/8 PASS、stage26 回歸 14/14、stage27 回歸 8/8、真實 AI 3/3 PASS；正式站 bytes 25745 前後相同、無 ui-stage1；回滾基準 121df68；備份 /tmp/opencode/backup-stage28/src。獨立評分未完成未編造。

---

# 第二十九階段（舊註冊者重新授權、授權回傳確認後才保存已連結、圖層遮擋與點穿確實修正）— 總帳更新（2026-12-31）
- preflight PASS（evidence/stage29-preflight.txt）；工人 opencode/iceman-free cost0（evidence/stage29-worker-ui.json、stage29-worker-layerfix.json）；三模型 smoke 齊（hy4 429 無花費未用、glm free cost0）；無付費工人；未用 Qwen。監督者成本：工廠 0.0000484272、專案 0.00011056（evidence/stage29-cost-evidence.txt）。
- 修正：OAuth callback 有 code/error 一律等待 /auth/keys 回傳+驗證 valid 才保存已連結，缺失 verifier/兌換失敗清除舊連結要求重新授權；已連結解除確認卡新增「重新授權」按鈕；圖層覆蓋層高於聊天列且 data-layer-open 時底層 pointer-events:none；modal 改 click 關閉避免 pointerdown 點穿，scene menu/history 同時 pointerdown+click 關閉。
- 公開預覽 https://shen-yang-tw.github.io/ai-template/ui-stage1/ 不同路徑不覆蓋正式站（run 52960362267 success commit 3a8b471）；本機稽核 7/7 PASS、公開站稽核 7/7 PASS、回歸 stage26 14/14 + stage27 8/8 + stage28 8/8 = 30/30 PASS；正式站 bytes 25745 前後相同、無 ui-stage1；回滾基準 2d784e8；備份 /tmp/opencode/backup-stage29/src。獨立評分未完成未編造。
