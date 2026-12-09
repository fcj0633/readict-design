"""E1 census and a small source-pointer replay, without re-adapting the dictionary."""
import csv
from collections import Counter, defaultdict
from pathlib import Path
from .common import digest, distribution, file_hash, load, require, write, write_rows
from .generator import readable, rng


def inventory(engine, out):
    b = engine.bundle
    senses = list(b.senses.values())
    by_pos = defaultdict(set)
    for s in senses:
        by_pos[s['pos']].add(b.entries[s['entryId']]['lemmaKey'])
    counts = [len(b.legal_senses(k)) for k in b.by_lemma]
    identity_keys = set(b.forms) | set(b.by_lemma)
    summary = {'datasetId': b.manifest['datasetId'], 'contentHash': b.manifest['contentHash'],
        'datasetVersion': b.manifest['datasetVersion'], 'configHash': digest(engine.config),
        'counts': b.counts, 'lemmaCount': len(b.by_lemma),
        'senseCountPerLemma': distribution(counts),
        'senseBuckets': dict(Counter('1' if n == 1 else '2-5' if n <= 5 else '6-10' if n <= 10 else '11+' for n in counts)),
        'sensePosCounts': dict(Counter(s['pos'] for s in senses)),
        'lemmaPosCounts': {k: len(v) for k, v in by_pos.items()},
        'zhLengthCodepoints': distribution(len(s['zh']) for s in senses),
        'readabilityReasons': dict(Counter(readable(s['zh']) or 'READABLE' for s in senses)),
        'translationSources': dict(Counter(t for s in senses for t in s['translationSources'])),
        'displayOptionCount': len(engine.options),
        'displayGroupCounts': dict(Counter(len(o['groups']) for o in engine.options.values())),
        'displayLength': distribution(o['length'] for o in engine.options.values()),
        'mixedPosOptionCount': sum(len({s['pos'] for s in o['groups']}) > 1 for o in engine.options.values()),
        'compositionReasons': dict(sum((Counter(v) for v in engine.stats.values()), Counter())),
        'candidatePools': {pos: {'lemmaCount': len(pool), 'distinctTextCount': len({engine.options[k]['displayZh'] for k in pool}),
            'lemmaCountWithoutDisplayAmbiguity': sum(not engine.display_ambiguous(k) for k in pool)}
            for pos, pool in engine.pools.items()},
        'ambiguousTrustedSurfaceCount': sum(len(b.trusted_lemmas(k)) > 1 for k in identity_keys),
        'displayAmbiguousLemmaCount': sum(engine.display_ambiguous(k) for k in b.by_lemma),
        'navigationOnlySurfaceCount': sum(not b.trusted_lemmas(k) and any(f['relation'] == 'NAVIGATION' for f in fs)
                                          for k, fs in b.forms.items())}
    write(out / 'inventory-summary.json', summary)
    write_rows(out / 'inventory-details.jsonl', [{'lemmaKey': k, 'stats': engine.stats[k],
                'option': engine.options.get(k)} for k in sorted(b.by_lemma)])
    audit = sorted(senses, key=lambda s: s['senseId'])
    rng(['material-review', engine.config['devSamplingSeed']]).shuffle(audit)
    write_rows(out / 'material-review.jsonl', [dict(b.group(s), humanReview='PENDING_REVIEW') for s in audit[:20]])
    return summary


def pointer(root, path):
    for part in path.strip('/').split('/'):
        part = part.replace('~1', '/').replace('~0', '~')
        root = root[int(part)] if isinstance(root, list) else root[part]
    return root


def source_replay(bundle, audit, source, out):
    records = []
    by_bank = defaultdict(list)
    for s in audit:
        by_bank[s['sourceLocator']['bank']].append(s)
    for name, group in sorted(by_bank.items()):
        path = Path(source) / name
        if not path.is_file():
            records.extend({'senseId': s['senseId'], 'status': 'SOURCE_REPLAY_NOT_AVAILABLE'} for s in group)
            continue
        expected = next(f for f in bundle.manifest['source']['files'] if f['name'] == name)
        require(file_hash(path) == expected['sha256'], 'SOURCE_BANK_HASH:' + name)
        bank = load(path)
        for s in group:
            loc = s['sourceLocator']
            row = bank[loc['row']]
            require(digest(row) == loc['recordHash'] and row[6] == loc['sequence'], 'SOURCE_ROW_HASH')
            root = {'definitions': row[5]}
            owner, sense = pointer(root, loc['ownerPath']), pointer(root, loc['sensePath'])
            require(isinstance(owner, dict) and isinstance(sense, dict) and
                    loc['sensePath'].startswith(loc['ownerPath'] + '/'), 'SOURCE_POINTER')
            records.append({'senseId': s['senseId'], 'sourceLocator': loc,
                            'sourceNodeHash': digest(sense), 'status': 'POINTER_AND_ROW_HASH_VERIFIED',
                            'humanSemanticMapping': 'PENDING_REVIEW'})
        del bank
    write_rows(out / 'source-replay.jsonl', records)
    with (out / 'material-review.csv').open('w', encoding='utf-8-sig', newline='') as stream:
        writer = csv.writer(stream)
        writer.writerow(['senseId', 'bank', 'row', 'sensePath', 'programCheck', 'humanSemanticMapping'])
        for r in records:
            loc = r.get('sourceLocator', {})
            writer.writerow([r['senseId'], loc.get('bank'), loc.get('row'), loc.get('sensePath'), r['status'], 'PENDING_REVIEW'])
    return records


def rule_audit(engine, out):
    """Separate diagnostic sweep, never added to attempts or coverage denominators.

    Ordinary generation stops after finding three distractors and may expose fewer
    than ten rejected candidates. This frozen sweep collects extra review material.
    """
    from .generator import conflict
    examples, counts, examined = [], Counter(), 0
    for lemma in ['lie', 'run', 'charge', 'go']:
        if lemma not in engine.options:
            continue
        target = engine.options[lemma]
        order = list(engine.pools[target['anchorPos']])
        rng(['independent-rejection-audit', engine.config['reviewSeed'], lemma]).shuffle(order)
        for candidate in order[:1000]:
            if candidate == lemma or candidate in engine.bundle.related.get(lemma, set()) or engine.display_ambiguous(candidate):
                continue
            examined += 1
            reasons = conflict(engine.display_keys[candidate], engine.full_keys[lemma], 'B', engine.config)
            extras = reasons & {'CONTAINMENT', 'BIGRAM'}
            if extras:
                counts.update(extras)
                examples.append({'attemptId': 'audit-' + digest([lemma, candidate, engine.config]),
                    'scope': 'INDEPENDENT_RULE_SWEEP_NOT_GENERATION', 'target': target,
                    'targetFullLegalSenses': [engine.bundle.group(s) for s in engine.bundle.legal_senses(lemma)],
                    'rejected': {'lemmaKey': candidate, 'reasons': sorted(reasons), 'option': engine.options[candidate]},
                    'humanAssessment': 'PENDING_REVIEW'})
            if len(examples) >= 10 and counts['CONTAINMENT'] >= 5 and counts['BIGRAM'] >= 5:
                break
        if len(examples) >= 10 and counts['CONTAINMENT'] >= 5 and counts['BIGRAM'] >= 5:
            break
    write_rows(out / 'rule-audit.jsonl', examples)
    write(out / 'rule-audit-summary.json', {'configHash': digest(engine.config),
        'contentHash': engine.bundle.manifest['contentHash'], 'scope': 'INDEPENDENT_RULE_SWEEP_NOT_GENERATION',
        'targets': ['lie', 'run', 'charge', 'go'], 'limitPerTarget': 1000, 'examined': examined,
        'examples': len(examples), 'ruleCounts': dict(sorted(counts.items())), 'sha256': digest(examples), 'reviewStatus': 'PENDING_REVIEW'})
