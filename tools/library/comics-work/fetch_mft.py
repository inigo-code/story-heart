import urllib.request,re,os,time
UA={"User-Agent":"StoryHeart-catalogue/1.0 (reading app; one request at a time)"}
W=os.path.join(os.path.dirname(os.path.abspath(__file__)),'mft'); B='https://www.peppercarrot.com/0_sources/miniFantasyTheater/low-res/panels/'
g=lambda u:urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=60).read()
f=sorted(set(re.findall(r'href="(en_[^"]+\.jpg)"',g(B).decode()))); print(len(f),[x for x in f if not re.match(r'en_\d{3}[a-d]_mini',x)])
for x in f:
    p=os.path.join(W,x)
    if os.path.exists(p): continue
    try: open(p,'wb').write(g(B+x))
    except Exception as e: print(x,e,flush=True)
    time.sleep(.3)
print('done',len(os.listdir(W)))
