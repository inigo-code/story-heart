"""python -I fetch_krazy.py: Krazy Kat's full pages of 1916 to 1922 on Wikimedia Commons, 1600 px wide, in krazy/. One at a time; rerun it to carry on."""
import json,os,re,time,urllib.parse,urllib.request
UA={"User-Agent":"StoryHeart-catalogue/1.0 (reading app; one request at a time)"}; W=os.path.join(os.path.dirname(os.path.abspath(__file__)),'krazy'); os.makedirs(W,exist_ok=True)
def get(u): return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=60).read()
f=os.path.join(W,'list.json')
if not os.path.exists(f):
    r=json.loads(get('https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode({'action':'query','format':'json','formatversion':2,'generator':'categorymembers','gcmtitle':'Category:Krazy Kat comics','gcmlimit':200,'gcmtype':'file','prop':'imageinfo','iiprop':'size|url|extmetadata','iiurlwidth':1600,'iiextmetadatafilter':'LicenseShortName|DateTimeOriginal|Artist'})))['query']['pages']
    L=[]
    for x in r:
        i=x['imageinfo'][0]; w,h=i['width'],i['height']
        if w>=990 and h>w*1.0 and not re.search('19(3|4)\\d',x['title']) and i['extmetadata'].get('LicenseShortName',{}).get('value')=='Public domain': L.append({'title':x['title'],'w':w,'h':h,'url':i['thumburl'] if w>1600 else i['url']})
    json.dump(L,open(f,'w'),indent=0)
L=json.load(open(f))
for n,x in enumerate(L):
    p=f'{W}/{n:02d}.jpg'
    if os.path.exists(p): continue
    for a in range(3):
        try: open(p,'wb').write(get(x['url'])); break
        except Exception as e: print(x['title'],e,flush=True); time.sleep(45*(a+1))
    time.sleep(6)
print('done',len(L))
