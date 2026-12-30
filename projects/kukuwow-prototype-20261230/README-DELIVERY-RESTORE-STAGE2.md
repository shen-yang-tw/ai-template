# 酷酷窩第八階段｜還原至第二階段完成版本（預覽確認，不覆蓋正式站）

> 依使用者指令：還原到第二階段完成時的版本，先做預覽連結給使用者確認，不要直接覆蓋正式網站，附還原前後截圖與版本紀錄。工人政策：只能使用 `opencode/iceman-free`、`openrouter/z-ai/glm-5.3:free`、`opencode/hy4-flash-free`；不准付費工人，付費只給兩位監督者，花費逐項附證據。**目前尚未合併、尚未覆蓋正式站，等您確認後才執行。**

## 1. 預覽連結
- **還原後（第二階段完成版本 `587b083`）預覽**：**http://192.168.72.119:8936/** —— 由 `git archive 587b083` 解到隔離目錄重新建置，`setsid nohup python3 scripts/serve.py 8936 0.0.0.0` 常駐（PID `487805`，日誌 `/tmp/opencode/kukuwow-stage2.log`；`server_keepalive_check.py` PASS）。
- **還原前對照（現行正式站版本 app `5b1fdda`）**：本機 http://192.168.72.119:8931/ ／正式站 https://shen-yang-tw.github.io/ai-template/ （**未更動、未覆蓋**）。
- ⚠️ 區網預覽連結知道的人都能看，請勿輸入機密或個資。

## 2. 版本紀錄（完整於 `evidence/stage8-version-record.txt`）
| 項目 | 版本 |
|---|---|
| **還原目標（第二階段完成時）** | **`587b083`** `chore(kukuwow): 更新第二階段最終入口總閘門證據（11/11 PASS）與完工通知`（第二階段最後一筆；下一筆 `9eeac4a` 才開始第三階段） |
| 還原前正式站 app / 文件 | app `5b1fdda`（Stage6 修正）／docs `6e28caa`（Stage6 最終）；工作樹 HEAD `030bcbe`（Stage7 預覽文件） |
| 還原來源檔案統計（587b083） | `src/` 11 檔、`public/` 7 檔、`scripts/` 6 檔、package/next config；無 `out/`、無 `node_modules/`（git 不追蹤） |
| 隔離副本 | `/tmp/opencode/s8-restore-repo/projects/kukuwow-prototype-20261230` |
| 建置產物 | `out/index.html` 12949 bytes，sha256 `ff9582ef2a88fc9b64f07493f7ba50df47550d2e43707b99520e87ad4cfd1572` |
| 還原前後 app 差異 | 777 files changed, 21221 insertions(+), 1212 deletions(-)（`git diff --stat 587b083 5b1fdda`） |
| 正式 repo app 無變更 | `git diff 5b1fdda..HEAD -- src public package.json` 為空；正式站 app 維持 `5b1fdda` |

## 3. 還原前後截圖
- **還原前（Stage6 app `5b1fdda`，六圓鈕/PSV 全景/Pixi 角色）**：`screenshots/stage8-before-desktop.png`（1440×900）、`stage8-before-mobile.png`（390×844）
- **還原後（Stage2 `587b083`，三個 top 按鈕/舊插畫客廳/無商店與全景）**：`screenshots/stage8-after-desktop.png`、`stage8-after-mobile.png`
- **並列對照**：`screenshots/stage8-compare-desktop.png`、`stage8-compare-mobile.png`
- **稽核數據**（`evidence/stage8-restore-verify.json`，pass=true）：桌面平均像素差 **57.18**（>15）、手機 **52.04**（>15）；before 特徵 `shop-btn=1/panorama=1/character-male=1/pixi=5/top-btn=6`；after 特徵 `input=1/dock=1/capabilities,replay,sound=1/top-btn=3` 且 `shop-btn=0/panorama=0/character-male=0/pet-card=0/pixi=0`；四頁 console errors 0、http errors 0。

## 4. 派工紀錄（`evidence/stage8-worker-restore.json`、`stage8-smoke-*`）
- **煙霧測試（三指定免費模型）**：`opencode/iceman-free` PASS（`ses_d3904de43ffezwN3X149CPqZKY`, cost 0，`SMOKE_OK`）；`opencode/hy4-flash-free` PASS（`ses_d390443bdffeptl1Ud2j03YgK1`, cost 0）；`openrouter/z-ai/glm-5.3:free` 35 秒逾時無回應（`ses_d3904ccd9ffei6YbvyB72DKjex`, cost 0，原始 err `/tmp/opencode/s8-smoke-openrouter_z-ai_glm-5.3_free.err`）。
- **還原工序工人**：`opencode/iceman-free`（白名單內免費模型），會話 `ses_d3904045bffesMsvXuFJ37maBH`，cost **0**；實際執行 `git archive 587b083:projects/kukuwow-prototype-20261230` → 隔離目錄、複製同版 node_modules、`npm run build` exit 0；未修改正式 repo、未 commit/push。
- **監督者**：專案監督者（DeepSeek，付費監督者）負責規格、伺服器、DOM/截圖稽核與文件；工廠監督者（Qwen，付費監督者）獨立規格與驗證評分；**無任何付費工人、無名單外模型**。
- **花費**（`evidence/cost-evidence-stage8.txt`）：Qwen 規格 v1–v1.4 合計 US$0.022541772＋Qwen 獨立驗證 US$0.001720404＝US$0.024262176；專案監督者主會話第八階段段 **US$0.053136**（唯讀 SQLite `evidence/stage8-cost-query.txt`，12:04Z 起算持續累加；整會話 1.683711 含 Stage4–8）；工人全部 **cost 0**；第八階段可查小計約 **US$0.077398**；無付費工人、無名單外模型；無編造。

## 5. 驗證與獨立評分
- **規格閘門**：`SDD-RESTORE-STAGE2.md` v1 92 FAIL → v1.1 92 FAIL → v1.2 92 FAIL → v1.3 92 FAIL → **v1.4 97 PASS**（工廠監督者 Qwen 會話 `ses_d38ff3e80ffeR3N92gqOvpLwOm`，US$0.003742364；`evidence/stage8-spec-score-qwen-v5.json`）。
- **工人自檢/建置**：隔離 Stage2 副本 `npm run build` PASS；`full_factory_gate.py --repo-root /tmp/opencode/s8-restore-repo --project projects/kukuwow-prototype-20261230` **PASS**（`evidence/stage8-full-gate-stage2copy.txt`；factory/ 以唯讀 symlink 與正式 repo 一致）。
- **伺服器**：`server_keepalive_check.py --url http://192.168.72.119:8936/ --port 8936` **PASS**（`evidence/stage8-server-keepalive.txt`；PID `487805`）。
- **獨立驗證評分**：工廠監督者 Qwen（會話 `ses_d38fdc4c2ffe8Wa7lDdmG5jpUd`，US$0.001720404；`evidence/stage8-verify-score-qwen.json`）→ **96 PASS**（目標39／品質19／驗證19／合規19；是否確認忠實還原第二階段且未覆蓋正式站＝**是**）。
- **還原前後像素/特徵稽核**：`evidence/stage8-restore-verify.json` **pass=true**。

## 6. 等待您確認與後續步驟（尚未合併）
- 目前正式站維持 app `5b1fdda`，未覆蓋；Stage7 預覽 8932–8935 與正式站 8931 皆未動。
- 請開 **http://192.168.72.119:8936/** 確認是否要把正式站還原到第二階段版本 `587b083`。
- 您確認後才依 SDD §4.7 唯一方案執行：以 `587b083` 覆蓋正式專案 app 原始碼/public/package（保留後續證據與文件），執行 `tsc/build/full_factory_gate/run_all_gates` 與 Stage2 預覽 e2e，push main 觸發 Pages；任一閘門失敗不部署並回報。未確認前不執行此段。
- 已知限制：還原預覽以 headless 1440×900/390×844 截圖與 DOM 稽核（無實機）；`glm-5.3:free` 本次僅作煙霧且逾時；正式站未更動、未合併。公開提醒：區網連結知道的人都能看，勿輸入機密或個資。
