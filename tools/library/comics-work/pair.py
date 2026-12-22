"""Two issues' pages on one picture: pair.py <folder> <folder>  -> look/pair.jpg"""
import subprocess, sys, glob
from PIL import Image
ims = []
for k, d in enumerate(sys.argv[1:3]):
    subprocess.run([sys.executable, '-I', 'sheet.py', f'look/p{k}.jpg', '13', '190', *sorted(glob.glob(f'pages/{d}/*.jpg'))], check=True)
    ims.append(Image.open(f'look/p{k}.jpg'))
o = Image.new('RGB', (max(i.width for i in ims), sum(i.height + 20 for i in ims)), 'red'); y = 0
for i in ims: o.paste(i, (0, y)); y += i.height + 20
o.save('look/pair.jpg', quality=85)
