#!/usr/bin/env python3
"""第五階段媒體素材與動畫證據稽核：
- 5 張 2:1 全景圖尺寸/檔案/sha/接縫
- 27 張 8 格 sprite sheet（2048x256、每格 alpha 覆蓋>1%、相鄰像素差>8、鏡像相似度<0.90）
- 8 個角色 8 角度切圖（非空白、色調一致、非鏡像）
- Pixi/Spine 動畫連續截圖像素差、拖曳旋轉截圖差異
- 動畫 GIF 產出
"""
from pathlib import Path
from PIL import Image, ImageChops, ImageStat, ImageDraw
import hashlib, json, math

ROOT = Path(__file__).resolve().parent.parent
PUB = ROOT / 'public' / 'assets' / 'stage5'
SHOTS = ROOT / 'screenshots'
lines = []
ok_all = True

def sha(b):
    return hashlib.sha256(b).hexdigest()

def mean_diff(a, b):
    d = ImageChops.difference(a.convert('RGB'), b.convert('RGB'))
    s = ImageStat.Stat(d).mean
    return sum(s) / 3.0

def content_diff(a, b):
    """前景內容像素的平均 RGB 差（只看 alpha>8 的聯集，避免透明背景讓所有圖都相似）。"""
    a = a.convert('RGBA'); b = b.convert('RGBA')
    bg = Image.new('RGB', a.size, (245, 245, 245))
    ca = bg.copy(); ca.paste(a, (0, 0), a)
    cb = bg.copy(); cb.paste(b, (0, 0), b)
    d = ImageChops.difference(ca, cb).convert('L')
    ma = a.split()[3].point(lambda v: 255 if v > 8 else 0)
    mb = b.split()[3].point(lambda v: 255 if v > 8 else 0)
    mask = ImageChops.lighter(ma, mb)
    da = d.resize((128, 128)); mk = mask.resize((128, 128)).point(lambda v: 255 if v > 8 else 0)
    masked = ImageChops.multiply(da, mk)
    total = ImageStat.Stat(masked).sum[0]
    count = mk.histogram()[255]
    return total / max(1, count)

def mirror_sim(a, b):
    """a 與 b 水平鏡像後的前景內容相似度（1 - 內容平均差/255）；越小越不鏡像。"""
    return 1.0 - content_diff(a, b.transpose(Image.FLIP_LEFT_RIGHT)) / 255.0

lines.append('=== 第五階段媒體素材與動畫證據 evidence/stage5-media-audit.txt ===')

# 1. panoramas
lines.append('\n[1] 全景圖 2:1 equirectangular')
for name in ('living', 'bedroom', 'kitchen', 'bathroom', 'courtyard'):
    p = PUB / 'panoramas' / f'{name}.webp'
    im = Image.open(p)
    w, h = im.size
    rgb = im.convert('RGB')
    # wrap seam: compare leftmost and rightmost 4-px columns
    edge_l = rgb.crop((0, 0, 4, h)).resize((1, h)); edge_r = rgb.crop((w - 4, 0, w, h)).resize((1, h))
    seam = mean_diff(edge_l, edge_r)
    ok = w == 2 * h and w == 2048 and h == 1024 and p.stat().st_size < 2 * 1024 * 1024 and seam < 20
    ok_all = ok_all and ok
    lines.append(f'{name}: {w}x{h} ratio={w/h:.2f} bytes={p.stat().st_size} sha256={sha(p.read_bytes())} wrap_seam_edge_diff={seam:.2f}/255 <=20 -> {"PASS" if ok else "FAIL"}')

# 2. sprite sheets
lines.append('\n[2] 8 格 sprite sheet（2048x256，每格 256）')
sheets = sorted((PUB / 'sprites').glob('*-8.webp'))
worst_mirror = 0.0; worst_adj = 999.0; worst_cov = 1.0
for p in sheets:
    im = Image.open(p).convert('RGBA')
    w, h = im.size
    size_ok = (w, h) == (2048, 256) and p.stat().st_size <= 250 * 1024
    cells = [im.crop((i * 256, 0, (i + 1) * 256, 256)) for i in range(8)]
    covs = []
    for c in cells:
        a = c.split()[3]
        hist = a.histogram()
        covs.append(sum(hist[8:]) / (256 * 256))  # alpha > 8 counts as content
    nonblank = all(c > 0.01 for c in covs)
    adj = [content_diff(cells[i], cells[(i + 1) % 8]) for i in range(8)]
    # mirror similarity between distinct cells (compare cell i with mirrored cell j)
    mx = 0.0; mxx = ''
    for i in range(8):
        for j in range(8):
            if i == j: continue
            sim = mirror_sim(cells[i], cells[j])
            if sim > mx: mx = sim; mxx = f'{i}~{j}'
    ok = size_ok and nonblank and min(adj) > 8 and mx < 0.90
    ok_all = ok_all and ok
    worst_mirror = max(worst_mirror, mx); worst_adj = min(worst_adj, min(adj)); worst_cov = min(worst_cov, min(covs))
    lines.append(f'{p.name}: {w}x{h} bytes={p.stat().st_size} alpha_cov=[{min(covs)*100:.1f}%..{max(covs)*100:.1f}%] min_adj_content_diff={min(adj):.1f} max_mirror_sim={mx:.3f}({mxx}) -> {"PASS" if ok else "FAIL"}')
lines.append(f'摘要：{len(sheets)} 張；最差 alpha 覆蓋={worst_cov*100:.1f}% (>1%)；最小相鄰內容像素差={worst_adj:.1f} (>8)；最大鏡像內容相似度={worst_mirror:.3f} (<0.90)')

# 3. actor angle cells
lines.append('\n[3] 8 角色 × 8 角度切圖（非空白、色調一致、非鏡像）')
actors = ['male', 'female', 'cat', 'dog', 'rabbit', 'bird', 'hamster', 'sprite']
for a in actors:
    cells = []
    for i in range(8):
        p = PUB / 'angles' / f'{a}-{i}.webp'
        cells.append(Image.open(p).convert('RGBA'))
    covs = []
    lums = []
    for c in cells:
        px = c.load(); w, h = c.size
        n = 0; tot = 0.0
        for y in range(0, h, 4):
            for x in range(0, w, 4):
                r, g, b, al = px[x, y]
                if al > 20:
                    n += 1; tot += 0.299 * r + 0.587 * g + 0.114 * b
        covs.append(n / ((w // 4 + 1) * (h // 4 + 1)))
        lums.append(tot / max(1, n))
    mx = 0.0
    for i in range(8):
        for j in range(8):
            if i != j:
                mx = max(mx, mirror_sim(cells[i], cells[j]))
    lrange = max(lums) - min(lums)
    ok = all(c > 0.01 for c in covs) and lrange < 90 and mx < 0.90
    ok_all = ok_all and ok
    lines.append(f'{a}: cells=8 size={cells[0].size} alpha_cov=[{min(covs)*100:.1f}%..{max(covs)*100:.1f}%] luma_range={lrange:.1f} max_mirror_sim={mx:.3f} -> {"PASS" if ok else "FAIL"}')
lines.append('turnaround 單張 8 角度設定圖：public/assets/stage5/turnaround/*.webp（8 檔）')
for a in actors:
    p = PUB / 'turnaround' / f'{a}.webp'
    im = Image.open(p)
    lines.append(f'turnaround/{a}.webp: {im.size[0]}x{im.size[1]} bytes={p.stat().st_size} sha256={sha(p.read_bytes())[:16]}')

# 4. animation pixel diffs + GIF
lines.append('\n[4] Pixi/Spine 動畫與 360 拖曳連續截圖像素差')
def seq_diff(pattern, n, label, crop=None):
    global ok_all
    imgs = []
    for i in range(n):
        p = SHOTS / pattern.format(i=i)
        if not p.exists():
            lines.append(f'{label}: missing {p.name} -> FAIL'); ok_all = False; return None
        im = Image.open(p).convert('RGB')
        if crop:
            w, h = im.size; im = im.crop(((w - crop[0]) // 2, (h - crop[1]) // 2, (w + crop[0]) // 2, (h + crop[1]) // 2))
        imgs.append(im)
    diffs = [mean_diff(imgs[i], imgs[i + 1]) for i in range(n - 1)]
    maxd = max(diffs)
    ok = maxd > 0.05
    ok_all = ok_all and ok
    lines.append(f'{label}: frames={n} diffs={[round(d,3) for d in diffs]} max={maxd:.3f} (>0.05) -> {"PASS" if ok else "FAIL"}')
    return imgs

idle = seq_diff('stage5-anim-idle-{i}.png', 6, 'idle 動畫 6 張(200ms)')
motion = seq_diff('stage5-anim-motion-{i}.png', 6, 'respond/speak 動畫 6 張(200ms)')
spin = seq_diff('stage5-spin-pot-{i}.png', 4, '360 拖曳旋轉 4 張', crop=(480, 520))

def centered_crop(im, size=(520, 520)):
    w, h = im.size
    return im.crop(((w - size[0]) // 2, (h - size[1]) // 2, (w + size[0]) // 2, (h + size[1]) // 2))

def make_gif(frames, out, duration=220, crop=True):
    if not frames: return
    fs = [centered_crop(f).resize((420, 420)) if crop else f.resize((640, 400)) for f in frames]
    fs[0].save(out, save_all=True, append_images=fs[1:], duration=duration, loop=0, optimize=True)
    lines.append(f'GIF 產出：{out.name} ({out.stat().st_size} bytes, {len(fs)} frames)')

make_gif(idle, SHOTS / 'stage5-anim-idle.gif', 200, crop=False)
make_gif(motion, SHOTS / 'stage5-anim-speak.gif', 200, crop=False)
if spin:
    # spin screenshots: crop central card
    fs = [f.resize((480, 300)) for f in spin]
    fs[0].save(SHOTS / 'stage5-spin-pot.gif', save_all=True, append_images=fs[1:], duration=320, loop=0, optimize=True)
    lines.append(f'GIF 產出：stage5-spin-pot.gif ({(SHOTS / "stage5-spin-pot.gif").stat().st_size} bytes, {len(fs)} frames)')

lines.append('\nRESULT: ' + ('PASS — 全景/精靈圖/角度切圖/動畫像素差全部通過' if ok_all else 'FAIL'))
out = ROOT / 'evidence' / 'stage5-media-audit.txt'
out.write_text('\n'.join(lines) + '\n', encoding='utf-8')
print('\n'.join(lines))
raise SystemExit(0 if ok_all else 1)
