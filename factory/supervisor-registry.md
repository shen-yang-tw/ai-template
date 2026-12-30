# supervisor-registry - 監督者唯一登記檔

> 本檔是**全工作區唯一真相**。所有 AI 開工前必須先讀本檔，不准各自建立其他登記檔，也不准憑感覺自稱監督者。
> 規則：工廠監督者與專案監督者必須由**不同 AI／模型**擔任，嚴禁兼任（暫代亦同）。**兩個監督者都必須是最強（strong）等級模型；弱模型（weak）不得擔任或暫代監督者，弱模型只能當工人（等級見 `factory/model-strength.json`）。** 監督者偏好：**先測 Gemini 免費→可用則當工廠監督者、不可用則用 Qwen；專案監督者用 DeepSeek；後續工人先免費再付費。** 備援鏈**不可留空**，至少須保留實測可用備援模型；額度耗盡（`429`／`provider.free-limit`／≤ 15% 預警）時立即依序切換並更新本檔。

## 目前指派（最後更新：2026-12-30 第十一階段 使用者指定）
> **USER_SUPERVISOR_OVERRIDE_NO_QWEN=1**｜使用者指定覆蓋（2026-12-30 第十一階段）：監督者＝工廠 DeepSeek V4.1（`openrouter/deepseek/deepseek-v4.1-flash`）、專案 `openrouter/deepseek/deepseek-v4.1-flash-1214`，**不用 Qwen**；兩位皆 strong、不同模型，允許同 DeepSeek 家族（使用者指令優先於舊偏好規則）。


| 角色 | 目前使用模型 | 來源／執行環境 | 實測狀態與額度 | 備援順序（實測） |
| --- | --- | --- | --- | --- |
| **工廠監督者** | `openrouter/deepseek/deepseek-v4.1-flash` | OpenRouter（強模型池，DeepSeek V4.1） | **正常（strong）**：`SMOKE_OK 6*7=42`（`ses_d3df17096ffeQESAXtvzO0Jgyq`）。偏好規則：**先測 Gemini 免費 → 實測 0%／`RESOURCE_EXHAUSTED` 不可用 → 改用 Qwen**（`factory/evidence/spec-20261229-supervisor-preference/gemini_free_test.txt`） | 1. Gemini（0%，待 2027-01-05 回復；回復後依偏好優先回任）<br>2. `openrouter/z-ai/glm-5.4`（strong，`SMOKE_OK`，`ses_d3df16248ffexnFveI6VCTgLuA`） |
| **專案監督者** | `openrouter/deepseek/deepseek-v4.1-flash-1214` | OpenRouter（強模型池，DeepSeek） | **正常（strong）**：`SMOKE_OK 6*7=42`（`ses_d3de8b915ffevn0zzEwnP1FPMT`）；本會話持續回應並操作工具。偏好規則：**專案監督者用 DeepSeek** | 1. `openrouter/deepseek/deepseek-v4.1-flash`（strong，同家族付費備援）<br>2. Gemini（0%，待 2027-01-05 回復） |
| **工人（輪替）** | `opencode/iceman-free` → `opencode/hy4-flash-free` → `openrouter/z-ai/glm-5.3:free` | 免費池（使用者指定第十一階段白名單） | **政策：工人只用三個指定免費模型，不准付費工人**（第十一階段實測：iceman-free `SMOKE_OK` cost0 `ses_d387a14ebffezOQdfOp82w3NK1`；hy4-flash-free `SMOKE_OK` cost0 `ses_d387a01daffebjM9Qw8VlspTAk`；glm-5.3:free 40s timeout/429重試 cost0 `ses_d3879ea88ffepxf9afF556Y24c`） | 1. `opencode/iceman-free`（免費）<br>2. `opencode/hy4-flash-free`（免費）<br>3. `openrouter/z-ai/glm-5.3:free`（免費） |
| **美術檢查員（選配）** | 尚無（待監督者圖片辨認固定測試圖備妥後實測） | — | `待實測`（`factory/supervisor-benchmark/images/` 尚無測試圖；本專案視覺以客觀截圖尺寸／溢出檢測＋監督者唯讀審查佐證） | — |

> 說明：依偏好規則「**先測 Gemini 免費，可用則當工廠監督者，不可用則用 Qwen；專案監督者用 DeepSeek；後續工人先免費再付費**」——Gemini 免費實測 0%／`RESOURCE_EXHAUSTED` 不可用，故工廠監督者為 `openrouter/qwen/qwen3.8-flash`（Qwen 家族，strong）；專案監督者為 `openrouter/deepseek/deepseek-v4.1-flash-1214`（DeepSeek 家族，strong）；兩者不同模型、不同家族，符合嚴禁兼任與「監督者必須最強模型」。工人改為**免費優先**（`opencode/deepseek-v4.1-flash-free`），額度用完才切付費備援。**weak（免費池）不得擔任或暫代監督者，只能當工人**。等級見 `factory/model-strength.json`；程式檢查 `python3 factory/supervisor_strength_check.py` 與 `python3 factory/supervisor_preference_check.py`。

## 來源與模型連通性實測紀錄（2026-12-29 20:32–20:36 Asia/Taipei）

| 日期 | 來源／模型 | 實測狀態 | 原始錯誤／證據 | 處置 |
| --- | --- | --- | --- | --- |
| 2026-12-28 | OpenRouter | **主會話正常** | 先前記錄無法連通；本次 Orca 主會話即透過 OpenRouter 的 `deepseek/deepseek-v4.1-flash-1214` 運作並完成工具呼叫 | 作為本次工人會話來源 |
| 2026-12-29 20:33 | `opencode/flint-v1.1-free` | **429 額度用完** | `provider.free-limit` / `Free usage limit reached`，`retryAfterMs=4176000`（約 69.6 分鐘），會話 `ses_d3e35fd99fferslG2ZDX8ImUNy` | 專案監督者自動交接至 `opencode/iceman-free` |
| 2026-12-29 20:33 | `opencode/iceman-free` | **正常（cost 0）** | `SMOKE_OK 6*7=42`（`ses_d3e35fdb1ffe3vS3VcaDJLBVez`） | 接任專案監督者 |
| 2026-12-29 20:33 | `opencode/nemotron-3.5-lightning-free` | **正常（cost 0）** | 第 1 次 `SMOKE_OK 6*7=42`（`ses_d3e35d7d7ffetLCj9LEfRhgUEu`）；第 2 次因先呼叫工具，下一步回 429（`retryAfterMs=4167000`）；改於 `/tmp/opencode` 純文字唯讀評分成功（`ses_d3e346a2cffesmfgVeHE39iHFF`） | 接任工廠監督者；評分時使用純文字唯讀提示以免觸發額外工具步驟 |
| 2026-12-29 20:33 | `opencode/deepseek-v4.1-flash-free` | **重試後正常** | 第 1 次先回 429（`retryAfterMs=3703000`），插件自動重試後 `SMOKE_OK 6*7=42`（`ses_d3e35d7b8ffebvIXqnOQSpcVnk`，工具回報 cost 0.0018）；第 2 次 `DISPATCH_TEST_OK`（`ses_d3e353a7affeTF388R5E2bhCgg`，cost 0.00016） | 列為備援 |
| 2026-12-29 20:33 | `opencode/muse-ember-1.1-free` | **429 額度用完** | `FreeUsageLimitError`、`retryAfterMs=3941000`（會話 `ses_d3e35d864ffe9sGh0TvuhUJykU`） | 暫停派工，待回復 |
| 2026-12-29 20:33 | `opencode/nemotron-3.5-super-vl-free` | **429 額度用完** | `FreeUsageLimitError`、`retryAfterMs=3776000`（會話 `ses_d3e35d7ceffeohpjXOmMgN0ZjS`） | 暫停派工，待回復 |
| 2026-12-29 20:33 | `opencode/big-pickle` | **429 額度用完** | `FreeUsageLimitError`、`retryAfterMs=4282000`（會話 `ses_d3e35d7d3ffel804ZSQHn7OO2S`） | 暫停派工，待回復 |
| 2026-12-29 20:33 | `opencode/hy4-flash-free` | **429 額度用完** | `FreeUsageLimitError`、`retryAfterMs=4087000`（會話 `ses_d3e35d7e1ffeiqFRjcXyomjclB`） | 暫停派工，待回復 |
| 2026-12-29 20:33 | `opencode/mimo-v2.6-flash-free` | **429 額度用完** | `FreeUsageLimitError`、`retryAfterMs=3838000`（會話 `ses_d3e35d7d6ffeN19a7zYdKi6l15`） | 暫停派工，待回復 |
| 2026-12-29 20:44 | `openrouter/recursive/flint-v1.1:free` | **可用（短回覆）／大型審查逾時** | `SMOKE_OK 6*7=42`（`ses_d3e29086fffeHrbLZJZynPmFD6`，cost 0）；SDD 審查串流 120 秒未完成即逾時（`ses_d3e287481ffegHTcElnMnUB7pk`） | 改用非長時間推理的免費模型 |
| 2026-12-29 20:44–20:48 | `openrouter/particle-ai/particle-1:free` | **正常（cost 0）** | `SMOKE_OK`（`ses_d3e268948ffeEcYIegyR5iQgqF`）；SDD 初評 78 分（`ses_d3e22f498ffeuRJrPadYbhK1Zj`）；v1.1 複評 85 分（`ses_d3e1eff13ffeyHvoD0Q7tR5jiP`）；一次上游 429 等待後重試成功 | 接任工廠監督者，進行規格閘門獨立審查 |
| 2026-12-29 20:43 | `openrouter/nvidia/nemotron-3.5-lightning:free` | **正常（短回覆，cost 0）** | `SMOKE_OK`（`ses_d3e26893dffeG1pu27VHg812Y8`）；大型審查推理 88 秒未完成即逾時（`ses_d3e2468e0ffeK6sbtsiZLXdrgN`） | 列為工廠監督者備援 |
| 2026-12-29 20:42 | `opencode/deepseek-v4.1-flash-free` | **429 額度用完** | 第 3 次呼叫回 `FreeUsageLimitError`，`retryAfterMs=4000000`（會話 `ses_d3e1d2b1...` 未完成） | 暫停派工，待回復 |
| 2026-12-29 20:38 | `agy`（Gemini Models） | **429 配額耗盡** | `RESOURCE_EXHAUSTED (code 429): Individual quota reached`，156 小時後重置 | 不再呼叫，待回復 |
| 2026-12-29 20:34 | `agy`（Gemini Models） | **0% 額度用完** | `agy usage` → `Weekly Limit Remaining 0%`（重置 `2027-01-05T01:18:33Z`）；交接前最後一次純文字回覆 `SMOKE_OK 6*7=42` | 工廠監督者自動交接至 `opencode/nemotron-3.5-lightning-free` |
| 2026-12-29 | `ollama`（本地端） | **未安裝** | `command -v ollama` → 無輸出（前次紀錄 `NO_OLLAMA`） | 無本地端備援可用（誠實註記） |

## 檢查與交接歷史

| 日期 | 事件 | 舊模型 → 新模型 | 實測證據與理由 | 紀錄者／會話 ID |
| --- | --- | --- | --- | --- |
| 2026-12-28 | 初始登記 | — → Gemini（工廠）／DeepSeek V4.1 Flash（專案） | 使用者指定初始雙監督者配置 | 工廠 v2.0 遷移 |
| 2026-12-29 | **額度耗盡自動換模** | 專案監督者：`opencode/deepseek-v4.1-flash-free` → `opencode/flint-v1.1-free`<br>工人：`opencode/big-pickle` → `opencode/iceman-free` | 舊模型實測回傳 `429`（`provider.free-limit`）；新模型實測 `SMOKE_OK 6*7=42`、cost 0，且符合嚴禁兼任原則 | 工廠監督者（Gemini Helium High）接續修正 |
| 2026-12-29 20:36 | **額度耗盡自動換模（本次專案）** | 工廠監督者：Gemini（Antigravity）→ `opencode/nemotron-3.5-lightning-free`<br>專案監督者：`opencode/flint-v1.1-free` → `opencode/iceman-free` | Gemini `agy usage` 顯示 0%；`flint-v1.1-free` 回 429 `retryAfterMs=4176000`；新監督者皆實測 `SMOKE_OK 6*7=42` 且 factory/project 不同家族，工人為主會話 DeepSeek 1214，符合嚴禁兼任 | 工人會話 `ses_d3e364b5fffenqGvcefv2B7MtI`（Orca 主會話）紀錄；交接依 `QUOTA.md` 執行 |

| 2026-12-29 21:07–21:23 | **本專案完成交付** | 工廠監督者 `particle-1:free` 維持；專案監督者 `iceman-free` 維持；工人主會話 DeepSeek 1214 | 規格閘門 97 PASS；三閘門獨立評分 95／97／96、overall_pass=true；GitHub Pages run 52529385188 上線 HTTP 200；部署後 Chrome 實測 8/8；`README-DELIVERY.md` 與 `HANDOVER-STATE.md` 完成 | 工人會話 `ses_d3e364b5fffenqGvcefv2B7MtI` 紀錄；評分證據在 `projects/orange-cat-stars-catch-20261229/evidence/` |
| 2026-12-29 21:42 | **工廠規格更新（免費優先／nohup 常駐／完工手機通知）** | 模型不變 | 新增 `factory/free_before_paid_check.py`、`factory/server_keepalive_check.py`、`factory/notify_phone.py(+_check)`；三項皆實跑通過/擋下並留證（`factory/evidence/spec-20261229-free-nohup-notify/`）；線上全付費鏈在免費模型尚有可用時會 `[FAIL] free_before_paid` | 工人會話 `ses_d3e364b5fffenqGvcefv2B7MtI` |
| 2026-12-29 21:50 | **工廠規格更新（監督者必須最強模型）＋監督者交棒** | 工廠監督者：`particle-1:free`（weak）→ `openrouter/qwen/qwen3.8-flash`（strong）<br>專案監督者：`iceman-free`（weak）→ `openrouter/z-ai/glm-5.4`（strong） | 新硬閘門「兩個監督者必須最強模型；弱模型不得頂替；弱模型只能當工人」；新監督者實測 `SMOKE_OK 6*7=42`（`ses_d3df17096ffeQESAXtvzO0Jgyq` / `ses_d3df16248ffexnFveI6VCTgLuA`）；`supervisor_strength_check.py` 對舊指派 `[FAIL]`、對新指派 `[PASS]` | 工人會話 `ses_d3e364b5fffenqGvcefv2B7MtI` |
| 2026-12-29 22:00 | **工廠規格更新（監督者偏好）＋專案監督者改 DeepSeek** | 工廠監督者：維持 `openrouter/qwen/qwen3.8-flash`（Gemini 免費 0% 不可用）<br>專案監督者：`openrouter/z-ai/glm-5.4` → `openrouter/deepseek/deepseek-v4.1-flash-1214`（DeepSeek）<br>工人：改為**免費優先** `opencode/deepseek-v4.1-flash-free` → 付費備援 | 新偏好規則「先測 Gemini 免費→可用當工廠監督、不可用 Qwen；專案 DeepSeek；工人先免費再付費」；Gemini 實測 0%／`RESOURCE_EXHAUSTED`；DeepSeek 監督者 `SMOKE_OK 6*7=42`（`ses_d3de8b915ffevn0zzEwnP1FPMT`）；新增 `factory/supervisor_preference_check.py`（舊指派 `[FAIL]`、新指派 `[PASS]`） | 工人會話 `ses_d3e364b5fffenqGvcefv2B7MtI` |

## 定期檢查規則
- 頻率：每週一次，或新模型重大發布／發生額度耗盡事件時（不天天檢查燒額度）。
- 流程：候選與現任做同一套 `factory/supervisor-benchmark/` 固定測試集 → 另一位監督者交叉評分 → 於專案階段之間更新本檔，舊監督者降為備援。

| 2026-12-30 | **使用者指定監督者覆蓋（第十一階段）** | 工廠監督者：`openrouter/qwen/qwen3.8-flash` → `openrouter/deepseek/deepseek-v4.1-flash`（DeepSeek V4.1）；專案監督者維持 `openrouter/deepseek/deepseek-v4.1-flash-1214` | 使用者明確指令：工廠 DeepSeek V4.1、專案 deepseek-v4.1-flash-1214，不用 Qwen；兩者不同模型（同 DeepSeek 家族），付費只給兩位監督者、工人維持三指定免費白名單；`USER_SUPERVISOR_OVERRIDE_NO_QWEN=1` 記錄於本檔；工廠監督實測見 `projects/kukuwow-prototype-20261230/evidence/stage11-factory-smoke.json` | 專案監督者 `ses_d38a8c18dffe8jQZ60DXPbZ8xR` |
