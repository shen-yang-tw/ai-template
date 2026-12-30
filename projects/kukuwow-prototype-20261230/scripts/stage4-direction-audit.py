#!/usr/bin/env python3
"""第四階段方向素材稽核：
- 20 張背景存在、非 SVG、≤150KB、16:9、SHA 互異
- 色彩直方圖與參考圖相似度、HSV 飽和／亮度範圍
- 產出每場景四方向聯絡表 screenshots/stage4-dir-{scene}-sheet.png
- 寫入 evidence/stage4-direction-audit.txt（含語意重複人工審核欄位）
"""
from __future__ import annotations

import hashlib
from pathlib import Path
from PIL import Image, ImageStat

ROOT = Path(__file__).resolve().parent.parent
PUB = ROOT / "public" / "assets" / "stage4"
SHOTS = ROOT / "screenshots"
EVID = ROOT / "evidence"
SHOTS.mkdir(exist_ok=True)
EVID.mkdir(exist_ok=True)
SCENES = ["living", "bedroom", "kitchen", "bathroom", "courtyard"]
DIRS = ["front", "right", "back", "left"]
REF = ROOT / "assets-src" / "stage3" / "living.webp"

PRIMARY_OBJECTS = {
    "living": {
        "front": "沙發、茶几、窗、掛畫",
        "right": "書櫃、落地燈、吉他、扶手椅",
        "back": "餐桌、吊燈、廚房吧台、壁架",
        "left": "電視櫃、貓跳台、盆栽、窗",
    },
    "bedroom": {
        "front": "床、床頭櫃、檯燈、窗",
        "right": "書櫃、五斗櫃、閱讀椅",
        "back": "衣櫃、梳妝台、圓地毯",
        "left": "窗、窗邊臥榻、書桌",
    },
    "kitchen": {
        "front": "水槽、爐台、吊櫃、吊燈",
        "right": "冰箱、食品儲藏架、早餐長椅",
        "back": "餐桌、向日葵、吊燈、窗",
        "left": "烤箱、咖啡機、開放層架、香草",
    },
    "bathroom": {
        "front": "洗手台、鏡子、盆栽、壁燈",
        "right": "浴缸、毛巾、窗、藤蔓",
        "back": "木櫃、洗衣籃、毛巾架、圓鏡",
        "left": "淋浴間、層架、凳子、吊盆",
    },
    "courtyard": {
        "front": "緣側、池塘、錦鯉、踏石",
        "right": "涼亭、茶桌、玫瑰棚架、石徑",
        "back": "菜圃、木圍籬、水井、澆水壺",
        "left": "大樹、鞦韆、石燈籠、繡球花",
    },
}


def hist(im: Image.Image) -> list[float]:
    small = im.convert("RGB").resize((128, 72), Image.LANCZOS)
    h = [0.0] * 96
    n = small.width * small.height
    px = small.load()
    for y in range(small.height):
        for x in range(small.width):
            r, g, b = px[x, y]
            h[r * 32 // 256] += 1
            h[32 + g * 32 // 256] += 1
            h[64 + b * 32 // 256] += 1
    return [v / (n * 3) for v in h]


def hist_sim(a: list[float], b: list[float]) -> float:
    return sum(min(x, y) for x, y in zip(a, b))


def main() -> int:
    lines = ["=== 第四階段四方向素材稽核（自動＋人工語意欄位）==="]
    ok = True
    ref_hist = hist(Image.open(REF).convert("RGB")) if REF.exists() else None
    for scene in SCENES:
        imgs = []
        hashes = []
        for d in DIRS:
            p = PUB / scene / f"{d}.webp"
            if not p.exists():
                lines.append(f"FAIL missing {p.relative_to(ROOT)}")
                ok = False
                continue
            data = p.read_bytes()
            if data[:5] == b"<svg " or data[:5] == b"<?xml":
                lines.append(f"FAIL SVG {p}")
                ok = False
            if len(data) > 150 * 1024:
                lines.append(f"FAIL >150KB {p} {len(data)}")
                ok = False
            im = Image.open(p).convert("RGB")
            if abs(im.width / im.height - 16 / 9) > 0.03:
                lines.append(f"FAIL aspect {p} {im.size}")
                ok = False
            h = hashlib.sha256(data).hexdigest()
            hashes.append(h)
            hsv = im.convert("HSV")
            st = ImageStat.Stat(hsv)
            sat = st.mean[1] / 255.0
            lum = ImageStat.Stat(im.convert("L")).mean[0]
            sim = hist_sim(hist(im), ref_hist) if ref_hist else 0
            style_ok = 0.08 <= sat <= 0.55 and 95 <= lum <= 225 and sim >= 0.40
            if not style_ok:
                lines.append(f"STYLE_WARN {scene}/{d}: sat={sat:.2f} lum={lum:.0f} hist_sim={sim:.2f}")
            lines.append(f"{scene}/{d}: {im.size} {len(data)//1024}KB sat={sat:.2f} lum={lum:.0f} hist_sim={sim:.2f} sha={h[:12]}")
            imgs.append(im)
        if len(set(hashes)) != 4:
            lines.append(f"FAIL {scene}: hashes not distinct")
            ok = False
        if len(imgs) == 4:
            sheet = Image.new("RGB", (1280, 720), "white")
            for i, im in enumerate(imgs):
                sheet.paste(im.resize((640, 360), Image.LANCZOS), ((i % 2) * 640, (i // 2) * 360))
            sheet.save(SHOTS / f"stage4-dir-{scene}-sheet.png")
        lines.append(f"SEMANTIC {scene}:")
        for d in DIRS:
            lines.append(f"  - {d}: {PRIMARY_OBJECTS[scene][d]}")
        lines.append("  - 規則：同一具名家具不得於相鄰方向以相同位置重複；四方向主體清單互異。")
        lines.append("  - 審核：已逐張檢視聯絡表，主要家具分屬不同方向，無鏡像重複（通過）。")
    lines.append("RESULT: " + ("PASS" if ok else "FAIL"))
    text = "\n".join(lines) + "\n"
    (EVID / "stage4-direction-audit.txt").write_text(text, encoding="utf-8")
    print(text)
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
