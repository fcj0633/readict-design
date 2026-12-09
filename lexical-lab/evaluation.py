import collections
import json
import platform
import sqlite3
import time
import math
from functools import lru_cache
from common import *

SOURCES=['oald10','ldoce','ecdict']
STRATEGIES=['T0','T1','T2','T3','T4']

class Lookup:
    def __init__(self,path=None,lemmas=None):
        self.db=sqlite3.connect(path or LOCAL/'lexical.sqlite');self.db.row_factory=sqlite3.Row
        self.lemmas=lemmas if lemmas is not None else load(LOCAL/'lemmas.json')

    @lru_cache(maxsize=50000)
    def exact(self,source,word):
        return [dict(r) for r in self.db.execute('SELECT id,head,pos,zh,en,role FROM entries WHERE source=? AND head=? ORDER BY rowid',(source,word))]

    @lru_cache(maxsize=50000)
    def native(self,source,word):
        edges=[dict(r) for r in self.db.execute('SELECT target,kind,pos FROM forms WHERE source=? AND surface=?',(source,word))]
        # Generic redirects are navigation, not typed morphology. T1 must remain independent
        # of LemmInflect: only explicit source inflections/exchange enter this control arm.
        return edges

    def candidates(self,source,word,strategy,nlp=None):
        result=[{'lemma':word,'pos':None,'evidence':'EXACT'}]
        if strategy in {'T1','T4'}:
            result += [{'lemma':r['target'],'pos':r['pos'],'evidence':r['kind']} for r in self.native(source,word)]
        if strategy in {'T2','T4'}:
            result += [{'lemma':key(lemma),'pos':pos,'evidence':'LEMMINFLECT_DICT'} for pos,vals in self.lemmas.get(word,{}).items() for lemma in vals]
        if strategy in {'T3','T4'} and nlp:
            result += [{'lemma':t['lemma'],'pos':t['pos'],'evidence':'SPACY_CONTEXT'} for t in nlp['tokens'] if t['lemma']]
        seen=set(); ordered=[]
        for r in result:
            k=(r['lemma'],r['pos'])
            if k not in seen:ordered.append(r);seen.add(k)
        return ordered

    def query(self,source,word,strategy,nlp=None):
        candidates=self.candidates(source,word,strategy,nlp); entries=[];seen=set()
        for candidate in candidates:
            for e in self.exact(source,candidate['lemma']):
                if e['id'] in seen:continue
                # Keep source POS alternatives even when NLP differs; NLP is evidence rather than an override.
                seen.add(e['id']);entries.append(e|{'candidate':candidate})
        has_zh=any(e['zh'] for e in entries);has_en=any(e['en'] for e in entries)
        exact=self.exact(source,word)
        return {'source':source,'strategy':strategy,'key':word,'indexHit':bool(exact),'independent':has_zh or has_en,'zh':has_zh,'englishOnly':has_en and not has_zh,
                'formOnly':not(has_zh or has_en) and (bool(self.native(source,word)) or any(e['role']=='FORM_NOTE' for e in entries)),
                'referenceOnly':not(has_zh or has_en) and any(e['role']=='REFERENCE' for e in entries),
                'miss':not entries,'candidates':candidates,'entries':entries}

    def payloads(self,result):
        return [json.loads(self.db.execute('SELECT payload FROM entries WHERE source=? AND id=?',(result['source'],r['id'])).fetchone()[0]) for r in result['entries']]

def aggregate(rows, counts=None):
    if not rows:return {'n':0}
    counts=counts or {r['key']:1 for r in rows}
    n=len(rows);weight=sum(counts[r['key']] for r in rows)
    out={'n':n,'occurrences':weight}
    for flag in ['indexHit','independent','zh','englishOnly','formOnly','referenceOnly','miss']:
        hits=sum(bool(r[flag]) for r in rows); weighted=sum(counts[r['key']]*bool(r[flag]) for r in rows)
        out[flag]={'hits':hits,'rate':hits/n,'weightedHits':weighted,'weightedRate':weighted/weight}
    out['candidateMean']=sum(len(r['candidates']) for r in rows)/n
    return out

def coverage():
    lookup=Lookup();queries=load(OUT/'frequency-freeze.json')['keys'];counts={q['key']:q['count'] for q in queries};bookcounts=load(LOCAL/'book-counts.json'); output={}
    samples=load(LOCAL/'context-freeze.json'); nlps={r['id']:r for r in load(LOCAL/'nlp.json')};gold={r['id']:r for r in load(OUT/'context-reference-freeze.json')['answers']}
    matrix={}; context_results=[]
    for source in SOURCES:
        output[source]={};matrix[source]={}
        for strategy in STRATEGIES:
            if strategy in {'T0','T1','T2'}:
                results=[lookup.query(source,q['key'],strategy) for q in queries]
                result_by_key={r['key']:r for r in results}
                output[source][strategy]={'overall':aggregate(results,counts),'bands':{band:aggregate([result_by_key[q['key']] for q in queries if q['band']==band],counts) for band in ['high','middle','low']},'books':{b:aggregate([result_by_key[k] for k in cc],cc) for b,cc in bookcounts.items()},'special':{name:aggregate([r for r in results if predicate(r['key'])],counts) for name,predicate in {'possessive':lambda k:k.endswith("'s"),'contraction':lambda k:"'" in k and not k.endswith("'s"),'hyphenated':lambda k:'-' in k,'archaic':lambda k:k in {'thou','thee','thy','thine','whence','hath','doth'}}.items()}}
                path=LOCAL/f'{source}-{strategy}-full.jsonl'
                with path.open('w',encoding='utf8') as f:
                    for r in results:f.write(json.dumps(r,ensure_ascii=False)+'\n')
            cr=[]
            for c in samples:
                r=lookup.query(source,c['key'],strategy,nlps[c['id']]);g=gold[c['id']]
                candidate_pairs={(cc['lemma'],cc['pos']) for cc in r['candidates']}
                # Result-level recall requires actual independently meaningful dictionary content.
                matched=[e for e in r['entries'] if e['head'] in g['lemmas'] and e['role']=='INDEPENDENT']
                composition="'" in c['key'] and len(g['lemmas'])>1
                complete_lemma=all(lemma in {e['head'] for e in matched} for lemma in g['lemmas']) if composition else bool(matched)
                poshit=any(e['pos'] in g['pos'] for e in matched)
                if source=='ecdict':
                    for e in matched:
                        payload=json.loads(lookup.db.execute('SELECT payload FROM entries WHERE source=? AND id=?',(source,e['id'])).fetchone()[0])
                        poshit|=any(tr['pos'] in g['pos'] for tr in payload['entryLevelTranslations'])
                # Exact candidate has no POS restriction; don't label a surface identity an error simply because it inflects.
                additions=[cc for cc in r['candidates'] if cc['lemma']!=c['key']]
                r.update({'id':c['id'],'split':c['split'],'lemmaRecall':bool(matched),'completeLemmaRecall':complete_lemma,'lemmaReferenceMode':'ALL_COMPONENTS' if composition else 'ANY_ACCEPTED_ALTERNATIVE','lemmaPosRecall':bool(poshit),'addedAcceptedLemma':sum(cc['lemma'] in g['lemmas'] for cc in additions),'addedNonGoldLemma':sum(cc['lemma'] not in g['lemmas'] for cc in additions),'addedNonGoldMeaning':'not automatically erroneous: legitimate out-of-context analyses require review','exactRetained':all(e['id'] in {rr['id'] for rr in r['entries']} for e in lookup.exact(source,c['key']))})
                cr.append(r);context_results.append(r)
            matrix[source][strategy]={'coverage':aggregate(cr),'lemmaRecall':sum(r['lemmaRecall'] for r in cr)/len(cr),'completeLemmaRecall':sum(r['completeLemmaRecall'] for r in cr)/len(cr),'lemmaPosRecall':sum(r['lemmaPosRecall'] for r in cr)/len(cr),'addedAcceptedLemma':sum(r['addedAcceptedLemma'] for r in cr),'addedNonGoldLemma':sum(r['addedNonGoldLemma'] for r in cr),'exactOverwrites':sum(not r['exactRetained'] for r in cr),'holdout':{'n':sum(c['split']=='holdout' for c in samples),'lemmaRecall':sum(r['lemmaRecall'] for r in cr if r['split']=='holdout')/sum(c['split']=='holdout' for c in samples),'independence':'original split only; clean holdout scope is in review-protocol.json'}}
        print(source,'coverage complete',flush=True)
    save(OUT/'dictionary-coverage.json',{'scope':'all selectable forms in 2 successfully indexed EPUBs; T0/T1/T2 full corpus','sources':output,'specialClassificationLimit':'proper names and ordinary-word identity are not inferred from spelling; see context entity annotations'})
    save(OUT/'morphology-comparison.json',{'scope':'300 frozen real contexts for every source/strategy; T3/T4 not full corpus','matrix':matrix,'candidateErrorPolicy':'non-gold alternatives measure contextual noise, not necessarily invalid morphology; manual errors reported separately','nativePolicy':'explicit source inflections/exchange only; untyped redirects remain navigation, without LemmInflect in T1','runtime':load(OUT/'nlp-runtime.json')})
    save(LOCAL/'context-results.json',context_results)

def benchmark():
    import psutil
    lookup=Lookup();queries=load(OUT/'frequency-freeze.json')['keys'];nlps=load(LOCAL/'nlp.json');samples=load(LOCAL/'context-freeze.json')
    words=[q['key'] for q in sorted(queries,key=lambda q:digest(CONFIG['seed']+q['key']))[:1000]]
    stats={}
    def measured(name,operation):
        for word in words:operation(word)
        times=[]
        for _ in range(CONFIG['performanceRounds']):
            for word in words:
                t=time.perf_counter_ns();operation(word);times.append((time.perf_counter_ns()-t)/1e6)
        times.sort();stats[name]={'n':len(times),'p50Ms':times[len(times)//2],'p95Ms':times[int(len(times)*.95)]}
    # Raw SQL (no Python LRU cache) to distinguish actual SQLite timings from candidate-cache hits.
    for s in SOURCES:
        measured(s+'/exact',lambda w,s=s:list(lookup.db.execute('SELECT id,pos,zh,en FROM entries WHERE source=? AND head=?',(s,w))))
        measured(s+'/multiLemma',lambda w,s=s:[list(lookup.db.execute('SELECT id,pos,zh,en FROM entries WHERE source=? AND head=?',(s,k))) for k in dict.fromkeys([w]+[key(v) for vals in lookup.lemmas.get(w,{}).values() for v in vals])])
        measured(s+'/nativeForm',lambda w,s=s:list(lookup.db.execute('SELECT target,kind,pos FROM forms WHERE source=? AND surface=?',(s,w))))
    for s in ['oald10','ldoce']:
        measured(s+'+ecdict',lambda w,s=s:[list(lookup.db.execute('SELECT id,pos,zh,en FROM entries WHERE source=? AND head=?',(src,w))) for src in [s,'ecdict']])
    save(OUT/'performance-summary.json',{'scope':'warm SQLite metadata retrieval, not payload rendering, HTTP or MySQL; 1000 same frozen keys x 5 rounds per operation','metrics':stats,'databaseBytes':(LOCAL/'lexical.sqlite').stat().st_size,'environment':{'os':platform.platform(),'python':platform.python_version(),'cpu':platform.processor(),'logicalCpus':psutil.cpu_count(),'ramBytes':psutil.virtual_memory().total,'sqlite':sqlite3.sqlite_version},'processPeakBytes':psutil.Process().memory_info().peak_wset,'imports':{s:v['importSeconds'] for s,v in load(OUT/'structure-statistics.json').items()},'nlp':load(OUT/'nlp-runtime.json')})

def blind_export():
    lookup=Lookup();results=load(LOCAL/'context-results.json');samples=load(LOCAL/'context-freeze.json');byid=collections.defaultdict(dict)
    for r in results:
        if r['strategy']=='T4':byid[r['id']][r['source']]=r
    # Fixed blind source order is salted per sample; mapping stays local.
    mapping={};review=[]
    for i,c in enumerate(samples):
        order=sorted(SOURCES,key=lambda s:digest(CONFIG['seed']+c['id']+s));mapping[c['id']]=dict(zip('ABC',order))
        groups={}
        for label,s in zip('ABC',order):
            result=byid[c['id']][s]; groups[label]=[]
            for e in lookup.payloads(result):
                if e['entryLevelTranslations']:
                    groups[label].append({'head':e['headword'],'pos':e['pos'],'senseId':e['entryId'],'zh':'\n'.join(t['text'] for t in e['entryLevelTranslations']),'en':e.get('entryDefinitionEn'),'alignment':'ENTRY'})
                for sense in e['senses']:
                    if sense['role']=='INDEPENDENT':groups[label].append({'head':sense['headword'],'pos':sense['pos'],'senseId':sense['senseId'],'zh':sense['translationZh'],'en':sense['definitionEn'],'alignment':'SENSE'})
        review.append({'index':i,'id':c['id'],'sentence':c['sentence'],'surface':c['surface'],'groups':groups})
    save(LOCAL/'blind-map.json',mapping);save(LOCAL/'blind-review.json',review)
    print('Blind review exported locally',flush=True)

if __name__=='__main__':
    import sys
    {'coverage':coverage,'benchmark':benchmark,'blind':blind_export}[sys.argv[1]]()
