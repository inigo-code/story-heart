import json,urllib.request,urllib.parse,re,os,time,sys
UA={"User-Agent":"StoryHeart-catalogue/1.0 (reading app; one request at a time)"}
W=os.path.join(os.path.dirname(os.path.abspath(__file__)),'nemo'); os.makedirs(W,exist_ok=True)
best={}
if len(sys.argv)>1:
    d=json.load(open(sys.argv[1],encoding='utf-8'))
    for k,v in d.items():
        if not k.startswith('Little Nemo'): continue
        for n,w,h,size,lic in v:
            m=re.search(r'(19\d\d)[-_ ](\d\d)[-_ ](\d\d)',n)
            if m and w>=1500 and h>w and n.lower().endswith(('.jpg','.jpeg','.png')):
                day='-'.join(m.groups())
                # The set scanned alike first ("Little Nemo 1906-01-07.jpg"), then any other of that day.
                r=(n==f'File:Little Nemo {day}.jpg',w)
                if day not in best or r>best[day][0]: best[day]=(r,n,w,h,size)
    json.dump({k:v[1:] for k,v in sorted(best.items())},open(os.path.join(W,'list.json'),'w'),indent=0)
L=json.load(open(os.path.join(W,'list.json'))); print(len(L),sum(v[3] for v in L.values())//10**6,'MB')
for day,(n,*_) in L.items():
    p=os.path.join(W,day+'.jpg')
    if os.path.exists(p): continue
    for a in range(5):
        try:
            b=urllib.request.urlopen(urllib.request.Request('https://commons.wikimedia.org/wiki/Special:FilePath/'+urllib.parse.quote(n[5:].replace(' ','_')),headers=UA),timeout=60).read(); open(p,'wb').write(b); break
        except Exception as e:
            if a==4: print(day,e,flush=True)
            # Wikimedia says how long to wait when it's asked too often (429); at least a minute, more each time.
            w=getattr(e,'headers',None) and e.headers.get('Retry-After') or ''
            time.sleep(max(int(w) if w.isdigit() else 0,60*(a+1)))
    time.sleep(15)
print('done',len(os.listdir(W))-1)
