"""Procedural blind review, private exports, and honest partial-review summaries."""
import csv
import json
import re
from collections import Counter, defaultdict
from pathlib import Path
from .common import canonical, digest, distribution, load, require, rows, write, write_rows
from .generator import rng

RATING_FIELDS = ['blindId', 'attemptId', 'displayHeadword', 'optionA', 'optionB', 'optionC', 'optionD',
                 'acceptableOptionLetters', 'readability', 'difficulty', 'notes', 'systemCorrect',
                 'answerTraceable', 'allOptionsTraceable', 'posConsistent', 'allGroupsTraceable',
                 'severityCodes', 'reviewStatus', 'reviewer', 'reviewedAt', 'evidenceNote']
SERIOUS = {'S01_WRONG_ANSWER', 'S02_MULTI_ANSWER', 'S03_NO_ANSWER', 'S04_UNTRACEABLE', 'S05_IDENTITY'}
QUALITY = {'Q01_POS', 'Q02_DUP', 'Q03_READABILITY', 'Q04_CLUE', 'Q05_CONFUSING', 'Q06_GROUP_BUDGET'}


def safe_cell(value):
    value = str(value)
    return "'" + value if value.lstrip().startswith(('=', '+', '-', '@')) else value


def write_csv(path, records, fields):
    with Path(path).open('w', encoding='utf-8-sig', newline='') as stream:
        writer = csv.DictWriter(stream, fieldnames=fields)
        writer.writeheader()
        for record in records:
            writer.writerow({k: safe_cell(record.get(k, '')) for k in fields})


def read_runs(paths):
    attempts, seen = [], set()
    for path in paths:
        meta = load(Path(path) / 'run.json')
        batch = list(rows(Path(path) / 'attempts.jsonl'))
        require(digest(batch) == meta['attemptsHash'], 'RUN_HASH')
        for a in batch:
            require(a['attemptId'] not in seen, 'DUPLICATE_ATTEMPT')
            require(a['configHash'] == meta['configHash'] and a['contentHash'] == meta['contentHash'], 'RUN_BASELINE')
            seen.add(a['attemptId'])
            attempts.append(a)
    require(len({(a['configHash'], a['contentHash']) for a in attempts}) <= 1, 'MIXED_RUN_BASELINES')
    return attempts


def export_review(attempts, out, seed, extra_audit=()):
    generated = [a for a in attempts if a['status'] == 'GENERATED']
    rng(['blind-review', seed]).shuffle(generated)
    questions, ratings = [], []
    for a in generated:
        blind = 'q-' + digest(['blind', seed, a['attemptId']])[:16]
        letters = dict(zip('ABCD', [o['displayZh'] for o in a['options']]))
        correct = 'ABCD'[next(i for i, o in enumerate(a['options']) if o['optionId'] == a['correctOptionId'])]
        questions.append({'blindId': blind, 'headword': a['displayHeadword'], 'options': letters,
                          'correct': correct, 'source': a})
        ratings.append(dict(blindId=blind, attemptId=a['attemptId'], displayHeadword=a['displayHeadword'],
                            **{'option' + k: v for k, v in letters.items()}, reviewStatus='PENDING'))
    write_rows(out / 'questions.jsonl', questions)
    write_csv(out / 'ratings.csv', ratings, RATING_FIELDS)
    write(out / 'blind-map.json', {q['blindId']: q['source']['attemptId'] for q in questions})
    payload = canonical(questions).replace('<', '\\u003c').replace('&', '\\u0026').replace('\u2028', '\\u2028').replace('\u2029', '\\u2029')
    template = Path(__file__).with_name('review.html').read_text(encoding='utf-8')
    (out / 'review.html').write_text(template.replace('__QUESTIONS__', payload), encoding='utf-8')
    rejected = []
    # Prefer examples that were rejected only by B's extra rules, and cover both rules.
    candidates = [(a, r) for a in attempts if a['variant'] == 'B' for r in a['rejections']
                  if set(r['reasons']) & {'CONTAINMENT', 'BIGRAM'}]
    candidates.sort(key=lambda ar: (bool(set(ar[1]['reasons']) - {'CONTAINMENT', 'BIGRAM'}),
                                     ar[0]['attemptId'], ar[1]['lemmaKey']))
    seen = set()
    for rule in ['CONTAINMENT', 'BIGRAM']:
        for a, r in candidates:
            key = (a['sampleId'], r['lemmaKey'])
            if rule in r['reasons'] and key not in seen:
                seen.add(key)
                rejected.append({'attemptId': a['attemptId'], 'target': a['targetOption'],
                                 'targetFullLegalSenses': a['fullLegalSenses'], 'rejected': r,
                                 'humanAssessment': 'PENDING_REVIEW'})
                if sum(rule in x['rejected']['reasons'] for x in rejected) >= 5:
                    break
    for a, r in candidates:
        if len(rejected) >= 10:
            break
        key = (a['sampleId'], r['lemmaKey'])
        if key not in seen:
            seen.add(key)
            rejected.append({'attemptId': a['attemptId'], 'target': a['targetOption'],
                             'targetFullLegalSenses': a['fullLegalSenses'], 'rejected': r,
                             'humanAssessment': 'PENDING_REVIEW'})
    # Preserve rare bigram examples before filling the remaining review slots.
    for example in sorted(extra_audit, key=lambda x: ('BIGRAM' not in x['rejected']['reasons'], x['attemptId'])):
        key = (example['target']['lemmaKey'], example['rejected']['lemmaKey'])
        if key not in seen:
            seen.add(key)
            rejected.append(example)
        if len(rejected) >= 20:
            break
    write_rows(out / 'rejected-review.jsonl', rejected)
    fields = ['attemptId', 'headword', 'candidateLemma', 'candidateZh', 'rules', 'assessment', 'notes', 'reviewer', 'reviewedAt']
    write_csv(out / 'rejected-review.csv', [{'attemptId': x['attemptId'], 'headword': x['target']['headword'],
        'candidateLemma': x['rejected']['lemmaKey'], 'candidateZh': x['rejected']['option']['displayZh'],
        'rules': ';'.join(x['rejected']['reasons']), 'assessment': 'PENDING_REVIEW'} for x in rejected], fields)
    # Rejected candidates are deliberately separate, unblinded source-audit material.
    import html
    (out / 'rejected-review.html').write_text('<!doctype html><meta charset="utf-8"><title>B 拒绝候选审核</title>'
        '<h1>B 拒绝候选审核（不计入生成题合格率）</h1><p>请结合完整目标义项，判断确实冲突、过度过滤或不确定，填写同目录 CSV。</p>' +
        ''.join('<details><summary>' + html.escape(x['target']['headword'] + ' → ' + x['rejected']['lemmaKey']) +
                '</summary><pre style="white-space:pre-wrap">' + html.escape(json.dumps(x, ensure_ascii=False, indent=2)) + '</pre></details>'
                for x in rejected), encoding='utf-8')
    return {'generatedQuestions': len(generated), 'rejectedAuditCandidates': len(rejected),
            'status': 'PENDING_REVIEW', 'blinding': 'UI procedural blinding; answers exist in local file source'}


def read_ratings(path, attempts):
    if not path:
        return {}
    if Path(path).suffix == '.csv':
        with Path(path).open(encoding='utf-8-sig', newline='') as stream:
            ratings = list(csv.DictReader(stream))
    else:
        ratings = list(rows(path))
    by_id = {a['attemptId']: a for a in attempts if a['status'] == 'GENERATED'}
    out = {}
    for r in ratings:
        aid = r.get('attemptId')
        require(aid in by_id and aid not in out, 'UNKNOWN_OR_DUPLICATE_RATING')
        a = by_id[aid]
        require(r.get('reviewStatus') in {'PASS', 'FAIL', 'PENDING'}, 'RATING_STATUS')
        if r['reviewStatus'] != 'PENDING':
            require(bool(r.get('reviewer', '').strip()) and bool(r.get('reviewedAt', '').strip()), 'REVIEWER_REQUIRED')
            require(r.get('acceptableOptionLetters') not in {None, '', 'UNCERTAIN'}, 'INDEPENDENT_JUDGMENT_REQUIRED')
            correct = 'ABCD'[next(i for i, o in enumerate(a['options']) if o['optionId'] == a['correctOptionId'])]
            require(r.get('systemCorrect') == correct, 'RATING_ANSWER_MISMATCH')
            require(re.fullmatch(r'[ABCD]+|NONE', r['acceptableOptionLetters']) is not None, 'RATING_LETTERS')
            require(len(set(r['acceptableOptionLetters'])) == len(r['acceptableOptionLetters']) or
                    r['acceptableOptionLetters'] == 'NONE', 'DUPLICATE_LETTERS')
            codes = set(filter(None, r.get('severityCodes', '').replace(',', ';').split(';')))
            require(codes <= SERIOUS | QUALITY | {'U01_UNCERTAIN'}, 'RATING_CODE')
            require('U01_UNCERTAIN' not in codes, 'UNCERTAIN_MUST_REMAIN_PENDING')
            accepted = set(r['acceptableOptionLetters']) if r['acceptableOptionLetters'] != 'NONE' else set()
            inferred = set()
            if not accepted:
                inferred.add('S03_NO_ANSWER')
            elif correct not in accepted:
                inferred.add('S01_WRONG_ANSWER')
            if accepted - {correct}:
                inferred.add('S02_MULTI_ANSWER')
            require(inferred <= codes, 'MISSING_SERIOUS_CODE')
            if r['reviewStatus'] == 'PASS':
                require(not codes and r['acceptableOptionLetters'] == correct and r.get('readability') == 'GOOD' and
                        all(r.get(k) == 'YES' for k in ['answerTraceable', 'allOptionsTraceable', 'posConsistent', 'allGroupsTraceable']), 'INVALID_PASS')
        out[aid] = r
    # Missing records stay pending; partial reviews never imply a complete review.
    return out


def summarize(attempts, ratings=None):
    ratings = ratings or {}
    groups = defaultdict(list)
    for a in attempts:
        groups[(a['variant'], a['seed'])].append(a)

    def metric(batch):
        generated = [a for a in batch if a['status'] == 'GENERATED']
        review = [ratings.get(a['attemptId'], {'reviewStatus': 'PENDING'}) for a in generated]
        p = sum(r['reviewStatus'] == 'PASS' for r in review)
        u = sum(r['reviewStatus'] == 'PENDING' for r in review)
        reviewed = len(review) - u
        serious = sum(bool(set(r.get('severityCodes', '').replace(',', ';').split(';')) & SERIOUS) for r in review)
        n, g = len(batch), len(generated)
        return {'N': n, 'G': g, 'P': p if reviewed else None, 'S': serious if reviewed else None, 'U': u,
                'reviewedCount': reviewed, 'generationCoverage': g/n if n else None,
                'humanPassRate': p/g if g and reviewed else None, 'effectiveCoverage': p/n if n and reviewed else None,
                'seriousRate': serious/g if g and reviewed else None, 'pendingRate': u/g if g else None,
                'reviewComplete': u == 0 and reviewed == g,
                'statusCounts': dict(Counter(a['status'] for a in batch)),
                'reasons': dict(Counter(a['reason'] for a in batch if a['reason'])),
                'elapsedMs': distribution(a['elapsedMs'] for a in batch),
                'generatedElapsedMs': distribution(a['elapsedMs'] for a in generated),
                'uniqueCandidates': distribution(a['uniqueCandidatesExamined'] for a in batch),
                'candidateVisits': distribution(a['candidateVisits'] for a in batch),
                'candidatePoolSize': distribution(a['candidatePoolSize'] for a in batch),
                'filterPrimary': dict(sum((Counter(a['filterPrimary']) for a in batch), Counter())),
                'filterAll': dict(sum((Counter(a['filterAll']) for a in batch), Counter()))}

    result = {'status': 'PENDING_REVIEW', 'decision': 'NO_FINAL_RECOMMENDATION',
              'groups': {}, 'attemptCount': len(attempts)}
    for (variant, seed), batch in sorted(groups.items()):
        result['groups'][f'{variant}-{seed}'] = dict(metric(batch), strata={s: metric([a for a in batch if a['stratum'] == s])
                                                     for s in sorted({a['stratum'] for a in batch})})
    repeat = defaultdict(list)
    for a in attempts:
        repeat[(a['variant'], a['sampleId'])].append(a)
    result['repeatStability'] = {}
    for variant in ['A', 'B']:
        repeated = [v for (scheme, _), v in repeat.items() if scheme == variant and len(v) > 1]
        result['repeatStability'][variant] = {'repeatedWords': len(repeated),
            'allAttemptsGenerated': sum(all(a['status'] == 'GENERATED' for a in v) for v in repeated),
            'allAttemptsHumanPass': sum(all(ratings.get(a['attemptId'], {}).get('reviewStatus') == 'PASS' for a in v) for v in repeated)
                if repeated and all(a['attemptId'] in ratings and ratings[a['attemptId']]['reviewStatus'] != 'PENDING'
                                    for v in repeated for a in v if a['status'] == 'GENERATED') else None}
    pairs = defaultdict(dict)
    for a in attempts:
        pairs[(a['sampleId'], a['seed'])][a['variant']] = a
    both = [v for v in pairs.values() if set(v) == {'A', 'B'}]
    result['paired'] = {'count': len(both), 'statuses': dict(Counter(v['A']['status'] + '/' + v['B']['status'] for v in both)),
                        'changedOptions': sum(v['A']['options'] != v['B']['options'] for v in both)}
    if all(v['reviewComplete'] for v in result['groups'].values()):
        result['status'] = 'REVIEWED_CANDIDATE_RESULTS'
    return result
