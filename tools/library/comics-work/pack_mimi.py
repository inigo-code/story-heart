"""python -I pack_mimi.py: Mimi & Eunice's books (make_comics.py says which strips), one .cbz each, in packs/. A strip is wide and
its words small on a phone, so its panels go one under the other on a page of a phone's shape."""
import importlib.util,io,os,sys,zipfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from PIL import Image
W=Path(__file__).resolve().parent
sys.path.insert(0,str(W.parent)); s=importlib.util.spec_from_file_location('make_comics',W.parent/'make_comics.py'); m=importlib.util.module_from_spec(s); s.loader.exec_module(m)
def page(i):
    ps=[p.resize((900,round(p.height*900/p.width)),Image.LANCZOS) for p in m.mimi_panels(i)]; gap=18
    o=Image.new('RGB',(940,sum(p.height for p in ps)+gap*(len(ps)+1)),'white'); y=gap
    for p in ps: o.paste(p,(20,y)); y+=p.height+gap
    b=io.BytesIO(); o.save(b,'WEBP',quality=72,method=5); return b.getvalue(),len(ps),o.size
if __name__=='__main__':
    with ProcessPoolExecutor(4) as q:
        for n,(year,ids) in enumerate(m.mimi_books(),1):
            out=W/'packs'/f'mimieunice-{n}.cbz'; odd=[]
            with zipfile.ZipFile(f'{out}.part','w',zipfile.ZIP_STORED) as z:
                for k,(b,c,size) in enumerate(q.map(page,ids),1):
                    z.writestr(f'{k:03d}.webp',b)
                    if c!=3: odd.append((ids[k-1],c))
            os.replace(f'{out}.part',out); print(n,year,out.stat().st_size//1024,'KB','not three panels:',odd,flush=True)
