#!/usr/bin/env python3
"""第六階段：重繪真實盆栽（6 種植物 × 4 階段 × 8 角度）：盆器＋土＋綠莖綠葉＋花/果。
輸出 public/assets/stage6/plants/{kind}-{stage}-{0..7}.webp、plant-{kind}-{stage}-8.webp（2048x256）。
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
import math, io

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public/assets/stage6/plants'
OUT.mkdir(parents=True, exist_ok=True)
CELL = 256
SIZE = 1024  # supersample 4x of 256
KINDS = ['rose','sunflower','lavender','tomato','herb','succulent']
STAGES = ['seed','sprout','bud','bloom']
LEAF_COL = [(74,138,70),(92,158,82),(111,176,98),(64,120,62)]

def draw_plant(kind: str, stage: str, frame: int, ss: int = 2) -> Image.Image:
    W = CELL*ss
    im = Image.new('RGBA',(W,W),(0,0,0,0))
    d = ImageDraw.Draw(im)
    S = W/256.0
    ang = frame * math.pi / 4
    cx = 128*S
    pot_bottom = 238*S; pot_top = 178*S
    # pot
    pot_top_w = 34*S; pot_bot_w = 25*S
    d.polygon([(cx-pot_top_w, pot_top),(cx+pot_top_w, pot_top),(cx+pot_bot_w, pot_bottom),(cx-pot_bot_w, pot_bottom)], fill=(196,120,80,255), outline=(132,76,50,255))
    d.rectangle((cx-pot_top_w-3*S, pot_top-8*S, cx+pot_top_w+3*S, pot_top+3*S), fill=(212,136,94,255), outline=(132,76,50,255))
    d.ellipse((cx-pot_top_w+2*S, pot_top-11*S, cx+pot_top_w-2*S, pot_top-3*S), fill=(98,68,46,255))
    # pot highlight/shade
    d.polygon([(cx-pot_top_w+4*S, pot_top+6*S),(cx-10*S, pot_bottom-4*S),(cx-4*S, pot_bottom-4*S),(cx-pot_top_w+11*S, pot_top+6*S)], fill=(224,152,110,120))
    # soil mound
    d.ellipse((cx-30*S, pot_top-13*S, cx+30*S, pot_top+2*S), fill=(88,62,44,255))
    # plant scale by stage
    scale = {'seed':0.42,'sprout':0.62,'bud':0.82,'bloom':1.0}[stage]
    leaf_count = {'seed':2,'sprout':4,'bud':6,'bloom':8}[stage]
    base_y = pot_top - 4*S
    def leaf(x0,y0,length,width,rot,color):
        # rotated ellipse polygon
        pts=[]
        for t in range(0,360,12):
            a=math.radians(t); px=math.cos(a)*length; py=math.sin(a)*width
            rx=px*math.cos(rot)-py*math.sin(rot); ry=px*math.sin(rot)+py*math.cos(rot)
            pts.append((x0+rx,y0+ry))
        d.polygon(pts, fill=color+(255,), outline=(46,94,50,255))
        # vein
        ex=x0+math.cos(rot)*length*0.85; ey=y0+math.sin(rot)*length*0.85
        d.line([(x0,y0),(ex,ey)], fill=(42,86,46,170), width=max(1,int(S*1.2)))
    if kind == 'succulent':
        # rosette thick leaves
        n = int(4 + leaf_count)
        for i in range(n):
            rot = math.radians(-90 + (i - n/2)*22 + math.sin(ang)*8)
            ln = (34 if i%2==0 else 24)*S*scale
            leaf(cx + math.sin(ang)*2*S, base_y - 8*S*scale, ln, ln*0.36, rot, LEAF_COL[(i+frame)%4])
        if stage == 'bloom':
            for i in range(3):
                fx = cx + (i-1)*12*S; fy = base_y - 44*S*scale
                d.ellipse((fx-5*S, fy-5*S, fx+5*S, fy+5*S), fill=(242,184,196,255), outline=(180,110,130,255))
    else:
        # stems and leaves fan
        for i in range(leaf_count):
            spread = (i - (leaf_count-1)/2) * 0.34
            rot = math.radians(-90) + spread + 0.14*math.sin(ang + i*1.3)
            ln = (30 + 8*math.sin(i*1.7+frame*0.6)) * S * scale
            wd = ln*0.42
            lx = cx + math.sin(ang)* (3+i*0.5)*S
            ly = base_y - 5*S*scale
            # stem line
            sdx = cx + math.sin(spread)* (14+i*2)*S*scale; sdy = base_y - (12+i*3)*S*scale
            d.line([(cx, base_y), (sdx, sdy)], fill=(66,118,58,255), width=max(2,int(2.2*S)))
            leaf(sdx, sdy, ln, wd, rot, LEAF_COL[(i+frame)%4])
        if kind=='sunflower':
            stem_top = base_y - 68*S*scale
            d.line([(cx,base_y),(cx+math.sin(ang)*3*S, stem_top)], fill=(58,112,54,255), width=max(2,int(3*S)))
            if stage in ('bud','bloom'):
                r = (11 if stage=='bud' else 17)*S*scale
                fy = stem_top
                if stage=='bloom':
                    for k in range(10):
                        a=k*math.pi*2/10
                        px=cx+math.cos(a)*r*0.9; py=fy+math.sin(a)*r*0.9
                        d.ellipse((px-r*0.42,py-r*0.42,px+r*0.42,py+r*0.42), fill=(250,206,72,255), outline=(200,150,40,255))
                    d.ellipse((cx-r*0.48, fy-r*0.48, cx+r*0.48, fy+r*0.48), fill=(124,78,44,255), outline=(84,52,30,255))
                else:
                    d.ellipse((cx-r*0.55, fy-r*0.6, cx+r*0.55, fy+r*0.6), fill=(238,194,70,255), outline=(186,144,50,255))
        elif stage in ('bud','bloom') and kind in ('rose','lavender','tomato','herb'):
            # flowers/fruits on top of stems
            tips=[]
            for i in range(max(1, leaf_count//2)):
                fx = cx + (i-(leaf_count//4))*16*S*scale + math.sin(ang+i)*2*S
                fy = base_y - (36 + i*5)*S*scale
                tips.append((fx,fy))
            if kind=='rose':
                for fx,fy in tips:
                    r=(11 if stage=='bloom' else 7)*S*scale
                    col=(224,92,104) if stage=='bloom' else (206,120,126)
                    d.ellipse((fx-r,fy-r,fx+r,fy+r), fill=col+(255,), outline=(150,50,64,255))
                    if stage=='bloom':
                        d.ellipse((fx-r*0.55,fy-r*0.5,fx+r*0.5,fy+r*0.55), fill=(244,142,146,255))
                        d.ellipse((fx-r*0.25,fy-r*0.2,fx+r*0.25,fy+r*0.3), fill=(196,66,82,255))
            elif kind=='lavender':
                for fx,fy in tips:
                    for k in range(4):
                        yy=fy-k*7*S*scale
                        d.ellipse((fx-4*S*scale, yy-4*S*scale, fx+4*S*scale, yy+4*S*scale), fill=(152,112,206,255), outline=(100,72,156,255))
            elif kind=='tomato':
                for j,(fx,fy) in enumerate(tips):
                    r=(10 if stage=='bloom' else 6)*S*scale
                    col=(224,72,52) if stage=='bloom' else (130,168,72)
                    d.ellipse((fx-r,fy-r,fx+r,fy+r), fill=col+(255,), outline=(130,40,30,255))
                    if stage=='bloom':
                        d.ellipse((fx-r*0.35,fy-r*0.5,fx-r*0.05,fy-r*0.2), fill=(255,170,140,220))
            else: # herb: small white flowers
                for fx,fy in tips:
                    r=(5 if stage=='bloom' else 3)*S*scale
                    d.ellipse((fx-r,fy-r,fx+r,fy+r), fill=(248,244,224,255), outline=(170,160,120,255))
    im = im.resize((CELL,CELL), Image.LANCZOS)
    # subtle watercolor paper blur + sharpen
    im = im.filter(ImageFilter.GaussianBlur(0.25))
    return im

def fit_cell(im: Image.Image) -> Image.Image:
    im = im.convert('RGBA')
    bbox = im.getbbox()
    if bbox: im = im.crop(bbox)
    im.thumbnail((CELL-16, CELL-16), Image.LANCZOS)
    c = Image.new('RGBA',(CELL,CELL),(0,0,0,0))
    c.alpha_composite(im, ((CELL-im.width)//2, (CELL-im.height)//2))
    return c

def main():
    recs=[]; sheets=0
    combos = [('empty','seed')] + [(k,s) for k in KINDS for s in STAGES]
    for kind, stage in combos:
        frames=[]
        for i in range(8):
            if kind=='empty':
                # bare pot with soil
                W=CELL*2; im=Image.new('RGBA',(W,W),(0,0,0,0)); d=ImageDraw.Draw(im); S=W/256.0
                cx=128*S; pb=238*S; pt=178*S; tw=34*S; bw=25*S
                d.polygon([(cx-tw,pt),(cx+tw,pt),(cx+bw,pb),(cx-bw,pb)], fill=(196,120,80,255), outline=(132,76,50,255))
                d.rectangle((cx-tw-3*S,pt-8*S,cx+tw+3*S,pt+3*S), fill=(212,136,94,255), outline=(132,76,50,255))
                d.ellipse((cx-tw+2*S,pt-11*S,cx+tw-2*S,pt-3*S), fill=(88,62,44,255))
                frames.append(fit_cell(im.resize((CELL,CELL), Image.LANCZOS)))
            else:
                frames.append(fit_cell(draw_plant(kind, stage, i)))
        sheet=Image.new('RGBA',(CELL*8,CELL),(0,0,0,0))
        for i,f in enumerate(frames):
            sheet.paste(f,(i*CELL,0))
            f.save(OUT/f'{kind}-{stage}-{i}.webp','WEBP',quality=84,method=6)
        buf=io.BytesIO(); q=86; data=b''
        while q>=50:
            buf=io.BytesIO(); sheet.save(buf,'WEBP',quality=q,method=6); data=buf.getvalue()
            if len(data)<=240*1024: break
            q-=4
        sheet_id = 'empty' if kind=='empty' else f'{kind}-{stage}'
        (OUT/f'plant-{sheet_id}-8.webp').write_bytes(data)
        sheets+=1
        # green ratio on frame 0
        im=frames[0]; px=im.load(); green=0; tot=0
        for y in range(0,CELL,2):
            for x in range(0,CELL,2):
                r,g,b,a=px[x,y]
                if a>20:
                    tot+=1
                    if g>r*1.05 and g>b*1.05 and g>70: green+=1
        recs.append(f'{sheet_id} | 8 frames | sheet={(len(data))} bytes | green_ratio={green/max(1,tot):.2%}')
    (ROOT/'evidence/stage6-plants.txt').write_text('=== 第六階段盆栽素材 evidence/stage6-plants.txt ===\n'+'\n'.join(recs)+f'\nsheets={sheets}\n')
    print('plant sheets', sheets)

if __name__=='__main__': main()
