"""Independent result checks for A. Does not call Generator or its text helpers.

This checks source/structure/rules, never linguistic equivalence or translation.
"""
import re
import random
import math
import unicodedata
from collections import Counter
from .common import digest, distribution, require


def clean(text):
    return ' '.join(unicodedata.normalize('NFKC', text).casefold().split())


def usable(text):
    return bool(text.strip() and any(0x3400 <= ord(c) <= 0x9fff or 0x20000 <= ord(c) <= 0x323af or
                                    0xf900 <= ord(c) <= 0xfaff for c in text) and
                not re.search(r'<\s*/?\s*[a-zA-Z][^>]*>', text) and
                not any(unicodedata.category(c) in ('Cc', 'Cf', 'Cs') or c in '\u2028\u2029' for c in text))


def keys(text, config):
    """Independently build full + outside-bracket segment keys."""
    text = clean(text)
    separators = set(config['comparisonSeparators'])
    opened = {pair[0]: pair[1] for pair in config['brackets']}
    closing, cuts = [], [0]
    pieces = []
    for i, char in enumerate(text):
        if char in opened:
            closing.append(opened[char])
        elif closing and char == closing[-1]:
            closing.pop()
        if char in separators and not closing:
            pieces.append(text[cuts[-1]:i])
            cuts.append(i + 1)
    pieces.extend([text[cuts[-1]:], text])
    result = {''.join(c for c in piece if c not in separators and not c.isspace()) for piece in pieces}
    return result - {''}


class Checker:
    def __init__(self, bundle, config):
        self.bundle, self.config = bundle, config
        self.compositions, self.full, self.display = {}, {}, {}
        # Read raw forms rather than trusting Generator's related-identity index.
        self.edges = set()
        for surface, forms in bundle.forms.items():
            for form in forms:
                if form['relation'] == 'INFLECTION' and form['identityConfirmed'] is True:
                    target = bundle.entries[form['entryId']]['lemmaKey']
                    self.edges.add((surface, target))
                    self.edges.add((target, surface))

    def senses(self, lemma):
        entries = sorted(self.bundle.by_lemma.get(lemma, []), key=lambda e:
                         (e['sourceOrdinal'], e['sectionOrder'], e['componentOrder'], e['entryId']))
        return [s for e in entries for s in sorted(self.bundle.by_entry[e['entryId']],
                                                  key=lambda s: (s['providerOrder'], s['senseId']))]

    def ambiguous(self, lemma):
        return any(f['relation'] == 'INFLECTION' and f['identityConfirmed'] is True and
                   self.bundle.entries[f['entryId']]['lemmaKey'] != lemma for f in self.bundle.forms.get(lemma, []))

    def compose(self, lemma):
        if lemma not in self.compositions:
            selected, seen, length = [], set(), 0
            for s in self.senses(lemma):
                if not usable(s['zh']):
                    continue
                normalized = clean(s['zh'])
                if normalized in seen:
                    continue
                seen.add(normalized)
                size = len(s['zh']) + (len(self.config['separator']) if selected else 0)
                if length + size <= self.config['maxOptionLength']:
                    selected.append(s)
                    length += size
            self.compositions[lemma] = selected
        return self.compositions[lemma]

    def text_keys(self, lemma, full=False):
        cache = self.full if full else self.display
        if lemma not in cache:
            cache[lemma] = set().union(*(keys(s['zh'], self.config) for s in
                                        (self.senses(lemma) if full else self.compose(lemma))))
        return cache[lemma]

    def check(self, a, sample=None):
        try:
            if sample is not None:
                require(a['sampleId'] == sample['sampleId'] and a['lemmaKey'] == sample['lemmaKey'], 'FROZEN_TARGET')
            self._check(a)
            return {'attemptId': a['attemptId'], 'status': 'PASS', 'generated': a['status'] == 'GENERATED'}
        except (ValueError, KeyError, TypeError, IndexError) as exc:
            return {'attemptId': a.get('attemptId'), 'status': 'FAIL', 'error': str(exc),
                    'generated': a.get('status') == 'GENERATED'}

    def _check(self, a):
        require(a['configHash'] == digest(self.config) and a['contentHash'] == self.bundle.manifest['contentHash'] and
                a['datasetId'] == self.bundle.manifest['datasetId'], 'BASELINE')
        require(a['variant'] == 'A', 'CHECKER_ONLY_SUPPORTS_A')
        lemma = a['lemmaKey']
        require(lemma in self.bundle.by_lemma, 'TARGET_IDENTITY')
        target = self.compose(lemma)
        target_pos = next((s['pos'] for s in target if s['pos'] != 'unknown'), 'unknown')
        if not target:
            expected = 'NO_GROUP_WITHIN_BUDGET' if any(usable(s['zh']) for s in self.senses(lemma)) else 'NO_READABLE_MEANING'
        elif self.ambiguous(lemma):
            expected = 'DISPLAY_AMBIGUOUS'
        elif target_pos == 'unknown' and not self.config.get('unknownPosGeneralPool', False):
            expected = 'POS_UNKNOWN'
        else:
            expected = None
        require(a['uniqueCandidatesExamined'] <= self.config['totalUniqueLimit'] and
                a['candidateVisits'] <= self.config['totalUniqueLimit'] + self.config['strictCandidateLimit'], 'SEARCH_BUDGET')
        if a['status'] != 'GENERATED':
            if expected:
                status = 'BLOCKED_MATERIAL' if expected == 'NO_READABLE_MEANING' else 'FALLBACK_RECALL'
                require(a['status'] == status and a['reason'] == expected and not a['options'], 'FALLBACK')
            else:
                count, pool_size = self.replay_search(a)
                reason = 'POOL_EXHAUSTED' if pool_size <= self.config['totalUniqueLimit'] else 'BUDGET_EXHAUSTED'
                require(a['status'] == 'FALLBACK_RECALL' and a['reason'] == reason and count < 3 and not a['options'], 'SEARCH_FALLBACK')
            return
        require(expected is None and a['reason'] is None, 'ILLEGAL_GENERATION')
        require(a['displayHeadword'] == self.bundle.by_lemma[lemma][0]['headword'], 'DISPLAY_IDENTITY')
        options = a['options']
        require(len(options) == 4 and len({o['lemmaKey'] for o in options}) == 4, 'FOUR_LEMMAS')
        require(len({o['optionId'] for o in options}) == 4 and len({o['displayZh'] for o in options}) == 4, 'UNIQUE_OPTIONS')
        require(sum(o['optionId'] == a['correctOptionId'] for o in options) == 1, 'ONE_SYSTEM_CORRECT')
        require(a['targetOption'] == next(o for o in options if o['optionId'] == a['correctOptionId']), 'TARGET_METADATA')
        mode = 'POS_UNKNOWN_POOL' if target_pos == 'unknown' else 'SAME_POS'
        require(a.get('candidateMode','SAME_POS') == mode, 'MODE')
        other_keys = []
        for o in options:
            key = o['lemmaKey']
            expected_groups = self.compose(key)
            ids = [s['senseId'] for s in expected_groups]
            require(ids and o['displaySenseIds'] == ids and [s['senseId'] for s in o['groups']] == ids, 'COMPOSITION')
            require(o['optionId'] == digest([self.bundle.manifest['datasetId'], key, ids]), 'OPTION_ID')
            require(o['headword'] == self.bundle.by_lemma[key][0]['headword'], 'HEADWORD')
            require(o['displayZh'] == self.config['separator'].join(s['zh'] for s in expected_groups) and
                    o['length'] == len(o['displayZh']) <= self.config['maxOptionLength'], 'EXACT_TEXT_AND_BUDGET')
            pos = next((s['pos'] for s in expected_groups if s['pos'] != 'unknown'), 'unknown')
            require(o['anchorPos'] == pos, 'ANCHOR')
            if mode == 'SAME_POS':
                require(pos == target_pos, 'POS_MATCH')
            for group, source in zip(o['groups'], expected_groups):
                entry = self.bundle.entries[source['entryId']]
                located = dict(source, sourceLocator=dict(entry['sourceLocator'], **source['sourceLocator']))
                require(group == located and entry['lemmaKey'] == key, 'SOURCE_OR_GROUP')
            if key == lemma:
                require(o['optionId'] == a['correctOptionId'], 'TARGET_CORRECT')
            else:
                require(o['optionId'] != a['correctOptionId'] and (lemma, key) not in self.edges and not self.ambiguous(key), 'DISTRACTOR_IDENTITY')
                target_length = len(self.config['separator'].join(s['zh'] for s in target))
                window = max(4,math.ceil(target_length*.5)) if len(a['passes'])==1 else max(8,target_length)
                require(abs(o['length']-target_length)<=window, 'LENGTH_WINDOW')
                compare = self.text_keys(key)
                require(not (compare & self.text_keys(lemma, full=True)), 'FULL_TARGET_CONFLICT')
                require(all(not (compare & other) for other in other_keys), 'DISTRACTOR_CONFLICT')
                other_keys.append(compare)

    def replay_search(self, a):
        lemma = a['lemmaKey']
        target = self.compose(lemma)
        pos = next((s['pos'] for s in target if s['pos']!='unknown'),'unknown')
        pool = []
        for key in sorted(self.bundle.by_lemma):
            groups = self.compose(key)
            anchor = next((s['pos'] for s in groups if s['pos']!='unknown'),'unknown')
            if groups and (anchor == pos or (pos == 'unknown' and self.config.get('unknownPosGeneralPool',False))):
                pool.append(key)
        random.Random(int(digest([a['sampleId'],a['seed'],self.bundle.manifest['datasetVersion']])[:16],16)).shuffle(pool)
        length = len(self.config['separator'].join(s['zh'] for s in target))
        for limit,window in [(self.config['strictCandidateLimit'],max(4,math.ceil(length*.5))),
                             (self.config['totalUniqueLimit'],max(8,length))]:
            chosen=[]
            for key in pool[:limit]:
                text = self.config['separator'].join(s['zh'] for s in self.compose(key))
                if key==lemma or (lemma,key) in self.edges or self.ambiguous(key) or abs(len(text)-length)>window:
                    continue
                if self.text_keys(key) & self.text_keys(lemma,full=True) or any(self.text_keys(key)&self.text_keys(k) for k in chosen):
                    continue
                chosen.append(key)
                if len(chosen)==3:
                    return 3,len(pool)
        return len(chosen),len(pool)


def automatic_summary(attempts, checks=None):
    """Honest default without ratings. Verification is required for a met verdict."""
    generated = [a for a in attempts if a['status'] == 'GENERATED']
    checked = {c['attemptId']: c for c in checks or []}
    errors = sum(c['status'] != 'PASS' for c in checked.values())
    valid = sum(checked.get(a['attemptId'], {}).get('status') == 'PASS' for a in generated)
    n, g = len(attempts), len(generated)
    complete = len(checked) == n and {a['attemptId'] for a in attempts} == set(checked)
    if not n:
        status = 'NOT_RUN'
    elif errors or any(a['status'] == 'FINAL_CHECK_FAILED' for a in attempts):
        status = 'AUTOMATED_CHECK_FAILED'
    elif n and g/n < .8:
        status = 'AUTOMATED_COVERAGE_BELOW_TARGET'
    elif not complete:
        status = 'AUTOMATED_VERIFICATION_REQUIRED'
    else:
        status = 'AUTOMATED_FEASIBILITY_MET'
    return {'status': status, 'semanticStatus': 'NOT_EVALUATED', 'N': n, 'G': g,
            'V': valid if complete else None, 'E': errors if checks is not None else None,
            'generationCoverage': g/n if n else None, 'automaticStructurePassRate': valid/g if complete and g else None,
            'automaticEffectiveCoverage': valid/n if complete and n else None, 'checksComplete': complete,
            'reasons': dict(sorted(Counter(a['reason'] for a in attempts if a['reason']).items())),
            'elapsedMs': distribution(a['elapsedMs'] for a in attempts),
            'unknownPoolGenerated': sum(a.get('candidateMode') == 'POS_UNKNOWN_POOL' for a in generated),
            'optionLengthSpread': distribution(max(o['length'] for o in a['options']) - min(o['length'] for o in a['options']) for a in generated),
            'optionGroupCountSpread': distribution(max(len(o['groups']) for o in a['options']) - min(len(o['groups']) for o in a['options']) for a in generated)}
