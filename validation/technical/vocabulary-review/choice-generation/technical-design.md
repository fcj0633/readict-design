# RV-EXP-01 牛津词典多义项选择题生成：技术实验设计

2026-12-10｜v0.5｜第二轮增量验证见下；v0.3/v0.4原算法与首轮证据保留。语义质量未评价。应用源码核对基线：8bf7854e4a78aac08d252bbf702286301216c726。

## 第二轮配置补充（仅实验，不是正式产品规则）

本轮以A精确过滤为基础，固定原身份、完整组组合、全义项排除、搜索预算及随机机制，比较 A0（原40字）、A1（未知锚点通用池/40字）、A2（原词性限制/60字）、A3（通用池/60字）。下文原40字和同锚点规则描述第一轮；第二轮以对应配置覆盖这两处，B不继续优化。

`unknownPosGeneralPool` 默认关闭。开启时，仅目标没有已知锚点才从所有已构造选项的lemma抽取候选，标记 `POS_UNKNOWN_POOL`；不推断或更改POS。目标有已知锚点时仍严格同POS，全部身份、双向直接可信INFLECTION、显示歧义、全义项精确冲突和长度窗约束不变。候选和目标使用同一预算组合完整组。

新增独立 Checker 直接从源ID重建选项和比较键，不调用生成器组合/过滤/校验方法；对合法搜索降级独立重放候选搜索。自动汇总区分覆盖不足、核对失败、待自动核对和工程达标；语义始终 NOT_EVALUATED。第一轮100词仅作回归，新1000词在生成前从全lemma中均匀抽样，排除首轮开发/正式120词，不筛难词。拟选A1完成额外两种子30词和跨进程复现。

实测与取舍见 [第二轮结果](results/20261210-02/README.md)：推荐A1作为正式设计的候选输入，未知POS策略及最终展示容量仍需正式设计确认，不改产品需求。

本文首先说明要验证的技术和原因，再给出完整算法。执行任务及命令见 [执行计划](experiment-plan.md)，实际质量判定见 [评价标准](evaluation-rules.md)。本版替代 v0.2 的单义项正确选项和收藏首义选择方案；不再研究语境消歧。

## 1. 实验背景与目标

Readict 的新词第一阶段和旧词遗忘强化使用选择题，目的是帮助用户辨认单词含义，之后还有自主回忆。因此不需要像英语考试一样设置难以区分的近义词，也不必精确考查用户当时阅读原句中的某一个词义。用户收藏和复习的对象是单词，不是每个义项。

以 charge 为例，一道符合新需求的题可以是：

~~~text
charge
A. 充电；收费；指控
B. 放弃；抛弃
C. 鼓励；激励
D. 推迟；延迟
~~~

这是自编示例，不是牛津词典原文或真实运行结果。A 包含多个合法含义，但仍然是一个选项，用户只点击一个选项即可。四选一的“唯一正确”指唯一正确的选项，而不是目标词只有一个合法义项。如果 A 是“充电”，B 是“收费”，那么两项都可能正确；把这些含义放在同一选项中可以避免这类错误，但不能因此取消错误项过滤。

并非要求正确选项容纳全部词义。run 等高多义词可能有几十组义项，全部展示会使选择题难以阅读。能容纳时保留多个真实完整义项；放不下时按词典原始顺序选取能容纳的部分即可，不需要研究词义频率、收藏首义、原文句子或 AI 消歧。答案揭晓后仍可以按已有卡片规则展开完整真实释义。

### 1.1 真正困难的是什么？

生成一个正确选项相对简单：找到目标单词，把它的几组真实释义放到一起。生成错误选项则存在两个难点：

- 其他词的真实释义也可能属于目标词，例如从 recharge 抽到“充电”。
- 两条中文释义文字不同却可能含义相同，例如“收费”和“收取费用”。

即使正确选项因为长度限制没有展示“指控”，其他选项也不能出现“指控”。若某个错误选项包含“指控；谴责；批评”，仅其中一个义项属于目标词也应排除整项，不能要求用户判断哪个选项“更正确”。

本实验要解决的是：利用现有牛津词典和简单文字规则，能否稳定找出三个可读、明显不同且不含目标词合法含义的错误选项。

### 1.2 本次只验证三件事

| 实验 | 验证对象 | 要得到的判断 |
| --- | --- | --- |
| E1 数据可用性 | OALD10 全量义项、同词性词汇候选及多义项组合 | 是否有足够材料，简单组合能覆盖多少词 |
| E2 基础规则出题 | 按词性抽取其他词的释义组合，排除相同身份、目标全部义项及精确文字重复 | 不理解语义的基础规则是否已经足够 |
| E3 增强文字过滤 | E2 基础上加入包含匹配、字符 bigram Jaccard | 增加这些技术能否减少语义冲突，代价是多少 |

E1 是前置数据验证，E2、E3 是同一个出题实验的两个方案。本轮只执行自动技术验证，不再安排人工评审；语义是否唯一不能由结构检查证明，单列未评价。本次不研究原句义项选择、不做长期复习算法、记忆效果、语义模型或生产接口开发。

## 2. 技术方案：具体要验证什么技术，为什么？

### 2.1 方案 A 与 B 的区别

这里的 A/B 是离线算法对照，不是在线用户实验。A 和 B 使用同一词典、同一批目标词、相同正确选项、候选池、候选排序、长度约束和搜索预算。仅增加的过滤规则不同。

| 技术 | A：基础精确过滤 | B：增强文字过滤 |
| --- | --- | --- |
| 词典原序多义项组合 | 使用 | 使用 |
| 同词性候选池、不同 lemma、可信词形排除 | 使用 | 使用 |
| 目标全部义项、选项间精确文字匹配 | 使用 | 使用 |
| 包含关系过滤 | 不使用 | 增加 |
| 字符 bigram Jaccard 过滤 | 不使用 | 增加 |

本版不再采用 v0.2 的跨词性随机基线。新的 A 已有基本安全约束，可以直接回答一个更有意义的问题：在简单匹配已经完成的前提下，是否还有必要增加文字相似度技术？如果 A 已经达标且 B 没有明显额外收益，优先 A；若 A 不达标而 B 达标，优先 B。两者均只是待验证候选，不是已可上线算法。

两种技术的价值不是挑选最容易混淆的干扰项，而是保守排除明显风险。全词典候选很多时，即使拒绝一批可能合法的错误候选，也可能很容易找到另外三个。是否足够由实验决定。

### 2.2 为什么不是 WordNet、Embedding 或 LLM？

WordNet 可以表达英文同义、上下位等语义关系，但需要解决 OALD10 义项映射，英文关系也不能直接判定中文选项冲突。Embedding 能发现部分不同文字的近义表达，但需模型、阈值和反义词等验证；LLM 能灵活判断，却增加服务依赖、稳定性及来源校验问题。当前产品并不要求近义辨析，先验证简单方案的实际能力。

研究参考：[Automatic Question Generation for Vocabulary Assessment](https://aclanthology.org/H05-1103/) 和 [Automatic distractor generation for multiple-choice English vocabulary questions](https://doi.org/10.1186/s41039-018-0082-z) 的词典及候选收集、过滤思想。它们并不直接证明本项目英选中题的质量，不照搬完整算法。

技术实现只需 Python 3.10+ 标准库：JSONL、字典索引、集合比较、Unicode 规范化和固定随机种子。选择 Python 是为了独立实验和快速统计，不代表正式应用改用 Python；实验通过后再考虑现有 Java 业务组件。无需 MySQL、Spring Boot、向量库或模型。

## 3. E1：现有牛津词典能否作为出题数据？

### 3.1 已有数据和复用方式

应用已完成 OALD10 切换。依据 [正式切换记录](../../../implementation/m02/oald10-r03/r03-04/README.md)、[构建摘要](../../../implementation/m02/oald10-r03/build-summary.json)、[历史审核](../../../implementation/m02/oald10-r03/quality-review.md)，已有包记录如下（非本轮实测）：

| 属性 | 历史正式包 |
| --- | --- |
| schema / provider | readict-oald10-bundle-1 / local-oald10 |
| datasetVersion | 2026.08.23-r03.1 |
| datasetId | 3ebef0c1-175b-8611-98cf-9bc9e33e938b |
| contentHash | 4d5b65df48690f53052dcc4983bd82d49bba5c2c0f240af1c141a0850f26b78b |
| converter / rules / normalization | oald10-import-1.0.2 / oald10-structure-v3 / lexical-normalize-v1 |
| entries / senses / forms | 67,696 / 100,910 / 212,037 |
| 大小 | 177,977,983 bytes |

直接读取应用仓库现成 tools/oald10-import/.local/package-06（实际路径由执行者指定），复用现有 validate 命令，不重新解析原始词典、不改正式代码、不连接数据库。输入不在本机则阻断真实实验，不能改用合成包冒充。

~~~mermaid
flowchart LR
    A[已有 OALD10 转换工具] --> B[正式 JSONL 包]
    B --> C[已有 Java 应用与数据库]
    B --> D[独立 Python 实验]
    D --> E[全量数据体检]
    E --> F[多义项选项构造]
    F --> G[A/B 出题与自动检查]
~~~

### 3.2 数据结构为什么重要？

lemmaKey 表示学习对象的单词身份；entry 表示源词条；sense 表示一组完整真实释义。一个 lemma 可以有多个 entry，每个 entry 可有多个 sense。form 记录词形与词条关系。以下是自编数据关系：

~~~text
lemma charge
  entry E1
    S1 verb: 收费；要价
    S2 verb: 充电
  entry E2
    S3 noun: 指控
~~~

正确选项可由 S1、S2、S3 组合，不需要只选 S1。实际字典 ID、释义及词性以正式包为准。

| 文件 | 用到的字段 |
| --- | --- |
| manifest.json | schemaVersion、provider、datasetId、datasetVersion、rulesVersion、normalizationVersion、contentHash、files、counts |
| entries.jsonl | entryId、entryKey、lemmaKey、headword、sourceOrdinal、sectionOrder、componentOrder、sourceLocator |
| senses.jsonl | senseId、entryId、senseKey、providerOrder、pos、rawPos、zh、definitionEn、labels、translationSources、sourceLocator |
| forms.jsonl | surfaceKey、entryId、relation、identityConfirmed、priority、evidence |
| quality-report.json | 已有构建检查证据，不代替本轮统计 |

加载时先验证摘要、记录数、ID 唯一性和关联完整性；建立 entryById、entriesByLemma、entryByKey、sensesByEntry、senseById、formsBySurface、formsByEntry 索引。按 sourceOrdinal、sectionOrder、componentOrder、entryId、providerOrder、senseId 稳定排序，不依赖随机文件遍历顺序。用 dict/list/set 即可；内存确有问题才考虑 SQLite。

词性采用 schema 原枚举，不把 UI 的 n./v. 当数据。unknown 是未知词性，不是虚假释义。可信 INFLECTION 才用于词形身份；NAVIGATION 只是参考跳转。源码核对见附录。

### 3.3 必须区分两个集合

全义项排除集合：目标 lemma 的所有 entry 和 sense，包含未展示的词义、长义项、其他词性及 unknown。它用于识别所有可能属于目标词的候选。

可展示选项集合：从该 lemma 的真实可读中文义项中按原序组合，受显示预算限制。它只是全义项集合的一部分，用于显示题面。

例如正确选项只容纳“收费；要价 / 充电”，仍须把“指控”放在排除集合中。不能只排除当前正确选项展示的内容。

### 3.4 E1 怎样验证？

全包逐条统计，不抽取少量成功例子替代。数据体检必须回答：

| 统计 | 计算方式 | 用来判断什么 |
| --- | --- | --- |
| 完整性 | 实读 count、重复 ID、孤儿关联、摘要 | 是否能继续实验 |
| 不同 lemma、每 lemma 的义项数 | 按 lemma 聚合所有 entry/sense，记录 1、2～5、6～10、11+ | 多义项组合的真实需求 |
| 真实 POS 分布 | 全量 sense 与不同 lemma 数，unknown 单列 | 候选词性池是否充足 |
| 中文可读性 | 空白、无汉字、标签、控制字符、换行、长度 P50/P90/P95、translationSources | 哪些义项不能直接展示 |
| 选项组合结果 | 每 lemma 组合后总长度、显示义项数、合格组数、预算遗漏组数、重复/不可读跳过数 | 能展示多个义项的比例、裁减损失 |
| 候选池 | 每个锚点 POS 的不同 lemma 数与不同选项文本数 | 是否有足够三个不同来源的干扰项 |
| 身份歧义 | 多可信 lemma、显示词头与他词屈折重叠、仅导航 | 哪些词需要保守降级 |

输出全量统计和按 POS 的候选池汇总，另抽查至少 20 个真实义项的 ID、显示文本、源定位；原始源不在本机则标记未重放。历史 100 项开发审核及 300 个形态探针不是本轮独立质量证据。

E1 初始配置分析后若开发集调整显示预算或过滤参数，需按冻结配置重新统计。数据关系损坏必须阻断；部分词不适合出题则记录覆盖损失，不修改源词典。

## 4. 多义项选项怎样构造？（两方案共用）

### 4.1 确定目标单词，不选择语境义项

实验主要以正式 lemmaKey 作为输入。若模拟真实收藏，仅使用 datasetId、lemmaKey、entryKey/senseKey 等验证收藏引用对应的学习身份，不能让收藏首义限制选项内容。实际代码保存卡片首义，不等于语境消歧；本方案无需解决这一问题。

已确认收藏词为 charge 后，直接聚合同 lemma 全部义项。不存在“根据原句判断应该考收费还是充电”的步骤。原句仍用于后续语境回忆，与本实验无关。相同目标在 A/B 和不同种子中使用同一正确选项。

仅 surface 的探针从精确键和可信 INFLECTION 解析。存在多个可信 lemma 且无法确认学习身份时 BLOCKED_MATERIAL；仅 NAVIGATION 不建立目标。如果学习身份已明确但显示词头还对应其他可信原型（如 saw/see），两方案均保守降级 DISPLAY_AMBIGUOUS；本次不研究消歧。多个同 lemma entry 则正常聚合，不是降级理由。

### 4.2 简单组合算法

每个选项由一个 lemma 的若干完整真实 sense.zh 组成，正确选项与三个干扰项使用同一规则，避免只有正确项有多组义项而形成提示。候选初始显示预算为 40 Unicode 码点（包含组间分隔符 " / "）；单字合法释义允许进入。40 不是最终 UX 宽度，待开发集和后续原型验证。

1. 按词典源顺序读取该 lemma 全部义项。
2. 排除空、无汉字、明显 HTML 标签、不可显示控制字符或换行的选项材料；原始文本不得截断或改写。
3. 对规范化后完全重复的完整组只展示第一次。分号内同义表达保留为一组，不人为拆词典。
4. 若加入下一完整组仍在 40 字预算内，就加入；若放不下就跳过该组，继续检查后续较短完整组。没有独立的组数上限，能放下就展示；记录被跳过原因。无完整可读组则不能正常出题。
5. 组合后取显示组中第一个已知 POS 作为候选召回锚点；其他 POS 的真实义项仍可展示。没有已知 POS 时按 POS_UNKNOWN 降级（可靠材料仍可核对时）。unknown 组本身不等于错误释义。

例如预算为 18 字（仅为计算示意）：S1“收费；要价”（5 字）、S2“充电”（2 字）、S3“指控”（2 字），加两个三字符分隔符共 15 字，三组都保留；下一个 8 字组加入后超预算，跳过。并不需要模型判断哪个词义最常见。实际实验预算为 40。

选项数据结构保存 lemmaKey、headword、displaySenseIds（有序数组）、displayZh（按分隔符连接）、anchorPos、各组 POS、原始完整组及 sourceLocator。正确选项身份由目标 lemma 和冻结的组 ID 列表确定；题目判分用选项 ID，不是用单个 senseId，也不是字符串比较。每个 senseId 都必须能追溯到同一 lemma 的源数据。

构建每个 lemma 的选项后，以 anchorPos 分桶。目标的候选取同 anchorPos 的其他 lemma，每个 lemma 最多一个组合。混合 POS 时“同词性”在本轮具体指锚点相同，不要求每组选项全部只有一种词性；这是为多义项选项提出的候选技术口径，须评审。报告多 POS 和组数差异是否形成明显猜题线索，不复杂地匹配整个词性序列。

## 5. E2/E3：核心技术如何过滤错误选项？

### 5.1 先理解过滤的比较对象

目标 T 有完整合法义项集合 F。候选 D 是另一个 lemma 的已组合选项。系统逐一比较 D 内的每个展示义项与 F 中所有合法义项；只要有一个冲突，就拒绝整个 D。已选干扰项之间也进行相同检查（比较它们实际展示的组），避免重复选项。

注意目标 F 不受 40 字预算限制，未知 POS、长义项、未展示组均参与匹配。候选不需要比较未展示的义项与其他候选；真正决定题面是否歧义的是展示内容，但候选的词形身份仍需核对。

### 5.2 共同基础：规范化与精确匹配（方案 A）

为什么不能直接比较原字符串？“收费； 要价”和“收费,要价”仅标点不同，程序直接比较会认为不同。对比较副本使用 Unicode NFKC、casefold、统一空白；去除明确列出的分隔标点，构造完整比较键 compactKey。在括号外按分号、逗号、顿号分出非空比较片段 segments。保留数字、字母、汉字和否定词。比较键不回写展示文本。

| 完整真实组（自编） | compactKey | segments |
| --- | --- | --- |
| 收费； 要价 | 收费要价 | 收费、要价 |
| 收费,要价 | 收费要价 | 收费、要价 |
| 没有耐心的 | 没有耐心的 | 没有耐心的 |

精确匹配将双方完整键与片段组成集合，若存在非空交集则排除。例如目标组是“指控；控告”，候选组是“控告”，即使目标选项没展示这组，仍因完全匹配目标片段而拒绝。它不需要中文分词或模型。

A 还执行同一数据集、同锚点 POS、不同 lemma、双向直接可信 INFLECTION 关联排除、候选间精确重复检查。不能仅靠不同 senseId 证明含义不同。普通 NAVIGATION 不作同义关系。

A 的限制：例如“收费”和“收取费用”没有相同完整键或片段，可能漏过。我们需要知道这种实际漏排是否频繁到值得引入更复杂技术。

### 5.3 增强一：包含匹配（方案 B）

B 在 A 基础上检查两个比较键或片段是否一方包含另一方，较短一方至少含两个汉字。例：目标“脆弱的”，候选“非常脆弱的”，存在包含，排除。单字符相等仍由 A 处理。

这是一种保守风险筛选，不是语义判定。例如“有耐心的”和“没有耐心的”也存在包含，但实际含义相反。拒绝一个本可用的候选叫误排；保留一个实际冲突的候选叫漏排。B 可能减少漏排，也可能增加误排、降低覆盖率。实验要衡量两者，而不是预先假定越严格越好。

### 5.4 增强二：字符 bigram + Jaccard（方案 B）

包含匹配只能识别直接包含关系，不能处理部分文字相同但彼此不包含的释义。bigram 将相邻两个 Unicode 字符组成集合；Jaccard 计算两组片段的重合比例。不需要中文分词、机器学习或向量库。

例如：

~~~text
A: 容易破裂的 → {容易, 易破, 破裂, 裂的}
B: 容易破碎的 → {容易, 易破, 破碎, 碎的}
交集 2 项，并集 6 项 → 2/6 ≈ 0.333
~~~

另一个容易理解的高重叠例子：“非常容易破裂”和“十分容易破裂”：双方各 5 个 bigram，共同为“容易、易破、破裂”3 个，并集 7 个，相似度约 0.429。阈值为 0.60 时这些例子均不会仅凭此规则排除。对于“容易破裂的”和“容易破裂性”，双方各 4 个片段、交集 3、并集 5，得 0.60，可被过滤。

公式：J(A,B)=交集元素个数/并集元素个数。对双方长度至少 3 码点的完整比较键及片段分别计算；任一组合达到初值 0.60 即拒绝候选。短字符串依靠精确和包含检查。非空英文 definitionEn 完整规范化相同可作为单独的增强风险信号；为使本轮只验证两项文字技术，**本轮不启用英文定义过滤**，只保留作为源证据。

Jaccard 度量的是文字重叠，不是语义相似度。“终止”和“停止”没有共同 bigram，却含义相近；否定词也可能导致高度重叠。因此本实验必须比较真实题目中的语义错误，而不是单纯统计相似度分数或被拒绝候选数量。

### 5.5 完整出题例子（自编）

假定目标 charge 的完整真实含义为“收费；要价”“充电”“指控；控告”，为演示未展示义项排除，临时假设显示预算为 10 字，前两组可容纳，第三组未展示。正确选项为“收费；要价 / 充电”。

| 其他词候选组合 | A | B | 原因 |
| --- | --- | --- | --- |
| 充电 / 补充能量 | 拒绝 | 拒绝 | 精确匹配目标合法组 |
| 控告 / 谴责 | 拒绝 | 拒绝 | 即使目标没展示“指控；控告”也排除 |
| 收费方式 / 征收 | 可能保留 | 拒绝 | “收费”包含匹配 |
| 收取费用 / 开账单 | 可能保留 | 可能保留 | 语义重叠不一定能由文字规则识别，存在未验证的语义风险 |
| 放弃；抛弃 / 停止 | 假设合格 | 假设合格 | 未发现上述冲突 |
| 鼓励；激励 | 假设合格 | 假设合格 | 同上 |
| 推迟；延迟 | 假设合格 | 假设合格 | 同上 |

一旦候选包含一个冲突的展示组，拒绝整个选项，不通过删除冲突组来临时拼一个更容易通过的组合。最终选中三个不同 lemma 的合格选项，和目标组合一起随机打乱。以上仅示意算法路径，不代表牛津数据或实测；语义唯一性不由本轮自动验证证明。

### 5.6 如何选择三个干扰项，避免无限重试？

A/B 共享候选 lemma 的同一固定排列，不能各挑对自己最有利的候选。以目标 sampleId、seed 和数据版本派生确定性 RNG（UTF-8 JSON 数组 SHA256 前 8 字节大端无符号整数），稳定排序 lemmaKey 后随机排列；不把 variant 加入候选随机种子。四项洗牌使用独立派生随机流；记录 Python 版本和排序规则。

按顺序找前三个符合条件且相互不冲突的选项。先检查前 100 个候选，候选组合总长度与正确组合差值不超过 max(4,ceil(L×0.5))；若不足，从同一排列前 200 个重新开始，长度差可放宽到 max(8,L)，仍遵守 40 字总预算。A/B 搜索预算及长度窗完全相同。最多 200 个不同候选、300 次实际访问；不放宽真实性或全义项精确过滤，B 不临时关闭增强过滤。若不足则降级，区分全池已检查和预算耗尽；贪心算法不是全局组合搜索，前者也不能证明不存在其他组合。

最终检查四个选项 ID、一个正确 ID、不同 lemma、组来源、预算、同锚点及对应方案过滤规则。结构通过标 GENERATED（结构生成成功），不是已证明语义唯一。若缺可靠资料则 BLOCKED_MATERIAL；确认学习身份且可靠答案仍可核对但不能出题则 FALLBACK_RECALL。配置或数据契约错误则 INPUT_ERROR。内部最终检查失败单独归因，不作为正常降级通过。

## 6. 如何实施实验并据此选择技术？

### 6.1 样本与执行

保留 20 词开发集和独立 100 词正式集，五层分别为普通名词、动词、形容词/副词、多义词、困难词。开发集各 4，正式集各 20。仅根据真实包数据抽样，不从已生成题中反向选样。先冻结目标身份与种子，再调开发集参数；冻结规则后才按最终预算构造正式集正确选项并记录其组 ID，随后运行正式集。边界探针 saw、lie、run、charge、okay、went 等独立报告。模拟收藏身份探针不需要原句；如果使用 EPUB 来源，只记录词头来源，不将语境匹配作为通过条件。

A、B 各运行 100 次正式尝试。另在正式集预先选 30 词，每层 6，用两个额外种子复测 B（60 次）；若 A 被推荐，使用相同子集和额外种子复测 A 后才给完整推荐结论。额外复测分别统计，不混入 100 词主指标。样本、种子及输出命令见执行计划。

### 6.2 自动验证与技术选择（v0.4）

取消人工评审作为验收前置，不再填写 ratings 或计算人工合格率。自动检查四项来源、组完整性、唯一指定 ID、词性/身份、全义项文字排除、降级及固定种子复现。比较配对目标的生成/降级、选项变化、增量拒绝、搜索次数和耗时。自动检查无法证明语义互斥，不能把文字风险命中当作语义纠错。

原80%生成覆盖门槛保留；自动结构通过率应为100%，自动有效覆盖（结构通过数/全部样本）至少80%，自动发现结构、来源、规则错误为零。额外种子验证拟选方案。语义合格率及严重语义错误率标 NOT_EVALUATED / NA，不再为人工准入指标。详见 [自动评价标准](evaluation-rules.md)。

第一轮 A/B 均生成79/100，仅 post 选项变化，B 主实验 bigram 无命中，21次均因前置条件降级。已知锚点不足是全量最大覆盖限制；按体检推导全量前置条件上限约79.43%。因此下一轮推荐 A 作为简单基线，先比较未知POS宽池候选与预算，歧义暂保守降级；增强文字过滤保留为诊断候选。具体依据、候选方案和限制见 [执行分析](results/20261209-01/analysis-v0.4.md)。本次不修改现有算法/配置，改变词性匹配或歧义产品规则仍需确认。取消人工评审不等于证明语义正确，也不改变唯一合法选项要求。

## 7. 实现边界与输出

实验代码、合成夹具、配置和脱敏结果均放在 readict-design 本实验目录，完整数据及题目仅 .local。建议配置初值：maxOptionLength=40、minZhLength=1、minContainHan=2、bigramMinLength=3、jaccardThreshold=0.60、strictCandidateLimit=100、totalUniqueLimit=200。分隔符、规范化字符、候选排序及种子派生一并冻结。显示预算和锚点规则属于候选实验默认，不代表已确认的最终 UI。

每次尝试保存 sampleId、variant、seed、datasetId、contentHash、configHash、目标 lemma/显示 headword、正确选项 ID、四项各自 lemma/有序 senseId 列表、组 POS、anchorPos、长度、源定位、状态、失败原因、候选池规模、uniqueCandidatesExamined、candidateVisits、过滤主原因及耗时。选项 ID 与其组列表绑定；未生成也保存尝试及原因。完整中文与原句不提交。正式实现的 Java API、题目实例冻结、缓存与提交幂等后续设计。

## 附录：源码核对表

以下为应用仓库固定提交中的真实代码入口，便于开发者复核本文结论；首次理解设计无需逐个阅读。历史词典记录与当前本机实际输入仍须区分。

| 当前实现 | 已验证的职责 | 实验如何使用 |
|---|---|---|
| [OALD10 工具 README](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/tools/oald10-import/README.md)、[schema.json](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/tools/oald10-import/schema.json) | 已解包 Yomitan format 3 → 正式五文件包；字段与摘要契约 | 直接读取已验证包，不重新写解析器 |
| [V5](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/resources/db/migration/V5__dictionary_foundation.sql)、[V12](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/resources/db/migration/V12__oald10_dictionary_relations.sql)、[DictionaryMapper.xml](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/resources/mapper/lexical/DictionaryMapper.xml) | entry、sense、form 结构化入库；INFLECTION 与 NAVIGATION 区分 | 离线包与正式数据库同源，不新增 SQL 或读写 DB |
| [LocalDictionaryProvider](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/lexical/core/LocalDictionaryProvider.java) | 精确词头+可信屈折；无可信候选时才查普通导航；保留各 region 和义项；hint 只排序 | 根据包重建必要身份索引；不把首条或 POS hint 当作语境消歧 |
| [LookupService](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/lexical/application/LookupService.java) | 为可信 region 的各义项创建 FavoriteDraft | 明确收藏可追溯身份 |
| [DictionaryCard.tsx](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/frontend/src/features/dictionary/DictionaryCard.tsx)、[FavoriteService](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/favorites/application/FavoriteService.java)、[V9](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/resources/db/migration/V9__favorites.sql) | UI 将 groups[0]?.senseId 作为收藏参数；保存 lemma、entry_key、sense_key、pos_snapshot、meaning_snapshot、dataset 等 | 收藏首义仅用于引用身份核验，不限制正确选项展示组；本轮不评价原句义项匹配 |
| [FavoriteLexicalView](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/favorites/application/FavoriteLexicalView.java) | 当前词典 lookup(lemma,null)，按相同 lemmaKey、可信、可收藏、非导航筛 region；输出有 limit，失败回快照 | 不从 UI 默认三组或收藏摘要抽取排除集；不能把 snapshot 当作完整当前义项 |

附录中收藏首义的源码事实仍有效，但不再作为本轮正确选项选择算法。旧版单义项实验和语境目标匹配口径已被本版替代。
