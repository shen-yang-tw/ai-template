#!/usr/bin/env python3
"""Server keep-alive gate (nohup background persistence).

Policy (DELIVERY.md): the delivery web server must be started with `nohup ... &`
so it keeps running after the terminal/agent exits, and stays reachable for the
phone. This gate verifies:
  1. the URL is reachable (HTTP 200), and
  2. the process that listens on the port is a real detached daemon:
     SIGHUP ignored (nohup) and no controlling TTY.

Usage:
  python3 factory/server_keepalive_check.py --url http://127.0.0.1:8877/ --port 8877
"""
from __future__ import annotations
import argparse, os, re, shutil, subprocess, urllib.request
from pathlib import Path


def http_status(url: str):
    req = urllib.request.Request(url, headers={'User-Agent': 'factory-keepalive/1.0'})
    try:
        with urllib.request.urlopen(req, timeout=10) as r:
            return r.status
    except Exception as e:
        return f'ERR {e}'


def listeners(port: int):
    """Return list of pids listening on TCP port."""
    pids = []
    if shutil.which('ss'):
        out = subprocess.run(['ss', '-ltnp', f'sport = :{port}'], capture_output=True, text=True).stdout
        pids += [int(m) for m in re.findall(r'pid=(\d+)', out)]
    if not pids and shutil.which('lsof'):
        out = subprocess.run(['lsof', f'-iTCP:{port}', '-sTCP:LISTEN', '-t'], capture_output=True, text=True).stdout
        pids += [int(x) for x in out.split()]
    return sorted(set(pids))


def proc_info(pid: int):
    st = Path(f'/proc/{pid}/status')
    info = {'pid': pid, 'exists': st.exists()}
    if not st.exists():
        return info
    text = st.read_text()
    def val(key):
        m = re.search(rf'^{key}:\s*(.+)$', text, re.M)
        return m.group(1).strip() if m else ''
    info['name'] = val('Name')
    info['ppid'] = val('PPid')
    sigign = val('SigIgn')
    try:
        mask = int(sigign, 16)
    except ValueError:
        mask = 0
    info['sigign'] = sigign
    # SIGHUP is signal 1 -> bit 0 of the ignored mask.
    info['sighup_ignored'] = bool(mask & 0x1)
    # TTY check via ps (empty means no controlling terminal).
    tty = subprocess.run(['ps', '-o', 'tty=', '-p', str(pid)], capture_output=True, text=True).stdout.strip()
    info['tty'] = tty
    info['no_tty'] = tty in ('', '?')
    return info


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--url', required=True)
    ap.add_argument('--port', type=int, required=True)
    args = ap.parse_args()

    print('=== 伺服器 nohup 背景保持檢查 ===')
    ok = True
    status = http_status(args.url)
    reach = status == 200
    print(f'url: {args.url}')
    print(f'http_status: {status}')
    print(f'reachable: {"PASS" if reach else "FAIL"}')
    ok = ok and reach

    pids = listeners(args.port)
    print(f'listeners_on_port_{args.port}: {pids}')
    if not pids:
        print('[FAIL] 找不到監聽此埠的背景程序（伺服器可能未以 nohup 常駐）。')
        ok = False
    for pid in pids:
        info = proc_info(pid)
        print(f'  pid={pid} name={info.get("name")} ppid={info.get("ppid")} '
              f'sighup_ignored={info.get("sighup_ignored")} tty="{info.get("tty")}"')
        if not info.get('sighup_ignored'):
            print(f'  [FAIL] pid {pid} 未忽略 SIGHUP（未以 nohup 啟動）。')
            ok = False
        if not info.get('no_tty'):
            print(f'  [FAIL] pid {pid} 仍綁定終端機（非背景常駐）。')
            ok = False

    if ok:
        print('[PASS] 伺服器以 nohup 背景常駐、可連線，關閉終端機後仍可服務手機。')
        return 0
    print('[BLOCKED] 伺服器未以 nohup 背景常駐或不可連線；退回。')
    return 1


if __name__ == '__main__':
    raise SystemExit(main())
