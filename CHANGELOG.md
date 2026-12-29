# 變更紀錄

## 2026-12-29（factory v2.2.0 — 缺口修正：終端機同意預先處理與交接驗證成功才算完成）

- `factory/AUTOMATION.md`：新增「六、終端機同意預先處理」；凡涉及終端機（終端機指令執行）的任務，須在開工前預先取得同意（人工核准勾選並記錄），未同意前不得啟動終端機相關工作；高風險終端機操作依六大護欄第 3 條納入人確認。
- `factory/HANDOVER.md`：新增「完成定義」——任務／專案只有在交接驗證（總帳驗證：三閘門評分、弱掃、交付證據）通過才算完成。
- `factory/templates/HANDOVER-TEMPLATE.md`、`factory/DELIVERY.md`、`AGENTS.md`：完成定義同步補上「交接驗證成功才算完成」。
- `AGENTS.md`：資安紅線新增「終端機同意預先處理」原則。
- `projects/orange-cat-stars/HANDOVER-STATE.md`、`SDD.md`、`TDD.md`、`PROJECT-BRIEF.md`：同步記錄兩條流程規則與完成條件。
- 升級 `factory/VERSION` 至 `2.2.0`；`factory/FACTORY-README.md` 版本號同步。

## 2026-12-29（factory v2.1.0 — 額度耗盡自動換模 SOP 與故障分類修正）

- `factory/QUOTA.md`：補齊可執行的額度耗盡偵測特徵（HTTP `429`、`provider.free-limit`、`FreeUsageLimitError`、`retryAfterMs`、帳號額度 ≤ 15% 低額度預警）、四類故障分類處置（額度用完／逾時 `EXIT:124`／權限被拒 `denied_actions`／來源斷線）與 5 步強制自動切換流程（留證 → 查備援鏈 → 25 秒短煙霧測試 → 更新登記檔開新會話續跑 → 全軍覆沒才停工等待鬧鐘）。
- `factory/DISPATCH.md`、`AGENTS.md`：明訂 `supervisor-registry.md` 備援鏈不可留空、記錄 `agy usage` 查詢與 `denied_actions` 應變，並同步自動換模鐵律。
- `factory/supervisor-registry.md`：實測記錄 OpenCode 各免費模型 `429` 與可用狀態（`deepseek-v4.1-flash-free`／`big-pickle`／`mimo-v2.6-flash-free`／`nemotron-3.5-super-vl-free`／`hy4-flash-free` 皆為 429），實際完成專案監督者自動切換至 `opencode/flint-v1.1-free`、可用備援／工人切換至 `opencode/iceman-free`，並標註 Gemini Weekly Limit Remaining **13%** 低額度預警與 `ollama` 未安裝。
- `factory/FACTORY-README.md`、`factory/VERSION` 升至 `2.1.0`。

## 2026-12-29（factory v2.0.0 — 企業級模組化 SDLC＋DevSecOps、實務派工與交付規範）

- 重寫根目錄 `AGENTS.md`：精簡防截斷、移除所有內部矛盾（改以 `factory/supervisor-registry.md` 為唯一真相、嚴禁兼任雙監督）、移除硬編碼專案、補齊 8 份開工必讀清單與不問問題／證據／評分閘門／交付／資安／備份鐵律。
- 新增 `GEMINI.md` 入口指標；更新 `README.md` 移除硬編碼 `projects/3d-office/`。
- 新增 `factory/DISPATCH.md`：臨時召集人檢查流程、嚴禁同模型派工與兼任、圖片辨認實測與美術檢查員、來源斷線自動備援、交接失敗替代鏈、3 次失敗升級，並記錄本機實測可用 CLI（`opencode`、`agy`、`orca`）。
- 新增 `factory/DELIVERY.md`：手機與電腦雙端可開預覽＋手機尺寸實跑截圖、一頁最終報告、公開連結警告、跨類型部署與封裝規格、打包無雜檔驗證、一鍵 CI/CD（測試不過不部署、失敗自動回滾）與每階段自動備份推送。
- 新增 `factory/SDLC-DEVSECOPS.md`：模組化 M1–M12 全生命週期（輕量／標準／企業三檔），對齊 OWASP ASVS 5.0、Top 10:2025、LLM Top 10、NIST SSDF、CSF 2.0、零信任並預留 ISO 27001／SOC 2 控制；含必備弱掃、可觀測性、相依套件掃描、效能預算、功能開關、多語系、隱私合規與災難回復演練。
- 新增 `factory/TECH-STACK.md`：前端／後端／資料庫／AI 四套標準技術規格模組與每季檢視的預設企業技術組合（不寫死工具、舊專案不強制遷移）。
- 新增 `factory/supervisor-registry.md`（遷入 2026-12-28 初始監督指派與 OpenRouter 連線失敗實測紀錄）與 `factory/supervisor-benchmark/README.md`（固定防偏袒測試集與交叉評分規範）。
- 升級 `factory/SCORING.md`、`factory/SUPERVISOR.md`、`factory/QUOTA.md`、`factory/HANDOVER.md` 及 `templates/`（`HANDOVER`、`PROJECT-BRIEF`、`SDD`、`TDD`），全面對齊三閘門評分、失敗原因分類、美術參考圖把關、總帳存檔與預設部署封裝欄。
- 擴充根目錄 `.gitignore` 為完整企業跨系統／跨技術棧／密鑰憑證版（含 `.backups/`）。
- 舊版 `AGENTS.md` 與 `factory/VERSION` 已備份至 `.backups/2026-12-29/`；`factory/VERSION` 升至 `2.0.0`。
- 清理已整合完畢的根目錄舊檔：`AGENTS-old.md`、`工廠規格優化清單最新版.md`。

## 2026-12-26（factory v1.2.1 — 補齊生活化口語通用原則）

- `AGENTS.md`：新增「生活化口語原則」（採通用原則由 AI 判斷改寫，不窮舉術語表人工比對；專業學習情境採先白話後括號補註）。
- `factory/LOCALE-TERMS.md`：新增 7 筆「工程術語 → 一句生活白話」示範範例（明確標註僅供抓語氣，非窮舉清單）。
- `factory/VERSION` 升至 `1.2.1`。

## 2026-12-26（factory v1.2.0 — 企業級資安標準、三種模型來源與跨領域通用化）

- 新增 `factory/SECURITY-AND-MODELS.md`：對齊 ISO/IEC 27001 / 27701、SOC 2、NIST AI RMF、ISO/IEC 42001、OWASP Top 10 for LLM Applications 與 GDPR／台灣個資法核心原則；建立隱私三級（T1 一般公開／T2 私人商業敏感／T3 最高機密僅本地端）、三種模型來源起手式（免費優先／直接付費／本地端模型）、嚴禁違法降級、提示詞注入防禦、DLP 遮罩、不可竄改稽核紀錄與事件應變機制。
- 新增 `factory/templates/HANDOVER-TEMPLATE.md`：統一停工存檔格式（含隱私等級、模型類別、快照位置、驗證狀態與接續第一步），並同步更新 `factory/HANDOVER.md`。
- 升級 `factory/QUOTA.md`：支援開案直接選用免費／付費／本地端三種來源，本地端改控管硬體資源與排隊；嚴禁 T2 退回免費訓練池或 T3 連外；補上安全緊急修復最優先與鬧鐘紀錄建議位置。
- 升級 `factory/SUPERVISOR.md`、`factory/SCORING.md`、`factory/AUTOMATION.md`、`factory/UPGRADE.md`、`factory/ZERO-TECH-TEST.md`：全面去除軟體工程師偏見，涵蓋生活日常、文件內容學習、企業 AI 應用與軟體工具四大類型；新增隱私外洩／假測試／未授權高風險動作直接 0 分退回、不可信輸入防提示詞注入、多專案 `projects/INDEX.md` 約定。
- 通用化 `factory/templates/` 四份範本（`PROJECT-BRIEF`、`SDD`、`TDD`、`WORKFLOW`），加入隱私等級、模型起手式、非軟體通用驗收與提示詞注入檢查。
- 同步更新 `factory/FACTORY-README.md` 與根目錄 `AGENTS.md`（納入 `SECURITY-AND-MODELS.md` 與資安紅線）；`factory/VERSION` 升至 `1.2.0`。

## 2026-12-26（factory v1.1.0 — 方法層內容補齊與對齊）

- `factory/SUPERVISOR.md`：補齊「雙層監督者」（工廠監督者／專案監督者）職責與權限邊界。
- `factory/QUOTA.md`：補齊非 AI 鬧鐘程式、動態檢查頻率、自我學習（連續 2～3 次改變更新表、連 2 天回 0 告警），以及額度變少排隊規則（立案時間 → 完成期限 → 完成度）。
- `factory/UPGRADE.md`：補齊換工具與退回機制（不綁死單一工具、舊工具保留一週、由工廠監督者判斷新舊優劣、照快照退回）。
- 新增 `factory/AUTOMATION.md` 與 `factory/templates/WORKFLOW-TEMPLATE.md`：一句話自動化串接（AI 編譯 + 確定性執行）、白話確認卡、工程師視圖預設隱藏、不要求使用者學外部橋接工具、四大可靠度護欄與開放標準優先。
- `factory/SCORING.md`：確立分級評分門檻為工廠唯一標準（L1=90 / L2=93 / L3=98 / L4=100，L3 納入高風險自動化），維持最多重做 3 次。
- `factory/IDEA-TO-SPEC.md`、`AGENTS.md`：改為自然語意理解（不綁固定口令）與低打擾勾選確認規則（明確直接做，真有誤會風險或高風險動作才列選項勾選）；補充「自動讀取優先，不支援時以一句開工句啟動」。
- `factory/LOCALE.md`、`factory/LOCALE-TERMS.md`：修正全域取代誤傷與簡體殘字（各地区 → 各地區），釐清詞彙表規範介面顯示文字而非限制使用者輸入，並標註非台灣欄為待確認佔位。
- `factory/FACTORY-README.md` 同步索引；`factory/VERSION` 升至 `1.1.0`。

## 2026-12-26（第一層結構優化）

- 將 `factory-template/` 改名為 `factory/`，並同步更新相關路徑參照。
- 收斂 AI 入口正本：保留根目錄 `AGENTS.md` 為唯一正本，`CLAUDE.md` 改為薄指標；刪除重複的 `.claude/CLAUDE.md`（及空目錄）與冗餘的 `AI-INDEX.md`。
- 解耦薄指標檔（`.cursorrules`、`.muserules`、`.github/copilot-instructions.md`、`.ai/instructions.md`），移除寫死的單一專案路徑。
- 合併人類入口：將 `README-先看這裡.md` 與 `開工-複製這句.txt` 併入 `README.md` 並刪除舊檔。
- 將 `修改紀錄-v5.md` 改名為 `CHANGELOG.md`。
- 新增 `factory/templates/` 子資料夾，移入 `SDD-TEMPLATE.md`、`TDD-TEMPLATE.md` 及更名後的 `PROJECT-BRIEF-TEMPLATE.md`；同步更新 `factory/FACTORY-README.md` 索引。
- 新增 `factory/VERSION`（初始值 `1.0.0`）與根目錄 `.gitignore`。
- 第一層文字檔權限由 `600` 統一調整為 `644`。

## v5 清理紀錄（2026-12-26）

- 以 FINAL-FULL-PACK-v4 為底。
- SPEC_2.md、TDD_2.md、LOCALE_2.md 的修正內容已合併進正式檔，刪除全部 _2 檔，入口不再指向舊版。
- 顯示名稱統一改為「等距2.5D像素辦公室」；資料夾路徑 projects/3d-office/ 維持不變，避免連結失效。
- 尚未定案：projects/3d-office/AGENTS.md 仍要求 React Three Fiber、動物與人物模型，package.json 仍含 Three.js。這與等距2.5D像素、靜態場景加少量動畫的輕量做法是否衝突，開工前必須由使用者確認保留真3D角色，或改為2.5D角色圖像。
