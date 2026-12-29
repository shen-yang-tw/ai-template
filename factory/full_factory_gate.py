#!/usr/bin/env python3
"""Full factory gate: checks required items. Any FAIL => reject (exit 1).

Covers: 技術模板、資安弱掃、CI/CD、效能、多語系、隱私、備份還原、監控告警.
Usage:
  python3 factory/full_factory_gate.py --repo-root . --project projects/<name>
"""
from __future__ import annotations
import argparse, os, re, subprocess, sys
from pathlib import Path

def read(p:Path)->str:
    return p.read_text(encoding='utf-8', errors='replace') if p.exists() else ''

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('--repo-root', default='.')
    ap.add_argument('--project', required=True, help='project path under projects/')
    args=ap.parse_args()
    root=Path(args.repo_root).resolve()
    proj=(root/args.project).resolve()
    failures=[]
    def ok(stage,name,cond,detail=''):
        s='PASS' if cond else 'FAIL'
        print(f'[{s}] [{stage}] {name} {detail}'.strip())
        if not cond: failures.append(f'{stage}:{name}')

    # 1 技術模板
    st='S1-技術模板'
    for name in ['PROJECT-BRIEF-TEMPLATE.md','SDD-TEMPLATE.md','TDD-TEMPLATE.md','WORKFLOW-TEMPLATE.md','HANDOVER-TEMPLATE.md']:
        ok(st,f'template_{name}', (root/'factory/templates'/name).exists())
    ok(st,'project_has_SDD', (proj/'SDD.md').exists())
    ok(st,'project_has_TDD', (proj/'TDD.md').exists())
    ok(st,'project_has_HANDOVER', (proj/'HANDOVER-STATE.md').exists())

    # 2 資安弱掃
    st='S2-資安弱掃'
    secret_pat=re.compile(r'(AKIA[0-9A-Z]{16}|-----BEGIN (RSA|EC|OPENSSH) PRIVATE KEY-----|api[_-]?key\s*[:=]\s*[\'\"][^\'\"]{8,}|password\s*[:=]\s*[\'\"][^\'\"]{4,}|ghp_[A-Za-z0-9]{20,}|sk-[A-Za-z0-9]{20,})', re.I)
    hits=[]
    for p in proj.rglob('*'):
        if p.is_file() and p.stat().st_size < 2_000_000 and not any(x in p.parts for x in ['.git','node_modules','evidence']):
            txt=read(p)
            m=secret_pat.search(txt)
            if m: hits.append(f'{p.relative_to(root)}:{m.group(0)[:30]}')
    ok(st,'no_secret_patterns', len(hits)==0, ('hits='+str(hits[:3])) if hits else 'clean')
    # env files
    envs=[str(p.relative_to(root)) for p in proj.rglob('.env*') if p.is_file()]
    ok(st,'no_env_files', len(envs)==0, ('envs='+str(envs)) if envs else 'clean')
    # external scripts in html
    htmls=list(proj.rglob('*.html'))
    ext_script=False
    for p in htmls:
        t=read(p)
        if re.search(r'<script[^>]+src=["\']https?://', t, re.I) or re.search(r'<link[^>]+href=["\']https?://', t, re.I):
            ext_script=True
    ok(st,'no_external_scripts_or_cdn', not ext_script, f'html_files={len(htmls)}')

    # 3 CI/CD
    st='S3-CI-CD'
    workflows=list((root/'.github/workflows').glob('*.yml')) + list((root/'.github/workflows').glob('*.yaml'))
    has_pages = any('pages' in read(w).lower() or 'deploy' in read(w).lower() for w in workflows)
    ok(st,'workflow_exists', len(workflows)>0, f'count={len(workflows)}')
    ok(st,'pages_or_deploy_workflow', has_pages, 'need GitHub Pages/deploy workflow')
    handover=read(proj/'HANDOVER-STATE.md')
    ok(st,'handover_mentions_ci_cd', bool(re.search(r'CI/CD|GitHub Pages|workflow|部署', handover, re.I)))

    # 4 效能
    st='S4-效能'
    index=proj/'index.html'
    ok(st,'index_exists', index.exists())
    if index.exists():
        size=index.stat().st_size
        ok(st,'index_size_budget', size <= 500_000, f'bytes={size} limit=500000')
    imgs=[p for p in proj.rglob('*') if p.suffix.lower() in ['.png','.jpg','.jpeg','.webp','.gif'] and p.is_file()]
    big=[str(p.relative_to(root))+f'({p.stat().st_size})' for p in imgs if p.stat().st_size > 2_000_000]
    ok(st,'image_size_budget', len(big)==0, ('big='+str(big[:2])) if big else f'images={len(imgs)}')

    # 5 多語系 / 在地化
    st='S5-多語系在地化'
    ok(st,'locale_terms_exists', (root/'factory/LOCALE-TERMS.md').exists())
    if index.exists():
        t=read(index)
        ok(st,'html_lang_zh_hant', bool(re.search(r'lang=["\']zh-Hant', t, re.I)))
        bad_terms=['用戶','數據','視頻','軟件','項目','默認']
        found=[w for w in bad_terms if w in t]
        ok(st,'no_forbidden_mainland_terms', len(found)==0, ('found='+','.join(found)) if found else 'clean')

    # 6 隱私
    st='S6-隱私'
    ok(st,'handover_has_privacy_level', bool(re.search(r'隱私等級|T1|T2|T3', handover)))
    tracker_hits = [x for x in ['google-analytics','gtag(','facebook.net/tr','hotjar'] if index.exists() and x in read(index).lower()]
    ok(st,'no_tracking_scripts', len(tracker_hits)==0, ('hits='+str(tracker_hits)) if tracker_hits else 'no common trackers')

    # 7 備份還原
    st='S7-備份還原'
    ok(st,'handover_has_backup_field', bool(re.search(r'備份|backup|快照|snapshot|還原', handover, re.I)))
    ok(st,'handover_has_restore_or_rollback', bool(re.search(r'回復|還原|rollback|回滾|退回上一', handover, re.I)))
    # evidence of local files
    ok(st,'project_files_exist', (proj/'index.html').exists() or (proj/'README-DELIVERY.md').exists())

    # 8 監控告警
    st='S8-監控告警'
    ok(st,'handover_has_monitoring_or_alert', bool(re.search(r'監控|告警|alert|monitor|觀測', handover, re.I)))
    ok(st,'factory_has_alert_rule', (root/'factory/QUOTA.md').exists() and bool(re.search(r'告警|緊急通知|警告', read(root/'factory/QUOTA.md'))))

    # 9 前端技術棧（Next.js + React + TypeScript + Tailwind，缺一退回）
    st='S9-前端技術棧'
    try:
        import frontend_stack_check as fsc
        _fe_ok, fe_res = fsc.evaluate(proj)
        fe_labels = {
            'next_present': 'frontend_next',
            'react_present': 'frontend_react',
            'typescript_present': 'frontend_typescript+tsconfig',
            'tailwind_present': 'frontend_tailwind',
            'tsx_sources_present': 'frontend_ts_tsx_sources',
            'app_or_src_dir': 'frontend_app_or_src_dir',
        }
        for k, label in fe_labels.items():
            ok(st, label, bool(fe_res.get(k)))
    except Exception as e:
        ok(st, 'frontend_stack_check_runnable', False, f'error={e}')

    print('---')
    stages={}
    for f in failures: stages.setdefault(f.split(':',1)[0],0); stages[f.split(':',1)[0]]+=1
    for k,v in stages.items(): print(f'[STAGE FAIL] {k} count={v}')
    if failures:
        print(f'[BLOCKED] full factory gate failed: {len(failures)} issue(s)')
        for f in failures: print(' -',f)
        return 1
    print('[PASS] full factory gate passed')
    return 0

if __name__=='__main__':
    raise SystemExit(main())
