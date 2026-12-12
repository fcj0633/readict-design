# RV-DEV-01 MySQL 隔离验证与持久化交接

## 签收与范围

执行依据为 [RV-DEV-01](../../../../docs/technical/implementation/vocabulary-review/RV-DEV-01.md)、[06 数据模型及 DDL](../../../../docs/technical/architecture/vocabulary-review/06-data-model.md) 和 [07 一致性契约](../../../../docs/technical/architecture/vocabulary-review/07-api-and-consistency.md)。起始应用提交为 `8bf7854`，实施计划基线为 `773708d`。应用实现提交：[eb1fe93](https://github.com/fcj0633/readict-app/commit/eb1fe93355176ed01d2281fb172aac6414a17937)。

- **RV-P05 2026-12-12 已确认。** 用户批准任务计划中的最小历史字段白名单。墓碑与任务保存身份、时间、阶段、首评、到期义务及代次证据。组保存成员与固定结算，关闭题只保存身份、题型、状态、时间及版本元数据。完成事件保存评级、完成归属、代次与可恢复的最小模型快照。请求回执保存用户、请求 ID、指纹、引用与最小确认。例句全文、译文、正确/所选项及冻结题面不进入历史事实。取消与题面关闭的事务清理由责任任务接入。首版未加历史自动清理，物理期限、最大请求有效窗口与账号删除策略维持独立待定。
- **RV-P06 2026-12-12 已签收。** 临时实例证明九表草案的 SQL、约束、回填和迁移恢复可行。用户确认按现有九表和持久化方案继续。V13 的九个 `CREATE TABLE` 与已验证草案一致。V14 使用单条严格 `INSERT … SELECT`。跨表槽位、指针一致性、正式提交原子性和端到端锁竞争由后续事务用例验收。

## 环境与证据

| 检查 | 结果 |
| --- | --- |
| 现有测试库预检 | `127.0.0.1:3306/readict_test`，真实 MySQL 8.0.44。应用账号仅有测试库 DML，迁移账号额外有该库 DDL。两账号无启用角色，外键和唯一性检查开启。V1–V12 共 12 条成功记录，校验值与现有文件匹配，28 张 InnoDB 表，复习表、收藏和例句均为 0。 |
| 隔离验证环境 | 同版本本机 MySQL 二进制，端口 33306，独立数据目录，同名测试库和等效最小权限。使用应用包内的 Flyway 12.4.0 和 Connector/J 9.7.0。会话 UTC、InnoDB、`lower_case_table_names=1`，未导入其他库数据。 |
| 草案 V12 升级及数据保真 | 两个用户各有一条同 lemma 的收藏和对应例句。草案迁移执行 2 项，完整比较两张原表排序后全部行，内容、归属及毫秒时间一致。每条收藏恰有一个 `NEW` 档案，双向漏项为 0。其余八张复习表为空。 |
| MySQL 约束及重启 | 43 项断言通过。成功覆盖合法写入、历史多 NULL、占用释放后重入、收藏物理删除与墓碑保留，以及 UUID、UTC 毫秒、JSON、DOUBLE 重启往返。拒绝覆盖唯一键、复合 FK、非法阶段、部分首评及关闭题残留 payload。低权限应用账号返回的 FK 拒绝码为 1216，另核对对应 FK 已安装。 |
| 真实部分失败 | 故障副本第一张表成功建立后读取故意不存在的表，MySQL 拒绝码 1146。仅 `review_user_state` 留下，Flyway V13 标记失败，V14 未执行，原收藏和例句一致。失败副本保留供核对。 |
| 恢复及二次运行 | 先停临时实例，从迁移前的 V12 冷检查点复制到新数据目录。检查 12 条历史、原数据和复习表为空，Flyway validate 通过。正常迁移执行 2 项，再次运行 0 项，迁移历史和数据一致。 |
| 正式文件复验 | 定稿 V13/V14 在 V12 合成数据上升级 2 项、二次 0 项，新建空库从 V1 运行共 14 项。人为预置一条 `LEARNED` 档案的正式 V14 反例被 1062 拒绝，旧档案及原收藏完整，未留下另一行的部分回填。 |
| 应用定向验证 | 现有 `readict_test` 从 V12 升至 V14，V13/V14 校验值分别为 `1333881720`、`1609539489`。首次启动在迁移成功后发现 Mapper 未处于项目的 `.persistence.mapper` 扫描包，移动接口并更新 XML namespace 后重测通过。定向单测 5 项、真实 MySQL 集成 10 项全部通过。再次迁移 0 项，复核全部 14 条历史成功、夹具回滚及现有九表数据为空。临时 MySQL 已停止。 |

机器可读的 [隔离验证结果](verification.json) 记录草案 SHA-256、正式迁移校验值和各项断言。故障注入、检查点恢复、带收藏升级和重启往返在一次性本机实例完成。现有测试库只承载正式迁移和定向测试。

## 复验与交接

1. 使用核实的测试账号查询实际库名、SQL mode、授权和 Flyway 历史。对已有历史、错误目标或仍在写收藏的目标停止，V14 初次激活窗口须确认九张复习表为空、旧写者已停止且已有可恢复备份。
2. 使用同版临时 MySQL 和应用 Flyway 在 V12 合成夹具上运行正式文件。回填前后按 UUID 双向比对行和归属，检查除了 profile 之外没有生成复习行。失败演练只在临时实例副本。受控恢复应保存失败副本和历史后，从检查点恢复到新目标并重跑。现有测试库没有使用 Flyway clean、repair 或删除重建。
3. 在应用 `backend/`、单一 test profile 和已核对的测试环境中运行 `mvn -Pmysql-it "-Dtest=DatabaseEnvironmentGuardTest,TypeHandlerTest" "-Dit.test=FoundationIT,ReviewPersistenceIT" verify`。测试用户用事务回滚隔离。应用 dev 的 Flyway target 仍为 12，实际发布和测试环境以外的迁移由 [RV-DEV-08](../../../../docs/technical/implementation/vocabulary-review/RV-DEV-08.md) 另行验收授权。
4. RV-DEV-02 接手 `ReviewRepository.initializeAndLockUserState` 时，调用方先锁账号并复核认证版本，再在同一事务中持有协调行。已有持久化入口还包括档案、义务与 OPEN 任务查询，以及按 `(userId, requestId)` 写入/核对回执。事件以 exercise 身份进行用户范围查询，写接口只插入正式事实。JSON 内容由对应正式用例作白名单和结构校验。
