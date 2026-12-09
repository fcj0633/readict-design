"""Synthetic assertions protect the experiment, never claim semantic accuracy."""
import copy
import importlib.util
import json
import tempfile
import unittest
import os
import subprocess
import sys
from collections import defaultdict
from pathlib import Path
from choice_exp.bundle import Bundle
from choice_exp.common import digest, file_hash, load, write, write_rows
from choice_exp.generator import Generator, comparison_keys, conflict
from choice_exp.review import export_review, read_ratings, summarize

CONFIG = load(Path(__file__).resolve().parents[1] / 'config.json')


class Fixture:
    def __init__(self):
        self.manifest = {'datasetId': 'synthetic', 'datasetVersion': 'synthetic-1', 'contentHash': 'synthetic'}
        self.entries, self.entry_keys, self.by_lemma, self.senses = {}, {}, defaultdict(list), {}
        self.by_entry, self.forms, self.related = defaultdict(list), defaultdict(list), defaultdict(set)

    def add(self, lemma, meanings):
        eid = lemma + '-e' + str(len(self.by_lemma[lemma]))
        e = dict(entryId=eid, entryKey=eid, headword=lemma, lemmaKey=lemma, sourceOrdinal=len(self.entries),
                 sectionOrder=0, componentOrder=0, sourceLocator={'bank': 'synthetic', 'row': 0})
        self.entries[eid] = self.entry_keys[eid] = e
        self.by_lemma[lemma].append(e)
        for n, (text, pos) in enumerate(meanings):
            s = dict(senseId=eid+'-'+str(n), senseKey=eid+'-'+str(n), entryId=eid, providerOrder=n,
                     pos=pos, zh=text, sourceLocator={'sensePath': '/synthetic/'+str(n)})
            self.senses[s['senseId']] = s
            self.by_entry[eid].append(s)
        return e

    legal_senses = Bundle.legal_senses
    trusted_lemmas = Bundle.trusted_lemmas
    resolve = Bundle.resolve
    group = Bundle.group


def fixture():
    b = Fixture()
    for key, meaning in [('target','收费；要价'),('one','鼓励激励'),('two','推迟延迟'),('three','放弃抛弃'),
                         ('four','燃烧燃尽'),('five','收取费用')]:
        b.add(key, [(meaning, 'verb')])
    return b


class ExperimentTests(unittest.TestCase):
    def test_comparison_boundaries_and_negation(self):
        self.assertIn('要价', comparison_keys('收费； 要价', CONFIG))
        self.assertNotIn('附注', comparison_keys('收费（描述，附注）；要价', CONFIG))
        a, b = comparison_keys('有耐心的', CONFIG), comparison_keys('没有耐心的', CONFIG)
        self.assertFalse(conflict(a, b, 'A', CONFIG))
        self.assertIn('CONTAINMENT', conflict(a, b, 'B', CONFIG))
        self.assertIn('BIGRAM', conflict({'容易破裂的'}, {'容易破裂性'}, 'B', CONFIG))
        self.assertFalse(conflict({'终止'}, {'停止'}, 'B', CONFIG))

    def test_complete_groups_skip_long_and_keep_cross_pos(self):
        b = Fixture()
        b.add('target', [('收', 'unknown'), ('非常'*25, 'noun'), ('充电；补能', 'verb'), ('收', 'noun')])
        b.add('target', [('指控', 'noun')])
        engine = Generator(b, CONFIG)
        option = engine.options['target']
        self.assertEqual(option['displayZh'], '收 / 充电；补能 / 指控')
        self.assertEqual(option['anchorPos'], 'verb')
        self.assertEqual(engine.stats['target']['BUDGET'], 1)
        self.assertIn('非常'*25, engine.full_keys['target'])

    def test_unshown_legal_sense_and_candidate_any_group(self):
        b = fixture()
        b.add('target', [('指控', 'noun'), ('过长'*25, 'unknown')])
        b.add('risky', [('鼓舞', 'verb'), ('指控', 'noun')])
        engine = Generator(b, CONFIG)
        self.assertIn('EXACT_TEXT', conflict(engine.display_keys['risky'], engine.full_keys['target'], 'A', CONFIG))
        self.assertIn('过长'*25, engine.full_keys['target'])

    def test_identity_navigation_and_favorite_reference(self):
        b = fixture()
        b.forms['okay'].append({'entryId': b.by_lemma['one'][0]['entryId'], 'relation': 'NAVIGATION', 'identityConfirmed': False})
        b.forms['went'].append({'entryId': b.by_lemma['target'][0]['entryId'], 'relation': 'INFLECTION', 'identityConfirmed': True})
        b.forms['target'].append({'entryId': b.by_lemma['one'][0]['entryId'], 'relation': 'INFLECTION', 'identityConfirmed': True})
        self.assertIsNone(b.resolve({'surface':'okay'})[0])
        self.assertEqual(b.resolve({'surface':'went'})[0], 'target')
        engine = Generator(b, CONFIG)
        self.assertEqual(engine.generate({'sampleId':'s','lemmaKey':'target'}, 'A', 1)['reason'], 'DISPLAY_AMBIGUOUS')
        self.assertIsNone(b.resolve({'lemmaKey':'target','sourceKind':'simulated-favorite','entryKey':'bad'})[0])

    def test_determinism_shared_order_and_final_validation(self):
        engine = Generator(fixture(), CONFIG)
        sample = {'sampleId':'test', 'lemmaKey':'target'}
        a, b = [engine.generate(sample, v, 42) for v in ['A','B']]
        again = engine.generate(sample, 'A', 42)
        a.pop('elapsedMs'); again.pop('elapsedMs')
        self.assertEqual(a, again)
        self.assertEqual(a['candidateOrderHash'], b['candidateOrderHash'])
        self.assertEqual(a['status'], 'GENERATED')
        broken = copy.deepcopy(a)
        broken['options'][0]['displayZh'] = '改写'
        with self.assertRaises(ValueError):
            engine.validate_question(broken)
        self.assertLessEqual(a['candidateVisits'], 300)
        self.assertLessEqual(a['uniqueCandidatesExamined'], 200)

    def test_fallback_and_missing_material(self):
        b = Fixture()
        b.add('unknown', [('含义', 'unknown')])
        b.add('broken', [('<b>内容</b>', 'verb')])
        b.add('long', [('长'*41, 'noun')])
        engine = Generator(b, CONFIG)
        for lemma, status, reason in [('unknown','FALLBACK_RECALL','POS_UNKNOWN'),
            ('broken','BLOCKED_MATERIAL','NO_READABLE_MEANING'),('long','FALLBACK_RECALL','NO_GROUP_WITHIN_BUDGET')]:
            a = engine.generate({'sampleId':lemma,'lemmaKey':lemma}, 'A', 1)
            self.assertEqual((a['status'], a['reason']), (status, reason))
        engine = Generator(fixture(), dict(CONFIG, strictCandidateLimit=1, totalUniqueLimit=1))
        self.assertEqual(engine.generate({'sampleId':'s','lemmaKey':'target'}, 'A', 1)['status'], 'FALLBACK_RECALL')

    def test_second_pass_restarts_and_counts_repeated_visits(self):
        engine = Generator(fixture(), dict(CONFIG, strictCandidateLimit=2, totalUniqueLimit=4))
        engine.candidate_order = lambda *_: ['one', 'two', 'three', 'target']
        a = engine.generate({'sampleId':'s','lemmaKey':'target'}, 'A', 1)
        self.assertEqual(a['status'], 'GENERATED')
        self.assertEqual(a['candidateVisits'], 5)
        self.assertEqual(a['uniqueCandidatesExamined'], 3)
        self.assertEqual(a['passes'][0]['selected'], ['one','two'])
        self.assertEqual(a['passes'][1]['selected'], ['one','two','three'])

    def test_process_hash_randomization_cannot_change_semantic_digest(self):
        script = '''
import sys
sys.path.insert(0, 'tests')
from test_experiment import fixture, CONFIG
from choice_exp.generator import Generator
from choice_exp.common import digest
b = fixture()
b.related['target'].add('one')
b.add('clash', [('收费', 'verb')])
g = Generator(b, CONFIG)
a = g.generate({'sampleId':'hash-order','lemmaKey':'target'}, 'B', 42)
a.pop('elapsedMs')
print(digest(a))
'''
        outputs = [subprocess.check_output([sys.executable, '-c', script], env=dict(os.environ, PYTHONHASHSEED=seed))
                   for seed in ['1','2']]
        self.assertEqual(*outputs)

    def test_blind_export_safe_text_and_pending_not_pass(self):
        engine = Generator(fixture(), CONFIG)
        a = engine.generate({'sampleId':'s','lemmaKey':'target'}, 'A', 1)
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            export_review([a], root, 1)
            page = (root/'review.html').read_text(encoding='utf-8')
            self.assertIn('hidden', page)
            self.assertIn('textContent', page)
            self.assertNotIn('innerHTML', page)
            ratings = read_ratings(root/'ratings.csv', [a])
            summary = summarize([a], ratings)['groups']['A-1']
            self.assertIsNone(summary['P'])
            self.assertEqual(summary['U'], 1)
            record = next(iter(ratings.values()))
            record['reviewStatus'] = 'PASS'
            write_rows(root/'invalid.jsonl', [record])
            with self.assertRaises(ValueError):
                read_ratings(root/'invalid.jsonl', [a])
            write_rows(root/'duplicate.jsonl', [dict(record, reviewStatus='PENDING')]*2)
            with self.assertRaises(ValueError):
                read_ratings(root/'duplicate.jsonl', [a])

    def test_loader_blocks_hash_duplicate_orphan(self):
        # Minimal synthetic formal-shape package; no real dictionary excerpts.
        b = fixture()
        for defect in ['hash', 'duplicate', 'orphan', 'none']:
            with self.subTest(defect=defect), tempfile.TemporaryDirectory() as d:
                root = Path(d)
                entries = list(b.entries.values())
                senses = list(b.senses.values())
                forms = []
                if defect == 'duplicate':
                    senses.append(senses[0])
                if defect == 'orphan':
                    forms = [dict(surfaceKey='x', entryId='absent', relation='NAVIGATION', identityConfirmed=False)]
                for name, values in [('entries',entries),('senses',senses),('forms',forms)]:
                    write_rows(root/(name+'.jsonl'), values)
                write(root/'quality-report.json', {})
                files = [{'name':name, 'sizeBytes':(root/name).stat().st_size,'sha256':file_hash(root/name)}
                         for name in ['entries.jsonl','senses.jsonl','forms.jsonl','quality-report.json']]
                m = dict(b.manifest, schemaVersion='readict-oald10-bundle-1', provider='local-oald10',
                    files=files, contentHash=digest([[f['name'],f['sizeBytes'],f['sha256']] for f in files]),
                    counts={'entries':len(entries),'senses':len(senses),'forms':len(forms)})
                write(root/'manifest.json', m)
                if defect == 'hash':
                    (root/'senses.jsonl').write_text('{}\n', encoding='utf-8')
                cfg = dict(CONFIG,datasetId='synthetic',contentHash=m['contentHash'])
                if defect == 'none':
                    self.assertEqual(len(Bundle(root,cfg).senses), len(senses))
                else:
                    with self.assertRaises(ValueError):
                        Bundle(root,cfg)


if __name__ == '__main__':
    unittest.main()
