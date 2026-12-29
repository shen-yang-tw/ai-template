# 規格變更：監督者偏好（Gemini 免費 → Qwen／專案 DeepSeek／工人先免費再付費）

- 日期：2026-12-29（Asia/Taipei）
- 類型：工廠規格修改 + 新增程式檢查 + 監督者重新指派 + 實跑證據

## 1. 規格修改（檔案）
- `AGENTS.md`：硬閘門新增「**監督者偏好與工人先免費再付費**」——工廠監督者先測 Gemini 免費，可用則用 Gemini、不可用則用 Qwen；專案監督者用 DeepSeek；後續工人先免費再付費。程式檢查 `python3 factory/supervisor_preference_check.py --repo-root .`。
- `factory/DISPATCH.md`：新增同名硬閘門與檢查指令。
- `factory/templates/HANDOVER-TEMPLATE.md`：開工前檢查新增「已執行監督者偏好程式檢查」。
- `factory/supervisor-registry.md`：規則與目前指派更新（見下）。
- `factory/run_all_gates.py`：入口新增 `supervisor_preference`。

## 2. 新增程式／資料
- `factory/supervisor_preference_check.py`（監督者偏好閘門，會自動跑 `agy usage` 判定 Gemini 免費是否可用）
- `factory/model-strength.json`：新增 `strong_models`（含 Gemini）；weak 改為明確清單＋輕量樣式（不再一律把 free 當 weak，Gemini 免費仍屬 strong）。

## 3. 實測：先測 Gemini 免費
```
$ agy usage
Gemini Models   Weekly Limit Remaining   0%   2027-01-05T01:18:33Z

$ agy --mode accept-edits --output-format json -p "Reply with exactly: SMOKE_OK"
AGY_ERROR: {"short_error":"RESOURCE_EXHAUSTED (code 429): Individual quota reached. ... Resets in 155h21m18s.", ...}
```
→ **Gemini 免費不可用**（0%／RESOURCE_EXHAUSTED）→ 依規則改用 **Qwen** 當工廠監督者。
（證據：`gemini_free_test.txt`）

## 4. 重新指派（`factory/supervisor-registry.md`）
| 角色 | 模型 | 依據 |
| --- | --- | --- |
| 工廠監督者 | `openrouter/qwen/qwen3.8-flash` | 偏好規則：Gemini 免費不可用→Qwen |
| 專案監督者 | `openrouter/deepseek/deepseek-v4.1-flash-1214` | 偏好規則：專案用 DeepSeek |
| 工人（輪替） | 免費優先 `opencode/deepseek-v4.1-flash-free` → 付費備援 `openrouter/z-ai/glm-5.3` | 偏好規則：工人先免費再付費 |

新監督者實測：DeepSeek `SMOKE_OK 6*7=42`（`ses_d3de8b915ffevn0zzEwnP1FPMT`）；Qwen `SMOKE_OK 6*7=42`（`ses_d3df17096ffeQESAXtvzO0Jgyq`）。

## 5. 程式閘門實跑

### 5.1 偏好閘門
```
# 通過（目前指派）
$ python3 factory/supervisor_preference_check.py --repo-root .
gemini_free: unavailable (agy usage 每週剩餘 0%)
[PASS] factory_supervisor_is_qwen ... 實際=openrouter/qwen/qwen3.8-flash
[PASS] project_supervisor_is_deepseek ... 實際=openrouter/deepseek/deepseek-v4.1-flash-1214
[PASS] worker_free_first ... primary=opencode/deepseek-v4.1-flash-free
[PASS] 監督者偏好符合…                                        EXIT=0

# 擋下：假設 Gemini 可用，但工廠監督者不是 Gemini
[FAIL] factory_supervisor_is_gemini Gemini 免費可用，工廠監督者須為 Gemini；實際=…qwen3.8-flash
[BLOCKED] 1 項                                                EXIT=1

# 擋下：專案監督者不是 DeepSeek
[FAIL] project_supervisor_is_deepseek 專案監督者須為 DeepSeek；實際=…glm-5.4
[BLOCKED]                                                 EXIT=1
```

### 5.2 入口總閘門（全綠）
```
$ python3 factory/run_all_gates.py --repo-root .
[PASS] preflight_registry
[PASS] supervisor_selection
[PASS] supervisor_strength
[PASS] supervisor_preference
[PASS] all gates passed.                                     EXIT=0
```

### 5.3 完工手機通知
```
$ python3 factory/notify_phone.py --title "工廠規格更新完成" --message "..."
http_status: 200  message_id: 1ASPAGdGZhOa  → [PASS]
```

## 6. 證據檔
- `factory/evidence/spec-20261229-supervisor-preference/`（gemini_free_test.txt、pref_PASS_registry.txt、pref_FAIL_gemini_available.txt、pref_FAIL_project_not_deepseek.txt、strength_PASS.txt、entry_gate_PASS.txt）
- `factory/evidence/phone-notify.log`
- `factory/supervisor-registry.md`（目前指派＋交接歷史）
