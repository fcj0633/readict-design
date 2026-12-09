"""Explicit stages prevent accidental sample or independent-reference replacement."""
import argparse
import importlib

def main():
    parser=argparse.ArgumentParser(description='Readict M02-R02 reproducible lexical experiments')
    parser.add_argument('stage',choices=['export','freeze','reference','upstream','adapt','morphology','coverage','quality','benchmark','blind','review-summary','combined','report','roles','navigation','quality-screen','supplement-audit','offline-index','offline-compare','replay','inventory'])
    args=parser.parse_args()
    if args.stage=='export':
        from export_corpus import export,ROOT
        export(ROOT.parent.parent/'readict-app')
    elif args.stage in {'coverage','benchmark','blind'}:
        from evaluation import coverage,benchmark,blind_export
        {'coverage':coverage,'benchmark':benchmark,'blind':blind_export}[args.stage]()
    elif args.stage=='offline-compare':
        from offline_index import compare
        compare()
    else:
        module,method={'freeze':('corpus','build'),'reference':('freeze_reference','main'),'upstream':('upstream','main'),'adapt':('adapters','build'),'morphology':('morphology','build'),'quality':('quality','run'),'review-summary':('review','summarize'),'combined':('combined','run'),'report':('report','main'),'roles':('morphology_extra','run'),'navigation':('navigation_probe','run'),'quality-screen':('quality_screen','run'),'supplement-audit':('supplement_audit','run'),'offline-index':('offline_index','main'),'replay':('validate_projection','run'),'inventory':('inventory','enrich')}[args.stage]
        getattr(importlib.import_module(module),method)()

if __name__=='__main__':main()
