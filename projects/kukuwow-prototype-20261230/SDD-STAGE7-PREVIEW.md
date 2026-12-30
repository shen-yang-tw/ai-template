# SDD-STAGE7 — 三個免費工人並行修正「客廳場景整合模組」預覽版比較（不合併正式站）

> 撰寫者：專案監督者 `openrouter/deepseek/deepseek-v4.1-flash-1214`（工作會話 `ses_d3af020bdffed7itQ0JvD2vrry`）
> 依據：使用者第七階段指令「工人只能使用三個指定模型、不准付費工人、付費只給兩位監督者、花費逐項附證據；三個工人各修同一個模組做預覽版，先不要合併進正式網站；客廳人物與背景家具比例正確、站地面不浮空、跟場景座標旋轉、圖層不遮擋、全景無接縫；附派工紀錄、三份預覽連結、修正前後截圖、獨立評分，等使用者選最好的一份再合併」。
> 隱私：T1（公開原型，無個資）。

## 1. 範圍與不變項
- **正式站不動**：正式站（main 分支 app commit `5b1fdda`／docs `6e28caa`）不修改、不合併任何工人成果；本階段所有預覽變更只存在 `/tmp/opencode/s7-workers/worker-{a,b,c}` 隔離副本與本機預覽埠，交付後等待使用者選擇才合併。
- **同一個模組**：三個工人皆只修改同一個模組檔 `src/lib/livingScene.ts`（隔離副本內）；不得修改其他檔案。模組定義客廳場景：人物/寵物/家具/盆栽比例與落點、圖層 z-index、視差旋轉係數、全景接縫設定。
- **預覽整合骨架**：由專案監督者在三份隔離副本提供相同骨架（不進正式站）：`GameWorld.tsx`/`PanoramaScene.tsx` 在 `scene==='living'` 讀取 `getLivingSceneConfig()`；`src/app/globals.css` 以模組 z-index/視差套用；測試檔 `scripts/unit/livingScene.test.ts` 供工人自檢。骨架與 baseline 相同，差異只來自工人修改的 `livingScene.ts`。
- **Baseline 重現五項待修問題**（隔離預覽 baseline，非正式站；修正前截圖以此為 before）：
  1. 人物與家具比例失衡：male size 39、female 37、cat/dog 15、pot 24、sofa 28、floorlamp 24、guitar 36（過大）。
  2. 浮空：人物 y=73、寵物 y=78、家具 y=60–74（高於地板線）。
  3. 不跟場景座標旋轉：所有層 parallax=0。
  4. 圖層遮擋：furnitureZ=20 > actorsZ=12；guitar 置中重疊人物且壓在人物上層；foregroundZ=18 > actorsZ=12。
  5. 全景接縫：`seamBlend=0` 時骨架使用重現接縫的 `assets/stage7/living-seam.webp`；`seamBlend>=0.05` 才切換為無縫的 `stage6/panoramas/living.webp`。

## 2. 模組介面 `src/lib/livingScene.ts`
- 匯出 `LivingSceneConfig`、`LIVING_SCENE_BASELINE`（或 `getLivingSceneConfig()` 回傳值）、`livingLayerTransform(yawPx, factor)`、`livingZIndex(config)`。
- Config 欄位：`characters.{male,female,cat,dog}.{x,y,size,pose}`；`props[]`（id ∈ `sofa/floorlamp/guitar/pot-house`，x,y,size,type）；`layers.{furnitureZ,actorsZ,foregroundZ,parallax.{furniture,actors,foreground}}`；`panorama.{seamBlend,defaultYawDeg}`。
- 工人只能修改此檔（可改數值/簡化函式但須維持匯出介面與型別）。

## 3. 五項修正驗收門檻（預覽稽核 scripts/stage7-preview-audit.mjs）
1. **比例正確**：male size ∈ [23,27]、female ∈ [22,26]、cat/dog ∈ [7,10]、pot-house ∈ [10,13]、furniture props（sofa/floorlamp/guitar）∈ [8,14]；人物明顯大於家具圖示且不超過 stage 高 27%；以 DOM rect 量測高度百分比符合。
2. **站地面不浮空**：male/female anchor y ∈ [86,90]；cat/dog y ∈ [91,94]；所有 props base y ∈ [78,86]；actor 底部距地板線（anchor y%）誤差 ≤3%；contact-shadow 存在且落在腳底附近（垂直距底 ≤18% actor 高度）。
3. **跟場景座標旋轉**：parallax ∈ furniture [0.30,0.55]、actors [0.65,0.95]、foreground [1.15,1.55]；PSV 拖曳 240px 後三層 transform 皆改變且互不相同，actors/furniture 水平位移比符合係數（誤差 ≤0.15）；旋轉後人物底部基線不變（不浮空）。
4. **圖層不遮擋**：furnitureZ ∈ [1,10] 且 < actorsZ；actorsZ ∈ [12,14]；foregroundZ ∈ [16,18] 且 > actorsZ；人物與所有 props rect 交集面積 = 0（垂直/水平重疊 >2px 即失敗）；人物中心 `elementFromPoint` 命中人物或其子元素（不被家具/前景遮住）；人物可點擊開啟互動卡。
5. **全景無接縫**：`seamBlend ∈ [0.05,0.25]`；骨架載入 `stage6/panoramas/living.webp`（`data-pano-variant="clean"`）；與 baseline `living-seam.webp` 相比，接縫區（畫面中央 x 40–60%）水平梯度最大值顯著下降且 `evidence/stage6-panoramas.txt` living 接縫連續性 ≥0.92；無上下空帶、無半透明矩形；PSV 拖曳 yaw 改變 >0.5rad。
- **稽核整體通過**：五項全數 PASS；每份預覽另產出桌面 1440×900＋手機 390×844 living 截圖、旋轉前後 4 張/GIF、修正前後對照截圖。

## 4. 工人限制、派工與花費
- **工人只能用三個指定模型**（順序即 worker A/B/C；任何情況不得使用付費工人或名單外模型）：
  - Worker A：`opencode/iceman-free`
  - Worker B：`openrouter/z-ai/glm-5.3:free`
  - Worker C：`opencode/hy4-flash-free`
- 每個模型先做 30–40 秒煙霧測試（只回 `SMOKE_OK 6*7=42`，不讀寫檔），記錄 session ID 與原始輸出/錯誤；若 `glm-5.3:free` 上游 429/overloaded，保留原始錯誤證據，重試最多 3 次（每次間隔 ≥30 秒）；仍不可用則誠實回報該預覽無法由指定模型產生（不得替換其他模型），其餘照常交付。
- 派工：每個工人於自己的隔離副本目錄執行 `opencode run -m <指定模型> --title "S7 worker A/B/C 客廳場景模組" --format json "<相同任務提示>"`；提示含：只可修改 `src/lib/livingScene.ts`、五項目標範圍、`node --test scripts/unit/livingScene.test.ts` 自檢、不得修改其他檔、輸出摘要。記錄完整模型版本、會話 ID、`step_finish.cost`（免費模型應為 0）、修改檔 diff（只允許 `livingScene.ts` 變更，若改到其他檔記錄並還原非模組檔以維持同模組比較）、煙霧測試結果於 `evidence/worker-stage7-{a,b,c}.json` 與 `evidence/stage7-dispatch.txt`。
- 工人煙霧與派工皆免費模型（cost 0）；付費只給兩位監督者（工廠監督者 Qwen 規格/獨立評分；專案監督者 DeepSeek 整合與稽核）。花費逐項附證據於 `evidence/cost-evidence-stage7.txt`。

## 5. 三份預覽連結與部署
- 三份隔離副本各自 `npm run build` 後以 `setsid nohup python3 scripts/serve.py <port> 0.0.0.0` 常駐，不覆蓋正式站 8931 伺服器：
  - Worker A 預覽：http://192.168.72.119:8932/
  - Worker B 預覽：http://192.168.72.119:8933/
  - Worker C 預覽：http://192.168.72.119:8934/
- 另保留 Baseline（修正前）預覽於 http://192.168.72.119:8935/ 供修正前後對照。正式站 https://shen-yang-tw.github.io/ai-template/ 維持不變（交付前以 git diff 檢查 main 無 app 變更）。
- 公開提醒：區網連結僅供同網段電腦／手機驗收；知道連結的人都能看，請勿輸入機密或個資。

## 6. 截圖、錄影、獨立評分與交付
- 截圖：`screenshots/stage7-baseline-living-desktop.png`、`stage7-baseline-living-mobile.png`、`stage7-worker-{a,b,c}-living-desktop.png`、`-mobile.png`、`stage7-worker-{a,b,c}-rotated.png`、`stage7-compare-{a,b,c}.png`（before/after 並列）與 `stage7-worker-{a,b,c}-rotation.gif`、`stage7-compare.gif`。
- 稽核：`scripts/stage7-preview-audit.mjs` 逐份量測五項指標（DOM rect、z-index、elementFromPoint、PSV drag yaw、視差 transform、接縫梯度/資產 variant），寫入 `evidence/stage7-audit-{baseline,a,b,c}.json`。
- 獨立評分：工廠監督者 Qwen（`openrouter/qwen/qwen3.8-flash`，非執行者）依 `factory/SCORING.md`（目標40／品質20／驗證20／合規20）逐一評分 A/B/C 三份預覽（0–100、PASS/FAIL 不設門檻、給排名與理由），輸入為各份稽核數值、修正前後截圖描述/contact sheet 與工人 diff；輸出 `evidence/stage7-independent-score-qwen.json`。評分基於實測，不得放水。
- 交付文件：`README-DELIVERY-STAGE7.md`（或 README-DELIVERY 附錄）含派工紀錄（三模型/會話/煙霧/成本/diff）、三份預覽連結、baseline 與三份修正前後截圖與 GIF、五項實測比較表、獨立評分排名、已知限制；更新 `HANDOVER-STATE.md`、`TDD.md`、`evidence/cost-evidence-stage7.txt`；不修改正式站 app。等待使用者選擇最佳預覽後才合併。
- 完成旗標：`evidence/stage7-preview.flag`（等待使用者選擇，不合併）。
