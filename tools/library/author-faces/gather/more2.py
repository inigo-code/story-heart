# The best-read authors still without a picture: Commons by their full name, and Open Library's own photo.
import json,sys,urllib.request,urllib.parse,time,re,unicodedata
D=sys.argv[1]; mode=sys.argv[2]; L=lambda n:json.load(open(f'{D}/{n}.json',encoding='utf8'))
fold=lambda s:unicodedata.normalize('NFC',''.join(c for c in unicodedata.normalize('NFD',s) if not '\u0300'<=c<='\u036f')).lower()
key=lambda s:''.join(c for c in fold(s) if c.isalnum() or unicodedata.category(c) in('Mn','Mc'))
W=L('people').values(); have={key(n) for w in W if w['f'] for n in w['names']}
A={}
for k,a in L('ol').items():
    if key(a['n']) not in have: x=A.setdefault(key(a['n']),{'n':a['n'],'r':0,'k':[],'b':a['b']}); x['r']+=a['r']; x['k'].append(k)
A=sorted(A.values(),key=lambda a:-a['r'])[:500]
if mode=='list': json.dump(A,open(D+'/missing.json','w',encoding='utf8'),ensure_ascii=False); print(len(A)); sys.exit()
out={}
def get(u,**k): return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'BookDiaryApp/1.0 (Android)'},**k),timeout=30)
for i,a in enumerate(A):
    for t in range(4):
        try:
            if mode=='commons':
                q=json.load(get('https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode({'action':'query','format':'json','list':'search','srnamespace':6,'srlimit':6,'srsearch':f'intitle:"{a["n"]}" filetype:bitmap'})))['query']['search']
                r=[x['title'][5:] for x in q if all(w in fold(x['title']) for w in re.findall(r'\w+',fold(a['n'])))]
            else:
                r=[]
                for k in a['k'][:2]:
                    try: get(f'https://covers.openlibrary.org/a/olid/{k}-M.jpg?default=false',method='HEAD'); r=[k]; break
                    except urllib.error.HTTPError as e:
                        if e.code!=404: raise
            if r: out[a['n']]=r
            break
        except Exception as e: time.sleep(6*(t+1))
    time.sleep(.9 if mode=='commons' else .4)
    if i%25==0: json.dump(out,open(f'{D}/{mode}.json','w',encoding='utf8'),ensure_ascii=False); print(i,len(out),flush=True)
json.dump(out,open(f'{D}/{mode}.json','w',encoding='utf8'),ensure_ascii=False); print('end',len(out))
