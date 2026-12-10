"""Shared original-sense composition and bounded A/B candidate selection."""
import math
import random
import re
import time
import unicodedata
from collections import Counter, defaultdict
from .common import digest, require


def han(c):
    return '\u3400' <= c <= '\u9fff' or '\U00020000' <= c <= '\U000323af' or '\uf900' <= c <= '\ufaff'


def normalized(text):
    return ' '.join(unicodedata.normalize('NFKC', text).casefold().split())


def readable(text):
    if not text.strip():
        return 'EMPTY'
    if not any(han(c) for c in text):
        return 'NO_HAN'
    if re.search(r'<\s*/?\s*[a-zA-Z][^>]*>', text):
        return 'HTML'
    if any(unicodedata.category(c) in {'Cc', 'Cf', 'Cs'} or c in '\u2028\u2029' for c in text):
        return 'CONTROL_OR_NEWLINE'
    return None


def comparison_keys(text, config):
    text = normalized(text)
    separators = config['comparisonSeparators']
    compact = lambda s: ''.join(c for c in s if not c.isspace() and c not in separators)
    keys = {compact(text)}
    stack, segment = [], []
    opening = {p[0]: p[1] for p in config['brackets']}
    for c in text:
        if c in opening:
            stack.append(opening[c])
        elif stack and c == stack[-1]:
            stack.pop()
        if c in separators and not stack:
            keys.add(compact(''.join(segment)))
            segment = []
        else:
            segment.append(c)
    keys.add(compact(''.join(segment)))
    return keys - {''}


def conflict(left, right, variant, config):
    reasons = set()
    if left & right:
        reasons.add('EXACT_TEXT')
    if variant == 'B':
        for a in left:
            for b in right:
                short = min((a, b), key=len)
                if sum(han(c) for c in short) >= config['minContainHan'] and (a in b or b in a):
                    reasons.add('CONTAINMENT')
                if min(len(a), len(b)) >= config['bigramMinLength']:
                    x = {a[i:i+2] for i in range(len(a)-1)}
                    y = {b[i:i+2] for i in range(len(b)-1)}
                    if len(x & y) / len(x | y) >= config['jaccardThreshold']:
                        reasons.add('BIGRAM')
    return reasons


def rng(parts):
    return random.Random(int(digest(parts)[:16], 16))


class Generator:
    def __init__(self, bundle, config):
        self.bundle, self.config = bundle, config
        self.options, self.stats, self.full_keys, self.display_keys = {}, {}, {}, {}
        self.pools = defaultdict(list)
        for lemma in sorted(bundle.by_lemma):
            senses = bundle.legal_senses(lemma)
            self.full_keys[lemma] = set().union(*(comparison_keys(s['zh'], config) for s in senses))
            option, stats = self.compose(lemma, senses)
            self.stats[lemma] = stats
            if option:
                self.options[lemma] = option
                self.display_keys[lemma] = set().union(*(comparison_keys(s['zh'], config) for s in option['groups']))
                if option['anchorPos'] != 'unknown':
                    self.pools[option['anchorPos']].append(lemma)

    def compose(self, lemma, senses):
        groups, seen = [], set()
        stats = Counter()
        length = 0
        for sense in senses:
            reason = readable(sense['zh'])
            if reason:
                stats[reason] += 1
                continue
            key = normalized(sense['zh'])
            if key in seen:
                stats['DUPLICATE'] += 1
                continue
            seen.add(key)
            stats['readableGroups'] += 1
            addition = len(sense['zh']) + (len(self.config['separator']) if groups else 0)
            if length + addition > self.config['maxOptionLength']:
                stats['BUDGET'] += 1
                continue
            groups.append(self.bundle.group(sense))
            length += addition
        stats['displayGroups'] = len(groups)
        if not groups:
            return None, dict(stats)
        ids = [s['senseId'] for s in groups]
        entry = self.bundle.by_lemma[lemma][0]
        option = {'optionId': digest([self.bundle.manifest['datasetId'], lemma, ids]),
                  'lemmaKey': lemma, 'headword': entry['headword'], 'displaySenseIds': ids,
                  'displayZh': self.config['separator'].join(s['zh'] for s in groups),
                  'anchorPos': next((s['pos'] for s in groups if s['pos'] != 'unknown'), 'unknown'),
                  'length': length, 'groups': groups}
        return option, dict(stats)

    def display_ambiguous(self, lemma):
        # Formal package keys already use the application normalization version.
        # Check every real headword key, not an independently normalized spelling.
        return bool(self.bundle.trusted_lemmas(lemma) - {lemma})

    def candidate_order(self, sample_id, lemma, seed):
        pos = self.options[lemma]['anchorPos']
        pool = list(self.options) if pos == 'unknown' and self.config.get('unknownPosGeneralPool', False) else list(self.pools[pos])
        rng([sample_id, seed, self.bundle.manifest['datasetVersion']]).shuffle(pool)
        return pool

    def generate(self, sample, variant, seed):
        started = time.perf_counter()
        require(variant in {'A', 'B'}, 'VARIANT')
        result = {'sampleId': sample['sampleId'], 'stratum': sample.get('stratum', 'probe'),
                  'split': sample.get('split', 'probe'), 'variant': variant, 'seed': seed,
                  'attemptId': digest([sample['sampleId'], variant, seed, self.config]),
                  'datasetId': self.bundle.manifest['datasetId'], 'contentHash': self.bundle.manifest['contentHash'],
                  'configHash': digest(self.config), 'status': 'BLOCKED_MATERIAL', 'reason': None,
                  'options': [], 'correctOptionId': None, 'candidatePoolSize': 0,
                  'candidateVisits': 0, 'uniqueCandidatesExamined': 0,
                  'filterPrimary': {}, 'filterAll': {}, 'rejections': [], 'passes': [],
                  'semanticStatus': 'NOT_EVALUATED'}

        def finish(status, reason):
            result['status'], result['reason'] = status, reason
            result['elapsedMs'] = (time.perf_counter() - started) * 1000
            return result

        lemma, error = self.bundle.resolve(sample)
        result['lemmaKey'] = lemma
        if error:
            return finish('BLOCKED_MATERIAL', error)
        result['fullLegalSenses'] = [self.bundle.group(s) for s in self.bundle.legal_senses(lemma)]
        correct = self.options.get(lemma)
        if not correct:
            # Long but reliable groups remain usable on an unrestricted recall answer page.
            reliable = any(not readable(s['zh']) for s in self.bundle.legal_senses(lemma))
            return finish('FALLBACK_RECALL' if reliable else 'BLOCKED_MATERIAL',
                          'NO_GROUP_WITHIN_BUDGET' if reliable else 'NO_READABLE_MEANING')
        result['displayHeadword'] = correct['headword']
        result['targetOption'] = correct
        if self.display_ambiguous(lemma):
            return finish('FALLBACK_RECALL', 'DISPLAY_AMBIGUOUS')
        result['candidateMode'] = 'POS_UNKNOWN_POOL' if correct['anchorPos'] == 'unknown' else 'SAME_POS'
        if correct['anchorPos'] == 'unknown' and not self.config.get('unknownPosGeneralPool', False):
            return finish('FALLBACK_RECALL', 'POS_UNKNOWN')
        order = self.candidate_order(sample['sampleId'], lemma, seed)
        result['candidateOrderHash'] = digest(order)
        result['candidatePoolSize'] = len(order)
        visited, primary, all_reasons = set(), Counter(), Counter()
        chosen = []
        for pass_no, (limit, window) in enumerate([
            (self.config['strictCandidateLimit'], max(4, math.ceil(correct['length'] * .5))),
            (self.config['totalUniqueLimit'], max(8, correct['length']))]):
            chosen = []
            visits = 0
            for candidate in order[:limit]:
                visits += 1
                result['candidateVisits'] += 1
                visited.add(candidate)
                option = self.options[candidate]
                reasons = set()
                if candidate == lemma or candidate in self.bundle.related.get(lemma, set()):
                    reasons.add('IDENTITY')
                if self.display_ambiguous(candidate):
                    reasons.add('DISPLAY_AMBIGUOUS')
                if abs(option['length'] - correct['length']) > window:
                    reasons.add('LENGTH_WINDOW')
                text_reasons = conflict(self.display_keys[candidate], self.full_keys[lemma], variant, self.config)
                for selected in chosen:
                    text_reasons |= conflict(self.display_keys[candidate], self.display_keys[selected], variant, self.config)
                reasons |= text_reasons
                if reasons:
                    priority = ['IDENTITY', 'DISPLAY_AMBIGUOUS', 'LENGTH_WINDOW', 'EXACT_TEXT', 'CONTAINMENT', 'BIGRAM']
                    primary[next(r for r in priority if r in reasons)] += 1
                    all_reasons.update(reasons)
                    result['rejections'].append({'lemmaKey': candidate, 'pass': pass_no + 1,
                                                 'reasons': sorted(reasons), 'option': option})
                    continue
                chosen.append(candidate)
                if len(chosen) == 3:
                    break
            result['passes'].append({'pass': pass_no + 1, 'visits': visits, 'selected': list(chosen),
                                     'lengthWindow': window})
            if len(chosen) == 3:
                break
        result['uniqueCandidatesExamined'] = len(visited)
        # Counter.update(set) otherwise leaks randomized hash order into JSON bytes.
        result['filterPrimary'] = dict(sorted(primary.items()))
        result['filterAll'] = dict(sorted(all_reasons.items()))
        if len(chosen) < 3:
            return finish('FALLBACK_RECALL', 'POOL_EXHAUSTED' if len(order) <= self.config['totalUniqueLimit'] else 'BUDGET_EXHAUSTED')
        result['correctOptionId'] = correct['optionId']
        result['options'] = [correct] + [self.options[k] for k in chosen]
        rng([sample['sampleId'], seed, self.bundle.manifest['datasetVersion'], 'option-order']).shuffle(result['options'])
        try:
            self.validate_question(result)
        except ValueError as exc:
            result['reasonDetail'] = str(exc)
            return finish('FINAL_CHECK_FAILED', 'FINAL_CHECK_FAILED')
        return finish('GENERATED', None)

    def validate_question(self, result):
        options, lemma = result['options'], result['lemmaKey']
        require(len(options) == 4 and len({o['lemmaKey'] for o in options}) == 4, 'FOUR_DISTINCT_LEMMAS')
        require(sum(o['optionId'] == result['correctOptionId'] for o in options) == 1, 'ONE_CORRECT_ID')
        require(len({o['displayZh'] for o in options}) == 4, 'DUPLICATE_TEXT')
        correct = self.options[lemma]
        selected = []
        for option in options:
            key = option['lemmaKey']
            require(option == self.options[key], 'ALTERED_OPTION')
            require(option['length'] <= self.config['maxOptionLength'], 'BUDGET')
            if not (correct['anchorPos'] == 'unknown' and self.config.get('unknownPosGeneralPool', False)):
                require(option['anchorPos'] == correct['anchorPos'], 'POS')
            require(all(self.bundle.entries[s['entryId']]['lemmaKey'] == key and
                        self.bundle.senses[s['senseId']]['zh'] == s['zh'] for s in option['groups']), 'SOURCE_GROUP')
            if key == lemma:
                require(option['optionId'] == result['correctOptionId'], 'CORRECT_IDENTITY')
                continue
            require(key not in self.bundle.related.get(lemma, set()) and not self.display_ambiguous(key), 'DISTRACTOR_IDENTITY')
            require(not conflict(self.display_keys[key], self.full_keys[lemma], result['variant'], self.config), 'TARGET_CONFLICT')
            for other in selected:
                require(not conflict(self.display_keys[key], self.display_keys[other], result['variant'], self.config), 'PAIR_CONFLICT')
            selected.append(key)
