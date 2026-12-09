# RV-EXP-01 技术设计：OALD10 数据可用性及纯规则出题

2026-12-09｜设计待实验验证｜应用源码基线 8bf7854e4a78aac08d252bbf702286301216c726

## 1. 问题与设计目标

选择题是新词第一阶段和旧词遗忘强化的基础词义辨识，不是近义词考试。给一个英文词头和四个中文完整义项，仅一项合法。错误的判分会导致学习重置或强化，因此宁可降级也不制造歧义。RV-CARD-003/004 要求真实词典释义、不按标点拆分选项、排除目标词全部合法义项、不能可靠出题则保留业务阶段转自评。

研究问题：正式包能否提供足够可读的同词性释义？是否能定位收藏对应的义项？纯规则能否排除大多数重复和语义冲突？对多义、同形、词形、长义项的覆盖如何？不解决学习效果、长期计划、卡片布局、正式缓存或 API 开发。

设计原则参考 Brown 等 [Automatic Question Generation for Vocabulary Assessment](https://aclanthology.org/H05-1103/) 和 [Automatic distractor generation for multiple-choice English vocabulary questions](https://doi.org/10.1186/s41039-018-0082-z) 的候选收集、过滤、排序思想。其任务并非本项目英选中学习题，不能直接套用论文质量结论。此次只验证纯规则。

## 2. 当前代码与实际数据现状

### 2.1 已完成的词典切换

依据 [R03-04 记录](../../../implementation/m02/oald10-r03/r03-04/README.md)、[构建摘要](../../../implementation/m02/oald10-r03/build-summary.json)、[中文与形态审核](../../../implementation/m02/oald10-r03/quality-review.md)，12 月 6 日 readict_dev 已完成 V12 迁移和正式 OALD10 切换，旧 COL 正式入口已删除，独立音频工具保留。旧实验计划中 COL 仍在使用的描述已过时。

| 已记录的发布基线 | 值 |
|---|---|
| schemaVersion / provider | readict-oald10-bundle-1 / local-oald10 |
| datasetVersion | 2026.08.23-r03.1 |
| datasetId | 3ebef0c1-175b-8611-98cf-9bc9e33e938b |
| contentHash | 4d5b65df48690f53052dcc4983bd82d49bba5c2c0f240af1c141a0850f26b78b |
| converter / rules | oald10-import-1.0.2 / oald10-structure-v3 |
| normalization | lexical-normalize-v1 |
| entries / senses / forms | 67696 / 100910 / 212037 |
| 包大小 | 177977983 bytes（历史构建摘要） |

entries 不是去重后的 lemma 数，senses 不是可直接用于选择题的义项数。历史开发审核 100 项中 95 项存在合理中文，300 个形态探针通过，但审核并非独立盲测，不能证明所有释义准确或可出题。当前实验必须重新读取实际包。

### 2.2 源码核对与复用边界

| 当前实现 | 已验证的职责 | 实验如何使用 |
|---|---|---|
| [OALD10 工具 README](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/tools/oald10-import/README.md)、[schema.json](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/tools/oald10-import/schema.json) | 已解包 Yomitan format 3 → 正式五文件包；字段与摘要契约 | 直接读取已验证包，不重新写解析器 |
| [V5](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/resources/db/migration/V5__dictionary_foundation.sql)、[V12](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/resources/db/migration/V12__oald10_dictionary_relations.sql)、[DictionaryMapper.xml](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/resources/mapper/lexical/DictionaryMapper.xml) | entry、sense、form 结构化入库；INFLECTION 与 NAVIGATION 区分 | 离线包与正式数据库同源，不新增 SQL 或读写 DB |
| [LocalDictionaryProvider](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/lexical/core/LocalDictionaryProvider.java) | 精确词头+可信屈折；无可信候选时才查普通导航；保留各 region 和义项；hint 只排序 | 根据包重建必要身份索引；不把首条或 POS hint 当作语境消歧 |
| [LookupService](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/lexical/application/LookupService.java) | 为可信 region 的各义项创建 FavoriteDraft | 明确收藏可追溯身份 |
| [DictionaryCard.tsx](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/frontend/src/features/dictionary/DictionaryCard.tsx)、[FavoriteService](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/favorites/application/FavoriteService.java)、[V9](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/resources/db/migration/V9__favorites.sql) | UI 将 groups[0]?.senseId 作为收藏参数；保存 lemma、entry_key、sense_key、pos_snapshot、meaning_snapshot、dataset 等 | 该收藏首义是可追溯的选择，不保证是原句义；实验分别评价选项正确与目标学习义一致 |
| [FavoriteLexicalView](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/favorites/application/FavoriteLexicalView.java) | 当前词典 lookup(lemma,null)，按相同 lemmaKey、可信、可收藏、非导航筛 region；输出有 limit，失败回快照 | 不从 UI 默认三组或收藏摘要抽取排除集；不能把 snapshot 当作完整当前义项 |

当前代码已有词典基础、收藏身份，无需预设语境消歧已实现。导航不是身份。例如历史记录 saw 同时有 saw 与 see 候选，okay 仅参考导航到 ok，run 有 52 义项。实验须显式覆盖这些情形。

### 2.3 正式输入契约

默认使用 readict-app/tools/oald10-import/.local/package-06（历史复现路径，实际由执行者显式传参）。源目录及包均可能仅存在本机，不假定远程可读。使用现有 CLI validate 校验，不直接解析原始 Yomitan、MDX 或读取数据库。读取 manifest.json、entries.jsonl、senses.jsonl、forms.jsonl；quality-report.json 供检查。所有文件只读，保留 manifest 版本和文件 SHA256。

| 文件 / 字段 | 用途 |
|---|---|
| manifest: schemaVersion, provider, datasetId, datasetVersion, normalizationVersion, rulesVersion, contentHash, files, counts | 固定数据版本与可复现输入 |
| entries: entryId, entryKey, lemmaKey, headword, sourceOrdinal, sectionOrder, componentOrder, sourceLocator | 词头及同形词条身份、稳定顺序和原文定位 |
| senses: senseId, entryId, senseKey, providerOrder, pos, rawPos, zh, definitionEn, labels, translationSources, examples, sourceLocator | 释义文本及证据；只用完整 zh 做选项；其他字段用于审查而非生成 |
| forms: surfaceKey, entryId, relation, priority, identityConfirmed, evidence | 可信屈折关系及歧义检测；不把 NAVIGATION 作为同义或原型 |

词性采用真实 schema 枚举 adjective/adverb/auxiliary/conjunction/determiner/interjection/noun/number/preposition/pronoun/unknown/verb；不直接用 UI 的 n./v. 标签。unknown 不进入正常同词性池；rawPos 仅辅助诊断。definitionEn 可能 null，translationSources 可能 UNKNOWN（合成包明确允许）；不将其值独立当作错误或可信证明，统计并抽查。

源包 zh 已按完整原生义项组提取，不按中文分号拆成多个答案，也不将词典 examples、labels、英文定义拼进选项。保留原文；任何筛选只影响出题资格，不改字典或 UI。

## 3. 数据可用性分析（P1）

### 3.1 加载与索引

建议使用 Python 3.10+ 标准库，逐行严格 UTF-8 JSONL，拒绝重复键、空行、无效记录和重复 ID。先运行既有正式包校验，实验仍核对 manifest/counts、文件摘要及关联完整性。用轻量 dict/list 或本机 SQLite；以 dict 为首选，若实测内存过大才采用 SQLite。无需向量库、模型或 Spring Boot。

建立以下只读索引：entryById、entriesByLemma、entryByKey（重复键则报契约错误）、sensesByEntry、senseById、formsBySurface（只把可信 INFLECTION 用于身份；保留导航诊断）、formsByEntry（检测可信词形关联）、poolByPos。源顺序按 sourceOrdinal/sectionOrder/componentOrder/entryId/providerOrder/senseId 排序，与 Provider 的稳定顺序对应。禁止以行号代替正式 ID。

完整语义排除集和可出题池必须分开。前者包含目标所有合法义项，即使过长、unknown、非首义或不能作为选项，也不能因为过滤而从排除集合消失。后者只包含满足出题质量要求的释义。

### 3.2 需要输出的统计

| 指标 | 分母、计算口径 |
|---|---|
| 原始包规模及关联 | manifest counts 与实读 entries/senses/forms；孤儿、重复、空义项等必须为零或明确阻断 |
| 不同 lemma 数、同 lemma 多 entry 数 | distinct lemmaKey；区分同形词条和多义项 |
| 每 lemma 义项数 | 全义项聚合；记录 1、2～5、6～10、11+ 及分位数、最大值 |
| 词性数量 | 全部 senses 各 POS 计数、不同 lemma 数；unknown 单列 |
| zh 长度 | Unicode 字符数（含标点）分布、P50/P90/P95、过长数量；不使用 UTF-8 字节数作 UI 长度 |
| 文本质量 | 空白/缺汉字/控制字符/换行/HTML 残留/重复、translationSources 分布；分别统计，重叠原因可多记 |
| 词形歧义 | 精确 headword 同时为其他 lemma 的可信屈折、仅导航的 surface、多个可信 lemma |
| 可用候选 | 按 POS 记录过滤前后义项数、不同 lemma 数、标准化不同释义数；至少三条干扰项的只是必要条件 |
| 目标可用性 | 可选正确义项、无合格义项、身份歧义、收藏关联失败；使用分层样本另报原因 |

随机抽查至少 20 个真实义项的源定位及显示文本（每个主要 POS 及困难类型均覆盖），验证字段映射，不把 20 项抽查视为全部词义审核。统计只报告发现事实，不补造词义，不因历史记录 PASS 跳过本次检查。

## 4. 正确答案选择

### 4.1 统一实验输入

Target 包含 sampleId、lemmaKey 或待解析 surface、可选 datasetId/entryKey/senseKey（或实际 senseId）、sourceKind、原句及独立人工目标义（本机可选）。样本分词头输入与真实/构造收藏引用两类，构造收藏引用必须由真实包生成并标明 simulated-favorite，不声称读取用户 DB。

显示题目为确认的 entry.headword，不直接显示 first_surface。lemmaKey 用正式包原值；需要规范化的外部 surface 复用锁定应用规范化规则，不能随意使用 lower/strip 替代；本轮优先直接以已冻结 lemmaKey 为键，形态边界另用精确包 surfaceKey 探针。普通导航不建立目标。

### 4.2 答案决策顺序（候选技术默认）

1. 若有与当前 datasetId、lemmaKey、entryKey、senseKey 相互一致的收藏引用，选择相应真实义项。若传 senseId 则与同一记录交叉核验。它是收藏时首义，不标为语境消歧结果；人工另查目标学习义是否适合。若引用无效/过期/选项太长或不可用，记录 TARGET_REF_INVALID 或 TARGET_NOT_READABLE，第一轮不静默改考别的义项。
2. 无收藏引用时，按 Provider 源顺序在该 lemma 的全部精确词条中选择首个满足候选资格的完整义项，标为 DICTIONARY_ORDER，非语境排序。记录跳过的首义及原因。词性 hint 若有只作有证据的选择约束，不排除其他词性的合法答案；不能用人工期望义项替换真实算法输出。
3. 只有 surface 且有多个可信 lemma，不能猜收藏身份；返回 TARGET_AMBIGUOUS。仅 NAVIGATION 返回 REFERENCE_ONLY。未命中返回 TARGET_NOT_FOUND。
4. 已选 lemma 有多个同形 entry 是合法情况；全量聚合同 lemma 的所有义项，而不是选中的一个 entry。显示 headword 若还对应其他可信屈折 lemma（如 saw），在实验 B 中保守降级 DISPLAY_AMBIGUOUS（并记录额外合法原型），不把另一个原型当错误选项。后续评审是否扩大全部合法义项集合以提高覆盖。

单个 target 的正确义项在 A/B 对比及多个随机种子中固定。稳定身份取 datasetId+entryId+senseId；保存 sourceLocator 与原文摘要。无可靠释义时返回 BLOCKED_MATERIAL（不能用自评伪造答案）；有可靠词义但不能形成合法四选一返回 FALLBACK_RECALL。实验不写学习状态。

### 4.3 排除全集

对于确认 target，取其 lemmaKey 下所有 entry 的全部 zh 和可用 definitionEn。另由显示词头对应的确证 INFLECTION 检查其他合法原型；歧义按上述规则处理。即使词性不同、属于非首义、未进入候选池也纳入排除。可信屈折相连的目标/候选（直接关系）亦排除，普通 NAVIGATION 不做传递同义图；不把相关词条自动认作同义词。示例 charge 的收费/充电/指控均排除，不仅排除收费。人工仍须检查词典未覆盖的常见合法含义。

## 5. 纯规则算法

### 5.1 分离显示文本与比较键

displayZh = 源 sense.zh 原样；比较键仅用于检查。建议 NFKC、casefold（含英文）、统一空白及可比标点，生成 compactKey（去空白和常见分隔标点）与 segments（按中文/英文分号、逗号、顿号等分隔用于比较，不产生选项；不拆括号中的说明为新答案）。保留否定词、数字、词内字母，不删除汉字；不要将规范化后的字符串回写 displayZh。

长度默认 2～40 Unicode 字符、含汉字、无 HTML 形态标签、无不可显示控制字符/换行；40 为待调参的实验上限，不能截断真实义项。单字符合理译义（如 水）可能有价值，因此额外统计因最短长度排除的数量，开发集可验证是否改为 1～40；冻结后不得按测试集调参。括号中的真实用法信息保留原文；若导致不可读，整项排除。英文定义和标签不改写中文。

### 5.2 A 基线（仅离线比较）

相同目标、相同输入门槛与基本可读池；从其他 lemma 的完整释义随机抽取三条，不要求同词性、不做全义项语义冲突过滤；排除与正确显示比较键重复及彼此重复。A 故意不满足全部产品约束，只用于测量规则改进，不作为可发布题目或用户作答数据。

### 5.3 B 规则增强（拟采用候选）

从 poolByPos[target.pos] 召回稳定候选列表。以下规则依次处理，并为每条记录拒绝原因（可累加，主原因按顺序）：

| 编号 | 条件 |
|---|---|
| F01 | 候选属于同 dataset、存在合法 entry/sense、已通过可读性检查、POS 与目标完全一致 |
| F02 | 排除同 entry、同 lemma、目标与候选之间有直接可信屈折关系；不使用普通导航 |
| F03 | 候选 compactKey 等于目标任意合法义项 compactKey，或与其任一完整非空片段匹配（片段仅比较）则排除 |
| F04 | 候选任意片段与目标任一片段存在包含且较短片段不少于 2 个汉字；或双方 compactKey 存在包含且较短不少于 2 个汉字，排除为潜在重叠 |
| F05 | 字符 bigram 集合 Jaccard ≥0.60 且双方至少 3 字，标记并排除潜在重叠；可用 definitionEn 完整标准化相同作为额外风险排除；不宣称判断同义 |
| F06 | 已选的干扰项之间应用 F02～05 的相同重复/重叠检查（候选 lemma 不重复）；最终四项长度可比 |

长度偏差默认允许 abs(len(candidate)-len(correct)) ≤ max(4,ceil(len(correct)*0.5))；不够时可以扩大到 max(8,len(correct))，仍遵守 40 上限和全部安全规则；若仍不足三项则降级，不放宽全义项排除、同词性或真实性。以上 F04、F05、长度门槛均为候选数值；冻结前只在开发集比较并明确最终值。否定词可能造成误排，同义表达可能漏排，人工审核须记录两类风险。

### 5.4 候选选择与有限重试

先按 stable senseId 排序，再用固定种子对候选排列；为每个 sampleId、variant、seed 派生独立 RNG（SHA256 的固定字节转换整数，不使用进程随机 hash）。A/B 使用共同输入、对应种子，记录排序策略版本。B 在同词性池中选取第一批合格且长度接近的候选，逐个与已选项检查。推荐最多检查 200 条，初始较严格长度窗检查前 100 条；不足再从同一固定排列的完整前 200 条按放宽长度窗重新选择三条（不能把重复选项混入）。输出区分 POOL_INSUFFICIENT（全池不足）与 SEARCH_BUDGET_EXHAUSTED（有限检查后不足）。候选检查数记录实际值；不遍历整个大池对每个目标无限重试。

选项组合后对四项随机洗牌，正确项由 senseId 与固定 target 对应，而不是固定 A 或字符串相等判分。最终检查四项、唯一正确 ID、互异显示比较键、POS、全义项排除；未通过不发布题面。重复调用同一输入/规则/seed 应返回相同题目。正式应用的题目实例冻结及提交机制不在本次实现范围。

~~~text
generate(target, variant, seed):
    resolved = resolve_target(target)
    if unresolved_or_no_reliable_material: return reasoned_non_question
    answer = select_and_freeze_answer(resolved)
    if answer_not_eligible: return FALLBACK_RECALL
    forbidden = all_senses_of_target(resolved)
    candidates = stable_seeded_candidates(answer, variant, seed)
    selected = bounded_select(candidates, answer, forbidden, variant)
    if len(selected) != 3: return FALLBACK_RECALL(reason)
    options = stable_shuffle([answer] + selected, seed)
    if not validate_structural_constraints(options, variant): return reasoned_non_question
    return GENERATED(options, answer_id, evidence, rule_version)
~~~

结构校验不能证明语义唯一。不得把 GENERATED 称为已审核合格。

### 5.5 示例与风险

以下为自编例子，不是实际牛津释义抽取或运行数据。

- reluctant：不情愿的；勉强的。候选“不愿意的”可能漏过字符过滤；必须人工标记语义重叠；“慷慨的”“准确的”更适合基础辨识。
- charge：即使选择收费，也排除充电、指控等不同义项；不把词性不同的合法义项排除在 forbidden 外。
- saw：确认收藏对象为 saw 也不等于无提示题面只有 saw 名词含义；检测 see 的可信变形，候选 B 暂降级。
- lie/run：多个词条及大量释义，完整排除集不可截断。长释义不适合作选项，仍参与合法答案过滤。
- okay：若只有普通导航，不作为可信目标；不要沿 NAVIGATION 推导身份。
- 有耐心/没有耐心：重叠规则可能误排，记录覆盖损失，不把相似度当语义等价。

## 6. 实验输出与接口边界

每次生成保存 runId、sampleId、variant、seed、datasetId/contentHash、ruleVersion、target lemma/entryId/senseId、answerSource、status、reason、候选检查数、过滤计数、耗时、选项顺序及 ID/源定位、正确选项 ID。完整文字与原句只保存本机；公开报告为 ID、聚合、问题代码及自写概述。输出同一 target 的 A/B 共享目标，不因为某方案失败重新抽样。

未生成状态分为 FALLBACK_RECALL（有可靠学习材料但缺合格题）、BLOCKED_MATERIAL（身份或可靠资料不足）及 INPUT_ERROR（包或配置不合法，阻断运行）；原因细分 NOT_FOUND、REFERENCE_ONLY、TARGET_AMBIGUOUS、DISPLAY_AMBIGUOUS、TARGET_REF_INVALID、TARGET_NOT_READABLE、POS_UNKNOWN、POOL_INSUFFICIENT、SEARCH_BUDGET_EXHAUSTED、FINAL_CHECK_FAILED。歧义的目标身份不能被当作可自评的已确定学习对象；确认收藏身份但显示歧义时可保留词义核对的自评路径。资料不可用不产生失败练习。

实验先验证算法、数据及输出契约，业务集成后才设计 Java ChoiceQuestionService、题目实例 ID、版本化复用与提交幂等。生产端不得向题面提前返回正确选项标记；实验审核文件可包含答案。无需为验证新增 Redis、MQ、MySQL 表、HTTP 或前端页面。

## 7. 当前未验证的结论

既有包有真实中文、POS、义项与来源，具备开展实验的基础；实际可用池大小、真实收藏义匹配、生成覆盖率及语义冲突率未知。纯规则不等价于语义正确；当 B 不达标时先区分词典输入、正确义项、候选池、过滤漏排/误排、选项难度，再决定是否专项研究语义辅助。不预先引入模型，亦不以扩大覆盖为由取消已确认的唯一答案规则。
