# 单词复习：学习材料与题目生成详细设计

版本 RV-TSD-04 0.1｜2026-12-12｜推荐详细设计，待整体评审，未实施。

依据：[概要设计](01-system-design.md)、[任务状态](02-learning-task-and-state.md)、[组内调度](03-group-scheduling.md)、[应用源码基线](https://github.com/fcj0633/readict-app/commit/8bf7854e4a78aac08d252bbf702286301216c726)、[需求及实验基线](https://github.com/fcj0633/readict-design/commit/2ab2d1d76e025b22f30aeba09382b7a824948d50)。

## 1. 目标与范围

将已验证的 OALD10 A1 规则工程化到现有 Java 后端。严格区分目标学习身份、完整合法义项、实际选择项及答案反馈。支持选择题、单条语境回忆、自主回忆及合法替代；服务端掌握题目真实性、正确选项和暂定作答资格，正式提交由02/07统一确认。

权威需求：[FRS-RV-04](../../../requirements/modules/vocabulary-review/specifications/FRS-RV-04-题型与卡片交互.md)、[公共规则](../../../requirements/modules/vocabulary-review/business-rules.md) RV-COMMON-009～012、[统一契约](../../../requirements/modules/vocabulary-review/business-state-transitions.md)。继承 A1、40 Unicode码点、精确过滤、原阶段替代、单条题面语境、答案页最多三条原句。不重新训练词形模型、不加B/Embedding/LLM/AI消歧、不压缩释义、不开发多词典适配或举报系统。

本设计确定材料契约、索引和算法、练习实例及作答行为；DDL、REST JSON、锁顺序最终实现留06/07。本轮发现03的阻断恢复顺序与公共规则不一致，同一提交修订03：独立等待序号，恢复/坏题轮转不修改正式练习序号。不改变需求。

## 2. 实际源码及实验研究

### 2.1 应用数据结构

| 真实源码 | 已有事实 | 接入决定 |
| --- | --- | --- |
| [V5](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/resources/db/migration/V5__dictionary_foundation.sql)、[V12](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/resources/db/migration/V12__oald10_dictionary_relations.sql) | dictionary_dataset的manifest/content_hash/READY；dictionary_active唯一slot及version；entry按(dataset_id,id)、entry_key唯一、lemma索引；sense有entry_id/provider_order/pos/zh/metadata_json；form按surface/entry/relation，V12有identity_confirmed | 用已导入MySQL数据构造材料，不在请求中读源牛津包；不另建词典 |
| [DictionaryMapper.xml](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/resources/mapper/lexical/DictionaryMapper.xml) | findEntries按lemma及源序，findSenses按entry_id/provider_order，findForms区分可信INFLECTION与NAVIGATION；active、lockActive、activate | 增加严格按数据集读取及批量索引投影，不复用返回混合区域的lookup来拼合法义项 |
| [LocalDictionaryProvider](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/lexical/core/LocalDictionaryProvider.java) | EXACT+可信INFLECTION可同时返回多个lemma；没有可信结果时才查NAVIGATION；可按POS hint重排；缓存datasetId+key、最多2000键/16MiB | 普通查词保留；复习直接按已确认lemma聚合所有词条，禁POS重排；不把现有小型查词缓存当全量候选索引 |
| [DictionaryJson](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/lexical/core/DictionaryJson.java)、[BundleValidator](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/lexical/core/BundleValidator.java) | lemma normalize为NFKC+Locale.ROOT小写、引号转换/合法词形；源数据有entryKey/senseKey、sourceLocator、真实POS与严格身份确认 | lemma键直接沿用；中文冲突比较是另一套独立算法，不能复用英文normalize |
| [DictionaryImporter](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/lexical/core/DictionaryImporter.java) | 导入完成核对数量、无空entry、READY；activate事务锁active后锁dataset、核对预期version | 索引只读READY快照；发布/新正式提交时核对活动代次并与激活排序 |
| [V9](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/resources/db/migration/V9__favorites.sql)、[FavoriteService](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/favorites/application/FavoriteService.java) | user_favorite_word有lemma_key、first_surface、dictionary_dataset_id、dataset_version、entry_key、sense_key、normalization_version；首义及IPA快照；保存真实lookup身份 | 用原收藏证据而不是重新猜原型；首义不限制A1完整范围 |
| [FavoriteLexicalView](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/favorites/application/FavoriteLexicalView.java) | 按lemma查询并筛可信同lemma区域；可能跨版本同lemma展示；异常回退meaning_snapshot | 仅收藏展示可回退；复习不能把complete或snapshot直接判为可靠 |
| [V10](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/resources/db/migration/V10__favorite_word_examples.sql)、[FavoriteMapper.xml](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/resources/mapper/favorites/FavoriteMapper.xml) | 原句保存为不可变附属例句；按created_at,id排序；按user+favorite归属查询；取消级联删除；删书不删原句 | 题面只取首条有效句，反馈最多三条；保留稳定顺序，不复制历史私人全文 |
| [LookupSourceValidator](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/lexical/application/LookupSourceValidator.java)、[前端model.ts](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/frontend/src/features/favorites/model.ts) | Java String.substring及JS slice校验词面范围；是UTF-16偏移而非Unicode码点 | 原句高亮沿用UTF-16，检查不切断代理对；选项预算单独按码点 |
| [FavoritePronunciationService](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/favorites/application/FavoritePronunciationService.java)、[PhoneticSelection](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/lexical/core/PhoneticSelection.java) | 现有收藏授权音频查询与真实IPA选择 | 复用实际音频/音标，不阻塞题目，不用TTS |

运行库未连接，不能由迁移源码推断实际数据库完整性或内存占用。当前没有review正式实现；不修改既有查询行为。

### 2.2 实验实际实现与局限

阅读 [generator.py](../../../../validation/technical/vocabulary-review/choice-generation/choice_exp/generator.py)、[bundle.py](../../../../validation/technical/vocabulary-review/choice-generation/choice_exp/bundle.py)、[config.json](../../../../validation/technical/vocabulary-review/choice-generation/config.json)、[round2配置](../../../../validation/technical/vocabulary-review/choice-generation/configs/round2.json)、[第二轮报告](../../../../validation/technical/vocabulary-review/choice-generation/results/20261210-02/README.md)。实验直接读取已验证的正式包，不连接MySQL。

| 项目 | 证据 |
| --- | --- |
| 数据集 | package-06；datasetId 3ebef0c1-175b-8611-98cf-9bc9e33e938b；contentHash 4d5b65df48690f53052dcc4983bd82d49bba5c2c0f240af1c141a0850f26b78b |
| 数据规模 | 61,316 lemma、67,696 entry、100,910 sense、212,037 form |
| A1结果 | 旧100中87生成；新1000中944生成、34显示歧义、22超预算；自动结构检查100%、错误0 |
| 性能 | 新1000平均39.54ms/P95 87.60ms；本机离线含自检，不含加载/独立核对，峰值RSS未知 |
| 已验证行为 | 全部合法义项排除、完整组合、可信直接词形关联、未知POS通用池、同一排列两阶段搜索、固定种子复现 |
| 未验证 | Java实现、真实入库取数、HTTP/并发、堆占用、真实语义唯一性、翻译正确率及学习效果 |

不能把Python实验当正式服务或把自动结构通过当语义正确率100%。本设计采用相同业务规则，但改用有界抽样及数据库只读投影；不要求Java PRNG与Python random.Random逐项产生相同选项，必须独立核对约束与实际覆盖。

## 3. 模块组织与材料契约

~~~mermaid
flowchart TD
    S[SessionApplicationService 当前slot] --> F[收藏公开读取边界]
    S --> M[ReviewMaterialResolver]
    M --> L[lexical 数据集及严格查询]
    M --> F
    S --> Q[QuestionFactory]
    Q --> A[A1Generator]
    A --> I[CandidateIndexProvider]
    I --> L
    Q --> V[独立结构核对]
    Q --> D[题面草稿]
    D --> P[短事务发布]
~~~

| 建议组件 | 职责 |
| --- | --- |
| lexical: DatasetReadService / ReviewLexicalReader | 读活动代次、固定dataset严格查询、批量投影；不依赖review领域 |
| favorites: FavoriteMaterialReader | 按认证用户及favoriteId提供原证据、附属例句；不通过Controller、不向review暴露内部Mapper |
| ReviewMaterialResolver | 组合可靠身份、完整义项、可用原句及辅助信息；明确结果分类 |
| A1OptionComposer / ComparisonKeys | 纯规则，完整组组合与字面比较 |
| CandidateIndexProvider | 按数据集及规则版本管理紧凑只读索引及构建 |
| A1Generator / QuestionRuleChecker | 有界抽样、过滤、最终独立核对 |
| QuestionFactory | 阶段到题型映射、正常降级、产生未发布草稿 |
| ExerciseApplicationService | 发布、揭晓、纠错、正式提交协调；状态和回执见02/07 |

不需要每个名称单独建接口。跨模块I/O与纯规则分离；lexical提供事实，review负责学习规则。禁止直接调用收藏详情接口拼接释义，禁止让A1自己选下一任务。

### 3.1 材料对象（逻辑字段）

| 对象 | 字段 |
| --- | --- |
| DatasetStamp | datasetId、contentHash、activeVersion、datasetVersion、normalizationVersion、policyVersion、provider |
| FavoriteEvidence | userId、favoriteId、lemmaKey、lemma、firstSurface、保存datasetId/version、entryKey、senseKey、normalizationVersion、lemmaMethod |
| LegalSense | entryId/entryKey、senseId/senseKey、原pos/rawPos、zh、providerOrder、源顺序和来源定位 |
| ReliableMaterial | 当前可信lemma、真实显示词头、DatasetStamp、全部合法组、可核对的完整可用组、可用IPA、可信例句引用 |
| MaterialResult | READY / CONFIRMED_BLOCKED / RETRY_REQUIRED / STATE_CONFLICT及明确原因、核验依据 |
| QuestionDraft | slot/task/phase/版本、DatasetStamp、规则版本、实际题型、冻结来源及内容、生成/降级原因 |

完整合法组包括未展示、其他POS、超预算及不能直接展示的组，仍用于A1排除；答案页只展示可可靠核对的完整可用组。不可读材料不通过隐藏/压缩来伪造；若整个材料范围不能可靠确认，不能宣称全部合法范围已知。

### 3.2 目标身份解析

1. 从认证主体读取当前有效收藏及task绑定的favoriteId。缺收藏按取消/状态核对处理，不以客户端lemma或当前原文猜测。
2. 读取活动slot的READY dataset及manifest，核对支持的契约、datasetId、版本、归一化版本和contentHash一致性。未配置、全局不可用或无法读状态属于系统/待核对错误，不批量暂缓。
3. 同一数据集时，使用保存的entry_key在dataset内定位entry；从其sense metadata核对sense_key及归属，entry的lemma_key必须等于收藏lemma_key；核对保存provider/version/normalization及first_surface可信EXACT或INFLECTION证据（按实际保存的lemmaMethod）。缺失/矛盾不使用首义快照补齐。历史合法数据若字段缺失须另有已验证证据，否则确认身份阻断。
4. 按可信lemmaKey直接读取全部entry和sense，按(sourceOrdinal,sectionOrder,componentOrder,entryId)排列entry，按(providerOrder,senseId)排列sense；不按POS hint、原句或收藏首义重排。同lemma的多个词条全纳入；其他lemma的可信形态匹配不并入。源ID与JSON/标量列核对，连续顺序、无孤儿、非空entry。确认数据集完整性异常属于系统错误，不能把部分读取结果当完整。
5. 若活动datasetId与保存不同，首版默认需要明确批准的可信同一身份映射和完整新资料。没有映射时暂缓，保留任务和首评；不只凭相同lemma/entryKey/senseKey继续。BundleValidator显示entryKey为source ordinal派生、senseKey为p序号，跨版本可能重新指向其他材料；它们本身不是迁移证据。后续可信映射设计另立迁移方案，不新增自动跨版本适配。
6. 目标已确认但显示词头另有可信lemma时，仍有可靠核对材料，选择题降级自主回忆，不把目标身份与显示歧义混淆。例 intimidating 的实验降级不代表其收藏无效。

源数据集同一且有可靠原型时，当前词头按正式包同lemma第一entry的headword，音标用既有PhoneticSelection适配。保存first_surface不强制为题头。真实词头与lemmaKey按现有规范；不能由显示字符串或原句反推其他原型。

### 3.3 可信关系

trustedLemmas(k)=精确lemma k（若存在）∪ 可信INFLECTION(surfaceKey=k)关联的entry所属lemma。NAVIGATION及REDIRECT不作为身份，可信直接边为surfaceKey↔targetLemma双向关系；不取传递闭包、不把共享词形的所有原型合并、不调用新的词形推断。A1的displayAmbiguous(lemma)检查trustedLemmas(lemma)去除自身是否非空，使用正式键，不自行另做英文规范化。候选本身歧义排除，候选与目标直接可信关系排除。

## 4. A1 选项组合与冲突键

### 4.1 组合规则（与Python一致）

按所有合法组的原始顺序遍历。原文zh保持不变；可读性与实验相同：非空，至少一个汉字（实验范围 U+3400～9FFF、U+20000～323AF、U+F900～FAFF），拒绝匹配明显HTML标签、Cc/Cf/Cs控制/格式/代理字符及U+2028/U+2029。Java先验证Unicode合法，不能截断代理对。比较规范化后重复的完整组只展示第一次；将能放入预算的完整组加入，放不下的跳过、继续检查后续短组。组间分隔符为三个码点的" / "；总预算40码点。用String.codePointCount而不是length或字节数。首个已展示的非unknown POS为anchor；全unknown时通用池。不从未展示组借POS。

~~~java
for (LegalSense s : orderedLegalSenses) {
    if (!readable(s.zh())) continue;
    if (!seen.add(normalized(s.zh()))) continue;
    int addition = codePoints(s.zh()) + (groups.isEmpty() ? 0 : 3);
    if (length + addition > 40) continue;
    groups.add(s); length += addition;
}
~~~

上例为伪码。正确和错误项共用组合函数。无组能装入但有可靠完整核对材料→替代；无可靠材料→阻断。不能通过调整正确项顺序或截断长义项增加覆盖。

### 4.2 精确比较键

实验比较流程为 NFKC → Unicode full casefold → 按Unicode空白折叠为单空格（去首尾）。在此文本上构建：全组compact键（去空白及分隔符 ";"、","、"、"）；括号栈外遇上述分隔符时切片，各片段同样compact，排除空键。括号对为 () [] {} 【】；先NFKC再扫描，括号内分隔符不切片但compact仍删除分隔符。保留原括号字符。与实验相同处理不匹配的括号，不能为了“清洗”随意删除括号内容。匹配时使用集合交集，不使用子串包含、Jaccard或语义模型。

注意Java Locale.ROOT lowerCase 不等价于Python casefold，例如 ß→ss。建议采用支持完整Unicode folding的Java实现（优先评估小范围使用ICU4J的NFKC及full casefold，版本和依赖待构建验证），不手写只支持ASCII的映射；不要直接用NFKC_Casefold一体化处理替代两步，因为可能删除默认可忽略字符而改变语义。Python3.10实验Unicode13.0，Java/ICU版本可能不同，需记录版本并以固定黄金向量/真实样本核对。Python isspace与Java isWhitespace也不完全相同，明确等价空白规则（含NBSP、U+001C～001F等Python语义）；拒绝未配对代理字符。正式实现若存在差异先定位影响，不静默改变比较规则。

示意（非真实词典数据）：

| 目标合法组 | 候选展示组 | 结论 |
| --- | --- | --- |
| 收费；要价 | 收费 | 规范化分号后片段相同，排除 |
| 未展示的“指控；控告” | 控告 / 谴责（两个来源组之一含控告） | 对全部合法组核对，排除 |
| A（B，C） | B | 括号内不切片，不能仅因B子串而排除 |
| 停止 | 终止 | 精确规则不保证识别同义，语义风险仍在 |

分别缓存 fullKeys(lemma) 与 displayKeys(lemma)。fullKeys来自全部合法sense.zh（不是compose结果，不能先做readable、预算或POS筛选）；displayKeys仅由实际入选完整组生成，不能把整条" / "展示文本当唯一比较键。候选与目标检查displayKeys(candidate)∩fullKeys(target)，候选之间比较各自displayKeys。

## 5. 候选索引：紧凑、版本化、可重建

### 5.1 取舍

每次从MySQL查询随机候选/逐词读取义项会造成排序扫描或N+1；每题复制6万候选打乱也浪费。当前规模建议同JVM只读索引，MySQL仍为权威。普通lookup缓存与复习索引分开。不预先为所有lemma生成三干扰项或全量两两冲突矩阵（O(n²)）；预计算每lemma的组合、键和可信关系即可。

### 5.2 数据加载与结构

按明确datasetId、READY不可变版本读取，不在每页重新读取active而混合数据集。新mapper投影建议：

| 投影 | 字段与查询方向 |
| --- | --- |
| entry | id,entry_key,lemma_key,headword,source_ordinal,section_order,component_order；按(dataset_id,id)键集分页 |
| sense | id,entry_id,provider_order,pos,zh、必要senseKey/来源；按(dataset_id,id)键集分页 |
| form | surface_key,entry_id,relation,identity_confirmed；按复合PK键集分页，构建可信边时只取INFLECTION true |
| manifest | dataset及统计数量、hash、规则版本；批次结束核对 |

建议每页1000行作为初值，按实际包与内存/连接时间测量调整；禁止OFFSET深分页和每个lemma一次查库。使用固定字段投影，避免保留完整metadata_json/英文定义/词典例句大对象；必要来源字段可由JSON_EXTRACT或小投影适配，核对标量与元数据一致。加载时核对counts、entry/sense引用、顺序、可信关系契约（完整form总数可单独查询，不能用可信子集数量比对全form）。不把数据库内容hash误当逐行重算验证；若需独立完整性验证复用导入工具及真实包回归。READY数据集不可原地修改为其他内容；发现异常停止发布。

内存表示推荐稳定lemma数组（以Unicode码点顺序排序；Java UTF-16 String.compareTo对补充字符不同，必要时码点比较），lemma→整数索引；每个条目存选项原文/来源senseId、anchor、码点长度、full/display键及歧义标志。已知POS池和通用池用整数数组，通用池包含所有可构造选项，包括unknown；歧义候选在过滤时排除以保持A1预算语义。直接可信边仅保存确实需要的键及邻接集合，可先用普通Map/Set、String共享，不一开始手写压缩结构。完整答案资料按需严格查询，不在索引长期保存用户收藏/原句/译文或整份词典JSON。索引按datasetId/contentHash/normalizationVersion/policyVersion/A1规则版本/Unicode比较版本标识；activeVersion用于发布资格栅栏，不要求同内容重复构建。

### 5.3 生命周期及资源控制

- 首次需要A1时触发单飞构建（同一代次最多一个构建者），可在应用就绪后受控预热；不让启动强制等待大索引，也不在用户协调事务内构建。
- 构建采用有界批次和有限等待；未就绪/失败返回明确可重试状态，不把全部选择题变成“候选不足”以掩盖系统故障。自主题不依赖A1索引，建组资格也不要求先生成所有题。
- 完整核对后原子发布不可变索引；请求持有固定快照直到结束。active切换后旧快照不用于发布新题，正在使用者可读至结束但不能越过资格检查。只保留当前索引与必要的在途引用，不无限缓存历史版本。新建失败不能用旧代次假装当前。
- 首次构建并发、多实例分别可重建，不做分布式缓存/锁。每个实例的构建并发受控，资源不足明确错误。应用现有查词缓存16MiB不是A1索引预算，实验峰值RSS未知；正式实现须实测堆增量、构建峰值、新旧代次共存和冷/热延迟后决定预算。若内存超出部署可接受范围，优先紧凑投影/共享字符串/候选有界数据库查询方案，保持规则，不引入Redis或独立服务。未测前不承诺具体内存SLA。

## 6. 有界随机抽样与生成

### 6.1 不复制整个候选池

实验每次copy+shuffle全池，正式只需要同一随机排列的前最多200个候选。建议对稳定整数池采用稀疏部分 Fisher–Yates（不修改共享数组）。每步从剩余位置均匀取一个，借局部Map模拟交换，得到无放回前缀；时间/空间O(min(n,200))。种子为每次准备草稿的服务端随机种子（测试可注入固定seed），记录算法/版本及必要摘要便于复现；正确选项顺序另外独立shuffle。不能通过公开可推导的optionId/seed向客户端泄露答案；正式恢复依赖冻结实例，不依赖重跑随机数。

~~~java
// 伪码：pool只读；rng.nextInt(bound)均匀且bound>0
for (int i = 0; i < Math.min(200, pool.length); i++) {
    int j = i + rng.nextInt(pool.length - i);
    int atI = swaps.getOrDefault(i, i);
    int atJ = swaps.getOrDefault(j, j);
    prefix.add(pool[atJ]);
    if (j != i) swaps.put(j, atI);
    swaps.remove(i);
}
~~~

第i次从尚未抽取位置[i,n)中均匀选取，虚拟交换把旧i值放到j，输出新i值；已消费位置不再访问。与全量均匀shuffle前缀分布等价，但PRNG实现不必相同；测试确定性、无重复、空/小池、200边界。为了保持访问语义，预取200个位置不等于检查200个候选，分别记录抽样数和实际访问数。

### 6.2 两轮搜索（精确契约）

- 已知anchor选同anchor池；unknown选通用池，模式分别SAME_POS/POS_UNKNOWN_POOL。不先移除目标或歧义等再抽样，否则改变实验预算语义。
- 第一轮取同一前缀的前min(100,n)个，长度差≤max(4,ceil(correctLength×0.5))；按顺序筛到3个立即停止。
- 不足3个则清空已选择项，从同一前缀起点开始第二轮，最多min(200,n)个，长度差≤max(8,correctLength)。不是保留第一轮选项继续追加，也不是重新洗牌或从101开始。
- 每轮每个候选同时检查目标身份/直接可信边、候选显示歧义、长度窗、候选displayKeys与目标fullKeys、与已选候选displayKeys冲突。其他约束不放宽。
- 最多200个不同候选，最多300次实际访问；未找到3个则正常降级，记录POOL_EXHAUSTED（池≤200）或BUDGET_EXHAUSTED。不能随机无限重试或换语义模型。
- 生成正确项+三个不同候选，再独立打乱四项，执行最终规则核对。规则核对失败是系统异常（FINAL_CHECK_FAILED），不是正常候选不足。核实可靠答案后可按需求批准的系统降级处理，首版默认错误/重试，不静默伪报生成成功。

~~~mermaid
flowchart TD
    A[可靠目标材料] --> B[组合40码点正确项]
    B --> C{可组合且显示无歧义}
    C -->|否且可靠核对| D[原阶段替代自评]
    C -->|是| E[选择POS池或通用池]
    E --> F[取同一随机前缀200]
    F --> G[前100严格长度 其余约束不变]
    G --> H{三个合法候选}
    H -->|否| I[清空选择 前200放宽长度]
    I --> J{三个合法候选}
    J -->|否| D
    J -->|是| K[四项独立打乱及最终检查]
    H -->|是| K
    K -->|通过| L[返回题面草稿]
    K -->|异常| M[系统错误 核对/重试]
~~~

最终检查要从目标与选项来源重新断言四个不同lemma、四个不同显示文本、唯一正确项、原文/完整组/40码点、POS模式、可信身份、全部合法组及干扰项间精确排除。生产轻量自检可共享纯规范化基础；回归独立核对器应从原始资料重建而非复用生成器输出缓存。不要把唯一系统正确ID解释为证明语义唯一。

## 7. 题面类型、个人例句与反馈

| 业务phase | 正常题型 | 允许替代 |
| --- | --- | --- |
| N1、O2 | CHOICE | A1合规降级且可靠答案→RECALL_FALLBACK |
| N2 | CONTEXT_RECALL | 无有效原句且可靠答案→RECALL_FALLBACK |
| N3、O1、O3 | RECALL | 正常自主回忆，无额外模式 |

题型不等于阶段。所有题需可靠身份和完整可核对材料；缺音标/录音不阻断。用户不能选题型。

原句通过现有收藏公开读边界按created_at,id获取，逐条验证归属、非空、UTF-16 wordStart/wordEnd（0≤start<end≤sentence.length，不切断代理对）、substring等于保存surface，结合原收藏已验证身份及可信证据；不按全句字符串替换、不从原书重新定位。无效例句跳过，合法的旧译文损坏不隐藏英文。N2固定第一条有效句，反馈最多三条；不轮换、不生成新句、不做语境WSD。原句与书名来自实际保存，翻译只在反馈后按原授权接口主动调用，已保存合法译文可直接显示，新译文即时显示不自动写收藏；晚到结果按当前用户、exerciseId、exampleId隔离。播放真实en-GB优先或注明实际口音，现有音频资源不可用仅局部反馈。

反馈释义按原生完整可用组，默认前三组并展开全部，按真实pos/rawPos展示；可核验的语境义项才标注，不默认首义正确。题面DTO仅包含必要字段，CHOICE给四项opaque ID和文本、不含来源lemma/senseId、正确身份、seed、内部判分提示；CONTEXT_RECALL只英文句及可信范围，无译文/释义/额外原句；RECALL只词头/真实IPA/音频能力。服务器不预发隐藏答案（CSS隐藏也不合规）。反馈DTO在合法揭晓后返回暂定判定、选择摘要及学习材料；与[UI规格](../../../ux/design/vocabulary-review/design-spec.md)一致。

## 8. 题目实例与正式判分

### 8.1 冻结逻辑数据

| 字段 | 作用 |
| --- | --- |
| exerciseId、userId、favoriteId、groupId、taskId、phase | 唯一实例及权限/状态绑定 |
| slotRevision、attemptRevision、answerRevision | 准备发布、重新作答、暂定反馈版本（可合并等价实现，07确定） |
| DatasetStamp、ruleVersion、实际题型/降级原因 | 资料版本与可追溯规则 |
| 词头、真实IPA（可空）、选项顺序及opaque optionId、原文、内部lemma/sense来源、correctOptionId | 固定题面与服务端判分；ID为每题不透明标识，不直接用实验可推导digest作公开ID |
| N2原句exampleId及可靠内容摘要/范围 | 保持原有效单句；引用不可变收藏例句，发布/恢复核对，不复制全文到历史 |
| 状态及暂定作答 | UNANSWERED / REVEALED / CONFIRMED / INVALID；选项或自评、判定、作答资格 |

长期只保留最小正式事件/回执和必要规则来源，不为历史结算长期复制整份答案、私人例句或译文。当前冻结四项必须跨重启可恢复，不能仅保存seed重生成。答案资料在同一固定数据集可靠读取并核对版本；若以后材料变化不得以新义项重新给旧题判分。物理JSON/关联表取舍留06。

### 8.2 先选择占用、事务外准备、短事务发布

沿用03 currentSlot：短事务取得/恢复占用，事务外取材料及生成；发布前持用户协调点，验证slotRevision、task/phase、归属、有效材料以及活动词典代次。现有activate锁active再锁dataset，推荐复习发布/揭晓/新正式提交在必要短事务中以锁定读（可用共享锁或现有锁方案，07审查）核对active，确保激活和复习有效确认有明确先后，不把全索引构建放在锁内。必须审查与收藏/数据库FK的完整锁顺序；不宣称已证明无死锁。活动槽version变化时重新核对；首版依据变化作废未提交旧题，即使切换回相同dataset也不盲目沿用旧资格。相同活动版本、同实例重复读取返回固定题面。普通GET不擅自废弃其他窗口已揭晓作答。

### 8.3 揭晓与纠错

| 当前状态 | 请求 | 结果 |
| --- | --- | --- |
| CHOICE未作答 | 提交当前optionId | 比对冻结correctOptionId，生成暂定PASS/FAIL |
| CHOICE未作答 | 查看释义 | 暂定FAIL |
| 回忆未作答 | 认识/不认识 | 暂定PASS/FAIL |
| 回忆已揭晓PASS | 记错了 | 改暂定FAIL，增加反馈版本/等价资格 |
| 已揭晓FAIL或选择题已揭晓 | 重选/改成PASS | 拒绝，不变更 |
| 同一已应用揭晓/纠错重试 | 相同事件 | 返回原确认及最新合法反馈，不能再次变化 |
| 未确认退出后明确重新作答 | 废弃旧attemptRevision、原有效题面开放新资格 | 未正式计数 |
| 下一词 | 提交当前有效反馈身份 | 按02/07正式事务，服务端以已确认暂定评价判定 |

客户端不能传pass覆盖选择题，不能在未揭晓时调用下一词跳过；错误optionId、跨实例、过期作答版本拒绝，不当用户答错。纠错与正式提交竞争按同一协调协议；若纠错先确认，则旧反馈版本不得作为PASS提交，若正式提交先确认则纠错不能撤回历史。确切请求标识、响应回执和恢复协议由07定义。未确认请求先核对；不使用超时推测失败。

### 8.4 资料变更、坏题与故障

| 结果 | 行为 |
| --- | --- |
| 合法无四项/显示歧义/超预算 | 原阶段替代；仅替代的正式提交计练习 |
| 单词级可信身份或词义确认阻断 | 作废旧资格，BLOCKED，原phase/首评保留 |
| 词典整体未就绪、读取超时、索引构建失败、异常结构 | RETRY_REQUIRED或状态核对，不批量BLOCKED、不计失败 |
| 未提交实例确认坏题/版本失效但可靠材料仍存在 | 作废旧实例与资格，原阶段回等待队尾；优先其他合法候选，原P/last不变；仅剩一词可重出 |
| 已提交后发现题有语义问题 | 记录问题，停止继续使用失效题；不自动改历史/FSRS；修复另审批 |
| 收藏取消 | 同事务终止资格及任务，按03处理所有组 |
| 当前已确认但下一题失败 | 原提交成功不回滚，仅独立重试准备 |

坏题轮转不增加正式练习，且同一请求内不无限生成/作废/轮转；若无法取得合规题且有可靠核对资料，可按已知正常原因降级；若系统异常未解决，提示重试。普通未发布草稿过期/准备失败不等于已发坏题；可保留占用重试。只有确认未提交且旧资格不能再生效才能作废。语义质量尚未评审，不新增AI判分或主动举报系统。

## 9. 与组内调度同步修正

RV-COMMON-010明确“恢复回到队列尾部，同批保持原等待顺序”，RV-COMMON-011推荐坏题作废重新轮转、优先其他词。上一版03用initialPosition+lastPracticeSeq恢复旧位置，对这些非练习入队事件不成立。示例：A.last=1，B.last=2，C.last=3；A暂缓恢复时必须排B、C之后，同时last(A)仍为1。只修改last会伪造正式事件。

本次将03修订为独立waitOrder与lastPracticeSeq：初始waitOrder为initialPosition；每次未完成正式事件、确认阻断恢复或坏题重入轮转分配新的尾部序号（组成员≤10，可取全组最大waitOrder+1）；同批恢复按原waitOrder排序再分配。P/last只在正式事件变化。无完整队列数组、Redis或额外队列表。当前有效题普通恢复不重新排队；确认失效未提交题才走作废轮转。组尾例外仍按候选真实gap计算。正常36/8题轨迹不受变更影响；前轮实际模拟仅覆盖正常练习，不声称已验证新异常分支。

## 10. 回归、性能与必要验收

| ID | 核对项 | 预期 |
| --- | --- | --- |
| Q01 | 固定datasetId/contentHash、真实MySQL读出的entry/sense/form与正式包对照 | 完整数量、身份、原序及来源匹配；不混代 |
| Q02 | 同lemma多entry、保存entry/sense证据不匹配、仅NAVIGATION、跨版同名 | 完整聚合但不混lemma；不可靠阻断 |
| Q03 | 40/41码点、补充平面汉字、重复组、超长后短组、括号/全半角/空白/ß | 与实验字符契约一致；不截断 |
| Q04 | 隐藏合法目标义项冲突、干扰项相互冲突、直接INFLECTION、显示歧义 | 正确排除或合法降级 |
| Q05 | 已知/unknown anchor、同一前缀两轮、长度窗、候选不足 | 模式与预算正确；第二轮清空；最多200唯一/300访问 |
| Q06 | 稀疏抽样固定seed、n=0/1/99/100/200/大池 | 无重复、不修改共享池，前缀确定 |
| Q07 | 原句UTF-16范围、无原句、有译文、缺音频 | 合法单句；题前无泄露；降级/辅助失败不阻断 |
| Q08 | 冻结四项、重启/刷新、两个窗口发布、错optionId | 同实例不变，唯一有效发布，非法请求不计FAIL |
| Q09 | 揭晓/纠错/旧作答资格、提交丢响应 | 暂定不推进，服务端正式结果唯一 |
| Q10 | 切换数据集、旧草稿迟到、坏题确认、跨组恢复 | 不混版本，旧资格作废，尾部轮转不增P/last |
| Q11 | 整体故障/索引失败与确认单词阻断 | 区分状态，不批量暂缓或假结算 |
| Q12 | A1固定旧100/新1000及重复30词样本 | 按实验冻结身份及分母报告生成/降级/错误，独立核对100%、错误0、生成覆盖≥80%；与87%/94.4%基线差异解释 |
| Q13 | 实际应用堆、冷构建、热生成、SQL次数/连接占用、版本切换峰值 | 记录环境与实测，确认资源可接受；无N+1/全池逐题复制；不以离线P95冒充HTTP指标 |

Q12复用现有样本与实际包，不重新生成实验目标；Java PRNG及抽样前缀不要求复现Python选项逐项相同。比较规范化/组合/来源及独立结构规则才是等价性核心。若覆盖下降，区分材料差异、Unicode契约、抽样预算和内部故障；不能排除失败样本、把降级当成功或调整规则偷偷追指标。语义状态继续NOT_EVALUATED。必要纯规则测试与真实入库回归、少量真实事务用例合并，不做大规模额外算法实验。

## 11. 交付给后续设计与限制

05接收02的完成意图，不依赖A1索引；06落实固定题面/资格/来源、组waitOrder与last、最小历史及必要数据库查询索引；07落实活动代次锁序、发布/揭晓/纠错/正式提交回执、旧请求隔离及API。具体ICU依赖版本、真实堆预算、分页大小、超时及启动策略须通过正式环境验证；没有可靠证据前不承诺生产性能。跨版本可信映射、物理历史保留及语义修复未设计为首版功能。

本轮只读实际源码、实验代码与结果并编写设计；未连接运行库、未构建Java索引、未跑应用或重新执行A1实验。独立等待序号是对前轮设计的纠正；其他索引、抽样、规范化实现、实例结构均为工程推荐，待整体技术评审。下一阶段为05长期复习计划详细设计。
