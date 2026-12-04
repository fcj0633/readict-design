"""Record exact inspected source revisions; link evidence to immutable GitHub URLs."""
import subprocess
from common import *

PROJECTS={
 'OALD10-Yomitan-Converter':('shoujocyber/OALD10-Yomitan-Converter','AGPL-3.0',['main.py','tests/test_converter.py','tools/package_audit.py']),
 'LDOCE5pp-EnCn-for-Yomitan':('zitons/LDOCE5pp-EnCn-for-Yomitan','GPL-3.0',['converter/ldoce2yomitan.py','converter/audit2_schema.py','converter/audit4_structure.py','converter/regress_alignment.py']),
 'ECDICT':('skywind3000/ECDICT','MIT (repository; local DB origin unverified)',['stardict.py','README.md','LICENSE']),
 'yomitan':('yomidevs/yomitan','GPL-3.0-or-later',['ext/data/schemas/dictionary-term-bank-v3-schema.json','ext/js/language/en/english-transforms.js','test/language/english-transforms.test.js','test/language/english-translator-pos-filter.test.js']),
 'isdict-commons':('simp-lee/isdict-commons','MIT',['model/entry.go','model/content.go','migration/migrate_test.go']),
 'LemmInflect':('bjascob/LemmInflect','MIT (resource provenance separately documented upstream)',['lemminflect/core/Lemmatizer.py','lemminflect/__init__.py','tests/auto/LemmatizerTests.py','docs/test_dev.md','setup.py']),
 'spaCy':('explosion/spaCy','MIT',['spacy/pipeline/lemmatizer.py','spacy/tests/pipeline/test_lemmatizer.py','spacy/tests/tokenizer/test_tokenizer.py'])
}

def main():
    projects=[]
    for name,(repo,license,paths) in PROJECTS.items():
        p=LOCAL/'upstream'/name
        commit=subprocess.check_output(['git','-C',str(p),'rev-parse','HEAD'],text=True).strip()
        date=subprocess.check_output(['git','-C',str(p),'show','-s','--format=%cI','HEAD'],text=True).strip()
        evidence=[]
        for rel in paths:
            if not (p/rel).is_file():raise RuntimeError(f'Missing reviewed source {name}/{rel}')
            evidence.append({'path':rel,'sha256':file_hash(p/rel),'url':f'https://github.com/{repo}/blob/{commit}/{rel}'})
        projects.append({'name':name,'repository':f'https://github.com/{repo}','commit':commit,'commitDate':date,'codeLicense':license,'contentAuthorization':'not established by code license','reviewedFiles':evidence})
    save(OUT/'upstream-lock.json',{'projects':projects,'policy':'review source snapshots, runtime distributions separately pinned; converter commit producing local packages remains UNKNOWN'})
    print('Locked',len(projects),'reviewed projects')

if __name__=='__main__':main()
