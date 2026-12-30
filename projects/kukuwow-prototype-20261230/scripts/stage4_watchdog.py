#!/usr/bin/env python3
"""酷酷窩第四階段看門狗（中斷自動續跑＋預覽伺服器健康檢查）。

- 監控專案最新檔案活動時間；超過 --stale 秒沒有活動且尚未完成（無 evidence/stage4-complete.flag）時，
  自動以 `opencode run -m openrouter/deepseek/deepseek-v4.1-flash-1214` 啟動接手會話續跑第四階段。
- 同時檢查本機預覽伺服器 127.0.0.1:8931；若不在線就以 setsid nohup 重啟 scripts/serve.py 並記 PID。
- 所有事件寫入 evidence/stage4-watchdog.log（附時間、PID、判定與指令）。

用法：
  python3 scripts/stage4_watchdog.py                 # 常駐看門狗
  python3 scripts/stage4_watchdog.py --once --dry-run # 單次檢查（不真的啟動續跑會話，用於驗證偵測）
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import socket
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REPO = ROOT.parent.parent
EVID = ROOT / "evidence"
LOG = EVID / "stage4-watchdog.log"
DONE_FLAG = EVID / "stage4-complete.flag"
HEARTBEAT = EVID / "stage4-heartbeat.txt"
PIDFILE = EVID / "stage4-watchdog.pid"
PROMPT_FILE = Path("/tmp/opencode/stage4-watchdog-prompt.txt")


def now() -> str:
    return dt.datetime.now().isoformat(timespec="seconds")


def log(msg: str) -> None:
    EVID.mkdir(parents=True, exist_ok=True)
    line = f"[{now()}] {msg}"
    with LOG.open("a", encoding="utf-8") as f:
        f.write(line + "\n")
    print(line, flush=True)


def port_open(host: str, port: int) -> bool:
    try:
        with socket.create_connection((host, port), timeout=1.5):
            return True
    except OSError:
        return False


def ensure_server() -> str:
    if port_open("127.0.0.1", 8931):
        return "server_ok"
    try:
        subprocess.Popen(
            ["setsid", "nohup", "python3", "scripts/serve.py", "8931", "0.0.0.0"],
            cwd=str(ROOT),
            stdout=open("/tmp/opencode/kukuwow-proto.log", "a"),
            stderr=subprocess.STDOUT,
            start_new_session=True,
        )
        time.sleep(1.2)
        ok = port_open("127.0.0.1", 8931)
        log(f"SERVER_RESTART ok={ok} url=http://127.0.0.1:8931/ log=/tmp/opencode/kukuwow-proto.log")
        return f"server_restart_ok={ok}"
    except Exception as exc:  # noqa: BLE001
        log(f"SERVER_RESTART_FAIL {exc}")
        return f"server_restart_fail={exc}"


def latest_activity_ts() -> float:
    newest = 0.0
    skip_dirs = {"node_modules", ".next", "out", ".git"}
    for base in (ROOT, EVID):
        if not base.exists():
            continue
        for dirpath, dirnames, filenames in os.walk(base):
            dirnames[:] = [d for d in dirnames if d not in skip_dirs]
            for fn in filenames:
                try:
                    p = Path(dirpath) / fn
                    if p == HEARTBEAT:
                        continue
                    t = p.stat().st_mtime
                    if t > newest:
                        newest = t
                except OSError:
                    continue
    try:
        if HEARTBEAT.exists():
            newest = max(newest, HEARTBEAT.stat().st_mtime)
    except OSError:
        pass
    return newest


def write_prompt() -> Path:
    PROMPT_FILE.parent.mkdir(parents=True, exist_ok=True)
    PROMPT_FILE.write_text(
        "你是酷酷窩第四階段看門狗自動啟動的續跑會話（專案監督者 openrouter/deepseek/deepseek-v4.1-flash-1214）。\n"
        "請先讀 projects/kukuwow-prototype-20261230/HANDOVER-STAGE4.md、SDD-STAGE4.md、evidence/stage4-watchdog.log，"
        "檢查目前 git 狀態與 evidence/ 的進度，直接從尚未完成處繼續做完第四階段 18 項（不逐條問使用者）。\n"
        "硬規則：工人免費優先（已用 opencode/deepseek-v4.1-flash-free 會話 ses_d3ae7159cffeU3A506aG6K4dy2 cost 0，勿直接切付費工人）、"
        "付費只給監督者；每筆派工與評分更新 evidence/cost-evidence-stage4.txt；"
        "完成 e2e／語言／真連線／OAuth 官方頁證據／截圖／部署站實測／README-DELIVERY.md／HANDOVER-STATE.md／TDD.md 後，"
        "執行 run_all_gates.py --sdd SDD-STAGE4.md --notify 11/11 PASS、手機通知、commit+push origin main，"
        "最後在 evidence/stage4-complete.flag 寫入完成時間。\n",
        encoding="utf-8",
    )
    return PROMPT_FILE


def launch_continuation() -> str:
    prompt_file = write_prompt()
    out_file = EVID / f"watchdog-continue-{dt.datetime.now().strftime('%Y%m%d-%H%M%S')}.json"
    cmd = [
        "opencode", "run", "-m", "openrouter/deepseek/deepseek-v4.1-flash-1214",
        "--title", "酷酷窩第四階段看門狗自動續跑", "--format", "json",
        prompt_file.read_text(encoding="utf-8"),
    ]
    log(f"WATCHDOG_RESTART cmd='opencode run -m openrouter/deepseek/deepseek-v4.1-flash-1214 --title 酷酷窩第四階段看門狗自動續跑 --format json <prompt>' output={out_file.name}")
    try:
        with out_file.open("w", encoding="utf-8") as fo:
            proc = subprocess.Popen(cmd, cwd=str(REPO), stdout=fo, stderr=subprocess.STDOUT, start_new_session=True)
        log(f"WATCHDOG_RESTART_STARTED pid={proc.pid} output={out_file.name}")
        return f"restart_pid={proc.pid}"
    except Exception as exc:  # noqa: BLE001
        log(f"WATCHDOG_RESTART_FAIL {exc}")
        return f"restart_fail={exc}"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--interval", type=int, default=30)
    ap.add_argument("--stale", type=int, default=1800, help="秒；超過此時間沒有檔案活動視為中斷（預設 420 秒）")
    ap.add_argument("--max-restarts", type=int, default=2)
    ap.add_argument("--once", action="store_true")
    ap.add_argument("--dry-run", action="store_true", help="只記錄判定，不真的啟動續跑會話")
    args = ap.parse_args()

    EVID.mkdir(parents=True, exist_ok=True)
    PIDFILE.write_text(str(os.getpid()) + "\n", encoding="utf-8")
    log(f"WATCHDOG_START pid={os.getpid()} interval={args.interval}s stale={args.stale}s dry_run={args.dry_run} complete_flag={DONE_FLAG.exists()}")
    restarts = 0
    while True:
        if DONE_FLAG.exists():
            log("WATCHDOG_DONE detected evidence/stage4-complete.flag — stop watchdog")
            return 0
        HEARTBEAT.write_text(now() + "\n", encoding="utf-8")
        server = ensure_server()
        newest = latest_activity_ts()
        age = time.time() - newest if newest else 10**9
        stale = age >= args.stale
        log(f"WATCHDOG_CHECK activity_age={int(age)}s stale={stale} {server} restarts={restarts}")
        if stale:
            if args.dry_run:
                log(f"WATCHDOG_DETECTED_STALE (dry-run) age={int(age)}s >= {args.stale}s -> 將啟動續跑會話")
                return 0
            if restarts >= args.max_restarts:
                log(f"WATCHDOG_MAX_RESTARTS reached {restarts}; waiting for manual/final flag")
            else:
                restarts += 1
                launch_continuation()
                time.sleep(20)
        if args.once:
            return 0
        time.sleep(max(5, args.interval))


if __name__ == "__main__":
    raise SystemExit(main())
