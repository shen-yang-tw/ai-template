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
