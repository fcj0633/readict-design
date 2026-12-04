"""Compile the unchanged Java pipeline against dependencies from a local app build."""
import os
from pathlib import Path
import subprocess
import zipfile
import hashlib
import json
import shutil

ROOT = Path(__file__).resolve().parent

def export(app: Path):
    build = ROOT / '.local/java'
    libs = build / 'lib'
    libs.mkdir(parents=True, exist_ok=True)
    jar = app / 'backend/target/readict-backend-0.0.1-SNAPSHOT.jar'
    if not jar.exists():
        raise RuntimeError('Build the app backend JAR first (mvn -DskipTests package); no database needed')
    with zipfile.ZipFile(jar) as z:
        for name in z.namelist():
            if name.startswith('BOOT-INF/lib/') and name.endswith('.jar'):
                (libs / Path(name).name).write_bytes(z.read(name))
    source = app / 'backend/src/main/java/com/readict/library'
    files = sorted((source / 'infrastructure/epub').glob('*.java')) + [source / 'domain/EpubLimits.java', ROOT / 'java/CorpusExport.java']
    java_home=os.environ.get('JAVA_HOME')
    javac=Path(java_home)/'bin/javac.exe' if java_home else Path(shutil.which('javac') or 'javac')
    java=Path(java_home)/'bin/java.exe' if java_home else Path(shutil.which('java') or 'java')
    cp = str(libs / '*')
    subprocess.run([str(javac), '-encoding', 'UTF-8', '-cp', cp, '-d', str(build), *map(str,files)], check=True)
    subprocess.run([str(java), '-cp', str(build)+os.pathsep+cp, 'CorpusExport', str(ROOT.parent/'epub'), str(ROOT/'.local/corpus')], check=True)
    metadata = {'pipeline':'epub-safe-v1', 'segmentRules':'segment-rules-v1', 'appCommit':subprocess.check_output(['git','-C',str(app),'rev-parse','HEAD'],text=True).strip(),
                'sources': {p.relative_to(app).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest() for p in files if p.is_relative_to(app)},
                'java':subprocess.check_output([str(java),'-version'],stderr=subprocess.STDOUT,text=True).strip()}
    metadata['dependencyBundleSha256']=hashlib.sha256(jar.read_bytes()).hexdigest()
    with zipfile.ZipFile(jar) as z:
        metadata['dependencyJars']=[n.removeprefix('BOOT-INF/lib/') for n in z.namelist() if n.startswith('BOOT-INF/lib/') and n.endswith('.jar')]
    (ROOT/'.local/corpus/pipeline.json').write_text(json.dumps(metadata,ensure_ascii=False,indent=2),encoding='utf-8')

if __name__ == '__main__':
    export(ROOT.parent.parent / 'readict-app')
