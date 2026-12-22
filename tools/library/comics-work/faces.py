"""python -I faces.py: the covers (page 0) and a middle page of every issue picked, at reading size. Three at a time."""
import json,os,urllib.request
from concurrent.futures import ThreadPoolExecutor
W=os.path.dirname(os.path.abspath(__file__)); p=json.load(open(W+'/picks.json',encoding='utf-8'))['ia']; ids=json.load(open(W+'/ia-series.json'))
UA={"User-Agent":"StoryHeart-catalogue/1.0 (reading app; a few requests at a time)"}
def get(a):
    i,n=a; f=f'{W}/faces/{i}_{n}.jpg'
    if os.path.exists(f): return
    try: open(f,'wb').write(urllib.request.urlopen(urllib.request.Request(f'https://archive.org/download/{i}/page/n{n}_w1200.jpg',headers=UA),timeout=60).read())
    except Exception as e: print(i,n,e)
L=[(ids[k][n],x) for k,v in p.items() for n in v if not v[n].get('skip') for x in (0,6)]
with ThreadPoolExecutor(3) as q: list(q.map(get,L))
from PIL import Image
for i,n in L:
    f=f'{W}/faces/{i}_{n}.jpg'
    if n==6 and os.path.exists(f): print(i,Image.open(f).size,os.path.getsize(f)//1024,'KB')
