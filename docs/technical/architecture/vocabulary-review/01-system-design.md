# Readict 单词复习模块系统概要设计

版本 RV-SAD 0.1｜2026-12-12｜概要推荐方案，待详细设计及评审。

应用源码基线：[8bf7854](https://github.com/fcj0633/readict-app/commit/8bf7854e4a78aac08d252bbf702286301216c726)；设计及原型基线：[c46b4b4](https://github.com/fcj0633/readict-design/commit/c46b4b4c94862101e3936dc8dc14f6c743e70a99)。

## 1. 目标和范围

复习不是简单的词典查询加上 FSRS。一次收藏有独立身份，首次学习须完成多个短期阶段；之后成为旧词，达到真实到期时刻产生复习义务。学习任务可能跨组恢复。最后一次正式提交必须同时影响学习状态、队列、待办、统计和长期计划；后续题面加载失败不能撤销它。取消收藏可能涉及两个活动组，重新收藏不能继承旧进度。

概要设计解决四个问题：哪些对象保存业务事实，哪些模块负责改变事实，一次操作如何协调这些模块，如何融入当前应用。暂不规定具体表字段、Java方法签名、REST JSON或完整实现代码。

### 1.1 输入和证据边界

| 输入 | 设计依据 |
| --- | --- |
| [PRD](../../../requirements/modules/vocabulary-review/PRD.md)、[决策](../../../requirements/modules/vocabulary-review/decisions.md) | 新旧词独立、每组最多10词、新词三阶段失败归零、旧词首次成功即完成、失败后强化 |
| [统一业务契约](../../../requirements/modules/vocabulary-review/business-state-transitions.md)、[公共规则](../../../requirements/modules/vocabulary-review/business-rules.md) | 任务跨组、首次评价固定、提交/加载分离、终态固定、跨组取消、STAT-01～10 |
| [UI/UX规格](../../../ux/design/vocabulary-review/design-spec.md) | 三页、单条语境、反馈及下一词正式提交、异常核对 |
| [A1验证](../../../../validation/technical/vocabulary-review/choice-generation/results/20261210-02/README.md) | 40码点、未知POS通用池；旧100词87%、新1000词94.4%，自动结构检查通过，语义质量未评价 |
| [FSRS验证](../../../../validation/technical/vocabulary-review/long-term-scheduling/results/20261210-01/README.md) | Java-FSRS1.0.0，23/23逻辑场景通过；等效应用依赖成功，未启动正式Spring、未测真实事务 |
| [交互原型](../../../../prototypes/vocabulary-review-ui/README.md)、[验收记录](../../../../prototypes/vocabulary-review-ui/validation/README.md) | c46b4b4已实现独立React Mock；报告记录build/lint/6项测试、8张Edge截图；新词10/10共30题、旧词10/10共14题2次未通过、异常恢复演示 |

原型源码 [controller.ts](../../../../prototypes/vocabulary-review-ui/src/mock/controller.ts) 已用组内 practices 和 last 组织轮转，模拟正式回执、题面及结算，适合参考前端状态和用例；内存会话刷新重置，24词为自编Mock，不是正式持久化、真实A1/FSRS、多端或音频翻译验证。用户视觉体验确认尚未记录。概要设计可以并行推进，若原型调整改变业务规则须先同步需求。原始V1.1系统设计排除复习，本模块为增量设计，不宣称原基线已冻结变更。

不新增拼写、义项级复习、困难词放弃、离线连续提交、每日强制配额、复杂历史中心、自动修复、个性化模型训练、自动跨词典迁移或AI判分。保留已确认产品规则；A1及FSRS参数按现行推荐作为工作默认，不重复开展专项研究。

## 2. 实际源码调查

[原V1.1系统技术设计](../Readict-V1.1-系统技术设计.md) 第3、6章采用模块化单体、业务包内 api/application/domain/infrastructure 分层。当前正式应用尚无review包、复习数据表或复习路由。

| 源码证据 | 实际实现及影响 |
| --- | --- |
| [pom.xml](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/pom.xml) | Java21、Spring Boot4.1.2、MP3.5.18 Boot4 Starter、MVC/Security/Session JDBC/Flyway MySQL、mysql-it；复习加入同一Maven工程 |
| [application.yml](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/resources/application.yml)、[PersistenceConfiguration](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/shared/config/PersistenceConfiguration.java) | Hikari最大10连接、READ_COMMITTED、Mapper XML、STATEMENT本地缓存、二级缓存关闭；MapperScan为com.readict.*.infrastructure.persistence.mapper；短事务、沿用既有基础设施 |
| [ReadictPrincipal](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/identity/domain/ReadictPrincipal.java)、[SecurityConfiguration](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/shared/config/SecurityConfiguration.java) | UUID用户身份/authVersion、Cookie会话、CSRF、精确授权路径；从认证主体取用户，不接收任意客户端userId |
| [FavoriteController](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/favorites/api/FavoriteController.java)、[FavoriteService](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/favorites/application/FavoriteService.java) | 收藏用UUID、请求哈希及回执；保存事务先锁book再锁favorite，只有新收藏追加原句；删除锁收藏、物理删除并标记回执；须增加同步复习生命周期协作 |
| [FavoriteRepository](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/favorites/infrastructure/persistence/FavoriteRepository.java)、[V9](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/resources/db/migration/V9__favorites.sql)、[V10](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/resources/db/migration/V10__favorite_word_examples.sql) | user_favorite_word唯一(user_id,lemma_key)，例句随收藏级联删除；V10去掉原书定位及书籍FK，保留原句、范围及书名；历史复习不能随收藏级联清空 |
| [FavoriteQueries](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/favorites/application/FavoriteQueries.java)、[FavoriteLexicalView](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/favorites/application/FavoriteLexicalView.java) | 列表有限义项、详情可取完整组；当前视图按可信身份查找，异常回退旧snapshot，标记dictionaryChanged；展示资格不等于评分资格 |
| [DictionaryProvider](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/lexical/core/DictionaryProvider.java)、[LocalDictionaryProvider](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/lexical/core/LocalDictionaryProvider.java) | 返回DatasetRef、regions、身份与匹配证据；datasetId+query有界缓存，义项按providerOrder，异常区分；复习需严格材料及批量候选读取 |
| [DictionaryMapper.xml](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/resources/mapper/lexical/DictionaryMapper.xml)、[V12](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/resources/db/migration/V12__oald10_dictionary_relations.sql) | entry/sense/form已入库，活动槽有version及lockActive/activate；NAVIGATION不能确认为身份；索引和题目以资料代次隔离 |
| [SettingsService](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/settings/application/SettingsService.java)、[IdentityRepository](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/identity/infrastructure/persistence/IdentityRepository.java) | 已有用户锁、设置版本和请求去重；阅读设置没有学习时区/自动发音语义，复习配置独立 |
| [FavoritePronunciationService](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/favorites/application/FavoritePronunciationService.java)、[TranslationService](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/translation/application/TranslationService.java) | 复用现有发音和主动翻译能力；辅助请求不属于正式练习事务，不自动翻译或持久化新原句 |

当前迁移源码到V12，不代表运行库已迁移。实际词典依据OALD10/R03而非旧文档中的COL。未启动正式应用、未连接运行数据库、未执行Maven或浏览器测试；原型验收是仓库已有报告而非本轮重跑。

三个必须解决的接入缺口：

1. FavoriteService.delete 当前只维护收藏和回执，必须同事务停止复习及调整相关组，而不是提交后异步通知。
2. FavoriteLexicalView 对RuntimeException回退快照，不能原样用于复习评分。需要独立可信材料边界，区分明确单词阻断和临时/整体错误。
3. 正式应用无冻结题目、暂定揭晓、正式提交、核对回执协议。必须服务端掌握正确答案与提交资格，不能由前端宣称选择题正确。

## 3. 系统架构及模块边界

### 3.1 总体架构

~~~mermaid
flowchart TB
    UI[React review feature] --> API[Spring MVC Security Session]
    API --> APP[review 应用服务]
    APP --> DOMAIN[学习状态 组内调度 题目规则]
    APP --> FAVORITE[收藏公开读边界]
    APP --> LEX[lexical 严格材料与候选查询]
    APP --> FSRS[Java-FSRS 本地适配]
    APP --> REPO[review 持久层]
    FAVORITE --> DB[(同一 MySQL)]
    LEX --> DB
    REPO --> DB
    UI --> AUX[既有发音与主动翻译接口]
~~~

继续单后端、单前端、同一MySQL。A1索引为JVM内可重建只读材料，FSRS为本地库；数据库是权威事实来源。不需要Redis、MQ、独立Python服务、分库分表或定时扫描所有用户创建任务。到期是查询事实，进入学习时按需物化唯一任务。即使未来多实例，也不依靠JVM锁保证业务正确。

### 3.2 六项核心职责

| 能力 | 负责 | 不负责 |
| --- | --- | --- |
| 任务管理 | 待办、唯一首次/到期任务、建组、恢复、资格 | 判分或长期算法 |
| 学习状态 | 新词/旧词阶段转换、首次评价、完成判断 | 下一词选择、数据库锁 |
| 组内调度 | 固定成员、两题间隔、队列、暂缓、终态 | 改变学习规则、FSRS |
| 题目及材料 | 可信身份、完整义项、A1、冻结实例、揭晓判分 | 直接增加完成数 |
| 长期记忆 | 原生FSRS状态、实际due、算法参数版本 | 短期轮转、题型 |
| 记录及统计 | 正式事件、完成事实、回执、固定结算、首页查询 | 修改历史、重新运行FSRS |

六项是同一业务包的逻辑职责，不是六个微服务或Maven模块。Application组织用例和事务，纯领域规则不依赖HTTP、数据库或前端。可分HomeQueryService、SessionApplicationService、ExerciseApplicationService及LifecycleCoordinator；类名待详设，不创建每个动作一个接口/工厂的过度抽象。一个正式提交事务掌握完整编排，不由各职责独立提交。

~~~text
backend/src/main/java/com/readict/review/
  api/
  application/
  domain/
    learning/
    scheduling/
    question/
    memory/
  infrastructure/
    persistence/mapper/
    lexical/
    fsrs/
backend/src/main/resources/mapper/review/
frontend/src/features/review/
  pages/
  components/
  model/
~~~

跨模块经公开应用查询/协作边界，禁止Controller直接读取其他模块内部Mapper。确有必要的同库JOIN可归属明确查询边界，不为实现隔离增加远程调用。Flyway增量迁移，不改V9/V10/V12历史迁移。

## 4. 核心领域模型

### 4.1 对象与业务事实

| 对象 | 身份/生命周期 | 保存事实 |
| --- | --- | --- |
| Favorite（既有） | userId+favoriteId；重收藏新UUID | lemma、可信身份证据、原句、收藏时间 |
| LearningProfile | 每收藏一个持久化学习生命周期标记 | 首次完成事实，与长期计划存在性分开 |
| LearningTask | 首次任务或某计划代次的到期任务 | 当前阶段、首评及时间、终态、计划代次 |
| StudyGroup | 独立组ID、用户及类型 | 原始成员、活动/暂停/终态、正式练习顺序 |
| GroupMember | groupId+taskId | 等待顺序、上次组内提交位置、有效成员状态 |
| ExerciseInstance | 组、任务、阶段、练习ID、资料代次 | 固定题面与正确身份、作答资格、暂定反馈 |
| ExerciseEvent | 一个有效练习最多一次正式事件 | 结果、阶段、真实时间、组身份、回执依据 |
| CompletionEvent | 一个任务最多一次真实完成 | 新/旧类型、完成时间、学习日、长期更新关联 |
| MemoryState / ReviewPlan | 每有效收藏一个当前长期状态及计划代次 | D/S、模型状态、原生due、lastReview、实际due、参数版本 |
| GroupSettlement | 每组一个固定终态结果 | N/R/C/P/E/B、成员结算结果、结束类型和时间 |
| ReviewPreferences | 用户级配置 | 自动发音、待确认的学习时区来源 |

除了Favorite均由review负责；对象不等于表。建议MemoryState/ReviewPlan合并为同一持久化聚合；CompletionEvent可以合并入正式事件的完成事实，须能唯一约束及按日期查询；终态快照可在组记录保存；回执可与正式事件组合，不照搬收藏24小时回执期限。不为完整事件溯源额外建多套状态。

已有收藏可惰性初始化首次任务，不预建计划。必须可靠区别从未学习与已完成后状态损坏：有首次完成事实却缺长期状态，是异常旧词，绝不能因“没有FSRS行”重新变成新词。使用耐久完成标记与正式完成事实核对；不自动清空现有收藏或伪造历史。生命周期记录的确切存储待06。

### 4.2 概念关系

~~~mermaid
erDiagram
    FAVORITE ||--o| LEARNING_PROFILE : owns
    FAVORITE ||--o{ LEARNING_TASK : identifies
    FAVORITE ||--o| MEMORY_PLAN : owns
    STUDY_GROUP ||--|{ GROUP_MEMBER : contains
    LEARNING_TASK ||--o{ GROUP_MEMBER : participates
    GROUP_MEMBER ||--o{ EXERCISE_INSTANCE : prepares
    EXERCISE_INSTANCE ||--o| EXERCISE_EVENT : confirms
    LEARNING_TASK ||--o| COMPLETION_EVENT : completes
    COMPLETION_EVENT ||--|| MEMORY_UPDATE_FACT : applies
    STUDY_GROUP ||--o| GROUP_SETTLEMENT : freezes
~~~

同一任务可在多个历史组出现，但最多占用一个活动组；阶段属于任务而不是成员。暂停新词组中已完成A，同时A到期进入独立旧词组，是两种任务的合法关系。取消收藏统一处理两个组。历史Favorite身份不代表有活动收藏FK或私人资料访问权限，不能对所有review历史使用ON DELETE CASCADE。

## 5. 核心业务流程

### 5.1 首页和建组

新词数来自有效未首次完成收藏，旧词数来自已确认到期且未完成的唯一义务；含活动及暂缓任务。到期未知另提示，资格待核对不是假零。首页不必逐词加载完整词义或运行A1。计数不依赖任务是否已物化。

~~~mermaid
flowchart TD
    A[开始或继续某类型] --> B{存在活动组}
    B -->|有| C[恢复原组]
    B -->|无| D[按收藏时间或实际due筛选]
    D --> E[有界材料与计划资格核验]
    E --> F[短事务再核对身份 版本 组占用]
    F --> G{合法成员且无活动组}
    G -->|是| H[取得原任务或创建唯一任务 固定最多10词]
    G -->|否| I[恢复竞争产生的组或返回真实异常]
    C --> J[准备当前题]
    H --> J
~~~

新词稳定排序created_at/favoriteId；旧词actualDue/稳定身份。先分页读取候选，事务外准备资格，再短事务重检；不可持锁扫描全词典。已暂缓任务主动开始/重试时有限核验，恢复者按原排序。候选扫描预算与分页公平性详设；未核验完不是“无词”。首次任务唯一身份为favoriteId；旧词为favoriteId+计划代次，不按日期/组/请求生成重复任务。计划更新才推进代次。暂停/跨组用原任务，已完成任务再次到期进入后续同类型组。

### 5.2 学习状态转换

~~~mermaid
stateDiagram-v2
    [*] --> N1
    N1 --> N2: 通过
    N1 --> N1: 未通过
    N2 --> N3: 通过
    N2 --> N1: 未通过
    N3 --> Done: 通过
    N3 --> N1: 未通过
    Done --> [*]
~~~

N1选择、N2单条语境、N3自主。替代题保留原业务阶段；任一未通过重置0/3，不删除历史练习。

~~~mermaid
stateDiagram-v2
    [*] --> FirstRecall
    FirstRecall --> Done: Good
    FirstRecall --> ReinforceChoice: Again
    ReinforceChoice --> ReinforceRecall: 通过
    ReinforceChoice --> ReinforceChoice: 未通过
    ReinforceRecall --> Done: 通过 原Again
    ReinforceRecall --> ReinforceChoice: 未通过
    Done --> [*]
~~~

旧词首次失败冻结Again及正式发生时间；强化成功最终完成，不覆盖首评。暂缓是资格、暂停是组状态，不以单一枚举覆盖阶段。建议纯状态转换函数输入当前确认阶段和有效结果，输出下一状态、是否完成及首评变化；不在其中直接操作数据库、队列或库。02详设明确非法转换及恢复。

### 5.3 组内调度

最多10词，建议持久化等待顺序及成员上次正式练习的组内序号，运行时按等待序号扫描最多10个成员。设组正式提交数为P，某成员上次提交序号为last，则其下一次展示前 P-last 为其他词正式练习数（该词尚未再次提交）。首次出现没有last，不受间隔限制。先找最靠前、首次出现或满足两题间隔的可练词；没有合格者但仍有可练词则按组尾规则取队首缩短。失败或未完成通过回队尾，完成退出待练。不能为凑间隔添加组外词。

例：A、B、C依次提交后P=3，A.last=1，间隔2可出现；停在答案页或刷新不增加P。当前题准备不改变正式计数；重复请求不移动队列。同组恢复保留间隔，跨组保留任务阶段但新组按首次出现。已确认不可练词暂停出题，恢复按原轮转规则；仅余确认阻断则部分/异常结束。具体顺序、当前实例占用和尾部轨迹见03。

### 5.4 材料与A1题面

~~~mermaid
flowchart TD
    A[当前阶段] --> B[严格材料查询]
    B --> C{可信身份和完整词义}
    C -->|确认阻断| X[暂缓原任务]
    C -->|临时或未知| Y[核对或重试]
    C -->|可靠| D{需要选择题}
    D -->|是| E[A1有界生成及规则检查]
    E -->|生成成功| F[冻结四项与正确身份]
    E -->|合规降级| G[原阶段自主回忆]
    D -->|否| H[单条原句或自主回忆]
    F --> I[短事务核对任务与资料代次 发布]
    G --> I
    H --> I
~~~

lexical负责当前数据集、可信原型和完整原生义项/关系及批量候选，review负责学习资格、A1组合及判分。FavoriteLexicalView的snapshot仅展示，不作为评分依据；词典版本变化须有可信身份依据，不按同名字符串自动迁移。

推荐同JVM构建按数据集与规则版本隔离的可重建只读索引，组织lemma、POS锚点/通用池、完整义项冲突键及可信词形关系。A1按FRS-RV-04采用40 Unicode码点、完整组原序、全部合法义项排除、可信身份和两阶段有界搜索（同一排列前100，放宽后前200，最多200不同候选、300次访问）。不逐题复制整池、SQL全表随机排序或N+1查询，不做LLM语义判分。索引内存和冷加载需真实数据测量；若全量内存不合适可换紧凑索引或数据库有界候选，不必加服务。实验平均39.54ms/P95 87.60ms为离线值，不是HTTP SLA。

准备在正式提交事务外，产物携带组/任务/阶段/资料代次，短事务再校验发布。并发生成只能选一个有效实例，刷新不改变已发布选项。现有活动槽有version和锁，详设明确与词典激活、判分的短时核验/必要锁，不能只在生成前查一次或靠缓存TTL。冻结正确身份、来源、顺序；题面DTO不提前返回正确项或候选词头。旧题失效同阶段重准备；缺可靠词义才阻断，缺音频/原句/合规四选一正常降级。

### 5.5 揭晓、纠错与正式提交

推荐服务器保存轻量暂定作答和版本/资格，揭晓不增加正式事件。选择题提交固定选项ID由服务器判分，不接受前端pass作为正确性。自评认识/不认识，主动看释义为未通过；认识后允许记错了，不允许未通过改成通过。答案页可以展示真实词义及例句，题面不得泄露。退出确认未提交可以重新作答，须废弃旧作答资格（复用题面不复用已作废资格）；提交未知先核对。

~~~mermaid
sequenceDiagram
    participant UI as 学习页
    participant Q as 题目服务
    participant S as 正式提交服务
    participant DB as MySQL
    UI->>Q: 当前题面
    Q-->>UI: 无正确项的题面
    UI->>Q: 选择或自评
    Q->>DB: 核对资格 保存暂定反馈
    Q-->>UI: 答案与作答身份
    UI->>S: 下一词
    S->>DB: 正式事件及状态更新 同事务
    DB-->>S: 确认成功
    S-->>UI: 原结果与进度/终态
    UI->>Q: 准备下一题
    Q-->>UI: 新题或独立异常
~~~

接口可合并返回后续题目，但必须独立确认当前提交，后题失败不回滚、不重交上一题。暂定保存、纠错、恢复与提交竞争细则在07决定。无需防作弊计时或增加失败惩罚。

### 5.6 长期计划

~~~mermaid
flowchart LR
    A[任务最终完成] --> B[首次评价及时间]
    B --> C[原记忆状态和参数版本]
    C --> D[Java-FSRS适配]
    D --> E[原生状态及due]
    E --> F[业务实际due策略]
    F --> G[与完成事件同事务保存]
~~~

依赖io.github.open-spaced-repetition:fsrs:1.0.0，封装库的Card/Scheduler/Jackson类型，不作为业务REST/持久化协议。应用UUID不转为碰撞的库int业务主键。保存可重建状态、D/S、step/lastReview、原生due、实际due及算法参数版本。显式使用实验配置：21参数、目标0.90、原生间隔最大365天、关闭内置学习/重学步骤和fuzzing。

| 场景 | 模型评价及实际due |
| --- | --- |
| 首次学习完成 | Good初始化；min(rawDue,completedAt+24h)，实测默认3天原生→实际1天 |
| 旧词首次认识 | Good；原生建议 |
| 旧词首次失败 | 固定Again及真实首次时间，未完成时不更新 |
| 遗忘强化最终成功 | 以原Again时间计算，max(rawDue,completedAt+24h) |

原生due与实际due分离，不伪造lastReview、不额外输入Good。方案C长暂停存在未建模强化导致后续间隔可能偏长的已知近似；365天上限只约束原生间隔。按FRS-RV-06保留风险，实验不是实际保持率证明。仅最终完成时有效更新一次；回滚可重算，已确认重试不重算。本地有限计算推荐在短事务内进行，详设确认成本，不等待网络或词典扫描。

## 6. 持久化与事务总体设计

### 6.1 权威事实与派生信息

- 权威数据：有效收藏、任务/阶段、组/成员、当前冻结实例/资格、正式事件及回执、完成、长期计划、固定终态。必须可跨重启恢复。
- 派生查询：待办、今日完成、活动组C/V、P/E/B；优先按事实查询，组小无需额外计数系统，若冗余则同事务更新。不能用客户端练习次数推算。
- 固定历史：组终态计数及成员结果不因取消、刷新、恢复而重算；保留最小事件及必要标识，不为历史复制完整私人原句/译文。
- 临时可重建：候选索引、未发布生成草稿、页面展开及辅助状态。缓存不得成为正式状态唯一依据。

沿用UUID/BINARY(16)、UTC Instant/DATETIME(3)、Flyway和XML。历史引用与收藏物理删除冲突需在06处理；取消立即停止有效计划和资料访问，不因历史回执恢复旧材料。物理保留期限、账号删除政策另行确认。

### 6.2 同用户写入协调（推荐，而非已实施）

| 方案 | 取舍 |
| --- | --- |
| 分别锁任务/组/收藏 | 可提高同用户并行，但建组无现存行、跨组取消与终态锁图复杂，首版不选 |
| JVM锁或Redis锁 | 跨实例JVM无效，Redis额外依赖及提交协调，不选 |
| MySQL单用户短事务协调点 | 同一用户相关写有序，不同用户并行，推荐 |

推荐复习专用每用户协调行（可合并进必要的复习用户状态/偏好记录，不必单独建表）；唯一userId，处理首次并发创建。复用app_user锁可少一表，但现有身份/设置已经使用它，FavoriteService.save当前先锁book再锁favorite，直接复用可能改变锁顺序。详设比较并审查后决定，不声称已证明无死锁。

组创建、题目发布、揭晓/作废、正式提交、暂缓恢复及相关收藏生命周期变更采用同一协调协议；普通查询不加写锁，不把用户思考、词典索引构建、网络或其他用户的阅读业务纳入串行区。建议收藏新建及取消在事务开始、锁书籍/收藏前取得同一协调点；已确认回执只读重放不写。详设核对现有书籍删除/导入、外键、认证及词典激活锁顺序，明确死锁/超时回滚与安全重试。

取消必须在同一DataSource/事务内处理：核对有效收藏→停用原计划和任务→调整所有受影响活动组并确认必要终态→删除收藏/例句、更新既有回执→共同提交。新建不要求预建FSRS。推荐favorites定义小型同步生命周期协作契约、review实现；review读取收藏通过独立查询/锁边界而不依赖FavoriteService写服务，避免Spring构造循环。可在装配层统一协调；不引入异步事件总线、REQUIRES_NEW或先删后补偿。实际锁及表约束留06/07。

### 6.3 正式提交原子边界

~~~mermaid
flowchart TD
    A[认证与请求身份] --> B[短事务 获取协调点]
    B --> C{已有正式回执}
    C -->|匹配| D[历史确认与最新状态]
    C -->|冲突| E[拒绝覆盖]
    C -->|无| F[检查有效收藏 组 任务 作答资格 资料]
    F --> G[状态转换及正式事件]
    G --> H{最终完成}
    H -->|是| I[本地FSRS 完成事件 新计划]
    H -->|否| J[更新阶段及队列]
    I --> J
    J --> K[确认必要组终态]
    K --> L[正式回执 共同提交]
    L --> M[独立准备后续题面]
~~~

先认证/归属，再核对历史确认，最后才对新事件检查当前阶段、版本及时间。旧已确认事件迟到不当成新的非法时间请求；相同ID不同内容冲突，多个ID也不能使同一练习正式两次。已失效作答资格不能迟到生效。回执要区分原事件确认与最新组状态，不返回已删除材料；不机械套用收藏24小时期限。

最后一道练习、任务完成、长期事件/计划、队列退出、必要固定结算必须共同确认；保存失败回滚，保留此前确认事实。非最终题只推进本次事件与阶段/队列。组结束在触发事件生效时固定，不依赖结算展示，暂停组因取消结束也一样。已提交成功但下一题/结算加载失败时只重试读取，不回滚。未知提交核对原事件，不能新请求绕过。

### 6.4 时间、异常和统计

UTC Instant和注入Clock沿用现有基础设施。首次评价、完成时间、原生due、实际due及学习日归属分别保存。04:00学习日仅统计，FSRS精确到期不提前。已确认事件时间固定，未成功尝试不制造正式时间。

现有设置没有学习时区。候选为首次获取有效浏览器IANA ZoneId后服务器验证、按用户存储；换时区只影响未来完成，不重算历史；是否固定/跟随、夏令时规则待确认。不使用服务器本地时区或硬编码UTC+8。特别是事务跨04:00：事务内Clock采样不一定等于数据库commit时刻；07必须明确有效业务确认时间如何实现并满足需求（必要时评审该口径），不能仅以点击或响应时刻计数。本轮不声称解决这一边界。

取消覆盖所有受影响活动组，待办仅扣真实未完成义务一次，历史完成与固定终态不回退。已确认单词级材料或必要长期状态阻断暂缓，保留最后确认阶段、首次评价及到期义务；末次未成功不计数，旧提交资格作废，恢复按原任务。临时/整体故障和未知先核对，不批量暂缓。到期义务未知不造任务。STAT-01～10沿用，资格互斥、同一任务异常原因去重，首页重新获取可靠快照，不新增实时推送。

## 7. 前端与API职责

沿用React/TypeScript、既有AppLayout/RouteGuard。首页主导航、专注学习页及结算；新增精确授权路径及安全回跳，前端按当前认证用户隔离题面。原型控制器是UI流程参考，不直接搬为生产客户端权威状态机。前端持有当前题面/反馈、处理中/未知、服务端快照，不能自行判选择题、生成A1、运行FSRS或用localStorage保存权威进度。

| 能力 | 边界 |
| --- | --- |
| 首页查询 | 真实待办、今日、活动组及异常 |
| 开始/继续/恢复 | 获取活动组或创建合法新组 |
| 当前题准备 | 固定合法题面，无正确项 |
| 作答揭晓及纠错 | 服务端暂定反馈，不推进 |
| 正式提交及核对 | 唯一事件、资格、历史确认及最新状态 |
| 下一题准备 | 独立可重试，不影响此前已确认结果 |
| 结算 | 固定终态与当前允许访问的材料 |
| 复习偏好 | 自动发音及经确认的时区 |
| 辅助能力 | 现有发音与翻译，不在练习事务内 |

API具体数量、路由、DTO、状态版本、错误码及CSRF授权留07。作答前不挂载原句译文/释义组件，晚到音频翻译回调绑定当前题/账号，用户切换不串数据。无需新增后台轮询、全局快捷键或WebSocket。

## 8. 质量、验收与风险

| 能力 | 必要验证 |
| --- | --- |
| 状态及调度 | 三阶段/首评固定、两题间隔、组尾、暂缓跨组、固定当前实例 |
| A1 | 真实入库OALD10旧100/新1000回归，自动结构100%/错误0/覆盖≥80%，报告相对87%/94.4%变化；未评价语义 |
| FSRS | 正式依赖启动、真实库重放、固定配置、字段重建、首日及方案C，重复请求不重复更新 |
| MySQL | 并发建组/同题提交、跨组取消竞争、最后一次完成原子性、丢响应/回滚、较早请求迟到及旧作答失效 |
| 统计时间 | STAT-01～10、04:00、时区、未知到期、固定历史、过期首页 |
| 接入安全 | 所有权/会话/CSRF、收藏原功能、删书保留例句、真实UI及辅助服务 |
| 性能 | 有界候选、真实索引内存及冷加载、HTTP冷暖、查询EXPLAIN及事务时长 |

复用[35项验收](../../../requirements/modules/vocabulary-review/acceptance.md)，不新增大规模重复测试；优先纯规则单测、真实词典/FSRS样本复用、少量真实mysql-it和前端核心链路。测试仅独立测试库，不迁移readict_dev或用户数据。日志沿用RequestIdFilter，记录操作、结果分类、耗时、降级原因和确认状态，不记录私人全文、token或密码。没有实际负载数据前不承诺HTTP SLA和内存指标。

主要风险：词典身份/索引代次、锁顺序与跨模块取消、正式提交时间及事务边界、历史删除与隐私、FSRS方案C近似及真实学习效果。原型报告通过不等于生产并发、持久化或真实设备已验收。当前没有执行正式应用测试或修改代码。

## 9. 概要设计决策记录

| ID | 推荐 | 原因 |
| --- | --- | --- |
| SAD-01 | 模块化单体、同一MySQL | 继承架构及原子事务 |
| SAD-02 | 任务/组/练习身份独立 | 跨组恢复及唯一正式事件 |
| SAD-03 | 到期查询与惰性物化 | 无每日批量任务或逾期重复 |
| SAD-04 | 严格材料边界、版本化本地索引 | 展示快照不等于可靠答案 |
| SAD-05 | FSRS适配、原生与实际due分离 | 保留模型真实时间 |
| SAD-06 | 单用户数据库短事务协调点 | 降低跨组及建组竞争复杂度 |
| SAD-07 | 服务端冻结题面、暂定与正式分离 | 判分及恢复稳定 |
| SAD-08 | 当前状态+最小正式事实+固定终态 | 无事件溯源、异步计数系统 |
| SAD-09 | 同步收藏生命周期协作 | 停止计划、跨组调整及历史保留 |
| SAD-10 | UI展示确认快照、复用辅助服务 | 不让客户端成为权威事实源 |

以上是概要推荐，尚未批准正式ADR或产品参数冻结；后续推翻需说明理由及影响。

## 10. 详细设计安排

| 阶段 | 待解决的关键问题 | 交付 |
| --- | --- | --- |
| 02 学习任务与状态 | 首次/到期唯一身份、已有收藏初始化、合法阶段、跨组/取消、损坏识别 | 领域对象、转换表及不变量 |
| 03 组内调度 | 持久化等待序号、P-last、当前题占用、恢复与终态 | 伪码、轨迹及边界 |
| 04 材料及题目 | 实际词典Schema、完整义项、身份、索引/抽样、版本、冻结与判分 | 材料与生成契约 |
| 05 长期计划 | 真实FSRS适配、状态重建、参数版本、时间及故障 | 适配器与时间规则 |
| 06 数据模型 | 对象合并、唯一约束、索引、历史及FK、协调行、迁移及保留期限 | ER、DDL草案及查询 |
| 07 API与一致性 | 端到端协议、锁顺序、回执、终态、时间归属及权限 | API/时序/事务契约 |
| 08 实施计划 | 依赖拆分、正式验证、UI接入和验收 | Agent任务及退出条件 |

建议先02再03，04/05可分别细化，最后统一表与接口，避免各自先建表。锁顺序与正式时间归属、可信迁移、历史最小保留、正式依赖启动及真实事务必须在实施前解决相应门槛。原型用户视觉确认和正式需求基线批准仍需收口。本概要不授权修改应用或数据库。
