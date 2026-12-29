#!/usr/bin/env python3
"""Frontend stack gate.

Policy (TECH-STACK.md): a project's frontend MUST be
Next.js + React + TypeScript + Tailwind CSS. Missing ANY ONE => blocked.

Checks:
  next_present        package.json depends on "next"
  react_present       package.json depends on "react"
  typescript_present  package.json depends on "typescript" AND tsconfig.json exists
  tailwind_present    "tailwindcss" dependency AND tailwind/postcss config (or @tailwind usage)
  tsx_sources_present at least one .ts/.tsx source file
  app_or_src_dir      app/ , pages/ or src/ directory exists

Usage:
  python3 factory/frontend_stack_check.py --project projects/<name>
  python3 factory/frontend_stack_check.py --dir /path/to/frontend
Exit 1 = blocked.
"""
from __future__ import annotations
import argparse, json, re
from pathlib import Path

IGNORE = {'.git', 'node_modules', 'evidence', '.next', 'dist', 'build', 'out'}


def evaluate(proj: Path) -> tuple[bool, dict]:
    res: dict[str, bool] = {}
    deps: dict = {}
    pkg = proj / 'package.json'
    if pkg.exists():
        try:
            data = json.loads(pkg.read_text(encoding='utf-8'))
            deps = {**data.get('dependencies', {}), **data.get('devDependencies', {})}
        except Exception:
            deps = {}
    low = {str(k).lower(): v for k, v in deps.items()}

    res['next_present'] = 'next' in low
    res['react_present'] = 'react' in low
    res['tsconfig_present'] = (proj / 'tsconfig.json').exists()
    res['typescript_present'] = ('typescript' in low) and res['tsconfig_present']

    # tailwind: dependency + config or @tailwind usage
    tw_dep = 'tailwindcss' in low
    tw_config = any(proj.glob('tailwind.config.*')) or (proj / 'postcss.config.js').exists() or (proj / 'postcss.config.mjs').exists() or (proj / 'postcss.config.cjs').exists()
    tw_usage = False
    for p in proj.rglob('*'):
        if p.is_file() and p.suffix.lower() in ('.css', '.scss') and not any(x in p.parts for x in IGNORE):
            t = p.read_text(encoding='utf-8', errors='replace')
            if '@tailwind' in t or '@import "tailwindcss"' in t or "tailwindcss" in t:
                tw_usage = True
                break
    res['tailwind_present'] = tw_dep and (tw_config or tw_usage)

    srcs = [p for p in proj.rglob('*') if p.is_file() and p.suffix in ('.ts', '.tsx') and not any(x in p.parts for x in IGNORE)]
    res['tsx_sources_present'] = len(srcs) > 0
    res['app_or_src_dir'] = any((proj / d).exists() for d in ('app', 'pages', 'src'))

    required = ['next_present', 'react_present', 'typescript_present', 'tailwind_present', 'tsx_sources_present', 'app_or_src_dir']
    ok = all(res.get(r) for r in required)
    return ok, res


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--project', help='project path under repo (e.g. projects/<name>)')
    ap.add_argument('--dir', help='frontend directory')
    ap.add_argument('--repo-root', default='.')
    args = ap.parse_args()
    root = Path(args.repo_root).resolve()
    if args.dir:
        proj = Path(args.dir).resolve()
    elif args.project:
        proj = (root / args.project).resolve()
    else:
        print('[BLOCKED] 請提供 --project 或 --dir')
        return 1

    print('=== 前端技術棧硬閘門（Next.js + React + TypeScript + Tailwind）===')
    print(f'project: {proj}')
    if not proj.exists():
        print('[BLOCKED] 找不到專案路徑。')
        return 1
    ok, res = evaluate(proj)
    labels = {
        'next_present': 'Next.js（next 依賴）',
        'react_present': 'React（react 依賴）',
        'typescript_present': 'TypeScript（typescript 依賴 + tsconfig.json）',
        'tailwind_present': 'Tailwind CSS（tailwindcss 依賴 + 設定/使用）',
        'tsx_sources_present': 'TypeScript/TSX 原始碼',
        'app_or_src_dir': 'app/ 或 pages/ 或 src/ 目錄',
    }
    for k, label in labels.items():
        print(f"[{'PASS' if res.get(k) else 'FAIL'}] {label}")
    if ok:
        print('[PASS] 前端技術棧完整（Next.js + React + TypeScript + Tailwind）。')
        return 0
    missing = [labels[k] for k in labels if not res.get(k)]
    print(f'[BLOCKED] 前端技術棧缺漏（{len(missing)} 項），缺一退回：')
    for m in missing:
        print(' -', m)
    return 1


if __name__ == '__main__':
    raise SystemExit(main())
