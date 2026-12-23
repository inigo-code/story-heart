import json,sys,re
D,O=sys.argv[1],sys.argv[2]; L=lambda n:json.load(open(f'{D}/{n}.json',encoding='utf8'))
W=L('people'); ch=L('chosen'); ps=[]
for name,pl,whole,q in ch:
    w=W[q]; ns=w['names']+([re.sub(r' \(.*\)$','',w['t'])] if w['t'] else []); lat=[n for n in ns if re.search('[A-Za-z]',n)]
    t=w['t'] and re.sub(r' \(.*\)$','',w['t'])
    if '.djvu' in w['f']: continue
    ps.append({'names':list(dict.fromkeys(([t] if t else [])+lat+ns)),'file':w['f'],**({'en':1} if '/wikipedia/en/' in (w['u'] or '') else {}),**({'whole':1} if whole else {}),'r':w['r'],'q':q})
try: extra=L('extra')
except Exception: extra=[]
ALSO={'Sudha Murty':['Sudha Murti']}
for p in ps: p['names']+=ALSO.get(p['names'][0],[])
ps+=extra; ps.sort(key=lambda p:-p['r'])
json.dump(ps,open(O+'/people.json','w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
json.dump(sorted(L('byeye')['out']+L('byeye').get('ol',[])),open(O+'/leave-out.json','w',encoding='utf8'),ensure_ascii=False,indent=0); print(len(ps),'extra',len(extra))
