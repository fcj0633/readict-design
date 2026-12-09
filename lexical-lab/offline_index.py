"""Executable proof that mature lexical candidates can be served without Python at runtime."""
import re
import sqlite3
import time
from lemminflect import getAllInflections
from common import *

def main():
    origin=sqlite3.connect(LOCAL/'lexical.sqlite');target=LOCAL/'offline-forms.sqlite'
    origin.execute('PRAGMA temp_store=MEMORY')
    if target.exists():raise RuntimeError('Archive previous offline index before rebuilding')
    db=sqlite3.connect(target)
    db.execute('CREATE TABLE form_index(surface TEXT,lemma TEXT,tag TEXT,provenance TEXT,PRIMARY KEY(surface,lemma,tag)) WITHOUT ROWID')
    t=time.perf_counter();heads=0
    for (lemma,) in origin.execute("SELECT DISTINCT head FROM entries WHERE source IN ('oald10','ldoce') AND role='INDEPENDENT'"):
        if not re.fullmatch(r"[a-z][a-z'-]*",lemma):continue
        heads+=1
        for tag,forms in getAllInflections(lemma).items():
            db.executemany('INSERT OR IGNORE INTO form_index VALUES (?,?,?,?)',[(key(f),lemma,tag,'lemminflect-dictionary-0.2.3') for f in forms])
    db.commit();elapsed=time.perf_counter()-t
    save(OUT/'offline-index-summary.json',{'inputHeadwords':heads,'formEdges':db.execute('SELECT count(*) FROM form_index').fetchone()[0],'distinctSurfaces':db.execute('SELECT count(DISTINCT surface) FROM form_index').fetchone()[0],'bytes':target.stat().st_size,'buildSeconds':elapsed,'query':'SELECT lemma, tag, provenance FROM form_index WHERE surface = ?','scope':'dictionary-backed forward inflections of single-token learning-dictionary headwords; not OOV; no permanent lexical identity','javaRuntime':'SQLite/JDBC can use the resulting index; no Python process required','contractions':'not supplied by this inflection lexicon; separate context/tokenizer handling still required'})
    print('Offline dictionary-backed index built',elapsed,flush=True)

def compare():
    from evaluation import Lookup,SOURCES
    lookup=Lookup();db=sqlite3.connect(LOCAL/'offline-forms.sqlite');queries=load(OUT/'frequency-freeze.json')['keys']
    rows=[];pairs=0;found=0;forms=0;covered=0
    for q in queries:
        word=q['key']; expected={key(v) for vals in lookup.lemmas.get(word,{}).values() for v in vals if key(v)!=word}
        expected={lemma for lemma in expected if any(e['role']=='INDEPENDENT' for s in ['oald10','ldoce'] for e in lookup.exact(s,lemma))}
        actual={r[0] for r in db.execute('SELECT lemma FROM form_index WHERE surface=?',(word,))}
        pairs+=len(expected);found+=len(expected&actual);forms+=bool(expected);covered+=bool(expected) and expected<=actual
        if expected-actual:rows.append({'surface':word,'missingExpectedLemmas':sorted(expected-actual)})
    summary=load(OUT/'offline-index-summary.json')
    summary['reverseComparison']={'scope':'8485 corpus forms; non-self LemmInflect reverse lemmas with independent learning-dictionary targets; excludes ECDICT-only targets','expectedPairs':pairs,'coveredPairs':found,'pairRecall':found/pairs if pairs else None,'formsWithNonSelfTarget':forms,'formsWithAllExpectedTargets':covered,'allTargetFormRecall':covered/forms if forms else None,'missing':rows,'notice':'small forward-index proof may differ from full getAllLemmas semantics; production export should include reverse dictionary tables or pass this equivalence check'}
    save(OUT/'offline-index-summary.json',summary)

if __name__=='__main__':
    import sys
    compare() if '--compare' in sys.argv else main()
