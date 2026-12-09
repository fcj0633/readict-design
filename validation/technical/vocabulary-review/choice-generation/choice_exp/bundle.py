"""Load the already adapted formal package. Never connect to the application DB."""
from collections import defaultdict
from pathlib import Path
from .common import canonical, digest, file_hash, load, require, rows


class Bundle:
    def __init__(self, directory, config):
        root = Path(directory).resolve()
        manifest = load(root / 'manifest.json')
        require(manifest['schemaVersion'] == 'readict-oald10-bundle-1' and
                manifest['provider'] == 'local-oald10', 'UNSUPPORTED_CONTRACT')
        require(manifest['datasetId'] == config['datasetId'] and
                manifest['contentHash'] == config['contentHash'], 'BASELINE_MISMATCH')
        expected = ['entries.jsonl', 'senses.jsonl', 'forms.jsonl', 'quality-report.json']
        require([f['name'] for f in manifest['files']] == expected, 'FILE_LIST')
        require({p.name for p in root.iterdir()} == set(expected + ['manifest.json']), 'FILE_WHITELIST')
        require(sum((root / n).stat().st_size for n in expected) <= 1024**3, 'PACKAGE_BUDGET')
        for f in manifest['files']:
            p = root / f['name']
            require(not p.is_symlink() and not (getattr(p.lstat(), 'st_file_attributes', 0) & 0x400), 'FILE_LINK')
            require(p.stat().st_size == f['sizeBytes'] and file_hash(p) == f['sha256'], 'FILE_HASH:' + p.name)
        # This is the builder's content tuple, not a hash of the manifest JSON.
        require(digest([[f['name'], f['sizeBytes'], f['sha256']] for f in manifest['files']]) ==
                manifest['contentHash'], 'CONTENT_HASH')
        self.manifest = manifest
        self.entries = {}
        self.entry_keys = {}
        self.by_lemma = defaultdict(list)
        self.senses = {}
        self.by_entry = defaultdict(list)
        self.forms = defaultdict(list)
        self.related = defaultdict(set)
        for e in rows(root / 'entries.jsonl'):
            require(e['entryId'] not in self.entries and e['entryKey'] not in self.entry_keys, 'DUPLICATE_ENTRY')
            self.entries[e['entryId']] = e
            self.entry_keys[e['entryKey']] = e
            self.by_lemma[e['lemmaKey']].append(e)
        for entries in self.by_lemma.values():
            entries.sort(key=lambda e: (e['sourceOrdinal'], e['sectionOrder'], e['componentOrder'], e['entryId']))
        for s in rows(root / 'senses.jsonl'):
            require(s['senseId'] not in self.senses, 'DUPLICATE_SENSE')
            require(s['entryId'] in self.entries, 'ORPHAN_SENSE')
            self.senses[s['senseId']] = s
            self.by_entry[s['entryId']].append(s)
        for eid in self.entries:
            senses = self.by_entry[eid]
            senses.sort(key=lambda s: (s['providerOrder'], s['senseId']))
            require(senses and [s['providerOrder'] for s in senses] == list(range(len(senses))), 'SENSE_ORDER')
        seen = set()
        form_count = 0
        for f in rows(root / 'forms.jsonl'):
            require(f['entryId'] in self.entries, 'ORPHAN_FORM')
            key = (f['surfaceKey'], f['entryId'], f['relation'])
            require(key not in seen, 'DUPLICATE_FORM')
            seen.add(key)
            require(type(f['identityConfirmed']) is bool and
                    (not f['identityConfirmed'] or f['relation'] == 'INFLECTION'), 'FORM_IDENTITY')
            self.forms[f['surfaceKey']].append(f)
            if f['relation'] == 'INFLECTION' and f['identityConfirmed']:
                target = self.entries[f['entryId']]['lemmaKey']
                self.related[f['surfaceKey']].add(target)
                self.related[target].add(f['surfaceKey'])
            form_count += 1
        self.counts = {'entries': len(self.entries), 'senses': len(self.senses), 'forms': form_count}
        require(all(manifest['counts'][k] == v for k, v in self.counts.items()), 'COUNT_MISMATCH')

    def legal_senses(self, lemma):
        return [s for e in self.by_lemma.get(lemma, []) for s in self.by_entry[e['entryId']]]

    def trusted_lemmas(self, key):
        lemmas = {key} if key in self.by_lemma else set()
        lemmas.update(self.entries[f['entryId']]['lemmaKey'] for f in self.forms.get(key, [])
                      if f['relation'] == 'INFLECTION' and f['identityConfirmed'])
        return lemmas

    def resolve(self, sample):
        if sample.get('datasetId', self.manifest['datasetId']) != self.manifest['datasetId']:
            return None, 'DATASET_MISMATCH'
        lemma = sample.get('lemmaKey')
        if sample.get('sourceKind') == 'simulated-favorite':
            entry = self.entry_keys.get(sample.get('entryKey'))
            sense = self.senses.get(sample.get('senseId'))
            if not (entry and sense and entry['lemmaKey'] == lemma and
                    sense['entryId'] == entry['entryId'] and sense['senseKey'] == sample.get('senseKey')):
                return None, 'INVALID_FAVORITE_REFERENCE'
        if lemma is None:
            candidates = self.trusted_lemmas(sample.get('surface', ''))
            if len(candidates) != 1:
                return None, 'AMBIGUOUS_SURFACE' if candidates else 'NO_TRUSTED_IDENTITY'
            lemma = next(iter(candidates))
        if lemma not in self.by_lemma:
            return None, 'MISSING_LEMMA'
        return lemma, None

    def group(self, sense):
        entry = self.entries[sense['entryId']]
        return dict(sense, sourceLocator=dict(entry['sourceLocator'], **sense['sourceLocator']))
