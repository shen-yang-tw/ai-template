# HANDOVER-STATE — 酷酷窩動畫小樣原型 專案總帳

> 單一總帳存檔；每階段完成更新。本專案依《酷酷窩需求規劃最新版》「動畫先做小樣驗證」執行。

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

> 專案隔離：僅讀取使用者指定的 `projects/kukuwow/`（需求規劃與 6 張參考圖）作為依據；未參考或修改其他既有專案內容。

## 二、角色與派工證據（派工閘門必填）

| 項目 | 內容 | 證據 |
|---|---|---|
| 工廠監督者（登記檔） | `openrouter/qwen/qwen3.8-flash`（strong，Qwen；Gemini 免費 0% 不可用依偏好規則改用 Qwen） | `factory/supervisor-registry.md` |
| 專案監督者（登記檔／本會話） | `openrouter/deepseek/deepseek-v4.1-flash-1214`（strong，DeepSeek；本會話 `ses_d3d6711c6ffeNgrfZv0UF5S5Wk`） | `factory/supervisor-registry.md`、registry 偏好檢查 PASS |
| 工人（免費優先） | `opencode/deepseek-v4.1-flash-free`（weak 僅當工人，不當監督者） | 煙霧測試 `ses_d3d668a05ffe9Gs6pANRRkwXxA` → `SMOKE_OK 6*7=42`（成本 0.000664，途中 429 自動重試成功） |
| 工廠監督者實測 | `openrouter/qwen/qwen3.8-flash`：同會話 `ses_d3d6689ecffe5EvBh5S4X3cYtx` 回覆 `SMOKE_OK`；SDD 初評 `ses_d3d65ef05ffe5WBrnsMgsk80Gr`（90 FAIL）、複評 `ses_d3d65490effeM9T6uMl2CYezNb`（95 PASS） | `evidence/spec-score-qwen.json`、`evidence/spec-score-qwen-v1.1.json` |
| 工人派工子會話 | 待工人腳手架任務完成後填入（見下方「工人派工紀錄」） | `evidence/worker-scaffold.json` |
| 嚴禁兼任檢查 | 工廠監督者 Qwen ≠ 專案監督者 DeepSeek ≠ 工人 deepseek-free（不同模型／不同會話；監督者皆 strong） | 三者不同模型、不同會話 |

### 工人派工紀錄
- 派工任務：Next.js 14 專案骨架（package.json、tsconfig、next.config、Tailwind、layout/page/globals.css、postbuild 腳本），依 `SDD.md` 第 4 節。
- 工人模型：`opencode/deepseek-v4.1-flash-free`（免費優先，weak 僅工人）。
- 子會話 ID：待填入（`evidence/worker-scaffold.json`）。
- 煙霧測試：`SMOKE_OK 6*7=42`（`ses_d3d668a05ffe9Gs6pANRRkwXxA`）。
- 工人執行結果：待填入（完成後更新）。

## 三、專案規格與鎖死清單

| 項目 | 設定 |
|---|---|
| 隱私等級 | **T1 一般／公開**（無個資、無帳號、無後端；只用 localStorage 存語系與 demo 標記，不收集、不外傳） |
| 模型起手式 | 免費優先（T1）；本原型不呼叫真實模型 API，以本機任務流程呈現動畫 |
| 啟用 SDLC 模組 | 輕量級核心 M1–M6（需求分級、SDD、開發審查、測試驗收、弱掃、評分交付/CI-CD）＋前端技術棧、多語系、隱私、備份還原、監控告警（全廠閘門要求） |
| 前端技術棧 | **唯一來源：Next.js 14 + React 18 + TypeScript + Tailwind CSS**，`output: 'export'` 產生 `out/` 部署；postbuild 複製根 `index.html` 供閘門檢查 |
| 已鎖死項目 | 完整室內水彩動漫場景、立體發光 Q 版小精靈（參考圖 01）、角色（參考圖 06 畫風）、小精靈飛到正前方回應再飛回工作、手機可開、系統文字繁體中文優先＋英文、GitHub Pages 部署、nohup 本機伺服器、完工手機通知 |
| 美術依據 | `projects/kukuwow/01-hybrid-composite-room-and-elves.webp`（小精靈造型）、`projects/kukuwow/06-anime-watercolor-hybrid.jpg`（房間／人物畫風） |

## 四、規格與派工閘門

- SDD 撰寫：**專案監督者**依需求規劃撰寫 `SDD.md`（v1.0 → 依工廠監督者退回意見修正為 v1.1）。
- 規格閘門評分：**95 PASS**（門檻 ≥95；工廠監督者 `openrouter/qwen/qwen3.8-flash` 獨立複評，見 `evidence/spec-score-qwen-v1.1.json`；初評 90 FAIL 之扣分已修正）。
- 可派工：是（規格閘門通過後才派工）。
- 派工閘門：通過（監督／工人不同模型、會話 ID、煙霧測試、任務拆分與模組邊界已記錄）。

## 五、驗證、弱掃與三閘門評分表

### 5.1 派工閘門
- 任務拆分清晰（M-Scene／Character／Sprite／Task／Board／Shelf／Control／Model／Audio／I18n／Demo／A11y／Next／Deploy 模組介面與驗收見 SDD）✓
- 模組邊界明確（單一 Next.js 來源、靜態輸出、無後端）✓
- 隱私等級 T1 正確✓
- 監督模型 ≠ 工人模型、監督者皆 strong✓
- 會話 ID 與煙霧測試結果已記錄✓
- **結果：派工閘門通過**

### 5.2 驗收閘門
- 待工人交件後填入（實跑測試、弱掃、美術對照、零技術 30 秒檢查）。

### 5.3 交付閘門（評分 100 分制）
- 待交付後填入（工廠監督者獨立評分）。

### 5.4 退回重做紀錄
- SDD 初評 90 FAIL（工廠監督者）：扣分原因＝雙前端來源、screen 混合無備援、缺量測工具、缺通知與派工證據產生方式、Web Speech 降級含糊。分類：`指令不清`。修正為 SDD v1.1 後複評 95 PASS。

### 5.5 煙霧測試紀錄
```
工人：timeout 30 opencode run -m opencode/deepseek-v4.1-flash-free --format json "請只回覆 SMOKE_OK 6*7=42，不要讀寫檔案。"
→ 第一次 429 provider.free-limit 自動重試，第二次回覆 "SMOKE_OK 6*7=42"（session ses_d3d668a05ffe9Gs6pANRRkwXxA，cost 0.000664）
工廠監督者：timeout 30 opencode run -m openrouter/qwen/qwen3.8-flash --format json "..."
→ 回覆 "SMOKE_OK"（session ses_d3d6689ecffe5EvBh5S4X3cYtx，cost 0.001964）
```

## 六、各階段額度用量與預設值清單

| 階段 | 模型來源 | 額度／費用 | 預設值與理由 |
|---|---|---|---|
| 規格撰寫（專案監督者） | 本會話 `openrouter/deepseek/deepseek-v4.1-flash-1214` | 本會話內建（未查到即時費用） | 依需求規劃與參考圖直接採最佳預設，不逐條詢問 |
| 規格審查（工廠監督者） | `openrouter/qwen/qwen3.8-flash` | 初評 cost 0.00173；複評見 json | 依偏好規則（Gemini 免費 0% → Qwen） |
| 工人煙霧測試／骨架 | `opencode/deepseek-v4.1-flash-free` | 0.000664（煙霧） | 免費優先 |
| 美術素材 | 圖像生成工具（參考圖 01／06） | 未查到即時費用 | 生成 16:9 房間與小精靈素材；不合格重畫 |
| 部署 | GitHub Pages | 0 | DELIVERY 硬閘門 |
| 隱私等級 | T1 | — | 免費優先可用 |

## 七、備份與回復點

| 點 | 位置／狀態 | 說明 |
|---|---|---|
| 基準備份 | 見 `.backups/`（工廠既有備份機制） | 開工前未覆蓋任何既有檔案 |
| Git Commit | 待提交（`main` 分支） | 每階段完成提交並推送 `origin/main` |
| GitHub Pages | 待部署 | push 後由 `.github/workflows/deploy-pages.yml` 自動建置部署 |
| 回復方式 | `git revert` 上一 commit 或管理者一鍵 rollback GitHub Pages 上一版 | CI/CD 部署失敗不部署、回復上一穩定版 |
| 下一輪第一個具體動作 | 完成原型程式、實測、部署與交付報告 | — |

## 八、監控與告警
- 靜態原型無後端；瀏覽器 console 錯誤於 e2e 自動測試檢查；部署 workflow 失敗會擋下不部署。
- 工廠端依 `factory/QUOTA.md` 額度告警規則，額度用完或失敗以 ntfy 手機通知。

## 九、交付證據（交付後補齊）
- 部署連結：待補（GitHub Pages）
- 手機可開連結：待補（本機 nohup 伺服器＋GitHub Pages）
- 截圖：待補（桌機 1440×900、手機 390×844）
- 裁切／溢出／遮擋檢查：待補
- 獨立評分：待補（工廠監督者 `openrouter/qwen/qwen3.8-flash`）
- 入口總閘門 `run_all_gates.py`：待補
