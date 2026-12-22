import json,urllib.request,re,os,sys,time,html
UA={"User-Agent":"StoryHeart-catalogue/1.0 (reading app; one request at a time)"}
W=os.path.dirname(os.path.abspath(__file__)); D=os.path.join(W,'mimi'); os.makedirs(D,exist_ok=True)
L=os.path.join(W,'mimi.json')
if not os.path.exists(L):
    out=[]
    for p in range(1,7):
        r=json.load(urllib.request.urlopen(urllib.request.Request(f'https://mimiandeunice.com/wp-json/wp/v2/posts?per_page=100&page={p}&_fields=id,date,slug,title,content,categories,tags,link',headers=UA),timeout=60))
        for x in r:
            im=re.search(r'data-lbwps-width|<a href="([^"]+\.(?:png|gif|jpg))"',x['content']['rendered']); a=re.findall(r'(?:href|src)="([^"]+/uploads/[^"]+\.(?:png|gif|jpg))"',x['content']['rendered'])
            out.append({'id':x['id'],'date':x['date'][:10],'title':html.unescape(x['title']['rendered']),'img':a[0] if a else None,'cats':x['categories'],'tags':x['tags'],'text':re.sub(r'\s+',' ',html.unescape(re.sub('<[^>]+>',' ',x['content']['rendered']))).strip()[:300]})
        time.sleep(1)
    json.dump(out,open(L,'w',encoding='utf-8'),ensure_ascii=False,indent=0)
rows=json.load(open(L,encoding='utf-8')); print(len(rows),sum(bool(r['img']) for r in rows))
for r in rows:
    if not r['img']: continue
    f=os.path.join(D,f"{r['id']}{os.path.splitext(r['img'])[1]}")
    if os.path.exists(f): continue
    try: b=urllib.request.urlopen(urllib.request.Request(re.sub(r'-\d+x\d+(\.\w+)$',r'\1',r['img']).replace(' ','%20'),headers=UA),timeout=40).read(); open(f,'wb').write(b)
    except Exception as e: print(r['id'],r['img'],e,flush=True)
    time.sleep(.4)
print('done',len(os.listdir(D)))
