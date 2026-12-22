"""Old American comic books from the Internet Archive: each issue's details, its scanned text, and small pictures of every
page to look through. Three requests at a time, half a browser's; rerun it to carry on. Heroes first.

    python -I fetch_ia.py [CrackComics:1-9 ...]     only these, when named"""
from concurrent.futures import ThreadPoolExecutor
import json,urllib.request,time,os,re,sys
UA={"User-Agent":"StoryHeart-catalogue/1.0 (reading app; a few requests at a time)"}
W=os.path.dirname(os.path.abspath(__file__)); d=json.load(open(os.path.join(W,'ia-series.json'))); q=urllib.request.quote
R=[('CrackComics',40,62),('SmashComics',62,85),('HitComics',38,65),('ForbiddenWorlds',35,115),('FeatureComics',97,144),('ModernComics',45,102),('ForbiddenWorlds',1,34)]
if sys.argv[1:]: R=[(k,*map(int,r.split('-'))) for k,r in (x.split(':') for x in sys.argv[1:])]
def get(u,tries=4):
    for a in range(tries):
        try: return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=40).read()
        except Exception as e:
            err=e; time.sleep(5*(a+1))
    raise err
def details(k,n,i,f):
    m=json.loads(get('https://archive.org/metadata/'+i)); fs=m['files']; md=m['metadata']
    pick=lambda e:next((x['name'] for x in fs if x['name'].endswith(e)),None)
    t,sd=pick('_djvu.txt'),pick('_scandata.xml'); B=f'https://archive.org/download/{i}/'
    txt=get(B+q(t)).decode('utf-8','replace') if t else ''
    pages=len(re.findall(r'<page ',get(B+q(sd)).decode('utf-8','replace'))) if sd else None
    json.dump({'series':k,'n':int(n),'id':i,'title':md.get('title'),'date':md.get('date') or md.get('year'),'desc':str(md.get('description') or '')[:400],'rights':md.get('licenseurl') or md.get('rights'),'pages':pages,'count':md.get('imagecount'),'text':txt},open(f,'w',encoding='utf-8'),ensure_ascii=False)
for k,a,b in R:
    for n,i in sorted(d[k].items(),key=lambda x:int(x[0])):
        if not a<=int(n)<=b: continue
        f=os.path.join(W,'ia',i+'.json'); D=os.path.join(W,'pages',i)
        try:
            if not os.path.exists(f): details(k,n,i,f); time.sleep(.5)
            c=json.load(open(f,encoding='utf-8'))['pages'] or 0; os.makedirs(D,exist_ok=True); lost=0
            def page(p):
                g=os.path.join(D,f'{p:03d}.jpg')
                if os.path.exists(g): return 0
                try: b_=get(f'https://archive.org/download/{i}/page/n{p}_medium.jpg',2); open(g,'wb').write(b_); time.sleep(.3); return 0
                except Exception as e: print(k,n,'page',p,e,flush=True); time.sleep(5); return 1
            with ThreadPoolExecutor(3) as pool: lost=sum(pool.map(page,range(c)))
            print(time.strftime('%H:%M'),k,n,c,'lost',lost,flush=True)
        except Exception as e: print(k,n,i,e,flush=True)
print('done')
