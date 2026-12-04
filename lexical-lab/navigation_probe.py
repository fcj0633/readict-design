"""Unverified aliases are navigation candidates, never permanent lexical identities."""
from common import *
from evaluation import Lookup,SOURCES

def run():
    lookup=Lookup();samples=load(OUT/'sample-freeze.json')['quality'];rows=[]
    for i,sample in enumerate(samples):
        for source in SOURCES:
            exact=lookup.exact(source,key(sample['query'])); targets=[]
            for e in exact:
                payload=json.loads(lookup.db.execute('SELECT payload FROM entries WHERE source=? AND id=?',(source,e['id'])).fetchone()[0])
                for ref in payload['references']:
                    target=ref.get('target')
                    if not target:continue
                    for candidate in lookup.exact(source,key(target)):
                        targets.append({'targetHead':target,'targetEntryId':candidate['id'],'pos':candidate['pos'],'zh':bool(candidate['zh']),'en':bool(candidate['en']),'relation':'UNVERIFIED_NAVIGATION','sameLexicalIdentity':None})
            rows.append({'index':i,'query':sample['query'],'category':sample['category'],'source':source,'exactZh':any(e['zh'] for e in exact),'navigationTargets':targets,'additionalChineseCandidate':not any(e['zh'] for e in exact) and any(t['zh'] for t in targets),'semanticSuccess':None})
    save(OUT/'navigation-candidate-probe.json',{'scope':'same frozen 200 quality queries; one hop through source-supplied references; not added to T0..T4 or identity/coverage counts','results':rows,'interpretation':'additional candidate is not proof of same lemma, same POS or context meaning; e.g. derived noun may point to a verb; retain original query and source target independently'})

if __name__=='__main__':run()
