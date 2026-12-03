# 复现与算法规格

## 输入和环境

应用HEAD a0d88dcf2e96ac84ed4830b79544d2cc1c01d9ed，设计HEAD 45a95fa7be5e32e21f48813cb7ba9928d8c351a1；Node24.14.0、js-mdict6.0.6、parse5 8.0.0、Python3.10.8；独立Java范围探针使用Java21.0.10/Jackson3.1.4。详细指纹见verification.json。

MDX SHA256必须为60045536048014fa8f137ef2d1f1e85f31f0329715bb5749a4b1fb1b5f49f611。使用ParserAdapter物理顺序，不使用库排序后的单词列表。抽取原文仅针对请求ordinal，rawDecodedText经UTF8重新编码计算sourceRecordHash；与E03候选/处置逐源比对，3467源全部相同。

输入来自应用忽略目录`.artifacts/q01-04-20261203/`：

- combined、r4的candidates/dispositions和各自-mappings/forms。
- combined-e03-a的candidates/dispositions/references/edges/resolution-index；最终映射使用combined-e03-a-mappings-v2，不用早期未冻结目录。
- combined-e03-a-mapping-deltas.json使用本机完整18MB版本，不能用Git中仅有摘要/新增项的版本代替。
- combined-e03-a-component-deltas.json及固定50投影，固定词顺序取E03原50词。

一次性脚本保留于`.artifacts/q01-05a-20261203/`，指纹在verification.json。按两个仓库AGENTS.md不提交单次准备/验收脚本；提交完整分类索引、契约向量及算法供正式实现复用。本机复跑先核对指纹，在新目录运行，不覆盖E03证据或上次05A结果。

## 全量分类算法

### 移除映射

1. key=(surfaceKey,targetComponentKey,relation)，断言31806键唯一。
2. decisions按surfaceKey索引，取targetComponentKeys含相同组件的记录；保留全体decisionIds及原先顺序。
3. scope候选要求：该组件有POS_SCOPE_CONTRACT_PENDING、classification.identityProven=true、无unprovenPath、所有resolution均TARGET_PRESENT。候选独立义项暂按E03 experimentalIdentity.kind≠RELATION_STATEMENT计算，明确是provisional口径。
4. 主分类按优先级：目标不存在→TARGET_SOURCE_BLOCKED；scope候选有known POS独立候选→SCOPE_STRUCTURAL_POTENTIAL；scope候选无typed独立内容→SCOPE_WITHOUT_TYPED_INDEPENDENT_SENSE；旧工程原因组件/POS纠正→COMPONENT_OR_POS_CORRECTION；证据源阻断→EVIDENCE_SOURCE_BLOCKED；类别含SYNONYM/NAVIGATION/DERIVATION→NON_IDENTITY_RELATION；含SPELLING_VARIANT/CONTRACTION→VARIANT_OR_CONTRACTION_CONTRACT；同形证据→SAME_FORM_EVIDENCE；其它→IDENTITY_OR_PATH_UNPROVEN。
5. 程序分类全部默认NOT_INDIVIDUALLY_REVIEWED，不形成正式scope。与31个原文初审fixture按key精确相交，20条标AGENT_ORIGINAL_PARAGRAPH_REVIEW，只证明fixture中的子集。
6. TSV的decisionIdsSha256=SHA256(JSON.stringify(decisionIds))；无空格、UTF8、保持原流水顺序。用于核对完整关联，并非单个decisionId。

### 别名

只取最终aliases.jsonl的3375源，按decisionIds关联3448次尝试。在每个实际目标组件的VARIANT_INTRO notes中，检验已有candidates.surface与别名casefold精确相等；保留原范围、源hash和AM_VARIANT/ALSO_VARIANT，不按后缀/编辑距离生成候选。

主分类优先级：多词目标→PHRASE_NAVIGATION；明确INFLECTION/SAME_FORM_INFLECTION→EXPLICIT_INFLECTION；明确SPELLING_VARIANT→SPELLING_VARIANT；CONTRACTION→CONTRACTION；SYNONYM→SYNONYM_NAVIGATION；有目标交叉声明→SPELLING_VARIANT候选；其它→IDENTITY_UNKNOWN。源跨类别保留原ledgerCategories；此优先级是结构归档，不是语言学裁决。multiBranch表示至少一个尝试有多个解析结果。

272条目标交叉候选不全部获得身份批准。四个已审目标intro例单列，其他未采用。零短语导航是此集合结果，不外推全词典。

### 新FAIL和组件

newFAIL={ordinal | E03.outcome=FAIL且旧组合.outcome≠FAIL}，共643；153组件另与旧候选关联。从E03 edges取blocked边，统计直接OUT_OF_SCOPE_PHRASE、与其它失败混合、传播/其它失败；不复用issues去重计数。

ParserAdapter读取源，parse5保留坐标，找包含目标anchor起点的真实释义p。移除additional元信息，以箭头前缀计算Han+英文是否均存在，并排除明显关系断言；不匹配段落时保持未定。原ALIAS一律ROOT_REQUIRED_KEEP_ISOLATED；原ENTRY全部阻断边均有双语前缀才标ALL_BLOCKERS_APPENDED_NAVIGATION_CANDIDATES，否则仍隔离。结果517/63/63源，对旧ENTRY组件分成66/87。

这是结构筛查；正式采用还需审读定义完整性、义项归属、全部依赖并重跑固定点。段落/前缀摘要使用压缩空白后的UTF8文本，offset始终为原HTML UTF16单位。

## 范围和查询投影

reviewed-scope-fixtures中的范围来自代理原文初审，是测试fixture，不是生产词名规则。每个屈折fixture必须能找到同surface/target的已证明E03身份尝试，所有解析成功、无未证明路径。所选Sense必须属于该Entry且不是E03关系说明，另核对原段落和语法限制。

ENTRY_ALL也列senseKeys，必须等于组件独立候选全集；SENSE_SET为明确子集。completeLexicalCoverage=false，不承诺覆盖全部合法用法。

四组投影算法：

1. r4/E01+E02/E03各用实际候选/映射，exact按lemmaKey、form按surfaceKey索引，取组件全部义项，按lemmaKey集合算状态。
2. 探针以E03开始，对fixture词面且目标head为book/read/run/see/foot/think/leave/lie/good/well的映射，撤掉未获本轮范围的目标并换成fixture；其他42,713行暂留PROVISIONAL_E03_CARRYOVER。新增四个已审拼写入口。
3. 精确/映射只输出独立候选，关系说明留为源证据。按entry+providerOrder并集去重，保留exact/relation命中来源。未审源的角色仍用E03 provisional标记，不据此批准全量身份。
4. 空lemma集合NOT_FOUND，一个FOUND，多个AMBIGUOUS；固定50分母不变，6个扩展词单列。

20项投影不变量包含books排除noun、reads排除read名词/关系、reading排除no cont、ran排除only cont、seen排除only imper/教区、真实多主体保留、lay不进lie撒谎组、lying独立子组件保留、better三主体、精确read名词保留、can't不得获未证明入口等。

## Node/Java范围子契约探针

scope-contract-vectors.json含33个结构/版本向量和31个真实范围。D1/E1等是极小测试上下文，不是生产UUID；正式wire由manifest绑定dataset，探针额外显式datasetId用于测试越界。

独立实现按如下顺序返回错误码：

```text
known version tuple, policy and lexical contract
mapping field whitelist for that tuple
relation enum / priority / normalized surface
target entry exists and belongs to current dataset
legacy tuple -> preserve legacy semantics and stop
scope kind / fields / nonempty unique sense keys
each key belongs to target entry and has INDEPENDENT role
ENTRY_ALL equals target independent set
nonempty claims with evidence ID and nonempty unique members
union(claim members) exactly equals effective scope
```

向量覆盖缺scope/未知类型/空/重复、缺义项/跨entry/跨dataset、关系/未定角色、ALL不完整、claim并集错误/无证据/重复、未知枚举/错误priority、非规范词面、未知字段、新旧混配及旧包兼容。两实现逐项expected=actual。

Java简化surface为本组ASCII词；Node调用现有normalizer。探针未替代正式BundleValidator，未实现全文hash、来源claim真实性、全部字段类型/排序、重复JSON键和资源预算。这些必须在正式开发加入破坏夹具，不因64向量通过声称正式包可用。

## 本机顺序与校验

本机脚本运行顺序：analyze.py→raw.mjs→refine.py→probe.py→contracts.py→verify.py→contract.mjs/ScopeProbe.java→原Node测试→publish.py。raw.mjs/contract.mjs使用`node --max-old-space-size=512`；Java用已有Jackson依赖，不启动Spring、不加载DB配置。

verify.py将33扩展为64；重复执行前先用contracts.py重建基础向量，避免重复追加。原Node入口为`npm --prefix tools/dictionary-import test`。断言双引擎64/64、投影20/20、原测试195/195，主分类总数/唯一键和MDX源摘要均一致。

privateArtifacts记录本机脚本/完整JSONL/原文读出物SHA；inputFingerprints记录E03输入SHA。没有本机脚本时按本规格重新实现，用完整TSV和向量核对；仍需原MDX与E03完整流水。缺输入时不能假称复现语义初审。

2000高频键和三本EPUB仅规划/盘点；覆盖、数据库性能、收藏集成均NOT_RUN。
