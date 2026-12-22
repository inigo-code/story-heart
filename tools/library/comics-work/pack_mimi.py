"""python -I pack_mimi.py: Mimi & Eunice's books (make_comics.py says which strips), one .cbz each, in packs/. A strip is wide and
its words small on a phone, so its panels go one under the other, with room above and below: the reader runs tall pages together, and each joke
stands alone."""
import importlib.util,io,os,sys,zipfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from PIL import Image
W=Path(__file__).resolve().parent
sys.path.insert(0,str(W.parent)); s=importlib.util.spec_from_file_location('make_comics',W.parent/'make_comics.py'); m=importlib.util.module_from_spec(s); s.loader.exec_module(m)
def page(i):
    # Every panel the same width, its edges in line; what sticks out of a panel, and the address, stand in the margins.
    side,gap,edge,body=28,18,88,884; ps=[]
    for p,l,r in m.mimi_panels(i):
        s=body/(r-l); ps.append((p.resize((round(p.width*s),round(p.height*s)),Image.LANCZOS),round(l*s)))
    o=Image.new('RGB',(body+side*2,sum(p.height for p,_ in ps)+gap*(len(ps)-1)+edge*2),'white'); y=edge
    for p,l in ps: o.paste(p,(side-l,y)); y+=p.height+gap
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
