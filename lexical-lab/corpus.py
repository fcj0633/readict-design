"""Freeze corpus queries before importing dictionary projections."""
import collections
import math
import subprocess
from common import *

SUPPLEMENTS = {
 'high_polysemy':'set run take make get go come put give turn hold keep leave stand find call look work mean feel pass break bring draw fall',
 'middle':'garden window dinner kitchen street smile voice letter school family shadow brother mother father friend table minute door house morning evening picture money thought answer question people room hand face mind time story night road',
 'low_literary':'wistful incredulous apprehension obscure solemn furtive melancholy indignant bewildered contemptuous sinister shrewd reproach exquisite tremulous reluctant incredulity scrutiny veranda acquiescence conjecture disconcerted placid resolute poignant obstinate misgiving languid exasperation nonchalant desolate evasive surreptitious reticent consternation',
 'inflection':'saw left lay lying better best written went books reads reading took made gone seen thought brought stood held felt ran told caught knew found given broken children feet teeth',
 'homograph':'lead wind tear close live read bow row minute object present refuse content record wound fine kind right mean fair',
 'phrase':'make up|look after|take for granted|give up|find out|come back|go on|look at|get up|turn out|put down|take off|at once|in fact|of course|after all|as well|a little|in front of|by the way',
 'contraction_grammar':"can't don't he'd it's didn't wasn't isn't wouldn't couldn't I've you're they'll won't thou whence",
 'complex':'quarter two well-being self-conscious mother-in-law nevertheless whoever ought shall lest whom whose neither either despite underneath upstairs downstairs ourselves themselves'
}

def public_context(row):
    return {k:v for k,v in row.items() if k not in {'sentence','sentenceHash','surface'}} | {'surface':row['surface'], 'sentenceHash':row['sentenceHash']}

def build():
    books = load(LOCAL/'corpus/books.json')
    blocks=[]
    for book in books:
        if book['status'] != 'OK': continue
        index=load(LOCAL/'corpus'/book['bookId']/'index.json')
        for ch in index['chapters']:
            for b in ch['blocks']:
                assert u16len(b['text'])==b['utf16Length'] and digest(b['text'])==b['textHash']
                blocks.append({'bookId':book['bookId'],'spineHref':ch['spineHref'],**b})
    save(LOCAL/'blocks.json',blocks)
    app=ROOT.parent.parent/'readict-app'
    subprocess.run(['node','--import',(app/'frontend/node_modules/tsx/dist/loader.mjs').as_uri(),str(ROOT/'selection.mjs'),str(LOCAL/'blocks.json'),str(LOCAL/'spans.json')],check=True)
    spans=load(LOCAL/'spans.json')
    counts=collections.Counter(); book_counts=collections.defaultdict(collections.Counter); contexts=[]
    for b,sp in zip(blocks,spans):
        for w in sp['spans']:
            counts[key(w['surface'])]+=1; book_counts[b['bookId']][key(w['surface'])]+=1
            sentence=next((s for s in b['sentences'] if s['start']<=w['start'] and s['end']>=w['end']),None)
            if not sentence: continue
            text=u16slice(b['text'],sentence['start'],sentence['end'])
            row={'bookId':b['bookId'],'spineHref':b['spineHref'],'blockId':b['blockId'], 'blockHash':b['textHash'], 'start':w['start'],'end':w['end'], 'surface':w['surface'], 'key':key(w['surface']), 'sentence':text,'sentenceStart':sentence['start'],'sentenceEnd':sentence['end'], 'wordStart':w['start']-sentence['start'],'wordEnd':w['end']-sentence['start'],'sentenceHash':digest(text)}
            assert u16slice(text,row['wordStart'],row['wordEnd'])==w['surface']
            row['id']=digest(json.dumps([row['bookId'],row['spineHref'],row['blockId'],row['start']],ensure_ascii=False))[:20]
            contexts.append(row)
    ordered=sorted(counts,key=lambda k:(-counts[k],k.encode('utf-8')))
    n=len(ordered); hi=math.ceil(n*.1); mid=math.ceil(n*.4)
    levels={k:'high' if i<hi else 'middle' if i<mid else 'low' for i,k in enumerate(ordered)}
    freeze(OUT/'frequency-freeze.json',{'configSha256':file_hash(ROOT/'config.json'),'keys':[{'key':k,'count':counts[k],'band':levels[k]} for k in ordered]})
    save(LOCAL/'occurrences.json',contexts)
    save(LOCAL/'book-counts.json',book_counts)
    # Prefer distinctive content words, but preserve all words in the full coverage denominator.
    stop=set('the a an of to in and or but as at on for with from by that this it is was were be been being have had has do did does i you he she we they them him her his its my our their me us not so if then there here no yes what how when who would could should will can may might must shall all any some one two very just now well only more most out up down into over about than too also said say'.split())
    priority=set((' '.join(v for k,v in SUPPLEMENTS.items() if k!='phrase')).split())
    priority.discard('road')
    priority.add('towards')
    valid=[b for b in books if b['status']=='OK']; selected=[]; used_sent=set()
    per_book=math.ceil(300/len(valid))
    for book in valid:
        pool=[c for c in contexts if c['bookId']==book['bookId'] and 35<=len(c['sentence'])<=420 and c['key'] not in stop and len(c['key'])>=4 and c['surface'][0].islower()]
        pool.sort(key=lambda c:(0 if c['key'] in priority else 1,0 if levels[c['key']] in {'middle','low'} else 1,digest(CONFIG['seed']+c['id'])))
        seen=collections.Counter(); chosen=[]
        for c in pool:
            group=(c['bookId'],c['sentenceHash'])
            if group in used_sent or seen[c['key']]>=2: continue
            c=dict(c); c['band']=levels[c['key']]
            chosen.append(c); seen[c['key']]+=1; used_sent.add(group)
            if len(chosen)==per_book:break
        if len(chosen)<per_book:raise RuntimeError('Insufficient independent contexts')
        # Group by entire sentence. Exactly 20% within each book is held out.
        chosen.sort(key=lambda c:digest(CONFIG['seed']+'split'+c['sentenceHash']))
        for i,c in enumerate(chosen):c['split']='holdout' if i<round(per_book*.2) else 'development'
        selected+=chosen
    selected=selected[:300]
    freeze(LOCAL/'context-freeze.json',selected)
    bykey=collections.defaultdict(list)
    for c in contexts:bykey[c['key']].append(c)
    quality=[]; used=set()
    for category,quota in CONFIG['qualityQuotas'].items():
        seeds=SUPPLEMENTS[category].split('|') if category=='phrase' else SUPPLEMENTS[category].split()
        # Literal supplied examples first, then real corpus words chosen without dictionary access.
        for word in seeds:
            if (category,word) in used:continue
            used.add((category,word))
            occurrence=next(iter(bykey.get(word,[])),None)
            phrase_context=None
            if category=='phrase':
                phrase_context=next((c for c in contexts if word in key(c['sentence'])),None)
            quality.append({'category':category,'query':word,'origin':'EPUB' if occurrence or phrase_context else 'SUPPLEMENT', 'occurrenceId':(occurrence or phrase_context or {}).get('id')})
        assert sum(r['category']==category for r in quality)==quota,(category,quota)
    freeze(OUT/'sample-freeze.json',{'quality':quality,'contexts':[public_context(c) for c in selected],'seed':CONFIG['seed'],'referenceStatus':'must be independently frozen before candidate review'})
    summary={'books':[{k:v for k,v in b.items() if k not in {'file','message'}} for b in books], 'pipeline':load(LOCAL/'corpus/pipeline.json'), 'validBooks':len(valid),'failedBooks':len(books)-len(valid),'uniqueForms':n,'selectableOccurrences':sum(counts.values()),'contextSamples':len(selected),'qualitySamples':len(quality),'frequencyDefinition':CONFIG['frequency'],'denominator':'all product-selectable occurrences in successfully indexed books; failed books explicitly excluded from numeric denominator','indexSha256':{b['bookId']:file_hash(LOCAL/'corpus'/b['bookId']/'index.json') for b in valid}}
    save(OUT/'corpus-summary.json',summary)
    phrase_locations()
    print(json.dumps({k:v for k,v in summary.items() if k not in {'pipeline','books'}},ensure_ascii=False))

def phrase_locations():
    import re
    occurrences={r['id']:r for r in load(LOCAL/'occurrences.json')};results=[]
    for q in load(OUT/'sample-freeze.json')['quality']:
        if q['category']!='phrase':continue
        c=occurrences.get(q['occurrenceId']);m=re.search(r"(?<![A-Za-z])"+re.escape(q['query'])+r"(?![A-Za-z])",c['sentence'],re.I) if c else None
        row={'query':q['query'],'status':'LOCATED' if m else 'NO_FROZEN_LITERAL_CONTEXT','occurrenceId':q['occurrenceId']}
        if m:
            start=u16len(c['sentence'][:m.start()]);end=u16len(c['sentence'][:m.end()])
            row.update({'bookId':c['bookId'],'spineHref':c['spineHref'],'blockId':c['blockId'],'sentenceHash':c['sentenceHash'],'startInSentence':start,'endInSentence':end,'startInBlock':c['sentenceStart']+start,'endInBlock':c['sentenceStart']+end})
        results.append(row)
    save(OUT/'phrase-context-locations.json',{'scope':'20 frozen phrase queries, distinct from single-word click coverage','locations':results})

if __name__=='__main__':build()
