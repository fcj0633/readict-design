"""Small JSON, hashing and output primitives."""
import hashlib
import json
import math
from pathlib import Path


def canonical(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':'), allow_nan=False)


def digest(value):
    return hashlib.sha256(canonical(value).encode('utf-8')).hexdigest()


def file_hash(path):
    h = hashlib.sha256()
    with Path(path).open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest()


def require(ok, message):
    if not ok:
        raise ValueError(message)


def pairs(items):
    out = {}
    for k, v in items:
        require(k not in out, 'DUPLICATE_JSON_KEY:' + k)
        out[k] = v
    return out


def parse(text):
    value = json.loads(text, object_pairs_hook=pairs,
                       parse_constant=lambda v: require(False, 'NONFINITE:' + v))
    # Escaped surrogate code points must not silently enter text or hashes.
    canonical(value).encode('utf-8')
    return value


def load(path):
    return parse(Path(path).read_text(encoding='utf-8'))


def rows(path):
    with Path(path).open('rb') as stream:
        for n, line in enumerate(stream):
            require(len(line) <= 512 * 1024, f'LINE_BUDGET:{path}:{n}')
            require(line.endswith(b'\n'), f'MISSING_LF:{path}:{n}')
            yield parse(line.decode('utf-8'))


def write(path, value):
    Path(path).write_text(canonical(value) + '\n', encoding='utf-8', newline='\n')


def write_rows(path, values):
    with Path(path).open('w', encoding='utf-8', newline='\n') as stream:
        for value in values:
            stream.write(canonical(value) + '\n')


def new_directory(path, inputs=()):
    out = Path(path).resolve()
    require(all(not out.is_relative_to(Path(p).resolve()) for p in inputs), 'OUTPUT_INSIDE_INPUT')
    require(not out.exists(), 'OUTPUT_ALREADY_EXISTS:' + str(out))
    out.mkdir(parents=True)
    return out


def percentile(values, q):
    ordered = sorted(values)
    return ordered[max(0, math.ceil(len(ordered) * q) - 1)] if ordered else None


def distribution(values):
    values = list(values)
    return {'n': len(values), 'mean': sum(values) / len(values) if values else None,
            'p50': percentile(values, .5), 'p90': percentile(values, .9),
            'p95': percentile(values, .95), 'max': max(values) if values else None}
