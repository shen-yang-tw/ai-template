# 規格變更：兩個監督者必須最強模型（弱模型只能當工人）

- 日期：2026-12-29（Asia/Taipei）
- 類型：工廠規格修改 + 新增程式檢查 + 監督者交棒 + 實跑證據

## 1. 規格修改（檔案）
- `AGENTS.md`：硬閘門新增「**監督者必須最強模型**」：工廠／專案監督者都必須為 strong；**弱模型不得擔任或暫代監督者，弱模型只能當工人**；弱模型佔監督位＝程式擋下。
- `factory/DISPATCH.md`：新增硬閘門（監督者必須最強模型）＋程式檢查指令；強模型全用完應停工等回復，不得由弱模型頂替。
- `factory/SUPERVISOR.md`：共同鐵律新增第 2 條（監督者須 strong，弱模型只能當工人）。
- `factory/templates/HANDOVER-TEMPLATE.md`：開工前檢查新增「已執行監督者強度程式檢查」。
- `factory/run_all_gates.py`：入口總閘門新增 `supervisor_strength`。

## 2. 新增程式／資料
- `factory/supervisor_strength_check.py`（監督者強度閘門）
- `factory/model-strength.json`（模型強度分級：weak／strong 判定來源）

判定規則：weak＝符合 weak 樣式（`free`/`tiny`/`mini`/`nano`/`lightning`/`big-pickle` …）或在 weak 清單；strong＝strong 清單或 strong 樣式（`claude`/`gpt-`/`gemini-3`/`qwen3.8`/`glm-5.4`/`deepseek-v4.1` …）；其餘 unknown（不得任監督者）。

## 3. 實跑證據

### 3.1 監督者強度閘門
```
# 合規樣本（兩位皆 strong）
$ python3 factory/supervisor_strength_check.py --registry /tmp/ssc/strong.md
[PASS] 工廠監督者_is_strong tier=strong
[PASS] 專案監督者_is_strong tier=strong
[PASS] 兩位監督者皆為最強（strong）等級；弱模型僅用於工人。        EXIT=0

# 弱模型佔監督位（原指派型態）＋弱模型暫代
$ python3 factory/supervisor_strength_check.py --registry /tmp/ssc/weak.md
[FAIL] 工廠監督者_is_strong tier=weak
[FAIL] 專案監督者_is_strong tier=weak
[FAIL] 疑似以弱模型暫代監督者：opencode/iceman-free
[BLOCKED] 監督者強度檢查失敗：3 項。弱模型不得頂替監督者，弱模型只能當工人。  EXIT=1
```
（實務上，修改前的 `factory/supervisor-registry.md` 指派 `particle-1:free`／`iceman-free` 亦得到相同 `[FAIL]`。）

### 3.2 監督者交棒（登記檔）
```
工廠監督者： openrouter/particle-ai/particle-1:free (weak)  →  openrouter/qwen/qwen3.8-flash (strong)
專案監督者： opencode/iceman-free (weak)                    →  openrouter/z-ai/glm-5.4 (strong)
新監督者實測： SMOKE_OK 6*7=42
  qwen3.8-flash 會話 ses_d3df17096ffeQESAXtvzO0Jgyq
  glm-5.4       會話 ses_d3df16248ffexnFveI6VCTgLuA
```

### 3.3 交棒後閘門（全綠）
```
$ python3 factory/supervisor_strength_check.py --repo-root .
[PASS] 工廠監督者_is_strong tier=strong
[PASS] 專案監督者_is_strong tier=strong
[PASS] 兩位監督者皆為最強（strong）等級；弱模型僅用於工人。        EXIT=0

$ python3 factory/run_all_gates.py --repo-root .
[PASS] preflight_registry
[PASS] supervisor_selection
[PASS] supervisor_strength
[PASS] all gates passed.                                     EXIT=0
```

### 3.4 完工手機通知（本規則要求）
```
$ python3 factory/notify_phone.py --title "工廠規格更新完成" --message "..."
http_status: 200  message_id: 6XGD3gtRckgf
[PASS] 手機通知已送出。                                       EXIT=0
```

## 4. 證據檔
- `factory/evidence/spec-20261229-supervisor-strength/`（strength_FAIL_weak.txt、strength_PASS_strong.txt、strength_PASS_registry.txt、entry_gate.txt）
- `factory/evidence/phone-notify.log`
- 登記檔：`factory/supervisor-registry.md`（目前指派＋檢查與交接歷史已更新）
