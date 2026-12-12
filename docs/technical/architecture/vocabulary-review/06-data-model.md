# 单词复习：统一数据模型详细设计

版本：RV-DD-06 0.2｜2026-12-12｜状态：设计草案，待07一致性评审与真实MySQL验证；未实施。

[技术导读](README.md) · [01概要](01-system-design.md) · [02任务](02-learning-task-and-state.md) · [03调度](03-group-scheduling.md) · [04材料](04-question-generation.md) · [05长期计划](05-long-term-scheduling.md) · [完整DDL草案](06-schema-draft.sql)

0.2修订：按[07 API与一致性](07-api-and-consistency.md)核对FRS-RV-04，自动发音默认由false修正为true；其余九表结构不变。

## 1. 目标、约束和源码依据

本阶段从前五阶段的领域对象出发，确定物理存储、数据库约束、查询与迁移。目标是用尽可能少的权威状态满足跨重启恢复、唯一任务、组内轮转、长期计划、幂等与取消竞争。不是为每个Java类建一张表，也不是现在运行迁移。

设计基线 readict-design 37a95ef，实际应用 main 仍为 [8bf7854](https://github.com/fcj0633/readict-app/commit/8bf7854e4a78aac08d252bbf702286301216c726)。已核对下列真实源码：

| 文件 | 现有事实及影响 |
| --- | --- |
| [V2 用户与设置](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/resources/db/migration/V2__identity_and_settings.sql) | app_user UUID BINARY(16)，user_settings存阅读配置、版本及最近请求；复习配置不改阅读设置 |
| [V9 收藏](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/resources/db/migration/V9__favorites.sql) | user_favorite_word按(user_id,lemma_key)唯一，已存在(user_id,created_at,id)索引；例句级联删除；mutation_receipt有expires_at |
| [V10 收藏例句](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/resources/db/migration/V10__favorite_word_examples.sql) | 解除书籍/章节FK，保留例句、范围、书名快照；删除书籍不应删除复习身份 |
| [V5词典](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/resources/db/migration/V5__dictionary_foundation.sql)、[V12](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/resources/db/migration/V12__oald10_dictionary_relations.sql) | dictionary_active单槽及version；固定dataset下entry/sense/form；不重复建词典表 |
| [FavoriteService](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/favorites/application/FavoriteService.java)、[FavoriteMapper.xml](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/resources/mapper/favorites/FavoriteMapper.xml) | save事务先锁book再锁lemma，新UUID仅在首次创建，例句只在新收藏时插入；delete锁收藏、物理删除并标记旧回执；收藏回执24h |
| [ImportService](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/library/application/ImportService.java)、[DictionaryImporter](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/lexical/core/DictionaryImporter.java) | 书籍删除先锁book并标记DELETING；词典activate锁active再锁dataset；07须统一锁顺序 |
| [SettingsService](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/settings/application/SettingsService.java) | 设置写入先锁app_user再锁settings；不直接扩大这一锁的责任 |
| [application.yml](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/resources/application.yml) | Hikari READ_COMMITTED、Flyway validate-on-migrate、禁clean；MyBatis XML/类型处理器，禁二级缓存、STATEMENT本地缓存 |
| [UUID处理器](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/shared/persistence/typehandler/UuidBinaryTypeHandler.java)、[UTC处理器](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/shared/persistence/typehandler/UtcInstantTypeHandler.java) | 既有16字节UUID编码及Calendar UTC的Instant读写；复用而非创建第二套编码 |

当前迁移最高V12。建议正式设计批准后新增下一未占用Flyway版本，而非修改V1～V12。本轮仅设计仓库文档及SQL草案，不在应用中创建迁移文件。真实MySQL版本/执行计划/DDL执行与负载未实测。

## 2. 数据聚合选择：九张新增表

| 表 | 权威职责 | 生命周期 |
| --- | --- | --- |
| review_user_state | 每用户协调行、复习偏好及全局变更版本 | 账号级 |
| review_profile | 收藏学习身份、首次完成标记、失效墓碑 | 收藏生命周期及必要历史 |
| review_task | 一次首次或到期义务；阶段、首评、资格和终态 | 任务级，跨组 |
| review_plan | 当前FSRS状态及实际到期 | 每有效已学习收藏一行 |
| review_group | 固定组、序号高水位、当前占用及结算 | 组级 |
| review_group_member | 固定成员、独立等待顺序、组内间隔与占用 | 组-任务关系 |
| review_exercise | 题面实例、暂定反馈和作答版本；结题后只留身份元数据 | 练习级 |
| review_event | 不可变正式练习事实；最终题额外保存完成及模型结果 | 事件级 |
| review_receipt | 请求指纹与最小确认结果 | 幂等历史 |

不再单独建MemoryState、ReviewPlan两表（同一聚合）；不单独建CompletionEvent、LongTermEvent两表（它们是最后一条正式练习的附加事实）；不单独建GroupSettlement（固定JSON保存在组）；不单独建FIFO队列、候选索引表、今日计数表、待办表、统计缓存表或FSRS配置表。候选词索引由04的JVM不可变索引承担；固定配置随代码版本管理。资格及阻断原因集合放task，确认阻断但尚未物化的可靠义务先创建唯一任务，无可靠义务的计划异常由查询判断，不制造task。

选择独立receipt而非仅在正式事件存requestId：揭晓、纠错、重开作答、建组、暂停等不是正式练习事件，却同样可能重试；不能为幂等而虚增P。保留最小确认和哈希，不重复存完整响应或题面。

### 2.1 ER关系

~~~mermaid
erDiagram
    APP_USER ||--o| REVIEW_USER_STATE : coordinates
    APP_USER ||--o{ REVIEW_PROFILE : owns
    USER_FAVORITE_WORD |o..o| REVIEW_PROFILE : live_identity
    REVIEW_PROFILE ||--o{ REVIEW_TASK : obligations
    REVIEW_PROFILE ||--o| REVIEW_PLAN : current
    APP_USER ||--o{ REVIEW_GROUP : owns
    REVIEW_GROUP ||--|{ REVIEW_GROUP_MEMBER : fixed_members
    REVIEW_TASK ||--o{ REVIEW_GROUP_MEMBER : across_groups
    REVIEW_GROUP_MEMBER ||--o{ REVIEW_EXERCISE : presents
    REVIEW_EXERCISE ||--o| REVIEW_EVENT : formally_confirms
    APP_USER ||--o{ REVIEW_RECEIPT : confirms_requests
~~~

虚线live_identity是业务关联（没有物理FK），其余主要关系见DDL。receipt的历史事件/组/题目引用、profile首次完成指针、plan最近完成指针及group当前占用是应用核对的逻辑指针，不建立循环FK；历史清理策略须保留这些仍被引用的证据。task/组/成员/题目/事件采用复合归属FK防止不同用户或不同任务之间误关联。数据库FK不能替代API的归属校验。

### 2.2 为什么保留独立profile

当前favorite表物理删除，若从它级联删除任务和事件，今日完成会回退，旧组结算也无法恢复。相反若历史FK使用RESTRICT，收藏无法取消。因此profile作为一次收藏UUID的独立身份，保存NEW/LEARNED及revoked_at，不存lemma、词义、例句等内容；取消后保留最小墓碑直至政策允许清理。有效性需要同时满足真实收藏存在、同user、profile未失效；历史profile不是有效收藏。新UUID是全新对象，旧profile不会匹配。

不能只靠review_plan是否存在判断新旧：LEARNED而缺计划是系统异常。甚至profile缺失也不能直接COALESCE为NEW。正常初始化由明确迁移/新收藏事务保证，异常时核对而非静默补建。

## 3. 基础类型、约束及版本语义

- 所有业务UUID使用BINARY(16)及已有UuidBinaryTypeHandler；外部JSON仍UUID字符串。不使用UUID_TO_BIN交换字节次序。
- 时间使用UTC DATETIME(3)、Instant及已有UtcInstantTypeHandler；按05统一毫秒，禁止数据库默认NOW覆盖业务时刻。学习日使用DATE，ZoneId保存IANA字符串。
- 版本、代次、正式序号及等待序号使用有符号BIGINT，与Java long一致，递增前检查溢出；10词位置/原始规模可TINYINT。S/D用DOUBLE并在Java校验有限值、范围，验证MySQL往返及后续模型输出。
- 枚举使用ASCII二进制比较VARCHAR加CHECK，避免数据库ENUM升级绑定；所有布尔值检查0/1。JSON只用于有界集合、题面/结算/回执及最小模型快照，不把可查询主键、时间、状态塞入大JSON。
- MySQL UNIQUE允许多NULL：以可空生成列约束“仅活动行唯一”。INITIAL任务用非空代次0，避免NULL绕过唯一键。所有CHECK涉及可空值显式核对IS NULL/IS NOT NULL；SQL三值逻辑不能当作Java布尔。
- 真实MySQL 8.x执行版本需确认支持CHECK及生成列索引。草案使用InnoDB，与现有DDL一致；不宣称已经执行或通过语法测试。

| 版本 | 变化原因 | 不可替代为 |
| --- | --- | --- |
| user_state.version | 每次影响复习权威快照的确认写入递增 | requestId、时间戳 |
| profile/task/plan/group.revision | 所属聚合变化或可信修复；CAS及事务外准备核验 | 计划代次 |
| plan.generation | 仅一次有效完成生成下一代 | revision、日期 |
| group.slot_revision | 当前占用生命周期每次选择/释放/作废/新占用单调推进 | groupSeq |
| exercise.attempt_revision | 原题明确重新开放作答 | answerRevision |
| exercise.answer_revision | 暂定反馈变化（揭晓/纠错）；新attempt可归零，必须与attempt一起比较 | 正式练习次数 |

版本既不是锁的替代品，也不是直接用于UI显示的统计数据。07确定哪些无效操作不增加版本及协议返回格式。

## 4. 数据库协调行与并发写入

推荐review_user_state同时承担复习偏好和每用户协调点，不复用app_user锁，避免普通阅读设置和复习全部串行。首次协调行不存在时短事务内幂等插入，随后按PK SELECT ... FOR UPDATE；不使用“先查无行再假定独占”的逻辑，也不将普通GET变成写入。新收藏保存与取消必须在同一事务最先进入此协议；书籍删除不影响已独立例句与收藏身份。账号停用/未来账号删除、app_user FK及词典active锁仍需要07完整审查。

~~~sql
-- 候选，使用已认证用户及同一个业务事务。
INSERT INTO review_user_state(user_id,created_at,updated_at)
VALUES (:user,:now,:now)
ON DUPLICATE KEY UPDATE user_id=user_id;
SELECT * FROM review_user_state WHERE user_id=:user FOR UPDATE;
~~~

auto_audio默认true，依据FRS-RV-04已确认规则（07修正0.1偏差），zone_id初始NULL，学习时区经用户确认/校验后才允许完成归属。不会因为迁移为每个用户硬设UTC或服务器时区。有效写入在同事务更新version；纯查询、已确认回执重放不推进。此全局版本可支持首页及多端响应拒绝过期结果，但不能代替到期时间快照：没有写操作也可能到期或跨04:00，返回serverNow/learningDate仍必要。

## 5. 各表详细设计

完整SQL见[06-schema-draft.sql](06-schema-draft.sql)，以下说明字段取舍、关系和数据库不能独立保证的规则；不是重复罗列DDL。

### 5.1 review_user_state

PK user_id FK app_user，zone_id、auto_audio、version、created_at、updated_at。单行锁仅用于相关用户的复习/收藏生命周期写入；不能把用户思考、A1索引加载、远程翻译放锁内。读取时没有该行属于“尚未启用偏好”，不同于profile缺失；可由写入初始化，不能据此隐藏已有收藏。

### 5.2 review_profile

PK favorite_id，全局唯一收藏UUID；UNIQUE(user_id,favorite_id)供复合FK。lifecycle仅NEW/LEARNED，first_completed_at/event_id成对，revoked_at独立于首次完成。favorite_created_at复制原收藏创建时刻作为固定排序证据；有效收藏查询仍需真实favorite。revocation不改变LEARNED历史，不能从旧词重置NEW。profile/收藏存在性为应用跨表约束；禁止其他写入路径绕过生命周期协作。

### 5.3 review_task

- id为任务UUID，kind=INITIAL/DUE，plan_generation=0/正数，original_due_at在DUE物化时冻结。
- UNIQUE(favorite_id,plan_generation)同时约束首次唯一及每代到期唯一；open_favorite_id生成列保证同一收藏最多一项OPEN义务。
- phase保存最后已确认阶段N1～N3/O1～O3，终态单独status。COMPLETED保留最终阶段N3/O1/O3。first_rating/first_observed_at/first_event_id只用于旧词，O1失败后冻结AGAIN，后续O2/O3不覆盖。
- eligibility为UNCHECKED/READY/BLOCKED；block_reasons是去重原因码数组，eligibility_basis记录验证的dataset/activeVersion、profile/task/plan相关revision、材料来源摘要及验证规则版本（按需非全量），checked_at为验证时间。原因存在不代表始终有效：依据变化必须重核。临时或整体查询失败不写虚假BLOCKED；原已确认义务保留。
- completed_event_id/at与canceled_at互斥，应用核对指向的正式事件与本任务；不把任务状态直接当今日完成事实。删除历史前保护仍被引用的首评与完成证据。

示例：F1首次任务代次0完成；计划g1到期物化任务代次1；强化暂停和跨组仍使用该行；完成g1后生成g2才允许第二个DUE。此规则由唯一键加事务内代次验证共同保证。

### 5.4 review_plan

每LEARNED有效收藏一行，PK favorite_id。字段按05：generation、S/D、modelState/step/cardId、model/duePolicyVersion、lastReview/rawDue/actualDue、lastCompletionEventId、revision、updatedAt。无额外active标记：取消同事务删除当前plan，历史模型结果在完成事件中。当前计划有效性必须和profile/收藏/生成事件一致。

正常DUE完成使用条件UPDATE WHERE favorite_id=? AND user_id=? AND generation=? AND revision=?，同事务更新为下一代；受影响行数不是1则整次回滚核对。INITIAL严格INSERT，不使用upsert覆盖意外已有状态。修复同代次需要可信最近完成快照、有效收藏及正确任务证据，revision递增而generation不变。DDL只限制首版已验证REVIEW/step=null/cardId=1；模型变更另评审迁移。具体完整24小时、模型版本和实际due策略在Java校验。

### 5.5 review_group

kind统一为INITIAL/DUE，与任务同义；status ACTIVE/PAUSED/TERMINAL。active_kind生成列在非终态返回kind，在终态NULL；UNIQUE(user_id,active_kind)保证每用户每类型最多一个未终态组（暂停仍占名额），允许新词组和旧词组各一个。N固定1～10，practice_seq=P、error_count=E、wait_high_water分别存储；无需独立队列表。

currentSlot用slot_task_id、slot_exercise_id、slot_revision实现：无占用两者NULL；准备中task有值、exercise为空；题面发布两者有值。组内当前题不依赖GET随机挑选。应用核对成员归属、任务资格、同组live实例及slot_revision；不建立循环FK。终态outcome/ended_at/settlement_json同事务写入，slot清空，之后不可重新ACTIVE。固定快照schema v1:

~~~json
{
  "schemaVersion": 1,
  "N": 3, "R": 0, "C": 2, "P": 7, "E": 2, "B": 1,
  "members": [
    {"taskId":"UUID-A","position":1,"result":"DONE"},
    {"taskId":"UUID-B","position":2,"result":"BLOCKED"},
    {"taskId":"UUID-C","position":3,"result":"DONE"}
  ]
}
~~~

仅保存结算数字和成员身份/位置/结果，不保存词义、原句、译文、答案或书名。V=N-R、U=V-C计算得出。组终态COMPLETE/PARTIAL/SYSTEM_BLOCKED/INVALID依03；未知若影响判断则不固定终态。终态快照永不通过当前task重算（历史成员后来完成也不改变旧结算）。历史名称/释义仅在当前收藏有权限时按需读取。

### 5.6 review_group_member

PK(group_id,task_id)，组内favorite唯一、initial_position唯一，wait_order唯一；禁止新增到已建立组。复合FK校验user、group、task、favorite。holds_task是活动占用事实：活动/暂停组WAITING成员（包括BLOCKED）为1；完成、移除、组结束为0。生成active_task_id用于唯一约束，保证同一OPEN任务不会在两个活动组占用；未终态组中DONE成员不持有任务，新计划代次可进入另一类型组。

独立wait_order和last_practice_seq：前者是FIFO排序，后者用于P-last间隔。初始wait=position；正式重入、坏题确认作废重新入队、已阻断恢复时分配递增wait_high_water；只有正式事件更新last和P。原始成员行不删除。组结束原WAITING/BLOCKED成员释放holds_task但保留历史disposition；具体历史结果来自settlement_json。普通取消对活动组中DONE成员也改REMOVED，故当前组C会减、R会增；P/E不回退，终态组不变。

### 5.7 review_exercise

每次冻结题目一个exercise UUID，状态UNANSWERED/REVEALED/CONFIRMED/INVALID。live_group_id生成列使一个组最多一个未关闭题面；同时group.slot指向它。题目状态、当前slot、任务phase及revision必须共同核对。题面生成在事务外进行；发布前重检活动词典代次和占用。question_type区分CHOICE、CONTEXT_RECALL、FREE_RECALL、FALLBACK_RECALL（物理名称建议，与04实际题型/阶段映射；若语境降级为自由回忆仍保留N2 phase及fallback_reason）。同阶段替代不是新任务。

保留题面期间的frozen_payload采用版本JSON，而非选项单独建四行/存随机seed。选项ID是每题不透明UUID，JSON按规范UUID字符串，correct_option_id是BINARY(16)，比较前统一编码。示例（非实际词典释义）：

~~~json
{
  "schemaVersion":1,
  "headword":"fragile",
  "ipa":null,
  "options":[
    {"id":"UUID-1","text":"易碎的","source":{"entryKey":"...","senseKeys":["..."]}},
    {"id":"UUID-2","text":"临时的","source":{"entryKey":"...","senseKeys":["..."]}},
    {"id":"UUID-3","text":"平坦的","source":{"entryKey":"...","senseKeys":["..."]}},
    {"id":"UUID-4","text":"宽敞的","source":{"entryKey":"...","senseKeys":["..."]}}
  ],
  "answerMaterialRefs":[{"entryKey":"...","senseKeys":["..."]}]
}
~~~

上述来源引用及正确ID仅服务端可读，UI题前DTO白名单不泄露答案。dataset_id/active_version/rule_version独立列固定；例句引用example_id和摘要（含固定范围及可靠内容的规范哈希），不复制私人全文或翻译；恢复按同一数据集和当前收藏归属核对，资料版本失效先作废。选择题4项、唯一ID、正确ID存在、40码点、源义项有效性由04生成与应用校验，JSON CHECK不能代替。揭晓保存selected_option_id或自评的provisional_result；明确重新开放同题增加attempt_revision，清除选择/评价并重置answer_revision；旧资格必须拒绝。正式提交只信服务器评价。

**关闭即清理材料**：CONFIRMED或INVALID同事务清空frozen_payload、correct_option_id、example引用、selected_option_id、provisional_result，保留题目身份、版本、类型与最小来源版本；正式结果在event中。历史重放只返回原确认和当前合法状态，不从历史题面重构答案；若前端仍需当前反馈，则读取已合法的live实例。取消也清除所有live材料。已关闭题目元数据保持外键关联，后续按历史清理政策成组删除。

### 5.8 review_event：正式练习与完成事实合并

每个exercise最多一个正式事件（即使attemptRevision不同），UNIQUE(group_id,group_seq)确保组内正式序号不重复；正式事件有result、phase、occurred_at、两类作答版本和归属。练习不正式确认就不写event。序号由组P加1产生；不按客户端时间排序。finalEvent额外填completion_kind、learning_date/zone、long_term_rating、observed_at、produced_generation和plan_snapshot，其occurred_at就是completedAt。非完成行上述字段全部NULL。

生成completion_task_id并UNIQUE，保证同任务最多一个完成；UNIQUE(favorite_id,produced_generation)保证同一生成代次最多一个完成。非完成行代次NULL，允许多条练习。模型快照采用最小版本化JSON，写入前验证与review_plan完全一致，采用double可往返的JSON数值表示，UTC Instant规范字符串：

~~~json
{
  "schemaVersion":1,
  "generation":1,
  "consumedGeneration":null,
  "modelVersion":"fsrs6-java-1.0.0-rv1",
  "duePolicyVersion":"rv-due-v1",
  "configDigest":"sha256-of-approved-config",
  "stability":3.2602,
  "difficulty":4.88463163,
  "modelState":"REVIEW",
  "modelStep":null,
  "modelCardId":1,
  "lastReviewAt":"2026-01-01T12:00:00.000Z",
  "rawDue":"2026-01-04T12:00:00.000Z",
  "actualDue":"2026-01-02T12:00:00.000Z",
  "previousCompletionEventId":null
}
~~~

数值为实验说明用近似示例，实际保存算法完整精度，不能从文档四舍五入值初始化。后续DUE保存原消费代次和上次生成事件引用；初次为null。当前plan损坏时优先从可靠最新快照恢复，不重新执行旧评价。完成和计划仍在同一事务保存。事件不保存题面/原句/选项/译文/算法完整日志。组P/E可由事件核对，今日完成从完成子集查询；禁止通过当前plan数量或组C推算历史。

### 5.9 review_receipt

PK(user_id,request_id)，operation及原始请求规范指纹SHA-256（包含操作、目标、预期版本和真实提交内容，不仅rating）；相同ID异内容冲突。记录最小确认，例如发生的版本、eventId/是否完成、确认时刻，所有引用都是逻辑指针。具体操作枚举、请求指纹规范、响应重放由07定稿。普通确认无eventId，正式练习必须指向已确认event；不单独为失败未生效请求制造成功回执。未知先核对，不能通过新ID跳过。历史确认可重放但不会恢复已取消的访问权限。

不复用mutation_receipt的24小时过期/收藏状态语义：它只适配现有收藏请求，不适配跨日复习。也不假定永久保留；清理期限待数据政策，清理后不能允许旧请求重新生效。即使receipt缺失，正式event唯一键、失效attempt、组及任务终态仍须保护不重复推进；无法恢复旧确认时明确报告不可核对而非假成功。非正式操作的回执清理需有明确的最大请求有效期/版本协议，未批准前不自动清理。

## 6. 数据库保证和应用保证的分界

| 规则 | DB主要约束 | 应用必须补充 |
| --- | --- | --- |
| 每收藏唯一首次/代次任务 | uk_rt_obligation | 当前计划、可信到期、真实收藏 |
| 每收藏最多一个OPEN任务 | uk_rt_open | 正确终态和取消顺序 |
| 每用户每类活动组唯一 | uk_rg_active_kind | 恢复优先、固定1～10成员 |
| 每组成员身份/位置/等待序号唯一 | member各唯一键 | kind一致、N=成员数、FIFO尾序号 |
| 同任务最多一个活动占用 | uk_rgm_active_task | holds_task与父组状态和OPEN一致 |
| 每组最多一个live题面 | uk_re_live_group | slot/phase/版本/材料有效 |
| 每题唯一正式事件 | uk_rev_exercise | 当时有效attempt/answer、服务端评价 |
| 每任务唯一完成/每代唯一生成 | uk_rev_completion、uk_rev_generation | 原代次+1、同事务模型更新 |
| 跨用户误关联 | 复合归属FK | 所有读写从认证userId取值 |
| 局部字段互斥、范围 | CHECK/NOT NULL | JSON结构、原因去重、时间顺序、完整模型验证 |
| 历史终态/事件不可变 | 应用写路径限制 | 禁止普通UPDATE；测试与审计 |
| 任务/完成/计划/组一致 | 同库事务 | 不分事务、不异步补写 |

生成列不是为了取代事务，而是最后一道唯一性防线。使用真实MySQL验证生成列多NULL行为、重复键异常与CHECK拒绝，不能用H2模拟代替。DDL草案尚未执行；若目标MySQL版本语法限制需调整但保持等价唯一性。

## 7. 核心查询和索引

### 7.1 一致读快照

现有默认READ_COMMITTED；连续多个SELECT不保证同一快照，可能在两次查询之间发生完成/取消。首页推荐单条SQL分类或独立短只读REPEATABLE_READ事务（明确覆盖默认隔离级别，使用一致非锁定读，不能混用锁定读）；先取得固定serverNow与学习时区/日期，读用户版本和候选事实、归类、聚合。整个首页不做外部IO或逐词重新生成题目；资格仅在证据仍有效时确认。统计失败返回异常/过期快照，不以零代替。以下SQL为参数化结构示意，非MyBatis最终语句。

### 7.2 新词待办和建组候选

~~~sql
SELECT f.id, f.created_at, t.id AS task_id, t.phase, t.eligibility
FROM user_favorite_word f
JOIN review_profile p ON p.favorite_id=f.id AND p.user_id=f.user_id
LEFT JOIN review_task t ON t.favorite_id=f.id AND t.user_id=f.user_id
  AND t.plan_generation=0
WHERE f.user_id=:user AND p.revoked_at IS NULL AND p.lifecycle='NEW'
  AND (t.id IS NULL OR t.status='OPEN')
  AND (f.created_at>:after_at OR (f.created_at=:after_at AND f.id>:after_id))
ORDER BY f.created_at,f.id LIMIT :page_size;
~~~

首批省略游标条件；使用既有ix_favorite_user_created。该查询只是可确认候选的主要分支，须同时核对profile/plan/任务一致性和异常分支；不能把内连接过滤掉的缺profile视为不存在。已确认BLOCKED仍计待办，建组时不直接选入，主动核验恢复者。已有组优先恢复，不把结果追加进去。新词排序按原收藏created_at/id，游标跨批次继续，不只永远检查第一页；预算耗尽有未核验对象时返回明确“尚待核验”，不是无词。

### 7.3 旧词待办：先原任务，再当前计划

逻辑分类以每个有效收藏为单位，不将两个来源直接相加。

~~~text
for each effective LEARNED profile:
    if reliable OPEN DUE exists:
        obligation = (favoriteId, task.planGeneration, task.originalDue)
        include exactly once; if plan missing or invalid mark blocked/unknown
    else if current plan verified and actualDue <= serverNow:
        obligation = (favoriteId, plan.generation, plan.actualDue)
        include exactly once
    else if current plan verified and actualDue > serverNow:
        no due obligation
    else:
        plan anomaly, not a fabricated due task
~~~

正常查询可拆为两个互斥分支：A原OPEN DUE任务按ix_rt_due，B当前到期计划按ix_rpl_due且NOT EXISTS OPEN DUE，再UNION ALL并排序original/actualDue、favorite_id。在同一可靠快照下运行。

~~~sql
SELECT t.favorite_id,t.plan_generation,t.original_due_at AS due_at,t.id AS task_id
FROM review_task t
JOIN review_profile p ON p.user_id=t.user_id AND p.favorite_id=t.favorite_id
JOIN user_favorite_word f ON f.user_id=t.user_id AND f.id=t.favorite_id
WHERE t.user_id=:user AND t.kind='DUE' AND t.status='OPEN'
  AND p.lifecycle='LEARNED' AND p.revoked_at IS NULL
UNION ALL
SELECT m.favorite_id,m.generation,m.actual_due_at,NULL
FROM review_plan m
JOIN review_profile p ON p.user_id=m.user_id AND p.favorite_id=m.favorite_id
JOIN user_favorite_word f ON f.user_id=m.user_id AND f.id=m.favorite_id
WHERE m.user_id=:user AND p.lifecycle='LEARNED' AND p.revoked_at IS NULL
  AND m.actual_due_at<=:now
  AND NOT EXISTS (
    SELECT 1 FROM review_task t WHERE t.user_id=m.user_id
      AND t.open_favorite_id=m.favorite_id AND t.kind='DUE'
  )
ORDER BY due_at,favorite_id;
~~~

这段SQL展示去重逻辑，不能未经校验直接COUNT作“可靠待办”。需核对A原义务可信来源、原due不晚于有效建组时刻、任务首评与阶段、plan缺失/代次冲突；B核对版本、S/D、生成事件指针和日期策略，并排除有其他冲突OPEN任务的收藏。建议SQL投影必要字段及关联生成/完成事实，再用有界批次进行Java一致性校验；首页为精确计数需处理全部候选/异常，不做逐词词典查找，无法完整确认则展示待核对。计划与任务都可信但不一致不是两个义务，先报异常并保护原可信义务，不默默选新计划。

实际建组使用keyset分页并在最终短事务内重新核对，先原活动组，再从候选中选择最多十个READY；最终分页/批次性能使用真实数据EXPLAIN，UNION全局排序可能需要临时表，不预先承诺索引覆盖。后续可分支各自稳定分页、Java有界归并，保持完全相同排序与不漏查；不能先各取10条再跳过阻断而漏掉后续可练对象。

### 7.4 异常统计和今日完成

缺profile使用从真实收藏LEFT JOIN profile的异常查询；LEARNED缺plan、NEW意外有plan、可信OPEN DUE但plan不一致、已失效profile仍有任务、活动版本已变化等均需显式分类，不能COALESCE缺失为0。确认单词级异常的原因码去重以favorite/义务身份，不按多个block reason重复统计。资料未知与计划未知不是同一概念。未确认到期的计划异常不计为已确认待办；其余可靠任务仍可学习。

~~~sql
SELECT completion_kind, COUNT(*) AS completed
FROM review_event
WHERE user_id=:user AND learning_date=:learning_day
  AND completion_kind IS NOT NULL
GROUP BY completion_kind;
~~~

使用ix_rev_today；不JOIN当前favorite或plan，取消不会删除已真实发生的历史完成。组结算C与今日完成数不同。04:00仅决定learning_date，时区策略及事务有效时间按05/07最终批准。历史归属不因时区切换重算。

### 7.5 组恢复、选择、取消及回执

~~~sql
SELECT * FROM review_group WHERE user_id=:user AND active_kind=:kind;
SELECT * FROM review_group_member WHERE group_id=:group ORDER BY wait_order;
SELECT * FROM review_exercise WHERE user_id=:user AND live_group_id=:group;
SELECT * FROM review_receipt WHERE user_id=:user AND request_id=:request;
~~~

访问group前认证归属，member读取必要时加user条件。每组最多十行，Java使用03的P-last及waitOrder计算；查询阻断不是永久结算。取消需要通过ix_rgm_cancel查该favorite所有相关活动组（包含DONE），不能只查询holds_task=1。正式事件以uk_rev_exercise和uk_rev_group_seq核对；最后一次完成查询可用uk_rev_completion/uk_rev_generation。PK/唯一键即候选访问路径，避免为所有状态列单独建索引；实际数据用EXPLAIN ANALYZE/慢查询及写入开销测量后再增删。

## 8. 生命周期、事务及迁移

### 8.1 现有收藏上线迁移

当前正式应用没有复习模块，因此已有有效收藏在新功能首次上线时可明确回填NEW（不是缺行时随意推断）；不删除历史收藏或重解析词典，也不提前为所有单词建task/plan。上线方案选择短维护窗口：停止旧版本收藏写入与所有可能批量修改收藏的作业，备份、确认V12最新及MySQL版本，先新增表，回填，再部署支持同步协作的新版本，校验一致后才开放。

~~~sql
-- 仅新功能初次迁移；受控窗口且确认没有已存在学习历史。
INSERT INTO review_profile
 (favorite_id,user_id,lifecycle,favorite_created_at,revision)
SELECT id,user_id,'NEW',created_at,1 FROM user_favorite_word;
-- 必须显式核对缺失/多余/不一致，不用INSERT IGNORE掩盖异常。
SELECT f.id FROM user_favorite_word f
LEFT JOIN review_profile p ON p.favorite_id=f.id AND p.user_id=f.user_id
WHERE p.favorite_id IS NULL OR p.revoked_at IS NOT NULL;
~~~

回填后比对数量、user、created_at、无意外LEARNED/plan及旧收藏/例句数量不变。若目标库已出现复习历史，则此初始化前提不成立，应停止并专项迁移；禁止覆盖真实状态。review_user_state可首次写入惰性初始化，时区不在迁移猜测。Flyway/MySQL DDL可能隐式提交，迁移失败不能假设所有表自动回滚；部署前在隔离库演练，保留备份和版本化恢复手册，不修改已应用迁移、不执行clean、不盲用repair。版本号以开发时最新迁移为准。

### 8.2 新建、重复及取消

新收藏：协调行锁→原收藏锁协议→插入favorite及例句→同步INSERT profile NEW→原收藏回执→共同提交；只有createdWord=true触发初始化。重复收藏/已确认回执不重置学习状态，若发现已存在收藏缺profile，报告并核对，不随手补为NEW。调用方向沿01小型同步生命周期协作接口，不使review反向依赖FavoriteService写入。

取消：认证及协调锁→锁原收藏→核对profile、相关任务/组→作废所有live题面并清理材料→OPEN任务CANCELED→删除当前plan→活动组所有对应成员REMOVED、释放占用并必要固定终态→profile.revoked_at→原收藏物理删除及现有mutation_receipt标记→共同提交。所有历史事件/固定终态不回退。若已存在收藏但profile异常，取消时不能让未知任务污染状态；07定义可安全核对的修复/拒绝路径，不默默留下活动计划。已不存在的收藏原取消幂等，不重新生成墓碑。重新收藏原lemma生成新UUID、新profile NEW，与旧ID无关联。

取消后历史表无直接FK到favorite，例句依现有V9级联删除。07还须审查批量清库、词典迁移时清收藏的路径及未来账号删除。只删除书籍不删除独立例句/收藏（V10已解除FK）；不因此停复习。

### 8.3 正式提交与组终态

协调锁下核对历史回执→当前作答资格与资料版本→获取候选正式有效时间→状态机→若完成计算05→插入event及更新task/profile/plan/group/member→关闭题面清材料→如终态固定快照并释放全部holds_task→保存receipt、推进user_state.version→同事务提交。循环指针由应用核对，不能分开提交。正常建组同事务物化task、group、member（先group后member），所有约束失败整次回滚。组结束不添加长期事件或今日完成记录。发布题面前事务外准备，并在短事务锁定复核。

下一题/结算读取、索引生成不进入正式提交事务；若响应未知核对原回执，不能把下一题加载失败当提交失败。事务具体锁顺序、词典active共享锁可行性及04:00物理commit边界留07。禁止先锁book再取得新协调行；所有需要两者的收藏写入路径统一先协调行。实际死锁及跨模块锁顺序尚未验证。

## 9. 历史、清理与隐私

推荐当前计划删除与历史最小事实保留分离。正常取消立即删除收藏、例句（现有级联）和当前plan、清空所有live题面与资格。复习表不得复制书籍全文、私人原句、译文或整份词典；关闭题面即时清payload。固定结算只保留数字和任务身份，回执只保留确认、哈希与必要引用。已有Favorite回执及翻译服务自身的数据政策不由本模块自动改变。

历史保留期限尚未确认，不随意设置永久或24h，也不执行自动清理。首次完成证据、当前plan最近快照、活动/暂缓task首评与相关事件、未终态组成员、有效请求重放证据不能被清理。若未来需要缩减历史，先确定用户统计历史保留和可重放窗口，计算依赖闭包，再按FK反向顺序删除（event→exercise→member→group/task→profile，实际依赖选择分批；当前plan先停止/移除）。receipt及逻辑指针必须同步处理，不能留下“已成功但无可靠依据”的状态。不得通过删除完成事件让旧task重新生效；若保留义务无法满足就不清理。普通取消与账号数据彻底删除不同：账号删除应明确清理所有所属数据及备份政策，待单独需求/实现；当前FK默认RESTRICT不假设已经有账号删除服务。

## 10. 实施前验收与索引/容量核对

不做大规模额外研究，正式实现需最少真实MySQL验证：

| 编号 | 场景/判定 |
| --- | --- |
| DB01 | 空库迁移、V12已有收藏迁移，收藏与例句不变、每有效收藏恰一NEW profile、无预建任务/计划 |
| DB02 | INITIAL重复、同代DUE重复、两OPEN代次竞争；唯一键拒绝，旧历史允许存在 |
| DB03 | 同用户同类型ACTIVE/PAUSED竞争被拒，新旧两组可并存，多终态历史可保存 |
| DB04 | 跨组同任务占用冲突，终态释放后原BLOCKED任务可再入组；历史组不变 |
| DB05 | 同组重复位置/favorite/wait_order、重复live题、重复正式题/序号/完成/生成代次被拒 |
| DB06 | 复合FK拒绝跨用户、跨任务、跨组错误引用；认证层仍拒绝他人读取 |
| DB07 | 相互矛盾状态与可空CHECK拒绝；JSON由应用校验；double/UUID/UTC毫秒精度重启往返 |
| DB08 | WAITING重入队尾、坏题作废、暂停恢复，P/last不误增；真实事件核对组计数 |
| DB09 | 最终练习保存失败/重复/丢响应、多端竞争；task/profile/plan/event/receipt原子，旧首评保留 |
| DB10 | 取消与完成竞争、活动两组含DONE成员、重新收藏；旧历史/今日不回退，材料被清除 |
| DB11 | 同一到期任务与计划共存仅计一次，缺profile/plan分别异常，未知不造义务 |
| DB12 | 首页查询中并发完成及取消：同一快照计数，跨到期或04:00时校正；不假零 |
| DB13 | 用真实收藏规模及合成长期历史检查主要查询EXPLAIN、分页公平、索引写入成本；测实际行/索引/JSON体积 |
| DB14 | 从可信最新模型快照恢复原代次；无法核对则异常；不能伪造历史 |
| DB15 | 历史清理政策及迁移失败恢复演练；不删活动引用、终态固定和原回执证据 |

容量不作未经测量的MB承诺。长时间反复强化可能产生大量event/receipt/关闭题元数据；活跃数据量与收藏数、每次练习数有关，历史增长主要由正式练习及请求次数决定。首版不预分库分表、不加Redis或定时批量待办；先测真实SQL及读写量。监控候选页核验耗时、计划异常、重复键、事务失败、题面JSON大小和历史增长。

## 11. 交付和待评审项

DDL草案含九表、完整字段/主键/唯一键/索引/FK/CHECK，供Agent实现前评审，而非可直接上线的迁移。查询示意明确可信校验边界；真实语法、执行计划、迁移和并发没有在本轮运行。自动发音默认true（已确认需求）、独立协调行、历史墓碑、题面关闭即清理、JSON最小快照、请求全用户唯一键为本轮推荐决策，需在07/整体技术评审收口；模型策略、时区、历史期限、严格commit时间仍未批准。不修改既有需求或正式应用。

下一阶段07 API与一致性：确定HTTP请求/响应、请求指纹、所有版本及资格语义、历史确认与最新状态分离、完整锁顺序和事务时序、读快照、有效发生时间及异常码；随后08实施计划。只有相关待决项关闭后，才将DDL草案转换为正式Flyway迁移。
