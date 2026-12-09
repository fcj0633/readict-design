"""Minimal projections from existing structured sources; no raw MDX parser."""
import collections
import re
import sqlite3
import time
from urllib.parse import parse_qs, urlparse
from common import *

ZH = re.compile(r'[\u3400-\u9fff]')
POS_MAP={'n':'NOUN','noun':'NOUN','v':'VERB','verb':'VERB','adj':'ADJ','adjective':'ADJ','adv':'ADV','adverb':'ADV','prep':'ADP','preposition':'ADP','pron':'PRON','pronoun':'PRON','det':'DET','determiner':'DET','conj':'CCONJ','conjunction':'CCONJ','modal':'AUX','auxiliary':'AUX','number':'NUM','num':'NUM','exclamation':'INTJ','interjection':'INTJ','article':'DET'}
POS_MAP.update({'a':'ADJ','vt':'VERB','vi':'VERB','aux':'AUX','art':'DET'})

def form_notice(value):
    """Recognize an entire grammatical notice, never a substring of a real definition."""
    value=tidy(value or '').strip(' /')
    value=re.sub(r'^(?:v[ti]?|n|a|adj|adv|aux)\.\s*','',value)
    zh=re.fullmatch(r"[‘'\"]?([A-Za-z][A-Za-z'’ -]*?)[’'\"]?(?:\s*[0-9]+)?\s*的?\s*(?:过去式|过去分词|现在分词|复数|第三人称单数|比较级|最高级)(?:(?:和|及|与)(?:过去式|过去分词|现在分词))*(?:形式)?[。.]?",value)
    en=re.fullmatch(r"(?:the )?(?:past tense|past participle|present participle|plural|comparative|superlative)(?: and (?:past participle|past tense))? (?:form )?of [‘'\"]?([A-Za-z][A-Za-z'’ -]*?)[’'\"]?(?:[0-9]+)?[.]?",value,re.I)
    contraction=re.fullmatch(r"[‘'\"]?([A-Za-z][A-Za-z'’ -]*?)[’'\"]?\s*的(?:书面)?缩(?:略|写)(?:形式|式)?[。.]?",value)
    short=re.fullmatch(r"(?:(?:a|the) )?(?:short|contracted) form of [‘'\"]?([A-Za-z][A-Za-z'’ -]*?)[’'\"]?[.]?",value,re.I)
    m=zh or en or contraction or short
    return key(m.group(1).strip()) if m else None

def notice_only(value):
    if form_notice(value):return True
    parts=[p.strip() for p in re.split(r'[,，;；\n]',value or '') if p.strip()]
    return len(parts)>1 and all(form_notice(p) for p in parts)

def refine_entry(e):
    """Apply the same lexical-role rule to all three sources, retaining the original evidence."""
    for sense in e['senses']:
        if sense['role']=='FORM_NOTE':continue
        en,zh=sense.get('definitionEn'),sense.get('translationZh')
        targets=[form_notice(v) for v in [en,zh] if v]
        meaningful=[v for v in [en,zh] if v and not form_notice(v)]
        if any(notice_only(v) for v in [en,zh] if v):
            sense['role']='FORM_NOTE'
            if meaningful:sense['noticeAlignmentConflict']=True
            for target in set(t for t in targets if t):
                kind='EXPLICIT_FORM_NOTICE' if not any('缩' in (v or '') for v in [en,zh]) else 'CONTRACTION_NOTICE'
                if kind=='EXPLICIT_FORM_NOTICE':e['forms'].append({'surface':e['lemmaKey'],'target':target,'kind':kind,'pos':sense['pos']})
                e['references'].append({'target':target,'kind':kind,'senseId':sense['senseId']})
    if e['sourceId']=='ecdict':
        valid=[];notices=[]
        for tr in e['entryLevelTranslations']:
            tr['pos']=canonical_pos(tr['text'].split('.',1)[0])
            target=form_notice(tr['text'])
            if notice_only(tr['text']):
                notices.append(tr);e['references'].append({'target':target,'kind':'EXPLICIT_FORM_NOTICE' if target else 'MULTIPLE_FORM_NOTICES'})
                if target:e['forms'].append({'surface':e['lemmaKey'],'target':target,'kind':'EXPLICIT_FORM_NOTICE','pos':None})
            else:valid.append(tr)
        e['entryLevelTranslations']=valid
        if notices:e['formNotices']=e.get('formNotices',[])+notices
        target=form_notice(e.get('entryDefinitionEn'))
        if target:
            e['entryFormDefinitionEn']=e['entryDefinitionEn'];e['entryDefinitionEn']=None
            e['forms'].append({'surface':e['lemmaKey'],'target':target,'kind':'EXPLICIT_FORM_NOTICE','pos':None})
    return e

def classes(node):
    return set(node.get('data',{}).get('class','').split()) if isinstance(node,dict) else set()

def walk(node, path=''):
    if isinstance(node,list):
        for i,child in enumerate(node):yield from walk(child,f'{path}/{i}')
    elif isinstance(node,dict):
        yield path,node
        yield from walk(node.get('content'),path+'/content')

def text(node, excluded=frozenset()):
    if isinstance(node,str):return node
    if isinstance(node,list):return ''.join(text(n,excluded) for n in node)
    if isinstance(node,dict):
        if classes(node)&excluded:return ''
        return text(node.get('content'),excluded)
    return ''

def tidy(s):return re.sub(r'\s+',' ',s).strip()

def extract_nodes(node, wanted, boundaries=frozenset()):
    """Topmost requested nodes; never copy definitions from a nested sense."""
    if isinstance(node,list):
        for child in node:yield from extract_nodes(child,wanted,boundaries)
    elif isinstance(node,dict):
        c=classes(node)
        if c&wanted:yield node
        elif not c&boundaries:yield from extract_nodes(node.get('content'),wanted,boundaries)

def first_text(node, wanted):
    return next((tidy(text(n)) for _,n in walk(node) if classes(n)&wanted),'')

def canonical_pos(raw):
    return next((POS_MAP[p.lower().strip('.')] for p in re.split(r'[\s,;/]+',raw or '') if p.lower().strip('.') in POS_MAP),None)

def oald_sense(node):
    excluded={'oald-translation-source'}
    en=[tidy(text(n,excluded)) for n in extract_nodes(node.get('content'),{'oald-eng'})]
    zh=[tidy(text(n,excluded)) for n in extract_nodes(node.get('content'),{'oald-chn'})]
    # Converter v3.3.0 inlines numbered definitions in the sense header.
    for header in extract_nodes(node.get('content'),{'oald-sense-header','oald-sense-header-numbered'}):
        header_zh=[n for n in extract_nodes(header.get('content'),set())] # language nodes handled below
        if not zh:
            for _,n in walk(header):
                if n.get('lang')=='zh' and not classes(n):
                    value=tidy(text(n,excluded))
                    if value:zh.append(value)
        if not en:
            value=tidy(text(header,excluded|{'oald-def-num','oald-tag-grammar','oald-tag-grammar-long','oald-tag-topic','oald-tag-domain','oald-shortcut','oald-pattern','oald-idiom-title','oald-variant-inline'}))
            if value and not ZH.search(value):en.append(value)
    sources=[tidy(text(n)) for _,n in walk(node) if 'oald-translation-source' in classes(n)]
    return en,zh,sources

def project_yomitan(source,row,locator):
    head=row[0]; root=row[5]; prefix='oald' if source=='oald10' else 'ld'
    references=[]
    for item in root:
        if isinstance(item,list) and len(item)>=2 and isinstance(item[0],str):references.append({'target':item[0],'kind':'REDIRECT_UNVERIFIED','evidence':item[1]})
    sense_classes={'oald-sense','oald-sense-single'} if prefix=='oald' else {'ld-sense','ld-sense-cross','ld-sense-merge'}
    senses=[]; forms=[]; pronunciations=[]; metadata=collections.Counter()
    # In LDOCE a row may hold multiple homographs; maintain nearest ld-entry and POS.
    def visit(node,path,owner_pos=None,owner_id='0'):
        if isinstance(node,list):
            for i,n in enumerate(node):visit(n,f'{path}/{i}',owner_pos,owner_id)
        elif isinstance(node,dict):
            c=classes(node)
            if 'ld-entry' in c:
                owner_pos=canonical_pos(first_text(node,{'ld-pos'})); owner_id=path
            if c&sense_classes:
                if prefix=='oald': en,zh,sources=oald_sense(node)
                else:
                    en=[tidy(text(n,{'ld-zh','ld-defcn'})) for n in extract_nodes(node.get('content'),{'ld-def'},sense_classes)]
                    zh=[tidy(text(n)) for n in extract_nodes(node.get('content'),{'ld-defcn'},sense_classes)]
                    sources=[]
                en=[v for v in en if v]; zh=[v for v in zh if ZH.search(v)]
                phrase=first_text(node,{'oald-idiom-title','oald-phrasal-verb-title'}) if prefix=='oald' else ''
                phrase=re.sub(r'^[♦\s]+','',phrase)
                sid=f'{locator}:{path}'
                senses.append({'senseId':sid,'ownerId':owner_id,'headword':phrase or head,'pos':owner_pos or canonical_pos(row[2]),'definitionEn':'\n'.join(en) or None,'translationZh':'\n'.join(zh) or None,'translationAlignment':'SENSE','translationSources':sources or ['UNKNOWN'], 'examples':[tidy(text(n)) for n in extract_nodes(node.get('content'),{'oald-ex-en','ld-ex'},sense_classes)], 'labels':[tidy(text(n)) for n in extract_nodes(node.get('content'),{'oald-tag-grammar','oald-tag-topic','ld-gram','ld-registerlab'},sense_classes)],'role':'INDEPENDENT' if en or zh else 'REFERENCE_OR_DISPLAY','sourcePath':path})
            if c&{'oald-verb-word','ld-infl-form'}:
                for form in re.split(r'[,;/]|\s+or\s+',tidy(text(node))):
                    form=form.strip()
                    if re.fullmatch(r"[A-Za-z'’-]+",form):forms.append({'surface':key(form),'target':key(head),'kind':'EXPLICIT_INFLECTION','pos':owner_pos or canonical_pos(row[2])})
            if c&{'oald-pronunciation','ld-pron'}:pronunciations.append(tidy(text(node)))
            for cl in c:metadata[cl]+=1
            visit(node.get('content'),path+'/content',owner_pos,owner_id)
    visit(root,'/definitions')
    # Exact source sense addresses are retained; duplicate rows are not merged as identities.
    return refine_entry({'sourceId':source,'entryId':locator,'headword':head,'lemmaKey':key(head),'sequence':row[6], 'rawTags':row[2], 'pos':canonical_pos(row[2]),'senses':senses,'entryLevelTranslations':[], 'forms':forms,'pronunciations':pronunciations,'references':references,'classCounts':dict(metadata)})

def project_ecdict(row):
    zh=row['translation'] or ''; en=row['definition'] or ''
    en=re.sub(r'<[^>]*>','',en)
    translations=[{'text':line.strip(),'pos':canonical_pos(line.split('.',1)[0]),'alignment':'ENTRY'} for line in zh.splitlines() if ZH.search(line)]
    forms=[]
    for item in (row['exchange'] or '').split('/'):
        if ':' not in item:continue
        relation,value=item.split(':',1)
        if relation not in {'p','d','i','3','r','t','s','0'}:continue
        for form in value.split(','):
            if not form:continue
            surface,target=(row['word'],form) if relation=='0' else (form,row['word'])
            forms.append({'surface':key(surface),'target':key(target),'kind':'EXCHANGE_'+relation,'pos':{'p':'VERB','d':'VERB','i':'VERB','3':'VERB','s':'NOUN','r':'ADJ','t':'ADJ'}.get(relation)})
    return refine_entry({'sourceId':'ecdict','entryId':str(row['id']),'headword':row['word'],'lemmaKey':key(row['word']),'pos':canonical_pos(row['pos']), 'senses':[], 'entryLevelTranslations':translations,'entryDefinitionEn':en or None,'forms':forms,'pronunciations':[row['phonetic']] if row['phonetic'] else [],'references':[], 'frequency':{'bnc':row['bnc'],'frq':row['frq'],'tag':row['tag']},'audio':row['audio'],'translationAlignment':'ENTRY'})

def schema(db):
    db.executescript('''CREATE TABLE IF NOT EXISTS entries(source TEXT,id TEXT,head TEXT,pos TEXT,zh INTEGER,en INTEGER,role TEXT,payload TEXT,PRIMARY KEY(source,id));
    CREATE INDEX IF NOT EXISTS exact_idx ON entries(source,head);
    CREATE TABLE IF NOT EXISTS forms(source TEXT,surface TEXT,target TEXT,kind TEXT,pos TEXT);
    CREATE INDEX IF NOT EXISTS form_idx ON forms(source,surface);
    CREATE TABLE IF NOT EXISTS phrase_index(source TEXT,head TEXT,entry_id TEXT,sense_id TEXT);
    CREATE INDEX IF NOT EXISTS phrase_idx ON phrase_index(source,head);''')

def insert(db,e):
    independent=[s for s in e['senses'] if s['role']=='INDEPENDENT' and key(s['headword'])==e['lemmaKey']]
    zh=bool(e['entryLevelTranslations'] or any(s['translationZh'] for s in independent))
    en=bool(e.get('entryDefinitionEn') or any(s['definitionEn'] for s in independent))
    role='INDEPENDENT' if zh or en else 'FORM_NOTE' if any(s['role']=='FORM_NOTE' for s in e['senses']) or e.get('formNotices') or e.get('entryFormDefinitionEn') else 'REFERENCE' if e['references'] else 'DISPLAY'
    db.execute('INSERT INTO entries VALUES (?,?,?,?,?,?,?,?)',(e['sourceId'],e['entryId'],e['lemmaKey'],e['pos'],int(zh),int(en),role,json.dumps(e,ensure_ascii=False)))
    db.executemany('INSERT INTO forms VALUES (?,?,?,?,?)',[(e['sourceId'],f['surface'],f['target'],f['kind'],f['pos']) for f in e['forms']])
    for s in e['senses']:
        if s['role']=='INDEPENDENT' and key(s['headword'])!=e['lemmaKey']:
            db.execute('INSERT INTO phrase_index VALUES (?,?,?,?)',(e['sourceId'],key(s['headword']),e['entryId'],s['senseId']))

def build():
    assert (OUT/'context-reference-freeze.json').exists(),'Freeze independent references first'
    dbpath=LOCAL/'lexical.sqlite'
    if dbpath.exists():raise RuntimeError('Projection exists; use a fresh run directory or explicitly archive it before rebuild')
    db=sqlite3.connect(dbpath); schema(db)
    inventory=[]; stats={}
    for source,folder in [('oald10','OALD10'),('ldoce','LDOCE'),('ecdict','ECDICT')]:
        p=ROOT.parent/'dictionary-data'/folder
        files=[{'file':f.relative_to(p).as_posix(),'bytes':f.stat().st_size,'sha256':file_hash(f)} for f in sorted(p.rglob('*')) if f.is_file()]
        meta=load(p/'index.json') if (p/'index.json').exists() else None
        inventory.append({'sourceId':source,'directory':f'dictionary-data/{folder}','format':'SQLite' if source=='ecdict' else 'Yomitan format 3 (unpacked)','packageMetadata':meta,'versionVerification':'DECLARED_ONLY' if meta else 'UNKNOWN','contentAuthorization':'UNKNOWN','conversionCommit':'UNKNOWN','originVerification':'package self-description only; acquisition chain UNKNOWN','files':files,'bytes':sum(f['bytes'] for f in files)})
        t=time.perf_counter(); count=collections.Counter(); cls=collections.Counter(); unique=set(); sequences=set()
        if source=='ecdict':
            origin=sqlite3.connect((p/'stardict.db').resolve().as_uri()+'?mode=ro',uri=True);origin.row_factory=sqlite3.Row
            count['sourceRows']=origin.execute('SELECT count(*) FROM stardict').fetchone()[0]
            for row in origin.execute('SELECT * FROM stardict'):
                e=project_ecdict(row);insert(db,e);unique.add(e['lemmaKey'])
            origin.close()
        else:
            for bank in sorted(p.glob('term_bank_*.json'),key=lambda f:int(f.stem.split('_')[-1])):
                rows=load(bank);count['sourceRows']+=len(rows)
                for i,row in enumerate(rows):
                    e=project_yomitan(source,row,f'{bank.name}:{i}');insert(db,e)
                    unique.add(e['lemmaKey']);sequences.add(row[6]);cls.update(e['classCounts'])
                    count['senses']+=len(e['senses']);count['emptySenseDisplayNodes']+=sum(s['role']!='INDEPENDENT' for s in e['senses'])
                    count['senseAlignedZh']+=sum(bool(s['translationZh']) for s in e['senses'])
                    count['senseAlignedEn']+=sum(bool(s['definitionEn']) for s in e['senses'])
                    count['pronunciationRows']+=bool(e['pronunciations'])
                db.commit()
        db.commit()
        count['rows']=db.execute('SELECT count(*) FROM entries WHERE source=?',(source,)).fetchone()[0]
        count['independentRows']=db.execute("SELECT count(*) FROM entries WHERE source=? AND role='INDEPENDENT'",(source,)).fetchone()[0]
        count['chineseRows']=db.execute('SELECT sum(zh) FROM entries WHERE source=?',(source,)).fetchone()[0]
        count['englishRows']=db.execute('SELECT sum(en) FROM entries WHERE source=?',(source,)).fetchone()[0]
        count['distinctHeadKeys']=len(unique);count['distinctSequences']=len(sequences) if sequences else None
        count['explicitFormEdges']=db.execute('SELECT count(*) FROM forms WHERE source=?',(source,)).fetchone()[0]
        count['embeddedPhraseSenses']=db.execute('SELECT count(*) FROM phrase_index WHERE source=?',(source,)).fetchone()[0]
        stats[source]={'counts':dict(count),'classCounts':dict(cls),'importSeconds':time.perf_counter()-t}
        print(source,dict(count),flush=True)
    save(OUT/'source-inventory.json',{'sources':inventory,'notice':'Code licenses do not establish rights in dictionary content.'})
    save(OUT/'structure-statistics.json',stats)
    db.close()

if __name__=='__main__':build()
