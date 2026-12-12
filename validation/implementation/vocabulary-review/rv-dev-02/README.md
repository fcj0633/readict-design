# RV-DEV-02 状态机、写入协调与回执验收

2026-12-12｜通过定向验收｜应用实现 [7a6ba05](https://github.com/fcj0633/readict-app/commit/7a6ba0506a55acbbf67f0d2060d4e0767d5f3179)

依据 [任务书](../../../../docs/technical/implementation/vocabulary-review/RV-DEV-02.md)、[02 状态设计 §2–10](../../../../docs/technical/architecture/vocabulary-review/02-learning-task-and-state.md)、[07 一致性 §9–10](../../../../docs/technical/architecture/vocabulary-review/07-api-and-consistency.md) 和 [RV-DEV-01 交接](../rv-dev-01/README.md)。应用起点为 `eb1fe93`，设计起点为 `9f67e64`。

## 实现与调用契约

- `LearningTask` 将用户和收藏、任务 UUID、种类、计划代次、原到期、阶段、终态、资格和旧词首评分别建模。持久化 INITIAL 代次沿用 0，旧词代次为正。用 `LearningEligibility.assess` 区分未到期、事实未知与可靠义务。既有可信 OPEN DUE 保留原到期和代次，缺少当前可信计划不能使它消失，也不能继续假设可练。
- `LearningTransition.decide` 接收已核验的正式练习和最后一次正式练习时间。合法重试、暂停和跨组继续沿用原任务快照。输出下一状态及可选完成意图，旧词强化保留 O1 的原评级、时间与事件。最终事件提交前，下一状态和意图均只存在于调用方事务。
- `ReviewWriteCoordinator.withUserLock` 加入调用方已开启的写事务，先通过 `IdentityRepository.lockAuthStateForShare` 校验账号及认证版本，再用既有 `ReviewRepository.initializeAndLockUserState` 取得用户协调锁。只有改变权威复习状态的写入才调用一次 `advanceVersion`。
- `ReviewCommandExecutor.execute` 持有顶层短事务。锁定后按用户和请求 ID 优先查回执，相同指纹返回持久确认，异内容冲突，只有无历史才执行用例回调。回调返回 `Terminal` 时，业务写入、可选版本增量和最小回执一起提交。返回 `Deferred` 时回滚本次尝试，单独需要确认的前置工作通过自己的协调事务记录。调用方在返回后独立读取当前状态。
- `ReviewCommand` 接收类型化业务字段。指纹固定为 `protocolVersion`、`operation`、`targetId`、`body` 的紧凑 UTF-8 JSON 和 SHA-256。body 键排序，UUID 小写，版本为十进制字符串，等义缺省与 null 统一。请求 ID 属于主键空间，传输字段由调用端排除。回执 JSON 只持有版本、结果与必要正式事实，引用和时间沿用已验收列。
- `ReviewCommandExecutor.lookup` 在事务外接受已认证主体，按用户范围只读查询，返回 `Found`、`NotFoundYet` 或 `Unknown`。确认查不到只是查询时未观察到回执。异常后仅对已确认回滚的 MySQL 1205/1213 最多额外重试两次。提交未知时事务结束后核对原键，已确认即回放，查无或失败保留未知。

| 后续任务 | 使用方式 |
| --- | --- |
| RV-DEV-03 | 建组和组写命令走 `execute`。收藏正常写入在自身事务最前调用 `withUserLock`，获得账号和协调锁后再取既有书籍及收藏锁。原子提交实际收藏变化与复习事实，权威状态变化时递增版本。 |
| RV-DEV-04 | 事务外准备可信材料与候选题面。发布走 `execute`，在回调中按 07 复检资料代次和题目占用。题型降级只替换题型，阶段由领域规则维护。 |
| RV-DEV-05 | 从 `LongTermCompletionIntent` 取得用户、收藏、任务、最终事件、种类、原代次与到期、评级、`observedAt` 和 `completedAt`。初次原代次为空。调用方补充可信计划 revision、模型和到期策略版本，计算输出由 06 与完成事实同事务保存。 |
| RV-DEV-06 | 在 `execute` 回调内核对资源和作答版本、获取合法正式评价，传入实际上一正式事件时间和有效发生时间。保持原回执与当前状态分离，正式事件防重仍按 exercise 唯一键，完成意图与实际计算一起入最终事务。 |

## 验证证据

- 连接实际目标 `127.0.0.1:3306/readict_test`，MySQL 8.0.44，专用账号只获该库权限，应用事务为 READ COMMITTED。V13、V14 校验值 `1333881720`、`1609539489`。Flyway 报告当前版本 14，执行 0 项增量迁移。测试后复核 14 条成功历史及 `it_rv02_` 测试用户数为 0。
- 定向单测 **19 项通过**。覆盖 12 个阶段与正式结果组合、Again 跨日与恢复、无可信档案和计划的区别、指纹顺序与字段校验、已回滚锁错误重试和未知提交保留。复用 [原型状态场景](../../../../prototypes/vocabulary-review-ui/src/mock/controller.test.ts) 和 [FSRS 业务轨迹 E3-04、E3-08～10](../../../../validation/technical/vocabulary-review/long-term-scheduling/results/20261210-01/business-events.jsonl) 作预期对照。
- 真实 MySQL 集成 **4 项通过**。覆盖双连接首次协调与同键重放、账号排他锁及认证版本变化、同事务的业务写入/版本/回执回滚、提交成功后确认丢失的原键恢复，以及跨用户隔离和回执损坏核对。确认丢失是实际 MySQL commit 后的受控异常，未知且无回执的分支使用测试事务管理器验证。
- 复验入口为应用 `backend/` 下的 `mvn -Pmysql-it "-Dtest=LearningTransitionTest,ReviewCommandTest,ReviewCommandExecutorTest" "-Dit.test=ReviewCommandIT" verify`。加载已核实的单一 test 配置后执行。

RV-DEV-02 对 03、05 的代码依赖已解除。RV-DEV-03 还需关闭适用于本任务的 RV-P02/P05 细则，RV-DEV-05 可开始适配与恢复验证，正式到期策略仍待 RV-P03。04:00 有效时间和时区仍按 RV-P04 留给 06。
