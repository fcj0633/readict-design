# RV-DEV-04 可信词典材料、A1 与题面发布

[任务导读](README.md) · [实施计划](../../architecture/vocabulary-review/08-implementation-plan.md)

2026-12-12｜已通过定向验收｜[批准细则、实施证据与 06 交接](../../../../validation/implementation/vocabulary-review/rv-dev-04/README.md)

## 交付与前置

依赖 [RV-DEV-03](RV-DEV-03.md)，并关闭 [RV-P01 的 A1 精确规则和 RV-P05 的词典版本/历史细则](../../architecture/vocabulary-review/08-implementation-plan.md)。交付可复用的词典资格核验、活动数据集候选索引、三类题面及替代自主回忆、两阶段题面发布和后续服务端判分所需的冻结材料。

### 复用输入

- [04 §2–10](../../architecture/vocabulary-review/04-question-generation.md) 是 Java 材料及索引落地依据，[FRS-RV-04 §3、8、11.1](../../../requirements/modules/vocabulary-review/specifications/FRS-RV-04-题型与卡片交互.md) 给出题型与业务验收。对接 [03 §5、8](../../architecture/vocabulary-review/03-group-scheduling.md)、[06 §5.7](../../architecture/vocabulary-review/06-data-model.md) 和 [07 §6、7](../../architecture/vocabulary-review/07-api-and-consistency.md)。
- 阅读 [实验 README](../../../../validation/technical/vocabulary-review/choice-generation/README.md)、[实验计划](../../../../validation/technical/vocabulary-review/choice-generation/experiment-plan.md)、[config.json](../../../../validation/technical/vocabulary-review/choice-generation/config.json) 与 [round2.py](../../../../validation/technical/vocabulary-review/choice-generation/round2.py)。迁移 [generator.py 的 compose、comparison_keys、conflict、generate](../../../../validation/technical/vocabulary-review/choice-generation/choice_exp/generator.py) 的规则。[common.py](../../../../validation/technical/vocabulary-review/choice-generation/choice_exp/common.py)、[inventory.py 的 inventory/rule_audit](../../../../validation/technical/vocabulary-review/choice-generation/choice_exp/inventory.py)、[bundle.py](../../../../validation/technical/vocabulary-review/choice-generation/choice_exp/bundle.py) 和 [sampling.py 的 freeze](../../../../validation/technical/vocabulary-review/choice-generation/choice_exp/sampling.py) 提供材料审计与样本冻结依据。
- 用 [automatic.py 的 Checker.check/replay_search](../../../../validation/technical/vocabulary-review/choice-generation/choice_exp/automatic.py)、[test_experiment.py](../../../../validation/technical/vocabulary-review/choice-generation/tests/test_experiment.py)、[test_round2.py](../../../../validation/technical/vocabulary-review/choice-generation/tests/test_round2.py) 建立独立 Java 核对。结果按 [第二轮说明](../../../../validation/technical/vocabulary-review/choice-generation/results/20261210-02/README.md)、[configurations](../../../../validation/technical/vocabulary-review/choice-generation/results/20261210-02/configurations.json)、[comparison](../../../../validation/technical/vocabulary-review/choice-generation/results/20261210-02/comparison.json)、[verification](../../../../validation/technical/vocabulary-review/choice-generation/results/20261210-02/verification.json)、[uniform-samples](../../../../validation/technical/vocabulary-review/choice-generation/results/20261210-02/uniform-samples.jsonl)、[outcome-index](../../../../validation/technical/vocabulary-review/choice-generation/results/20261210-02/outcome-index.jsonl) 和 [failures](../../../../validation/technical/vocabulary-review/choice-generation/results/20261210-02/failures.jsonl) 追溯。实验输入用作测试，生产材料从 MySQL 取得。
- 应用入口为 [DictionaryMapper.xml 的 active/findEntries/findSenses/findForms](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/resources/mapper/lexical/DictionaryMapper.xml)、[DictionaryImporter.activate](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/lexical/core/DictionaryImporter.java)、[LocalDictionaryProvider](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/lexical/core/LocalDictionaryProvider.java)、[BundleValidator](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/lexical/core/BundleValidator.java)、[FavoriteLexicalView](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/favorites/application/FavoriteLexicalView.java)、[FavoriteMapper.xml](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/resources/mapper/favorites/FavoriteMapper.xml)、[LookupSourceValidator](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/lexical/application/LookupSourceValidator.java) 与 [Oald10DatabaseIT](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/test/java/com/readict/lexical/core/Oald10DatabaseIT.java)。收藏释义展示的快照回退仅用于理解既有兼容边界。

## 实施顺序与边界

1. 严格校验收藏的 dataset、lemma、entry/sense、normalization、首词面和可信 EXACT/INFLECTION 证据。沿原词典顺序聚合同一可信 lemma 的全部合法义项。仅 NAVIGATION、跨版同名或快照不能获得评分资格。按 04 认定精确的单词级阻断，区分资料整体故障和暂未核验。核验服务也供 03 建组/重试使用，先核验资格再按需出题。
2. 按 `datasetId` 和稳定游标批量读取 READY 数据集 entry/sense/form、可信词形边及 manifest，核对引用、数量和版本。组织 lemma 整数索引、已知 POS 池、未知通用池与共享不可变选项元数据。单飞构建并原子发布，持有读快照，限制在途版本与资源。字典 activeVersion 是新题发布栅栏，索引失败/未就绪返回可重试，避免逐词查询、全池逐题复制或使用旧代次伪装可用。
3. 保持 A1 的完整义项组原序、40 Unicode 码点、候选长度窗、目标完整集合与显示碰撞、可信原型关系及干扰项互斥。按 04 §4.2 实现 NFKC → full casefold → Python 等价空白和括号/分隔键，依据固定向量选定并验证 Unicode 依赖版本。两轮使用同一有界随机前缀，第二轮清空原选项重扫。上限 200 个唯一候选及 300 次访问。输出四项后独立检查，正确项身份由服务器冻结。沿用随机抽样约束即可，Java 无需复刻 Python PRNG。
4. 根据阶段准备 CHOICE、CONTEXT_RECALL、FREE_RECALL 及合法的 FALLBACK_RECALL。可靠核对但选择材料不足、过长/歧义或缺单句时按原阶段降级。确认不可靠则暂缓，保留任务与进度。临时读取、索引或自检故障按 04/07 反馈。语境题选择首条有效原句并核对 UTF-16 范围，反馈至多按设计引用三条，冻结例句 ID/摘要。
5. 复用 03 的选题占用。事务外准备，短事务内按账号/用户、活动词典共享锁等顺序复检 slot、阶段、可用收藏、当前 dataset/version。并发只发布一份有效题面，另一请求复用相同实例。迟到草稿拒绝，普通临时失败保留占用。只向作答前 DTO 发公开题面和不透明 optionId，冻结选项顺序、正确项和来源，待 06 在服务端评分。已发布坏题确认作废后按 03 回队尾，P/last 不增加。
6. 生成算法从已验证行为迁移。禁止随机抽几个词代替 A1、为少量失败样本增设特判、把 Python 实验当运行服务、把数据库取数改为读取实验语料。允许修改复习材料/索引/题面模块及必要 lexical XML/投影锁查询。普通查词、词典导入契约、收藏展示与音频链路继续由原入口维护。

## 验收与交接

- **结构和回归** · 按 [Q01～Q13](../../architecture/vocabulary-review/04-question-generation.md) 验证完整组、40/41 码点、补充字符、不同词性、未展示合法义项排除、可信词形、超预算与歧义案例。使用冻结旧 100、新 1000 及重复 30 的输入身份与原分母，记录 ≥80% 覆盖门槛、独立规则核对 100%、自动错误 0 和与实验 87%/94.4% 的差异。语义评价延续 NOT_EVALUATED。
- **数据库与接口** · 真实 MySQL 材料与正式包的身份、原序、数量对照。冷/热索引和换版峰值有测量。重启和双窗发布仍得到同题，换版、取消或迟到草稿无法覆盖新资格，题前响应无答案与候选词头。
- **可选优化** · 仅在采到 SQL、堆或延迟证据后调整索引表示、批次和预热。
- **交接** · 提供护栏、降级原因、样本结果和发布竞态证据。向 06 交接题面版本、资料重核和服务器判分输入。
