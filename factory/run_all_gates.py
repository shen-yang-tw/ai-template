#!/usr/bin/env python3
"""Entry gate: run all factory checks. Any FAIL blocks start/finish.

Usage:
  python3 factory/run_all_gates.py --repo-root . --handover projects/<n>/HANDOVER-STATE.md --sdd projects/<n>/SDD.md --project projects/<n> --report projects/<n>/README-DELIVERY.md --deploy-url ... --mobile-url ... --desktop-screenshot ... --mobile-screenshot ... --server-url ...
"""
from __future__ import annotations
import argparse, subprocess, sys
from pathlib import Path

def run(cmd):
    print('\n$ ' + ' '.join(cmd))
    p=subprocess.run(cmd)
    return p.returncode == 0

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('--repo-root', default='.')
    ap.add_argument('--handover')
    ap.add_argument('--sdd')
    ap.add_argument('--project')
    ap.add_argument('--report')
    ap.add_argument('--deploy-url')
    ap.add_argument('--mobile-url')
    ap.add_argument('--desktop-screenshot')
    ap.add_argument('--mobile-screenshot')
    ap.add_argument('--server-url')
    ap.add_argument('--keepalive-port', type=int, help='port of the nohup server for server_keepalive_check')
    ap.add_argument('--chain-config', help='fallback chain JSON for free_before_paid_check')
    ap.add_argument('--exhausted', default='', help='comma list of used-up free models')
    ap.add_argument('--free-candidates', default='', help='comma list of available free models')
    ap.add_argument('--notify', action='store_true', help='send the completion phone notification (real send)')
    args=ap.parse_args()
    root=args.repo_root
    results=[]
    # mandatory preflight
    results.append(('preflight_registry', run([sys.executable,'factory/preflight_registry_check.py','--repo-root',root] + (['--handover',args.handover] if args.handover else []))))
    results.append(('supervisor_selection', run([sys.executable,'factory/supervisor_selection_check.py','--repo-root',root] + (['--handover',args.handover] if args.handover else []))))
    results.append(('supervisor_strength', run([sys.executable,'factory/supervisor_strength_check.py','--repo-root',root])))
    results.append(('supervisor_preference', run([sys.executable,'factory/supervisor_preference_check.py','--repo-root',root])))
    # spec/dispatch gate
    if args.handover and args.sdd:
        results.append(('spec_gate', run([sys.executable,'factory/spec_gate_check.py','--handover',args.handover,'--sdd',args.sdd])))
    # full factory gate (weak scan/template/etc)
    if args.project:
        results.append(('full_factory_gate', run([sys.executable,'factory/full_factory_gate.py','--repo-root',root,'--project',args.project])))
    # deploy/link/screenshot gate
    if args.project and args.handover and args.report:
        cmd=[sys.executable,'factory/hardgate_check.py','--repo-root',root,'--project',args.project,'--handover',args.handover,'--report',args.report]
        if args.deploy_url: cmd+=['--deploy-url',args.deploy_url]
        if args.mobile_url: cmd+=['--mobile-url',args.mobile_url]
        if args.desktop_screenshot: cmd+=['--desktop-screenshot',args.desktop_screenshot]
        if args.mobile_screenshot: cmd+=['--mobile-screenshot',args.mobile_screenshot]
        results.append(('delivery_hardgate', run(cmd)))
    # server gate
    if args.server_url:
        cmd=[sys.executable,'factory/server_delivery_check.py','--url',args.server_url]
        if args.report: cmd+=['--report',args.report]
        results.append(('server_delivery', run(cmd)))
    # nohup keep-alive gate
    if args.server_url and args.keepalive_port:
        results.append(('server_keepalive', run([sys.executable,'factory/server_keepalive_check.py',
                         '--url',args.server_url,'--port',str(args.keepalive_port)])))
    # free-before-paid gate
    if args.chain_config:
        cmd=[sys.executable,'factory/free_before_paid_check.py','--config',args.chain_config]
        if args.exhausted: cmd+=['--exhausted',args.exhausted]
        if args.free_candidates: cmd+=['--free-candidates',args.free_candidates]
        results.append(('free_before_paid', run(cmd)))
    # completion phone-notification gate
    if args.notify:
        results.append(('notify_phone', run([sys.executable,'factory/notify_phone_check.py','--send',
                         '--message','工廠入口總閘門：完工通知驗證'])))

    print('\n=== ENTRY GATE SUMMARY ===')
    failed=[name for name,ok in results if not ok]
    for name,ok in results:
        print(f"[{'PASS' if ok else 'FAIL'}] {name}")
    if failed:
        print(f'[BLOCKED] {len(failed)} gate(s) failed. 規格評分/派工/部署/弱掃未過，不准動工或結束。')
        return 1
    print('[PASS] all gates passed.')
    return 0

if __name__=='__main__':
    raise SystemExit(main())
