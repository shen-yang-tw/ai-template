# Factory v2.0 - 企業級模組化 SDLC ＋ DevSecOps 開發工廠

> 目標：使用者只給一句需求，AI 自行完成立案、規劃、派工、開發、測試、弱掃、評分、交付與預覽。任何類型專案（生活日常、文件內容學習、企業 AI 應用、軟體工具）皆適用，**依規模模組化取用，不一套全包**，同時符合全球主流企業最高標準（SDLC、DevSecOps、OWASP、NIST、ISO／SOC 2 控制預留）。
> 預設風格：**專業風**（特定專案的視覺風格僅屬於該專案，不屬於工廠）。

## 開工必讀 8 檔（缺一不開工）
1. `FACTORY-README.md`（本檔）
2. `SECURITY-AND-MODELS.md` — 隱私三級（T1/T2/T3）、免費／付費／本地端路由、防提示詞注入與稽核
3. `QUOTA.md` — 額度／預算／本地算力、非 AI 鬧鐘、來源備援與資源不足重排
4. `LOCALE-TERMS.md` — 台灣用語與工程術語轉生活白話原則
5. `AUTOMATION.md` — 一句話自動化串接、白話確認卡、六大可靠度資安護欄、終端機同意預先處理
6. `SCORING.md` — 派工／驗收／交付三閘門評分、美術把關與三次升級機制
7. `DISPATCH.md` — 登記確認、臨時召集人、模型自動挑選＋圖片實測、跨模型派工與失敗備援
8. `DELIVERY.md` — 雙端預覽、手機可開連結（硬閘門）、手機尺寸實跑截圖、一頁報告、打包部署與一鍵 CI/CD

## 其餘核心規範與索引
- `VERSION` — 工廠版本號（單一來源，目前 `2.2.0`）
- `supervisor-registry.md` — **全工作區唯一監督者登記檔**（角色指派、連通性與交接歷史）
- `supervisor-benchmark/README.md` — 監督者固定測試集（防偏袒實測，含圖片辨認標準）
- `SUPERVISOR.md` — 雙層監督者職責與嚴禁兼任原則
- `SDLC-DEVSECOPS.md` — 模組化 SDLC＋DevSecOps 全流程（M1–M12、弱掃、可觀測性、功能開關、災難回復演練）
- `TECH-STACK.md` — 四大技術規格模組（前端／後端／資料庫／AI）與每季檢視的預設企業技術組合
- `IDEA-TO-SPEC.md` — 一句話變規格、自然語意理解、低打擾勾選確認與三種開工模式
- `HANDOVER.md` — 總帳存檔、自動備份推送與跨端接續
- `UPGRADE.md` — 工廠升級、同步排隊、換工具／換模型與退回機制
- `ZERO-TECH-TEST.md` — 零技術使用者 30 秒驗收
- `LOCALE.md` — 地區文化用語原則

## 通用範本（`templates/`）
- `templates/PROJECT-BRIEF-TEMPLATE.md` — 通用專案說明書範本
- `templates/SDD-TEMPLATE.md` — 模組與任務規格範本（含預設部署封裝欄）
- `templates/TDD-TEMPLATE.md` — 驗收、測試與弱掃範本
- `templates/WORKFLOW-TEMPLATE.md` — 單條自動化流程規格範本
- `templates/HANDOVER-TEMPLATE.md` — 專案總帳存檔範本（含必讀打勾、派工證據、三閘門評分表、額度用量與預設清單）
