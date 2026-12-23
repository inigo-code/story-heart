"""python -I setpick.py <series key> <number> <pages kept, e.g. 0,3-9,14> | skip:<why>: an issue's entry in picks.json."""
import json,os,sys
W=os.path.dirname(os.path.abspath(__file__)); key,n,v=sys.argv[1:4]; F=W+'/picks.json'; raw=open(F,encoding='utf-8').read(); P=json.loads(raw); S=P['ia'].setdefault(key,{})
i=json.load(open(W+"/ia-series.json"))[key][n]; F2=f"{W}/ia/{i}.json"; count=json.load(open(F2,encoding="utf-8"))["pages"] if os.path.exists(F2) else 0
if v.startswith('skip:'): S[n]={'out':None,'skip':v[5:]}
else:
    keep={p for r in v.split(',') for p in range(int(r.split('-')[0]),int(r.split('-')[-1])+1)}; assert max(keep)<count and min(keep) in (0,2)
    S[n]={'out':[p for p in range(count) if p not in keep]}
P['ia'][key]=dict(sorted(S.items(),key=lambda x:int(x[0]))); open(F,'w',encoding='utf-8',newline='').write(json.dumps(P,indent=1 if '\n ' in raw else None)); print(key,n,'kept' if 'skip' not in S[n] else 'skipped',count-len(S[n]['out'] or range(count)),'of',count)
