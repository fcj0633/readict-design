# RV-DEV-04 可信词典材料、A1 与题面发布验收

2026-12-12｜应用实现 [2826eaf](https://github.com/fcj0633/readict-app/commit/2826eaf25a8e6732b84335f9bb16b5fdeb83fe57)

应用起点 `90177be`，设计起点 `1b3c97c`。依据 [任务书](../../../../docs/technical/implementation/vocabulary-review/RV-DEV-04.md)、[04 详设](../../../../docs/technical/architecture/vocabulary-review/04-question-generation.md)、[07 一致性](../../../../docs/technical/architecture/vocabulary-review/07-api-and-consistency.md) 和 [03 交接](../rv-dev-03/README.md)。

## 已确认细则

随本任务实施计划确认，RV-P01 采用 A1 的原序完整义项组、40 Unicode 码点、已知 POS 同池／未知通用池及完整合法义项冲突排除。可靠材料遇到组合、歧义、候选量或原句限制时保留原阶段降级。相同有效题实例固定选项顺序和正确项。

RV-P05 采用同数据集严格身份核验，跨数据集且缺少批准映射时在确认后暂缓。活动代次变化后重新核验，切回同一数据集也重核。普通准备失败保留占用，原提交确知未生效后可按 03 作废已发布坏题，同阶段回队尾并保留 P/last。原回执只含最小确认，当前题面按当前权限独立读取。词典跨版本迁移及历史物理清理期限另行处理。

## 运行接口及后续接入

- `ReviewLexicon` 固定 READY 数据集分页，核对 manifest、计数、来源字段及其标量列、entry/sense/form 绑定、原顺序和完整性。普通查词和收藏释义展示继续使用各自入口。`ReviewMaterialResolver` 核对收藏归属、保存 dataset/lemma/entry/sense 与版本，验证 EXACT 或可信 INFLECTION。收藏的 `SOURCE_HEADWORD` 是词头数据来源，词形证据仍独立要求。`probe` 可接入 03 的建组或重试；新 DUE 或失效 DUE 资格复核接收 05 的计划证据。
- `ReviewOptionIndex` 单飞构建版本化不可变索引，按页查询和汇总，避免逐题读取候选池。`A1Rules` 使用 ICU4J 69.1（运行时 Unicode 13）及实验等价空白，两步做 NFKC 与完整 case folding。`A1Index` 采用稀疏无放回前缀，严格／宽窗最多 100／200 项、合计最多 300 次访问。替代题型保留原业务阶段；N2 仅冻结有效单条收藏原句的身份和摘要。索引构建中、词典故障或自检失败时原 slot 可用原键重试。
- `ReviewExerciseService.publish` 在短协调事务优先读回执，在事务外准备，最终以账号共享锁、用户协调行锁、活动词典共享锁的顺序复查。题面、slot、用户版本和回执一起提交。首次绑定沿用所选 slotRevision，组 revision 递增。另一个同 slot 发布请求复用原题，旧代次或被取消的草稿不得覆盖当前状态。确证阻断复用 03 的同事务资格／终态处理。
- `current` 为单独的只读 REPEATABLE READ 快照，使用当前权威资格。题前仅返回公开字段。06 在协调事务中核对归属、真实收藏和例句、活动代次、slot/task/phase、attempt/answer 后调用 `readFrozen`，凭行上的 `correctOptionId` 和冻结选项做服务端判分；答题反馈继续使用公开 DTO。最终事件关闭题面时清空冻结材料、选项和示例引用，原回执与当前视图分开。确认坏题复用 `GroupCommandService.retry` 及 `RejectedPublication`，遵守原提交核对与栅栏条件。

## 定向验收

- 环境为 `127.0.0.1:3306/readict_test`、MySQL 8.0.44、Java 21。专用账号权限仅限测试库，Flyway 在 V14 执行 0 项迁移。正式包与 READY 数据集 `3ebef0c1-175b-8611-98cf-9bc9e33e938b` 的内容哈希和清单相符，实际 67,696 entry、100,910 sense、212,037 form。
- 定向单测 4 项、MySQL 集成 9 项通过，其中题面 5 项及 03 组服务回归 4 项。覆盖真实 EXACT／INFLECTION、仅 NAVIGATION 拒绝、N2 有效单句与缺句降级、超预算降级、双窗复用、独立服务实例恢复、发布和激活的双序、切回同数据集仍重核、收藏撤销后迟到草稿、历史回执和题前无答案字段。数据库读异常的原占用保留又单独复验通过。
- 独立核对 1,160 次，结构通过率 100%，自动错误 0。旧集 87/100、新集 944/1,000，覆盖与实验一致；重复 20261210、20261211 各 27/30。旧集降级为 8 个显示歧义、5 个超预算；新集为 34 个显示歧义、22 个超预算。语义质量为 `NOT_EVALUATED`。
- 本地实测正式索引冷构建 14.143 秒、383 次 MyBatis 查询。缓存已热的 100 次内存 A1 生成合计 70.283 毫秒、0 次 SQL。由正式索引切换到小型合成 READY 数据集时读取 5 次，构建 9 毫秒；冷构建与换版窗口内采样堆峰相对起点增加 255,971,600 字节（约 244 MiB），活动池连接峰值 2。换版测量使用三条合成词条的新数据集，正式包同等规模换版和 HTTP 延迟留综合验收。
- 按本轮持有版本 CAS 恢复测试活动槽为空，版本随测试激活与恢复单调推进到 82。测试用户、合成字典、收藏、例句、题面、组和回执均清理。Flyway 14 条历史均成功，V13/V14 校验值分别为 `1333881720` 和 `1609539489`。

复验在应用 `backend/` 下使用 `mvn -Pmysql-it "-Dtest=A1RulesTest" "-Dit.test=ReviewExerciseIT,ReviewGroupIT" "-Doald10.bundle=<本机 package-06>" "-Dreadict.a1.samples=<设计仓库 choice-generation 目录>" "-Dreadict.a1.report=<本地输出 JSON>" verify`，先加载已核实的 test 环境。固定样本的独立核对器从正式包重建规则并检查 SQL 加载的 Java 索引。报告只归档统计和身份，正式字典全文与私人例句依本地权限保存。

RV-DEV-04 的冻结题面、资格和发布接口可交给 RV-DEV-06。06 继续依赖 05 的完成计算和相关产品批准，真实 submit 与取消、词典激活的竞争在 06 联验。
