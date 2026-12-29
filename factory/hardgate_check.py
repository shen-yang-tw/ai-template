#!/usr/bin/env python3
"""Factory staged hard-gate check (auto-reject on fail).

Stages:
 1. registry/supervisors/folder
 2. dispatch evidence + independent scoring evidence
 3. deployment/mobile links (HTTP real test) + screenshots size/aspect

Usage:
  python3 factory/hardgate_check.py \
    --project projects/<name> \
    --handover projects/<name>/HANDOVER-STATE.md \
    --report projects/<name>/README-DELIVERY.md \
    --deploy-url https://... --mobile-url https://... \
    --desktop-screenshot ...png --mobile-screenshot ...png
"""
from __future__ import annotations
import argparse, re, urllib.request
from pathlib import Path

def png_size(path: Path):
    b = path.read_bytes()
    if len(b) < 24 or b[:8] != b"\x89PNG\r\n\x1a\n":
        return None
    w = int.from_bytes(b[16:20], 'big'); h = int.from_bytes(b[20:24], 'big')
    return w,h

def http_check(url: str):
    req = urllib.request.Request(url, headers={'User-Agent':'factory-hardgate-check/1.0'})
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            body = r.read(1024)
            return r.status, len(body)
    except Exception as e:
        return None, str(e)

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('--repo-root', default='.')
    ap.add_argument('--project', required=True)
    ap.add_argument('--handover', required=True)
    ap.add_argument('--report', required=True)
    ap.add_argument('--deploy-url')
    ap.add_argument('--mobile-url')
    ap.add_argument('--desktop-screenshot')
    ap.add_argument('--mobile-screenshot')
    ap.add_argument('--expect-desktop', default='1440x900')
    ap.add_argument('--expect-mobile', default='390x844')
    args=ap.parse_args()
    root=Path(args.repo_root).resolve()
    failures=[]; stage_failures={}
    def ok(stage,name,cond,detail=''):
        status='PASS' if cond else 'FAIL'
        print(f'[{status}] [{stage}] {name} {detail}'.strip())
        if not cond:
            failures.append(name); stage_failures.setdefault(stage,[]).append(name)

    # Stage 1
    stage='S1-registry-folder'
    project=(root/args.project).resolve()
    ok(stage,'project_under_projects', str(project).startswith(str((root/'projects').resolve()) + '/'), f'path={project}')
    registry=root/'factory/supervisor-registry.md'
    ok(stage,'registry_exists', registry.exists(), str(registry))
    reg=registry.read_text(encoding='utf-8', errors='replace') if registry.exists() else ''
    ok(stage,'registry_has_factory_supervisor','工廠監督者' in reg)
    ok(stage,'registry_has_project_supervisor','專案監督者' in reg)
    ok(stage,'registry_has_worker','工人' in reg)
    ok(stage,'registry_has_openrouter_record','OpenRouter' in reg)
    ok(stage,'registry_has_opencode_record','OpenCode' in reg or 'opencode' in reg)
    ok(stage,'registry_has_antigravity_record','Antigravity' in reg or 'antigravity' in reg.lower())

    # Stage 2
    stage='S2-dispatch-scoring'
    handover=(root/args.handover).resolve()
    ok(stage,'handover_exists', handover.exists(), str(handover))
    h=handover.read_text(encoding='utf-8', errors='replace') if handover.exists() else ''
    for name,pat in [
        ('handover_has_registry_check', r'監督者登記程式檢查|supervisor-registry\.md'),
        ('handover_has_supervisor_selection_check', r'監督者選擇程式檢查|supervisor_selection_check'),
        ('handover_has_dispatch_evidence', r'子會話|session|會話'),
        ('handover_has_scoring', r'派工閘門|驗收閘門|交付閘門'),
        ('handover_has_independent_scoring_evidence', r'獨立評分|independent'),
        ('handover_has_deploy_link_field', r'部署|GitHub Pages|preview|連結'),
        ('handover_has_mobile_link_field', r'手機'),
        ('handover_has_crop_check', r'裁切|溢出|遮擋'),
    ]:
        ok(stage,name,bool(re.search(pat,h,re.I)))
    report=(root/args.report).resolve()
    ok(stage,'report_exists', report.exists(), str(report))
    rep=report.read_text(encoding='utf-8', errors='replace') if report.exists() else ''
    for name,pat in [
        ('report_has_factory_supervisor', r'工廠監督者'),
        ('report_has_project_supervisor', r'專案監督者'),
        ('report_has_worker', r'工人'),
        ('report_has_scoring', r'評分|分數'),
        ('report_has_deploy_link', r'https?://|部署連結|GitHub Pages'),
        ('report_has_independent_scoring_evidence', r'獨立評分|independent'),
    ]:
        ok(stage,name,bool(re.search(pat,rep,re.I)))

    # Stage 3
    stage='S3-deploy-screenshots'
    for label,url in [('deploy_url', args.deploy_url), ('mobile_url', args.mobile_url)]:
        if url:
            status,info=http_check(url)
            ok(stage,f'{label}_reachable', status==200, f'status={status} info={info} url={url}')
        else:
            ok(stage,f'{label}_provided', False, 'missing URL (沒部署連結不准結束)')
    # explicit deploy-link gate
    if not args.deploy_url:
        ok(stage,'deploy_link_required_before_finish', False, '必須部署 GitHub Pages 並提供連結，否則不准結束')
    

    def check_shot(label,path_str,expected):
        if not path_str:
            ok(stage,f'{label}_provided', False, 'missing screenshot path'); return
        p=(root/path_str).resolve()
        ok(stage,f'{label}_exists', p.exists(), str(p))
        if not p.exists(): return
        size=png_size(p)
        ok(stage,f'{label}_png', size is not None, f'size={size}')
        if size:
            w,h=size; exp=tuple(map(int, expected.lower().split('x')))
            same_aspect=abs((w/h)-(exp[0]/exp[1])) < 0.02
            ok(stage,f'{label}_size_or_aspect', (w,h)==exp or (same_aspect and w>=exp[0] and h>=exp[1]), f'actual={w}x{h} expected={expected} aspect_ok={same_aspect}')
    check_shot('desktop_screenshot', args.desktop_screenshot, args.expect_desktop)
    check_shot('mobile_screenshot', args.mobile_screenshot, args.expect_mobile)

    print('---')
    for stg,items in stage_failures.items():
        print(f'[STAGE FAIL] {stg} count={len(items)}')
    if failures:
        print(f'[BLOCKED] hard gate failed: {len(failures)} issue(s)')
        for f in failures: print(' -',f)
        return 1
    print('[PASS] all staged hard gates passed')
    return 0

if __name__=='__main__':
    raise SystemExit(main())
