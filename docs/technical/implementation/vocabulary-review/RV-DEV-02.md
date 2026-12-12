# RV-DEV-02 状态机、写入协调与回执基础

[任务导读](README.md) · [实施计划](../../architecture/vocabulary-review/08-implementation-plan.md) · [实际验证及调用契约](../../../../validation/implementation/vocabulary-review/rv-dev-02/README.md)

## 交付与前置

完成 [RV-DEV-01](RV-DEV-01.md) 后，实现独立可测的新词和旧词状态转换、可靠任务身份/资格、同用户写入协调及复习命令核对协议。向 03/04/06 提供共用事务入口，向 05 交付明确的完成意图。已有确认规则可直接实现，剩余业务候选在下游使用处按批准记录接入。

- 需求按 [业务状态转换 §2–6](../../../requirements/modules/vocabulary-review/business-state-transitions.md)、[FRS-RV-02 §3–8](../../../requirements/modules/vocabulary-review/specifications/FRS-RV-02-新词学习.md)、[FRS-RV-03 §3–8](../../../requirements/modules/vocabulary-review/specifications/FRS-RV-03-旧词复习.md)。工程按 [02 §2–10](../../architecture/vocabulary-review/02-learning-task-and-state.md)、[06 §4–6](../../architecture/vocabulary-review/06-data-model.md) 与 [07 §3、9–10](../../architecture/vocabulary-review/07-api-and-consistency.md)。
- [原型 controller.test.ts](../../../../prototypes/vocabulary-review-ui/src/mock/controller.test.ts) 的 reset/Again/跨组轨迹只作为输入和预期参考。复用 [ReadictPrincipal](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/identity/domain/ReadictPrincipal.java)、[IdentityRepository](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/identity/infrastructure/persistence/IdentityRepository.java)、[AuthVersionFilter](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/identity/infrastructure/security/AuthVersionFilter.java) 和 [FavoriteService 的 TransactionTemplate 边界](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/favorites/application/FavoriteService.java)。首评与任务身份给 [05 §5](../../architecture/vocabulary-review/05-long-term-scheduling.md) 的 LongTermCompletionIntent，应用主体继续使用 UUID。

## 实施顺序与边界

1. 在复习领域实现身份、阶段、终态、资格的独立表达。INITIAL 唯一义务，DUE 绑定原计划代次与到期证据。区分显式 NEW 和缺失/不可信 profile。已有任务跨组恢复沿用任务身份、阶段、首次评价及原到期证据。
2. 用 02 §4 的确定性状态表实现纯转换。新词任一确认失败回 N1。旧词 O1 首次成功直接完成、失败冻结 Again 后进 O2，强化失败回 O2，O3 通过仍携原首评。初始完成 Good。暂定揭晓/纠错由作答协议处理，纯转换只接收可靠的正式评价。最终完成输出意图，非末次不计算模型。事务失败前的变化不进入已确认状态。
3. 按 07 §10 实现账号共享锁（ACTIVE、authVersion）→幂等创建 `review_user_state`→按主键排他锁。普通 GET 不初始化协调行。后续用例按书籍、活动词典、收藏、任务/计划、组/题的顺序进入。确保事务开始后才获取锁，避免同类调用绕开 Spring 代理。已有普通认证、设置、词典事务保持原入口，协调模块不持锁发网络请求。
4. 实现复习通用规范请求指纹与回执仓储。按操作、目标、类型化业务参数及协议版本规范序列化后 SHA-256，同用户同键异内容判冲突。历史复用先于当前资源版本校验。确认内容最小化，与业务写入同事务。可靠查无结果返回 `NOT_FOUND_YET`，查询故障保留未知。把明确回滚的有限外层重试与提交结果未知区分，后者先核对原 key。依据 07 处理 CAS/唯一键冲突，先结束失败事务再判断重放或冲突。
5. 给 03/04/06 写明协调调用协议、各自仍负责的锁和版本、事务传播与回执写入位置。生产收藏端点实际接入由 03 完成，05/06 接手计划计算和正式写入。

代码范围为复习领域、共用命令与认证复核的最小仓储接口及必要测试。保持现有收藏 24 小时回执的独立行为。保留既有用户、阅读和词典 API。

## 验收与交接

- **核心业务** · 覆盖 [02 §10 T01～15](../../architecture/vocabulary-review/02-learning-task-and-state.md) 中本任务负责的关键状态，验证每个有效义务至多一个 OPEN 任务、旧词首评跨日和跨组不漂移、非最终事件不产生长期计算意图。重复确认及各种未知情形保留原确认事实。
- **数据库/命令** · 两个连接同时创建协调行只得到一个用户写入点，失败事务回滚回执及版本。账号变更与竞争写必须有一致先后。跨用户请求隔离。规范 JSON 键顺序相同业务等同，不同操作、目标或版本同键冲突，旧回执不恢复私有内容。普通只读核对不产生数据。
- **可选优化** · 采集锁等待与回执查询成本，等待时间参数据阶段 06 实测评估。
- **交接** · 提交实际接入点、状态轨迹、摘要固定向量与 MySQL 并发证据，说明 03 和 05 是否可开工。
