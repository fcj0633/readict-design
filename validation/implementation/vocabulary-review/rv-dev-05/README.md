# RV-DEV-05 FSRS 适配与计划恢复验收

2026-12-12｜应用实现 [d4475f6](https://github.com/fcj0633/readict-app/commit/d4475f669e276379039a6fc70217ba25b09208e8)

应用起点 `2826eaf`，设计起点 `dd54fe0`。依据 [任务书](../../../../docs/technical/implementation/vocabulary-review/RV-DEV-05.md)、[05 调度详设](../../../../docs/technical/architecture/vocabulary-review/05-long-term-scheduling.md)、[06 快照与数据模型](../../../../docs/technical/architecture/vocabulary-review/06-data-model.md) 和 [02 完成意图](../rv-dev-02/README.md)。

## RV-P03 签收范围

2026-12-12 随 RV-DEV-05 实施计划确认 RV-P03 及方案 C。首版固定 Java-FSRS 1.0.0、`fsrs6-java-1.0.0-rv1`／`rv-due-v1`、归档的 21 参数、0.90 目标、365 个完整 24 小时的原生间隔上限、两类空 steps、关闭 fuzzing 和内部 cardId=1。没有在线参数训练。配置摘要为规范化配置的 SHA-256，包含库、模型、参数、保留率、原生上限、steps、fuzzing 和 cardId。

N3 正式通过及旧词 O1 通过用 Good。O1 正式失败冻结 Again 和原观测时间，O3 最终通过才应用。首次实际到期取原生建议与完成后 24 小时的较早值，旧词 Good 采用原生建议，Again 取较晚值，精确到期采用 UTC Instant 比较。方案 C 保留首次失败作为模型观测，长暂停可能低估强化刚结束时的保持状态，保护后的业务到期可距最初失败超过 365 天。模型预测与真实学习效果分别记录。

## 调用边界

- `LongTermCompletion.calculate` 接收 02 的 `LongTermCompletionIntent`、完成前的领域任务、档案、已核验的旧 `MemoryPlan` 与预期 plan revision。同步校验身份、生命周期、阶段、原代次、原实际到期、原首评和时序，输出待保存的 `Proposal`。首次生成 1，DUE 消费旧代次并生成加一。第三方 Card、Scheduler 和计算日志保留在适配层，重建只使用原生 rawDue。月日和时区不参与模型。
- `CompletionPlanSnapshot` 严格编码 06 数据模型 v1，以可往返的 double 和规范 UTC 毫秒字符串保存完整模型结果。06 使用同一计算结果生成 `review_event.plan_snapshot` 与 `review_plan`，以现有仓储插入或按用户、收藏、代次、revision 比较更新。06 在协调事务内确认最终事件、任务、档案、计划、组和回执，历史回执先于重新计算。05 的纯计算和仓储不自行提交正式事件。
- `LongTermPlans.assess` 在同一一致读核对有效收藏、档案首完成、最新及前一代生成事件、任务或原 O1 首评、版本、摘要、已建立义务和当前行。缺行或同源行损坏且可证明最新事实时给出可修复状态。内部 `repair` 在账号与用户协调锁下重核，用原快照恢复同代次，无新增完成事件和重新评分。以用户版本分配新 revision，使旧资格依据失效；原任务身份、阶段、首评和原到期保留。取消后的历史、当前代次冲突、来源损坏和未知版本无法用于恢复。读库故障保留待核对状态。
- 03/04 可使用 `ReviewMaterialResolver.probe()` 组合计划与词典资格，`LongTermPlans.due` 向精确到期提供可信证据。存在已确认的原 OPEN DUE 时保留该义务并可明确阻断，新 DUE 只有可靠计划才可形成。04 的发布和恢复默认复核旧词计划，06 写入时再复核计划版本和权威原事件。跨 04:00 的有效时间、时区和正式多端事务仍由 06 完成。

## 验证

- 正式 POM 解析到 FSRS 1.0.0，库使用 Jackson 2.21.7，应用同时使用 Jackson 3.1.7。固定 JAR 的 SHA-256 为 `ddb3f34e99cc5c1e36bafceed6526b8dbb43ebc4d3c19df747f5d587022612df`，与实验归档一致。实际应用配置摘要为 `2dfa1377e54cc070da3fe7e4be77910aea21cc42c3cdf8cf21844affd7c02c6e`。
- 19 项单测通过。新增长期适配 4 项，复用状态机 15 项。覆盖首次原生 3 天／实际 24 小时、到期前 1 ms 和到期相等、真实 Good、延迟 30／400 天的同一个 Again、365 天原生上限和不合格完成。固定轨迹 S/D 采用 `1e-8` 容差；原生时间、实际时间及代次精确核对。
- 7 项 MySQL 集成通过，其中长期计划 3 项、组服务回归 4 项。独立 JVM 通过正式 Spring 应用读取含毫秒及精确 double 的 g2 计划，读取结果和续算 g3 的业务快照与原 JVM 完全相同。覆盖计划缺行或同源数值损坏的同代次修复、O2 原任务及首评保留、未知版本、损坏和冲突快照、计划及用户版本同时遗失、跨用户与重新收藏隔离、过期代次比较更新和真实回滚。
- 测试用户、收藏及九张复习表的测试数据已清理。Flyway 14 条历史均成功，V13/V14 校验值分别为 `1333881720` 和 `1609539489`。

复验在应用 `backend/` 执行 `mvn -Pmysql-it "-Dtest=LongTermCompletionTest,LearningTransitionTest" "-Dit.test=LongTermPlanIT,ReviewGroupIT" verify`，先加载已核实的 test 配置。跨进程测试由集成测试启动独立 Java 应用并实际从 MySQL 读取。原 23 个实验场景继续作为工程基线，策略近似和用户长期记忆效果维持原评价范围。 [实验归档](../../../../validation/technical/vocabulary-review/long-term-scheduling/results/20261210-01/README.md)

RV-DEV-06 的 04 和 05 代码依赖均已交付。06 开工仍按任务书关闭所需的有效时间、统计和历史回放细则，正式 submit 的原子性、并发、丢响应及 04:00 验收归 06。 [RV-DEV-06](../../../../docs/technical/implementation/vocabulary-review/RV-DEV-06.md)
