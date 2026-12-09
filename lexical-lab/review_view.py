"""Read-only compact view of blinded candidates; full evidence stays local."""
import argparse
from common import *

def main():
    p=argparse.ArgumentParser();p.add_argument('start',type=int);p.add_argument('end',type=int);p.add_argument('--limit',type=int,default=38);p.add_argument('--first-only',action='store_true');p.add_argument('--compact',action='store_true');args=p.parse_args()
    rows=load(LOCAL/'blind-review.json');gold=load(OUT/'context-reference-freeze.json')['answers']
    for row in rows[args.start:args.end]:
        print(f"\n{row['index']} {row['surface']} => {gold[row['index']]['meaningZh']}")
        for label,items in row['groups'].items():
            vals=[]
            indices=list(range(len(items)))
            if args.first_only:indices=indices[:1]
            if args.compact and items:
                import re
                answer=gold[row['index']]['meaningZh']
                grams={answer[k:k+2] for k in range(len(answer)-1) if re.fullmatch(r'[\u3400-\u9fff]{2}',answer[k:k+2])}
                def score(j):
                    item=items[j];zh=item['zh'] or ''
                    return (sum(g in zh for g in grams),item['pos'] in gold[row['index']]['pos'],item['head'].lower() in gold[row['index']]['lemmas'],-j)
                best=sorted(indices,key=score,reverse=True)[:2]
                indices=list(dict.fromkeys([0]+best))
            for j in indices:
                item=items[j]
                zh=item['zh'] or '[EN] '+(item['en'] or '')
                zh=zh.replace('\n',' / ')
                vals.append(f"{j}:{item['head']}:{item['pos'] or '?'}:{zh[:args.limit]}")
            print(label+f'({len(items)})',' | '.join(vals) if vals else 'MISS')

if __name__=='__main__':main()
