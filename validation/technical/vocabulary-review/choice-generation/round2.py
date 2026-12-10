"""Round two: freeze uniform targets, run one controlled configuration, check results.

All full outputs are private. The first-round configuration and evidence are immutable.
"""
import argparse
import importlib.util
import random
import sys
import time
from collections import Counter
from pathlib import Path
from choice_exp.automatic import Checker, automatic_summary
from choice_exp.bundle import Bundle
from choice_exp.common import digest, distribution, file_hash, load, new_directory, require, rows, write, write_rows
from choice_exp.generator import Generator

spec = importlib.util.spec_from_file_location('experiment_cli', Path(__file__).with_name('choice_exp.py'))
cli = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cli)


def configured(base, suite, name):
    require(suite['suiteVersion'] == 'rv-exp-01-round2-v1', 'SUITE_VERSION')
    return dict(base, **suite['configurations'][name])


def freeze(bundle, suite, first, out):
    previous = list(rows(first))
    require(len(previous) == 120 and len({s['lemmaKey'] for s in previous}) == 120, 'FIRST_ROUND_SAMPLES')
    excluded = {s['lemmaKey'] for s in previous}
    pool = sorted(set(bundle.by_lemma) - excluded)
    selected = random.Random(suite['samplingSeed']).sample(pool, suite['sampleCount'])
    new = [{'sampleId':f'uniform-{n+1:04}', 'split':'uniform', 'stratum':'uniform',
            'lemmaKey':lemma, 'datasetId':bundle.manifest['datasetId'], 'sourceKind':'bundle'}
           for n, lemma in enumerate(selected)]
    regression = [{k:v for k,v in s.items() if k != 'senseIds'} for s in previous if s['split'] == 'eval']
    repeat = random.Random(suite['repeatSamplingSeed']).sample(new, suite['repeatCount'])
    for name, data in [('uniform',new),('regression',regression),('repeat',repeat)]:
        write_rows(out/(name+'.jsonl'), data)
    write(out/'freeze.json', {'suiteHash':digest(suite), 'datasetId':bundle.manifest['datasetId'],
        'contentHash':bundle.manifest['contentHash'], 'excludedCount':len(excluded),
        'excludedFileHash':file_hash(first), 'population':len(pool),
        'method':'random.Random(seed).sample(sorted(all lemma minus 120 first-round targets)); no eligibility filtering',
        'samplingSeed':suite['samplingSeed'], 'repeatSamplingSeed':suite['repeatSamplingSeed'],
        'samples':{k:{'count':len(v),'hash':digest(v)} for k,v in [('uniform',new),('regression',regression),('repeat',repeat)]}})


def census(engine):
    b = engine.bundle
    reasons = Counter()
    unknown = Counter()
    for key in sorted(b.by_lemma):
        option = engine.options.get(key)
        source_unknown = all(s['pos'] == 'unknown' for s in b.legal_senses(key))
        if not option:
            reason = 'NO_GROUP_WITHIN_BUDGET'
        elif engine.display_ambiguous(key):
            reason = 'DISPLAY_AMBIGUOUS'
        elif option['anchorPos'] == 'unknown' and not engine.config['unknownPosGeneralPool']:
            reason = 'POS_UNKNOWN'
        else:
            reason = 'ELIGIBLE'
        reasons[reason] += 1
        if source_unknown:
            unknown[reason] += 1
    sizes = [len(o['groups']) for o in engine.options.values()]
    return {'lemmaCount':len(b.by_lemma), 'optionCount':len(engine.options),
            'optionCoverage':len(engine.options)/len(b.by_lemma),
            'preconditionCounts':dict(sorted(reasons.items())),
            'preconditionCoverageCeiling':reasons['ELIGIBLE']/len(b.by_lemma),
            'allSourcePosUnknownLemmaCount':sum(unknown.values()), 'allSourcePosUnknownReasons':dict(sorted(unknown.items())),
            'displayUnknownAnchorCount':sum(o['anchorPos']=='unknown' for o in engine.options.values()),
            'optionLength':distribution(o['length'] for o in engine.options.values()),
            'groupCounts':dict(sorted(Counter(sizes).items())),
            'skippedGroupCounts':dict(sum((Counter(v) for v in engine.stats.values()),Counter())),
            'semanticStatus':'NOT_EVALUATED'}


def run(bundle, config, samples_dir, out, seeds, configuration_id):
    started = time.perf_counter()
    engine = Generator(bundle, config)
    indexed = time.perf_counter()
    checker = Checker(bundle, config)
    write(out/'config.json', config)
    write(out/'census.json', census(engine))
    write(out/'provenance.json', dict(cli.provenance(config,bundle),
        round2Files={str(p.name):file_hash(p) for p in [Path(__file__),Path(__file__).parent/'choice_exp/automatic.py']},
        optionIndexMs=(indexed-started)*1000))
    for split in ['regression','uniform','repeat']:
        samples = list(rows(samples_dir/(split+'.jsonl')))
        require(digest(samples) == load(samples_dir/'freeze.json')['samples'][split]['hash'], 'SAMPLE_HASH')
        for seed in seeds:
            label = f'{split}-{seed}'
            # Repeat samples are reserved for the separately selected configuration.
            if (split == 'repeat') != (seed != 20261209):
                continue
            attempts, checks = [], []
            for sample in samples:
                result = engine.generate(sample, 'A', seed)
                result['experimentConfig'] = configuration_id
                check = checker.check(result,sample)
                attempts.append(result)
                checks.append(check)
            write_rows(out/(label+'.jsonl'), attempts)
            write_rows(out/(label+'-checks.jsonl'), checks)
            summary = automatic_summary(attempts,checks)
            generated = [a for a in attempts if a['status']=='GENERATED']
            summary['targetGroupCounts'] = dict(sorted(Counter(len(a['targetOption']['groups']) for a in generated).items()))
            summary['targetLength'] = distribution(a['targetOption']['length'] for a in generated)
            summary['semanticHash'] = digest(cli.semantic(attempts))
            summary['attemptsHash'] = digest(attempts)
            summary['sampleHash'] = digest(samples)
            summary['configHash'] = digest(config)
            summary['unknownPoolOptionLengthSpread'] = distribution(
                max(o['length'] for o in a['options'])-min(o['length'] for o in a['options'])
                for a in generated if a['candidateMode']=='POS_UNKNOWN_POOL')
            write(out/(label+'-summary.json'),summary)
            print(out.name,label,summary['status'],f"{summary['G']}/{summary['N']}", 'errors',summary['E'],flush=True)
            require(summary['E']==0, 'INDEPENDENT_CHECK_FAILED:'+label)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('command',choices=['freeze','run'])
    parser.add_argument('--bundle',required=True)
    parser.add_argument('--suite',default='configs/round2.json')
    parser.add_argument('--base',default='config.json')
    parser.add_argument('--out',required=True)
    parser.add_argument('--first-samples',default='results/20261209-01/sample-identities.jsonl')
    parser.add_argument('--samples')
    parser.add_argument('--configuration',choices=['A0','A1','A2','A3'])
    parser.add_argument('--seeds',nargs='+',type=int,default=[20261209])
    args=parser.parse_args()
    require('.local' in Path(args.out).resolve().parts,'PRIVATE_OUTPUT_REQUIRED')
    suite, base = load(args.suite), load(args.base)
    cli.config_check(base)
    bundle=Bundle(args.bundle,base)
    out=new_directory(args.out,[args.bundle])
    if args.command=='freeze':
        freeze(bundle,suite,args.first_samples,out)
    else:
        require(args.configuration and args.samples,'CONFIGURATION_AND_SAMPLES_REQUIRED')
        require(load(Path(args.samples)/'freeze.json')['suiteHash'] == digest(suite),'FROZEN_SUITE_MISMATCH')
        run(bundle,configured(base,suite,args.configuration),Path(args.samples),out,args.seeds,args.configuration)


if __name__=='__main__':
    try:
        main()
    except (ValueError,KeyError,OSError) as error:
        print('ERROR:',error,file=sys.stderr)
        sys.exit(2)
