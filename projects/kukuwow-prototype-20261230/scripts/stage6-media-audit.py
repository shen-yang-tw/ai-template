#!/usr/bin/env python3
"""第六階段媒體與動畫證據稽核：截圖/GIF、臉部無黑條黑洞、寵物/共同動作/植物旋轉像素差、自訂差異、夜景一致、盆栽綠葉、全景 PASS 檢查。"""
from pathlib import Path
from PIL import Image, ImageChops, ImageStat

ROOT = Path(__file__).resolve().parent.parent
SH = ROOT / 'screenshots'
PUB = ROOT / 'public/assets/stage6'
lines = ['=== 第六階段媒體與動畫稽核 evidence/stage6-media-audit.txt ===']
ok_all = True

def diff(a, b, crop=None):
    ia = Image.open(a).convert('RGB'); ib = Image.open(b).convert('RGB')
    if crop:
        ia = ia.crop(crop); ib = ib.crop(crop)
    d = ImageChops.difference(ia, ib); s = ImageStat.Stat(d).mean
    return sum(s) / 3.0

def seq(pattern, n, crop=None):
    return [diff(SH / pattern.format(i=i), SH / pattern.format(i=i + 1), crop) for i in range(n - 1)]

def check(name, ok, detail):
    global ok_all
    ok_all = ok_all and ok
    lines.append(f'[{"PASS" if ok else "FAIL"}] {name} — {detail}')

# 1. panorama evidence
pan = (ROOT / 'evidence/stage6-panoramas.txt').read_text()
check('全景證據檔 5 場景 PASS', pan.count('| PASS') >= 5 and 'SUMMARY: PASS' in pan, f'pass_lines={pan.count("| PASS")} summary={"SUMMARY: PASS" in pan}')

# 2. face screenshots: no pure-black bars/holes
for f in ['stage6-face-idle.png', 'stage6-face-blink.png', 'stage6-face-open.png', 'stage6-face-speak-0.png', 'stage6-face-speak-1.png']:
    p = SH / f
    if not p.exists():
        check(f'臉部截圖 {f}', False, 'missing'); continue
    im = Image.open(p).convert('RGB'); w, h = im.size
    crop = im.crop((int(w * 0.32), int(h * 0.02), int(w * 0.68), int(h * 0.36)))
    px = crop.load(); dark = 0; tot = 0
    for y in range(crop.height):
        for x in range(crop.width):
            r, g, b = px[x, y]; tot += 1
            if max(r, g, b) < 40: dark += 1
    ratio = dark / max(1, tot) * 100
    check(f'臉部無黑條/黑洞（{f} 臉部 ROI 純黑像素 <1%）', ratio < 1.0, f'dark={ratio:.2f}%')

d_blink = diff(SH / 'stage6-face-blink.png', SH / 'stage6-face-open.png')
check('眨眼閉/開截圖有像素差 (>0.1)', d_blink > 0.1, f'diff={d_blink:.3f}')
speak = seq('stage6-face-speak-{i}.png', 4)
check('嘴型說話連續截圖像素差 (max >0.05)', max(speak) > 0.05, f'diffs={[round(x,3) for x in speak]}')

# 3. pet actions
feed = seq('stage6-pet-feed-{i}.png', 5)
check('貓餵食動畫連續截圖像素差 (max>0.05)', max(feed) > 0.05, f'diffs={[round(x,3) for x in feed]} avg={sum(feed)/len(feed):.3f}')
pet = seq('stage6-pet-pet-{i}.png', 4)
check('狗撫摸動畫連續截圖像素差 (max>0.05)', max(pet) > 0.05, f'diffs={[round(x,3) for x in pet]}')

# 4. together action
tog = seq('stage6-together-{i}.png', 6)
check('一起做事共同動作連續截圖像素差 (max>0.05、avg>0.05)', max(tog) > 0.05 and sum(tog)/len(tog) > 0.05, f'diffs={[round(x,3) for x in tog]} avg={sum(tog)/len(tog):.3f}')

# 5. customize before/after
d_cz = diff(SH / 'stage6-customize-before.png', SH / 'stage6-customize-after.png')
check('換衣服/髮色/膚色前後角色 ROI 像素差 (>=8)', d_cz >= 8.0, f'diff={d_cz:.2f}')

# 6. plant spin + green ratio
spin = seq('stage6-plant-spin-{i}.png', 4)
check('植物 360 拖曳 4 張截圖像素差 (max>0.05)', max(spin) > 0.05, f'diffs={[round(x,3) for x in spin]}')
for f in ['rose-sprout-terracotta.webp', 'rose-bloom-blue.webp', 'sunflower-bloom-terracotta.webp']:
    p = PUB / 'plants/scene' / f
    im = Image.open(p).convert('RGBA'); px = im.load(); green = 0; tot = 0
    for y in range(0, im.height, 2):
        for x in range(0, im.width, 2):
            r, g, b, a = px[x, y]
            if a > 20:
                tot += 1
                if g > r * 1.05 and g > b * 1.05 and g > 70: green += 1
    ratio = green / max(1, tot) * 100
    check(f'盆栽綠葉比例 >=8%（{f}）', ratio >= 8.0, f'green={ratio:.1f}%')

# 7. night/day consistency
def lum(path, box):
    im = Image.open(path).convert('L').crop(box)
    return ImageStat.Stat(im).mean[0]
day = SH / 'stage6-day-living.png'; night = SH / 'stage6-night-living.png'
if day.exists() and night.exists():
    scene_ratio = lum(night, (100, 200, 1340, 820)) / lum(day, (100, 200, 1340, 820))
    actor_ratio = lum(night, (540, 540, 760, 800)) / lum(day, (540, 540, 760, 800))
    full_ratio = lum(night, (0, 0, 1440, 900)) / lum(day, (0, 0, 1440, 900))
    delta = abs(scene_ratio - actor_ratio)
    check('夜間全景與人物圖層亮度比一致（差異 <8%）', scene_ratio < 0.95 and actor_ratio < 0.95 and delta < 0.08, f'scene={scene_ratio:.3f} actor={actor_ratio:.3f} full={full_ratio:.3f} delta={delta:.3f}')
else:
    check('日夜截圖存在', False, 'missing day/night screenshot')

# 8. GIF outputs
def make_gif(files, out, crop=None, size=(360, 360), duration=260, loop=True):
    frames = []
    for f in files:
        p = SH / f
        if not p.exists(): return False
        im = Image.open(p).convert('RGB')
        if crop: im = im.crop(crop)
        im.thumbnail(size)
        frames.append(im)
    frames[0].save(SH / out, save_all=True, append_images=frames[1:], duration=duration, loop=0 if loop else 1, optimize=True)
    lines.append(f'GIF 產出：{out} ({(SH / out).stat().st_size} bytes, {len(frames)} frames)')
    return True

make_gif(['stage6-face-idle.png', 'stage6-face-blink.png', 'stage6-face-open.png', 'stage6-face-speak-0.png', 'stage6-face-speak-1.png', 'stage6-face-speak-2.png'], 'stage6-face.gif', size=(310, 568), duration=320)
make_gif(['stage6-pet-feed-0.png', 'stage6-pet-feed-1.png', 'stage6-pet-feed-2.png', 'stage6-pet-feed-3.png', 'stage6-pet-feed-4.png'], 'stage6-pet-feed.gif', crop=(160, 580, 520, 880), size=(360, 300), duration=220)
make_gif(['stage6-pet-pet-0.png', 'stage6-pet-pet-1.png', 'stage6-pet-pet-2.png', 'stage6-pet-pet-3.png'], 'stage6-pet-pet.gif', crop=(100, 520, 470, 880), size=(370, 360), duration=220)
make_gif([f'stage6-together-{i}.png' for i in range(6)], 'stage6-together.gif', crop=(300, 220, 1140, 860), size=(480, 360), duration=260)
make_gif([f'stage6-plant-spin-{i}.png' for i in range(4)], 'stage6-plant-360.gif', size=(360, 480), duration=340)
make_gif(['stage6-customize-before.png', 'stage6-customize-after.png'], 'stage6-customize.gif', size=(310, 568), duration=700, loop=False)
make_gif(['stage6-day-living.png', 'stage6-night-living.png'], 'stage6-day-night.gif', size=(520, 360), duration=800, loop=False)
make_gif(['stage6-sprite-summon.png', 'stage6-sprite-hidden.png'], 'stage6-sprite-show-hide.gif', size=(480, 300), duration=900, loop=False)
make_gif(['stage6-mobile-living.png', 'stage6-mobile-bedroom.png', 'stage6-mobile-kitchen.png', 'stage6-mobile-bathroom.png', 'stage6-mobile-courtyard.png'], 'stage6-mobile-scenes.gif', crop=(0, 0, 390, 844), size=(195, 422), duration=700)

lines.append('\nRESULT: ' + ('PASS — 第六階段媒體/動畫/臉部/夜景/植物/自訂證據全部通過' if ok_all else 'FAIL'))
out = ROOT / 'evidence/stage6-media-audit.txt'
out.write_text('\n'.join(lines) + '\n')
print('\n'.join(lines))
raise SystemExit(0 if ok_all else 1)
