#!/usr/bin/env python3
"""Completion phone-notification gate.

Policy (DELIVERY.md): a task is not "done" until the completion notification was
actually pushed to the phone. This gate verifies the notify config is present and
valid, and (with --send) performs a REAL send to prove delivery works.

Usage:
  python3 factory/notify_phone_check.py --config factory/notify-config.json
  python3 factory/notify_phone_check.py --config factory/notify-config.json --send --message "測試：完工通知"
"""
from __future__ import annotations
import argparse, json, subprocess, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--config', default=str(HERE / 'notify-config.json'))
    ap.add_argument('--log', default=str(HERE / 'evidence' / 'phone-notify.log'))
    ap.add_argument('--send', action='store_true', help='perform a real test send')
    ap.add_argument('--message', default='完工通知測試（factory）')
    args = ap.parse_args()

    print('=== 完成發手機通知檢查 ===')
    ok = True
    cfg_path = Path(args.config)
    cfg = {}
    if cfg_path.exists():
        try:
            cfg = json.loads(cfg_path.read_text(encoding='utf-8'))
        except Exception as e:
            print(f'[FAIL] 通知設定無法解析：{e}')
            return 1
    else:
        print(f'[FAIL] 找不到通知設定：{cfg_path}')
        return 1

    provider = (cfg.get('provider') or '').lower()
    print(f'config: {cfg_path}')
    print(f'provider: {provider or "(unset)"}')
    if provider == 'ntfy':
        has_dest = bool(cfg.get('topic'))
        print(f'topic: {cfg.get("topic", "") or "(unset)"}')
    elif provider == 'webhook':
        has_dest = bool(cfg.get('url'))
        print(f'url: {cfg.get("url", "") or "(unset)"}')
    else:
        has_dest = False
    print(f'config_valid: {"PASS" if has_dest else "FAIL"}')
    ok = ok and has_dest

    if args.send:
        print('--send: 進行真實傳送 ...')
        r = subprocess.run([sys.executable, str(HERE / 'notify_phone.py'),
                            '--config', str(args.config), '--log', str(args.log),
                            '--message', args.message, '--title', '工廠完工通知（驗證）'])
        sent = r.returncode == 0
        print(f'real_send: {"PASS" if sent else "FAIL"}')
        ok = ok and sent
    else:
        log = Path(args.log)
        has_log = log.exists() and any('status=2' in l for l in log.read_text(encoding='utf-8', errors='replace').splitlines())
        print(f'recent_success_log: {"PASS" if has_log else "FAIL"}（未加 --send 時以此為準）')
        ok = ok and has_log

    if ok:
        print('[PASS] 手機通知設定有效，且已實際送出（完成即通知）。')
        return 0
    print('[BLOCKED] 手機通知未設定或未實際送出；不算完成。')
    return 1


if __name__ == '__main__':
    raise SystemExit(main())
