# 規格變更：免費先用完再付費／nohup 常駐／完工手機通知（附證據）

- 日期：2026-12-29（Asia/Taipei）
- 類型：工廠規格修改 + 新增程式檢查 + 實跑證據

## 1. 規格修改（檔案）
- `AGENTS.md`：硬閘門新增三條（免費優先、nohup 常駐、完工手機通知）；入口總閘門清單同步。
- `factory/QUOTA.md`：新增「硬閘門（免費先用完再付費）」與程式檢查指令。
- `factory/DELIVERY.md`：交付項 1 新增 nohup 常駐要求；新增第 7 項（完工手機通知）與第 8 項（免費優先）。
- `factory/templates/HANDOVER-TEMPLATE.md`：總帳硬閘門新增三個勾選項。
- `factory/run_all_gates.py`：入口總閘門新增 `--keepalive-port`、`--chain-config`、`--exhausted`、`--free-candidates`、`--notify`。

## 2. 新增程式（檔案）
- `factory/free_before_paid_check.py`（免費模型先用完再付費）
- `factory/server_keepalive_check.py`（伺服器 nohup 背景保持）
- `factory/notify_phone.py`（發送手機通知）+ `factory/notify_phone_check.py`（通知閘門）
- `factory/notify-config.json`（通知設定，預設 ntfy）

## 3. 實跑證據

### 3.1 免費先用完再付費
```
$ python3 factory/free_before_paid_check.py --config /tmp/fbp/good.json        # 免費在前、付費在後
[PASS] 免費模型排在付費模型之前（免費先用完再付費）。                EXIT=0

$ python3 factory/free_before_paid_check.py --config /tmp/fbp/bad.json         # 付費排在仍可用的免費之前
[FAIL] 付費模型 openrouter/qwen/qwen3.8-flash 排在某個「尚未用完」的免費模型 opencode/iceman-free 之前
[BLOCKED] 免費優先未滿足（1 項）。                                   EXIT=1

$ python3 factory/free_before_paid_check.py --config ~/.config/opencode/rate-limit-fallback.json \
      --free-candidates opencode/iceman-free                                   # 目前線上的全付費鏈
[FAIL] 仍有可用免費模型 ['opencode/iceman-free'] 未排在付費模型之前      EXIT=1

$ python3 factory/free_before_paid_check.py --config ~/.config/opencode/rate-limit-fallback.json \
      --exhausted "opencode/iceman-free,opencode/deepseek-v4.1-flash-free"     # 免費全部用完→付費可接受
[PASS] 鏈內無免費模型；若所有免費模型皆已用完，付費優先可接受。          EXIT=0
```

### 3.2 伺服器 nohup 背景保持
```
$ setsid nohup python3 -m http.server 8877 --bind 127.0.0.1 --directory /tmp/opencode/keepalive-test > log 2>&1 &
$ python3 factory/server_keepalive_check.py --url http://127.0.0.1:8877/index.html --port 8877
http_status: 200 ; listeners_on_port_8877: [3154840]
  pid=3154840 name=python3 ppid=... sighup_ignored=True tty="?"
[PASS] 伺服器以 nohup 背景常駐、可連線，關閉終端機後仍可服務手機。       EXIT=0

# 未以 nohup 啟動（setsid 但 SIGHUP 未忽略）
  pid=3154984 sighup_ignored=False tty="?"
  [FAIL] pid 3154984 未忽略 SIGHUP（未以 nohup 啟動）。              EXIT=1
# 程序已停止
reachable: FAIL ; listeners: []
[BLOCKED] 伺服器未以 nohup 背景常駐或不可連線；退回。                   EXIT=1
```

### 3.3 完工發手機通知（真實送出）
```
$ python3 factory/notify_phone.py --title "工廠完工通知" --message "..."
http_status: 200  message_id: jLrw165E2avz
[PASS] 手機通知已送出。                                              EXIT=0

$ python3 factory/notify_phone_check.py --send --message "..."
provider: ntfy ; topic: ai-factory-complete-shenny-7f3a2c
config_valid: PASS ; real_send: PASS
[PASS] 手機通知設定有效，且已實際送出（完成即通知）。                    EXIT=0
```
（未發通知或送出失敗＝閘門 FAIL，不算完成。）

### 3.4 入口總閘門整合
```
$ python3 factory/run_all_gates.py --repo-root . --server-url http://127.0.0.1:8877/index.html \
    --keepalive-port 8877 --chain-config /tmp/fbp/good.json --notify
=== ENTRY GATE SUMMARY ===
[PASS] preflight_registry
[PASS] supervisor_selection
[PASS] server_delivery
[PASS] server_keepalive
[PASS] free_before_paid
[PASS] notify_phone
[PASS] all gates passed.                                           EXIT=0

# 帶入違規鏈（付費排在仍可用的免費之前）
[FAIL] free_before_paid
[BLOCKED] 1 gate(s) failed. 規格評分/派工/部署/弱掃未過，不准動工或結束。 EXIT=1
```

## 4. 手機訂閱方式（給使用者）
1. 手機安裝 **ntfy** App（iOS／Android）。
2. 訂閱 topic：`ai-factory-complete-shenny-7f3a2c`（可於 `factory/notify-config.json` 改）。
3. 之後完工／需同意／額度用完／失敗都會推播到此手機。
4. 提醒：ntfy.sh 為公開服務，**知道 topic 的人都能看**，通知內容不含機密。

## 5. 證據檔
- `factory/evidence/spec-20261229-free-nohup-notify/`（各閘門輸出、整合閘門 BLOCKED 紀錄）
- `factory/evidence/phone-notify.log`（真實送出的時間／狀態／message id）
