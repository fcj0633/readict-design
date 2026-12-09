# M02-Q01：COL 词典覆盖质量优化设计与执行计划

版本：0.1；日期：2026-12-02。状态：**源码和真实输入结构已分析；本文件为待实施、待验收的优化方案，不代表 r5 已开发或新数据集已启用。** 本次仅提交设计文档，未修改正式应用、数据库或词典数据。

实施补记（2026-12-02）：Q01-01 已实际复现 r4 全量诊断及开发库固定50词，并交付 trace／只读 query 工具；17缺词失败链与结构统计见 [Q01-01执行报告](../../../validation/implementation/m02/coverage-q01-2026-12-02/README.md)。六份诊断JSONL与历史逐字节一致；本轮未改采用规则、未迁移／导入／激活，Q01-02～06未实施。英文括注结构计数较原探针多3条尚未闭合，样本审核范围和其他限制以报告为准。上段保留本计划初稿状态，不表示后续步骤已完成。

- 正式应用基线： [d319aa2](https://github.com/fcj0633/readict-app/commit/d319aa220f6a6a841f9465c9a846895ee61465f5)。
- 设计基线：2cc0d76e3421bcdea26e7b4b2546af7fbe3edeff。
- 前置资料：[M02 执行文档](M02-COL词典数据底座技术设计与执行文档.md)、[ADR-0006](../decisions/ADR-0006-COL本机MVP有限覆盖采用.md)、[r4 验收](../../../validation/implementation/m02/local-mvp-2026-11-22/README.md)、[r4 转换摘要](../../../validation/implementation/m02/local-mvp-2026-11-22/conversion-summary.json)、[固定50词](../../../validation/implementation/m02/local-mvp-2026-11-22/fixed-50-results.csv)、[隔离队列](../../../validation/implementation/m02/local-mvp-2026-11-22/source-review-queue.csv)、[r3 固定57词](../../../validation/implementation/m02/extractor-r3-2026-11-21/fixed-57-results.csv)。
- 本轮输入：用户上传的 col.mdx、col.mdd、result-min.css；词典文件和完整 HTML 不写入 Git。数据权利仍 UNVERIFIED，不改变现行授权/快照/分发约束。
- 本轮实证方法：独立 Python zlib/struct 解码物理 key block、record block（逐块校验 Adler32、边界、数量、UTF-8 严格解码），lxml 只读遍历 HTML 结构及定向记录；没有执行源 JS/CSS。独立脚本针对这批 v2 zlib 文件，依据 key-info 压缩区长度跳过加密 key-info，不是通用 MDX 解析器；未在该环境安装 Node 24/js-mdict/parse5 或重新执行整个正式 r4 pipeline，也未连接用户本机 MySQL。所有 r4 查询/错误计数引用历史验收；本轮结构计数是独立探查口径，不是新版成功率。后续必须用正式工具复现和保存证据。

## 0. 结论、目标与非目标

当前漏词有可证实的解析/采用策略根因。特别是常见原型词 read、see、think、open 和派生词 quickly 并非单纯词库未收录。优先修复 **短语引用误作主词必要依赖、结构化词形关系与中文边界、源级全有全无隔离、映射生成与查询覆盖不可追踪**。不优先换词典、不重写 MDX 容器读取、不引入在线机器翻译、不以猜测词尾或 LLM 生成中文来填空。

目标：可靠、可追溯地恢复原始 COL 中实际可用的独立义项及明确词形映射；确保旧可用内容不退化；降低高频阅读漏词；保持错误可见并能够回滚。非目标：把所有 121872 个索引都变成单词、强行达到 100% 查询、全面支持短语/特殊符号/专名、实现多词典、改变音频或收藏业务、获得生产发布许可。保留 M02 数据集版本、严格校验、独立导入、事务、缓存与激活边界。

推荐优先采用 **结构修复 + 依赖局部化**，先测是否已经充分恢复覆盖。只有实际剩余损失仍值得处理且用户确认改变 ADR-0006 的采用政策后，才允许发布独立义项的 PARTIAL_ENTRY 数据。不得直接删除 issues.length 判断或把错误全部降级为 WARNING。

## 1. 输入文件和真实结构证据

### 1.1 文件指纹与二进制读取

| 输入 | SHA-256 | 本次实测 |
|---|---|---|
| col.mdx | 60045536048014fa8f137ef2d1f1e85f31f0329715bb5749a4b1fb1b5f49f611 | 24,594,337 bytes；v2，HTML，UTF-8，Encrypted=2，68 key blocks，5077 record blocks，121872 key positions，1 extra duplicate key，解压记录总长度 317604293 bytes |
| col.mdd | 3fc9d9e79e09dc1766880c7755291893d9b1b3e723e1a61a34fef5829ffeaaa3 | v2，UTF-16LE 键名；2 个资源，1 key block、1 record block，资源记录总长3685 bytes |
| 独立 result-min.css | 8e7df4686258fc5eae1e9e5c13aab8ba0a5afe39f8d35306f0625695b141316b | 本次单独上传的显示样式；与 MDD 内同名 CSS 字节不同 |

MDX/MDD 指纹与 r4 历史输入一致。MDX 头标注 Title 为柯林斯英汉双解大词典，日期 2017-1-6；不能据此推断商业原版版本或来源授权。MDD 中资源键为反斜线开头的 result-min.css（3375 bytes，SHA256 74b1d7cb936e3a10c153ccfb754d07dfbc9aa82b000953a22c6a802047fb7707）和 yd_col.js（310 bytes，SHA256 05d8c7d64d3ba795693c2644523849ad71d669ae105f50d1c12c7853141c85a7）；不含发音数据。本轮以 MDX DOM 为语义依据，CSS 只辅助识别区域；独立 CSS 与内嵌版本不能混为一谈，不加载或运行源 JS。原始资源不需要进入查词 API。

结合 [历史两解析器全量对照](../../../validation/implementation/m02/quality-analysis-2026-11-21/parser-comparison.json)：全部121872位置的 key/offset 一致，约定去尾 NUL 后记录摘要一致。当前无需更换 js-mdict@6.0.6。若未来 trace 出现原始读取错误才定位 ParserAdapter。检查读偏移/重复 key/跨块/编码/资源预算，不重排物理顺序；源 ordinal 是位置，不是去重后的词条数。

### 1.2 HTML 语义层级（真实结构及 CSS 支持）

| 层次 | 结构 | 提取含义 |
|---|---|---|
| 物理源记录 | MDX indexKey、sourceOrdinal、rawDecodedText | 同 key 可多条；多 indexKey 可指向相同内容；不等同 lemma |
| 词典区域 | .wt-container，h4 > span.title | 多区域同形词；保留 sectionOrder |
| 头部信息 | .phonetic、.pattern、.spell、.collins-intro | 音标、词形表、变体和提示；不能作释义 |
| 主释义组 | .collinsMajorTrans、.collinsOrder | 原始义项组标签和顺序；同组可有多个 p |
| 释义段落 | .collinsMajorTrans > p | 词性标签 span.additional[title]、定义、中文、子词条、引用；需要细分 |
| 附属节点 | .additional、b、a[href^="entry://"] | 用法/语法标签、着重字、引用目标；b 不自动代表子词头 |
| 例句 | .exampleLists / .examples | 例句及翻译，不进入定义；保留现行安全过滤 |

用户上传 CSS 明确 .collinsMajorTrans > p 为 table-cell、.collinsOrder 为编号列，.exampleLists 单独显示，.examples 的第一/第二 p 样式不同；.wt-collapse 等类用于显示折叠。不得以 CSS display:none 删除语义内容，不把例句当释义，不用全局 innerText 全收中文。对 .collinsMajorTrans 使用最近祖先归属，避免嵌套容器遍历重复。

### 1.3 本轮全量结构扫描（独立 lxml、非 r4 结果）

统计物理记录，不去重相同 payload；逐 wt-container 枚举 collinsMajorTrans 的直接 p（不是 r4 的所有后代 p），按 compact 文本做候选计数。各类重叠，不能相加视为总失败；下列仅用于优先级和后续正式复核。

| 结构 | 观察次数 | 涉及物理记录 |
|---|---:|---:|
| wt-container | 123412 | — |
| major 直接 p | 199996 | — |
| 含箭头与 a[href] 的 p | 13903 | 12599 |
| 非空多词英文前缀 + → see（不含汉字） | 1680 | 905 |
| → see also | 3368 | 3261 |
| 英文括注后接汉字（窄模式：圆括号内英字母/空格/连字符/撇号/点） | 2262 | 2178 |
| pattern 节点 | 54071 | — |
| 不符合纯括号逗号分隔词形列表的 pattern 节点 | 15859 | 15286 |
| 类似 r4 SOURCE_TEXT_DEFECT 正则的文本匹配（未剔除全部元信息） | 2033 | 1885 |
| 无 wt-container（含 None） | 13 | 13 |

本次直接 p 中没有观察到 class=chn/translation 的节点，因此“多个显式中文节点”是代码上的潜在缺陷，而非当前 COL 漏词的已证主因。不能把大量时间花在假设标记上。应首先解决实际的双语纯文本和引用语义。pattern 不符合简单列表的样本包括 also/地区变体；不等于 15859 个可直接转为屈折变化，不允许盲目切词。

### 1.4 r4 基线及关键记录

历史 r4：121872 源位置，91268 成功（含 ALIAS）、25293 SKIP、5312 FAIL；92907 词条组件、149337 义项、73624 映射行、62738 去重 lemmaKey、27078 去重 surfaceKey、88141 两类键并集。固定50词 30 FOUND + 3 AMBIGUOUS + 17 NOT_FOUND。非随机样本，不外推全词典准确率。失败事件 5688：HEADWORD_UNSUPPORTED 2146、SOURCE_TEXT_DEFECT 1779、MEANING_BOUNDARY_UNKNOWN 1140、REFERENCE_TARGET_QUARANTINED 448，其他见转换摘要。错误事件不等于词数。

| 词 | 源序号 | 实际原始结构观察与历史结果 |
|---|---:|---|
| read / reads | 87730 / 87765 | read 包含明确动词、名词译义和 reading/reads 词形表；末尾有阅读的附加参考和自身的过去式/过去分词说明，中文以英文词 read 开头、带箭头链接；r4 两者边界/引用失败 |
| open | 74352 | 3 个主区域、含 opening/opened/opens；含十段短语前缀加 see 的导航，涉及 arm、eye、fire、heart、heaven、mind、option；r4 FAIL，r3 隔离12组件 |
| see | 95294 | 2 个主区域，含 seeing/saw/seen/sees；8个短语前缀跳转，涉及 day、dead、eye 等；r4 FAIL |
| think | 108962 | thinking/thought/thinks，附加 see also 及4个短语跳转；r4 FAIL，thought 本身也被隔离 |
| saw / seen | 93750 / 95343 | 独立关系说明的中文以括号内英文目标 see 开头；saw 还有可独立识别的名词和动词义项；r4 中文边界 + 词形目标失败 |
| quick / quickly | 86564 / 无独立 index | quick 中3处 quickly（ADV）带中文译义；另有 quick as a flash 的 see 跳转。flash=40709 在 r4 因 SOURCE_TEXT_DEFECT 隔离；quick=86564 被 REFERENCE_TARGET_QUARANTINED 隔离。全量直接 p 简单子头探查也在 19163 看到 quickly 候选，尚需逐条确认译义和归属 |
| can't / cannot | 15847 / 15806 | can't 的中文是英文括注引导的口语形式说明，不能只用首汉字判断；两源历史均边界 FAIL |
| thought / left / light / lying | 109112 / 60882 / 61633 / 63579 | r4 边界 FAIL；具体每个段落和其后续影响由 Q01-01 trace 列证 |
| close / leave / lie / spring | 20454 / 60803 / 61511 / 102013 | r4 引用目标隔离；不可将全部假定为同一种短语，逐关系核实 |

交叉证据：原始 open 短语导航目标 eye(38239)、mind(67461) 在最终隔离清单；see 的 day(27370)、dead(27471)、eye 也在其中；quick→flash 同时存在源结构和隔离记录。故“附加短语引用被作为全记录硬依赖”不是抽象猜想。历史 r3 组件数不能直接充当 r4 或 r5 义项数。上表仅记录结构、索引和原因，不复制商业词典释义全文。

## 2. 源码审查：分层根因和改动范围

应用仓库 tools/dictionary-import/src：
- parser-adapter.mjs：按物理 key block 枚举、跨 record block 拼接、严格解码；保留。
- evidence.mjs：nodes()/text() 跳过 script/style/iframe/object/embed/link/img/audio/video/template 和 exampleLists。text() 将子节点 join('')，再 compact；不同节点的潜在语义边界可能丢失；但不能盲目把每个 inline 标签之间加空格（英文词内部可能有格式标记）。sourceHead 对短语/符号/词缀保守；与 normalize 的不同目标应明确。
- extract.mjs: L20/L116，任何 issue 导致整个记录 FAIL 并清空 regions，quarantinedRegions 仅保留已经提取出的部分组件。L39 单一 h4 span.title；L50-L98 以 major/p 解析，取首 span[title]，用词性前文本推定子头并维护 current；若子头失败后继续使用上一 current，可能污染后续义项归属，必须在归属重新建立前隔离。L78 用缺目标正则直接判 SOURCE_TEXT_DEFECT；L80 显式词形正则仅支持有限断言，不处理所有联合形式。L82-L89 对 reference 先切正文后判断是否含汉字；短语前缀与独立定义不同，不该共用硬依赖。
- segment.mjs：lexicalUnits 按空白、配对括号/引号分词；segment 只接受明确 localized、首单元中文或唯一中文开头候选；如英文括注紧接中文语法说明，首单元不是 Han，也没有括注内部 Han，常被判不明确。不得直接从首汉字截断，括注中的原型也是释义的一部分。
- references.mjs：literalKey 保留终止点等源索引差别；entryTarget 一次 decode；reference 搜索箭头和关键词，将段落内链接集中为 targets，不能区分义项关系、短语导航和普通说明；resolveReference 按 key 遍历记录分支，当前所有分支一致成功的要求过于粗，循环/歧义要保持可证据化。
- diagnose.mjs：optionalReference 仅非根 SEE_ALSO/COMPARE；row.dependencies 聚合所有必要 refs 和 EXPLICIT_INFLECTION，row.available 为源记录布尔；固定点把失败扩散到整记录，之后再次生成 ERROR 并清空 regions。原始索引/HEADWORD/regions 同时入诊断 index，但正式转换 index 构造不同，且诊断检查和最终输出可能不一致。
- bundle.mjs：只消费 candidates，formal ENTRY 不含隔离内容；add() 任一结果非 TARGET_PRESENT 即不生成映射；explicitForms() 只接受完整括号逗号列表，且当前 only main component；ALIAS 成功计数不保证真的有映射。需要显式 aliasMapped、blocked 和目标证明；不得给一个同形词的所有义项误加词形。
- normalize.mjs 与 Java DictionaryJson.normalize：NFKC、小写、弯撇号、边缘标点清理、控制字符拒绝。保留 col-normalize-v1；不把 literalKey 换成会丢源标点的查询 key。
- Java BundleValidator、Node validateInternal：锁定 bundle-2、col-extract-r4 和 local-mvp-v1，ERROR 必属于 FAIL，ENTRY 才能有 entry，映射来源限 ENTRY/ALIAS。策略改变必须显式升级双端契约。DictionaryImporter 依旧分 ENTRIES/SENSES/FORMS/VERIFY、租约/断点、READY 与激活独立。
- LocalDictionaryProvider / DictionaryMapper.xml：固定活动 datasetId，查询 lemma_key UNION surface_key，批量 senses，按版本缓存（负缓存30秒、正缓存10分钟）；无实时形态猜测。LookupService 仅使用经原文验证的 source.surface、posHint；lemmaCandidate 只限长度未用于查词。若原型丢失，后端词形猜测无用。
- frontend/src/features/reader/engine/selection.ts：WORD_CHAR 为 ASCII 字母/连字符/撇号；特殊连字/字符可能选错。属于独立问题，先比较 Provider 直接查询和真实阅读请求，不为离线提取任务改变 CFI/原文定位。

## 3. 目标技术设计：先恢复语义结构，再决定采用策略

### 3.1 推荐处理链路

~~~mermaid
flowchart TD
 A[原始物理源记录] --> B[解析 DOM 和所有组件]
 B --> C[类型化段落与源证据]
 C --> D[中文边界和词性/归属验证]
 C --> E[类型化关系边]
 D --> F[独立有效义项候选]
 E --> G[共享索引及目标解析]
 F --> H[作用域质量评估]
 G --> H
 H --> I[完整采用或批准的部分采用]
 H --> J[隔离及逐条证据]
 I --> K[版本化词条和映射包]
 K --> L[双端校验及独立导入]
~~~

ParserAdapter 不承担 COL 业务语义。建议新增 structure.mjs、relations.mjs 或在原文件内定义明确接口，避免大规模重写。分离三个阶段：结构识别/证据→独立语义单元及关系图→采用决策/输出。阶段间不可把原文异常吞为成功，所有记录保留完整处置。

### 3.2 中间结构（建议接口，不是当前源码）

SourceRecord{sourceOrdinal,indexKey,sourceRecordHash,rawDecodedText}
Region{sectionOrder,headword,headerRange,components[]}
Component{componentOrder,parentComponent,headword,headEvidence,phonetics,segments[]}
ParagraphUnit{majorOrder,paragraphOrder,rawPos,labels,kind,sourceRange,ownerComponent}
SenseCandidate{candidateKey,ownerComponent,zh,rawPos,pos,sourceLabel,sourceOrder,boundaryEvidence,dependentEdges[]}
RelationEdge{edgeId,scope,kind,sourceCandidate,targetLiteral,required,evidence,branchResults[]}
Issue{issueCode,scope,region,componentOrder,paragraphOrder,candidateKey,sourceRange,ruleId,severity,disposition}

kind 区分 DEFINITION、INFLECTION_STATEMENT、DERIVATION_NOTE、PHRASE_REFERENCE、OPTIONAL_REFERENCE、ROOT_REDIRECT、UNRESOLVED。sourceRange 必须为原 HTML UTF16_CODE_UNIT；保留 compact 文本的字符 offset basis，不能混淆 HTML offset/字节。建议通过带 sourceRange 的文本片段流维护 DOM 结构和紧凑字符串之间的映射；evidence 不能仅指向无关的父节点。候选 ID 优先按 sourceOrdinal、sectionOrder、majorOrder、paragraphOrder 及 componentOrder 固定定位，单一规则版本可重现，不按词字符串聚合。输出仍以既有 entry-v2/sense-v1 身份为基线，版本升级产生新 datasetId；同义项不同版本比较用源坐标及文本而非 UUID。

### 3.3 Q01 的核心规则一：将短语导航、引用和身份关系分开

以原始 open、see、quick 为首批样本。识别形式“短语前缀 + 箭头 + see + entry href”：前缀经 DOM 元信息移除后确为独立多词短语，没有中文义项、且对应导航；归类 PHRASE_REFERENCE，保留原始目标、前缀及证据，不作为主词独立定义的必要依赖。当前版本不支持短语查词，可将此类单元登记 OUT_OF_SCOPE_PHRASE_REFERENCE，不生成 fake sense，也不把短语跳转变成主词别名。目标失效只禁用该导航，记录 WARNING。非根 see also/compare 仍可选。无明确前缀语义或仅根部“see X”不能直接当附加引用。

分级规则：
- ROOT_REDIRECT（MDX @@@LINK 或经证实的纯别名）：没有独立义项，要求可信目标；循环/不存在/歧义未能核实的分支不可映射。
- INFLECTION（明确词形断言或词形表）：作用于具体关系说明或所属主组件的 POS；必须验证原型存在且来源可解释。目标缺失不删除独立同形义项，例如 saw 的名词。
- PHRASE_REFERENCE：作用域是短语导航单元，不影响主词义项。不得把目标词义移给前缀主词。
- OPTIONAL_REFERENCE：独立释义已经成立，附加链接失效仅元信息警告。
- SENSE_REQUIRED_REFERENCE：仅依赖此目标才成立的义项；目标失败则隔离该义项或依赖组件，不能默认为可选。
- UNKNOWN：没有充分语义证据，不建立映射；如归属不明确则隔离受影响组件。

引用解析按 edge 分支计算，不再以一个 sourceOrdinal 的 available 否决所有组件。共享索引维护 literalKey→具体物理位置/组件/根别名，分别解析 target 的字面索引和明确头部证据；循环检测使用当前路径上的节点身份及边，而不是只凭同拼写即判所有分支失败；限制跳数、访问预算和分支数。保留全部结果（TARGET_PRESENT、TARGET_QUARANTINED、DANGLING、CYCLE、OUT_OF_SCOPE_PHRASE 等）。如果分支 A 可证、B 失败，只有 A 与实际目标的身份/词性证明充分时采用 A，保留失败分支及 PARTIAL_AMBIGUITY；不可用“任一个存在就归并到它”掩盖同形词歧义。仅查询身份关系形成必要依赖图；对依赖边做工作队列固定点，失效传播到实际 dependentEdge 所属单元，不扩散至同记录其他独立义项。验证无环、同形多候选、真实闭环、目标存在但无可采用义项。

特别处理 read 自身的词形说明：相同词头的过去式/过去分词是合理同形关系，不应生成无意义 self redirect，也不将有独立义项的 read 判循环。识别关系信息与义项分离；如果自指仅有一个纯别名且无独立定义，仍是真循环。不得混淆两者。

### 3.4 核心规则二：结构优先的中文边界提取

按以下证据顺序处理，每层失败留具体原因，不自动用更弱规则覆盖矛盾证据。
1. 明确经真实 DOM 验证的 localized 结构（当前未观测到直接 p 的 chn/translation，保留扩展但不作为首要工作）；去重祖先/后代标记，互斥内容必须分义项，不盲目拼接。
2. 主头/子头/词性/major/p 归属已知，保留 DOM 文本片段和标点；移除有证据的 additional 元信息，忽略例句与脚本；保留属于译义的英文括注、数字和符号。不把 b 一概删除或插空格。
3. 对英汉混排段落，优先识别有语义证据的关系译义。例：saw/seen 的括注目标见真实源，中文后缀表达过去式/过去分词；用英文明确断言、中文关系词、entry target 或反向 pattern 进行交叉核对。保留完整括注及译义，提取关系元数据；如果英文 target 缺失，仅中文看似可猜，先隔离关系，不能补写英文。对 can't 的缩约形式，保留括注目标，区分 CONTRACTION/VARIANT 与 INFLECTION；若本期不扩展关系类型，先保留已证中文独立说明，不伪造 INFLECTION。
4. 对其它双语定义沿用 lexicalUnits 和 r4 已通过的边界规则；增加“节点边界明确且中英相邻”“英文括注紧邻中文”“合法引号/撇号/括注”分类。依据真实失败样本冻结结构规则。不得从第一个汉字直接截取，否则会丢译义中的英文目标并误截双语说明。段落多候选或无足够证据返回 MEANING_BOUNDARY_UNKNOWN。
5. 返回 zh、原文本段、原始坐标、规则 ID、boundaryConfidence（枚举 EXPLICIT/STRUCTURAL/VERIFIED_LEXICAL/UNRESOLVED，而非虚构概率）、rawPos、pos、labels。词性缺失合法时 unknown，不借用另一个义项的词性。

对 SOURCE_TEXT_DEFECT 单独做原因分类：真实空白/缺词；解析函数截断或空格拼接导致；正则误匹配正常定义；关系目标缺失但中文独立义项可用。每类保留原始证据；正则命中本身不是“源文件坏了”的充分证据。只有确定是源缺陷才用 SOURCE_DEFECT_CONFIRMED。无法确认则 SOURCE_STRUCTURE_UNRESOLVED，维持隔离。

### 3.5 核心规则三：组件和义项级隔离（条件采用）

首选修复 3.3/3.4 使完整记录恢复，不先改采用策略。对剩余失败，输出“可独立保留候选”报告。若批准局部采用，则使用新的明确策略（建议 col-local-mvp-v2），而非改变 r4 原语义。必要条件：
- 可用组件头部身份确定；义项中文边界、所属词头、词性来源、顺序均可复核。
- 组件归属改变时后续段落须重新建立锚点；遇未识别子头，不得把后续译义追加给上一词头。
- 依赖关系失败只影响依赖该关系的候选；无关独立内容经验证可保留。
- 数据字节、解析器错误、预算、身份、摘要、引用外键、计数、安全等全局错误仍阻断，不允许 partial 绕过。
- 任何未明确归属或跨义项边界的内容不得发布。无可用义项组件不输出空 entry。保留独立子组件（parentEntryKey 可能只指源结构中的父组件而非已发布 entry；若原契约要求父存在，须显式版本化父源引用语义，不能指向伪造 entry）。
- 采用范围和缺失范围可追溯；前端可继续返回 FOUND，但建议 API metadata 标明 PARTIAL，并在卡片低干扰说明“部分释义未收录”，不把不完整数据说成完整词典。只有业务确认后调整 UI。

源级处置：ENTRY（全必要单元完成）、PARTIAL_ENTRY（至少一个独立有效组件/义项且至少一个明确隔离单元）、ALIAS（仅可证映射）、SKIP（范围外）、FAIL（无可信可采用数据）。对于未解析别名不要虚报 ALIAS 成功；明确 unresolved 及原因。每个源位置唯一 disposition；组件/义项处置另存局部记录，双端验证每个可采用义项有证据，每个隔离单元无输出；不能只是把 ERROR 改 WARNING。新 ERROR 作用域必须指向被隔离的候选/组件/关系，整记录级阻断 ERROR 不可与 ENTRY/PARTIAL_ENTRY 共存。源级 FAIL 无 entry/sense/form；若已存在该词形的其他独立可信来源，不用失败记录为映射背书。

### 3.6 词形和别名：统一查询键的来源

构建统一 SourceIndex 与 PublishedIndex。SourceIndex 保留 raw indexKey、literal headword、明确子词头、根别名与原始位置；PublishedIndex 只含被采用的组件、真实映射和证据。诊断使用同一个 resolver（注入候选状态），转换必须输出对照表，检查每个“可解析别名”是否真的出现在 forms 或精确查询键，且指向正确组件。记录 targetOrdinal/sectionOrder/componentOrder/entryId 与证据，不仅靠同拼写在同 ordinal 中广播。保留 raw index key 与 query normalize key 两层；例如 ibid. 的源引用字面不应提前去点。

pattern 结构先分组（简单列表、also 变体、AM/Brit/US 拼写、带说明、分隔符异常、未知）；当前简单列表可沿用。扩展规则必须有实际原型与适用组件证据；英美拼写/缩写/派生不同于屈折变化，不自动把 quickly 归并到 quick，必须保留独立 lemma。不要把一个主词的 pattern 复制给嵌入子头或全部同形词。关系类型如需新增，检查 V5 relation 字段约束、Node/Java validator、收藏 formEvidence；优先保持现有 INFLECTION/REDIRECT 合法枚举，无法准确表达的关系只记录证据待后续版本。新增 variant/CONTRACTION 不以错误类型偷渡。

## 4. 实施任务和开发顺序

### Q01-01：复现基线与缺词 trace（只读，先做）

目标：从用户缺词逆向到源位置、HTML 和规则；全量原始结构统计正式复现，不修改任何生产采用结果。
1. 在 app 独立工作分支固定基线 d319aa2（先 git status，保护本地工作），记录实际 HEAD、Node 24、依赖锁、源 SHA。读取当前 dev 活动 datasetId/activeVersion/manifest（只读），如果与历史不一致分别记录，不假设旧数据集仍活动。
2. 在 tools/dictionary-import npm ci、npm test；运行 inspect/diagnose，以原始 MDX SHA、r4 规则、同一源顺序与历史 counts 比较。输出目录新建。现有 diagnose 退出3代表诊断、不可导入；输入或结构异常不能视作成功。优先使用现有诊断目录对照，必要时全量重跑。确认真实 r4 固定50词的结果，差异记录。
3. 新增可维护的 trace 子命令，建议 src/trace.mjs、cli.mjs、package.json、test/trace.test.mjs。参数 --mdx、--words-file（UTF-8 每行词，避免 can't 的命令行 quoting）、--diagnostic（可选）、--bundle（可选）、--out。先按 ParserAdapter 流式枚举定位 exact raw key/规范查询键/子头/词形候选；可复用 diagnose 构建的索引与引用路径，不能扫描到第一个就停止。原始 HTML 单词级本机保存，以 ordinal 作文件名防路径注入；记录 SHA 和 UTF16 范围，输出 JSON/CSV 摘要。限制输入字节数、词数、引用遍历跳数和报告大小；禁止执行 HTML。
4. trace 输出每个 query 的原始 surface、normalizedKey、所有来源 ordinal、raw index、head/child、规则版本、原始结构签名、错误具体 p/位置、已提取/隔离组件与义项、依赖路径、alias candidates、正式 entries/senses/forms、活动数据集查词（另行运行 Java 只读探针）和最终失败阶段。阶段枚举 RAW_ABSENT、HEAD_UNSUPPORTED、BOUNDARY_REJECTED、REFERENCE_BLOCKED、SUBENTRY_REJECTED、MAPPING_LOST、BUNDLE_ABSENT、DB_ABSENT、LOOKUP_MISMATCH、SELECTION_MISMATCH，支持多个原因，不能只输出 NOT_FOUND。
5. Java 侧可新增独立测试/诊断 runner 或 DictionaryTool 的只读 query 命令（当前没有 query）。不得新增匿名 HTTP 入口；不绕过书籍归属/Session/原文校验。输出 Provider 的 status/queryKey/datasetId/lemmaKeys/entry+sense 数、来源；不写用户数据。
6. 样本：固定50全部，17缺词；新增 quick、cannot、flash、eye、mind、day、dead，及其实际依赖路径。用户提供的新缺词另建列表，不替换原样本。生成按失败结构签名的全量统计（段落数/源记录数/独立键/高频影响/可保留候选）。对 5312 FAIL 不只采样高频；先按 issue × DOM 签名分层，再抽样。原始文件及报告全文仅本机；Git 只提交脱敏/不含全文的计数、摘要、样本标识、脚本与测试。

验收：17历史缺词逐词得到失败阶段或明确无法定位证据，read/open/see/quick 原始和 DB 路径可复现；本轮 lxml 结构计数与正式 parse5 统计口径对照。禁止在诊断阶段改 rulesVersion 或正式数据。

### Q01-02：引用作用域重构实验 E01

修改 extract/references/diagnose；先加真实结构衍生的自建夹具（非商业全文），包括短语前缀 see、带中文的普通定义、纯跳转、see also、同形 self relation、未知箭头、多分支/循环。将短语引用归类、附加导航局部降级；固定点只处理真正必要关系。对 open/see/think/quick 的所有真实 p 逐条验证、追踪失效传播。对比 r4 记录变化、恢复的有效独立词头、义项与映射；对原 r4 正常词义做不退化比较。先不启用 PARTIAL_ENTRY；完整无阻断的记录仍用 ENTRY。输出实验 E01 计数、差异及源对照；无语义证据不允许靠删除依赖通过测试。

### Q01-03：中文边界与子词条结构实验 E02

修改 evidence/segment/extract。以 saw/seen/read/read 的不同源、can't/cannot、thought/left/light/lying 为入口，对剩余 MEANING_BOUNDARY_UNKNOWN 和 SOURCE_TEXT_DEFECT 按签名选训练/保留样本。先重现原始边界失败，再用最小结构规则解决。子头识别要求明确结构和位置；对于 major 内 continuation，保留正确 current，遇未知子头终止该作用域直到新锚点。主/子组件不合并、不继承主 IPA，标签与原始编号保留。测试英文括注、联合过去式+过去分词、中文中的英文/数字、括号/引号异常、空节点、无空格相邻节点、嵌套、混合引用、例句排除。每条新增规则给 ruleId、正例、负例和保留样本；不对固定词名单硬编码。先做 E02 独立分支（对 r4），再合并 E01+E02 复核冲突。评估恢复覆盖与错误率，不以错误代码减少为唯一指标。

### Q01-04：共享解析索引与映射实验 E03

修改 references/diagnose/bundle；新增共享 index/resolver 和 form decision ledger（建议 JSONL，写本机）。确保每个映射目标是被采用组件而非仅同名源。按 relation 类型保留证据；计数 aliasTotal、aliasResolved、aliasMapped、aliasUnmapped、aliasPartial、formCandidates、formAccepted、formRejected、distinctSearchableKeys。以 saw/see/seen、read/reads/reading、lie/lay/lying、think/thought、quick/quickly、不规则同形词、英美变体及终止点目标回归。若一种字面键含有效和失败分支，要检查是否能安全采用；未证实的全部保留 unresolved，不猜测词形。ALIAS 不可只靠 disposition 宣称成功；在最终查询键并集中检验每个已采用映射。对每个旧 form 比较 surfaceKey→语义组件集合，拒绝错误归并。

### Q01-05：局部采用决策实验 E04 与质量契约升级（条件）

先产出对照：E01/E02/E03 后剩余 FAIL 中，多少包含独立可信义项、哪些常见词仍缺失、多少需要隔离。若收益不足或归属风险高，停止在完整记录方案。若批准部分采用，再实现 3.5。建议新规则 col-extract-r5、转换器 readict-col-converter-5、datasetVersion col-local-mvp-2；若 E04 改语义契约建议 readict-col-bundle-3、col-local-mvp-v2（或明确选择独立版本名），不要复用旧身份。实验版本可加 suffix，不覆盖 r4 输出。新增/调整 schema 需先记录决策补充 ADR-0006：不更改历史已批准策略。把新版本的完整/部分状态、scope 与 ruleId、候选处置、映射证据加入 manifest/质量报告/必要文件清单；所有文件哈希及长度计入 contentHash。保持 Node/Java 对同一 schema 的约束一致；新 validator 允许已知旧 r4 bundle-2 + policy-v1 和新 bundle-3 + policy-v2 的**显式组合**，拒绝混配/未知，不是简单把等号去掉。新 policy 如需额外 opt-in，在 DictionaryTool/Importer.activate 同步检查，不能把 --allow-local-mvp 当成全部语义策略授权。

DB V5 五表原则上足够：entry/sense metadata_json 可承载 scope/quality，dispositions 不入业务查询；如果需要新增关系类型或列，先核对 V5 CHECK/外键与后续收藏查询，再通过新的 Flyway 迁移（当前历史迁移到 V11，实际下一个号须检查 HEAD 与 flyway_schema_history），绝不修改 V5/V9/V10/V11。保持 entry-v2、sense-v1 算法和排序约束；如需变更 senseKey 的稳定性，必须明确版本。用源坐标比较前后，不依赖跨版本 ID 相等。Node/Java 新旧正/负夹具：局部错误指向已发布义项、FAIL 非空、PARTIAL 无隔离证据、错 scope、跨 dataset FK、错误 hash/计数、非法枚举、缺失必要文件、旧包不被新策略错误接受；全部拒绝。旧包可读和旧 READY 数据集回退不可破坏。

### Q01-06：全量转换、查询验收与独立切换

1. 先冻结源 SHA、规则版本、样本 manifest 与验收门槛，再生成两个独立全量新包。确定性文件需逐字节一致（manifest、内容及所有新证据文件）；比较所有源处置，检查无 ordinal 漏失、重复或未分类。保持 2MiB 单源、512KiB 单行、1GiB RSS、1GiB bundle 预算；若新字段使预算不够，先优化流式处理、独立审计文件，不擅自扩大。Node --max-old-space-size=512（现有 npm convert 已设），监控实际 RSS；失败 .partial 不导入。
2. 独立 Node validate 与 Java BundleValidator validate 新包、旧 r4 包及破坏夹具。数据身份包括源摘要、datasetVersion、converterVersion、normalizationVersion、rulesVersion、schemaVersion，内容校验不能只比计数。
3. 在 readict_test 独立导入新旧数据集，记录 test 专用 DB 用户、活动版本（前后），不清理他人数据。导入 READY 不自动激活；用既有 inspect + activate 的 expected-active-version 切换测试。重跑固定样本、语料覆盖、查询延迟、缓存隔离、并发和失败回退；比较 SQL、Provider、M05 HTTP、真实前端点词各层一致性。
4. M05/M06/UX-U05 兼容：新版本 entryId/senseId 不同；旧收藏按 userId+lemmaKey 保存义项快照、dictionary_dataset_id/entryKey/senseKey，FavoriteService.formEvidence 仍可能读取旧数据集。禁止清空旧 READY 或改写用户收藏、例句、翻译快照，不能因词典版本切换重置既有主体。验证旧收藏打开、旧词形匹配、两态收藏、旧回执（按原有寿命/授权）、取消收藏、例句主动翻译、音频独立索引；新查词回执只包含本次真实数据集、义项，不能把旧回执误关联新版本。若新 lemma 分歧出现，先报告主体冲突，不自动合并用户数据。
5. 提交证据并由用户确认，再对 readict_dev 只读 inspect、备份/记录当前 activeId/activeVersion、导入 READY、检查 counts、以最新 expectedActiveVersion 显式激活。若失败，保留旧活动版本；若验收后异常，使用旧 READY id 与重新读取的最新活动版本回退（不复用过期版本、不 force）。测试清理仅删除本轮明确 UUID 且无业务引用的数据集，先恢复原活动指针；生产环境不在本任务范围。

## 5. 可执行命令与交付结构

先从 app 根目录定位实际 .local 和 .artifacts，不将凭据或路径写入 Git。命令例（Git Bash，占位变量需填写真实路径）：

~~~bash
cd tools/dictionary-import
npm ci
npm test
npm run inspect -- --mdx "$COL_MDX" --mdd "$COL_MDD"
npm run diagnose -- --mdx "$COL_MDX" --out "$NEW_DIAG"
# 以下 trace 为本任务拟新增；开发后再执行：
npm run trace -- --mdx "$COL_MDX" --words-file "$WORDS" --diagnostic "$NEW_DIAG" --out "$TRACE_OUT"
# 仅在新规则已实现、版本已冻结后：
npm run convert -- --mdx "$COL_MDX" --mdd "$COL_MDD" --out "$NEW_BUNDLE" --dataset-version col-local-mvp-2
npm run validate -- --bundle "$NEW_BUNDLE" --allow-local-mvp
~~~

新 partial policy 若另需 opt-in，以最终实现说明为准，不默认执行。diagnose 正常输出后退出3；其他退出码按实际 CLI。Node 命令在对应目录执行，所有输出目录必须新建。

~~~bash
cd backend
mvn test
# 在已加载 test 专用 DB 配置的终端：
mvn -Pmysql-it verify
mvn package
TOOL=target/readict-backend-0.0.1-SNAPSHOT-dictionary-tool.jar
java -jar "$TOOL" validate --bundle "$NEW_BUNDLE" --allow-local-mvp
java -jar "$TOOL" import --bundle "$NEW_BUNDLE" --allow-local-mvp --spring.profiles.active=test
java -jar "$TOOL" inspect --dataset "$NEW_ID" --spring.profiles.active=test
# 从刚取得 inspect 结果读取 ACTIVE_VERSION，而非照抄：
java -jar "$TOOL" activate --dataset "$NEW_ID" --expected-active-version "$ACTIVE_VERSION" --allow-local-mvp --spring.profiles.active=test
~~~

所有步骤检查退出0再继续；若需要新 policy 开关须同步修改/记录。应用已有工具 validate/import/inspect/activate；trace/query 是建议新增功能，不能假称已存在。独立 test 验证完成前不执行 dev 切换。SQL 只读检查：先 JOIN dictionary_active 和 dictionary_dataset 读取当前 manifest、status、version；按 dataset_id + lemma_key 查 dictionary_entry，按 dataset_id + surface_key 查 dictionary_form_mapping 并关联 entry_id，再查 senses；对新旧 dataset 分别指定实际二进制 UUID，不通过全库 LIKE 搜索误判活动版本。所有连接用现有 dev/test 隔离和 Flyway 保护。

建议应用新增/变更的目录：tools/dictionary-import/src/trace.mjs、structure/relations（按实际规模决定）、已有 extract/segment/evidence/references/diagnose/bundle/cli；test/trace.test.mjs、structure.test.mjs、bundle.test.mjs、native-parser.test.mjs；backend lexical/core/BundleValidator.java、必要 DictionaryTool/Importer、对应单测与 DictionaryIT。避免为此改全局 Spring Security/reader。
设计证据目录建议 validation/implementation/m02/coverage-q01-2026-12-02/：README.md、baseline.json、input-fingerprints.json、structure-signatures.json、trace-summary.csv、experiment-E01~E04.json、fixed-50-results.csv、frequency-coverage.json、corpus-coverage.json、semantic-review-summary.json、bundle-manifest.json、test-summary.json、activation-and-rollback.json。记录 source SHA、代码 commit、环境版本、样本冻结时间、分母、实际退出码与缺陷。真实原始 HTML/中文数据/用户 EPUB 文本/完整 JSONL 和配置只在本机 ignored artifacts。若未执行某步骤，状态为 NOT_RUN，而非通过。

## 6. 验收：以用户阅读中的可查词为主，兼顾语义

### 6.1 样本与指标

A 固定50全部保留，33历史已命中必须回归，17缺词每个给出可恢复/不可恢复证据；必须至少确认 read、see、think、open、quickly 原有独立可用释义恢复，否则不能宣布本轮解决核心缺词。saw 要同时检查独立 saw 义项和 see 词形候选，不能以找到 see 即证明 saw 完整。reads/seen/thought/left/lying 等逐词检查不丢歧义。对不能恢复的词写清具体原始证据，不生成假中文。

B 高频词集：冻结来源及版本的 1000～3000 个常见英文原型词和独立词形样本，至少含不规则词形、多义词、缩约、派生；原型与变形分开统计。保留不可查、专名、标点、范围外和真实源缺失，不悄悄排除失败。若外部词表尚未获得，优先用实际 EPUB 提取高频键，不宣称覆盖通用英语。

C 真实 EPUB（至少3本不同风格的原版文本；使用用户合法持有本机资料，不提交原文）：从现有 M03 可信文本索引提取，与 reader wordAt()/normalizer 口径保持一致；记录可选词形、独立词、总出现次数、原型、范围外数，分书和总体统计。uniqueCoverage=有效命中的不同词形/不同有效词形总数；weightedCoverage=有效命中词形出现次数/全部有效词形出现次数。另报告按全部 token 的覆盖及范围外比例；专名是否计入必须预先登记。FOUND/AMBIGUOUS 只算查询命中，不等于语境正确；有效释义覆盖需要至少一个真实中文义项并经抽查语义，不把只返回无意义说明当成功。

D 语义人工/代理复核：冻结结构训练/holdout（按 sourceRecordHash/同一 lemma 及重复 payload 分组防泄漏）。新增规则每类型至少10正10负（不足时全量），从恢复词条和 r4 已成功词条各至少100源记录，另取残余失败至少50及高频上下文至少100；独立 holdout 至少100。比较所有输出义项对原文，分别核实词头、词性、中文边界、子词归属、关系目标/音标、是否漏义项。执行代理初审与用户人工抽核明确区分。任何严重语义错误（错词头、伪释义、错归属、错原型）阻断该规则/采用。有限抽样零严重错误不是全词典准确率100%。

| 指标 | 定义/验收门槛（建议，Q01-01 冻结基线后确认） |
|---|---|
| 固定回归 | 33个原已命中不退化；已证可恢复的核心缺词全部可查；其他逐词说明；不盲求50/50 |
| 原有有效内容保持 | 对 r4 已采用的源坐标+语义义项及映射集合全量 diff；任何移除/变化均有源证据和批准，禁止未解释退化 |
| 高频原型与变形 | 两类单独统计；建议目标原型≥98%、变形≥95%（源可表达范围内）；同时报告未筛选全集覆盖，阈值不适用时说明原因，不改分母 |
| EPUB 覆盖 | 每本 unique/weighted 均不低于旧基线；建议 weighted≥98%，优先实际高频缺词下降；未达到继续分析，不补写 |
| 映射正确性 | 明确目标/组件及来源，严重错误0（抽样及已知负例）；报告多目标及未映射 |
| 质量处置 | 原始物理记录100%有 disposition；局部采用逐单元可追踪；无孤儿义项/映射/身份冲突 |
| 性能 | 沿用历史冷内容缓存 P95≤300ms、暖≤100ms，固定50+新增词分别统计，5并发；冷不等于清 OS/MySQL 缓存；报告基线、同环境及错误数 |
| 工程 | Node/Java 单测、真实 MySQL IT、确定性/哈希、版本回退、真实阅读器及收藏回归全部通过；未跑项不宣称完成 |

阈值为待验证的工程目标，不是实测结果。完整词典 releaseEligible 保持 false；本地优化不等于生产发布。

### 6.2 关键测试矩阵

| ID | 检查 |
|---|---|
| Q01-A01 | 同 SHA，物理顺序、重复 key、跨块、UTF8、MDD 资源一致 |
| Q01-A02 | 原始输入/trace/历史包/活动 DB/Provider 的固定词失败阶段一致可复查 |
| Q01-A03 | 短语引用失败不删除主词，纯别名失效仍阻断；未知箭头不泄漏释义 |
| Q01-A04 | see also/compare、局部必需引用、同形自指、真正循环、多分支保留语义 |
| Q01-A05 | 英文括注中文、联合屈折断言、普通混排、引号、相邻 DOM 边界 |
| Q01-A06 | 子头 continuation、同形多区域、无译义派生、归属未知不得污染 |
| Q01-A07 | 词形表归属、literal 与 normalize、索引/映射一致性、alias 失效可解释 |
| Q01-A08 | r4 老义项、旧映射和50词回归，holdout 语义复核 |
| Q01-A09 | 条件 partial：仅发布独立有效组件/义项；错误 scope/伪条目拒绝 |
| Q01-A10 | 新旧 schema/policy 配对、摘要/身份/计数/外键/预算、两次确定性 |
| Q01-A11 | 真实 MySQL 导入断点、事务、租约、READY/激活/回退、版本缓存 |
| Q01-A12 | 新旧数据集同词查询；M05 源验证/音频/收藏与例句翻译回归 |
| Q01-A13 | 高频词与真实 EPUB 覆盖、延迟、失败类型报告；不以模拟词证明真实质量 |
| Q01-A14 | 新版本 DEV 激活须用户确认；未确认保持旧活动指针，留回退材料 |

## 7. 决策点、风险、停止条件

| 风险 | 控制 |
|---|---|
| 追求命中率导致错译/错误原型 | 真实结构证据、正负例、分组 holdout、严禁补写；严重错误阻断 |
| 降级所有引用或整条 FAIL | 只按作用域分类，根/必要关系不降级；partial 需要批准并升级契约 |
| 解析子头失败后把后续义项归给旧头 | 明确 ownership 状态机，未知归属隔离直到新锚点 |
| 新版 validator 无法读取旧包或无法回退 | 双端版本组合白名单，旧 READY 数据集保持，测试回退 |
| 新 lemma 改变收藏主体/历史证据 | 保持旧数据集、历史快照；不迁移用户主体，记录差异 |
| 源资源不完整/样式差异 | SHA 锁定；本次 CSS 非 MDD 同字节；不执行 JS，不从 CSS 推断全部语义 |
| 数据量、图遍历、内存 | 有界路径/分支/流式报告；不放宽原预算 |
| 把数据质量归咎于库读取 | 先 trace 原始记录；底层历史交叉验证可靠，本轮独立解码吻合 |
| 本机环境与历史版本不一致 | 先查活动版本和源码 HEAD，分别报告，不覆盖已存在工作 |

本次建议先批准 Q01-01 至 Q01-04（诊断、结构/引用/映射实验）。Q01-05 若采用政策变化，单独确认；Q01-06 先 test、后用户确认 dev。任何一项发生重大语义错误、原有词义不明退化、校验失败、数据库误连、版本不一致、预算超限时停止激活并保存证据。词形在线兜底和多词典仅在修复 COL 后仍有明确剩余需求时独立设计。

## 8. 交付标准

开发完成须提供：①真实缺词逐词追踪；②全量结构分布及 E01/E02/E03/条件 E04 对照；③原始有效释义保留和漏词改善证据；④新版本双校验、测试库与真实页面回归；⑤旧数据集保留、可回退记录；⑥实际未通过项、无法恢复原因和下一步。代码仓库按独立任务提交中文说明，设计仓库同步实际报告而非覆盖本计划中的历史基线。不得将“生成数据包”“测试通过”“READY”直接解释为词典语义质量全部通过。

**本计划核心不是放宽校验，而是让校验作用在正确的语义单位上。** 实际源文件已证实短语导航、英文括注式关系和嵌入派生词是关键结构，先用这些真实结构改善解析，再决定是否采用部分词条；不为实现更高数字而损害释义的可信度。

## 9. Q01-02 E01 实际执行补充（2026-12-02）

[实际实施与验证报告](../../../validation/implementation/m02/coverage-q01-02-e01-2026-12-02/README.md)记录显式实验、真实原文审核及两次全量复现。局部FAIL保持4917；最终FAIL由5312降至5110，恢复184 ENTRY、17 ALIAS，新增355组件和2834义项候选。默认r4六文件与Q01-01一致，原有效核心内容未退化。

技术实验与兼容验证通过，但整体新增候选的语义采用仍阻断：give-and-take根部SEE至give不足以证明lemma等价；leave另有原文中英文不匹配。712条新增映射未批准。没有正式包、部分采用、数据库切换或Q01-03～06实施；当前活动数据集保持原状。后续先处理边界/结构，再独立验证跳转与lemma身份，不倒改原设计和历史质量结论。

## 10. Q01-03 E02实际执行补充（2026-12-02）

[实际报告](../../../validation/implementation/m02/coverage-q01-03-e02-2026-12-02/README.md)记录独立E02和E01+E02、四组全量对照及原文审核。组合相对E01恢复213条源记录、新增237组件和565义项；固定50词38 FOUND、12 AMBIGUOUS，仅为离线候选，不是数据库结果。未知子头后的98段归属阻断没有被写入上一组件。

独立E02存在mean的3组件、22义项及5映射回归，已定位旧diagnose按错误码/区域去重导致WARNING掩盖后续ERROR；组合模式无该损失。共享issue缺陷、ROOT SEE身份、leave/drawn源文不匹配保留Q01-04及源审核。本轮不修改共享resolver、不补写、无PARTIAL_ENTRY、无正式包或数据库操作，不追认全部质量通过。


## 11. Q01-04 E03实际执行补充（2026-12-03）

[实际报告](../../../validation/implementation/m02/coverage-q01-04-e03-2026-12-03/README.md)记录共享组件索引、必要边独立阻断及身份／映射流水实验。四种旧模式输出保持可复现；组合新实验保留93346组件、152426义项候选，形成42729条保守映射。必要失败被接受的源为0；原15条异常在独立E03严格隔离，组合根据E01真实导航／已恢复目标保留。

数量下降不是词典错误率结论：books/reads等正确关系仍受混合词性作用域契约阻断，纯关系说明不等于独立lemma。词汇身份、别名传递、收藏快照和回执风险见报告。195项Node测试及两次确定性诊断／最终映射通过；无PARTIAL_ENTRY、正式包、数据库或收藏修改。Q01-05的契约设计有必要，局部采用E04仍需真实语料和独立可信内容证据，不因本轮完成自动获准。

## 12. Q01-05A 身份与映射范围设计交付（2026-12-03）

Q01-05现拆为05A正式契约设计和05B条件局部采用。详见[05A设计与执行计划](M02-Q01-05A-词汇身份与词形映射作用域设计与执行计划.md)及[实际离线验证](../../../validation/implementation/m02/coverage-q01-05a-2026-12-03/README.md)。推荐保留组件并显式限制义项范围，以现有JSON元数据承载；查询、回执、收藏兼容及新旧版本必须协同实现。

本轮已分类31806移除映射、3375别名、643新增FAIL和153移除组件；25327映射仅为结构恢复潜力，原文初审验证其中20个映射子集，不等于全量语义通过。Node/独立Java范围探针各64项、投影20项及原Node195项通过。无正式源码/包/数据库/收藏修改，无PARTIAL_ENTRY。高频2000键和三本EPUB完成协议/材料盘点，覆盖未运行；05B仍待条件评估，正式契约实施与数据集采用待审核。

## 13. 05A-DEV1 Node诊断实现与真实语料执行（2026-12-03）

05A主体设计已获审核，按用户授权执行DEV1，详见[DEV1实现与验收报告](../../../validation/implementation/m02/coverage-q01-05a-dev1-2026-12-03/README.md)。新模式全量生成65774条显式范围映射，历史25327结构潜力中24280条达到当前规则条件；312项Node测试、旧六模式与双次新实验确定性对照通过。三本成功EPUB及冻结2000键完成离线覆盖，第四本Procrastination未通过现有M03 XHTML管线并显式登记失败。

当前交付仍为诊断候选：25个新增隔离源含过度隔离可信内容，稀有关系类型独立holdout和比较级/缩约范围尚有缺口，建议继续DEV1，尚不进入DEV2。未生成正式包、连接数据库、运行迁移或改变收藏；DEV2—DEV6及05B均未执行。此段为新增执行关联，不改变前述05A/E03历史结论。
