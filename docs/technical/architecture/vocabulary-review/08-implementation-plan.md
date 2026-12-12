# 单词复习模块实施计划

2026-12-12｜第八阶段实施准备与进度

[技术设计导读](README.md) · [开发任务与进度](../../implementation/vocabulary-review/README.md) · [第一项 RV-DEV-01](../../implementation/vocabulary-review/RV-DEV-01.md)

## 1. 实施准备度与依据

**RV-DEV-01～05 已验收。** 持久化、状态机与协调、建组和收藏协作、可信材料与题面发布、长期计划计算及恢复均已通过定向验收。06 的两项代码依赖已满足，正式提交仍按其任务书关闭相关业务契约。 [RV-DEV-05 交接](../../../../validation/implementation/vocabulary-review/rv-dev-05/README.md) · [RV-DEV-04 交接](../../../../validation/implementation/vocabulary-review/rv-dev-04/README.md) · [RV-DEV-03 交接](../../../../validation/implementation/vocabulary-review/rv-dev-03/README.md) · [RV-DEV-02 交接](../../../../validation/implementation/vocabulary-review/rv-dev-02/README.md) · [RV-DEV-01 验收及签收](../../../../validation/implementation/vocabulary-review/rv-dev-01/README.md)

| 依据 | 当前状态与用法 |
| --- | --- |
| 已确认的产品需求 | 以 [PRD](../../../requirements/modules/vocabulary-review/PRD.md)、[六份 FRS 索引](../../../requirements/modules/vocabulary-review/README.md)、[D-01～10 及三轮修订](../../../requirements/modules/vocabulary-review/decisions.md)、[公共规则 §5–10](../../../requirements/modules/vocabulary-review/business-rules.md) 和 [业务状态与事件转换 §2–8](../../../requirements/modules/vocabulary-review/business-state-transitions.md) 定位权威口径。沿用新词三阶段且失败重置、旧词首评及遗忘强化、两题间隔且必要时缩短、用户当地 04:00 学习日、取消与重收藏、正式确认与读取分离及三轮已明确修订。 |
| 已形成的技术设计 | [01 概要 §2–8](01-system-design.md) 和 [02–07 详细设计](README.md) 定义 Java 模块化单体、MySQL 九表、身份和版本、队列、材料、长期计划和 HTTP 契约。其余工程细节以任务验收收口。 |
| 已验证的专项 | [选择题第二轮](../../../../validation/technical/vocabulary-review/choice-generation/results/20261210-02/README.md) 的 A1 在旧 100 词和新 1000 词中分别生成 87% 和 94.4%，自动结构验证达标，语义质量为 NOT_EVALUATED。[长期计划实验](../../../../validation/technical/vocabulary-review/long-term-scheduling/results/20261210-01/README.md) 的 23/23 场景覆盖真实库、应用等效 Maven 依赖和内存业务模型，生产持久化及事务仍需验证。[原型验收](../../../../prototypes/vocabulary-review-ui/validation/README.md) 有 8 张实际浏览器截图，基于 Mock 数据与行为。 |
| 候选与缺口 | §3 登记待批准的选择及受影响任务。01 的真实 MySQL 约束、迁移和失败恢复已通过 [验收](../../../../validation/implementation/vocabulary-review/rv-dev-01/README.md)。后续继续验证并发锁顺序、正式字典材料与 Java 索引、FSRS 重启、API 联调及视觉效果。验收编号沿用现有 [AC-RV-01～35](../../../requirements/modules/vocabulary-review/acceptance.md)，通过状态由任务证据更新。 |

同步时，[设计 main 0d010df](https://github.com/fcj0633/readict-design/commit/0d010df438533a766baa9bcd8a3969d56941c0fe) 含 01–07，较本地原工作区 `c46b4b4` 领先 7 个提交。设计原型对应 [c46b4b4](https://github.com/fcj0633/readict-design/commit/c46b4b4c94862101e3936dc8dc14f6c743e70a99)。[应用 main 8bf7854](https://github.com/fcj0633/readict-app/commit/8bf7854e4a78aac08d252bbf702286301216c726) 在本地与远端一致，工作区干净。本次在设计仓库独立工作树编写文档，原工作区仍持有书架、原型与需求变更等本地改动。

应用是 Java 21、Spring Boot 4.1.2、MyBatis-Plus 3.5.18 与 Mapper XML，Flyway V1–V12、MySQL JDBC UTC、写事务默认 READ COMMITTED。前端为 React 19、TypeScript、Vite 与 React Router，使用会话与现有 HTTP/CSRF 封装、组件及 hooks。实施沿用这一基线。实际切入点见下表和各任务中的固定提交源码链接。[应用 POM](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/pom.xml) · [Spring 配置](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/resources/application.yml) · [前端依赖](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/frontend/package.json)

## 2. 实施问题与最小处置

| 级别 | 检查结果与影响 | 最小处置 |
| --- | --- | --- |
| 相关正式实现前 | [业务契约 §7](../../../requirements/modules/vocabulary-review/business-state-transitions.md) 要求按服务端有效发生时间计入 04:00 学习日。[07 §11](07-api-and-consistency.md) 的事务内采样和 MySQL 物理 commit 可能分属两个学习日，影响首评、完成、长期计划与统计的同一事实。 | 确认 RV-P04。采纳后使记录时间、学习日、计划与回执在同一事务保存，明确跨界样例。若要求按物理 commit，暂停涉及时点的实现，先修订 05/07 原子契约。 |
| 相关正式实现前 | 06 历史墓碑与回执依赖取消后最小保留。应用 V9/V10 保持收藏物理删除与例句级联，收藏回执有自己的 24 小时过期语义。 | 先明确 RV-P05 的字段和重放范围。复习历史关联 profile 墓碑，关闭题面当场清理材料。历史自动清理留待专门策略。 |
| 01 已验证 | MySQL 8.0.44 隔离实例已验证生成列、NULL 唯一、CHECK、复合外键和 Flyway 部分失败恢复，现有测试库已迁至 V14。 | 当前 slot 归属、跨表事件指针、活动成员释放及竞争由相关事务任务实现和验证。[验证记录](../../../../validation/implementation/vocabulary-review/rv-dev-01/README.md) |
| 03 已验证 | V14 激活后，收藏写入口传递可信 principal 版本。`FavoriteService` 先锁账号及用户协调行，再取原有书籍或收藏锁。 | 已验证收藏并发去重和双组取消原子性。取消与正式提交、词典激活和其余组合竞争在后续联验。[RV-DEV-03 验收](../../../../validation/implementation/vocabulary-review/rv-dev-03/README.md) |
| 对应任务解决 | 普通查词会混合多个可信区域，收藏展示会回退首义快照。Java 小写和空白处理与实验 full casefold 有差异。 | 04 使用显式数据集、可信收藏身份和完整义项投影。按 [04 §4.2](04-question-generation.md) 核验 Unicode 规则，保留未知词性池与降级，不用展示回退评分。 |
| 对应任务解决 | 认证采用方法与路径白名单，复习路由尚不存在。原型 Mock 通过数组序号作答、在本地生成阶段与计数。 | 06 接入精确认证与 CSRF。07 为复习页加严格 `safeReturnTo`，选择改用服务端 optionId，反馈、进度和未知提交都按正式版本及回执处理。 |
| 首版后优化 | 当前未测正式 JVM 的索引峰值、长历史规模、浏览器外的可访问性和题目语义质量。 | 04、08 记录实际体积、延迟和视觉证据。容量参数按测量调整。独立评估语义、历史自动清理、自动词典迁移和更广设备范围。 |

## 3. 剩余决定与批准门槛

以下编号只用于实施追踪。前三轮已确认的行为按现行需求执行。产品负责人确认仍待定的用户行为与数据政策，技术负责人确认工程和可验收口径。用户能同时承担两项批准职责。记录结论、批准人、日期、来源和生效任务，并按仓库流程在需要时更新需求/ADR。阶段 8 批准仅覆盖实施准备交付。

| 编号与状态 | 推荐及理由 | 影响与批准门槛 |
| --- | --- | --- |
| RV-P01 · 04 A1 规则已确认 | 采用 C-P01～05 的 A1，已知 POS 同池、未知通用池、40 Unicode 码点、完整组、冲突过滤及保守降级。沿用第二轮的结构门槛。 | 2026-12-12 批准 04 的 40 码点及同一有效题的固定选项。07 仍需核对真实字典材料在桌面与窄屏的容量。[RV-DEV-04 批准记录](../../../../validation/implementation/vocabulary-review/rv-dev-04/README.md) · [D-04/05、C-P01～05](../../../requirements/modules/vocabulary-review/decisions.md) |
| RV-P02 · 03 建组与轮转细则已确认 | 以 FRS-RV-01 §10、FRS-RV-05 §12 和统一业务契约保留的精确默认为起点。稳定 FIFO、两类组各有一个活动组、回队尾、有效规模与统计、入口默认按已有设计，易于恢复和核对。 | 2026-12-12 批准 03 的建组排序、轮转与组内统计口径，见 [RV-DEV-03 批准记录](../../../../validation/implementation/vocabulary-review/rv-dev-03/README.md)。06 已按真实完成事件统计同学习日合法完成，取消保留历史，重新收藏后的合法完成单独计数。07 使用同一首页待办口径显示入口提示。[06 实施记录](../../../../validation/implementation/vocabulary-review/rv-dev-06/README.md)。三轮已明确修订不再重复批准。[FRS-RV-01](../../../requirements/modules/vocabulary-review/specifications/FRS-RV-01-学习任务管理.md) · [FRS-RV-05](../../../requirements/modules/vocabulary-review/specifications/FRS-RV-05-组内调度与进度.md) |
| RV-P03 · 策略与配置已签收 | 采用 Java-FSRS 1.0.0、归档 21 参数、Good/Again、精确到期、首次 `min(rawDue, completedAt + 24h)`、Again `max(rawDue, completedAt + 24h)`。批准方案 C 的长暂停近似。 | 2026-12-12 随 RV-DEV-05 实施计划确认，正式 POM 和同代次恢复已通过验收。06 复用该配置及完成计算接口。 [RV-DEV-05 签收与验收](../../../../validation/implementation/vocabulary-review/rv-dev-05/README.md) |
| RV-P04 · 06 实施口径已采用 | 采用 [07 §5.2、11](07-api-and-consistency.md) 的工程方案：浏览器建议 IANA ZoneId，首次经用户明确确认，后续仅显式修改。按边界 Instant 比较，DST gap 向后平移、overlap 用较早 offset。取得必要锁并核对资格后采一次 UTC 毫秒 `acceptedAt`，成功 commit 后生效。 | 06 采用并验证 03:59:59.900 采样、04:00:00.100 物理提交归前一学习日。等待锁后才采样则按新日，失败重试重新采样，已确认重放保留原值。时区修改只影响未来，精确到期不受 04:00/DST 改写。07 依同一口径实现首次使用。[06 时间验收](../../../../validation/implementation/vocabulary-review/rv-dev-06/README.md)。 |
| RV-P05 · 01 最小历史字段及 03 相关行为已确认 | 首版批准最小事实：墓碑、完成与代次证据、固定结算、请求确认 ID/指纹与最小确认。取消移除当前题面和私人资料访问，确认回放遵循当前权限。采用 L-P01～08 中尚待定的历史、坏题及版本细则。 | 2026-12-12 确认 01 的最小历史字段及首版不启用自动清理，详见 [签收与范围](../../../../validation/implementation/vocabulary-review/rv-dev-01/README.md)。2026-12-12 批准 03 的占用保留、确认作废重入和收藏异常处置，见 [RV-DEV-03 批准记录](../../../../validation/implementation/vocabulary-review/rv-dev-03/README.md)。2026-12-12 批准 04 的同数据集核验、活动代次重核、已发布坏题作废条件与公开回放范围。06 已实现原键优先核对、当前材料独立授权、无回执保留未知及显式重开栅栏。[06 验收](../../../../validation/implementation/vocabulary-review/rv-dev-06/README.md)。[RV-DEV-04 批准记录](../../../../validation/implementation/vocabulary-review/rv-dev-04/README.md)。发布需核对完整保留/重放契约。物理清理期限、最大请求有效窗口和账号彻底删除另闭环，无该批准不启用清理作业。[06 §8–9](06-data-model.md) · [07 §9](07-api-and-consistency.md) |
| RV-P06 · 01 九表及迁移已签收 | 以九表草案、同库事务、协调锁和严格 DTO 为默认。[06 §8.1](06-data-model.md) 的回填适用于首次启用且目标无历史。短维护窗口隔离所有旧写者，版本号在落地时核定。 | 2026-12-12 按 [真实 MySQL 证据](../../../../validation/implementation/vocabulary-review/rv-dev-01/README.md) 签收九表及首次回填，采用 V13/V14。任一目标若存在真实学习历史或无法隔离旧写者，须停在相应部署步骤。08 单独核对发布授权及恢复演练。 |

## 4. 设计、实验与正式实现复用矩阵

| 正式模块 | 设计依据 | 现有源码或证据 | 可复用内容 | 正式开发补充 |
| --- | --- | --- | --- | --- |
| 学习任务状态机 | [02 §2–6、10](02-learning-task-and-state.md) | [业务转换 §2–5](../../../requirements/modules/vocabulary-review/business-state-transitions.md)，[原型 controller.test.ts](../../../../prototypes/vocabulary-review-ui/src/mock/controller.test.ts) | N/O 状态、首评保留、重置与跨组轨迹 | Java 纯转换、持久化身份/代次及被调用事务。Mock 只作场景参考。 |
| 组内调度 | [03 §2–11](03-group-scheduling.md) | 同文 §10 的 36/8 题轨迹及阻断推演 | 独立 waitOrder、P-last、缩短和固定结算不变量 | 持久化占用、真实竞争及仅已确认阻断的判定。 |
| 选择题 | [04 §4–6、10](04-question-generation.md) | [Generator.compose/generate](../../../../validation/technical/vocabulary-review/choice-generation/choice_exp/generator.py)、[Checker.check](../../../../validation/technical/vocabulary-review/choice-generation/choice_exp/automatic.py)、[第二轮证据](../../../../validation/technical/vocabulary-review/choice-generation/results/20261210-02/README.md) | 完整义项组合、精确过滤、有界策略、失败样本 | Java Unicode 规则验证、版本化索引、冻结题面和固定集合回归。 |
| 可信词典材料 | [04 §2–3、5、7](04-question-generation.md) | [DictionaryMapper.xml](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/resources/mapper/lexical/DictionaryMapper.xml)、[DictionaryImporter.activate](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/lexical/core/DictionaryImporter.java) | 现有 READY 数据集、原序、可信词形、活动版本 | 显式数据集批读、收藏身份复核、活动版本栅栏、区分单词阻断与整体故障。 |
| FSRS 适配 | [05 §3–5](05-long-term-scheduling.md) | [Probe.scheduler/rebuild](../../../../validation/technical/vocabulary-review/long-term-scheduling/src/test/java/com/readict/experiment/Probe.java)、[model-config.json](../../../../validation/technical/vocabulary-review/long-term-scheduling/results/20261210-01/model-config.json) | 真实库初始化、Card 恢复、调用与完整配置 | 应用 Maven 验证、依赖隔离、版本化领域输入输出和数据库往返。 |
| 长期计划与持久化 | [05 §6–9](05-long-term-scheduling.md)、[06 §5.4、5.8](06-data-model.md) | [MemoryAdapter.submit](../../../../validation/technical/vocabulary-review/long-term-scheduling/src/test/java/com/readict/experiment/MemoryAdapter.java)、[时间和业务证据](../../../../validation/technical/vocabulary-review/long-term-scheduling/results/20261210-01/README.md) | 首评、完成、raw/actual due、代次与失败场景 | MySQL 原子更新、到期投影、可信快照恢复和无可靠义务时禁止物化。 |
| 数据库迁移和收藏生命周期 | [06 §3–10](06-data-model.md)、[九表草案](06-schema-draft.sql)、[07 §10](07-api-and-consistency.md) | [Flyway V1–V12](https://github.com/fcj0633/readict-app/tree/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/resources/db/migration)、[FavoriteService.save/delete](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/favorites/application/FavoriteService.java) | 类型处理器、收藏事务、例句级联、原回执 | 隔离验证、回填、锁序、全活动组取消与墓碑。 |
| 作答及正式提交 | [02 §5–6](02-learning-task-and-state.md)、[07 §7–8](07-api-and-consistency.md) | [Exercise.Prompt/Feedback](../../../../prototypes/vocabulary-review-ui/src/components/Exercise.tsx) | 可见交互、暂定评估与纠错场景 | 服务端冻结判分、作答版本栅栏以及全部事实和回执一次确认。 |
| 幂等与异常恢复 | [07 §3、9–12](07-api-and-consistency.md) | [prototype controller.test.ts](../../../../prototypes/vocabulary-review-ui/src/mock/controller.test.ts) 的 unknown/next 场景，[正式 http.ts](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/frontend/src/lib/http.ts) | 异常交互和应用请求设施 | 规范指纹、最小回执、真实回滚/丢响应测试、原 key 核对及迟到请求隔离。 |
| 前端页面与交互 | [UX §3–8](../../../ux/design/vocabulary-review/design-spec.md)、[07 §12.2](07-api-and-consistency.md) | [App](../../../../prototypes/vocabulary-review-ui/src/App.tsx)、[StudyHeader](../../../../prototypes/vocabulary-review-ui/src/components/StudyHeader.tsx)、[presentation](../../../../prototypes/vocabulary-review-ui/src/presentation.ts)、[截图和记录](../../../../prototypes/vocabulary-review-ui/validation/README.md) | 首页、专注学习、卡片、反馈、结算、暂停及未知提示 | 受保护路由，真实 DTO/版本，服务端权威计数，账号、请求和迟到响应隔离。 |
| 音频及主动翻译 | [04 §7](04-question-generation.md)、[07 §12.2](07-api-and-consistency.md) | [useFavoriteAudio](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/frontend/src/features/favorites/useFavoriteAudio.ts)、[FavoriteExample](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/frontend/src/features/favorites/FavoriteExample.tsx)、[TranslationSourceResolver](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/translation/application/TranslationSourceResolver.java) | 授权音频、真实口音、按收藏/例句身份解析翻译 | 同题单次自动尝试、非阻塞错误、取消和账号切换后拒绝晚到结果。 |

## 5. 工程路线与验收

关键路径为 **01 → 02 → 03 → 04 → 06 → 07 → 08**。05 在 02 后可独立开展，在 06 合入。04 交付可靠材料和冻结判分输入，05 交付完成意图的纯计算和状态还原。06 承接两者，在单一事务内完成业务写入。03 的收藏取消与已有业务写操作共用事务。按 [任务导读](../../implementation/vocabulary-review/README.md) 的任务完成条件进入下一步。

| 核心验收 | 执行任务与设计用例 | 必须提交的证据 |
| --- | --- | --- |
| MySQL 兼容与部署恢复 | 01、08，[06 §10 DB01～DB07、DB15](06-data-model.md)、[07 §13 API17](07-api-and-consistency.md) | test 目标核验、服务端版本/SQL mode、空库及 V12 状态增量验证、二次无迁移、回填保真、不可分行约束和失败恢复记录。 |
| 状态、队列、结算与统计 | 02、03、06，[02 §10](02-learning-task-and-state.md)、[03 §10–11](03-group-scheduling.md)、[STAT-01～10](../../../requirements/modules/vocabulary-review/business-state-transitions.md) | 新/旧词关键转移、重入与系统异常、固定结算、真实义务去重和查询失败未显示假零。 |
| A1 与版本栅栏 | 04、06，[04 §10 Q01～Q13](04-question-generation.md)、[07 §13 API05/06/11](07-api-and-consistency.md) | 固定样本独立核对、保留原分母、覆盖差异、JVM/SQL 实测、活动代次竞争及题面不泄露。 |
| FSRS 与时间 | 05、06，[05 §11 M01～M15](05-long-term-scheduling.md)、[07 §13 API13/14](07-api-and-consistency.md) | 固定轨迹和跨日 Again、旧 Card 重建和重启、精确 due、DST/时区与批准的跨 04:00 归属。 |
| 原子确认与实际界面 | 06–08，[07 §13 API01～18](07-api-and-consistency.md)、[AC-RV-01～35](../../../requirements/modules/vocabulary-review/acceptance.md) | 回滚与丢响应、取消/重开/词典激活的两种先后顺序、不同用户权限、浏览器恢复和既有阅读/收藏/翻译回归。 |

真实数据库验证只在已核实的隔离 `readict_test` 实施，并记录失败注入与真实 MySQL 结果的边界。普通单测使用无数据库配置。实验结果保留原状态。阶段 8 仅完成文档及依据核对，后续实际工程结果按任务登记。[RV-DEV-01 验收](../../../../validation/implementation/vocabulary-review/rv-dev-01/README.md)
