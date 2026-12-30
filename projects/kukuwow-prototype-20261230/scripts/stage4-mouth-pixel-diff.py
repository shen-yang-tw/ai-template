#!/usr/bin/env python3
"""檢查 stage4-mouth-{character,sprite}-0..3.png 連續截圖是否有像素差（嘴型動畫證據）。"""
from __future__ import annotations
from pathlib import Path
from PIL import Image, ImageChops, ImageStat

ROOT = Path(__file__).resolve().parent.parent
SHOTS = ROOT / "screenshots"
OUT = ROOT / "evidence" / "stage4-mouth-pixel-diff.txt"
lines = ["=== 嘴型連續截圖像素差檢查 ==="]
ok = True
for kind in ("character", "sprite"):
    imgs = []
    for i in range(4):
        p = SHOTS / f"stage4-mouth-{kind}-{i}.png"
        if not p.exists():
            lines.append(f"missing {p.name}")
            ok = False
            continue
        imgs.append(Image.open(p).convert("RGB"))
    if len(imgs) == 4:
        diffs = []
        for i in range(3):
            d = ImageStat.Stat(ImageChops.difference(imgs[i], imgs[i + 1])).mean
            diffs.append(round(sum(d) / 3, 3))
        maxd = max(diffs)
        lines.append(f"{kind}: frame diffs {diffs} max={maxd} (門檻 >0.05)")
        if maxd <= 0.05:
            ok = False
            lines.append(f"FAIL {kind}: frames identical")
lines.append("RESULT: " + ("PASS — 連續截圖有可量測像素差（嘴型動畫）" if ok else "FAIL"))
text = "\n".join(lines) + "\n"
OUT.write_text(text, encoding="utf-8")
print(text)
raise SystemExit(0 if ok else 1)
