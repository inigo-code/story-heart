"""python -I pack_nemo.py: Little Nemo's books (make_comics.py says which Sundays), one .cbz each, in packs/. A Sunday page is a
whole newspaper page, so it's kept wider than a comic book's. nemo_panels.py comes first: each book carries its pages' panels, panels.json."""
import importlib.util,io,json,os,sys,zipfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from PIL import Image
W=Path(__file__).resolve().parent
def page(f):
    im=Image.open(f).convert('RGB')
    if im.width>1600: im=im.resize((1600,round(im.height*1600/im.width)),Image.LANCZOS)
    b=io.BytesIO(); im.save(b,'WEBP',quality=60,method=5); return b.getvalue()
if __name__=='__main__':
    sys.path.insert(0,str(W.parent)); s=importlib.util.spec_from_file_location('make_comics',W.parent/'make_comics.py'); m=importlib.util.module_from_spec(s); s.loader.exec_module(m)
    P=json.loads((W/'nemo'/'panels.json').read_text(encoding='utf-8'))
    with ProcessPoolExecutor(6) as q:
        for n,days in enumerate(m.nemo_days(),1):
            out=W/'packs'/f'littlenemo-{n}.cbz'
            with zipfile.ZipFile(f'{out}.part','w',zipfile.ZIP_STORED) as z:
                for k,b in enumerate(q.map(page,[W/'nemo'/f'{d}.jpg' for d in days]),1): z.writestr(f'{k:03d}.webp',b)
                z.writestr('panels.json',json.dumps({f'{k:03d}.webp':P[d] for k,d in enumerate(days,1)},separators=(',',':')))
            os.replace(f'{out}.part',out); print(n,days[0],days[-1],out.stat().st_size//1024,'KB',flush=True)
