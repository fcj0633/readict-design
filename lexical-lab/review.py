"""Aggregate explicit AI judgments; never substitute structure/keyword matching for semantics."""
import csv
import collections
from common import *

def summarize():
    blind=load(LOCAL/'blind-review.json');mapping=load(LOCAL/'blind-map.json');protocol=load(OUT/'review-protocol.json');samples=load(LOCAL/'context-freeze.json')
    sources=[{'source':s['sourceId'],'files':s['files']} for s in load(OUT/'source-inventory.json')['sources']]
    chinese_view=[{'id':r['id'],'groups':{label:[{k:s[k] for k in ['head','pos','senseId','zh']} for s in senses] for label,senses in r['groups'].items()}} for r in blind]
    freeze(OUT/'context-judgment-freeze.json',{'sourceInputsSha256':digest(json.dumps(sources,sort_keys=True,ensure_ascii=False)),'chineseCandidatesSha256':digest(json.dumps(chinese_view,sort_keys=True,ensure_ascii=False)),'referenceSha256':file_hash(OUT/'context-reference-freeze.json'),'judgmentsSha256':file_hash(ROOT/'context-judgments.tsv'),'policy':'changed sources, candidate order/content, references or judgments require a new explicitly reviewed baseline'})
    with (ROOT/'context-judgments.tsv').open(encoding='utf8') as f:annotations=list(csv.DictReader(f,delimiter='\t'))
    assert len(annotations)==300,'All 300 cases must have explicit judgments, including uncertainty'
    rows=[]
    for i,a in enumerate(annotations):
        assert int(a['index'])==i
        b=blind[i]
        for label in 'ABC':
            choice,first=a[label].split('/')
            items=b['groups'][label]
            matches=[] if choice in {'?','-'} else [items[int(j)] for j in choice.split('+')]
            match=matches[0] if matches else None
            rows.append({'index':i,'id':b['id'],'source':mapping[b['id']][label],'blindLabel':label,'senseRecall':None if choice=='?' else choice!='-',
                         'firstAccuracy':None if first=='?' else first=='1','understandable':True if matches else None,'severeError':None,
                         'matchedSenseId':match['senseId'] if match else None,'matchedAlignment':match['alignment'] if match else None,
                         'matchedSenseIds':[m['senseId'] for m in matches],
                         'referenceSource':'context-reference-freeze.json','reviewStatus':'AI_PRELIMINARY','humanReviewed':False,'candidateView':'first Chinese gloss + up to two lexically located candidates; complete evidence inspected for explicit NO judgments',
                         'cleanHoldout':i in protocol['cleanHoldoutIndices'],'originalSplit':samples[i]['split'],'note':a.get('note','')})
    def metrics(rs):
        output={'n':len(rs)}
        for name in ['senseRecall','firstAccuracy','understandable','severeError']:
            yes=sum(r[name] is True for r in rs);no=sum(r[name] is False for r in rs);unknown=len(rs)-yes-no
            output[name]={'yes':yes,'no':no,'unknown':unknown,'knownRate':yes/(yes+no) if yes+no else None,'conservativeRate':None if name=='severeError' and unknown else yes/len(rs) if rs else None}
        return output
    sources=sorted({r['source'] for r in rows})
    summary={'strategy':'T4 contextual candidate pool; no contextual sense ranking implemented','sources':{s:metrics([r for r in rows if r['source']==s]) for s in sources},
             'cleanHoldout':{s:metrics([r for r in rows if r['source']==s and r['cleanHoldout']]) for s in sources},'protocol':protocol,
             'limitations':['AI gold and AI review share the session model; not independent human validation','Blind labels reduce brand cues; structural formatting can reveal a source','Compact review confirms identified matching candidates; uncertainty does not become a pass','understandable is confirmed only for explicitly reviewed matching Chinese candidates, not inferred from nonempty text; this selected subset is not an independent full-dictionary readability score','No exhaustive severe-error audit: severeError remains unknown unless explicitly established','Clean holdout reduced to 30 cases not used for rule adjustment after a disclosed contamination; all from one book; later development/source-format corrections leave their Chinese candidate view unchanged'],
             'semanticJudgmentsSha256':file_hash(ROOT/'context-judgments.tsv'),'blindEvidenceSha256':file_hash(LOCAL/'blind-review.json')}
    save(OUT/'context-review-results.json',rows);save(OUT/'context-review-summary.json',summary)
    print({s:summary['sources'][s] for s in sources})

if __name__=='__main__':summarize()
