"""Join separately authored, dictionary-independent AI reference annotations to locations."""
import csv
from common import *

def main():
    samples=load(LOCAL/'context-freeze.json')
    with (ROOT/'reference-answers.tsv').open(encoding='utf-8') as f:answers=list(csv.DictReader(f,delimiter='\t'))
    assert len(answers)==len(samples)==300
    reference=[]
    for i,(sample,a) in enumerate(zip(samples,answers)):
        assert int(a['index'])==i
        reference.append({'id':sample['id'],'index':i,'lemmas':a['lemmas'].split('/'),'pos':a['pos'].split('/'),'meaningZh':a['meaningZh'],
                          'ambiguity':len(a['pos'].split('/'))>1 or len(a['lemmas'].split('/'))>1,
                          'acceptableOtherExplanations':[], 'confidence':'MEDIUM' if '/' in a['pos'] or '/' in a['lemmas'] else 'HIGH',
                          'reviewStatus':'AI_PRELIMINARY','humanReviewed':False,'model':'GPT-6 (session model family; exact snapshot unavailable)',
                          'provenance':'authored from original sentence before dictionary candidate extraction; no dictionary or NLP prediction used as gold',
                          'split':sample['split']})
    freeze(OUT/'context-reference-freeze.json',{'contextSha256':file_hash(LOCAL/'context-freeze.json'),'answers':reference,'limitations':'Same session model will review candidates; no independent human audit. POS alternatives include genuine analysis ambiguity and contraction components.'})
    print('Frozen 300 independently authored AI reference answers')

if __name__=='__main__':main()
