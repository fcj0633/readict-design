"""Freeze targets using metadata only, before looking at generated questions."""
import random
from collections import Counter
from .common import digest, require, write, write_rows
from .generator import comparison_keys, readable

STRATA = ['noun', 'verb', 'adjective-adverb', 'polysemous', 'difficult']


def tags_for(engine, lemma):
    senses = engine.bundle.legal_senses(lemma)
    tags = []
    if any(s['pos'] == 'unknown' for s in senses):
        tags.append('unknown')
    if any(len(s['zh']) > engine.config['maxOptionLength'] for s in senses):
        tags.append('long')
    keys = [comparison_keys(s['zh'], engine.config) for s in senses]
    if any(a & b for i, a in enumerate(keys) for b in keys[:i]):
        tags.append('overlapping-groups')
    if engine.display_ambiguous(lemma):
        tags.append('ambiguous')
    option = engine.options.get(lemma)
    if not option or option['anchorPos'] == 'unknown' or len(engine.pools[option['anchorPos']]) < 20:
        tags.append('small-pool')
    return tags


def freeze(engine, out):
    lemmas = sorted(engine.bundle.by_lemma)
    tags = {k: tags_for(engine, k) for k in lemmas}
    used, batches = set(), {}
    for split, per_layer, seed_key in [('dev', 4, 'devSamplingSeed'), ('eval', 20, 'evalSamplingSeed')]:
        randomizer = random.Random(engine.config[seed_key])
        chosen = {}

        def take(pool, n):
            available = sorted(set(pool) - used)
            randomizer.shuffle(available)
            require(len(available) >= n, f'SAMPLING_POOL_SHORT:{split}:{n}:{len(available)}')
            selected = available[:n]
            used.update(selected)
            return selected

        # Round-robin difficult phenomena avoids letting the largest bucket dominate.
        buckets = {}
        for tag in ['unknown', 'long', 'overlapping-groups', 'ambiguous', 'small-pool']:
            buckets[tag] = sorted(k for k in lemmas if tag in tags[k] and k not in used)
            randomizer.shuffle(buckets[tag])
        difficult = []
        while len(difficult) < per_layer:
            previous = len(difficult)
            for pool in buckets.values():
                while pool and pool[-1] in used:
                    pool.pop()
                if pool and len(difficult) < per_layer:
                    key = pool.pop()
                    used.add(key)
                    difficult.append(key)
            require(len(difficult) > previous, 'DIFFICULT_POOL_SHORT')
        chosen['difficult'] = difficult
        chosen['polysemous'] = take([k for k in lemmas if len(engine.bundle.by_lemma[k]) > 1 or
            len({s['pos'] for s in engine.bundle.legal_senses(k)}) > 1 or
            len(engine.bundle.legal_senses(k)) >= 6], per_layer)
        for pos in ['noun', 'verb']:
            chosen[pos] = take([k for k in lemmas if len(engine.bundle.legal_senses(k)) <= 5 and
                               any(s['pos'] == pos for s in engine.bundle.legal_senses(k))], per_layer)
        chosen['adjective-adverb'] = []
        for pos in ['adjective', 'adverb']:
            chosen['adjective-adverb'] += take([k for k in lemmas if len(engine.bundle.legal_senses(k)) <= 5 and
                any(s['pos'] == pos for s in engine.bundle.legal_senses(k))], per_layer // 2)
        samples = []
        for stratum in STRATA:
            for n, lemma in enumerate(chosen[stratum]):
                samples.append({'sampleId': f'{split}-{stratum}-{n+1:02}', 'split': split, 'stratum': stratum,
                                'lemmaKey': lemma, 'datasetId': engine.bundle.manifest['datasetId'],
                                'sourceKind': 'bundle', 'tags': tags[lemma]})
        batches[split] = samples
        write_rows(out / (split + '.jsonl'), samples)
    repeat = []
    randomizer = random.Random(engine.config['repeatSamplingSeed'])
    for stratum in STRATA:
        pool = [s for s in batches['eval'] if s['stratum'] == stratum]
        randomizer.shuffle(pool)
        repeat.extend(pool[:6])
    write_rows(out / 'repeat.jsonl', repeat)
    batches['repeat'] = repeat
    summary = {'method': 'metadata-only; difficult round-robin, polysemous, noun, verb, adjective/adverb; no generated outputs',
               'strata': STRATA, 'configHash': digest(engine.config), 'datasetId': engine.bundle.manifest['datasetId'],
               'samples': {k: {'count': len(v), 'sha256': digest(v),
                               'strata': dict(Counter(s['stratum'] for s in v)),
                               'tagCounts': dict(Counter(t for s in v for t in s['tags']))} for k, v in batches.items()}}
    write(out / 'freeze-summary.json', summary)
    # No definitions; stable identities allow reconstructing the frozen set locally.
    write_rows(out / 'sample-identities.jsonl', [dict(s, senseIds=[x['senseId'] for x in engine.bundle.legal_senses(s['lemmaKey'])])
                                              for split in ['dev', 'eval'] for s in batches[split]])
    return summary


def probes(engine):
    samples = [{'sampleId': 'probe-' + word, 'surface': word, 'sourceKind': 'surface'}
               for word in ['saw', 'lie', 'run', 'charge', 'okay', 'went', 'zzqvnotawordzzqv']]
    lemma = next(iter(sorted(engine.bundle.by_lemma)))
    samples.append({'sampleId': 'probe-bad-favorite', 'sourceKind': 'simulated-favorite',
                    'lemmaKey': lemma, 'entryKey': 'missing', 'senseId': 'missing'})
    for word in ['saw', 'run', 'lie']:
        if word in engine.bundle.by_lemma:
            sense = engine.bundle.legal_senses(word)[-1]
            samples.append({'sampleId': 'probe-favorite-' + word, 'sourceKind': 'simulated-favorite',
                'lemmaKey': word, 'datasetId': engine.bundle.manifest['datasetId'],
                'entryKey': engine.bundle.entries[sense['entryId']]['entryKey'],
                'senseId': sense['senseId'], 'senseKey': sense['senseKey']})
    for code, pred in [('unknown', lambda ss: all(s['pos'] == 'unknown' for s in ss)),
                       ('unreadable', lambda ss: not any(not readable(s['zh']) for s in ss))]:
        match = next((k for k in sorted(engine.bundle.by_lemma) if pred(engine.bundle.legal_senses(k))), None)
        if match:
            samples.append({'sampleId': 'probe-' + code, 'lemmaKey': match, 'sourceKind': 'bundle'})
    return samples
