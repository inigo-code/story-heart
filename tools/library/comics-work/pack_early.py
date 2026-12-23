"""python -I pack_early.py: The first funnies (make_comics.py, EARLY), one .cbz each, in packs/. Three from the Archive (picks.json, EarlyBooks),
at 1600 px, three pages at a time; Krazy Kat from krazy/ (fetch_krazy.py). Newspaper pages, so kept wider than a comic book's. The two books that were
photographed get their paper alone: cut out of the binding or round its frame, and Bringing Up Father's dark brown evened out to a light cream. Rerun it to carry on."""
import io,json,os,sys,time,urllib.request,zipfile
from concurrent.futures import ThreadPoolExecutor,ProcessPoolExecutor
from PIL import Image,ImageFilter
W=os.path.dirname(os.path.abspath(__file__)); UA={"User-Agent":"StoryHeart-catalogue/1.0 (reading app; a few requests at a time)"}
# Oldest first. Left out: 14 (cut off) and 23 (undated, and drawn like the pages of the 1930s, which may not be free).
KRAZY=[1,2,3,5,6,4,10,11,9,0,12,7,24,25,13,26,15,16,17,18,19,20,8,21,22]
# Printed upside down in the scan.
TURNED='032.jpg'
def paper(im,light=120,margin=.022):
    g=im.convert('L').resize((200,150)); q=g.load(); X=[x for x in range(200) if sum(q[x,y]>light for y in range(150))>75]; Y=[y for y in range(150) if sum(q[x,y]>light for x in range(200))>100]
    w,h=im.size; m=margin; return im.crop((int((X[0]/200+m)*w),int((Y[0]/150+m)*h),int(((X[-1]+1)/200-m)*w),int(((Y[-1]+1)/150-m)*h)))
def evened(im):
    """Each spot against the paper around it, so shadow and browning go and the ink stays; then a warm paper."""
    g=im.convert('L'); w,h=g.size; back=g.resize((w//12,h//12),Image.BILINEAR).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(6)).resize((w,h),Image.BICUBIC)
    # ink over paper, 0 to 1, with the paper's grain (above .82) taken as clear
    import numpy as np
    a=np.asarray(g,float)/np.maximum(np.asarray(back,float),1); a=np.clip((a-.30)/(.80-.30),0,1)[...,None]
    return Image.fromarray((np.array([28,23,18])*(1-a)+np.array([247,239,222])*a).astype('uint8'))
def framed(im,known=None):
    """Bringing Up Father: the strip's frame (its sides stand a known way apart), with the title over it and a little air round it."""
    import numpy as np
    a=np.asarray(im.convert('L').resize((500,round(im.height*500/im.width))),float)<120; h,w=a.shape
    def pair(v,lo,hi,first,last):
        v=np.maximum.reduce([v,np.roll(v,1),np.roll(v,-1)])*.5+(v+np.roll(v,1)+np.roll(v,-1))*.5
        return max((v[i]+v[j],i,j) for i in range(4,first) for j in range(i+lo,min(last,i+hi)))
    _,l,r=pair(a[int(h*.17):int(h*.82)].mean(0),380,440,110,w-3); _,t,_=pair(a[:,l:r].mean(1),int(.6*h),int(.76*h),int(.19*h),int(.878*h))
    # A side taken from a door or a curtain: the frame is never this narrow, and its right side is the surer one.
    if r-l<392: l=max(4,r-409)
    if known: l,t,r=known
    b=t+1.093*(r-l)
    k=im.width/500; return tuple(int(v*k) for v in(max(0,l-9),max(0,t-27),min(w,r+9),min(h,b+46)))
def one(a):
    f,book=a; im=Image.open(f).convert('RGB'); p=os.path.basename(f)
    if book==2 and p!='006.jpg': im=paper(im)
    if book==1 and p==TURNED: im=im.rotate(180)
    if book==2 and p=='006.jpg': im=paper(im,60,.004)
    if book==3 and p not in('000.jpg','051.jpg'): im=evened(im); im=im.crop(framed(im,(58,109,449) if p=='049.jpg' else None))
    if im.width>1500: im=im.resize((1500,round(im.height*1500/im.width)),Image.LANCZOS)
    b=io.BytesIO(); im.save(b,'WEBP',quality=60,method=5); return b.getvalue()
def write(n,files):
    out=f'{W}/packs/funnies-{n}.cbz'
    with ProcessPoolExecutor(4) as q, zipfile.ZipFile(out+'.part','w',zipfile.ZIP_STORED) as z:
        for k,b in enumerate(q.map(one,[(f,n) for f in files]),1): z.writestr(f'{k:03d}.webp',b)
    os.replace(out+'.part',out); print(n,len(files),'pages',os.path.getsize(out)//1024,'KB',flush=True)
if __name__=='__main__':
    P=json.load(open(W+'/picks.json',encoding='utf-8'))['ia']['EarlyBooks']; ids=json.load(open(W+'/ia-series.json'))['EarlyBooks']
    if not os.path.exists(f'{W}/packs/funnies-4.cbz'): write(4,[f'{W}/krazy/{k:02d}.jpg' for k in KRAZY])
    for n in '213':
        i=ids[n]; count=json.load(open(f'{W}/ia/{i}.json',encoding='utf-8'))['pages']; keep=[p for p in range(count) if p not in P[n]['out']]; D=f'{W}/full/{i}'; os.makedirs(D,exist_ok=True)
        def page(p):
            f=f'{D}/{p:03d}.jpg'
            for t in range(4):
                if os.path.exists(f): return
                try: b=urllib.request.urlopen(urllib.request.Request(f'https://archive.org/download/{i}/page/n{p}_w1600.jpg',headers=UA),timeout=60).read(); Image.open(io.BytesIO(b)).load(); open(f,'wb').write(b)
                except Exception as e: print(n,p,e,flush=True); time.sleep(4*(t+1))
        with ThreadPoolExecutor(3) as q: list(q.map(page,keep))
        if all(os.path.exists(f'{D}/{p:03d}.jpg') for p in keep): write(int(n),[f'{D}/{p:03d}.jpg' for p in keep])
        else: print(n,'pages missing: run again')
