"""Assemble the research report from executed results, keeping evidence limits explicit."""
import collections
import datetime
import platform
import sqlite3
from common import *

NAMES={'oald10':'OALD10','ldoce':'LDOCE','ecdict':'ECDICT'}
SOURCES=list(NAMES)
def pct(v):return 'UNKNOWN' if v is None else f'{v*100:.2f}%'
def table(headers,rows):
    return '\n'.join(['| '+' | '.join(headers)+' |','| '+' | '.join('---' for _ in headers)+' |']+['| '+' | '.join(map(str,r))+' |' for r in rows])
def md(name,text):
    (OUT/name).write_text(text.strip()+'\n',encoding='utf8')

def main():
    from inventory import enrich
    enrich()
    from write_upstream_review import main as upstream_review
    upstream_review()
    coverage=load(OUT/'dictionary-coverage.json')['sources'];morph=load(OUT/'morphology-comparison.json')['matrix'];review=load(OUT/'context-review-summary.json');performance=load(OUT/'performance-summary.json')
    combined=load(OUT/'combined-dictionary-comparison.json')['combinations'];structure=load(OUT/'structure-statistics.json');quality=load(OUT/'quality-structure-summary.json');corpus=load(OUT/'corpus-summary.json');offline=load(OUT/'offline-index-summary.json');nav=load(OUT/'navigation-candidate-probe.json');audit=load(OUT/'supplement-semantic-audit.json');inventory=load(OUT/'source-inventory.json')
    raw_table=table(['项目','OALD10','LDOCE','ECDICT'],[
        ['源记录行数',*[structure[s]['counts']['sourceRows'] for s in SOURCES]],
        ['不同词头索引键',*[structure[s]['counts']['distinctHeadKeys'] for s in SOURCES]],
        ['当前输入体积 MiB',*[f"{next(x['bytes'] for x in inventory['sources'] if x['sourceId']==s)/1024**2:.1f}" for s in SOURCES]],
        ['200项：离线候选有中文',*[f"{quality[s]['chinese']}/200" for s in SOURCES]],
        ['200项：可提取词性',*[f"{quality[s]['posKnown']}/200" for s in SOURCES]],
        ['200项：音标可用',*[f"{quality[s]['pronunciation']}/200" for s in SOURCES]]])
    cover_table=table(['词典','策略','不同词形中文覆盖','出现次数加权中文覆盖','高频','中频','低频'],[
        [NAMES[s],t,pct(v['overall']['zh']['rate']),pct(v['overall']['zh']['weightedRate']),*[pct(v['bands'][b]['zh']['rate']) for b in ['high','middle','low']]] for s in SOURCES for t,v in coverage[s].items()])
    roles_table=table(['词典 T2','库支持的原型候选','库支持的变形候选','兼有两种身份','未确定'],[[NAMES[s],*[pct(coverage[s]['T2']['formRoleStrata'][r]['zh']['rate']) for r in ['BASE_CANDIDATE','INFLECTED_CANDIDATE','BOTH','UNRESOLVED']]] for s in SOURCES])
    model_quality=load(OUT/'model-candidate-quality.json')
    matrix=table(['词典','策略','300语境有中文','任一参考原型召回','完整原型召回','严格源词性标签对应','候选证据组合均值'],[
        [NAMES[s],t,pct(v['coverage']['zh']['rate']),pct(v['lemmaRecall']),pct(v['completeLemmaRecall']),pct(v['lemmaPosRecall']),f"{v['coverage']['candidateMean']:.2f}"] for s in SOURCES for t,v in morph[s].items()])
    context_table=table(['词典','已确认语境义匹配','已确认不匹配','未确定','保守义项召回','第一义正确 / 错误 / 未确定','第一义正确率'],[
        [NAMES[s],review['sources'][s]['senseRecall']['yes'],review['sources'][s]['senseRecall']['no'],review['sources'][s]['senseRecall']['unknown'],pct(review['sources'][s]['senseRecall']['conservativeRate']),f"{review['sources'][s]['firstAccuracy']['yes']} / {review['sources'][s]['firstAccuracy']['no']} / {review['sources'][s]['firstAccuracy']['unknown']}",pct(review['sources'][s]['firstAccuracy']['conservativeRate'])] for s in SOURCES])
    combo_table=table(['方案','不同词形有中文','新增中文候选词形','新增中频 / 低频','出现次数加权新增'],[
        ['OALD10 离线原生＋LemmInflect',pct(combined['oald10+ecdict']['bands']['all']['primaryZh']/8485),0,'—',0],
        ['LDOCE 离线原生＋LemmInflect',pct(combined['ldoce+ecdict']['bands']['all']['primaryZh']/8485),0,'—',0],
        ['ECDICT T2',pct(coverage['ecdict']['T2']['overall']['zh']['rate']),0,'—',0],
        *[[NAMES[s]+'＋ECDICT',pct(combined[s+'+ecdict']['bands']['all']['combinedZh']/8485),combined[s+'+ecdict']['bands']['all']['newZh'],str(combined[s+'+ecdict']['bands']['middle']['newZh'])+' / '+str(combined[s+'+ecdict']['bands']['low']['newZh']),combined[s+'+ecdict']['bands']['all']['weightedNewZh']] for s in ['oald10','ldoce']]])
    perf_table=table(['查询操作','测量数','P50 ms','P95 ms'],[[k,v['n'],v['p50Ms'],v['p95Ms']] for k,v in performance['metrics'].items()])
    decision='''# 选型决策（研究优先建议）

优先推荐 **OALD10 为主词典，LemmInflect 离线词形索引＋明确原生词形关系为查询底座，保留词典导航候选；ECDICT 作为受限的实词补充候选**。保留每条来源、真实词条/义项及粒度，不强行合并。LDOCE 是有实测依据的备选，不同时默认接入两份学习词典。

这是技术优先路线，尚不构成公开产品上线准入。三份本机数据的内容授权获取链均未确认；第一释义目标也尚未达到。

1. **主词典：OALD10。** 本轮 T2 的不同词形、语料中频及低频覆盖均高于 LDOCE，200 项中的低频/文学词初筛较完整；现成包可提取明确义项、中英内容、词性及部分译文来源标记。其较高的原始覆盖降低了依赖副词根词推断及补充数据的程度。代价是展示层适配必须处理编号头部定义，导航路由和语境短语检索仍需认真接入。
2. **补充词典：建议受限保留 ECDICT，而不把全部补充返回视为成功。** 实测有新增实词和技术词；优先先利用主词典已有导航。语法词、缩约、永久身份以及低可信条目不交给 ECDICT 决定。主词典已满足当前原型/词性时不堆叠重复义项；缺少相应原型/词性时允许补充来源独立出现。
3. **ECDICT 的角色：词条级中文补充。** 不作为主学习词典，不把中英文长字符串配成虚假义项，不把自身 exchange 直接当不可撤销的身份。
4. **需要 LemmInflect：需要，优先离线。** 词典式多原型和不规则形式可直接利用；OOV 推测单列。离线索引证明可供 Java 查询，免去正式查词链路的 Python 依赖；当前前向索引与逆向 API 有四处差异，需要按锁定资源完善导出并复核，不写单词特例。
5. **需要 spaCy：本轮验证和后续排序试验需要；当前不建议把完整模型放入每次正式查词路径。** 它能增加位置准确的语境候选，尚未证明第一释义排序收益；弯引号缩约、短语和部分成分恢复仍有缺口，lemma/POS 不等于绝对身份。
6. **部署选择：A 为默认，保留 C 的演进空间。** Java 查询离线索引及词典；有独立证据证明收益后，再决定导入时批量分析或按需上下文分析。B 运行时 Python 服务增加部署/模型维护成本，本轮不部署。
7. **直接利用成熟能力：** Yomitan 的结构与导航格式、现有转换包，ECDICT SQLite/exchange，LemmInflect 字典式候选与屈折 API，spaCy 分词/词性/lemma/实体分析，以及现有 Readict EPUB 管线与选词位置。
8. **专用转换器：** 需要本轮已经实现的小型结构适配器与来源校验；当前证据不支持重新开发大型 MDX/HTML 转换器。无法恢复的细节按缺损记录，必要时向上游取得有授权的 IR。
9. **后续涉及模块：** 词典导入/离线构建、Java DictionaryProvider 与查询映射、查词结果的来源/粒度契约。音频按真实 headword 与独立音频集关联；现有包没有可直接验收的音频资源。收藏依赖稳定 senseId，ECDICT 词条级结果不能冒充义项，需在后续契约任务中明确收藏粒度。查词卡片只作必要适配，本轮不改正式代码。
10. **优势和局限：** OALD10 覆盖与显式义项适配较强；LDOCE 在本轮单词候选池中有更好的语境义可达性（保守 95.00%，OALD10 为 92.33%），是必须保留的备选证据。ECDICT 有覆盖收益及粒度、词性和语义噪声；全部方案都没有达到 90% 第一义目标。不能宣称牛津在中文语义上全面胜过朗文。

备选方案是 **LDOCE＋同一离线形态底座＋受限 ECDICT**。当授权/更新条件更好，或相同导航与排序能力下独立语境复核证明朗文优势时，采用该备选。当前不引入第三方运行时搜索集群、向量数据库、知识图谱或全量跨词典义项融合。
'''
    next_plan='''# 下一步最小开发与补充验证

## 先解决的证据与准入

- 获取拟公开服务版本的内容授权与更新条件，保留数据摘要、取得渠道及许可记录。转换器代码许可与词典内容许可分别核实；未确认时不切换生产数据集。
- 对 300 条已有 AI 参考/盲审结果做独立人工复核，优先全部未确定、第一义错误、词性冲突、缩约/短语及至少一部分已判正确的样本。另补独立、未用于调参的跨书语境；不能只复核失败项后外推准确率。
- 本轮语境中低频合计仅 98 条，低频仅 19 条。最小新增验证应补 150 条普通中低频语境（中、低各 75），不用于适配调整，并复核原型、词性、可接受解释和真实歧义；它们不替代对已有 AI 参考错误的复核。
- 恢复第三本 EPUB 的合法处理能力后作为新基线独立重跑；本轮失败源是导航文件 DOCTYPE 与既有安全解析规则冲突，不降低 XML 安全限制绕过。

## 有边界的小实验

- 以源导航作为检索候选，单独保存 query 与 target；对拼写变体、别名、派生词、词性变化分别审核。不能把 acquiescence→acquiesce 这样的导航自动变成同一名词义项。先验证收益，再决定 ECDICT 的实际缺口补充范围。
- 为现有 20 条冻结短语和对应真实位置接入结构化短语查询；为 300 语境比较“源顺序”和“原型/POS 候选排序”，保留精确候选和歧义。用新独立集评价第一义，不用参考答案直接排序。
- 对 ASCII/弯引号缩约单列测试。成熟 tokenizer 的 norm 能处理部分否定，’d/’s 仍需保留合法多候选与上下文不确定性，不硬编码成唯一身份。
- 用锁定 LemmInflect 资源导出可重复的反向词形索引，处理前向证明中的四处 API 差异；执行同一组候选质量、实际新增词义和 Java 读取性能验证。
- 对 ECDICT 仅作受限实词/词条级补充，对新增候选审核上下文含义和来源；不能用它补回基础语法词就宣称中低频达标。

## 正式开发边界

后续另立 CR/ADR 与实现任务，再设计 DictionaryProvider、导入契约、来源/粒度展示及收藏快照的小步变更。现有接口要求 senseId，必须允许真实粒度或明确限制可收藏对象，不能伪造 ECDICT senseId。音频复用需单独校验 headword 与数据集，不能从音标存在推断音频可播。

本轮已完成可执行比较和优先路线，未完成正式接入、人工语义验收或公开内容授权。接入成本先以本实验共享适配器、导入耗时、数据库和查询数据为依据；正式工期、HTTP/MySQL 性能须在后续任务实测，不虚构估时。
'''
    md('decision.md',decision);md('next-development-plan.md',next_plan)
    md('dictionary-structure-review.md',f'''# 词典结构分析

{raw_table}

行数是包记录/数据库记录，不是独立词汇。不同索引键也包含导航、变体、短语、专名和词形。`structure-statistics.json` 保留全量初版结构快照，用于说明适配演进；其中内容角色/英文提取计数不是最终语义覆盖。最终查询闭包已从原始输入重新投影并逐项复核，见 `projection-replay-validation.json`，不将未经最终全源复核的内容计数伪装成“有效独立词汇总量”。

## OALD10

本机是已解包 format-3，不是 MDX。term 行保存词头路由、标签、定义数组和 sequence；oald-sense / oald-sense-single 给出义项边界，部分英文定义在编号头部的 oald-head-main 中。中文可在 oald-chn 或头部 lang=zh；示例、标签、音标和屈折展示独立提取。词条/义项 ID 直接定位 bank 行及 structured-content 路径，不跨词典对齐。

纯过去式、分词、复数或缩约说明不计独立释义。无类型 redirect 保留为导航，T1 只采用明确原生形态关系。look after→look-after、ought→ought-to、makeup→make-up 表明索引路由键并不总等于用户的展示拼写；导航缺席不能据此断言源词典无词。make-up 本身又可有名词/短语动词身份，不能全局把连字符替成空格来合并。

包中有人工校译/AI 来源标记；上游 IR 区分官方与贡献者，输出层可能合并贡献者标签，无标记不证明官方来源。当前适配的义项范围来源标记也可能包含例句标记，未宣称完成定义级译文归因审计。没有本机 MDX/IR 对照，无法量化上游转换损失。现成包足够做最小实验，暂不重做 MDX。

## LDOCE

同一 term 行可含多个 ld-entry；词性跟随最近 entry，义项与子义项用 ld-sense 家族表示。ld-def / ld-defcn、ld-ex / ld-excn、ld-gram 可以直接读取。父义项提取不吞并子义项。多个定义块同属源义项时保留在同一容器，不声称每一行中英文一一对齐。源 owner 路径单列保存，派生词族或语料面板不自动成为独立词义。

angrily→angry、acquiescence→acquiesce/acquiescent 属于实际导航，目标词性与被查词可能不同。短语常以占位词 somebody/something 表示；普通精确字符串不足以衡量全部短语能力。当前包可以适配，未发现必须重做原始 HTML 的必要；维护成本为中等，不能仅据总行数或审计脚本存在宣称语义完整。

## ECDICT

实际字段为 id/word/sw/phonetic/definition/translation/pos/collins/oxford/tag/bnc/frq/exchange/detail/audio。word 有 NOCASE UNIQUE 约束，不代表内容不重复或每行都是独立英语词汇。definition 和 translation 没有可证明的义项对齐；中文按行保留，词性前缀只在明确时识别，英文仍为词条级。exchange 的 0 为当前词形指向原型，其余 p/d/i/3/r/t/s 为词头到形态，需要反向索引。它们是源证据，不自动证明关系和永久身份。

`ecdict-field-profile.json` 记录非空字段与网络标签数量。网络标签仅是文字来源提示，不直接等同低质量。已见语义深度不足、词性标签错误和源信息混杂案例；适合作补充，不能生成虚假 sense。音频字段本机非空数为 0。

## 提取损失与资源

逐文件清单见 `source-inventory.json`。两份包有音标/例句/语法等内容；当前本机输入没有可直接播放验收的音频资源。音标存在和发音质量、发音资源可用是不同指标。源码阅读定位并修正了纯词形说明及 OALD 头部定义提取问题，回归测试覆盖这些结构；仍未声称完成全部展示面板、原 MDX 或所有译文归属的无损转换证明。
''')
    md('dictionary-quality-review.md',f'''# 词典质量审核

200 项冻结样本中 166 项来自实际 EPUB，34 项为补充典型案例；八类数量为 25/35/35/30/20/20/15/20。三份词典使用相同查询，结构结果在 `quality-sample-results.json`，AI 首个可用中文片段初筛记录在 `quality-screen-review.json`。

{raw_table}

这 600 个查询/来源组合的初筛只覆盖展示片段、明显问题和结构信息，不等于十个维度全部语义验收。完整常见义项、所有定义配对、音标准确性、真实音频播放和原 MDX 转换损失仍未全面审核。不存在“结构有中文就语义通过”的评分。

两份学习词典多数初筛中文表达自然、义项细分和例句更有学习价值。ECDICT 常能给出简明中文，但词条级列表难以对应独立义项；如 wistful 的情感色彩、exquisite 的强烈感受义可能不足。wasn’t 的 prep 标签、well-being 的 a. 标签需要处置；evening 混入其他词形/词性内容须进一步复核。这些是抽样问题，不外推为整源错误率。

## 真实语境 AI 初审

先形成独立参考答案，再显示匿名 A/B/C 候选。审核比较实际语义，不要求逐字相同；可接受同一核心意义的自然表达，轻动词构式和比较级的接受边界写在逐条评语中。900 个来源/语境组合保留显式判断和匹配源地址，未确定不计成功。

{context_table}

保守义项召回 = 已确认匹配/300；第一义同样以 300 为分母，未知不算正确。可理解性仅对已经显式识别并理解的匹配中文予以确认，不由非空结构推断；这不是独立的全词典自然性得分。第一义错误代表不适合当前语境，不能当作原词典错译。严重源语义错误未作穷尽审计，不能把未知写为零错误率。

独立参考和初审由同一会话 AI 完成，模型仅能记录为 GPT-6 会话模型族，精确快照不可得；没有人工复核。匿名标签隐藏名称，但格式可能暴露来源。原 60 条留出中 30 条曾用于发现角色问题，已排除独立测试声明；其余 30 条未用于调参，且后续开发集/源码格式修正后中文候选视图不变。它们仅来自 Flipped，不能当作 60 条跨书独立验收。

初版参考的 ambiguity 字段标记多个原型/词性或缩约成分，不能单独当作“真实语义歧义已确认”。完整原型指标另外区分缩约组成与可接受备选，未用该布尔值替代语义裁决。minute 的时长解释等边界保留未知，不事后改参考以提高分数；真实歧义仍需独立复核。

## 补充释义核查

另外冻结 30 个主词典/缺词查询组合，在显示 ECDICT 结果前从真实语境形成参考；24 对初审可用，6 对不适用或不属于普通英语词收益，详见 `supplement-semantic-audit.json`。有重复单词跨主词典出现，不能把 24/30 当作全局补充精度。vibe 的“感应”不能解释当前气氛；域名、出版社名和外语词组片段不算普通词覆盖收益。多数案例本来有主词典导航，因此也不能把全部收益归给新增词典。
''')
    md('context-review-summary.md',f'''# 真实语境审核摘要

{context_table}

原始参考见 `context-reference-freeze.json`，900 个判断见 `context-review-results.json`，统计及局限见同名 JSON。审核范围为 300 个固定位置；原型/POS 的自动检查不能替代这组语义判断。第一义采用精确优先和原顺序，没有实现语境义项排序。人工复核尚未完成。
''')
    md('README.md','''# M02-R02 实验与验收证据

总报告：[词典数据源与查询技术选型报告](../../../../docs/technical/research/M02-R02-词典数据源与查询技术选型报告.md)。

复现入口在 `readict-design/lexical-lab/README.md`。这里保存可提交的输入摘要、冻结样本定位、独立参考、显式 AI 判断、矩阵、性能和研究结论。原文、完整词义、逐词原始结果、上游检出、数据库和依赖只留在忽略目录。

- `source-inventory.json`、`upstream-lock.json`、`upstream-project-review.md`：输入与源码证据。
- `sample-freeze.json`、`frequency-freeze.json`、`context-reference-freeze.json`：冻结评价口径。
- `corpus-summary.json`、`epub-failure-diagnostic.json`：全部输入尝试及失败。
- `dictionary-coverage.json`：T0/T1/T2 全量；`morphology-comparison.json`：300 语境的 3×5 矩阵。
- `context-review-summary.json`、`context-review-results.json`：AI 语义初审及不确定性；不是人工验收。
- `navigation-candidate-probe.json`：无类型导航的候选可达性，不是身份或有效覆盖证明。
- `combined-dictionary-comparison.json`、`supplement-semantic-audit.json`：组合结构收益和新增含义抽查。
- `offline-index-summary.json`、`performance-summary.json`：实际离线索引与实验 SQLite 性能。
- `projection-replay-validation.json`、`review-evidence-rebinding.json`：最终查询闭包重放与审核地址一致性。
- `decision.md`、`next-development-plan.md`：优先建议及最小补充工作；`run-manifest.json` 关联本轮摘要。

`structure-statistics.json` 是适配演进中的全源结构快照，内容角色计数不作为最终语义覆盖；最终查询数据已由当前适配器直接从原始输入重放验证。新运行应归档本轮证据，不能改写冻结样本后沿用本轮结论。
''')
    overview=table(['指标','OALD10','LDOCE','ECDICT'],[
        ['原始数据质量','学习词典结构；混合译文来源待审','学习词典结构；导航/派生粒度待审','大词条库；来源/词性/条目级内容混杂'],
        ['结构适配程度','可直接适配；头部定义和路由需处理','可直接适配；owner/子义项/派生导航需处理','SQLite 接入简单；没有可靠 sense 对齐'],
        ['中文释义准确性','AI 样本初筛，多数自然；未作全面验收','AI 样本初筛，多数自然；未作全面验收','可作词条级补充；已见当前语境缺义'],
        ['义项组织','源义项边界与路径明确','源 entry/sense 边界，部分多块同容器','entry 粒度保留'],
        ['原始词形中文覆盖 T0',*[pct(coverage[s]['T0']['overall']['zh']['rate']) for s in SOURCES]],
        ['形态后中文覆盖 T2',*[pct(coverage[s]['T2']['overall']['zh']['rate']) for s in SOURCES]],
        ['中频 / 低频 T2',*[pct(coverage[s]['T2']['bands']['middle']['zh']['rate'])+' / '+pct(coverage[s]['T2']['bands']['low']['zh']['rate']) for s in SOURCES]],
        ['语境义召回（保守 AI）',*[pct(review['sources'][s]['senseRecall']['conservativeRate']) for s in SOURCES]],
        ['第一义正确率（保守 AI）',*[pct(review['sources'][s]['firstAccuracy']['conservativeRate']) for s in SOURCES]],
        ['短语/习语','存在；导航键/占位形式需检索','存在；主词内和占位形式较多','有短语字符串；粒度与准确性不均'],
        ['精确查询 P95 ms',*[performance['metrics'][s+'/exact']['p95Ms'] for s in SOURCES]],
        ['开发维护成本','中等；最小结构适配，无需重写 MDX','中等；最小结构适配，无需重写 HTML','导入低；质量与粒度处理有额外成本'],
        ['内容授权及长期更新','UNKNOWN，公开上线未准入','UNKNOWN，公开上线未准入','本机 DB UNKNOWN，不能由仓库 MIT 推定']])
    report=f'''# M02-R02：词典数据源与查询技术选型报告

日期：2026-12-04。状态：已执行实验并形成有条件的技术优先建议；没有进行正式应用切换、人工语义验收或内容授权确认。

## 1. 推荐结论

**优先采用 OALD10 主词典＋离线 LemmInflect/明确原生形态索引，保留源导航候选；ECDICT 作受限实词补充，LDOCE 为备选。** 正式查词默认由 Java 读取离线数据。本轮不引入正式 Python NLP 服务。spaCy 保留为语境分析和后续排序实验工具。

依据是 OALD10 在当前语料中更高的原型候选后覆盖、较明确的义项结构和较完整的文学词初筛。LDOCE 的 300 语境义项可达性更好，差异没有被隐藏；但其部分普通副词导航到形容词，不能直接算作同词性释义。ECDICT 能补缺，也已验证存在不适用释义，不能无条件接管首义。

**这不是“质量目标已全部达成”的结论。** 原始词典内容授权均不明；第一释义正确率约 51%—54%，未达到 90%；第三本书导入失败，普通中低频词的全量语义覆盖尚未证明。优先路线与尚缺证据分别列明，不以性能或总行数抵消这些问题。

## 2. 输入、版本与执行边界

实验工程位于设计仓库 `lexical-lab/`，输入为 `dictionary-data/` 和 `epub/`。没有修改正式 readict-app、MySQL、活动词典、收藏或大规模前端。

{raw_table}

OALD10 包自述 revision 2026.08.23、源数据 2026.08.23.1432、转换器 v3.3.0；LDOCE 自述 LDOCE5++ V2.15、revision 2026.10.19、转换器 v1.1.0。它们是包内声明，转换提交和取得链仍 UNKNOWN。ECDICT 为实际 SQLite，3,402,564 行，不能将其称作相同数量的独立英语学习词汇。

逐文件名称、大小、SHA256、元数据和资源状态见 [source-inventory.json](../../../validation/implementation/m02/lexical-r02/source-inventory.json)。七个指定项目均检出并阅读相关源码/测试，提交及文件摘要见 [上游研究](../../../validation/implementation/m02/lexical-r02/upstream-project-review.md)。代码许可分别核查，未把代码开源许可等同商业词典内容授权。

## 3. EPUB 与冻结评价

实际扫描 3 本 EPUB；And Then There Were None、Flipped 成功，Procrastination 失败。失败码 EPUB_INVALID_XHTML，独立诊断发现导航资源 OEBPS/html/9781433840340-nav.xhtml 的 DOCTYPE 与生产 XmlSupport 禁止 DTD 的规则冲突；没有绕过或静默排除。

成功两本共有 **{corpus['selectableOccurrences']:,} 次产品可选单词、{corpus['uniqueForms']:,} 个不同查询词形**。直接编译并调用正式 Java EPUB 清洗/索引源码，Node 调用原 wordAt；校验文本摘要、UTF-16 长度、选中位置和重复拼写位置，不用另一套分词替代产品行为。

高频/中频/低频在看结果前按不同词形频次排名前 10%、接续 30%、剩余 60% 冻结，同频按 UTF-8 字节排序。它是两本书内部频率，不是通用词频或“普通词”的保证。原始分母保留专名、所有格、古旧词、缩约、困难词及片段，分类不明时不删词。专名全量身份未得到独立确认，正字法大写标记不冒充 NER 真值。

200 项代表样本按八类数量冻结，覆盖 197 个不同查询，166 项来自 EPUB，34 项为典型补充。300 条真实语境覆盖 122 个不同词形，其中高频 202 条、中频 79 条、低频 19 条，偏向高频多义/形态难例，不能据此证明中低频普通词的语义指标。不同语境不以拼写缓存，共享句子不会跨开发/留出集。参考原型、词性、中文核心义和歧义先于候选提取保存。

原 60 条留出中的 30 条被用于发现角色分类问题，已披露并从独立声明中剔除；余下 30 条未用于调参，来自 Flipped。后续从源码/开发集修正格式后，审核所用中文候选视图保持不变。该集合规模和单书来源不足以作广泛验收。全部原文、词义和逐词结果只在本机忽略目录，提交定位、摘要和独立评语。

## 4. 最小适配与结构发现

OALD10 和 LDOCE 都可以直接读取现成 structured-content。OALD 部分英文定义在 oald-head-main 内，中文在独立块或头部；LDOCE 需要按最近 ld-entry 保留词性/同形身份，并分开父子义项。英文定义、中文翻译、例句、标签、音标、显式词形和导航分别保留。源路径作为稳定定位，不按不同词典强配义项。

ECDICT 保留词条级定义/翻译及可识别词性分组；exchange 方向按真实字段处理，其他附加字段缺失不拒绝整条有效内容。明确的纯词形/缩约说明不会计为独立词义，复合说明也不伪造中文释义。全源结构计数是适配演进快照；最终统计用到的所有查询及候选闭包已经当前适配器从原始输入重放，通过零差异核验。

导航是关键：look after→look-after、analog→analogue、granddad→grandad、angrily→angry 都实际存在。它们可以带来检索候选，但最后一例有词性变化；不能把导航一概合并成原型身份，亦不能把严格基线的导航未采用误说成源词典无词。200 项额外导航探查中，OALD10 有 32 项、LDOCE 有 24 项可带来额外中文候选，尚不代表这些候选语义均正确。

详见 [结构报告](../../../validation/implementation/m02/lexical-r02/dictionary-structure-review.md)。当前无需重做大型 MDX/HTML 转换器，仍需小型适配、来源和归属验证。

## 5. 全量基础覆盖（两本成功书籍）

T0 仅精确词头；T1 精确＋明确原生词形/说明；T2 精确＋LemmInflect 词典式候选。无类型导航不计可信形态命中，因此这些是严格基线；导航候选另报，不冒充同词性有效覆盖。

{cover_table}

JSON 同时保存原始索引命中、独立内容、有效中文、仅英文、仅词形、仅引用/导航和未命中，以及每书和特殊形式切片。中文覆盖为明确内容角色下的结构可用性，仍需语境审查；不是逐条语义正确率。未全量人工确认“普通原型/普通变形/普通中低频”身份，不能用原始词形分层直接宣称这些产品目标达标。

以下角色分层只由冻结的 LemmInflect 字典候选决定，不按某份词典命中与否划分；允许双身份，未确定项保留。它与“普通词语义身份”是不同证据。

{roles_table}

## 6. 三词典 × 五策略

T3 为精确＋spaCy 目标位置 lemma/POS；T4 为原生、LemmInflect 和 spaCy 的联合候选，精确结果及歧义始终保留。T3/T4 仅在 300 条冻结语境运行，未冒充全书语境分析。

{matrix}

“任一参考原型”可能只找到缩约的一部分；完整原型召回对缩约要求全部参考成分，对真正原型备选接受任一。严格源词性对应是归一标签与 AI UPOS 的一致性，不是全面词性正确率；如系词、限定词/代词的词典分类差异会影响数字。候选均值是 lemma/POS/证据组合数量，不等于不同 SQL 查询数。新增非参考候选单列为语境噪声，不一概宣称非法形态关系。

LemmInflect 实测保留 saw 的 saw/see 等多候选、不同 POS、不规则形态；OOV 另测、不进入可信 T2/T4。spaCy 直接输出 token、POS、语法特征、实体及位置，存在缩约成分缺失和弯引号差异；不能仅凭得到任意 lemma 判定成功。没有精确义项被候选覆盖删除，但首义仍可能不适合原句。

直接模型与 AI 参考的对照中，{model_quality['spaCyCompleteAcceptedLemma']}/300 条的完整原型成分符合参考，{model_quality['spaCyAllTargetTokenPosAccepted']}/300 条的全部目标 token POS 属于参考允许集合；这不是独立人工模型准确率。实体标签只记录观察值，未取得全量人名/地名真值，实体准确率仍 UNKNOWN。详细新增候选与非当前语境候选数量见矩阵 JSON，合法的其他分析不会被简单标成非法词形。

离线证明：从 {offline['inputHeadwords']:,} 个学习词典单词头生成 {offline['formEdges']:,} 条候选边、{offline['distinctSurfaces']:,} 种表面形式，SQLite 约 {offline['bytes']/1024**2:.2f} MiB，构建 {offline['buildSeconds']:.2f} 秒。相对逆向 API 的有效非自身候选对，前向证明覆盖 {offline['reverseComparison']['coveredPairs']}/{offline['reverseComparison']['expectedPairs']}（{pct(offline['reverseComparison']['pairRecall'])}），四处差异原样保留。这是低成本部署可行性证明，不是所有英语词形/语义的正确率。

## 7. 真实语境义与第一义

{context_table}

这是同一会话 AI 初审，没有人工复核或精确模型快照，不能当作独立专家金标准。保守率以全部 300 条为分母；未确定不算通过。300 样本有目的地选择现象，并非总体无偏估计。独立 30 条中，两份学习词典的语境义均被初审找到；首义仍分别只有 19/30（OALD10）、21/30（LDOCE），ECDICT 为 22/30。这不改变整体第一义目标未达到的结论。

felt、left、thought、found、present 等说明“有正确候选”和“默认第一义正确”差距明显；take 的同句多位置、wind up 等短语也必须按实际选中位置和语境判断。当前没有实现语境排序，不用正确释义藏在列表里替代首义准确。

可理解性仅在已显式理解的匹配中文上确认，没有独立的整词典自然性分数；明显语境不适用的首义已计错误，源词典严重误译率仍 UNKNOWN，不能因没有全面审核而写成零。200 项结构/片段初筛、900 个语境判断、补充审核及全部局限见 [质量报告](../../../validation/implementation/m02/lexical-r02/dictionary-quality-review.md)。

## 8. 单词典与组合

{combo_table}

组合全量使用不含 NLP 的“原生＋LemmInflect”联集；300 语境的组合审核另列。新增只是可用候选，不等于正确补充。主词典优先，补充按独立来源保留，并检查缺原型/词性；未知词性不伪装成新增词性。

冻结的 30 个缺词/主词典组合抽查中 24 对中文初审可用，涵盖无法解释的、湿度计、认真负责地等；存在重复单词，不外推精度。vibe、cryin 的当前语境不能由所返片段可靠解释，域名/出版社/外语词组片段不当作普通词收益。多数例子已有主词典导航，说明应先用好现有数据。受限 ECDICT 补充有价值，但当前原始新增数同时包含基本语法、变体和特殊形式，不能拿它宣称中低频普通词已达标。

## 9. 性能与维护成本

{perf_table}

每项同一批 1,000 个固定查询词，预热后五轮，原始 SQL 查询避免把 Python LRU 命中当成 SQLite 性能。这里只测元数据读取，没有模拟网络、MySQL、整段释义渲染或并发服务。SQLite 投影体积 {performance['databaseBytes']/1024**3:.2f} GiB，包含完整实验 JSON，不能作为最终数据库体积预测。

NLP 模型加载和单句/批量时间、峰值工作集及环境见 performance-summary.json；最近一次 300 语境批量为 {load(OUT/'nlp-runtime.json')['contextBatchSeconds']:.2f} 秒。模型额外内存和 Python 环境成本实际存在。源导入耗时也记录在 JSON，初版全量导入峰值内存未完整采样，标为未知，不能拿元数据查询进程内存代替导入峰值。

适配器共享 structured-content 遍历，按源语义类名提取；没有继续 COL 专用机制，也没有把实验移入正式应用。源码/数据更新时先比较包元数据、摘要、结构和同一冻结语料，不保证任意新版本免适配。

## 10. 对比矩阵、权重与准入

{overview}

权重在评分前冻结为 25/20/15/15/10/5/10，分别对应中文、覆盖、语境、结构、维护、性能、授权更新。此次没有为尚缺全面语义证据/授权证据的项目编造分数或加权总分；优先路线依据可比较的实测覆盖、结构、语境和成本，并明确 LDOCE 的相对语境优势。内容授权、可靠取得及严重语义问题是独立门槛，不被其他高分抵消。

期望的普通原型/变形 98%、普通中低频 95% 尚缺全量独立身份/语义分类；不能用全词形或出现次数加权覆盖代替。OALD10 的 300 样本保守语境召回未到 95%，LDOCE 达到该样本上的 95% 但未经人工独立确认；三个方案都未达到 90% 第一义。已知标签错误、上下文不适用和未知项保留在证据中。

## 11. 最终十项回答与下一步

{decision.removeprefix('# 选型决策（研究优先建议）').strip()}

最小缺失证据是公开内容授权、独立人工语义复核、第三本书的新基线、导航/短语和排序的独立增益。后续工作见 [下一步计划](../../../validation/implementation/m02/lexical-r02/next-development-plan.md)，不把这些未完成能力写成已交付的正式产品功能。

## 12. 复现与交付

实验入口和锁定依赖在 `lexical-lab/README.md`；适配、语料、形态、质量、导航、组合、离线索引、重放和性能均可分阶段执行。语义判断是显式 AI 证据文件，不是重跑脚本就自动完成新语义审核。

本轮执行 11 项有意义的回归测试，全部通过；依赖检查通过；最终查询闭包重放零差异。`run-manifest.json` 关联输入、代码、参考、判断和输出摘要。原始商业词典、完整释义/正文、模型及大型产物不提交 Git。仅提交本任务成果，保留其他未提交改动，并按仓库约定使用中文提交、推送当前分支。
'''
    target=ROOT.parent/'docs/technical/research/M02-R02-词典数据源与查询技术选型报告.md'
    target.parent.mkdir(parents=True,exist_ok=True);target.write_text(report,encoding='utf8')
    # Final source/experiment fingerprints; outputs are timestamped by a run manifest, not by editing freezes.
    inputs={'inventorySha256':file_hash(OUT/'source-inventory.json'),'corpusSha256':file_hash(OUT/'corpus-summary.json'),'configSha256':file_hash(ROOT/'config.json'),'requirementsSha256':file_hash(ROOT/'requirements.lock'),'referenceSha256':file_hash(OUT/'context-reference-freeze.json'),'judgmentsSha256':file_hash(ROOT/'context-judgments.tsv')}
    code_paths=[*ROOT.glob('*.py'),*ROOT.glob('*.mjs'),*ROOT.glob('*.toml'),*(ROOT/'java').glob('*.java'),*(ROOT/'tests').glob('*.py')]
    code={p.relative_to(ROOT).as_posix():file_hash(p) for p in sorted(code_paths)}
    save(OUT/'run-manifest.json',{'runId':digest(json.dumps(inputs,sort_keys=True))[:16],'recordedAtUtc':datetime.datetime.now(datetime.timezone.utc).isoformat(),'clientDate':'2026-12-04','inputs':inputs,'codeSha256':code,'outputsSha256':{p.name:file_hash(p) for p in sorted(OUT.iterdir()) if p.is_file() and p.name!='run-manifest.json'},'reportSha256':file_hash(target),'status':'executed research; conditional technical recommendation; human validation and public content authorization incomplete'})
    print('Research report generated:',target.name)

if __name__=='__main__':main()
