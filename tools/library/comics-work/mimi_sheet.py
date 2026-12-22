import json,os,subprocess,sys
OUT={64,36,16,37,33,58,25,59,31,52,54,57,18}
r=[x for x in json.load(open('mimi.json',encoding='utf-8')) if x['img'] and not OUT&set(x['cats']) and os.path.exists(f"mimi/{x['id']}.png")]
print(len(r)); from PIL import Image
ok=[]
for x in r:
    f=f"mimi/{x['id']}.png"
    try: w,h=Image.open(f).size
    except Exception: continue
    if 2.6<w/h<3.7: ok.append(f)
a,b=int(sys.argv[1]),int(sys.argv[2]); print(len(ok)); subprocess.run([sys.executable,'-I','sheet.py',f'look/mimi_{a}.jpg','4','640',*ok[a:b]])
