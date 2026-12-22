"""python -I sheet.py <out.jpg> <columns> <cell width> <files...>: a contact sheet, numbered by file name."""
import sys
from PIL import Image,ImageDraw,ImageFont
out,c,w=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); fs=sys.argv[4:]; F=ImageFont.truetype('arialbd.ttf',18)
ims=[]
for f in fs:
    try: i=Image.open(f).convert('RGB'); ims.append((f,i.resize((w,round(i.height*w/i.width)))))
    except Exception as e: print(f,e)
rows=[ims[k:k+c] for k in range(0,len(ims),c)]; H=sum(max(i.height for _,i in r)+4 for r in rows); o=Image.new('RGB',(c*(w+4),H),'white'); d=ImageDraw.Draw(o); y=0
for r in rows:
    for k,(f,i) in enumerate(r):
        o.paste(i,(k*(w+4),y)); n=f.replace('\\','/').split('/')[-1].split('_mini')[0].split('.')[0]; d.rectangle((k*(w+4),y,k*(w+4)+len(n)*10+8,y+21),fill='black'); d.text((k*(w+4)+4,y+1),n,font=F,fill='yellow')
    y+=max(i.height for _,i in r)+4
o.save(out,quality=82); print(o.size,len(ims))
