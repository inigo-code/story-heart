import urllib.request,urllib.parse,json,time,sys
D,part=sys.argv[1],sys.argv[2]
def q(s):
    for k in range(4):
        try:
            r=urllib.request.Request('https://query.wikidata.org/sparql',data=urllib.parse.urlencode({'query':s,'format':'json'}).encode(),headers={'User-Agent':'BookDiaryApp/1.0 (Android)','Accept':'application/sparql-results+json'})
            return [{k:v['value'] for k,v in b.items()} for b in json.load(urllib.request.urlopen(r,timeout=70))['results']['bindings']]
        except Exception as e: print('again',e,flush=True); time.sleep(12*(k+1))
    return []
if part=='ids':
    A=list(json.load(open(D+'/ol.json',encoding='utf8'))); out=[]
    for i in range(0,len(A),350):
        r=q('SELECT ?ol ?p ?img ?links ?n ?ta ?t WHERE { VALUES ?ol {%s} ?p wdt:P648 ?ol; wikibase:sitelinks ?links. OPTIONAL{?p wdt:P18 ?img} OPTIONAL{?p rdfs:label ?n FILTER(LANG(?n)="en")} OPTIONAL{?p rdfs:label ?ta FILTER(LANG(?ta)="ta")} OPTIONAL{?w schema:about ?p; schema:isPartOf <https://en.wikipedia.org/>; schema:name ?t} }'%' '.join('"%s"'%a for a in A[i:i+350]))
        out+=r; json.dump(out,open(D+'/ids.json','w',encoding='utf8'),ensure_ascii=False); time.sleep(1)
    print('ids',len(out),len({x['ol'] for x in out}),'with picture',len({x['ol'] for x in out if 'img' in x}))
else:
    out={}
    for name,body in [('writer','?p wdt:P106 wd:Q36180; wikibase:sitelinks ?links. hint:Prior hint:rangeSafe true. FILTER(?links>45)'),('india','VALUES ?j {wd:Q36180 wd:Q6625963 wd:Q49757 wd:Q482980 wd:Q1930187} ?p wdt:P27 wd:Q668; wdt:P106 ?j; wikibase:sitelinks ?links. FILTER(?links>2)'),('kids','VALUES ?j {wd:Q4853732 wd:Q18844224 wd:Q11774202} ?p wdt:P106 ?j; wikibase:sitelinks ?links. FILTER(?links>9)'),('play','?p wdt:P106 wd:Q214917; wikibase:sitelinks ?links. FILTER(?links>30)'),('auth','?p wdt:P106 wd:Q482980; wikibase:sitelinks ?links. FILTER(?links>12)')]:
        r=q('SELECT ?p ?img ?links ?n ?ta ?ol WHERE { %s ?p wdt:P18 ?img. ?p rdfs:label ?n FILTER(LANG(?n)="en") OPTIONAL{?p rdfs:label ?ta FILTER(LANG(?ta)="ta")} OPTIONAL{?p wdt:P648 ?ol} }'%body)
        for x in r: out.setdefault(x['p'].split('/')[-1],x)
        print(name,len(r),len(out),flush=True); json.dump(out,open(D+'/wdb.json','w',encoding='utf8'),ensure_ascii=False); time.sleep(2)
