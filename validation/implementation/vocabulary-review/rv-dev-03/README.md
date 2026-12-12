# RV-DEV-03 建组、调度与收藏协作验收

2026-12-12｜应用实现 [90177be](https://github.com/fcj0633/readict-app/commit/90177be3cb22ded691c1eb8510b7965ca8af6a7b)

依据 [任务书](../../../../docs/technical/implementation/vocabulary-review/RV-DEV-03.md)、[03 组内调度](../../../../docs/technical/architecture/vocabulary-review/03-group-scheduling.md)、[06 数据模型](../../../../docs/technical/architecture/vocabulary-review/06-data-model.md)、[07 API 与一致性](../../../../docs/technical/architecture/vocabulary-review/07-api-and-consistency.md) 和 [RV-DEV-02 交接](../rv-dev-02/README.md)。应用起点为 `7a6ba05`，设计起点为 `e2961d9`。

## 批准范围

产品和技术负责人于 2026-12-12 在 RV-DEV-03 实施计划确认中批准以下四项，本任务按此实施。

| 决策 | 批准细则 |
| --- | --- |
| RV-P02 建组 | 每类只有一个未终态组，暂停继续占名额，新旧组可并存。已有同类组优先返回。新词按收藏创建时间、旧词按原实际到期，时间并列按 MySQL 二进制 UUID 顺序。固定 1–10 个成员。 |
| RV-P02 轮转 | FIFO 用 `waitOrder`，间隔用 `P-lastPracticeSeq`。两次其他词的正式确认可来自同一词。先满足正常间隔，只有排除所有正常可练候选才缩短，影响更早选择的未知先核验。P/E 保留后来被移除成员的既有正式事件。 |
| RV-P05 占用 | 暂停和恢复保留合法 slot、题面及反馈。确认原提交未生效且题面已证实无效时按原阶段回队尾。阻断解除同样回队尾，同批维持原等待顺序，保留 P/last。普通题面准备失败保留占用。 |
| RV-P05 收藏异常 | V14 激活后发现存续收藏缺少可信档案或档案矛盾时，新的保存和取消进入核对并保留原数据。已确认收藏回执继续在原授权范围内核对，已不存在的原收藏沿用删除幂等。 |

取消流程沿用 [01 最小历史保留签收](../rv-dev-01/README.md)，首页提醒及跨组统计展示、学习日和时区、词典跨版本匹配与历史物理清理期限由相应任务继续关闭。

## 实现与调用契约

- `GroupStartService.start` 使用 02 的执行器优先核对原回执和同类组。新词按收藏创建时间扫描，旧词按 OPEN DUE 的原到期扫描，无 OPEN 义务时以到期计划定位。每页 50、单次最多核验 200 项，最多保留 10 项已核验证据。进程内 token 按用户、类型和原类型化命令绑定，同一用户同类一个，实例容量 128，五分钟过期。固定截止和 keyset 游标贯穿续扫。确认阻断可用独立短事务写同一义务，沿用原阶段与首评，只在证据实际变化时推进版本。续扫耗尽返回 `ScanMore`，有外部变化时重新核对并用新请求开始。
- `GroupEligibility.Probe` 接收当前可信身份的待核对快照，包含收藏、档案、原任务、当前计划、拟验证义务和词典代次。04 提供材料证据，05 提供长期状态的验证或恢复依据。新旧词证据必须绑定当次义务，缺少可信计划且无法确证新旧词代次时返回未知。只有稳定原因码、规则和版本、阶段及可选摘要进入资格 JSON。最终短事务持用户协调锁和词典代次共享锁，复检快照及所选义务，组、成员、任务、用户版本和回执一起写入。
- `GroupCommandService.select/changePause/retry` 使用 02 的回执和协调事务。`snapshot` 在独立只读 REPEATABLE READ 事务读取当前版本、进度和 slot。04 用 `select` 的历史确认标识区分原命令，再用 `snapshot` 的 slot 取 task、phase、taskRevision、groupRevision、slotRevision 和词典代次。事务外准备材料，发布时持用户协调锁和词典共享锁复查。早先资格未知通过 `qualificationInput` 读取核验输入，可信结果由 `retry` 重检并应用。普通临时失败重试原 slot，确认坏题才使用 `RejectedPublication`（确知原提交未生效，绑定原 exercise、slot、attempt 和 answer 版本）。
- `GroupTransactions` 统一组计数、队尾和固定结算。06 在同一协调事务内按 `nextPracticeSequence` 分配组正式序号，写正式事件并关闭题面后调用 `applyConfirmedPractice`。接着保存任务转换、档案/计划和原确认，整个事务只推进一次用户版本。调用时组仍 ACTIVE，原任务阶段与资格仍有效。阶段切换后的资格依据需要重验；前一阶段证据与新阶段按阶段字段区分。04 发布新题及 06 正式提交仍是各自的交付。
- `FavoriteController` 将可信认证主体传给收藏写入口。V14 走 `ReviewWriteCoordinator`，依次锁账号、用户协调行及原资源。真实新建收藏和例句时插入 NEW 档案。取消扫描所有相关未终态组，含 DONE 成员，作废 live 题并清空私人字段，保留无关题目和历史结算，取消 OPEN 任务、删除当前计划、撤销档案，再删收藏及级联例句与标记原回执。权威变更只推进一个用户版本。Flyway 初始化后核对 V13/V14 成功记录和九表，已确认的 V12 槽位沿用原收藏路径，部分迁移或结构不匹配阻止启动。

## 验证

- 核验实际运行目标 `127.0.0.1:3306/readict_test`，MySQL 8.0.44，两个专用账号权限仅限该库，应用会话为 READ COMMITTED。Flyway 验证 14 条历史，当前 V14，执行 0 项增量迁移。V13/V14 校验值分别为 `1333881720`、`1609539489`。
- 定向单测 **6 项通过**。复跑 [FRS-RV-05 的 36 道新词及 8 道旧词轨迹](../../../../docs/requirements/modules/vocabulary-review/specifications/FRS-RV-05-组内调度与进度.md)，逐题核对顺序、阶段、缩短和完成。补证未知资格、四种结算、V12/V14 启用判定及导航词义拒绝。
- 真实 MySQL 集成 **15 项通过**，其中 `ReviewGroupIT` 4 项，`FavoriteIT` 11 项。覆盖真正的双连接同类并发开始、两类组并存、并列顺序、O2 原代次和首评、续扫越过 200 个阻断并拒绝过期版本、暂停后恢复原题与反馈、重复占用、坏题和阻断恢复回尾、暂缓跨组恢复及历史结算，以及正式事件和组更新的事务接缝。
- 收藏回归覆盖新建、并发去重、回执重放、所有者隔离、撤销后新 UUID、档案缺失核对、HTTP 认证与 CSRF、删书保留例句及翻译关联。双组取消场景中，同一收藏同时是新词组 DONE 与旧词组 WAITING。验证保留无关 slot、已确认事件、首评和历史结算，清除私人题面字段，并在回执写入后注入异常验证整笔回滚。
- 使用 `backend/` 下的 `mvn -Pmysql-it "-Dtest=GroupScheduleTest,FavoriteReviewLifecycleTest,NavigationFavoriteSafetyTest" "-Dit.test=ReviewGroupIT,FavoriteIT" verify` 复验。组材料与长期计划来自受控夹具，正式词典准备、真实 submit 与取消竞争分别留给 04、06。V12 路由分流通过分类测试覆盖，实际 MySQL 集成运行于 V14。
- 清理后，`it_rv03_` 和本次收藏回归用户、收藏、例句与九张复习表均为 0 行。Flyway 仍为 14 条成功记录，V13/V14 校验值与验证前一致。

RV-DEV-03 的 slot 与事务基础可交给 RV-DEV-04。04 的正式材料与发布仍按 [该任务的 RV-P01/P05 门槛](../../../../docs/technical/implementation/vocabulary-review/RV-DEV-04.md) 推进。
