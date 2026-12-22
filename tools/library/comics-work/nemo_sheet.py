"""python -I nemo_sheet.py <from> <to> <out.jpg>: Little Nemo's Sundays between two dates on one sheet, to look over."""
import os,sys
from PIL import Image
a,b,out=sys.argv[1:4]; F=sorted(f for f in os.listdir('nemo') if f.endswith('.jpg') and a<=f[:10]<=b)[:12]; W=590; H=790
o=Image.new('RGB',(W*6,H*2),'white')
for i,f in enumerate(F):
    im=Image.open('nemo/'+f).convert('RGB'); im.thumbnail((W-6,H-6)); o.paste(im,(i%6*W,i//6*H))
o.save(out,quality=82); print(*[f[:10] for f in F])
