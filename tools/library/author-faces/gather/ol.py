# The authors of the books most kept on Open Library's shelves, most-read first.
import urllib.request,urllib.parse,json,time,sys,concurrent.futures as c
D=sys.argv[1]
def g(q,page):
    u='https://openlibrary.org/search.json?'+urllib.parse.urlencode({'q':q,'sort':'readinglog','fields':'title,author_name,author_key,readinglog_count,ratings_count','limit':500,'page':page})
    for k in range(3):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'BookDiaryApp/1.0 (Android)'}),timeout=60))['docs']
        except Exception as e: print(q,page,e); time.sleep(4)
    return []
jobs=[('readinglog_count:[20 TO *]',p) for p in range(1,25)]+[('language:tam readinglog_count:[1 TO *]',1),('subject:india readinglog_count:[3 TO *]',1),('subject:india readinglog_count:[3 TO *]',2),('language:hin readinglog_count:[1 TO *]',1)]
A={}
with c.ThreadPoolExecutor(2) as ex:
    for (q,p),docs in zip(jobs,ex.map(lambda j:g(*j),jobs)):
        for d in docs:
            for k,n in list(zip(d.get('author_key',[]),d.get('author_name',[])))[:2]:
                a=A.setdefault(k,{'n':n,'r':0,'b':[]}); a['r']+=d.get('readinglog_count',0); len(a['b'])<4 and a['b'].append(d['title'])
        print(q[:14],p,len(docs),len(A),flush=True)
json.dump(A,open(D+'/ol.json','w',encoding='utf8'),ensure_ascii=False)
