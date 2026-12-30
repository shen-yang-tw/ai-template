# 酷酷窩第七階段｜三個指定免費工人並行修正「客廳場景模組」預覽版（未合併正式站）

> 依使用者指令：工人只能使用三個指定免費模型（`opencode/iceman-free`、`openrouter/z-ai/glm-5.3:free`、`opencode/hy4-flash-free`），不准付費工人，付費只給兩位監督者，花費逐項附證據；三個工人各修同一個模組 `src/lib/livingScene.ts` 做預覽版，**先不合併正式網站**；附派工紀錄、三份預覽連結、修正前後截圖、獨立評分，等使用者選最好的一份再合併。

## 1. 三份預覽連結（本機區網，nohup 常駐）＋修正前對照
| 版本 | 預覽連結 | 模型／會話 | 稽核結果 |
| --- | --- | --- | --- |
| **Baseline（修正前，非正式站）** | http://192.168.72.119:8935/ | 隔離模板 baseline（重現五項問題） | FAIL（五項全未過） |
| **Worker A 預覽** | **http://192.168.72.119:8932/** | `opencode/iceman-free`／`ses_d3921f5d8ffewYWFwJfU4SFAVH`，cost 0 | **PASS**（5/5） |
| **Worker B 預覽** | **http://192.168.72.119:8933/** | 指定 `openrouter/z-ai/glm-5.3:free` 連續 4 次 429；白名單內備援 `opencode/hy4-flash-free`／`ses_d3918f64cffeayC7SE3Kufcl7B`，cost 0 | **PASS**（5/5） |
| **Worker C 預覽** | **http://192.168.72.119:8934/** | `opencode/hy4-flash-free`／`ses_d3920fea6ffeUli8NuUwL3GM6o`，cost 0 | **PASS**（5/5） |
| 正式站（**未更動、未合併**） | https://shen-yang-tw.github.io/ai-template/ | 正式站 app commit `5b1fdda`／docs `6e28caa` 不變 | — |

- 預覽連結僅供同網段電腦／手機驗收（`http://192.168.72.119:8932/8933/8934/`，baseline 8935）；⚠️ **知道連結的人都能看，請勿輸入機密或個資**。
- 三份預覽伺服器皆以 `setsid nohup python3 scripts/serve.py <port> 0.0.0.0` 常駐（A PID 451581、B PID 460832、C PID 451582、baseline PID 446363）；正式站 8931 伺服器未被覆蓋。
- 三份隔離副本位置：`/tmp/opencode/s7-workers/worker-{a,b,c}`；三份骨架完全相同，差異只來自各自修改的同一模組 `src/lib/livingScene.ts`（diff 檢查僅此檔變更）。

## 2. 派工紀錄與花費（摘要；完整於 `evidence/stage7-dispatch.txt`、`cost-evidence-stage7.txt`）
- **規劃／規格**：`SDD-STAGE7-PREVIEW.md` 經工廠監督者 Qwen 規格閘門 **98 PASS**（會話 `ses_d3925fd7effe8N3ZdBqjPowFG0`，US$0.00517547；`evidence/stage7-spec-score-qwen.json`）；開工前四項硬閘門 PASS（`evidence/stage7-preflight.txt`）。
- **模式**：專案監督者（DeepSeek，付費監督者）只做骨架/稽核/文件；工人全部免費；**無任何付費工人**。
- **煙霧測試**（只回 `SMOKE_OK 6*7=42`）：`opencode/iceman-free` PASS（`ses_d392973e9ffeANKCV9q2M9vnAj`, cost 0）、`opencode/hy4-flash-free` PASS（`ses_d3928a280ffehYRkNkc3w1CusL`, cost 0）、`openrouter/z-ai/glm-5.3:free` FAIL 429（`ses_d39286fcaffeYytQNLEIsMqLN8`, cost 0；原始錯誤 `provider.rate-limit 429 z-ai/glm-5.3:free is temporarily rate-limited upstream (Decart overloaded)`；`evidence/stage7-smoke.txt`）。
- **工人派工**：三工人各自在隔離副本執行 `opencode run -m <模型> --format json <相同提示>`，提示要求只改 `src/lib/livingScene.ts` 並使 `scripts/unit/livingScene.test.ts` 5/5 PASS。
  - Worker A：`opencode/iceman-free`，會話 `ses_d3921f5d8ffewYWFwJfU4SFAVH`，cost 0，`evidence/worker-stage7-a.json`，僅改模組檔，5/5 PASS。
  - Worker B：指定 `openrouter/z-ai/glm-5.3:free` 嘗試 4 次皆上游 429（會話 `ses_d3920ff6dffeOGDVJGAVWnqYSQ`、`ses_d391f41c3ffeEHsjlhCHUSf7Sg`、`ses_d391bf404ffe5H0tfH0IuRoldo`、retry4；原始錯誤存 `evidence/worker-stage7-b*.json`，cost 0）；為遵守「只能用此三個模型」且仍交付三份預覽，於白名單內改用 `opencode/hy4-flash-free` 完成 Worker B 預覽（會話 `ses_d3918f64cffeayC7SE3Kufcl7B`，cost 0，`evidence/worker-stage7-b-fallback.json`，僅改模組檔，5/5 PASS）。**未使用任何名單外或付費模型**；此替換已如實列出，交使用者選擇時參考。
  - Worker C：`opencode/hy4-flash-free`，會話 `ses_d3920fea6ffeUli8NuUwL3GM6o`，cost 0，`evidence/worker-stage7-c.json`，僅改模組檔，5/5 PASS。
- **花費**（`evidence/cost-evidence-stage7.txt`）：Qwen 規格 US$0.00517547＋Qwen 獨立評分 US$0.00462464＝US$0.00980011；專案監督者主會話第七階段段 **US$0.121737**（12:03:52Z 起算持續累加，唯讀 SQLite `evidence/stage7-cost-query.txt`）；工人全部 **cost 0**；第七階段可查小計約 **US$0.131537**；無編造。

## 3. 修正前後與稽核比較（五項門檻）
| 指標 | Baseline（前） | Worker A（後） | Worker B（後） | Worker C（後） | 門檻 |
| --- | --- | --- | --- | --- | --- |
| 比例 size% male/female/cat/dog/pot | 39/37/15/15/24（過大） | 25/24/8/8/11 | 25/24/8/9/11 | 25/24/8/9/11 | male 23–27、female 22–26、cat/dog 7–10、pot 10–13 |
| 家具 sofa/floorlamp/guitar size% | 28/24/36（過大） | 12/10/10 | 12/10/10 | 12/11/10 | 8–14 |
| 落地 anchor y（人物/寵物/props） | 73/77、60–74（浮空） | 88、92、80–84 | 88、92、82–85 | 88、92、82–85 | 人物 86–90、寵物 91–94、props 78–86 |
| 接觸陰影／footErr | 有陰影但浮空 | 有／0% | 有／0% | 有／0% | 有且 ≤3% |
| 跟場景旋轉 parallax（家具/人物/前景） | 0/0/0（不動） | 0.40/0.80/1.30 | 0.42/0.80/1.35 | 0.42/0.80/1.35 | 0.30–0.55／0.65–0.95／1.15–1.55 |
| 拖曳 240px 三層位移(px) | 0/0/0 | 108/216/351 | 114.24/217.6/367.2 | 114.24/217.6/367.2 | 三層皆動且互異 |
| 圖層 z（家具/人物/前景） | 20/12/18（家具壓人物） | 5/13/17 | 5/13/17 | 6/13/17 | 1–10 < 12–14 < 16–18 |
| 人物×家具重疊 | male/guitar、female/guitar、cat/sofa | 無 | 無 | 無 | 0 重疊 |
| 人物中心可點 | false（male 被 guitar 遮） | true | true | true | true |
| 全景 variant／seamBlend | seam／0（可見接縫） | clean／0.12 | clean／0.15 | clean／0.12 | clean 且 0.05–0.25 |
| 拖曳 yawDelta(rad) | 0.816（有動但其他未修） | 0.861 | 0.816 | 0.816 | >0.5 |
| 稽核整體 | **FAIL** | **PASS** | **PASS** | **PASS** | 五項全過 |
（各份完整 JSON：`evidence/stage7-audit-{baseline,worker-a,worker-b,worker-c}.json`）

## 4. 截圖／錄影證據
- 修正前：`screenshots/stage7-baseline-living-desktop.png`、`stage7-baseline-living-mobile.png`、`stage7-baseline-rotated.png`、`stage7-baseline-rotation.gif`
- Worker A：`stage7-worker-a-living-desktop.png`、`stage7-worker-a-living-mobile.png`、`stage7-worker-a-rotated.png`、`stage7-worker-a-rotation.gif`
- Worker B：`stage7-worker-b-living-desktop.png`、`stage7-worker-b-living-mobile.png`、`stage7-worker-b-rotated.png`、`stage7-worker-b-rotation.gif`
- Worker C：`stage7-worker-c-living-desktop.png`、`stage7-worker-c-living-mobile.png`、`stage7-worker-c-rotated.png`、`stage7-worker-c-rotation.gif`
- 前後並列對照：`stage7-compare-a.png`、`stage7-compare-b.png`、`stage7-compare-c.png`、`stage7-compare-mobile.png`、`stage7-compare.gif`（baseline→A→B→C）
- 蒸餾視覺觀察：三者皆修好五項；A 人物比例/落地/視差正常、家具在左右邊緣、全景 seamless；B 家具最靠邊（sofa x12/floorlamp x90/guitar x84/pot x6）且 seamBlend 0.15 最高；C cat x22/dog x80 左右對稱，guitar x72 較靠近 female 但 rect 無重疊、floorlamp size 11 較大。

## 5. 獨立評分（工廠監督者 Qwen，非執行工人；`evidence/stage7-independent-score-qwen.json`，會話 `ses_d39177369ffeqZ7MrtipAmNqrQ`，US$0.00462464）
| 預覽 | 總分 | 目標/40 | 品質/20 | 驗證/20 | 合規/20 | 結果 | 排名 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Worker A** | **94** | 37 | 18 | 19 | 20 | PASS | **第 1 名** |
| **Worker B** | **93** | 38 | 19 | 19 | 17 | PASS | 第 2 名 |
| **Worker C** | **92** | 36 | 17 | 19 | 20 | PASS | 第 3 名 |
- Qwen 評語摘要：A 指定模型如實完成、合規 20/20、yawDelta 0.861 最高、全部稽核通過；B 佈局邊緣餘裕與 seamBlend 0.15 最佳，但指定 glm 模型 429 未實際產出、白名單備援與 C 同為 hy4 使多樣性降低（合規 −3）；C 合規完整、cat/dog 對稱，但 guitar x72 離 female 較近、配置穩健性最低（目標 −3、品質 −2）。三者皆 PASS（≥85 佳）；建議首選 A，B 次之，C 不優先；**維持等使用者點選後才合併正式站**。

## 6. 已知限制與決策待辦
- **Worker B 模型限制**：指定 `openrouter/z-ai/glm-5.3:free` 因上游 Decart 過載持續 429（4 次嘗試含煙霧與派工重試，原始錯誤已保存）；為不違反「只能用此三個模型」且仍提供三份預覽，Worker B 於白名單內改用 `opencode/hy4-flash-free`（非名單外、非付費）；若使用者堅持 B 必須由 glm 產出，可待上游恢復後重跑 B（目前 B 預覽由 hy4 產出）。
- 三份預覽僅本機區網（192.168.72.119:8932/8933/8934），未部署到公開網路；正式站未合併、未更動 app。
- 預覽稽核以 Chrome headless 1440×900＋390×844 模擬，無實機手機；baseline 為隔離模板刻意重現五項問題供前後對照，非正式站現況。
- 所有工人 diff 僅 `src/lib/livingScene.ts`；正式站 app commit `5b1fdda` 不變；合併程序待使用者選定最佳預覽後另行執行（合併前會重跑 Stage6 e2e/媒體/i18n/部署閘門）。
- 公開提醒：區網預覽連結知道的人都能看，請勿輸入機密或個資。
