"""Record the AI first-gloss screen separately from full semantic/content completeness."""
from common import *

def run():
    rows=load(OUT/'quality-sample-results.json');evidence=load(LOCAL/'quality-evidence.json')
    source_inputs=[{'source':s['sourceId'],'files':s['files']} for s in load(OUT/'source-inventory.json')['sources']]
    shown=[{'index':e['index'],'source':e['source'],'zh':next((s['translationZh'] for s in e['senses'] if s['translationZh']),None) or ' / '.join(tr['text'] for tr in e['entryTranslations'])} for e in evidence]
    freeze(OUT/'quality-screen-freeze.json',{'sourceInputsSha256':digest(json.dumps(source_inputs,sort_keys=True,ensure_ascii=False)),'chineseViewSha256':digest(json.dumps(shown,sort_keys=True,ensure_ascii=False)),'meaning':'AI screen applies only to these source files and displayed Chinese view; changed input requires renewed review'})
    for r,e in zip(rows,evidence):
        assert (r['index'],r['source'])==(e['index'],e['source'])
        r['semanticReviewStatus']='AI_FIRST_GLOSS_SCREEN' if r['chinese'] else 'NO_CHINESE_CANDIDATE'
        r['screenScope']='first available Chinese gloss + structural summary; no claim of complete common-sense coverage, all-definition accuracy or pronunciation correctness'
        r['fullSemanticQualityPassed']=None
    issues=[
      {'index':60,'source':'ecdict','issue':'渴望的不足以保留wistful的惆怅色彩','status':'AI_PRELIMINARY'},
      {'index':73,'source':'ecdict','issue':'exquisite的强烈快感义未在词条级中文中体现；另见真实语境58/122','status':'AI_PRELIMINARY'},
      {'index':45,'source':'ecdict','issue':'evening含平坦/相等等其他词形或词性内容，需要核对归属；不把整条判为无效','status':'REQUIRES_REVIEW'},
      {'index':170,'source':'ecdict','issue':'wasn’t标为prep，与缩约的语法身份不符','status':'AI_IDENTIFIED_POS_ERROR'},
      {'index':182,'source':'ecdict','issue':'well-being的a.标签与常用名词身份不符','status':'AI_IDENTIFIED_POS_ERROR'},
      {'index':79,'source':'ldoce','issue':'acquiescence导航至acquiesce/acquiescent，不能把动词/形容词释义自动当成名词义项','status':'NAVIGATION_ONLY'},
      {'index':145,'source':'ldoce','issue':'make up默认先出现化妆品；同形或路由合并需保留词性并改善展示顺序','status':'ORDERING_OR_ROUTE_AMBIGUITY'},
      {'index':146,'source':'oald10','issue':'look after导航至look-after；不能把路由键不同当作词典没有短语','status':'NAVIGATION_CANDIDATE_AVAILABLE'}
    ]
    save(OUT/'quality-sample-results.json',rows)
    save(OUT/'quality-screen-review.json',{'samples':200,'sourceQueryPairs':len(rows),'method':'AI first-gloss screening from locally displayed package projection; global blind source order; structural failures explicit','allTenDimensionsExhaustivelyReviewed':False,'manualReviewed':False,'issues':issues,'remaining':['all common senses completeness','all English-Chinese definition alignment','source MDX conversion loss (MDX absent)','phonetic correctness and real audio playback','large-scale severe error prevalence'],'noAutomaticStructurePassAsSemantics':True})

if __name__=='__main__':run()
