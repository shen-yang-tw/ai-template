#!/usr/bin/env python3
"""Send a completion notification to the user's phone.

Policy (DELIVERY.md): when a task finishes (or needs approval / hits a quota
wall / fails), the factory must push a notification to the phone so the user
does not miss it. Orca has no notification of its own, so the factory must send
one explicitly.

Providers:
- ntfy    : POST https://ntfy.sh/<topic>  (subscribe to <topic> in the ntfy app)
- webhook : POST <url> with JSON {"title":..., "message":...}

Config file (default: factory/notify-config.json):
  { "provider": "ntfy", "server": "https://ntfy.sh", "topic": "<topic>", "enabled": true }

Usage:
  python3 factory/notify_phone.py --message "完工：橘貓接星星已上線 https://..." --title "工廠完工"
"""
from __future__ import annotations
import argparse, json, sys, urllib.request, urllib.error
from datetime import datetime
from pathlib import Path

DEFAULT_CONFIG = Path(__file__).resolve().parent / 'notify-config.json'
DEFAULT_LOG = Path(__file__).resolve().parent / 'evidence' / 'phone-notify.log'


def load_config(path: Path) -> dict:
    if not path.exists():
        return {}
    try:
        return json.loads(path.read_text(encoding='utf-8'))
    except Exception:
        return {}


def send(cfg: dict, message: str, title: str, priority: str, tags: str, url_override: str | None):
    provider = (cfg.get('provider') or 'ntfy').lower()
    if url_override:
        url = url_override
        provider = 'ntfy' if 'ntfy' in url else provider
    elif provider == 'ntfy':
        server = cfg.get('server') or 'https://ntfy.sh'
        topic = cfg.get('topic') or ''
        if not topic:
            raise ValueError('ntfy topic 未設定（factory/notify-config.json）')
        url = f"{server.rstrip('/')}/{topic}"
    else:
        url = cfg.get('url') or ''
        if not url:
            raise ValueError('webhook url 未設定（factory/notify-config.json）')

    if provider == 'ntfy':
        body = message.encode('utf-8')
        headers = {'Content-Type': 'text/plain; charset=utf-8',
                   'Title': title.encode('ascii', 'ignore').decode() or 'OpenCode',
                   'Priority': priority}
        if tags:
            headers['Tags'] = tags
    else:
        body = json.dumps({'title': title, 'message': message}).encode('utf-8')
        headers = {'Content-Type': 'application/json'}

    req = urllib.request.Request(url, data=body, method='POST', headers=headers)
    with urllib.request.urlopen(req, timeout=15) as r:
        return r.status, r.read().decode('utf-8', 'replace')


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--message', required=True)
    ap.add_argument('--title', default='OpenCode 工廠通知')
    ap.add_argument('--priority', default='high')
    ap.add_argument('--tags', default='robot,white_check_mark')
    ap.add_argument('--config', default=str(DEFAULT_CONFIG))
    ap.add_argument('--url', help='override destination')
    ap.add_argument('--log', default=str(DEFAULT_LOG))
    args = ap.parse_args()

    cfg = load_config(Path(args.config))
    if cfg.get('enabled') is False:
        print('[SKIP] notify disabled in config')
        return 0
    try:
        status, resp = send(cfg, args.message, args.title, args.priority, args.tags, args.url)
    except Exception as e:
        print(f'[FAIL] {e}')
        return 1
    ok = 200 <= status < 300
    try:
        mid = json.loads(resp).get('id', '')
    except Exception:
        mid = ''
    line = (f"{datetime.now().isoformat(timespec='seconds')} status={status} "
            f"id={mid} title={args.title!r} message={args.message[:120]!r}")
    log = Path(args.log)
    log.parent.mkdir(parents=True, exist_ok=True)
    with log.open('a', encoding='utf-8') as f:
        f.write(line + '\n')
    print(f'http_status: {status}')
    print(f'message_id: {mid}')
    print(f'log: {log}')
    if ok:
        print('[PASS] 手機通知已送出。')
        return 0
    print('[FAIL] 手機通知送出失敗。')
    return 1


if __name__ == '__main__':
    raise SystemExit(main())
