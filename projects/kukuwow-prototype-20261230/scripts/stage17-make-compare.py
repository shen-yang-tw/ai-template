#!/usr/bin/env python3
"""第九階段：擷取版型圖內層 app 區域，與 UI 截圖並排輸出對照圖。"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SHOT = ROOT / 'screenshots'
prefix = sys.argv[1] if len(sys.argv) > 1 else 'stage17'

def make(ref_path, box, shot_name, out_name, target_h=600):
    ref = Image.open(ref_path).convert('RGB').crop(box)
    ui = Image.open(SHOT / shot_name).convert('RGB')
    rw = int(ref.width * target_h / ref.height)
    uw = int(ui.width * target_h / ui.height)
    ref = ref.resize((rw, target_h), Image.LANCZOS)
    ui = ui.resize((uw, target_h), Image.LANCZOS)
    gap = 24
    canvas = Image.new('RGB', (rw + uw + gap, target_h + 44), (250, 244, 232))
    canvas.paste(ref, (0, 44))
    canvas.paste(ui, (rw + gap, 44))
    d = ImageDraw.Draw(canvas)
    d.text((12, 14), 'REFERENCE LAYOUT (cropped)', fill=(91, 52, 23))
    d.text((rw + gap + 12, 14), 'STAGE 17 UI PREVIEW (1440x900 / 390x844)', fill=(91, 52, 23))
    canvas.save(SHOT / out_name, optimize=True)
    print(f'{out_name}: {canvas.size[0]}x{canvas.size[1]}')
    return out_name

if __name__ == '__main__':
    make(ROOT / 'reference' / 'layout-desktop2.png', (91, 180, 1554, 882),
         f'{prefix}-desktop.png', f'{prefix}-compare-desktop.png')
    make(ROOT / 'reference' / 'layout-mobile2.png', (10, 175, 625, 900),
         f'{prefix}-mobile.png', f'{prefix}-compare-mobile.png')
