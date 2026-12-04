"""Complete inventory metadata; cache the large SQLite profile by original input digest."""
from common import *
import sqlite3

def enrich():
    x=load(OUT/'source-inventory.json');ec=next(s for s in x['sources'] if s['sourceId']=='ecdict');sha=ec['files'][0]['sha256'];path=OUT/'ecdict-field-profile.json'
    existing=load(path) if path.exists() else None
    if not existing or existing.get('sourceSha256',sha)!=sha:
        c=sqlite3.connect((ROOT.parent/'dictionary-data/ECDICT/stardict.db').resolve().as_uri()+'?mode=ro',uri=True)
        fields=['phonetic','definition','translation','pos','exchange','audio','detail'];sql='SELECT count(*),'+','.join("sum(CASE WHEN coalesce("+f+",'')<>'' THEN 1 ELSE 0 END)" for f in fields)+",sum(CASE WHEN translation LIKE '[网络]%' THEN 1 ELSE 0 END) FROM stardict"
        vals=c.execute(sql).fetchone();existing={'rows':vals[0],'nonempty':dict(zip(fields,vals[1:-1])),'networkPrefixedTranslations':vals[-1],'meaning':'field presence and literal source label only; not semantic quality or authorized provenance'}
    existing['sourceSha256']=sha;save(path,existing)
    for s in x['sources']:
        s.update({'upstreamCodeReview':'upstream-lock.json; not proof of package generation commit','dataSourceVerified':'UNKNOWN','contentLicenseVerified':'UNKNOWN','converterDeclared':'v3.3.0 (package self-description)' if s['sourceId']=='oald10' else 'v1.1.0 (package self-description)' if s['sourceId']=='ldoce' else 'UNKNOWN'})
        s['capabilities']={'chineseTranslations':True,'englishDefinitions':True,'posInformation':True,'nativeMorphology':True,'phonetics':True,'packagedAudioResources':False,'phrases':True,'idiomsAndExamples':s['sourceId']!='ecdict','grammarLabels':s['sourceId']!='ecdict','senseLevelAlignment':s['sourceId']!='ecdict','translationProvenance':'PARTIAL markers; not verified source ownership' if s['sourceId']=='oald10' else 'UNKNOWN'}
        s['capabilityLimits']='presence only; audio text/column does not establish actual playable resources; ECDICT POS/definition alignment remains entry-level'
    save(OUT/'source-inventory.json',x)

if __name__=='__main__':enrich()
