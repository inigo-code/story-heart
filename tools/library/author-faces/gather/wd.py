# Writers known widely (by how many Wikipedias have them) with a picture, and India's writers.
import urllib.request,urllib.parse,json,time,sys
D=sys.argv[1]
def q(s):
    r=urllib.request.Request('https://query.wikidata.org/sparql',data=urllib.parse.urlencode({'query':s,'format':'json'}).encode(),headers={'User-Agent':'BookDiaryApp/1.0 (Android)','Accept':'application/sparql-results+json'})
    return [{k:v['value'] for k,v in b.items()} for b in json.load(urllib.request.urlopen(r,timeout=58))['results']['bindings']]
out={}
S='''SELECT ?p ?n (SAMPLE(?ta0) AS ?ta) (SAMPLE(?i) AS ?img) (SAMPLE(?s) AS ?links) (SAMPLE(?o) AS ?ol) WHERE { VALUES ?job {%s} ?p wdt:P106 ?job; wdt:P18 ?i; wikibase:sitelinks ?s. FILTER(?s>%d) %s ?p rdfs:label ?n. FILTER(LANG(?n)="en") OPTIONAL{?p wdt:P648 ?o} OPTIONAL{?p rdfs:label ?ta0. FILTER(LANG(?ta0)="ta")} } GROUP BY ?p ?n'''
for name,job,least,more in [('novelist','wd:Q6625963',14,''),('poet','wd:Q49757',28,''),('philos','wd:Q4964182',45,'')]:
    t=time.time()
    try: r=q(S%(job,least,more))
    except Exception as e: print(name,'failed',e); time.sleep(3); continue
    for x in r: out.setdefault(x['p'].split('/')[-1],x)
    print(name,len(r),len(out),round(time.time()-t),flush=True); time.sleep(2)
    json.dump(out,open(D+'/wd.json','w',encoding='utf8'),ensure_ascii=False)
json.dump(out,open(D+'/wd.json','w',encoding='utf8'),ensure_ascii=False)
