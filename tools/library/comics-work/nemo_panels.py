"""python -I nemo_panels.py [sheet folder]: where the panels are on each Little Nemo page, into nemo/panels.json (day: [[x, y, w, h], ...] in
reading order, parts of the page). Its gutters are too thin for the reader's own finder (reader/comicLook.js), which works on a small copy. The pages it
gets wrong are laid out by hand: ROWS and BOXES, in parts of a hundred, read off the page."""
import importlib.util,json,sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw,ImageFont
W=Path(__file__).resolve().parent
# Rows of panels: "where the row ends: where it's cut, ...". The last row's `+x,y` is Nemo's bed, standing in the last picture's corner.
ROWS={
 '1906-01-14':'14.3:/30.7:25,50,75/46.5:33,67/82:33,67/100:25.5,50,75',
 '1906-02-11':'16.5:/34:25.5,63/58.7:25/83:74.5/100:25,49,74.5',
 '1906-03-18':'17.5:/39:25,50,75/62:50/100:+76,83',
 '1906-03-25':'18:/36:/50:33.3,66.7/73.5:66.7/100:+75,82.5',
 '1906-04-08':'17.5:/38:25,50,75/58.7:33,66.7/100:+76,83',
 '1906-04-15':'17.7:/35.7:33.7,66.5/53:/71:/100:+76,81.5',
 '1906-05-13':'16.5:/33.5:/51:50/69.5:/100:+77,82',
 '1906-05-27':'16.5:/43:35,65.5/70:33.5,67/100:+77,82',
 '1906-06-03':'16.5:/43:50/70.5:50/100:+76,82',
 '1906-06-10':'16.5:/43.5:34,67/72:50/100:+76,82',
 '1906-07-22':'17.7:/39.5:/64:50/100:+76,82',
 '1906-08-19':'19:50/41:/69.5:33.5,67/100:+77,82',
 '1906-08-26':'23.5:/48:50.5/71.5:50.5/100:+77,82',
 '1906-09-02':'28.5:50/66.5:33.5,67/100:+77.5,82',
 '1906-09-09':'17.7:/41.5:50/66.5:50/100:+76.5,82',
 '1906-10-07':'32.5:50/65.5:50/100:50+77,82',
 '1906-11-18':'20.5:/43:50.5/64:/100:+77.5,82',
 '1906-12-02':'20:/45:33.5,66.5/70.5:33.5,66.5/100:33.5+77,82',
 '1906-12-09':'19:/46.5:33,67/72.5:/100:+76,82',
 '1906-12-23':'24.5:/46.5:33.5,67/68.5:33.5,67/100:+76,81.5',
 '1907-01-06':'19.7:50/39.5:50/59.5:50/79:50/100:+76,82',
 '1907-01-20':'33:/66:33,66.5/100:33+77,82',
 '1907-02-03':'17.7:50/43:25,50,74.5/68:33.3,66/100:39+76,81.5',
 '1907-02-10':'24.5:33.5,67/49.5:50.5/74.5:/100:+77,82',
 '1907-02-17':'39:33.3,66.5/100:33.3,66.5+75,81',
 '1907-03-24':'22:50/48.7:/70:50/100:+76,82',
 '1907-03-31':'33.7:33.5,66/66.5:50/100:+75.5,82',
 '1907-04-07':'22:50/46:50/69:/100:+78,82',
 '1907-04-21':'20.5:/43.5:50/68:50/100:+77.5,82',
 '1907-04-28':'20:33.3,66.3/49.5:50/100:36.5+76,82',
}
# Pages whose panels stand like bricks: each one's left, top, right and foot, in the order of the numbers printed on them.
BOXES={
 '1906-01-21':'0,0,33.5,16.5/33.5,0,66,16.5/66,0,100,16.5/0,16.5,25,33/25,16.5,50,33/50,16.5,74.5,33/74.5,16.5,100,33/0,33,25,45.5/0,45.5,25,58/25,33,62,58/58,33,100,83.5/0,58,62,83.5/0,83.5,36,100/36,83.5,75,100/75,83.5,100,100',
 '1906-02-04':'0,0,100,16/0,16,20,32.8/20,16,39.7,32.8/39.7,16,59.3,32.8/59.3,16,78.7,32.8/78.7,16,100,32.8/0,32.8,20,49.5/20,32.8,39.7,53/39.7,32.8,59.3,57.5/59.3,32.8,78.7,61.5/78.7,32.8,100,65/0,49.5,20,72.5/20,53,39.7,74.5/39.7,57.5,59.3,77/59.3,61.5,78.7,80.3/78.7,65,100,83/0,72.5,20,100/20,74.5,39.7,100/39.7,77,59.3,100/59.3,80.3,78.7,100/78.7,83,100,100',
 '1906-02-25':'0,0,100,15.7/0,15.7,25,30.5/25,15.7,50,42/50,15.7,74.7,53/74.7,15.7,100,53/0,30.5,25,71/25,42,50,71/0,71,25,100/25,71,50,100/50,53,100,100/74.5,83,100,100',
 '1906-03-04':'0,0,100,16/0,16,50,33/50,16,100,33/0,33,33.5,50/33.5,33,67,50/67,33,100,50/0,50,50.5,75/50.5,50,100,81.5/0,75,77.5,100/77,81.5,100,100',
 '1906-04-01':'0,0,100,18.5/0,18.5,33.3,36/33.3,18.5,66.7,36/66.7,18.5,100,36/0,36,37,58/37,36,100,82.5/0,58,37,100/37,71,75,100/74.5,82.5,100,100',
 '1906-05-06':'0,0,100,17/0,17,51,34.7/51,17,100,34.7/0,34.7,26,58.5/26,34.7,50.7,66/50.7,34.7,75.5,74/75.5,34.7,100,81.7/0,58.5,75.5,100/75.5,81.7,100,100',
 '1906-05-20':'0,0,100,16/0,16,33.7,34/33.7,16,66.7,34/66.7,16,100,34/0,34,25.3,66/25.3,34,50,66/50,34,74.5,66/74.5,34,100,82/0,66,25,100/25,66,50,100/50,66,74.5,100/74.5,82,100,100',
 '1906-07-01':'0,0,100,18/0,18,100,36.3/0,36.3,25.5,57.5/25.5,36.3,50,66/50,36.3,74.5,73.5/74.5,36.3,100,82/0,57.5,76,100/76,82,100,100',
}
def days():
    sys.path.insert(0,str(W.parent)); s=importlib.util.spec_from_file_location('make_comics',W.parent/'make_comics.py'); m=importlib.util.module_from_spec(s); s.loader.exec_module(m)
    return [d for b in m.nemo_days() for d in b]
def best(a,b,lo,hi,span):
    """The line down `a` (white is 1) that's nearest to all white between lo and hi with a drawn frame (`b`, dark is 1) on both its sides, along
    the lean that finds most: (how sure, where)."""
    n,w=a.shape; r=np.arange(0,n,2); out=(0,0); xs=np.arange(max(lo,span+12),min(hi,w-span-12))
    if not len(xs): return out
    for lean in range(-span,span+1,2):
        sh=np.round(lean*(r/n-.5)).astype(int)[:,None]+xs[None,:]; R=r[:,None]
        v=a[R,sh].mean(0); L=np.maximum.reduce([b[R,sh-o] for o in range(2,11)]).mean(0); Q=np.maximum.reduce([b[R,sh+o] for o in range(2,11)]).mean(0)
        t=np.minimum(L,Q); u=np.where((v>.8)&(t>.55),v+t,0); k=int(u.argmax())
        if u[k]>out[0]: out=(float(u[k]),int(xs[k]))
    return out
def split(a,b,box,W0,H0,depth=0):
    x0,y0,x1,y1=box; s,d=a[y0:y1,x0:x1],b[y0:y1,x0:x1]; w,h=x1-x0,y1-y0; mw,mh=int(W0*.115),int(H0*.12)
    got=[]
    if h>2*mh: v,k=best(s.T,d.T,mh,h-mh,8); got.append((v,'y',k))
    if w>2*mw: v,k=best(s,d,mw,w-mw,8); got.append((v,'x',k))
    if not got or depth>8: return [box]
    v,way,k=max(got)
    # A whole row across the page is cut off first.
    if way=='x' and got[0][1]=='y' and got[0][0]>1.45: v,way,k=got[0]
    if v<1.42: return [box]
    if way=='y': return split(a,b,(x0,y0,x1,y0+k),W0,H0,depth+1)+split(a,b,(x0,y0+k,x1,y1),W0,H0,depth+1)
    return split(a,b,(x0,y0,x0+k,y1),W0,H0,depth+1)+split(a,b,(x0+k,y0,x1,y1),W0,H0,depth+1)
def near(a,b,k,n):
    """The gutter within a hundredth or so of where the hand put it."""
    v,at=best(a,b,round(k-n*.013),round(k+n*.013)+1,6); return at if v>1.35 else round(k)
def rows(a,b,spec,W0,H0):
    out,top=[],0
    for row in spec.split('/'):
        foot,cuts=row.split(':'); cuts,_,bed=cuts.partition('+'); foot=H0 if foot=='100' else near(a.T,b.T,float(foot)*H0/100,H0)
        xs=[0,*(near(a[top:foot],b[top:foot],float(c)*W0/100,W0) for c in cuts.split(',') if c),W0]
        out+=[(x,top,z,foot) for x,z in zip(xs,xs[1:])]
        if bed: x,y=map(float,bed.split(',')); out.append((round(x*W0/100),round(y*H0/100),W0,H0))
        top=foot
    return out
def look(d):
    im=Image.open(W/'nemo'/f'{d}.jpg').convert('RGB'); s=900/im.width; im=im.resize((900,round(im.height*s)),Image.LANCZOS); p=np.asarray(im).astype(int)
    # White, not yellow: the weakest of the three colours is strong too.
    a=(p.min(2)>172).astype(float); a=np.maximum(a,np.maximum(np.roll(a,1,0),np.roll(a,1,1))); H,Wd=a.shape; b=(p.mean(2)<120).astype(float)
    if d in BOXES: ps=[tuple(round(float(v)*n/100) for v,n in zip(r.split(','),(Wd,H,Wd,H))) for r in BOXES[d].split('/')]
    elif d in ROWS: ps=rows(a,b,ROWS[d],Wd,H)
    else:
        ps=split(a,b,(0,0,Wd,H),Wd,H)
        # Nemo in his bed stands in the corner of the last picture: white above it and to its left.
        x0,y0,x1,y1=next(r for r in ps if r[2]==Wd and r[3]==H)
        if x1-x0>Wd*.3:
            top=(0,None)
            for h in range(int(H*.1),min(int(H*.26),y1-y0-20),2):
                for w in range(int(Wd*.14),min(int(Wd*.34),x1-x0-20),2):
                    X,Y=x1-w,y1-h; v=min(a[Y:y1-8,X].mean(),a[Y,X:x1-8].mean())
                    if v>top[0]: top=(v,(X,Y,x1,y1))
            if top[0]>.75: ps.append(top[1])
    # A little of the gutter round each, so no frame is cut.
    m=5; ps=[(max(0,x0-m),max(0,y0-m),min(Wd,x1+m),min(H,y1+m)) for x0,y0,x1,y1 in ps]
    return d,[[round(x0/Wd,4),round(y0/H,4),round((x1-x0)/Wd,4),round((y1-y0)/H,4)] for x0,y0,x1,y1 in ps]
if __name__=='__main__':
    D=days()
    with ProcessPoolExecutor(6) as q: R=dict(q.map(look,D))
    (W/'nemo'/'panels.json').write_text(json.dumps(R),encoding='utf-8'); print([len(R[d]) for d in D])
    if len(sys.argv)>1:
        f=ImageFont.truetype('arialbd.ttf',34)
        for s in range(0,60,20):
            o=Image.new('RGB',(10*256,2*344),'white')
            for k,d in enumerate(D[s:s+20]):
                im=Image.open(W/'nemo'/f'{d}.jpg').convert('RGB').resize((252,322)); g=ImageDraw.Draw(im,'RGBA')
                for i,(x,y,w,h) in enumerate(R[d]):
                    b=[x*252+1,y*322+1,(x+w)*252-2,(y+h)*322-2]; g.rectangle(b,fill=(255,0,0,38),outline=(255,0,0,255),width=2); g.text(((b[0]+b[2])/2-10,(b[1]+b[3])/2-18),str(i+1),fill=(0,0,0,255),font=f,stroke_width=3,stroke_fill='white')
                o.paste(im,(k%10*256,k//10*344)); ImageDraw.Draw(o).text((k%10*256+4,k//10*344+324),d,fill='black',font=ImageFont.truetype('arial.ttf',16))
            o.save(f'{sys.argv[1]}/np{s//20}.jpg',quality=86)
