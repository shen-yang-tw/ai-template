#!/usr/bin/env python3
"""第三階段：以 SVG（水彩繪本風向量插畫）製作臥室／浴室／庭院三張場景背景，
再以 headless Chrome 渲染成 PNG，最後壓縮成 public/assets/stage3/*.webp。

（AI 圖像生成額度用盡後的替代做法；客廳／廚房仍是 AI 生成圖。）
用法：python3 scripts/make_scenes.py
"""
from __future__ import annotations

import subprocess
import tempfile
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "assets-src" / "stage3"
PUB = ROOT / "public" / "assets" / "stage3"
SRC.mkdir(parents=True, exist_ok=True)
PUB.mkdir(parents=True, exist_ok=True)
CHROME = "/usr/bin/google-chrome"

W, H = 1600, 900


def defs(seed: int) -> str:
    return f"""
  <defs>
    <filter id="paper" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.045 0.06" numOctaves="4" seed="{seed}" result="warp"/>
      <feDisplacementMap in="SourceGraphic" in2="warp" scale="3.2" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
    <filter id="grain" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" seed="{seed + 7}" result="n"/>
      <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.52  0 0 0 0 0.42  0 0 0 0 0.32  0 0 0 0.085 0"/>
    </filter>
    <filter id="soft" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="14"/>
    </filter>
    <filter id="soft6" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="6"/>
    </filter>
    <filter id="soft3" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="3"/>
    </filter>
    <linearGradient id="warmWall" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#f8ebd6"/><stop offset="0.6" stop-color="#f2dfc4"/><stop offset="1" stop-color="#e7cfae"/>
    </linearGradient>
    <linearGradient id="wood" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#c9915c"/><stop offset="0.5" stop-color="#ad7444"/><stop offset="1" stop-color="#8d5a34"/>
    </linearGradient>
    <linearGradient id="woodDark" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#9c663c"/><stop offset="1" stop-color="#6f4528"/>
    </linearGradient>
    <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#d6a56c"/><stop offset="1" stop-color="#b9824f"/>
    </linearGradient>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#a9d4ec"/><stop offset="0.65" stop-color="#d8ecf2"/><stop offset="1" stop-color="#fdf0d8"/>
    </linearGradient>
    <linearGradient id="green" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#b9d49c"/><stop offset="0.55" stop-color="#93bd7c"/><stop offset="1" stop-color="#6f9a63"/>
    </linearGradient>
    <linearGradient id="water" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#bfe3ea"/><stop offset="0.55" stop-color="#8ec6d8"/><stop offset="1" stop-color="#5f9fb8"/>
    </linearGradient>
    <linearGradient id="tub" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffffff"/><stop offset="0.7" stop-color="#f2efe6"/><stop offset="1" stop-color="#d8d2c4"/>
    </linearGradient>
    <radialGradient id="lampGlow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#fff3c4" stop-opacity="0.95"/><stop offset="0.45" stop-color="#ffd98a" stop-opacity="0.45"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="warmGlow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#fff7dd" stop-opacity="0.9"/><stop offset="1" stop-color="#fff7dd" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="vignette" cx="0.5" cy="0.46" r="0.75">
      <stop offset="0.55" stop-color="#5a3a1c" stop-opacity="0"/><stop offset="1" stop-color="#5a3a1c" stop-opacity="0.2"/>
    </radialGradient>
    <pattern id="tilesWall" width="92" height="92" patternUnits="userSpaceOnUse">
      <rect width="92" height="92" fill="#f1efe6"/>
      <rect x="2" y="2" width="88" height="88" rx="6" fill="#f7f5ee" stroke="#d8cfbd" stroke-width="2"/>
      <path d="M12 20 Q30 12 50 18" stroke="#e6dfd1" stroke-width="3" fill="none" opacity="0.6"/>
    </pattern>
    <pattern id="tilesFloor" width="120" height="90" patternUnits="userSpaceOnUse">
      <rect width="120" height="90" fill="#e8dcc6"/>
      <rect x="2" y="2" width="116" height="86" rx="8" fill="#efe6d3" stroke="#cdbfa5" stroke-width="2"/>
    </pattern>
    <pattern id="rugPattern" width="80" height="60" patternUnits="userSpaceOnUse">
      <rect width="80" height="60" fill="#e7b894"/>
      <path d="M0 30 L40 8 L80 30 L40 52 Z" fill="#d99a7b" opacity="0.65"/>
      <path d="M40 18 L58 30 L40 42 L22 30 Z" fill="#f4d6b4" opacity="0.9"/>
      <circle cx="40" cy="30" r="4" fill="#b5644a" opacity="0.8"/>
    </pattern>
  </defs>"""


def paper_overlay() -> str:
    return """
  <rect width="1600" height="900" filter="url(#grain)" opacity="0.9"/>
  <rect width="1600" height="900" fill="url(#vignette)"/>
  <rect x="26" y="26" width="1548" height="848" rx="30" fill="none" stroke="#9a6b43" stroke-width="3" opacity="0.22"/>
"""


def plant(x: float, y: float, scale: float = 1.0, pot_color: str = "#c98457", leaves: int = 7, blur: bool = False) -> str:
    """Simple potted plant centered at bottom (x,y)."""
    out = [f'<g transform="translate({x} {y}) scale({scale})" {'filter="url(#soft3)"' if blur else ""}>']
    # pot
    out.append('<path d="M-58 0 L58 0 L44 92 Q0 104 -44 92 Z" fill="%s" stroke="#6f4528" stroke-width="4" opacity="0.96"/>' % pot_color)
    out.append('<path d="M-66 -10 L66 -10 L62 14 L-62 14 Z" rx="8" fill="%s" stroke="#6f4528" stroke-width="4"/>' % pot_color)
    out.append('<ellipse cx="0" cy="-10" rx="58" ry="12" fill="#5e4631"/>')
    import math
    for i in range(leaves):
        ang = -160 + i * (140 / max(1, leaves - 1))
        rad = math.radians(ang)
        lx = math.cos(rad) * 70
        ly = -20 + math.sin(rad) * 105
        rot = ang + 90
        w = 26 + (i % 2) * 8
        h = 62 + (i % 3) * 8
        out.append(
            f'<ellipse cx="{lx:.1f}" cy="{ly:.1f}" rx="{w}" ry="{h}" fill="{"#7fae6a" if i % 2 else "#6b9c5c"}" '
            f'stroke="#4f7a49" stroke-width="3" opacity="0.92" transform="rotate({rot:.1f} {lx:.1f} {ly:.1f})"/>'
        )
        out.append(
            f'<line x1="0" y1="-10" x2="{lx:.1f}" y2="{ly:.1f}" stroke="#4f7a49" stroke-width="3" opacity="0.7"/>'
        )
    out.append("</g>")
    return "\n".join(out)


def books(x: float, y: float, colors: list[str], vertical: bool = False) -> str:
    out = [f'<g transform="translate({x} {y})">']
    if vertical:
        w = 26
        for i, c in enumerate(colors):
            h = 78 + (i % 3) * 16
            out.append(f'<rect x="{i * (w + 3)}" y="{-h}" width="{w}" height="{h}" rx="4" fill="{c}" stroke="#6b4a35" stroke-width="2.5" opacity="0.92"/>')
            out.append(f'<line x1="{i * (w + 3) + 5}" y1="{-h + 16}" x2="{i * (w + 3) + w - 5}" y2="{-h + 16}" stroke="#fff8e8" stroke-width="3" opacity="0.6"/>')
    else:
        y0 = 0
        for i, c in enumerate(colors):
            w = 120 - (i % 2) * 16
            out.append(f'<rect x="0" y="{y0 - 18}" width="{w}" height="18" rx="4" fill="{c}" stroke="#6b4a35" stroke-width="2.5" opacity="0.92"/>')
            out.append(f'<rect x="6" y="{y0 - 14}" width="16" height="10" rx="2" fill="#fff8e8" opacity="0.65"/>')
            y0 -= 20
    out.append("</g>")
    return "\n".join(out)


def string_lights(x0: float, y0: float, x1: float, y1: float, sag: float = 70, count: int = 11) -> str:
    import math
    out = [f'<path d="M{x0} {y0} Q{(x0 + x1) / 2} {y0 + sag * 2} {x1} {y1}" fill="none" stroke="#7a5a3a" stroke-width="3" opacity="0.65"/>']
    for i in range(count):
        u = (i + 0.5) / count
        px = x0 + (x1 - x0) * u
        py = y0 + (y1 - y0) * u + sag * 4 * u * (1 - u)
        out.append(f'<circle cx="{px:.1f}" cy="{py + 14:.1f}" r="26" fill="url(#warmGlow)" opacity="0.8"/>')
        out.append(f'<line x1="{px:.1f}" y1="{py:.1f}" x2="{px:.1f}" y2="{py + 8:.1f}" stroke="#7a5a3a" stroke-width="2"/>')
        out.append(f'<ellipse cx="{px:.1f}" cy="{py + 17:.1f}" rx="7" ry="10" fill="#ffe3a0" stroke="#d99c4e" stroke-width="2"/>')
    return "\n".join(out)


def frame(x: float, y: float, w: float, h: float, kind: str = "land") -> str:
    if kind == "land":
        inner = '<rect x="10" y="10" width="%s" height="%s" rx="4" fill="#cfe4d6"/><path d="M10 %s L%s %s L%s %s L%s %s Z" fill="#9dc4a4"/><circle cx="%s" cy="%s" r="%s" fill="#f5d58e"/>' % (
            w - 20, h - 20, h * 0.62, w * 0.35, h * 0.38, w * 0.65, h * 0.55, w - 10, h - 10, w * 0.72, h * 0.3, w * 0.085)
    else:
        inner = '<rect x="10" y="10" width="%s" height="%s" rx="4" fill="#f6e7cf"/><circle cx="%s" cy="%s" r="%s" fill="#f2c7a0"/><path d="M%s %s Q%s %s %s %s" stroke="#b07a55" stroke-width="5" fill="none"/>' % (
            w - 20, h - 20, w / 2, h * 0.46, w * 0.18, w * 0.36, h - 10, w / 2, h * 0.55, w - 10, h - 10)
    return f'<g transform="translate({x} {y})"><rect width="{w}" height="{h}" rx="6" fill="#8f5f38" stroke="#5f3d22" stroke-width="4"/><rect x="6" y="6" width="{w - 12}" height="{h - 12}" rx="4" fill="#fbf2e0"/>{inner}</g>'


def tree(x: float, y: float, scale: float = 1.0, lean: float = 0.0) -> str:
    import math
    out = [f'<g transform="translate({x} {y}) scale({scale}) rotate({lean})">']
    out.append('<path d="M-24 0 Q-18 -120 -8 -240 L18 -240 Q32 -120 40 0 Z" fill="#8b5f3f" stroke="#5f3d25" stroke-width="5"/>')
    out.append('<path d="M0 -150 Q-70 -200 -120 -250" stroke="#7a5236" stroke-width="16" fill="none" stroke-linecap="round"/>')
    out.append('<path d="M12 -170 Q80 -220 130 -260" stroke="#7a5236" stroke-width="14" fill="none" stroke-linecap="round"/>')
    blobs = [(-120, -260, 120, 90, "#7fae6a"), (110, -265, 130, 95, "#6f9d5e"), (-10, -330, 150, 105, "#8cba77"), (-70, -210, 95, 70, "#95c07f"), (80, -200, 100, 72, "#7aa567")]
    for bx, by, rx, ry, col in blobs:
        out.append(f'<ellipse cx="{bx}" cy="{by}" rx="{rx}" ry="{ry}" fill="{col}" stroke="#557f4c" stroke-width="4" opacity="0.93"/>')
        for i in range(4):
            out.append(f'<path d="M{bx - 50 + i * 30} {by - ry * 0.35} q16 -26 36 -6" stroke="#c4dfa8" stroke-width="5" fill="none" opacity="0.55"/>')
    out.append("</g>")
    return "\n".join(out)


def flower_cluster(x: float, y: float, scale: float = 1.0) -> str:
    out = [f'<g transform="translate({x} {y}) scale({scale})">']
    cols = ["#f3a6b5", "#f6d27a", "#f7f2e4", "#d8a7e0", "#f4b27a"]
    for i in range(12):
        import math
        a = i * 2.4
        fx = math.cos(a) * (40 + (i % 4) * 16)
        fy = -10 - (i % 3) * 24 - abs(math.sin(a)) * 18
        col = cols[i % len(cols)]
        out.append(f'<line x1="{fx * 0.3:.1f}" y1="0" x2="{fx:.1f}" y2="{fy:.1f}" stroke="#5f8d52" stroke-width="3"/>')
        out.append(f'<circle cx="{fx:.1f}" cy="{fy:.1f}" r="{9 + (i % 2) * 2}" fill="{col}" stroke="#a9745b" stroke-width="2" opacity="0.92"/>')
        out.append(f'<circle cx="{fx:.1f}" cy="{fy:.1f}" r="3.2" fill="#fff2c6"/>')
    out.append("</g>")
    return "\n".join(out)


def bedroom_svg() -> str:
    parts = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">', defs(11)]
    parts.append('<rect width="1600" height="900" fill="url(#warmWall)"/>')
    # ceiling beams
    parts.append('<path d="M0 0 H1600 V96 H0 Z" fill="#ead2ae"/>')
    parts.append('<path d="M0 96 H1600" stroke="#8f5f38" stroke-width="10" opacity="0.55"/>')
    parts.append('<path d="M220 0 L120 96 M560 0 L520 96 M1080 0 L1120 96 M1420 0 L1500 96" stroke="#8f5f38" stroke-width="14" opacity="0.5"/>')
    # floor
    parts.append('<rect x="0" y="520" width="1600" height="380" fill="url(#floor)"/>')
    for i in range(10):
        y = 540 + i * 38
        parts.append(f'<path d="M0 {y} H1600" stroke="#8f5f38" stroke-width="2.5" opacity="0.3"/>')
    for i in range(9):
        x = 60 + i * 190
        parts.append(f'<path d="M{x} 520 L{x - 40} 900" stroke="#8f5f38" stroke-width="2.5" opacity="0.22"/>')
    # window
    parts.append('<g filter="url(#paper)">')
    parts.append('<rect x="880" y="126" width="410" height="360" rx="10" fill="#b9895e" stroke="#74482a" stroke-width="7"/>')
    parts.append('<rect x="900" y="146" width="370" height="320" rx="6" fill="url(#sky)"/>')
    parts.append('<path d="M900 400 Q1020 350 1150 395 T1270 380 V466 H900 Z" fill="#9cc48f" opacity="0.85"/>')
    parts.append('<circle cx="1170" cy="220" r="46" fill="#fff3c4" opacity="0.85"/>')
    parts.append('<path d="M1085 146 V466 M900 306 H1270" stroke="#f6ead6" stroke-width="10"/>')
    parts.append('<rect x="914" y="160" width="342" height="300" rx="4" fill="none" stroke="#8a5a36" stroke-width="4" opacity="0.5"/>')
    # curtains
    parts.append('<path d="M820 118 Q860 240 840 500 L900 500 Q900 260 892 126 Z" fill="#f7e8ce" stroke="#c8a57a" stroke-width="4" opacity="0.95"/>')
    parts.append('<path d="M1340 118 Q1300 250 1318 500 L1262 500 Q1264 260 1272 126 Z" fill="#f7e8ce" stroke="#c8a57a" stroke-width="4" opacity="0.95"/>')
    parts.append('<path d="M832 300 Q870 318 892 296 M1268 300 Q1300 318 1332 296" stroke="#c98557" stroke-width="8" fill="none" opacity="0.7"/>')
    parts.append('</g>')
    # curtains rod
    parts.append('<path d="M800 112 H1360" stroke="#7c5232" stroke-width="10" stroke-linecap="round"/>')
    parts.append('<circle cx="800" cy="112" r="12" fill="#8f5f38"/><circle cx="1360" cy="112" r="12" fill="#8f5f38"/>')
    # wall frames + shelf
    parts.append(frame(430, 150, 190, 130, "land"))
    parts.append(frame(650, 176, 120, 150, "cat"))
    parts.append('<rect x="1030" y="150" width="0" height="0"/>')
    # wardrobe left
    parts.append('<g filter="url(#paper)"><rect x="42" y="150" width="190" height="500" rx="10" fill="url(#wood)" stroke="#6b4428" stroke-width="6"/>')
    parts.append('<path d="M137 156 V644" stroke="#6b4428" stroke-width="4"/>')
    parts.append('<rect x="60" y="176" width="58" height="190" rx="4" fill="#c08a55" stroke="#7a4f2e" stroke-width="3" opacity="0.7"/>')
    parts.append('<rect x="156" y="176" width="58" height="190" rx="4" fill="#c08a55" stroke="#7a4f2e" stroke-width="3" opacity="0.7"/>')
    parts.append('<circle cx="124" cy="400" r="7" fill="#6f4528"/><circle cx="150" cy="400" r="7" fill="#6f4528"/>')
    parts.append('</g>')
    parts.append(plant(160, 152, 0.55, "#b9764c", 6, True))
    # rug
    parts.append('<g filter="url(#paper)"><rect x="120" y="656" width="700" height="180" rx="26" fill="url(#rugPattern)" stroke="#a4674a" stroke-width="5" opacity="0.95"/>')
    parts.append('<rect x="140" y="672" width="660" height="148" rx="18" fill="none" stroke="#f1d8be" stroke-width="4" opacity="0.8"/></g>')
    # bed
    parts.append('<g filter="url(#paper)">')
    parts.append('<rect x="170" y="352" width="580" height="220" rx="34" fill="#b77e4f" stroke="#6b4428" stroke-width="6"/>')
    parts.append('<path d="M180 420 Q460 380 740 420 L740 560 Q460 590 180 560 Z" fill="#f4e4cb" stroke="#8a5a36" stroke-width="5"/>')
    parts.append('<path d="M190 500 Q460 470 730 500 L730 700 Q460 760 190 700 Z" fill="#fbf0de" stroke="#b78d67" stroke-width="5"/>')
    parts.append('<path d="M200 560 Q470 620 720 556 L712 676 Q460 736 206 676 Z" fill="#e6b3a2" stroke="#a97460" stroke-width="4" opacity="0.95"/>')
    # pillows
    parts.append('<g transform="rotate(-6 320 470)"><rect x="230" y="420" width="190" height="96" rx="28" fill="#f8ecd8" stroke="#b78d67" stroke-width="4"/></g>')
    parts.append('<g transform="rotate(5 470 460)"><rect x="390" y="404" width="190" height="92" rx="28" fill="#f1d3c5" stroke="#b78d67" stroke-width="4"/></g>')
    parts.append('<rect x="320" y="500" width="150" height="70" rx="22" fill="#f3d59b" stroke="#b78d67" stroke-width="4"/>')
    # blanket folds
    for i in range(4):
        parts.append(f'<path d="M{240 + i * 118} 575 Q{260 + i * 118} 620 {245 + i * 114} 690" stroke="#c98777" stroke-width="4" fill="none" opacity="0.5"/>')
    parts.append('</g>')
    # nightstand & lamp
    parts.append('<g filter="url(#paper)"><rect x="776" y="520" width="160" height="170" rx="10" fill="url(#wood)" stroke="#6b4428" stroke-width="5"/>')
    parts.append('<rect x="790" y="560" width="132" height="46" rx="6" fill="#d7a26e" stroke="#7a4f2e" stroke-width="3"/><circle cx="856" cy="583" r="6" fill="#6f4528"/>')
    parts.append('</g>')
    parts.append('<circle cx="856" cy="470" r="150" fill="url(#lampGlow)" opacity="0.85"/>')
    parts.append('<g><rect x="838" y="492" width="36" height="70" rx="6" fill="#e7c78f" stroke="#8a653f" stroke-width="3"/>')
    parts.append('<path d="M806 492 L906 492 L884 430 L828 430 Z" fill="#f6d99e" stroke="#8a653f" stroke-width="4"/></g>')
    parts.append(books(792, 520, ["#c96b58", "#7a9c8a", "#e0b76a", "#8c7ab0"], True))
    parts.append(books(1040, 646, ["#c96b58", "#e0b76a", "#6f8f9d"], False))
    # plant right corner
    parts.append(plant(1460, 760, 1.15, "#b9764c", 8))
    parts.append(plant(1260, 636, 0.62, "#c98457", 6, True))
    # slippers & basket
    parts.append('<g transform="translate(820 772)"><ellipse cx="0" cy="0" rx="42" ry="18" fill="#e7cdb0" stroke="#9a7352" stroke-width="4"/><ellipse cx="86" cy="10" rx="42" ry="18" fill="#e7cdb0" stroke="#9a7352" stroke-width="4"/></g>')
    parts.append(string_lights(80, 110, 780, 104, 62, 9))
    parts.append(string_lights(980, 106, 1540, 112, 58, 9))
    parts.append('</g>')
    parts.append(paper_overlay())
    parts.append('</svg>')
    return "\n".join(parts)


def bathroom_svg() -> str:
    parts = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">', defs(23)]
    parts.append('<rect width="1600" height="900" fill="#eef3ed"/>')
    parts.append('<rect x="0" y="0" width="1600" height="560" fill="url(#tilesWall)"/>')
    parts.append('<rect x="0" y="560" width="1600" height="340" fill="url(#tilesFloor)"/>')
    # soft tile shading
    parts.append('<rect x="0" y="520" width="1600" height="60" fill="#d8cfbd" opacity="0.5"/>')
    # window right-top
    parts.append('<g filter="url(#paper)"><rect x="1260" y="90" width="250" height="240" rx="10" fill="#b9895e" stroke="#74482a" stroke-width="7"/>')
    parts.append('<rect x="1278" y="108" width="214" height="204" rx="6" fill="url(#sky)"/>')
    parts.append('<path d="M1278 270 Q1370 230 1492 262 V312 H1278 Z" fill="#9cc48f" opacity="0.8"/>')
    parts.append('<path d="M1385 108 V312 M1278 210 H1492" stroke="#f6ead6" stroke-width="9"/>')
    parts.append('<path d="M1238 86 Q1216 200 1230 350 L1290 350 Q1276 200 1282 92 Z" fill="#f7e8ce" stroke="#c8a57a" stroke-width="4" opacity="0.95"/></g>')
    # shower glass right
    parts.append('<g filter="url(#paper)">')
    parts.append('<rect x="1100" y="150" width="120" height="470" rx="8" fill="#d9edf0" opacity="0.55" stroke="#8fb3b8" stroke-width="5"/>')
    parts.append('<rect x="1130" y="132" width="60" height="20" rx="6" fill="#b8b0a0" stroke="#7a7365" stroke-width="3"/>')
    parts.append('<path d="M1160 152 V196" stroke="#9aa39c" stroke-width="8"/><path d="M1128 196 H1192 L1180 224 H1140 Z" fill="#c9c2b4" stroke="#7a7365" stroke-width="3"/>')
    for i in range(6):
        parts.append(f'<path d="M{1136 + i * 9} 232 l{2 + (i % 2) * 3} 70" stroke="#9cc6d2" stroke-width="3" opacity="0.55" stroke-linecap="round"/>')
    parts.append('<rect x="1220" y="300" width="70" height="130" rx="8" fill="#e8d9c2" stroke="#a98e6b" stroke-width="4"/><circle cx="1255" cy="346" r="16" fill="#f4c9a0" stroke="#a98e6b" stroke-width="3"/>')
    parts.append('</g>')
    # bathtub left
    parts.append('<circle cx="430" cy="360" r="280" fill="url(#warmGlow)" opacity="0.6"/>')
    parts.append('<g filter="url(#paper)">')
    parts.append('<path d="M140 320 Q160 250 470 240 Q760 250 780 340 L740 640 Q460 690 200 650 Z" fill="url(#tub)" stroke="#8f8676" stroke-width="6"/>')
    parts.append('<path d="M150 330 Q450 388 772 338 L752 400 Q450 450 170 400 Z" fill="#bfe3ea" stroke="#7fa8b2" stroke-width="4" opacity="0.9"/>')
    parts.append('<path d="M188 420 Q460 478 738 424" stroke="#ffffff" stroke-width="10" fill="none" opacity="0.7"/>')
    parts.append('<path d="M180 400 Q200 560 250 650 M760 380 Q750 560 720 640" stroke="#b3a996" stroke-width="4" fill="none" opacity="0.6"/>')
    # feet
    parts.append('<path d="M256 656 q-10 44 12 48 q22 2 26 -40 M706 648 q-8 42 14 46 q22 2 26 -40" fill="#b98a5c" stroke="#7a5434" stroke-width="4"/>')
    # faucet
    parts.append('<path d="M690 300 q0 -80 -60 -80 q-46 0 -46 40" fill="none" stroke="#c9a25d" stroke-width="14" stroke-linecap="round"/>')
    parts.append('<rect x="736" y="286" width="44" height="26" rx="8" fill="#d9b675" stroke="#8d6c3a" stroke-width="3"/>')
    parts.append('</g>')
    # steam wisps
    for i in range(4):
        parts.append(f'<path d="M{260 + i * 130} 300 q-22 -60 6 -110 q26 -46 -4 -96" stroke="#ffffff" stroke-width="7" fill="none" opacity="0.55" filter="url(#soft6)" stroke-linecap="round"/>')
    # stool with towels
    parts.append('<g filter="url(#paper)"><rect x="820" y="560" width="130" height="24" rx="8" fill="#c79157" stroke="#7a5434" stroke-width="4"/>')
    parts.append('<path d="M840 584 L852 690 M930 584 L918 690" stroke="#a97545" stroke-width="12" stroke-linecap="round"/>')
    parts.append('<rect x="832" y="520" width="104" height="44" rx="14" fill="#f8efe0" stroke="#b7a78f" stroke-width="4"/>')
    parts.append('<rect x="842" y="488" width="88" height="38" rx="12" fill="#eed3c5" stroke="#b7a78f" stroke-width="4"/></g>')
    # vanity + mirror
    parts.append('<circle cx="1010" cy="250" r="210" fill="url(#warmGlow)" opacity="0.65"/>')
    parts.append('<g filter="url(#paper)">')
    parts.append('<rect x="820" y="400" width="370" height="260" rx="16" fill="url(#wood)" stroke="#6b4428" stroke-width="6"/>')
    parts.append('<rect x="842" y="486" width="150" height="150" rx="8" fill="#d7a26e" stroke="#7a4f2e" stroke-width="3"/>')
    parts.append('<rect x="1010" y="486" width="150" height="150" rx="8" fill="#d7a26e" stroke="#7a4f2e" stroke-width="3"/>')
    parts.append('<circle cx="918" cy="560" r="7" fill="#6f4528"/><circle cx="1084" cy="560" r="7" fill="#6f4528"/>')
    parts.append('<path d="M800 400 Q1005 350 1210 400 L1190 464 Q1005 486 820 464 Z" fill="#fbf6ec" stroke="#8f8676" stroke-width="5"/>')
    parts.append('<ellipse cx="1005" cy="414" rx="120" ry="26" fill="#e3eef0" stroke="#9fb6b8" stroke-width="3"/>')
    parts.append('<path d="M1005 312 q0 -70 52 -70 q40 0 40 44" fill="none" stroke="#c9a25d" stroke-width="13" stroke-linecap="round"/>')
    # mirror
    parts.append('<circle cx="1005" cy="234" r="118" fill="#dfeef0" stroke="#b98a5c" stroke-width="12"/>')
    parts.append('<circle cx="1005" cy="234" r="118" fill="none" stroke="#f3e0bf" stroke-width="4" opacity="0.7"/>')
    parts.append('<path d="M930 180 Q990 150 1065 176" stroke="#ffffff" stroke-width="10" fill="none" opacity="0.65" stroke-linecap="round"/>')
    parts.append('</g>')
    parts.append(plant(1010, 400, 0.30, "#c98457", 5, True))
    parts.append('<rect x="1092" y="352" width="40" height="54" rx="10" fill="#e7b8a0" stroke="#a97460" stroke-width="3"/><rect x="1100" y="330" width="24" height="24" rx="6" fill="#c9c2b4"/>')
    # wall sconces
    for sx in (790, 1220):
        parts.append(f'<circle cx="{sx}" cy="220" r="90" fill="url(#warmGlow)" opacity="0.8"/>')
        parts.append(f'<rect x="{sx - 8}" y="196" width="16" height="46" rx="6" fill="#d9b675" stroke="#8d6c3a" stroke-width="3"/><ellipse cx="{sx}" cy="188" rx="30" ry="16" fill="#f8e2ad" stroke="#8d6c3a" stroke-width="3"/>')
    # plants & basket
    parts.append(plant(130, 800, 0.95, "#c98457", 8))
    parts.append(plant(1400, 780, 1.05, "#b9764c", 7))
    parts.append(flower_cluster(1100, 820, 1.4))
    parts.append('<g transform="translate(1480 640)"><path d="M-50 0 Q-70 70 -40 120 L40 120 Q70 70 50 0 Z" fill="#d9b184" stroke="#8a653f" stroke-width="4"/><path d="M-56 14 Q0 4 56 14" stroke="#8a653f" stroke-width="5" fill="none"/><rect x="-44" y="-26" width="88" height="34" rx="12" fill="#f8efe0" stroke="#b7a78f" stroke-width="4"/></g>')
    # bath mat
    parts.append('<rect x="300" y="720" width="380" height="110" rx="26" fill="#f3e5d0" stroke="#c5ae91" stroke-width="5" opacity="0.95" filter="url(#paper)"/>')
    parts.append('<rect x="326" y="742" width="328" height="66" rx="16" fill="none" stroke="#d3b998" stroke-width="4" opacity="0.75"/>')
    parts.append(string_lights(60, 100, 560, 96, 46, 7))
    parts.append(paper_overlay())
    parts.append('</svg>')
    return "\n".join(parts)


def courtyard_svg() -> str:
    parts = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">', defs(31)]
    # sky
    parts.append('<rect width="1600" height="900" fill="url(#sky)"/>')
    parts.append('<circle cx="300" cy="120" r="160" fill="url(#lampGlow)" opacity="0.6"/>')
    # soft clouds
    for cx, cy, sc in [(240, 110, 1.0), (1180, 90, 1.2), (780, 70, 0.8)]:
        parts.append(f'<g opacity="0.75" filter="url(#soft6)"><ellipse cx="{cx}" cy="{cy}" rx="{150 * sc}" ry="{38 * sc}" fill="#ffffff"/><ellipse cx="{cx - 70 * sc}" cy="{cy - 18 * sc}" rx="{80 * sc}" ry="{34 * sc}" fill="#ffffff"/><ellipse cx="{cx + 80 * sc}" cy="{cy - 12 * sc}" rx="{90 * sc}" ry="{30 * sc}" fill="#ffffff"/></g>')
    # distant hills / rooftops
    parts.append('<path d="M0 300 Q220 230 460 280 Q760 210 1050 280 Q1320 230 1600 290 V420 H0 Z" fill="#a9c6a0" opacity="0.75"/>')
    parts.append('<path d="M980 300 l60 -44 l70 44 Z M1090 310 l54 -38 l60 38 Z M1210 300 l58 -42 l64 42 Z" fill="#c98771" opacity="0.55"/>')
    # fence
    parts.append('<g opacity="0.9">')
    parts.append('<rect x="0" y="300" width="1600" height="14" fill="#b9895e" stroke="#7a5434" stroke-width="3"/>')
    for i in range(26):
        x = 14 + i * 62
        parts.append(f'<path d="M{x} 380 V300 l22 -18 l22 18 V380 Z" fill="#d8ab7a" stroke="#8a5f3a" stroke-width="3" opacity="0.92"/>')
    parts.append('</g>')
    # trees background
    parts.append(tree(90, 460, 0.82, -4))
    parts.append(tree(1530, 470, 0.78, 5))
    parts.append(tree(1260, 420, 0.55, 3))
    # lawn
    parts.append('<path d="M0 360 Q800 320 1600 360 V900 H0 Z" fill="url(#green)"/>')
    # lawn texture strokes
    for i in range(20):
        x = 40 + i * 82
        parts.append(f'<path d="M{x} {430 + (i % 4) * 36} q10 -16 20 0 M{x + 26} {440 + (i % 3) * 34} q10 -14 20 0" stroke="#6f9a5e" stroke-width="3" fill="none" opacity="0.35"/>')
    # stone path to pavilion
    stones = [(520, 840, 110, 42), (610, 790, 96, 36), (720, 760, 92, 34), (840, 740, 90, 32), (960, 720, 88, 30), (1070, 700, 86, 30), (1180, 690, 84, 28)]
    for i, (sx, sy, rx, ry) in enumerate(stones):
        parts.append(f'<ellipse cx="{sx}" cy="{sy}" rx="{rx}" ry="{ry}" fill="#e7d7b8" stroke="#a98c63" stroke-width="4" opacity="0.92"/>')
        parts.append(f'<ellipse cx="{sx - 12}" cy="{sy - 8}" rx="{rx * 0.6}" ry="{ry * 0.55}" fill="#f4e8ce" opacity="0.7"/>')
    # garden bed area left (background soil beds; DOM adds interactive plots over it)
    parts.append('<g filter="url(#paper)"><rect x="86" y="612" width="470" height="190" rx="18" fill="#b9855a" stroke="#7a5434" stroke-width="6"/>')
    parts.append('<rect x="104" y="628" width="434" height="156" rx="12" fill="#6e4c35" stroke="#5b3d29" stroke-width="4"/>')
    for i in range(3):
        parts.append(f'<path d="M{126 + i * 140} 640 q56 40 0 130" stroke="#8a6447" stroke-width="6" fill="none" opacity="0.6"/>')
    parts.append('</g>')
    # pond
    parts.append('<g filter="url(#paper)">')
    parts.append('<path d="M620 690 Q640 600 800 596 Q980 592 1060 664 Q1110 730 1020 800 Q900 872 750 852 Q630 810 620 690 Z" fill="#cbbfa8" stroke="#8d7a5e" stroke-width="8"/>')
    parts.append('<path d="M648 694 Q668 622 804 618 Q960 616 1032 676 Q1074 730 996 786 Q890 844 760 828 Q652 792 648 694 Z" fill="url(#water)" stroke="#5d8fa3" stroke-width="5"/>')
    parts.append('<path d="M690 700 Q800 660 940 690 M700 760 Q820 790 960 750" stroke="#e8f6f8" stroke-width="8" fill="none" opacity="0.55" stroke-linecap="round"/>')
    # lily pads & stones
    for px, py, r in [(720, 740, 30), (860, 790, 24), (960, 690, 28), (780, 670, 20)]:
        parts.append(f'<path d="M{px} {py} a{r} {r * 0.55} 0 1 1 {r * 0.2} {r * 0.1} l-{r * 0.2} -{r * 0.1} Z" fill="#7fb57a" stroke="#4f7f4c" stroke-width="3"/>')
    for sx, sy, rx, ry in [(610, 760, 34, 22), (1080, 720, 30, 20), (980, 840, 28, 18), (700, 620, 26, 18)]:
        parts.append(f'<ellipse cx="{sx}" cy="{sy}" rx="{rx}" ry="{ry}" fill="#b9b3a4" stroke="#7d7668" stroke-width="3"/>')
    # reeds
    for rx, ry in [(640, 650), (664, 640), (1056, 700), (1070, 716)]:
        parts.append(f'<path d="M{rx} {ry} q-10 -60 8 -104" stroke="#5f8a52" stroke-width="5" fill="none"/><ellipse cx="{rx + 8}" cy="{ry - 108}" rx="9" ry="22" fill="#8a6547" stroke="#5f452f" stroke-width="2"/>')
    parts.append('</g>')
    # pavilion right
    parts.append('<g filter="url(#paper)">')
    parts.append('<rect x="1130" y="512" width="380" height="74" rx="12" fill="#c48f5a" stroke="#7a5434" stroke-width="5"/>')
    parts.append('<rect x="1146" y="534" width="348" height="36" rx="6" fill="#ddb17c" opacity="0.85"/>')
    for px in (1146, 1476):
        parts.append(f'<rect x="{px}" y="360" width="28" height="190" rx="8" fill="#a97144" stroke="#6f4528" stroke-width="4"/>')
    # roof
    parts.append('<path d="M1060 370 Q1310 220 1580 370 Q1520 392 1310 398 Q1130 392 1060 370 Z" fill="#b56752" stroke="#7a3f32" stroke-width="6"/>')
    parts.append('<path d="M1100 356 Q1310 250 1540 356 M1150 334 Q1310 276 1490 334" stroke="#e0a08a" stroke-width="5" fill="none" opacity="0.65"/>')
    parts.append('<circle cx="1310" cy="252" r="14" fill="#d9b675" stroke="#8d6c3a" stroke-width="3"/>')
    # lanterns under roof
    for lx in (1160, 1310, 1460):
        parts.append(f'<line x1="{lx}" y1="392" x2="{lx}" y2="428" stroke="#7a5434" stroke-width="3"/><circle cx="{lx}" cy="458" r="56" fill="url(#warmGlow)" opacity="0.75"/><rect x="{lx - 16}" y="428" width="32" height="44" rx="12" fill="#f6d58e" stroke="#a9743e" stroke-width="3"/>')
    # tea table & cushions in pavilion
    parts.append('<rect x="1240" y="540" width="160" height="18" rx="8" fill="#8d5b37" stroke="#5f3b22" stroke-width="4"/>')
    parts.append('<path d="M1260 558 L1248 618 M1380 558 L1392 618" stroke="#6f4528" stroke-width="12" stroke-linecap="round"/>')
    parts.append('<ellipse cx="1320" cy="536" rx="46" ry="22" fill="#f2e4cf" stroke="#8a5f3a" stroke-width="3"/>')
    parts.append('<path d="M1288 508 Q1320 486 1352 508 L1346 528 Q1320 538 1294 528 Z" fill="#e8e0d0" stroke="#8a5f3a" stroke-width="3"/><circle cx="1320" cy="492" r="7" fill="#c9a25d"/>')
    for cxp in (1200, 1418):
        parts.append(f'<ellipse cx="{cxp}" cy="560" rx="46" ry="20" fill="#e7b3a0" stroke="#a97460" stroke-width="3"/>')
    # climbing vine on post
    for i in range(8):
        parts.append(f'<ellipse cx="{1152 + (i % 3) * 14}" cy="{380 + i * 22}" rx="14" ry="10" fill="#7fae6a" stroke="#557f4c" stroke-width="2" transform="rotate({-30 + i * 12} {1152 + (i % 3) * 14} {380 + i * 22})"/>')
    parts.append('</g>')
    # bushes & flowers
    for bx, by, sc in [(560, 520, 1.2), (1080, 560, 1.0), (1440, 720, 1.3), (980, 560, 0.9)]:
        parts.append(f'<g transform="translate({bx} {by}) scale({sc})"><ellipse cx="0" cy="0" rx="96" ry="60" fill="#7fae6a" stroke="#557f4c" stroke-width="4" opacity="0.93"/><ellipse cx="-50" cy="-14" rx="60" ry="44" fill="#90bd7a" opacity="0.85"/><ellipse cx="50" cy="-8" rx="58" ry="42" fill="#6f9d5e" opacity="0.85"/></g>')
        parts.append(flower_cluster(bx, by + 20, sc * 0.9))
    parts.append(flower_cluster(260, 560, 1.3))
    parts.append(flower_cluster(1500, 560, 1.2))
    # sun rays
    parts.append('<path d="M300 120 L640 900 L820 900 L360 120 Z" fill="#fff4c9" opacity="0.14"/>')
    parts.append('<path d="M380 120 L900 900 L980 900 L420 120 Z" fill="#fff4c9" opacity="0.1"/>')
    # birds
    parts.append('<path d="M700 150 q18 -18 36 0 q18 -18 36 0 M1060 190 q14 -14 28 0 q14 -14 28 0" stroke="#7a6a55" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.7"/>')
    parts.append(paper_overlay())
    parts.append('</svg>')
    return "\n".join(parts)


def render_svg(name: str, svg: str) -> None:
    svg_path = SRC / f"{name}.svg"
    svg_path.write_text(svg, encoding="utf-8")
    html_path = SRC / f"{name}.html"
    html_path.write_text(
        f'<!doctype html><html><head><meta charset="utf-8"><style>html,body{{margin:0;padding:0;overflow:hidden;background:#f2dfc0}}svg{{display:block}}</style></head><body>{svg}</body></html>',
        encoding="utf-8",
    )
    png_path = SRC / f"{name}.png"
    with tempfile.TemporaryDirectory() as profile:
        subprocess.run(
            [
                CHROME, "--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars",
                "--force-device-scale-factor=1", f"--user-data-dir={profile}",
                f"--window-size={W},{H}", f"--screenshot={png_path}", html_path.as_uri(),
            ],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
    im = Image.open(png_path).convert("RGB")
    if im.size != (W, H):
        im = im.resize((W, H), Image.LANCZOS)
    im = im.resize((1600, 900), Image.LANCZOS)
    out = PUB / f"{name}.webp"
    im.save(out, "WEBP", quality=78, method=6)
    print(f"{name}: png={png_path.stat().st_size} webp={out.stat().st_size} {im.size}")


if __name__ == "__main__":
    render_svg("bedroom", bedroom_svg())
    render_svg("bathroom", bathroom_svg())
    render_svg("courtyard", courtyard_svg())
