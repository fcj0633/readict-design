# RV-DEV-06 作答、原子提交与完整 API

[任务导读](README.md) · [实施计划](../../architecture/vocabulary-review/08-implementation-plan.md)

## 交付与前置

依赖 [RV-DEV-04](RV-DEV-04.md) 和 [RV-DEV-05](RV-DEV-05.md)。采用 [RV-P02、RV-P03、RV-P04、RV-P05 已批准的相关行为](../../architecture/vocabulary-review/08-implementation-plan.md)。交付 07 的完整 `/api/v1/review` 路由及真实事务，使前端能可靠获取首页、建组/恢复、选题、揭晓、纠错、重开、提交、核对与结算。

- 主依据 [07 §2–13](../../architecture/vocabulary-review/07-api-and-consistency.md)、[02 §4–6](../../architecture/vocabulary-review/02-learning-task-and-state.md)、[03 §7–9](../../architecture/vocabulary-review/03-group-scheduling.md)、[06 §5.7–5.9、7–9](../../architecture/vocabulary-review/06-data-model.md) 及 [业务契约 §5–8](../../../requirements/modules/vocabulary-review/business-state-transitions.md)。复用 04 冻结题面判分，05 完成计算与已批准日期策略。
- 复用 [SecurityConfiguration](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/shared/config/SecurityConfiguration.java) 的会话/CSRF、[AuthController.principal](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/identity/api/AuthController.java)、[Problems](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/shared/web/Problems.java)、[FavoriteController](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/favorites/api/FavoriteController.java) 的认证及 no-store 形式。参考 [IdentityIT](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/test/java/com/readict/IdentityIT.java) 与 [FavoriteIT](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/test/java/com/readict/favorites/FavoriteIT.java) 验证。
- [原型 controller.test.ts 的 unknown/next 测试](../../../../prototypes/vocabulary-review-ui/src/mock/controller.test.ts) 只用于恢复操作复现。[FSRS 实验业务日志](../../../../validation/technical/vocabulary-review/long-term-scheduling/results/20261210-01/business-events.jsonl) 提供回滚/重复请求的场景，数据库事务由本任务验证。

## 实施顺序与边界

1. 按 07 §3–4 固定 DTO。UUID、版本与 groupSeq 等 BIGINT 采用规范字符串，普通计数按约定传安全整数。严格校验未知字段、类型、版本及 optionId，用户仅来自认证主体。复用 CSRF 与 problem+json，显式登记方法/路径和 no-store。GET 只读。POST/PUT 各自要求 UUID Idempotency-Key。查询/读取返回权威快照，写返回最小确认与可独立读取的 current。
2. 装配 02/03/04 用例与接口。将开始、暂停、恢复、重试、选择和发布的业务变更连同各自回执保存。`SCAN_MORE` 只继续有界核验，按 07 §5.3 绑定原业务请求与冻结游标。当前题显示按前后 DTO 白名单，用户无权时不泄露冻结材料。读首页应在一个可靠快照内取得新旧待办、活动组、异常及统计，按任务去重、资格互斥、未知保留未知。有效日与配置按批准的 IANA 规则。
3. 揭晓按冻结正确 optionId 或合法的回忆动作给暂定结果，独立确认且不增加 P/E/C。纠错只允许当前回忆 PASS→FAIL、精确 answerRevision。重开先核对正式事件与原回执，成功时原子递增 attemptRevision、清暂定答案并保留冻结题面，迟到旧 submit 拒绝。暂停、词典版本失效和保留历史按 03/04/07。单凭回执未出现不能推定无正式提交。
4. 正式 submit 在同一协调事务执行。先核对原请求回执和已存在的 exercise 正式事件，再核对 ACTIVE 组及 slot/attempt/answer、阶段、有效收藏、资料代次和到期义务。按批准的 RV-P04 口径由服务端采样，在需要时调用同步 FSRS 纯计算。写正式 event，并一次更新 task/profile/plan、组/成员/P/E/waitOrder 或终态、清除 slot 及关闭题面、持久化回执和用户版本。任何写入失败整笔回滚。下一题准备与当前快照读取在确认之后，可分别失败重试。
5. 对同键和同题不同键区分确认、冲突与未知。只在明确回滚时按 07 有限重试。超时或提交状态不明先用原键核对。已确认响应不因新题读取失败回退，取消后的历史回放维持安全字段。已证实单词资料或计划损坏由独立受协调的确认暂缓流程处理，保留已可靠义务及最后确认状态。临时/整体问题不批量暂缓。
6. 与 03 收藏取消和现有词典激活、身份变更做双序测试。GET 首页按触发重新查询，使用 userVersion 与时间双重语义，达到精确 due 或 04:00 时无需推进版本。历史查询按确认事件及保存的 learningDate/Zone，尊重当前权限。

代码范围为应用复习 API/用例、必要的认证白名单和持久化接点及测试。原阅读、收藏接口形状沿用，翻译和音频不进入提交事务。

## 验收与交接

正式实现及验证见 [RV-DEV-06 验收记录](../../../../validation/implementation/vocabulary-review/rv-dev-06/README.md)。实际请求、响应、版本及错误分支见 [RV-DEV-07 API 交接](../../../../validation/implementation/vocabulary-review/rv-dev-06/api-handoff.md)。

- **核心业务** · [API02–16](../../architecture/vocabulary-review/07-api-and-consistency.md) 的最小真实组合覆盖选题、揭晓、纠错、重开、暂停恢复、异常终态、重复及迟到、提交已确认但下一题失败。核对 [STAT-01～10](../../../requirements/modules/vocabulary-review/business-state-transitions.md)、两类组并存、重复完成不累计，真实失败码明确。
- **数据库/API** · 以真实 MySQL 两连接或两请求测 submit/cancel、submit/reopen、submit/activate 的两种顺序，账号版本及死锁回滚。模拟回滚与 commit 后丢响应并验证事件、计划、计数、回执原子一致。执行批准口径的跨 04:00、DST、失败重试、精确到期边界。验证严格 DTO、会话/CSRF、路径白名单、用户隔离、无泄露和无副作用 GET。
- **可选优化** · 事务时长、锁等待、续扫及 EXPLAIN 按数据量测量并记录。
- **交接** · 给 07 实际 API 报文、错误码和恢复轨迹，记录引用的批准记录、并发证据和剩余限制。
