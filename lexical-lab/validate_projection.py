"""Replay queried entries directly from original inputs; optional lab-only projection refresh."""
import argparse
import collections
import sqlite3
from adapters import project_yomitan,project_ecdict
from common import *

def run(repair=False,sources=('oald10','ldoce','ecdict')):
    import lemminflect
    db=sqlite3.connect(LOCAL/'lexical.sqlite')
    keys={q['key'] for q in load(OUT/'frequency-freeze.json')['keys']}|{q['query'] for q in load(OUT/'sample-freeze.json')['quality']}
    for word in list(keys):keys|={key(v) for vals in lemminflect.getAllLemmas(word).values() for v in vals}
    keys|={t['lemma'] for row in load(LOCAL/'nlp.json') for t in row['tokens']}
    for source in ['oald10','ldoce','ecdict']:
        for word in list(keys):keys|={r[0] for r in db.execute('SELECT target FROM forms WHERE source=? AND surface=?',(source,word))}
    stats=collections.Counter();diffs=[]
    def compare(e):
        row=db.execute('SELECT rowid,payload,zh,en,role FROM entries WHERE source=? AND id=?',(e['sourceId'],e['entryId'])).fetchone()
        if not row:raise RuntimeError('Missing projected original entry')
        old=json.loads(row[1])
        independent=[s for s in e['senses'] if s['role']=='INDEPENDENT' and key(s['headword'])==e['lemmaKey']]
        zh=bool(e['entryLevelTranslations'] or any(s['translationZh'] for s in independent));en=bool(e.get('entryDefinitionEn') or any(s['definitionEn'] for s in independent))
        role='INDEPENDENT' if zh or en else 'FORM_NOTE' if any(s['role']=='FORM_NOTE' for s in e['senses']) or e.get('formNotices') or e.get('entryFormDefinitionEn') else 'REFERENCE' if e['references'] else 'DISPLAY'
        fields=['headword','pos','senses','entryLevelTranslations','entryDefinitionEn']
        changed=[f for f in fields if old.get(f)!=e.get(f)]
        if (row[2],row[3],row[4])!=(int(zh),int(en),role):changed.append('classification')
        if changed:diffs.append({'source':e['sourceId'],'entryId':e['entryId'],'fields':changed})
        stats[e['sourceId']]+=1
        if repair:
            db.execute('UPDATE entries SET pos=?,zh=?,en=?,role=?,payload=? WHERE rowid=?',(e['pos'],int(zh),int(en),role,json.dumps(e,ensure_ascii=False),row[0]))
            for f in e['forms']:
                vals=(e['sourceId'],f['surface'],f['target'],f['kind'],f['pos'])
                if not db.execute('SELECT 1 FROM forms WHERE source=? AND surface=? AND target=? AND kind=? AND pos IS ? LIMIT 1',vals).fetchone():db.execute('INSERT INTO forms VALUES (?,?,?,?,?)',vals)
    for source,folder in [('oald10','OALD10'),('ldoce','LDOCE')]:
        if source not in sources:continue
        for bank in sorted((ROOT.parent/'dictionary-data'/folder).glob('term_bank_*.json'),key=lambda p:int(p.stem.split('_')[-1])):
            for i,row in enumerate(load(bank)):
                if key(row[0]) in keys:compare(project_yomitan(source,row,f'{bank.name}:{i}'))
        db.commit();print('Replayed',source,stats[source],flush=True)
    origin=sqlite3.connect((ROOT.parent/'dictionary-data/ECDICT/stardict.db').resolve().as_uri()+'?mode=ro',uri=True);origin.row_factory=sqlite3.Row
    ordered=sorted(keys)
    for i in range(0,len(ordered) if 'ecdict' in sources else 0,400):
        batch=ordered[i:i+400]
        for row in origin.execute('SELECT * FROM stardict WHERE word IN ('+','.join('?' for _ in batch)+')',batch):compare(project_ecdict(row))
    db.commit()
    name='query-projection-refresh.json' if repair else 'projection-replay-validation.json'
    save(OUT/name,{'mode':'repair queried projection from raw inputs' if repair else 'read-only validation','queriedKeyClosure':len(keys),'replayedEntries':dict(stats),'changedOrMismatchedEntries':len(diffs),'differences':diffs,'adapterSha256':file_hash(ROOT/'adapters.py'),'status':'REFRESHED_REVALIDATE' if repair else 'PASS' if not diffs else 'FAIL','scope':'all corpus queries, 200 quality samples, dictionary-backed lemma candidates, native targets and 300 context NLP candidates; full unqueried source counts are structural inventory only'})
    if diffs and not repair:raise RuntimeError(f'{len(diffs)} queried projections differ from fresh adapter')

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--repair',action='store_true');parser.add_argument('--sources',nargs='+',choices=['oald10','ldoce','ecdict'],default=['oald10','ldoce','ecdict']);args=parser.parse_args();run(args.repair,args.sources)
