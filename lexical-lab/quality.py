import collections
import re
from common import *
from evaluation import Lookup,SOURCES

def run():
    lookup=Lookup();freeze=load(OUT/'sample-freeze.json');results=[];local=[]
    import lemminflect
    for i,sample in enumerate(freeze['quality']):
        word=sample['query']; lookup.lemmas.setdefault(word,lemminflect.getAllLemmas(word))
        for source in SOURCES:
            r=lookup.query(source,word,'T4'); payloads=lookup.payloads(r)
            phrase_senses=[]
            for rr in lookup.db.execute('SELECT entry_id,sense_id FROM phrase_index WHERE source=? AND head=?',(source,word)):
                e=json.loads(lookup.db.execute('SELECT payload FROM entries WHERE source=? AND id=?',(source,rr['entry_id'])).fetchone()[0])
                phrase_senses.extend(s for s in e['senses'] if s['senseId']==rr['sense_id'])
            senses=[s for e in payloads for s in e['senses'] if s['role']=='INDEPENDENT']+phrase_senses
            translations=[tr for e in payloads for tr in e['entryLevelTranslations']]
            result={'index':i,'query':word,'category':sample['category'],'source':source,'indexHit':r['indexHit'],'independent':r['independent'] or bool(phrase_senses),'chinese':r['zh'] or any(s['translationZh'] for s in phrase_senses),'senseCount':len(senses),'entryTranslationLines':len(translations),'posKnown':any(s['pos'] for s in senses) or any(tr['pos'] for tr in translations),'pronunciation':any(e['pronunciations'] for e in payloads),'examples':sum(len(s['examples']) for s in senses),'sourceEntryIds':[e['entryId'] for e in payloads],'semanticReviewStatus':'PENDING_AI_REVIEW','humanReviewed':False}
            results.append(result)
            local.append(result|{'senses':senses,'entryTranslations':translations})
    save(OUT/'quality-sample-results.json',results)
    save(LOCAL/'quality-evidence.json',local)
    save(OUT/'quality-structure-summary.json',{s:{'samples':200,'independent':sum(r['independent'] for r in results if r['source']==s),'chinese':sum(r['chinese'] for r in results if r['source']==s),'posKnown':sum(r['posKnown'] for r in results if r['source']==s),'pronunciation':sum(r['pronunciation'] for r in results if r['source']==s),'warning':'structural availability does not establish semantic correctness'} for s in SOURCES})

if __name__=='__main__':run()
