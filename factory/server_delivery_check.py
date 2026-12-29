#!/usr/bin/env python3
"""Delivery hard gate: start desktop web server before delivery, then mobile can connect.

Checks:
- server URL is actually reachable (HTTP 200)
- report mentions server started / URL (optional but recommended)

Usage:
  python3 factory/server_delivery_check.py --url http://127.0.0.1:8765/index.html --report projects/<name>/README-DELIVERY.md
"""
from __future__ import annotations
import argparse, re, urllib.request
from pathlib import Path

def http_check(url:str):
    req=urllib.request.Request(url, headers={'User-Agent':'factory-server-check/1.0'})
    try:
        with urllib.request.urlopen(req, timeout=10) as r:
            body=r.read(1024)
            return r.status, len(body)
    except Exception as e:
        return None, str(e)

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('--url', required=True, help='desktop/local server URL to test')
    ap.add_argument('--report')
    args=ap.parse_args()
    print('=== 交付前網頁伺服器檢查 ===')
    status, info = http_check(args.url)
    ok = status == 200
    print(f'url: {args.url}')
    print(f'http_status: {status}')
    print(f'info: {info}')
    print(f'server_reachable: {"PASS" if ok else "FAIL"}')
    report_ok = True
    if args.report:
        p=Path(args.report)
        text=p.read_text(encoding='utf-8', errors='replace') if p.exists() else ''
        has_started = bool(re.search(r'已開啟|伺服器已啟動|server started', text, re.I))
        has_url = args.url in text or bool(re.search(r'http://', text))
        report_ok = has_started and has_url
        print(f'report_exists: {"PASS" if p.exists() else "FAIL"}')
        print(f'report_mentions_server_started: {"PASS" if has_started else "FAIL"}')
        print(f'report_mentions_url: {"PASS" if has_url else "FAIL"}')
    if ok and report_ok:
        print('[PASS] 伺服器已開啟，可提供手機連線。')
        return 0
    print('[BLOCKED] 交付前伺服器未就緒或報告未標示已開啟，手機不可連；退回。')
    return 1

if __name__=='__main__':
    raise SystemExit(main())
