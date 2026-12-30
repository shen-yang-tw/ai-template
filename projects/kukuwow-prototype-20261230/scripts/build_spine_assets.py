#!/usr/bin/env python3
"""第五階段：由角色/動物/小精靈去背圖拆解 11 個分層圖層，輸出 Spine 4.2 JSON + atlas + 圖集，供 PixiJS Spine 載入。
圖層：head, eyes-open, eyes-closed, mouth-closed, mouth-half, mouth-open, torso, arm-l, arm-r, leg-l, leg-r（每 actor 11 槽位）
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageStat
import hashlib, json, math

ROOT = Path(__file__).resolve().parent.parent
PUB3 = ROOT / 'public' / 'assets' / 'stage3'
PB = ROOT / 'public' / 'assets'
ANG = ROOT / 'public' / 'assets' / 'stage5' / 'angles'
OUT = ROOT / 'public' / 'assets' / 'stage5' / 'spine'
OUT.mkdir(parents=True, exist_ok=True)
CELL = 256
ACTORS = ['male','female','cat','dog','rabbit','bird','hamster','sprite']

def base_image(actor: str) -> Image.Image | None:
    cands = []
    if actor in ('male','female'):
        cands = [PUB3 / f'char-{actor}.webp']
    elif actor in ('cat','dog'):
        cands = [PUB3 / f'pet-{actor}.webp']
    elif actor == 'sprite':
        cands = [PB / 'sprite.webp']
    else:
        cands = [ANG / f'{actor}-0.webp']
    for p in cands:
        if p.exists():
            im = Image.open(p).convert('RGBA')
            im.thumbnail((CELL-16, CELL-16), Image.LANCZOS)
            c = Image.new('RGBA', (CELL, CELL), (0,0,0,0))
            c.alpha_composite(im, ((CELL-im.width)//2, (CELL-im.height)//2))
            return c
    return None

def mask_rect(w,h,box, fill=255):
    m=Image.new('L',(w,h),0); ImageDraw.Draw(m).rectangle(box, fill=fill); return m

def crop_mask(im, box):
    return im.crop(box)

def split_layers(im: Image.Image, actor: str) -> dict:
    w,h=im.size
    bbox=im.getbbox() or (0,0,w,h)
    x0,y0,x1,y1=bbox; bw=max(1,x1-x0); bh=max(1,y1-y0)
    def rel(fx0,fy0,fx1,fy1):
        return (int(x0+fx0*bw), int(y0+fy0*bh), int(x0+fx1*bw), int(y0+fy1*bh))
    pet = actor in ('cat','dog','rabbit','bird','hamster')
    sprite = actor=='sprite'
    layers={k:Image.new('RGBA',(w,h),(0,0,0,0)) for k in ['head','eyes-open','eyes-closed','mouth-closed','mouth-half','mouth-open','torso','arm-l','arm-r','leg-l','leg-r']}
    def copy_region(box, dst, src=im):
        dst.paste(src.crop(box), (box[0],box[1]))
    if sprite:
        head_box=rel(0.02,0.0,0.98,0.58)
        torso_box=rel(0.05,0.55,0.95,0.98)
        armL=rel(0.0,0.45,0.30,0.78); armR=rel(0.70,0.45,1.0,0.78)
        legL=rel(0.15,0.82,0.49,1.0); legR=rel(0.51,0.82,0.85,1.0)
        eye_boxes=[rel(0.35,0.47,0.47,0.59), rel(0.53,0.47,0.65,0.59)]; mouth_box=rel(0.43,0.60,0.57,0.70)
    elif pet:
        head_box=rel(0.0,0.0,1.0,0.52)
        torso_box=rel(0.08,0.45,0.92,0.95)
        armL=rel(0.0,0.35,0.28,0.72); armR=rel(0.72,0.35,1.0,0.72)
        legL=rel(0.05,0.70,0.49,1.0); legR=rel(0.51,0.70,0.95,1.0)
        eye_boxes=[rel(0.30,0.24,0.43,0.38), rel(0.57,0.24,0.70,0.38)]; mouth_box=rel(0.43,0.34,0.57,0.45)
    else:
        head_box=rel(0.02,0.0,0.98,0.20)
        torso_box=rel(0.06,0.17,0.94,0.55)
        armL=rel(0.0,0.18,0.30,0.55); armR=rel(0.70,0.18,1.0,0.55)
        legL=rel(0.08,0.52,0.49,1.0); legR=rel(0.51,0.52,0.92,1.0)
        eye_boxes=[rel(0.36,0.065,0.47,0.11), rel(0.53,0.065,0.64,0.11)]; mouth_box=rel(0.40,0.095,0.60,0.16)
    copy_region(head_box, layers['head'])
    # 臉部不破壞原圖：head 保留完整臉；eyes-open 疊原本眼像素（重疊無害）；眨眼時 eyes-closed 以橢圓膚色貼片蓋住再畫閉眼線
    sample_box=(max(0,eye_boxes[0][0]-8), max(0,eye_boxes[0][1]-8), min(w,eye_boxes[1][2]+8), min(h,eye_boxes[1][3]+8))
    reg=im.crop(sample_box).convert('RGB')
    px=[p for p in reg.getdata() if p[0]+p[1]+p[2]>60]
    skin=tuple(sum(p[i] for p in px)//max(1,len(px)) for i in range(3)) if px else (230,200,170)
    for eb in eye_boxes:
        ex0,ey0,ex1,ey1=eb
        layers['eyes-open'].paste(im.crop(eb), (ex0,ey0))
    dd=ImageDraw.Draw(layers['eyes-closed'])
    for ex0,ey0,ex1,ey1 in eye_boxes:
        dd.ellipse((ex0-2,ey0-1,ex1+2,ey1+1), fill=skin+(255,), outline=None)
        cy=(ey0+ey1)//2
        dd.line([(ex0+2,cy-1),(ex0+(ex1-ex0)//2, cy+2),(ex1-2,cy-1)], fill=(70,45,35,255), width=3)
    # 嘴巴疊層：原本嘴巴保留在 head；half/open 疊上更大嘴巴形狀（預設 closed 為透明小點）
    mx0,my0,mx1,my1=mouth_box
    mw=max(12,mx1-mx0); mh=max(8,my1-my0); mcx=(mx0+mx1)//2; mcy=(my0+my1)//2
    dm=ImageDraw.Draw(layers['mouth-closed'])
    dm.line([(mcx-mw//4, mcy),(mcx+mw//4,mcy)], fill=(110,60,55,255), width=2)
    for key,scale,fc in (('mouth-half',0.55,(150,66,66,255)),('mouth-open',1.0,(110,38,44,255))):
        dm=ImageDraw.Draw(layers[key])
        rw=int(mw*0.30*(0.7+scale*0.55)); rh=int(mh*0.62*scale+4)
        dm.ellipse((mcx-rw,mcy-rh,mcx+rw,mcy+rh), fill=fc, outline=(70,30,35,255), width=2)
    # torso/arms/legs from original
    copy_region(torso_box, layers['torso'])
    copy_region(armL, layers['arm-l'])
    copy_region(armR, layers['arm-r'])
    copy_region(legL, layers['leg-l'])
    copy_region(legR, layers['leg-r'])
    return layers

def pack_atlas(layers: dict, actor: str):
    names=list(layers.keys())
    crops={}; infos={}
    for name,im in layers.items():
        bbox=im.getbbox()
        if bbox is None:
            bbox=(0,0,1,1)
        x0,y0,x1,y1=bbox
        crop=im.crop(bbox)
        crops[name]=crop
        infos[name]={'w':crop.width,'h':crop.height,'cx':(x0+x1)/2,'cy':(y0+y1)/2}
    # shelf pack width 512
    width=512
    order=sorted(names, key=lambda n: -crops[n].height)
    x=y=rowh=0; pos={}
    for n in order:
        w,h=crops[n].size
        if x+w>width:
            x=0; y+=rowh; rowh=0
        pos[n]=(x,y)
        x+=w; rowh=max(rowh,h)
    height=max(1,y+rowh)
    page=Image.new('RGBA',(width,height),(0,0,0,0))
    for n in order:
        page.alpha_composite(crops[n], pos[n])
    page.save(OUT/f'{actor}.png','PNG',optimize=True)
    atlas=[f'{actor}.png', f'size: {width}, {height}', 'format: RGBA8888', 'filter: Linear,Linear', 'repeat: none']
    for n in order:
        w,h=crops[n].size
        px,py=pos[n]
        atlas += [n,'  rotate: false',f'  xy: {px}, {py}',f'  size: {w}, {h}',f'  orig: {w}, {h}','  offset: 0, 0','  index: -1']
    (OUT/f'{actor}.atlas').write_text('\n'.join(atlas)+'\n')
    return infos

def make_json(actor: str, pet: bool, sprite: bool, infos: dict):
    if sprite:
        pos={'root':(0,0),'hip':(0,80),'torso':(0,110),'head':(0,175),'armL':(-40,150),'armR':(40,150),'legL':(-18,80),'legR':(18,80)}
    elif pet:
        pos={'root':(0,0),'hip':(0,70),'torso':(0,85),'head':(0,165),'armL':(-38,120),'armR':(38,120),'legL':(-28,70),'legR':(28,70)}
    else:
        pos={'root':(0,0),'hip':(0,110),'torso':(0,135),'head':(0,218),'armL':(-36,190),'armR':(36,190),'legL':(-22,115),'legR':(22,115)}
    bones=[
        {'name':'root'},
        {'name':'hip','parent':'root','x':pos['hip'][0],'y':pos['hip'][1]},
        {'name':'torso','parent':'hip','x':pos['torso'][0]-pos['hip'][0],'y':pos['torso'][1]-pos['hip'][1]},
        {'name':'head','parent':'torso','x':pos['head'][0]-pos['torso'][0],'y':pos['head'][1]-pos['torso'][1]},
        {'name':'armL','parent':'torso','x':pos['armL'][0]-pos['torso'][0],'y':pos['armL'][1]-pos['torso'][1]},
        {'name':'armR','parent':'torso','x':pos['armR'][0]-pos['torso'][0],'y':pos['armR'][1]-pos['torso'][1]},
        {'name':'legL','parent':'hip','x':pos['legL'][0]-pos['hip'][0],'y':pos['legL'][1]-pos['hip'][1]},
        {'name':'legR','parent':'hip','x':pos['legR'][0]-pos['hip'][0],'y':pos['legR'][1]-pos['hip'][1]},
        {'name':'eyeL','parent':'head','x':-18,'y':183},
        {'name':'eyeR','parent':'head','x':18,'y':183},
        {'name':'mouth','parent':'head','x':0,'y':166},
    ]
    def att(bone, region):
        bx,by=pos[bone]; info=infos[region]
        worldx=info['cx']-128; worldy=256-info['cy']
        return {'x': round(worldx-bx,2), 'y': round(worldy-by,2), 'width': info['w'], 'height': info['h']}
    slots=[
        {'name':'leg-l','bone':'legL','attachment':'leg-l'},
        {'name':'leg-r','bone':'legR','attachment':'leg-r'},
        {'name':'torso','bone':'torso','attachment':'torso'},
        {'name':'arm-l','bone':'armL','attachment':'arm-l'},
        {'name':'arm-r','bone':'armR','attachment':'arm-r'},
        {'name':'head','bone':'head','attachment':'head'},
        {'name':'eyes','bone':'head','attachment':'eyes-open'},
        {'name':'mouth','bone':'head','attachment':'mouth-closed'},
    ]
    skin_att={}
    for slot,region,bone in (('leg-l','leg-l','legL'),('leg-r','leg-r','legR'),('torso','torso','torso'),('arm-l','arm-l','armL'),('arm-r','arm-r','armR'),('head','head','head')):
        skin_att[slot]={region: att(bone, region)}
    skin_att['eyes']={'eyes-open':att('head','eyes-open'),'eyes-closed':att('head','eyes-closed')}
    skin_att['mouth']={'mouth-closed':att('head','mouth-closed'),'mouth-half':att('head','mouth-half'),'mouth-open':att('head','mouth-open')}
    animations={
        'idle': {'bones': {
            'torso': {'translate':[{'time':0,'x':0,'y':0},{'time':1.2,'x':0,'y':1.8},{'time':2.4,'x':0,'y':0}], 'scale':[{'time':0,'x':1,'y':1},{'time':1.2,'x':1.015,'y':1.025},{'time':2.4,'x':1,'y':1}]},
            'head': {'rotate':[{'time':0,'value':0},{'time':0.8,'value':-2.5},{'time':1.6,'value':2.5},{'time':2.4,'value':0}]},
            'armL': {'rotate':[{'time':0,'value':0},{'time':1.2,'value':3},{'time':2.4,'value':0}]},
            'armR': {'rotate':[{'time':0,'value':0},{'time':1.2,'value':-3},{'time':2.4,'value':0}]},
        }},
        'blink': {'slots': {'eyes': {'attachment':[{'time':0,'name':'eyes-open'},{'time':0.04,'name':'eyes-closed'},{'time':0.16,'name':'eyes-open'}]}}},
        'respond': {'bones': {
            'hip': {'translate':[{'time':0,'x':0,'y':0},{'time':0.35,'x':0,'y':12},{'time':0.9,'x':0,'y':6},{'time':1.2,'x':0,'y':0}]},
            'head': {'rotate':[{'time':0,'value':0},{'time':0.3,'value':-7},{'time':0.9,'value':-4},{'time':1.2,'value':0}]},
            'armL': {'rotate':[{'time':0,'value':0},{'time':0.35,'value':12},{'time':1.0,'value':0}]},
            'armR': {'rotate':[{'time':0,'value':0},{'time':0.35,'value':-12},{'time':1.0,'value':0}]},
        }, 'slots': {'mouth': {'attachment':[{'time':0,'name':'mouth-closed'},{'time':0.15,'name':'mouth-half'},{'time':0.3,'name':'mouth-open'},{'time':0.45,'name':'mouth-half'},{'time':0.6,'name':'mouth-open'},{'time':0.8,'name':'mouth-half'},{'time':0.95,'name':'mouth-closed'}]}}},
        'speak': {'slots': {'mouth': {'attachment':[{'time':0,'name':'mouth-closed'},{'time':0.12,'name':'mouth-half'},{'time':0.24,'name':'mouth-open'},{'time':0.38,'name':'mouth-half'},{'time':0.5,'name':'mouth-closed'},{'time':0.6,'name':'mouth-closed'}]}}},
        'sit': {'bones': {'hip':{'translate':[{'time':0,'x':0,'y':-10},{'time':0.1,'x':0,'y':-10}]}, 'legL':{'scale':[{'time':0,'x':1,'y':0.52},{'time':0.1,'x':1,'y':0.52}]}, 'legR':{'scale':[{'time':0,'x':1,'y':0.52},{'time':0.1,'x':1,'y':0.52}]}, 'armL':{'rotate':[{'time':0,'value':8},{'time':0.1,'value':8}]}, 'armR':{'rotate':[{'time':0,'value':-8},{'time':0.1,'value':-8}]}}},
        'walk': {'bones': {
            'legL': {'rotate':[{'time':0,'value':0},{'time':0.2,'value':14},{'time':0.4,'value':0},{'time':0.6,'value':-14},{'time':0.8,'value':0}]},
            'legR': {'rotate':[{'time':0,'value':0},{'time':0.2,'value':-14},{'time':0.4,'value':0},{'time':0.6,'value':14},{'time':0.8,'value':0}]},
            'armL': {'rotate':[{'time':0,'value':0},{'time':0.2,'value':-10},{'time':0.4,'value':0},{'time':0.6,'value':10},{'time':0.8,'value':0}]},
            'armR': {'rotate':[{'time':0,'value':0},{'time':0.2,'value':10},{'time':0.4,'value':0},{'time':0.6,'value':-10},{'time':0.8,'value':0}]},
            'hip': {'translate':[{'time':0,'x':0,'y':0},{'time':0.2,'x':0,'y':2},{'time':0.4,'x':0,'y':0},{'time':0.6,'x':0,'y':2},{'time':0.8,'x':0,'y':0}]},
        }},
    }
    data={'skeleton': {'hash':'kukuwow-'+actor,'spine':'4.2.0','x':0,'y':0,'width':256,'height':256,'images':'./','audio':''},
          'bones': bones, 'slots': slots, 'skins': [{'name':'default','attachments':skin_att}], 'animations': animations}
    (OUT/f'{actor}.json').write_text(json.dumps(data, ensure_ascii=False))
    return data

def main():
    recs=[]; missing=[]
    for actor in ACTORS:
        im=base_image(actor)
        if im is None:
            missing.append(actor); continue
        layers=split_layers(im, actor)
        # verify 11 layers non-empty
        checks=[]
        for k,v in layers.items():
            bbox=v.getbbox()
            if not bbox:
                checks.append(f'{k}:EMPTY'); continue
            crop=v.crop(bbox)
            a=crop.split()[3]
            cov=sum(1 for p in a.get_flattened_data() if p>10) if hasattr(a,'get_flattened_data') else sum(1 for p in a.getdata() if p>10)
            cov=cov/(crop.width*crop.height)
            ok = cov>0.02 and (bbox[2]-bbox[0])>8 and (bbox[3]-bbox[1])>8
            checks.append(f'{k}:{cov:.3f}')
            if not ok: checks[-1]+='(WARN)'
        infos=pack_atlas(layers, actor)
        make_json(actor, actor in ('cat','dog','rabbit','bird','hamster'), actor=='sprite', infos)
        recs.append(f'{actor} | layers={len(layers)} | page={(OUT/f"{actor}.png").stat().st_size} bytes | ' + ' '.join(checks))
    (ROOT/'evidence/stage5-spine-assets.txt').write_text('=== 第五階段 Spine 分層與骨骼素材 evidence/stage5-spine-assets.txt ===\n'+'\n'.join(recs)+'\nmissing='+str(missing)+'\n')
    print('spine actors', len(recs), 'missing', missing)

if __name__=='__main__': main()
