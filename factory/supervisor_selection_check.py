#!/usr/bin/env python3
"""Preflight hard gate: two supervisors must be selected before work starts.

Checks registry (and optional handover) for:
- factory supervisor and project supervisor both selected
- different model names and different family/provider
- smoke test / real-test evidence recorded
- quota/status and stability recorded
- selection criteria recorded (strongest/highest quota/stable/different family/real-tested)

Usage:
  python3 factory/supervisor_selection_check.py --repo-root . [--handover path/HANDOVER-STATE.md]
Exit 1 = blocked.
"""
from __future__ import annotations
import argparse, re, sys
from pathlib import Path

def norm(s:str)->str: return re.sub(r'\s+',' ',s.strip().lower())

def family(model:str)->str:
    m=norm(model)
    for key in ['gemini','antigravity','deepseek','iceman','flint','mimo','nemotron','big-pickle','gpt','claude','qwen','llama','glm']:
        if key in m: return key
    # fallback: prefix before / or -
    return re.split(r'[/\-# ]', m)[0] if m else 'unknown'

def main()->int:
    ap=argparse.ArgumentParser()
    ap.add_argument('--repo-root', default='.')
    ap.add_argument('--handover')
    args=ap.parse_args()
    root=Path(args.repo_root).resolve()
    reg_path=root/'factory/supervisor-registry.md'
    print('=== 開工前監督者選擇程式檢查 ===')
    print(f'registry: {reg_path}')
    failures=[]
    def ok(name,cond,detail=''):
        print(f"[{'PASS' if cond else 'FAIL'}] {name} {detail}".strip())
        if not cond: failures.append(name)

    ok('registry_exists', reg_path.exists())
    if not reg_path.exists():
        print('[BLOCKED] 沒有監督者登記檔，不准開工。')
        return 1
    text=reg_path.read_text(encoding='utf-8', errors='replace')

    # crude table extraction
    def row(role_marker:str):
        for line in text.splitlines():
            if role_marker in line and line.strip().startswith('|'):
                cols=[c.strip() for c in line.strip().strip('|').split('|')]
                return cols
        return None
    fac=row('**工廠監督者**')
    proj=row('**專案監督者**')
    ok('factory_supervisor_selected', bool(fac and len(fac)>1 and fac[1] not in ('','—','待定')))
    ok('project_supervisor_selected', bool(proj and len(proj)>1 and proj[1] not in ('','—','待定')))
    fac_model=fac[1] if fac and len(fac)>1 else ''
    proj_model=proj[1] if proj and len(proj)>1 else ''
    print(f'factory_supervisor: {fac_model}')
    print(f'project_supervisor: {proj_model}')
    ok('supervisors_different_model', norm(fac_model)!=norm(proj_model) and bool(fac_model) and bool(proj_model), f'factory={fac_model} project={proj_model}')
    fac_family=family(fac_model); proj_family=family(proj_model)
    override_no_qwen = 'USER_SUPERVISOR_OVERRIDE_NO_QWEN=1' in text
    if override_no_qwen:
        ok('supervisors_different_family_override', True, f'使用者明確指定工廠 DeepSeek V4.1＋專案 DeepSeek（不用 Qwen），覆蓋舊不同家族規則；factory_family={fac_family} project_family={proj_family}')
    else:
        ok('supervisors_different_family', fac_family!=proj_family, f'factory_family={fac_family} project_family={proj_family}')
    # evidence fields
    fac_status=' '.join(fac[3:]) if fac and len(fac)>3 else ''
    proj_status=' '.join(proj[3:]) if proj and len(proj)>3 else ''
    ok('factory_has_status_or_quota', bool(re.search(r'正常|可用|低額度|額度|quota|SMOKE_OK|429|%', fac_status, re.I)), fac_status[:120])
    ok('project_has_status_or_quota', bool(re.search(r'正常|可用|低額度|額度|quota|SMOKE_OK|429|%', proj_status, re.I)), proj_status[:120])
    ok('factory_has_real_test_evidence', bool(re.search(r'SMOKE_OK|實測|smoke|通過|agy usage|可用', ' '.join(fac) if fac else '', re.I)))
    ok('project_has_real_test_evidence', bool(re.search(r'SMOKE_OK|實測|smoke|通過|agy usage|可用', ' '.join(proj) if proj else '', re.I)))
    # criteria keywords in registry
    criteria = {
        'criteria_strongest_recorded': r'最強|高配額|能力|benchmark|固定測試集',
        'criteria_quota_recorded': r'額度|quota|剩餘|13%|正常',
        'criteria_stable_recorded': r'穩定|正常|可用|連通',
        'criteria_different_family_recorded': r'不同模型|不同家族|嚴禁兼任|分屬不同模型',
        'criteria_real_test_recorded': r'實測|SMOKE_OK|smoke',
    }
    for name,pat in criteria.items():
        ok(name, bool(re.search(pat, text, re.I)))

    if args.handover:
        hp=(root/args.handover).resolve() if not Path(args.handover).is_absolute() else Path(args.handover)
        ok('handover_exists', hp.exists(), str(hp))
        if hp.exists():
            h=hp.read_text(encoding='utf-8', errors='replace')
            ok('handover_has_factory_supervisor', '工廠監督者' in h)
            ok('handover_has_project_supervisor', '專案監督者' in h)
            ok('handover_has_selection_check', bool(re.search(r'監督者選擇程式檢查|supervisor_selection_check', h)))

    print('---')
    if failures:
        print(f'[BLOCKED] supervisor selection check failed: {len(failures)} issue(s)')
        for f in failures: print(' -',f)
        print('沒選好兩個監督者，不准開工。')
        return 1
    print('[PASS] 兩位監督者選擇檢查通過（已選定、不同家族、有實測/額度/穩定證據）。')
    return 0

if __name__=='__main__':
    raise SystemExit(main())
