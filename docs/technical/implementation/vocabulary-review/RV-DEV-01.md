# RV-DEV-01 隔离验证与持久化基础

[任务导读](README.md) · [实施计划](../../architecture/vocabulary-review/08-implementation-plan.md) · [实际验证与交接](../../../../validation/implementation/vocabulary-review/rv-dev-01/README.md)

## 交付与前置

交付可通过真实 MySQL 验证的九表 Flyway 增量、供后续事务复用的 Mapper/Repository、既有收藏初始化和失败恢复记录。此任务可从隔离验证开始。正式迁移文件定稿须关闭 [RV-P05 的最小保留字段](../../architecture/vocabulary-review/08-implementation-plan.md) 和 RV-P06 的技术签收。上线回填以目标首次启用且无复习历史为前提。

- 按 [01 §2、6](../../architecture/vocabulary-review/01-system-design.md)、[06 §3–10](../../architecture/vocabulary-review/06-data-model.md)、[07 §10、13](../../architecture/vocabulary-review/07-api-and-consistency.md) 和 [DDL 草案](../../architecture/vocabulary-review/06-schema-draft.sql) 执行。草案给出九个聚合、约束和索引。05 的模型快照、07 的确认字段由表结构承载。
- 复用应用 [backend/pom.xml](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/pom.xml) 的 `mysql-it`、[主配置](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/resources/application.yml)、[dev 的 Flyway target](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/resources/application-dev.yml)、[test 配置](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/resources/application-test.yml)、[DatabaseEnvironmentGuard](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/shared/config/DatabaseEnvironmentGuard.java) 和 [FoundationIT](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/test/java/com/readict/FoundationIT.java) 的隔离核对。以 [V2](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/resources/db/migration/V2__identity_and_settings.sql)、[V9](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/resources/db/migration/V9__favorites.sql)、[V10](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/resources/db/migration/V10__favorite_word_examples.sql) 和 [V12](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/resources/db/migration/V12__oald10_dictionary_relations.sql) 为本次表约束、例句与版本依据。
- 复用 [UuidBinaryTypeHandler.encode/decode](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/shared/persistence/typehandler/UuidBinaryTypeHandler.java) 与 [UtcInstantTypeHandler](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/shared/persistence/typehandler/UtcInstantTypeHandler.java)。本任务无算法实验迁移，SQL 模型依据为 06，数据库结果由本任务产生。

## 实施顺序与边界

1. 使用应用现有 test 环境，执行前核对本机 JDBC 目标、实际 `DATABASE()`、运行/迁移账号、MySQL 版本、SQL mode、InnoDB、UTC 和 Flyway 历史。配置缺失或目标不能证明隔离时停止执行 DDL，并记录阻塞。所有集成测试只使用专属测试数据及精确清理。保留环境变量秘密。
2. 用已核实的隔离目标验证 DDL 与已执行 V1–V12 的组合。验证生成列索引及多 NULL、字符集与 FK、CHECK 对 NULL/非法状态的行为、DATETIME(3) 毫秒和 DOUBLE 往返。检查草案中的循环业务引用和 payload 约束，按 06 §6 明确哪些由锁定读和应用校验保证。仅修正经定位的 DDL 技术偏差。
3. 按当前最新未冲突序号添加 Flyway 增量，保持已执行迁移内容。DDL 与回填顺序明确分段。回填为每个现有有效收藏写入一个 NEW profile，复制 favoriteId、userId、createdAt，逐项核对数量、归属、时间和收藏/例句计数。发现已有复习数据或回填不一致时停止并留证。回填保持失败可查，避免静默吞掉重复或冲突。
4. 复用应用的类型处理器和 XML 约定建立九表最小持久化边界。提供核心投影和条件更新所需的字段访问，保持 InnoDB/UTC 与现有 DataSource。锁、业务循环引用和跨行更新由后续用例完成。迁移只在隔离环境验收。上线维护窗口、停止旧写者、备份及恢复由 08 复核。
5. 在独立可恢复状态演练 DDL 隐式提交后的部分失败。记录停写、保留 Flyway 失败状态和表结构、复核已发生 DDL、从备份恢复或按受审查的前向修复恢复一致性，再行验证。避免 Flyway clean、删除重建共享数据库及未核对结构的 repair。

改动限于应用新增迁移、复习持久化与相关测试/测试配置，必要时为测试补最小夹具。现有 Flyway 已执行脚本、词典导入、收藏 HTTP 契约、开发库和生产连接不在改动范围。

## 验收与交接

- **核心业务** · 既有有效收藏一对一初始化，原书/例句、收藏 ID、创建时间保真。全库初始化不产生虚假任务、计划或完成事件。对未知历史或缺失所有者明确失败。
- **数据库** · 对照 [DB01–07、DB15](../../architecture/vocabulary-review/06-data-model.md) 验证活动组、开放任务、成员占用、实时题、正式事件唯一，跨用户 FK 失败，非法 CHECK 被拒。UUID、UTC、JSON、double 可写入/重读。验证 V12 起点迁移、二次运行无增量和部分失败恢复。V1 起点从已核实的空白隔离测试实例验证。现有 readict_test 不得为此删除、重建或清理，缺空白实例时记录该项未执行。用 MySQL 证据区分由应用保证的跨表不变量。
- **可选优化** · 稳定排序索引的 EXPLAIN 可先采样，待真实数据规模再调整。没有可用隔离库时明确标记数据库项未运行、02 持久化交接受阻。
- **交接** · 记录实际迁移号、九表改动、真实验证命令与结果、配置或维护阻塞、对应应用 SHA。提供 02 所需仓储入口及待接入的事务责任。
