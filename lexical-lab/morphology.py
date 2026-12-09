import time
import importlib.metadata
from common import *

def cache_key(c,model,version,config_hash='DEFAULT'):
    return digest(json.dumps([c['sentence'],c['wordStart'],c['wordEnd'],model,version,config_hash],ensure_ascii=False))

def target_tokens(doc,c):
    start,end=py_index(c['sentence'],c['wordStart']),py_index(c['sentence'],c['wordEnd'])
    span=doc.char_span(start,end,alignment_mode='strict')
    if span is None:return []
    return list(span)

def build():
    import lemminflect
    import spacy
    import psutil
    t=time.perf_counter(); queries=load(OUT/'frequency-freeze.json')['keys']; lemmas={}; oov={}
    for q in queries:
        k=q['key']; lemmas[k]=lemminflect.getAllLemmas(k)
        if not lemmas[k]:oov[k]={pos:lemminflect.getAllLemmasOOV(k,pos).get(pos,()) for pos in ['NOUN','VERB','ADJ','ADV']}
    lemma_seconds=time.perf_counter()-t
    save(LOCAL/'lemmas.json',lemmas);save(LOCAL/'oov-lemmas.json',oov)
    t=time.perf_counter(); nlp=spacy.load('en_core_web_sm'); load_seconds=time.perf_counter()-t
    samples=load(LOCAL/'context-freeze.json'); rows=[]; times=[];config_hash=digest(nlp.config.to_str())
    t=time.perf_counter()
    for c,doc in zip(samples,nlp.pipe((c['sentence'] for c in samples),batch_size=32)):
        toks=target_tokens(doc,c)
        rows.append({'id':c['id'],'cacheKey':cache_key(c,'en_core_web_sm',nlp.meta['version'],config_hash), 'status':'OK' if toks else 'ALIGNMENT_FAILED',
                     'tokens':[{'text':tok.text,'lemma':key(tok.lemma_),'pos':tok.pos_,'tag':tok.tag_,'morph':str(tok.morph),'entity':tok.ent_type_,'start':u16len(c['sentence'][:tok.idx]),'end':u16len(c['sentence'][:tok.idx+len(tok)])} for tok in toks]})
    batch_seconds=time.perf_counter()-t
    for c in samples[:50]:
        t=time.perf_counter();nlp(c['sentence']);times.append((time.perf_counter()-t)*1000)
    save(LOCAL/'nlp.json',rows)
    versions={name:importlib.metadata.version(name) for name in ['lemminflect','spacy','numpy','psutil','en_core_web_sm']}
    save(OUT/'nlp-runtime.json',{'versions':versions,'modelMetadata':nlp.meta,'lemmaUniqueForms':len(lemmas),'dictionaryLemmaSeconds':lemma_seconds,'oovForms':len(oov),'oovPolicy':'measured separately; not included in T2/T4 trusted candidates','modelLoadSeconds':load_seconds,'contextBatchSeconds':batch_seconds,'contexts':len(rows),'alignmentFailures':sum(r['status']!='OK' for r in rows),'singleSentenceMilliseconds':{'p50':sorted(times)[len(times)//2],'p95':sorted(times)[int(len(times)*.95)]},'rssAfterModelsBytes':psutil.Process().memory_info().rss,'peakWorkingSetBytes':psutil.Process().memory_info().peak_wset,'modelConfigSha256':config_hash,'cachePolicy':'sentence text + selected UTF16 start/end + model name/version + config hash','modelUse':'candidate generation only; no semantic sense selection'})
    probes=['saw','left','lay','lying','better','best','written','went','books','reads','reading','readicting']
    save(OUT/'morphology-probes.json',{w:{'dictionary':lemminflect.getAllLemmas(w),'byPos':{p:lemminflect.getAllLemmas(w,upos=p) for p in ['NOUN','VERB','ADJ','ADV']},'oov':{p:lemminflect.getAllLemmasOOV(w,p) for p in ['NOUN','VERB','ADJ','ADV']}} for w in probes})
    print(versions, 'contexts',len(rows),'seconds',batch_seconds,flush=True)

if __name__=='__main__':build()
