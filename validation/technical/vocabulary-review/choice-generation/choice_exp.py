"""RV-EXP-01 file-only CLI. Outputs are private unless explicitly summarized."""
import argparse
import platform
import subprocess
import sys
import time
import unicodedata
from pathlib import Path
from choice_exp.bundle import Bundle
from choice_exp.common import digest, distribution, load, new_directory, require, rows, write, write_rows
from choice_exp.generator import Generator
from choice_exp.inventory import inventory, source_replay, rule_audit
from choice_exp.sampling import freeze, probes
from choice_exp.review import export_review, read_ratings, read_runs, summarize
from choice_exp.automatic import Checker, automatic_summary


def config_check(c):
    require(c['experimentVersion'] == 'rv-exp-01-v1' and not c['englishDefinitionFilter'], 'CONFIG_VERSION')
    for key in ['maxOptionLength', 'strictCandidateLimit', 'totalUniqueLimit', 'minContainHan', 'bigramMinLength']:
        require(type(c[key]) is int and c[key] > 0, 'CONFIG:' + key)
    require(c['strictCandidateLimit'] <= c['totalUniqueLimit'] and 0 < c['jaccardThreshold'] <= 1, 'CONFIG_LIMIT')
    require(c['comparisonSeparators'] and all(len(p) == 2 for p in c['brackets']), 'CONFIG_SEPARATORS')


def provenance(config, bundle=None):
    root = Path(__file__).parent
    code_files = sorted([root / 'choice_exp.py'] + list((root / 'choice_exp').glob('*.py')) +
                        [root / 'choice_exp/review.html'])
    from choice_exp.common import file_hash
    return {'configHash': digest(config), 'config': config, 'python': sys.version,
            'platform': platform.platform(), 'unicodeVersion': unicodedata.unidata_version,
            'codeHash': digest([[str(p.relative_to(root)).replace('\\', '/'), file_hash(p)] for p in code_files]),
            'gitHead': subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=root, text=True).strip(),
            'datasetId': bundle.manifest['datasetId'] if bundle else config['datasetId'],
            'contentHash': bundle.manifest['contentHash'] if bundle else config['contentHash'],
            'peakMemoryBytes': None, 'peakMemoryStatus': 'NA: no portable standard-library peak RSS measurement'}


def generate_run(engine, samples, variants, seeds, out, meta):
    require(samples and len({s['sampleId'] for s in samples}) == len(samples), 'SAMPLE_IDS')
    require(len(set(seeds)) == len(seeds) and len(set(variants)) == len(variants), 'DUPLICATE_RUN')
    attempts = [engine.generate(s, v, seed) for s in samples for v in variants for seed in seeds]
    write_rows(out / 'attempts.jsonl', attempts)
    write(out / 'run.json', dict(meta, samplesHash=digest(samples), attemptsHash=digest(attempts),
                                 semanticHash=digest(semantic(attempts)), attemptCount=len(attempts)))
    checker = Checker(engine.bundle, engine.config) if variants == ['A'] else None
    checks = [checker.check(a) for a in attempts] if checker else None
    summary = automatic_summary(attempts, checks)
    if checks is not None:
        write_rows(out / 'automatic-checks.jsonl', checks)
    write(out / 'summary.json', summary)
    require(not any(a['status'] == 'FINAL_CHECK_FAILED' for a in attempts), 'FINAL_CHECK_FAILED: see attempts')
    return summary


def semantic(attempts):
    return [{k: v for k, v in a.items() if k != 'elapsedMs'} for a in attempts]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest='command', required=True)
    for command in ['inventory', 'freeze', 'generate', 'probe', 'review-export', 'summarize']:
        p = sub.add_parser(command)
        p.add_argument('--config', default='config.json')
        p.add_argument('--out', required=True)
        if command in {'inventory', 'freeze', 'generate', 'probe'}:
            p.add_argument('--bundle', required=True)
        if command == 'inventory':
            p.add_argument('--source', help='Optional raw source for 20 locator/hash replays; never re-adapts')
        if command == 'generate':
            p.add_argument('--samples', required=True)
            p.add_argument('--variants', nargs='+', choices=['A', 'B'], required=True)
            p.add_argument('--seeds', nargs='+', type=int, required=True)
        if command in {'review-export', 'summarize'}:
            p.add_argument('--runs', nargs='+', required=True)
        if command == 'summarize':
            p.add_argument('--ratings')
            p.add_argument('--bundle', help='Optional bundle for independent A checks; never uses ratings by default')
        if command == 'review-export':
            p.add_argument('--audit-run', help='Optional probe directory with separate rule-audit.jsonl')
    args = parser.parse_args()
    config = load(args.config)
    config_check(config)
    # Private-only writes: prevent accidentally publishing full copyrighted questions.
    require('.local' in Path(args.out).resolve().parts, 'FULL_OUTPUT_REQUIRES_LOCAL_DIRECTORY')
    inputs = [getattr(args, 'bundle', None), getattr(args, 'source', None)]
    out = new_directory(args.out, [v for v in inputs if v])
    if args.command in {'review-export', 'summarize'}:
        attempts = read_runs(args.runs)
        require(all(a['configHash'] == digest(config) for a in attempts), 'CONFIG_RUN_MISMATCH')
        if args.command == 'review-export':
            extra = []
            if args.audit_run:
                audit_path = Path(args.audit_run)
                audit_meta = load(audit_path / 'rule-audit-summary.json')
                extra = list(rows(audit_path / 'rule-audit.jsonl'))
                require(digest(extra) == audit_meta['sha256'] and audit_meta['configHash'] == digest(config) and
                        audit_meta['contentHash'] == config['contentHash'], 'AUDIT_BASELINE')
            result = export_review(attempts, out, config['reviewSeed'], extra)
        else:
            if args.ratings:
                result = summarize(attempts, read_ratings(args.ratings, attempts))  # Historical, explicitly requested.
            else:
                checker = Checker(Bundle(args.bundle,config),config) if args.bundle else None
                groups = {}
                for variant, seed in sorted({(a['variant'],a['seed']) for a in attempts}):
                    batch = [a for a in attempts if (a['variant'],a['seed']) == (variant,seed)]
                    checks = [checker.check(a) for a in batch] if checker and variant == 'A' else None
                    groups[f'{variant}-{seed}'] = automatic_summary(batch,checks)
                states = {g['status'] for g in groups.values()}
                result = {'semanticStatus':'NOT_EVALUATED','groups':groups,
                          'status': next((s for s in ['AUTOMATED_CHECK_FAILED','AUTOMATED_COVERAGE_BELOW_TARGET',
                              'AUTOMATED_VERIFICATION_REQUIRED'] if s in states),'AUTOMATED_FEASIBILITY_MET')}
        write(out / 'summary.json', result)
    else:
        started = time.perf_counter()
        bundle = Bundle(args.bundle, config)
        loaded = time.perf_counter()
        engine = Generator(bundle, config)
        indexed = time.perf_counter()
        meta = dict(provenance(config, bundle), bundleLoadMs=(loaded-started)*1000,
                    optionIndexMs=(indexed-loaded)*1000)
        write(out / 'environment.json', meta)
        if args.command == 'inventory':
            result = inventory(engine, out)
            if args.source:
                source_replay(bundle, list(rows(out / 'material-review.jsonl')), args.source, out)
        elif args.command == 'freeze':
            result = freeze(engine, out)
        elif args.command == 'probe':
            samples = probes(engine)
            write_rows(out / 'samples.jsonl', samples)
            result = generate_run(engine, samples, ['A', 'B'], [config['mainSeed']], out, meta)
            rule_audit(engine, out)
        else:
            result = generate_run(engine, list(rows(args.samples)), args.variants, args.seeds, out, meta)
    print('Completed:', args.command, '->', out, '; status:', result.get('status', 'AUTOMATED_STAGE_ONLY'))


if __name__ == '__main__':
    try:
        main()
    except (ValueError, KeyError, OSError, UnicodeError) as error:
        print('INPUT_OR_INTERNAL_ERROR:', error, file=sys.stderr)
        sys.exit(2)
