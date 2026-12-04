"""Measure supplementation without merging cross-dictionary identities or senses."""
from common import *
from evaluation import Lookup,SOURCES

def run():
    lookup=Lookup();queries=load(OUT/'frequency-freeze.json')['keys']; output={}
    from functools import lru_cache
    @lru_cache(maxsize=50000)
    def entry_pairs(source,entry_id):
        e=json.loads(lookup.db.execute('SELECT payload FROM entries WHERE source=? AND id=?',(source,entry_id)).fetchone()[0])
        pairs={(e['lemmaKey'],s['pos']) for s in e['senses'] if s['role']=='INDEPENDENT' and s['translationZh'] and s['pos'] and key(s['headword'])==e['lemmaKey']}
        pairs|={(e['lemmaKey'],tr['pos']) for tr in e['entryLevelTranslations'] if tr['pos']}
        return pairs
    for main in ['oald10','ldoce']:
        bands={b:{'n':0,'primaryZh':0,'combinedZh':0,'newZh':0,'weightedNewZh':0,'extraLemmaOrPosPairs':0} for b in ['all','high','middle','low']}
        raw=[]
        for q in queries:
            # T4 without contextual input = measured offline union; explicitly named.
            a=lookup.query(main,q['key'],'T4');b=lookup.query('ecdict',q['key'],'T4')
            primary_pairs=set().union(*(entry_pairs(main,e['id']) for e in a['entries'] if e['zh']))
            extra_pairs=set().union(*(entry_pairs('ecdict',e['id']) for e in b['entries'] if e['zh']))-primary_pairs
            for band in ['all',q['band']]:
                v=bands[band];v['n']+=1;v['primaryZh']+=a['zh'];v['combinedZh']+=a['zh'] or b['zh'];v['newZh']+=(not a['zh'] and b['zh']);v['weightedNewZh']+=q['count']*(not a['zh'] and b['zh']);v['extraLemmaOrPosPairs']+=len(extra_pairs)
            if (not a['zh'] and b['zh']) or extra_pairs:
                raw.append({'key':q['key'],'count':q['count'],'band':q['band'],'primaryZh':a['zh'],'supplementZh':b['zh'],'extraPairs':sorted(extra_pairs,key=str)})
        output[main+'+ecdict']={'bands':bands,'supplementPolicy':'main first; supplement missing word or lemma/POS, keep source identities separate; ECDICT absent POS is unknown rather than proof of missing POS','unverifiedAdditionalContent':'structural increment; semantic success requires context review'}
        save(LOCAL/f'{main}-supplement-raw.json',raw)
    review_path=OUT/'context-review-summary.json'
    if review_path.exists():
        reviewed=load(OUT/'context-review-results.json');by={}
        for r in reviewed:by.setdefault(r['id'],{})[r['source']]=r
        for main in ['oald10','ldoce']:
            n=0;extra=0;bad=0;uncertain=0;severe_unknown=0
            for vals in by.values():
                if main not in vals or 'ecdict' not in vals:continue
                n+=1;a=vals[main];b=vals['ecdict']
                extra+=a['senseRecall'] is False and b['senseRecall'] is True
                bad+=b['severeError'] is True
                severe_unknown+=b['severeError'] is None
                uncertain+=a['senseRecall'] is None or b['senseRecall'] is None
            output[main+'+ecdict']['contextSemanticCheck']={'n':n,'newReviewedRelevantMeanings':extra,'supplementSevereErrorsKnown':bad,'supplementSevereErrorsUnassessed':severe_unknown,'uncertainPairs':uncertain,'scope':'300 T4 contextual samples, distinct from full-corpus offline union'}
    save(OUT/'combined-dictionary-comparison.json',{'offlineStrategy':'explicit native forms + dictionary-backed LemmInflect, without NLP','singleSources':['OALD10','LDOCE','ECDICT'],'combinations':output,'noCrossDictionarySenseMerging':True})
    print('combined offline matrices complete')

if __name__=='__main__':run()
