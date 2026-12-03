# Q01-04 共享解析索引与词汇身份实验 E03 实际执行报告

日期：2026-12-03。应用起点 `8fffa33`、设计起点 `80ae542`；两仓库分支 `q01-04-shared-index-identity-e03`。关联：[总计划](../../../../docs/technical/implementation/M02-Q01-COL词典覆盖质量优化设计与执行计划.md)、[E02 报告](../coverage-q01-03-e02-2026-12-02/README.md)、[E01 身份审计](../coverage-q01-02-e01-2026-12-02/mapping-identity-review.json)。

## 1. 结论和采用状态

**E03 离线工程实验与本报告所列验证已完成；正式词典采用仍阻断。** 修复了必要引用被 WARNING 遮蔽的问题，共享解析到具体组件，停止用引用可达性冒充 lemma 等价，并输出逐映射采用／拒绝流水。原有四种模式维持历史行为，不倒改已有结果。

组合模式保留 93,346 个组件、152,426 个义项候选，形成 42,729 条保守映射候选。相对 E01+E02，153 个组件因完整记录质量约束被隔离；其余共同组件的核心字段变化为 0。映射新增 19 条、移除 31,806 条，净减少 31,787；不是“移除全部都是源文错误”，其中大量为原来不能精确表达词性／义项范围的正确关系，现改为待解决。

固定50词结构投影为40 FOUND、8 AMBIGUOUS、2 NOT_FOUND。books、reads 因目标组件含多种词性而暂不生成全组件映射。这个结果**不是准确率提升**，歧义减少也不是验收目标；部分关系-only组件仍保留为原始结构证据，部分合法原型因作用域契约未解决而未进入可信映射，详见第6节。

没有启用 PARTIAL_ENTRY、生成正式包、连接数据库、运行迁移、导入或激活，也没有修改收藏、正式 Java 或前端。所有新结果 diagnosticOnly=true、releaseEligible=false。当前正式软件与旧数据集不变。

## 2. 实现及实验隔离

### 2.1 边身份、统计与采用分离

新增 SharedIndex 和稳定边标识。edgeId 包含源序号、区域、组件、源坐标、关系序号、目标序号和字面目标；issueId 再包含边、问题类型和分支。相同区域的不同边不再互相去重。

E03 先计算必要边失败及固定点，再输出独立问题明细；最终采用使用阻断集合和 ERROR，而不是问题去重是否留下了一条记录。可选问题只成为 WARNING，不能覆盖必要关系 ERROR。组件和分支用于精确解释，最终仍遵守整源采用政策，FAIL 中的局部内容未输出为 ENTRY。

完整边、问题及最终处置分别记录于本机 edges.jsonl、issues.jsonl、dispositions.jsonl。问题按码统计和边／分支次数是不同分母，不得将事件数当词数。

### 2.2 三层索引和统一解析

- 原始字面层：保留物理 indexKey、重复源、原始目标和顺序，未提前使用查询标准化删除标点。
- 组件层：sourceOrdinal + region + componentOrder 对应真实组件，保留声明词头、词性、来源坐标和最终可用状态。
- 查询键层：继续沿用 col-normalize-v1，仅用于查询键，不证明词汇身份。

诊断产生 resolution-index.jsonl 快照；映射审计恢复该快照，而非重建另一套只含成功源的索引。trace 的 E03 路径使用相同 SharedIndex。目标返回具体组件，词形表按拥有者组件直接解析，不再先返回源序号再广播所有组件。所有路径保留分支结果；无法证明应选哪个分支时保守拒绝，不采用“任一个成功即可”。

纯别名循环按节点路径检测；read 有独立定义时的同形时态不因此成为循环。混合有效／失败分支保留不确定性。原跳数、访问、2MiB 单源、512KiB JSONL 行、Node 512MiB 堆和1GiB RSS预算没有放宽。

### 2.3 关系语义与身份

classifyIdentity 区分屈折、同形屈折、拼写变体、缩约、派生、导航、同义和未知。明确的英文关系语法或匹配实际目标的中文关系说明才可能证明屈折。词性仍须支持对应具体目标组件；多词性／unknown 组件标记 POS_SCOPE_CONTRACT_PENDING，不推断丢失的词性。

SAME_AS、VARIANT、SEE、MDX_LINK 标签本身不授予身份等价。拼写和缩约进入独立实验类别、等待契约；同义、派生、导航不进入 lemma 等价映射。read 等同形形式保留 EVIDENCE_ONLY，不制造 self redirect。关系说明与独立定义在 experimentalIdentity 内分别标记，原始中文未删除或补写。

每次尝试在 decisions.jsonl 保存 surface／surfaceKey、真实来源、规则、坐标、解析分支、具体组件、采用／拒绝原因。ALIAS 另有 aliases.jsonl，可解析、已映射、未映射分开计数。

### 2.4 一次实际纠错与最终冻结

初次两轮映射后，检查出“明确屈折 → 中间未经证明的别名 → 最终可达组件”仍可能被采用。补充中间路径身份检查及正反夹具，实际再阻断 gane 的两条组件映射。它们属于证据不足的传递路径，不据此断言真实语言中必然无关系。

同时将同义关系明确归为拒绝，缩约／拼写契约问题归为待解决，并补齐不支持词形表的规则标记。初次目录完整保留，不计为最终映射证据；最终 -mappings-v2 在冻结源码后独立重跑两次。诊断逻辑与输出未因这次映射修正变化。见 [重复性](repeatability.json)。

## 3. 六组全量对照与复现

| 指标 | r4 | E01 | E02 | E01+E02 | E03 | E01+E02+E03 |
|---|---:|---:|---:|---:|---:|---:|
| 物理源位置 |121872|121872|121872|121872|121872|121872|
| 最终FAIL |5311|5110|5115|4897|5974|5540|
| ALIAS |3867|3884|3869|3892|3350|3375|
| 有效组件候选 |92907|93262|93127|93499|92702|93346|
| 义项候选 |149337|152171|149842|152736|148677|152426|
| 映射候选 |73624|74336|73742|74516|42538|42729|
| 固定50 FOUND |30|41|34|38|28|40|
| 固定50 AMBIGUOUS |3|5|6|12|1|8|
| 固定50 NOT_FOUND |17|4|10|0|21|2|

四种旧模式各6份诊断JSONL、forms/rejected/identity三份映射文件，与E02冻结证据逐字节一致；不是只比总数。[历史兼容](legacy-compatibility.json)。

E03和组合各两次全量诊断：8份确定性JSONL（含边和索引快照）及quality-report一致。最终各两次映射审计：forms、decisions、aliases、rejected、identity-warnings、complete逐字节一致。时间和RSS单独记录，不要求一致。

首次两种诊断约222.492／220.163秒，峰值RSS446,988,288／541,413,376字节。组合trace实际扫描121872条源、606个证据源、3轮固定点，56个输入（含保留重复），257.388秒，峰值RSS731,828,224字节。并行任务运行期间不进行单任务性能结论。诊断退出3符合不可导入语义。[完整指标](six-mode-metrics.json)、[trace记录](trace-run.json)、[验证记录](verification.json)。

原始 MDX/MDD/CSS 和锁文件首尾指纹相同；Node24.14.0、js-mdict6.0.6、parse5 8.0.0未变。

## 4. 必要引用复核及 mean

E03 与组合的独立边审计均为：**被接受但存在失败必要引用的源记录0条**。这一判断直接扫描边及最终处置，不复用issues去重计数。

原r4的15条异常全部重新核对：独立E03全部FAIL；组合全部ENTRY，其必要边已满足或经E01真实结构判为导航／可选，不是降级掩盖。逐条关系与来源见 [E03复核](e03-a-required-reference-review.json)、[组合复核](combined-e03-a-required-reference-review.json)。

mean 65740的“可选meant警告遮蔽必要know错误”已有独立顺序交换、多目标、同区域多边夹具。旧r4行为仍可复现，E03严格阻断，组合保留3组件22义项。组合的meaner/meanest映射保留；meaning/means/meant映射因为其目标组件的作用域问题待解决，不能把组件保留等同全部旧映射已批准。

153个组合旧组件的移除均对应源级阻断；共同组件核心内容变化0。映射全量增减按 surfaceKey + targetComponentKey + relation 比较，新增19、移除31806、未解释0；被保留映射的证据字段允许增加并采用E03新规则，不冒称字节兼容。全量逐键决策和差异留在本机，仓库保存摘要与哈希，可由相同输入及CLI重建。[组件差异](combined-e03-a-component-deltas.json)、[映射差异](combined-e03-a-mapping-deltas.json)。

## 5. ROOT SEE、真实原文及样本审核

旧组合801条ROOT SEE警告涉及793条物理记录，801条均匹配原始关系及坐标。120条指向多词短语，归为导航；681条仍无足够词汇身份证据，保持UNKNOWN。区域标签、词面相近和单个SEE不能升级为拼写等价。这里是结构对应及保守语义分类，不是证明681条均为错误，也不是801条已获人工语言学批准。[逐边复核](root-see-identity-review.json)。

其他根关系同样进入决策：真实原文 another name for 被识别为同义而拒绝；a variant spelling of、contraction of 分别标记拼写／缩约待契约。没有仅按标签把这些关系全部当屈折。give-and-take→give 由通用UNKNOWN规则阻断，没有词名特判。

样本过程完整留证：初次按目标分组选99条，随后发现其中8条与更早审核的连通组重叠；加上路径规则修正，全部99条转为回归，不计作最终独立保留样本。新冻结按相同源摘要或实际声明词头连通分组，排除全部既见组，得到71条、69组独立保留样本。打开正文前已验证无分组交叉；全部71条来源哈希一致。每类保留最多10组，已见组排除后明确英文屈折仅剩1条可选保留样本，不能虚报10条。原有99条回归及固定重点词另计。

执行代理已逐条查看99条回归、71条保留和19条新增映射对应22份证据中的关系／词形表原文。新增19条覆盖明确过去式、分词及比较级／最高级，全部留原始坐标和片段哈希。原始HTML和中文全文只在本机，不提交。此审核不是全词典人工准确率统计，也不是用户批准。[样本隔离](sample-isolation.json)、[回归审核](regression-original-review.json)、[独立保留审核](holdout-original-review.json)、[新增映射原文审核](addedMappings-original-review.json)。

## 6. 重点词汇身份结论

| 词 | 本轮判断 |
|---|---|
| reading | 有独立名词义项；read现在分词关系与独立reading必须分开。read混合词性映射待解决。 |
| ran | 独立源只含run过去式说明；结构组件不能直接证明ran独立lemma。 |
| running | 有独立形容词／副词／名词内容，另有run关系，不能统一归并。 |
| saw | 有锯、格言、锯的动作等独立内容，也有see过去式关系，合法多候选保留。 |
| seen | 只有see过去分词关系说明；源组件不应直接等同新lemma。 |
| better / best | 有独立内容，同时对应good/well。well可有可信目标，good混合词性仍待解决，不能宣称原型已齐全。 |
| feet | 只有foot复数说明，feet与foot两个键不等于两个独立lemma。 |
| thought | 有独立名词及think联合时态说明，think映射作用域待解决；FOUND不等于完整。 |
| left | 独立方向／剩余等内容与leave时态并存，不删除独立义项。 |
| lay | 有独立动词、形容词及名词内容；lie过去式关系不能因当前映射待解决而被遗忘。 |
| lying | lie里有独立lying名词子组件，另一lying记录仅为分词说明；不整体归并，lie关系仍待作用域解决。 |
| can't / cannot | 缩约说明保留；cannot原文英文目标缺失继续FAIL，不能用中文补目标。 |
| quick / quickly | quickly三个独立ADV子组件保留，不映射归并quick。 |
| read | 同形时态说明保留为关系证据，不生自重定向，不误判循环。 |
| give-and-take | 只有根SEE到give，不足以授予give身份；未补写释义。 |
| leave / drawn | 继续留证原文语义问题，drawn时态矛盾有实验标记，原中文没有自动更正。 |

目前固定词统计是既有lemmaKey结构投影，不是“可信独立词汇身份数”。关系-only组件仍作为源证据存在；ran/seen/feet的AMBIGUOUS可能来自说明组件，reading/lying/thought等的FOUND也可能因合法原型映射待解决。不要据本表机械合并或删除组件。本轮完成实验分类，没有迁移正式lemma身份。[组件和投影](combined-e03-a-focus-components.json)、[逐词结论](focus-identity-verdicts.json)。

## 7. 别名／映射统计及正式契约缺口

组合E03：aliasTotal=3375、aliasResolved=3375、aliasMapped=0、aliasUnmapped=3375、aliasPartial=0。已解析到内容不代表身份已证明；别名尚未自动获得可信查询入口，不能报告ALIAS成功率100%。历史801条风险与此处最终可接受ALIAS不是同一集合。

共81163次候选尝试，42779次采用尝试、12021次拒绝、26268次待解决，另95次同形证据保留；去重后42729条映射。3484次身份风险事件，78093个不同可查询键。采用次数、去重行数、源记录数不得相加。

当前正式INFLECTION/REDIRECT整组件映射无法表达混合词性中的特定义项；将所有unknown/混合词性直接当适用会重现旧错误，而现在过于保守的结果又造成books/reads等正确关系未被利用。下一阶段必须明确组件/POS/义项选择或结构拆分契约，定义关系说明是否可独立参与查询身份，以及变体/缩约如何表达。不能在本轮用错误枚举偷偷接入。

## 8. 收藏、快照、回执的影响

代码审查见 [兼容性分析](identity-compatibility.md)。本轮无正式身份变化，但正式采用前必须处理：

- user_favorite_word按user_id+lemma_key唯一。旧错误归并（如give-and-take曾指向give）不能按新实验自动拆分已有收藏，也不能按词面自动合并两个旧主体。
- 保留旧dataset、entryKey、senseKey和meaning/IPA/POS快照。旧FavoriteService.formEvidence仍可能读取保存时的数据集，不能删除旧READY来“清理无效映射”。
- FavoriteLexicalView在跨版本匹配失败时会回退快照，但也可能按同lemma最丰富源重建当前视图；身份纠错和组件拆分需额外兼容测试，不能把这个回退当作自动迁移授权。
- LookupReceiptStore当前10分钟短期回执绑定用户、书籍、artifact、dataset和义项；收藏另有持久幂等回执。旧回执不重绑定新候选，新版本只能签发其真实数据和身份。

未来契约调整需Node/Java双端显式版本、兼容夹具及发布批准，本轮只提出要求，不创建迁移。

## 9. Q01-05是否必要及后续验收

**应保留Q01-05作为条件任务，但不立即启用局部采用E04。必须先解决身份／映射契约缺口，再用真实语料决定局部采用价值。**

组合仍有5540条FAIL，其中1636条含1911个隔离组件、6681个义项候选；这些只是“有候选内容”，并不证明它们已独立可信。不能用数量直接批准PARTIAL_ENTRY。[残余统计](combined-e03-a-remaining.json)。

分开判断两类工作：①POS/义项范围映射、关系-only身份、拼写/缩约类别、诊断到正式发布的质量契约需要继续设计和批准；即使不实施局部采用也不能跳过。②真正的E04局部采用只有在分层原文审核和真实语料显示剩余损失有价值、组件能独立归属时才实施，归属风险高或收益不足则维持完整记录策略。

当前books/reads漏查由映射范围保守导致，不是PARTIAL_ENTRY能直接解决的问题。语料测试应同时记录结构候选、可信词汇身份、待解决关系和缺词原因，不能只看FOUND百分比。真实语料覆盖率、Node/Java正式包双校验、readict_test导入/查询、收藏/回执回归和正式激活均未执行，不将Q01-04完成解释为正式验收完成。

## 10. 测试、复现及交付

Node自建测试195/195通过：原156项和39项E03新增；含mean结构碰撞、顺序交换、多边多目标、必要/可选、显示冲突、混合成功/隔离分支、字面终止点、同形自指/纯循环、快照共享、词形表区域和具体组件、混合POS阻断、路径身份传递、源时态矛盾，以及真实合成MDX的diagnose→audit→trace链。convert/validate对两种新实验均拒绝。

复现入口在应用根，Node24和已安装依赖，先创建全新输出父目录：

```powershell
npm --prefix tools/dictionary-import test
New-Item -ItemType Directory -Force .artifacts/q01-04-reproduction
node --max-old-space-size=512 tools/dictionary-import/src/cli.mjs diagnose --mdx ../readict-design/dict/col/col.mdx --out .artifacts/q01-04-reproduction/e03-a --experiment e03
# diagnose 退出3是诊断不可导入语义；确认完整报告及 .partial 已移除后运行审计
node --max-old-space-size=512 tools/dictionary-import/src/cli.mjs audit-mappings --diagnostic .artifacts/q01-04-reproduction/e03-a --out .artifacts/q01-04-reproduction/e03-a-mappings
```

组合改为 --experiment e01-e02-e03；第二次使用新目录b。旧模式分别省略参数或使用e01/e02/e01-e02。禁止复用已有输出目录或改写历史证据。映射比较键为(surfaceKey,targetComponentKey,relation)，组件核心按源坐标及原文内容比较，experimentalIdentity新元信息单独计。

完整资料在应用忽略目录 `.artifacts/q01-04-20261203/`：r4/e01/e02/combined，e03-a/b、combined-e03-a/b，最终映射为各自-mappings-v2，trace-final及原文审核。Git仅保存源码、自建测试、本报告与脱敏证据／摘要哈希；一次性采样／比较脚本不提交。应用README补使用入口。设计已有原型、图片、CR改动保持原状。

中文提交分别推送任务分支，不合并main。无Java修改，不执行Maven／数据库／前端测试，也不把Node测试称为线上、页面或语料全面验收。最终状态：**E03工程实验交付；必要引用独立阻断和重复性通过；保守映射及身份契约待进一步设计，正式采用仍阻断。**

最终提交前补验：在最后冻结源码下再次完整运行四种历史模式，36份确定性文件仍与首轮及E02基线一致，见[最终历史兼容复验](final-legacy-compatibility.json)。源数据权利状态仍为UNVERIFIED，本次没有获得新的采用／分发许可。

应用提交：[a0d88dc](https://github.com/fcj0633/readict-app/commit/a0d88dcf2e96ac84ed4830b79544d2cc1c01d9ed)，已推送实验分支。设计提交以本目录Git历史为准；两者均未合并main。
