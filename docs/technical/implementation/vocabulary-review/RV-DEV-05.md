# RV-DEV-05 FSRS 适配与计划恢复

[任务导读](README.md) · [实施计划](../../architecture/vocabulary-review/08-implementation-plan.md)

2026-12-12｜已通过定向验收｜[RV-P03 签收、恢复证据与 06 交接](../../../../validation/implementation/vocabulary-review/rv-dev-05/README.md)

## 交付与前置

依赖 [RV-DEV-02](RV-DEV-02.md)，可和 03–04 并行。交付正式 POM 依赖、与第三方库隔离的纯完成计算、长期状态持久化与可信快照恢复。可先验证适配和恢复，[RV-P03](../../architecture/vocabulary-review/08-implementation-plan.md) 批准后才冻结生产配置及到期策略。有效发生时间和时区由 06 按 RV-P04 传入。

### 复用输入

- 按 [05 §2–11](../../architecture/vocabulary-review/05-long-term-scheduling.md)、[02 §4、9](../../architecture/vocabulary-review/02-learning-task-and-state.md)、[06 §5.4、5.8、7.3](../../architecture/vocabulary-review/06-data-model.md)、[FRS-RV-06 §5–8、10–11](../../../requirements/modules/vocabulary-review/specifications/FRS-RV-06-长期复习计划.md)。
- 阅读 [实验 README](../../../../validation/technical/vocabulary-review/long-term-scheduling/README.md)、[experiment-plan](../../../../validation/technical/vocabulary-review/long-term-scheduling/experiment-plan.md)、[实验 POM](../../../../validation/technical/vocabulary-review/long-term-scheduling/pom.xml)。复用 [Probe 的 scheduler、fresh、rebuild 及 reviewCard 调用](../../../../validation/technical/vocabulary-review/long-term-scheduling/src/test/java/com/readict/experiment/Probe.java)、[MemoryAdapter 的 beginDue/submit](../../../../validation/technical/vocabulary-review/long-term-scheduling/src/test/java/com/readict/experiment/MemoryAdapter.java) 及 [CoreTest](../../../../validation/technical/vocabulary-review/long-term-scheduling/src/test/java/com/readict/experiment/CoreTest.java)、[BusinessTest](../../../../validation/technical/vocabulary-review/long-term-scheduling/src/test/java/com/readict/experiment/BusinessTest.java)、[CompatibilityTest](../../../../validation/technical/vocabulary-review/long-term-scheduling/src/test/java/com/readict/experiment/CompatibilityTest.java) 的代表性断言。
- 以 [model-config.json](../../../../validation/technical/vocabulary-review/long-term-scheduling/results/20261210-01/model-config.json) 为实际配置输入，以 [结果说明](../../../../validation/technical/vocabulary-review/long-term-scheduling/results/20261210-01/README.md)、[dependency-trees](../../../../validation/technical/vocabulary-review/long-term-scheduling/results/20261210-01/dependency-trees.txt)、[algorithm-traces](../../../../validation/technical/vocabulary-review/long-term-scheduling/results/20261210-01/algorithm-traces.jsonl)、[business-events](../../../../validation/technical/vocabulary-review/long-term-scheduling/results/20261210-01/business-events.jsonl)、[time-adaptation](../../../../validation/technical/vocabulary-review/long-term-scheduling/results/20261210-01/time-adaptation.jsonl)、[verification](../../../../validation/technical/vocabulary-review/long-term-scheduling/results/20261210-01/verification.json) 和 [source-correspondence](../../../../validation/technical/vocabulary-review/long-term-scheduling/results/20261210-01/source-correspondence.json) 核对。内存事件/故障模拟仅用于选取测试场景。
- 实际应用用 [backend/pom.xml](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/pom.xml) 的 JDK、Spring Boot 和依赖管理，按 [应用 MyBatis 及事务配置](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/resources/application.yml) 和 [UTC handler](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/shared/persistence/typehandler/UtcInstantTypeHandler.java) 接 01 的仓储。

## 实施顺序与边界

1. 只接入 `io.github.open-spaced-repetition:fsrs:1.0.0`，锁定由实验配置导出的 21 参数、保留率、原生上限、空 steps 和关闭 fuzzing。用生产 POM 的依赖树与最小启动/调用验证实验的等效环境结论。配置随代码版本化，明确模型版本、日期策略版本与摘要，校验输入与支持的版本。
2. 实现 05 §3–5 的领域对象与纯适配器。第三方 Scheduler/Card 类型留在适配层。按真实调用构造新 Card 并从 cardId、state、step、S/D、lastReviewAt、rawDue 重建旧 Card，保持 UTC 毫秒与 double 精度。模型状态非法、版本未知或生成事件缺失时提供可分类的错误，避免使用默认 Card 或伪造计划。
3. 由 02 的完成意图提供正式评级和实际时间。INITIAL 或 O1 成功映射 Good，旧词遗忘映射原 O1 Again。O2/O3 的强化本身不再次输入评级。区分 observedAt 与 completedAt。分别输出原生 rawDue 和批准的 actualDue，避免将保护后 actualDue 回填 Card。初次产生代次 1，DUE 成功事务消费原代次并生成下一代。查询以 `now >= actualDue` 为界，未知到期义务不生成任务。
4. 实现 plan 行及完成快照的读写/映射和可信恢复：核对用户/收藏、生成事件、模型/日期策略版本、原状态及代次，按 05 优先使用同一已确认事件的最小快照，恢复保持代次。缺证据或冲突时保留最后可信事实并报告阻断，临时整体故障可重试。
5. 计算与仓储变更由 06 的正式完成事务调用，不打开独立提交事务，也不在读取待办时重放历史评级。按固定轨迹核对模型输出并记完整精度。禁止重新实现 FSRS 数学公式、调参、改用替代算法或将业务内存适配器作为数据库实现。

改动限于应用 POM、复习长期计划适配及仓储/测试，保留现有阅读、收藏和字典依赖行为。

## 验收与交接

- **核心业务** · 按 [05 §11](../../architecture/vocabulary-review/05-long-term-scheduling.md) 复用新词、到期 Good、跨日 Again、长暂停 C、原生间隔上限及等于实际到期的轨迹。核对真实首评不因强化后完成推迟，rawDue 与 actualDue 各自保存，非最终阶段不调用模型。明确实验中长期暂停只用于验证近似。
- **工程/数据库** · 实际应用依赖树、真实库调用和最小启动通过。UTC、double、模型版本与 Card 状态往返并重启后继续计算一致。未知版本、损坏和临时故障分别可观测。完成事务原子性到 06 实测。
- **可选优化** · 采集实际计算耗时。额外模型指标和调参留给单独工作。
- **交接** · 给 06 提供同步纯计算入参/结果、失败分类、仓储范围、复用轨迹和验证状态，标明 RV-P03 的实际批准记录。
