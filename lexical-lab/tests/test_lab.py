import json
import sqlite3
from adapters import project_yomitan, project_ecdict, schema, insert,form_notice,notice_only
from common import key, u16len, u16slice, py_index, freeze, load
from evaluation import Lookup, aggregate
from morphology import cache_key, target_tokens
import pytest

def n(cls,content,**kwargs):return {'tag':'div','data':{'class':cls},'content':content,**kwargs}
def row(word,content,pos='noun'):return [word,'',pos,'',10,[{'type':'structured-content','content':content}],1,'']

def test_oald_inline_header_and_translation_provenance():
    root=n('oald-sense',[n('oald-sense-header-numbered',[n('oald-def-num','1 '),n('oald-head-main',[{'tag':'span','content':'a bounded area'}])]),n('oald-chn',['区域',n('oald-translation-source','〔AI翻译〕')]),n('oald-ex-en','This example is not a definition')])
    s=project_yomitan('oald10',row('area',root),'bank:0')['senses'][0]
    assert s['definitionEn']=='a bounded area' and s['translationZh']=='区域'
    assert s['translationSources']==['〔AI翻译〕']

def test_ldoce_nested_senses_and_nearest_pos():
    root=n('ld-entry',[n('ld-pos','verb'),n('ld-sense',[n('ld-def','to act'),n('ld-defcn','行动'),n('ld-sense',[n('ld-def','to leave'),n('ld-defcn','离开')])])])
    e=project_yomitan('ldoce',row('act',root),'bank:1')
    assert [(s['pos'],s['definitionEn'],s['translationZh']) for s in e['senses']]==[('VERB','to act','行动'),('VERB','to leave','离开')]

def test_reference_cannot_become_independent_definition(tmp_path):
    db=sqlite3.connect(tmp_path/'test.db');schema(db)
    e=project_yomitan('oald10',['saw','','non-lemma','v',-10,[['see',['redirect']]],1,''],'b:1');insert(db,e);db.commit();db.close()
    lookup=Lookup(tmp_path/'test.db',lemmas={})
    result=lookup.query('oald10','saw','T1')
    assert result['indexHit'] and result['referenceOnly'] and not result['independent']
    assert lookup.native('oald10','saw')==[]

def test_ecdict_entry_alignment_and_exchange_direction():
    r={'id':1,'word':'write','translation':'v. 写\nn. 写作','definition':'unpaired definition','exchange':'p:wrote/d:written','pos':None,'phonetic':None,'bnc':None,'frq':None,'tag':None,'audio':None}
    e=project_ecdict(r)
    assert e['senses']==[] and e['translationAlignment']=='ENTRY'
    assert {f['surface'] for f in e['forms']}=={'wrote','written'}
    assert all(f['target']=='write' for f in e['forms'])

def test_form_notices_are_not_definitions():
    assert form_notice('write的过去式和过去分词')=='write'
    assert form_notice('the past tense of know')=='know'
    assert form_notice('the past tense of know1')=='know'
    assert form_notice('think 1的过去式和过去分词')=='think'
    assert form_notice('child的复数形式')=='child'
    assert notice_only('it is的缩写, it has的缩写')
    assert not notice_only('it is的缩写, 它是')
    assert form_notice('以前写过的书') is None
    e=project_yomitan('ldoce',row('knew',n('ld-sense',[n('ld-def','past tense of know'),n('ld-defcn','know 的过去式')]),'verb'),'f:0')
    assert e['senses'][0]['role']=='FORM_NOTE' and e['forms'][0]['target']=='know'

def test_exact_identity_and_multiple_lemmas_remain(tmp_path):
    db=sqlite3.connect(tmp_path/'q.db');schema(db)
    for i,(w,pos) in enumerate([('saw','noun'),('see','verb')]):
        insert(db,project_yomitan('ldoce',row(w,n('ld-sense',[n('ld-def','a valid definition'),n('ld-defcn','有效释义')]),pos),str(i)))
    db.commit();db.close()
    lookup=Lookup(tmp_path/'q.db',lemmas={'saw':{'VERB':['see'],'NOUN':['saw']}})
    result=lookup.query('ldoce','saw','T2')
    assert [e['head'] for e in result['entries']]==['saw','see']

def test_offsets_and_target_position():
    import spacy
    text='😀 I saw a saw.';nlp=spacy.blank('en');doc=nlp(text)
    start=text.rindex('saw'); c={'sentence':text,'wordStart':u16len(text[:start]),'wordEnd':u16len(text[:start+3])}
    assert py_index(text,c['wordStart'])==start
    assert u16slice(text,c['wordStart'],c['wordEnd'])=='saw'
    assert target_tokens(doc,c)[0].idx==start
    first=dict(c,wordStart=u16len(text[:text.index('saw')]),wordEnd=u16len(text[:text.index('saw')+3]))
    assert cache_key(c,'m','1')!=cache_key(first,'m','1')
    assert cache_key(c,'m','1')!=cache_key(c,'m','2')
    assert cache_key(c,'m','1','cfg-a')!=cache_key(c,'m','1','cfg-b')

def test_contraction_targets_all_components():
    import spacy
    text="I can't go.";c={'sentence':text,'wordStart':2,'wordEnd':7}
    assert ''.join(t.text for t in target_tokens(spacy.blank('en')(text),c))=="can't"

def test_freeze_rejects_changed_inputs(tmp_path):
    p=tmp_path/'f.json';freeze(p,{'n':1});freeze(p,{'n':1})
    with pytest.raises(RuntimeError):freeze(p,{'n':2})

def test_raw_denominators_include_misses():
    rows=[{'key':'a','indexHit':True,'independent':True,'zh':True,'englishOnly':False,'formOnly':False,'referenceOnly':False,'miss':False,'candidates':[{}]}, {'key':'hard','indexHit':False,'independent':False,'zh':False,'englishOnly':False,'formOnly':False,'referenceOnly':False,'miss':True,'candidates':[{}]}]
    r=aggregate(rows,{'a':9,'hard':1})
    assert r['n']==2 and r['occurrences']==10 and r['zh']['rate']==.5 and r['zh']['weightedRate']==.9

def test_frozen_real_corpus_accounts_for_every_epub():
    from common import OUT,LOCAL
    if not (OUT/'corpus-summary.json').exists():pytest.skip('real corpus not generated')
    summary=load(OUT/'corpus-summary.json');books=load(LOCAL/'corpus/books.json')
    assert len(summary['books'])==len(books)
    assert summary['validBooks']+summary['failedBooks']==len(books)
    contexts=load(LOCAL/'context-freeze.json')
    assert len(contexts)>=300
    assert len({(c['bookId'],c['sentenceHash']) for c in contexts})==len(contexts)
    assert sum(c['split']=='holdout' for c in contexts)==60
    for c in contexts:assert u16slice(c['sentence'],c['wordStart'],c['wordEnd'])==c['surface']
