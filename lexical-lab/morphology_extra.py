"""Source-independent role strata and explicit model/candidate agreement diagnostics."""
from common import *
from evaluation import aggregate,SOURCES
import collections

def role_freeze():
    lemmas=load(LOCAL/'lemmas.json');queries=load(OUT/'frequency-freeze.json')['keys'];roles={}
    for q in queries:
        word=q['key'];vals={key(v) for vv in lemmas.get(word,{}).values() for v in vv}
        roles[word]='BOTH' if word in vals and vals-{word} else 'BASE_CANDIDATE' if word in vals else 'INFLECTED_CANDIDATE' if vals else 'UNRESOLVED'
    freeze(OUT/'form-role-freeze.json',{'lemmaDictionarySha256':file_hash(LOCAL/'lemmas.json'),'policy':'LemmInflect dictionary evidence independent of candidate dictionary hits; base and inflected identities may coexist; unresolved retained; not a full semantic ordinary-word taxonomy','roles':roles})
    return roles

def run():
    roles=role_freeze();cov=load(OUT/'dictionary-coverage.json');counts={q['key']:q['count'] for q in load(OUT/'frequency-freeze.json')['keys']}
    for s in SOURCES:
        for strategy in ['T0','T1','T2']:
            with (LOCAL/f'{s}-{strategy}-full.jsonl').open(encoding='utf8') as f:rows=[json.loads(line) for line in f]
            cov['sources'][s][strategy]['formRoleStrata']={role:aggregate([r for r in rows if roles[r['key']]==role],counts) for role in sorted(set(roles.values()))}
            special=cov['sources'][s][strategy]['special']
            if 'possessive' in special:special['apostropheSCandidate']=special.pop('possessive')
            if 'contraction' in special:special['otherApostropheCandidate']=special.pop('contraction')
    cov['specialClassificationLimit']='apostrophe-S is an orthographic candidate for possessive OR contraction; other apostrophes include contractions/elisions; no spelling-only POS or named-entity truth is asserted. True context identity is sampled, not full-corpus verified.'
    save(OUT/'dictionary-coverage.json',cov)
    gold={r['id']:r for r in load(OUT/'context-reference-freeze.json')['answers']};nlp=load(LOCAL/'nlp.json');samples={r['id']:r for r in load(LOCAL/'context-freeze.json')}
    lemma_any=0;lemma_complete=0;pos_all=0;entities=collections.Counter();noise=[]
    for r in nlp:
        g=gold[r['id']];tokens=r['tokens'];pred={t['lemma'] for t in tokens};composition="'" in samples[r['id']]['key'] and len(g['lemmas'])>1
        lemma_any+=bool(pred&set(g['lemmas']));lemma_complete+=set(g['lemmas'])<=pred if composition else bool(pred&set(g['lemmas']))
        pos_all+=bool(tokens) and all(t['pos'] in g['pos'] for t in tokens)
        entities.update(t['entity'] for t in tokens if t['entity'])
        if pred-set(g['lemmas']):noise.append({'id':r['id'],'surface':samples[r['id']]['surface'],'predicted':sorted(pred),'accepted':g['lemmas'],'status':'DIFFERS_FROM_AI_CONTEXT_REFERENCE; may be a legitimate alternate or unexpanded contraction, not automatically invalid morphology'})
    save(OUT/'model-candidate-quality.json',{'n':len(nlp),'spaCyAnyAcceptedLemma':lemma_any,'spaCyCompleteAcceptedLemma':lemma_complete,'spaCyAllTargetTokenPosAccepted':pos_all,'entityLabelsObserved':dict(entities),'entityAccuracy':None,'candidateNoise':noise,'scope':'AI-reference agreement on selected positions only; not independent human POS/identity validation; dictionary source POS tag agreement is a different metric'})

if __name__=='__main__':run()
