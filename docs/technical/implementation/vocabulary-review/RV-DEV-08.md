# RV-DEV-08 集成验收与部署恢复说明

[任务导读](README.md) · [实施计划](../../architecture/vocabulary-review/08-implementation-plan.md)

隔离集成验收已通过。实际环境发布另按手册执行。 [验收记录](../../../../validation/implementation/vocabulary-review/rv-dev-08/2026-12-13/README.md) · [追踪矩阵](../../../../validation/implementation/vocabulary-review/rv-dev-08/2026-12-13/matrix.md) · [部署与恢复](../../../../validation/implementation/vocabulary-review/rv-dev-08/2026-12-13/deployment-and-recovery.md)

## 交付与前置

依赖 [RV-DEV-07](RV-DEV-07.md) 及之前各任务的实现、验证和相关批准记录。交付正式应用关键流程证据、数据库及异常验证结果、适用环境的部署和恢复说明，以及清晰的首版发布判定。先在隔离环境完成验收，实际功能开放须有对应环境的发布授权。

- 使用 [验收追踪 AC-RV-01～35](../../../requirements/modules/vocabulary-review/acceptance.md)、[STAT-01～10](../../../requirements/modules/vocabulary-review/business-state-transitions.md)、[06 §8–10](../../architecture/vocabulary-review/06-data-model.md)、[07 §13 API01～18](../../architecture/vocabulary-review/07-api-and-consistency.md)、[实施计划 §5](../../architecture/vocabulary-review/08-implementation-plan.md)。由各任务的 DB、Q、M、API 证据汇总，避免重复算法实验。
- 复用 [A1 第二轮](../../../../validation/technical/vocabulary-review/choice-generation/results/20261210-02/README.md)、[FSRS 轨迹与验证](../../../../validation/technical/vocabulary-review/long-term-scheduling/results/20261210-01/README.md) 和 [原型截图](../../../../prototypes/vocabulary-review-ui/validation/README.md) 作为对照。应用测试入口见 [README](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/README.md)、[POM](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/pom.xml)、[前端 package.json](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/frontend/package.json) 与 [Oald10ApplicationIT](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/test/java/com/readict/lexical/core/Oald10ApplicationIT.java)。历史实验、原型预览、故障注入和真实验证分别归档。

## 实施顺序与边界

1. 建立按 AC、STAT、DB、Q、M、API 追踪的短验收表，关联 01–07 的命令及记录。补测有缺口的场景，记录实际应用和设计 SHA、数据库及浏览器版本、真实/合成素材、前置条件、操作和可观察结果。归档到设计仓库 `validation/implementation/vocabulary-review/` 的日期目录，保留历史证据。
2. 在真实应用完成新词三阶段、旧词认识直接完成与遗忘强化，穿插两题间隔/组尾缩短、暂停恢复、资料短时不可用和跨组恢复，验证部分、系统异常、普通完成与全部失效。核对 HOME、活动组规模和已固定结算，确认真实完成才写长期计划，04:00 与精确到期边界正确。
3. 确认真实 MySQL 至少覆盖迁移升级及二次启动、回填一致、任务/组/题唯一、锁顺序、取消与提交、激活与提交、重开与迟到提交及 FSRS 恢复。两个客户端验证重复、网络结果未知、原 key 核对、已保存而下题失败，以及不同账号不会查看旧资料。复用已有确定性夹具和精确用户键清理，所有数据库操作只在核实后的隔离测试目标执行。
4. 验证真实词典、已授权音频和翻译接点及无服务状态，覆盖桌面和窄屏。真实翻译外呼只在已有可用配置及获授权的材料范围内执行，模拟或禁用结果据实登记。回归登录/CSRF、书架与阅读、查词、收藏创建/删除、书籍删除与例句保留、设置、音频和翻译。执行应用 `mvn test`、隔离配置下 `mvn -Pmysql-it verify`、前端 `npm run lint`、`npm test`、`npm run build`。记录每项测试通过、失败或未运行。
5. 编写部署顺序：在目标核验 01 的实际 Flyway 版本、旧版本读写者和备份，维护窗口停止所有旧收藏写者，按已验迁移创建/回填，校验一致后部署带同步协作的新应用、验证健康与核心冒烟，再开放写入和复习入口。确认 dev 显式 target 与实际迁移上限，避免把自动启动产生的迁移算成已批准部署。
6. 演练失败恢复：保留失败证据与数据写入点。放行前失败继续停写，按备份或经审查的前向修复恢复。放行后故障先停复习及相关写入，评估已生成的事实再制定保留数据的恢复，避免旧应用重新开始不协作写入。确认 Flyway 历史与业务一致后才恢复服务。不得清库、重写迁移或删除用户历史。
7. 给出发布判定。必要场景失败或未跑列受影响范围、责任任务和复验门槛。问题优先回到历史责任任务，新的范围使用独立编号。补齐实际基线、发布条件和必要的用户说明。

本任务交付验收和恢复文档及必要的测试修正。既有产品规则、正式应用依赖及生产数据的变更遵循独立授权和相关工作任务。

## 验收与交接

- **核心业务** · 两条学习路径和恢复轨迹可重复，A1/FSRS 的工程证据及语义、学习效果边界可追溯。原确认不受重复、取消和下一题故障影响。
- **数据库/API/前端** · 以实际测试环境记录 MySQL 部分失败恢复、约束和并发原子性及真实 HTTP/浏览器证据。验收汇总区分当前已通过、阻塞和未执行。实际发布环境须明确核对备份、迁移、部署和恢复负责人。
- **可选优化** · 收集更广设备和长历史数据，优化建议按后续独立工作记录。
- **交接** · 更新任务进度及各提交，产出验收报告和部署恢复说明，指出能否进入正式发布及余项。
