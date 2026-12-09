import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
LOCAL = ROOT / '.local'
OUT = ROOT.parent / 'validation/implementation/m02/lexical-r02'
CONFIG = json.loads((ROOT/'config.json').read_text(encoding='utf-8'))

def digest(value):
    return hashlib.sha256(value.encode('utf-8')).hexdigest()

def file_hash(path):
    h = hashlib.sha256()
    with Path(path).open('rb') as f:
        for block in iter(lambda:f.read(1024*1024), b''): h.update(block)
    return h.hexdigest()

def load(path):
    return json.loads(Path(path).read_text(encoding='utf-8'))

def save(path, value):
    path = Path(path)
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(json.dumps(value,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')

def freeze(path, value):
    path = Path(path)
    if path.exists():
        if load(path) != value: raise RuntimeError(f'Frozen input changed: {path.name}')
    else: save(path,value)

def key(text):
    return text.lower().replace('’', "'")

def u16len(text):
    return len(text.encode('utf-16-le'))//2

def u16slice(text, start, end):
    return text.encode('utf-16-le')[2*start:2*end].decode('utf-16-le')

def py_index(text, utf16):
    return len(u16slice(text,0,utf16))
