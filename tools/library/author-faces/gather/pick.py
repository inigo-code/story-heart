# From everyone gathered (ol, ids, wd, wdb) to one free photo a person: Wikipedia's own choice when it's them, else Wikidata's.
import json,sys,re,unicodedata,urllib.request,urllib.parse,time,os,concurrent.futures as c
D=sys.argv[1]; L=lambda n:json.load(open(f'{D}/{n}.json',encoding='utf8')) if os.path.exists(f'{D}/{n}.json') else {}
fold=lambda s:''.join(ch for ch in unicodedata.normalize('NFD',s) if not '\u0300'<=ch<='\u036f').lower()
key=lambda s:''.join(ch for ch in fold(s) if ch.isalnum() or unicodedata.category(ch) in('Mn','Mc'))
fil=lambda u:urllib.parse.unquote(u.split('/')[-1]).replace('_',' ')
ol=L('ol'); W={}
def add(x,r=0,n=None,b=None):
    q=x['p'].split('/')[-1]; w=W.setdefault(q,{'names':[],'p18':[],'links':int(x.get('links',0)),'r':0,'t':None,'b':[]})
    for k in ('n','ta'):
        if x.get(k) and x[k] not in w['names']: w['names'].append(x[k])
    if n and n not in w['names']: w['names'].append(n)
    if x.get('img') and fil(x['img']) not in w['p18']: w['p18'].append(fil(x['img']))
    if x.get('t'): w['t']=x['t']
    w['r']=max(w['r'],r); w['b']=w['b'] or b or []
for x in L('ids'): a=ol[x['ol']]; add(x,a['r'],a['n'],a['b'])
for s in('wd','wdb'):
    for x in (L(s) or {}).values(): x['img'] and add(x)
print('people',len(W),'read',sum(1 for w in W.values() if w['r']),'of them with P18',sum(1 for w in W.values() if w['r'] and w['p18']))
def api(host,**k):
    u=f'https://{host}/w/api.php?'+urllib.parse.urlencode({'action':'query','format':'json','formatversion':2,**k})
    for i in range(5):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'BookDiaryApp/1.0 (Android)'}),timeout=40)).get('query',{})
        except Exception as e: print(e,flush=True); time.sleep(max(int((getattr(e,'headers',None) or {}).get('Retry-After') or 0),10*(i+1)))
    print('gave up',str(k)[:80]); return {}
cache=L('cache') or {'pi':{},'th':{}}
T=[w['t'] for w in W.values() if w['t'] and w['r'] and w['t'] not in cache['pi']]
def pi(ts):
    q=api('en.wikipedia.org',titles='|'.join(ts),prop='pageimages|description',piprop='name|thumbnail',pithumbsize=250,pilimit=50,pilicense='free'); time.sleep(2)
    return [(p['title'],[p.get('pageimage'),p.get('thumbnail',{}).get('source'),p.get('description')]) for p in q.get('pages',[])]
T.sort(key=lambda t:-max(w['r'] for w in W.values() if w['t']==t) if len(T)<1 else 0)
for i in range(0,len(T),150):
    with c.ThreadPoolExecutor(1) as ex:
        for r in ex.map(pi,[T[j:j+50] for j in range(i,min(i+150,len(T)),50)]): cache['pi'].update(r)
    json.dump(cache,open(D+'/cache.json','w',encoding='utf8'),ensure_ascii=False); print(i,len(T),flush=True)
for w in W.values():
    p=cache['pi'].get(w['t']) or [None,None,None]; w['d']=p[2]; f=p[0] and p[0].replace('_',' ')
    said=f and any(k in key(f) for n in w['names'] for k in [key(x) for x in re.findall(r'\w+',n)] if len(k)>3)
    if f and (f in w['p18'] or said): w['f'],w['u']=f,p[1]
    elif w['p18']: w['f'],w['u']=w['p18'][0],None
    else: w['f']=w['u']=None; w['odd']=f
json.dump(W,open(D+'/people.json','w',encoding='utf8'),ensure_ascii=False)
R=sorted([w for w in W.values() if w['r']],key=lambda w:-w['r'])
print('read and pictured',sum(1 for w in R if w['f']),'| odd left out',sum(1 for w in R if w.get('odd')),'| pages asked',len(cache['pi']))
ids={x['ol'] for x in L('ids')}; top=sorted(ol.items(),key=lambda a:-a[1]['r'])
for n in(100,300,1000,3000): print('top',n,'matched',sum(1 for k,a in top[:n] if k in ids),'pictured',sum(1 for w in R[:n] if w['f']))
print('odd:',[(w['names'][0],w['odd']) for w in R if w.get('odd')][:40])
