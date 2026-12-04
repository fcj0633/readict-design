"""Explicit AI spot check of 30 source/query pairs, not an automatic semantic grader."""
import csv
from common import *
from evaluation import Lookup

def run():
    if not (LOCAL/'supplement-audit-freeze.json').exists():
        manifest=load(OUT/'supplement-semantic-audit.json')['results']
        occurrences={c['id']:c for c in load(LOCAL/'occurrences.json')}
        restored=[]
        for r in manifest:
            c=occurrences[r['contextId']]
            restored.append({k:r[k] for k in ['main','query','count','band','contextId']}|{'sentence':c['sentence']})
        freeze(LOCAL/'supplement-audit-freeze.json',restored)
    selected=load(LOCAL/'supplement-audit-freeze.json')
    with (ROOT/'supplement-reference.tsv').open(encoding='utf8') as f:gold=list(csv.DictReader(f,delimiter='\t'))
    useful={0,1,2,3,5,6,7,8,9,10,11,15,16,18,19,20,21,23,24,25,26,27,28,29}
    notes={4:'仅感应不能解释此处气氛',12:'哭泣不能解释for crying out loud的恼火习语',13:'出版社域名，不纳入普通词收益',14:'词组片段，独立释义不解释前菜',17:'域名后缀，可识别英国但不纳入普通词收益',22:'仅感应不能解释此处气氛'}
    lookup=Lookup();rows=[];views=[]
    for i,(s,g) in enumerate(zip(selected,gold)):
        assert int(g['index'])==i
        targets=[]
        q=lookup.query('ecdict',s['query'],'T4')
        views.append({'main':s['main'],'query':s['query'],'contextId':s['contextId'],'sourceEntries':[{'id':e['entryId'],'translations':e['entryLevelTranslations']} for e in lookup.payloads(q)]})
        for e in lookup.exact(s['main'],s['query']):
            p=json.loads(lookup.db.execute('SELECT payload FROM entries WHERE source=? AND id=?',(s['main'],e['id'])).fetchone()[0])
            targets += [r.get('target') for r in p['references'] if r.get('target')]
        rows.append({k:v for k,v in s.items() if k!='sentence'}|{'reference':g['meaningZh'],'category':g['category'],'usefulChineseForContext':i in useful,'mainNavigationTargets':sorted(set(targets)), 'navigationMayAlreadyRecoverCandidate':bool(targets),'navigationMeaningVerified':False,'notes':notes.get(i,'AI初审认为中文核心含义可用；不证明整个词条全部义项正确'),'humanReviewed':False,'reviewStatus':'AI_PRELIMINARY'})
    source_inputs=[{'source':s['sourceId'],'files':s['files']} for s in load(OUT/'source-inventory.json')['sources']]
    freeze(OUT/'supplement-review-freeze.json',{'sourceInputsSha256':digest(json.dumps(source_inputs,sort_keys=True,ensure_ascii=False)),'referenceSha256':file_hash(ROOT/'supplement-reference.tsv'),'ChineseViewSha256':digest(json.dumps(views,sort_keys=True,ensure_ascii=False)),'meaning':'explicit AI judgments cannot be reused for changed input or candidate content'})
    summary={'n':len(rows),'uniqueQueryWords':len({r['query'] for r in rows}),'selection':'fixed seed, main offline miss + ECDICT structural hit, frequency >=2, alphabetic key and at least one lowercase occurrence; raw coverage denominator remains unfiltered', 'usefulPairs':sum(r['usefulChineseForContext'] for r in rows),'notUsefulOrOutsideOrdinaryScope':sum(not r['usefulChineseForContext'] for r in rows),'alreadyHasMainNavigation':sum(r['navigationMayAlreadyRecoverCandidate'] for r in rows),'ordinaryCategories':['ORDINARY','ORDINARY_COMPOUND','ORDINARY_DERIVED_ADVERB','ORDINARY_VULGAR'],'limitations':'30 source/query pairs include repeated words across main dictionaries; not a prevalence or global precision estimate; main navigation may make some supplementation unnecessary','results':rows}
    save(OUT/'supplement-semantic-audit.json',summary)

if __name__=='__main__':run()
