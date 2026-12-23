"""python -I pack_nasa.py: NASA's First Woman, both issues, one .cbz each, in packs/. From nasa/fw1.pdf and fw2.pdf (archive.org:
nasa-firstwoman-issue1, first-woman-issue-2-expanding-our-universe-nasa). Out: page 2 (how to use NASA's own app) and the last (credits beside an
advert for it; the names are in the app's own words, make_comics.py). In issue 1 the women it's for stay in."""
import io,os,subprocess,sys,tempfile,zipfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from PIL import Image
W=Path(__file__).resolve().parent
PAGES={1:[1,*range(3,44)],2:[1,*range(3,52)]}
def page(a):
    n,p=a
    with tempfile.TemporaryDirectory() as t:
        subprocess.run(['pdftoppm','-r','242','-f',str(p),'-l',str(p),'-png',str(W/'nasa'/f'fw{n}.pdf'),t+'/p'],check=True)
        im=Image.open(next(Path(t).glob('*.png'))).convert('RGB'); im.load()
    if p==1: im.save(W/'nasa'/f'cover{n}.png')
    im=im.resize((1500,round(im.height*1500/im.width)),Image.LANCZOS); b=io.BytesIO(); im.save(b,'WEBP',quality=66,method=5); return b.getvalue()
if __name__=='__main__':
    with ProcessPoolExecutor(4) as q:
        for n,ps in PAGES.items():
            out=W/'packs'/f'firstwoman-{n}.cbz'
            with zipfile.ZipFile(f'{out}.part','w',zipfile.ZIP_STORED) as z:
                for k,b in enumerate(q.map(page,[(n,p) for p in ps]),1): z.writestr(f'{k:03d}.webp',b)
            os.replace(f'{out}.part',out); print(n,len(ps),out.stat().st_size//1024,'KB',flush=True)
