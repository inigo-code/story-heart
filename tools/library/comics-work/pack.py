"""python -I pack.py <series key> [numbers...]: the pages kept of each issue, at the size a phone shows, in one .cbz per issue
(comics-work/packs), to upload to the app's GitHub release. Three pages at a time from the Archive; rerun it to carry on."""
import io,json,os,sys,time,urllib.request,zipfile
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
W=os.path.dirname(os.path.abspath(__file__)); key=sys.argv[1]; P=json.load(open(W+'/picks.json',encoding='utf-8'))['ia'][key]; ids=json.load(open(W+'/ia-series.json'))[key]
UA={"User-Agent":"StoryHeart-catalogue/1.0 (reading app; a few requests at a time)"}; os.makedirs(W+'/full',exist_ok=True); os.makedirs(W+'/packs',exist_ok=True)
for n in sys.argv[2:] or sorted(P,key=int):
    v=P[n]
    if v.get('skip') or v.get('out') is None: continue
    i=ids[n]; count=json.load(open(f'{W}/ia/{i}.json',encoding='utf-8'))['pages']; keep=[p for p in range(count) if p not in v['out']]; D=f'{W}/full/{i}'; os.makedirs(D,exist_ok=True)
    def page(p):
        f=f'{D}/{p:03d}.jpg'
        for t in range(4):
            if os.path.exists(f): return
            try:
                b=urllib.request.urlopen(urllib.request.Request(f'https://archive.org/download/{i}/page/n{p}_w1200.jpg',headers=UA),timeout=60).read(); Image.open(io.BytesIO(b)).load(); open(f,'wb').write(b)
            except Exception as e: err=e; time.sleep(4*(t+1))
        if not os.path.exists(f): print(key,n,p,err,flush=True)
    with ThreadPoolExecutor(3) as q: list(q.map(page,keep))
    if not all(os.path.exists(f'{D}/{p:03d}.jpg') for p in keep): print(n,'pages missing: run again',flush=True); continue
    out=f'{W}/packs/{key.lower()}-{n}.cbz'
    with zipfile.ZipFile(out+'.part','w',zipfile.ZIP_STORED) as z:
        for k,p in enumerate(keep,1):
            im=Image.open(f'{D}/{p:03d}.jpg').convert('RGB')
            if im.width>1080: im=im.resize((1080,round(im.height*1080/im.width)),Image.LANCZOS)
            b=io.BytesIO(); im.save(b,'WEBP',quality=46,method=5); z.writestr(f'{k:03d}.webp',b.getvalue())
    os.replace(out+'.part',out)
    print(time.strftime('%H:%M'),n,len(keep),'pages',os.path.getsize(out)//1024,'KB',flush=True)
