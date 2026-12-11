# 单词复习：长期复习计划详细设计

版本：RV-DD-05 0.1｜2026-12-12｜状态：详细设计草案，待整体技术评审及产品策略确认，未实施。

[技术导读](README.md) · [概要设计](01-system-design.md) · [任务与状态](02-learning-task-and-state.md) · [组内调度](03-group-scheduling.md) · [材料与题目](04-question-generation.md)

## 1. 设计目标与边界

长期计划解决“完成当前单词任务之后，什么时候再次复习”，不负责“下一道题出现哪个词”。例如 fragile 首次学习需要通过三阶段，只有第三阶段正式通过才建立计划；旧词遗忘后的多次强化仍属于一次到期义务。短期队列和长期算法必须分别拥有自己的状态。

本设计将已验证的 Java-FSRS 组件接入正式应用的领域模型，确定状态恢复、评价输入、时间适配、计划代次、错误恢复及模块契约，为06物理数据模型与07接口/一致性提供输入。暂不创建数据库表、不定义HTTP JSON、不修改正式应用，不重新实现 FSRS 公式。

### 1.1 证据及优先级

| 输入 | 本设计采用的依据 |
| --- | --- |
| [FRS-RV-06](../../../requirements/modules/vocabulary-review/specifications/FRS-RV-06-长期复习计划.md) | RV-SCHEDULE-001～015；首次评价、精确到期、暂停、错误、首次与强化日期适配 |
| [统一业务契约](../../../requirements/modules/vocabulary-review/business-state-transitions.md)、[FRS-RV-01](../../../requirements/modules/vocabulary-review/specifications/FRS-RV-01-学习任务管理.md) | 正式事件、04:00学习日、待办、组结算与统计不变量 |
| [RV-EXP-02结果](../../../../validation/technical/vocabulary-review/long-term-scheduling/results/20261210-01/README.md) | 23/23逻辑场景；真实库调用及时间对照；结论 ENGINEERING_FEASIBLE_WITH_OPEN_POLICY |
| [Probe.java](../../../../validation/technical/vocabulary-review/long-term-scheduling/src/test/java/com/readict/experiment/Probe.java)、[MemoryAdapter.java](../../../../validation/technical/vocabulary-review/long-term-scheduling/src/test/java/com/readict/experiment/MemoryAdapter.java) | 实际API、Card字段、合成业务模拟及故障注入；模拟器不是生产事务实现 |
| [实际模型配置](../../../../validation/technical/vocabulary-review/long-term-scheduling/results/20261210-01/model-config.json) | 已验证的21参数与默认配置 |
| [应用POM 8bf7854](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/pom.xml)、[Java-FSRS源码基线](https://github.com/open-spaced-repetition/java-fsrs/tree/c561ee6c56239b621a0a45b16a6c2e688441eae5) | Java21、Boot4.1.2、现有依赖与实验核对来源 |

设计起点为 readict-design 3da45ed；应用按此前冻结的8bf7854基线核对，不宣称随后版本已经兼容。需求优先于实验模拟器和示意伪码。D-09候选默认可用于设计和开发准备，不能视为全部产品批准。用户实际学习效果、真实保持率、参数最优性未评价。

## 2. 为什么需要独立的长期记忆聚合

FSRS 的 S（稳定性，单位天）、D（难度）是对历史回忆表现的模型估计；R（可提取性）随经过时间而变化，并非需要每天写入数据库的独立权威状态。下次复习时间是算法建议，再经过产品规则得到实际到期。不能只存一个 nextReviewDate：未来评分还需要恢复此前的模型参数及状态、上次评价时间等。也不能把短期答题正确率直接映射成长期评价。

| 业务事实 | 归属 |
| --- | --- |
| 有效收藏、首次完成标记 | Favorite / LearningProfile；02定义 |
| 第一次独立回忆、强化阶段 | LearningTask；02定义 |
| 当前有效模型状态、计划代次、实际到期 | MemoryState / ReviewPlan，建议同一持久化聚合 |
| 最终完成、唯一有效长期评价 | CompletionEvent及关联长期更新事实 |
| 组内序号、重现间隔、结算 | Group / GroupMember；03定义 |
| 正确答案、冻结题面、暂定评价 | ExerciseInstance；04定义 |

~~~mermaid
flowchart LR
    E[正式练习输入] --> L[任务状态机]
    L -->|非最终练习| Q[组内阶段与队列]
    L -->|完成意图| M[长期计划服务]
    M --> A[FSRS适配器]
    A --> F[Java-FSRS]
    M --> D[实际到期策略]
    D --> T[统一事务保存]
    Q --> T
    T --> P[当前计划与完成事实]
~~~

长期计算无网络调用，不需要单独的服务进程、Redis、定时任务、MQ或异步事件总线。真正的长期更新由应用服务在最后一次正式提交中同步协调；读首页不触发记忆计算。

## 3. Java-FSRS 适配与配置

### 3.1 依赖和模块职责

采用实验中固定的 Maven 依赖：

~~~xml
<dependency>
  <groupId>io.github.open-spaced-repetition</groupId>
  <artifactId>fsrs</artifactId>
  <version>1.0.0</version>
</dependency>
~~~

实验使用同一真实依赖，在独立 POM 与应用等效 POM 两种环境均通过；发行类文件 Java17，可在 Java21运行。实际应用 Boot4.1.2 管理 Jackson2，并同时存在 Jackson3，未见已测API冲突；正式 Spring 启动、实际Web序列化、MySQL恢复仍须验证。不要为了实验独立环境的版本组合直接覆盖应用的 Jackson BOM，也不要把第三方 Card/Scheduler/ReviewLog 暴露给 Controller 或直接作为业务JSON。

建议代码组织（名称为技术推荐，非现有代码）：

~~~text
review/
  domain/memory/
    MemorySnapshot.java
    MemoryModelConfig.java
    LongTermObservation.java
    LongTermPlan.java
    LongTermCalculator.java
    DuePolicy.java
  application/
    LongTermPlanService.java
  infrastructure/memory/
    JavaFsrsAdapter.java
    MemoryModelRegistry.java
  infrastructure/persistence/
    ReviewPlanRepository.java
~~~

| 组件 | 责任及禁止事项 |
| --- | --- |
| LongTermCalculator | 纯输入输出契约：已有状态或初始化、评价、显式时刻、模型配置 → 原生新状态；不依赖数据库/用户会话 |
| JavaFsrsAdapter | 唯一直接依赖第三方包的实现；Card重建、Rating映射、结果校验、技术异常转换 |
| MemoryModelRegistry | 按不可变版本读取验证过的配置；未知版本不能静默回退到最新默认 |
| DuePolicy | 只由原生due、完成时刻及事件类型计算actualDue；绝不改写原生状态 |
| LongTermPlanService | 校验原代次、完成意图、原状态，组合计算与到期策略，返回待保存变更 |
| ExerciseApplicationService | 权限、材料资格、正式事件幂等、事务编排及保存；调用上述服务，不在纯算法内部开事务 |

首版优先按一次计算创建 Scheduler（配置数组防御复制）和独立 Card，避免未经确认的共享可变对象。若实际性能需要共享 Scheduler，须核实库线程安全且使用不可变配置，不提前做缓存；不复用用户间的可变 Card。

### 3.2 精确冻结配置，而非依赖库默认

候选模型版本标识建议为 `fsrs6-java-1.0.0-rv1`，业务日期策略标识为 `rv-due-v1`。算法版本、参数版本、日期策略与计划代次是不同概念；这些命名为设计建议。

| 配置 | 首版候选 |
| --- | --- |
| 库与公式 | Java-FSRS 1.0.0 / FSRS-6 |
| desiredRetention | 0.90 |
| maximumInterval | 365个完整24小时；只限制原生间隔 |
| learningSteps / relearningSteps | 空数组 |
| enableFuzzing | false |
| 参数训练 | 不训练，不提供用户调参 |

完整参数按已归档顺序固定，不从未来库版本读取：

~~~text
[0.2172, 1.1771, 3.2602, 16.1507, 7.0114, 0.57, 2.0966,
 0.0069, 1.5261, 0.112, 1.0178, 1.849, 0.1133, 0.3127,
 2.2934, 0.2191, 3.0004, 0.7536, 0.3332, 0.1437, 0.2]
~~~

关闭库的短期学习步骤是为了防止它与Readict三阶段及强化机制争夺调度权；不等于关闭FSRS对于不足24小时的模型更新公式。实验归档配置记录随机种子42，但 Probe 显式设置的是关闭fuzzing，不能声称配置了随机种子API；首版不依赖随机结果。

配置应随应用受版本控制，保存稳定版本标识及规范化配置摘要（算法、库、参数、保留率、原生上限、steps、fuzzing）。校验参数数量21及有限数值，启动时验证已支持配置，不支持时明确失败/降级复习入口，不返回假计划。没有必要为每位用户复制21参数或建立在线参数管理后台。

## 4. 持久化状态与恢复契约（逻辑模型，非DDL）

### 4.1 当前长期状态及计划

| 字段 | 说明 / 约束 |
| --- | --- |
| userId, favoriteId | 权威业务身份；一次有效收藏一份当前计划 |
| generation | 首次成功生成1，每次到期任务完成+1；正整数、溢出拒绝 |
| modelVersion, duePolicyVersion | 当前状态生成时的不可变计算及日期策略版本 |
| stability, difficulty | 完整double精度，不按UI显示舍入；有限，S≥0.001、1≤D≤10 |
| modelState, modelStep | 原生Card状态；已验证配置只接受REVIEW、step=null |
| modelCardId | 第三方整数标识；仅为模型重建字段，非用户/收藏主键 |
| lastReviewAt | 真实长期评价时间；等于最后一次有效长期观测时间 |
| rawDue | 库返回的原生建议时间；与lastReviewAt相差1～365完整24h（按对应版本） |
| actualDue | 产品实际采用的到期时刻；唯一常规到期判断依据 |
| lastCompletionRef | 最近生成本代次的完成事件引用；用来核对来源 |
| revision | 持久化竞争校验版本，与generation分开；修复可改revision但不增generation |

首版 fuzzing 关闭，试验固定 cardId=1；推荐首版适配器统一使用该固定内部值并验证结果，库不存放Card集合或承担业务身份。保留该值作为模型字段/配置契约，所有业务查询按favoriteId隔离。将来开启随机扰动或其他要求唯一ID的模式必须另评审，不直接把UUID截断为整数使用。所有日期统一UTC Instant、毫秒精度；double数据库往返需验证与计算结果一致，06选择具体类型。首次学习尚未完成不存虚假的D/S或预建计划。

### 4.2 有效长期更新的最小事实

每次真实完成须能追溯：taskId、userId、favoriteId、最终正式eventId、消费代次（INITIAL为空）、生成代次、rating、observedAt、completedAt、完成归属学习日、使用的modelVersion和duePolicyVersion、计算输入及输出的必要来源。建议在完成事实中保留生成的最小模型结果快照（S/D/state/step/cardId/lastReview/rawDue/actualDue及版本），以便当前行意外缺失时有可信恢复依据；不复制整份词典、题面或用户原句，不要求为所有普通练习保存FSRS日志，也不要求完整事件溯源。最终字段合并、保留期限和账号删除由06决定；如果历史策略不允许保留充分证据，则明确只能报异常而不能猜测重建。

唯一性：一份taskId最多一个有效长期更新；同一收藏同一生成代次最多一个有效更新；旧词消费原代次只能发生一次。有效完成与对应更新同事务确认。历史快照不能在取消后复活收藏或对重新收藏的身份生效。

### 4.3 第三方对象重建

不采用序列化 Java 对象或库内部 JSON 作为唯一持久化格式。实际 Probe 已经通过 Card.builder().cardId(...).state(...).step(...).stability(...).difficulty(...).due(...).lastReview(...).build() 重建并核对，独立业务字段是充分的已验证候选。

~~~java
// 逻辑示例：Card/Scheduler API来自实验；业务类名为待实现契约。
Card restore(MemorySnapshot m) {
    return Card.builder()
        .cardId(m.cardId())
        .state(State.REVIEW)
        .step(null)
        .stability(m.stability())
        .difficulty(m.difficulty())
        .due(m.rawDue())       // 不是 actualDue
        .lastReview(m.lastReviewAt())
        .build();
}
~~~

重建前校验状态、版本、身份、有限值、时序及当前代次来源；上述示意假定校验已完成。对于首次完成，仅临时构造 `Card.builder().cardId(1).state(State.LEARNING).due(observedAt).build()`，不对外保存临时新卡。实际调用为 `scheduler.reviewCard(card, rating, observedAt)`，获取 `CardAndReviewLog.card()`，不调用隐含当前时间的重载。库输出须为REVIEW/step=null、合法S/D、lastReview等于observedAt、rawDue合法；日志的rating及reviewDatetime可交叉校验。转换为业务结果后才进入保存。若新版本改变状态/字段语义，不能沿用本契约无条件读取。

### 4.4 修复与版本升级

优先从最近确认的完成事实中恢复同一代次，而非把缺行当作新词。只有来源身份、有效性、最新代次、原快照及模型版本均可靠且在同一协调事务复检通过才允许修复；旧词已有可信到期任务时还要核对原actualDue。恢复相同事实保留generation，更新revision并作废受影响的旧提交资格。没有足够证据、版本不支持、结果冲突时暂缓或提示计划异常，禁止重置S/D、补造日期或再次写入长期评价。

首版不做在线模型切换。未来升级先建立新不可变配置及兼容/迁移方案；现有计划继续按其原版本解读和计算，不能读取旧状态后静默采用新参数；不批量重排已生成日期，不因发布新版本增加generation。版本升级需要独立验收及回滚策略。本阶段未授权升级库或重算用户历史。

## 5. 长期评价与完成意图

### 5.1 评价来自正式状态机，不来自UI按钮

| 正式业务事件 | 长期评价 | 是否调用/应用FSRS |
| --- | --- | --- |
| 收藏或部分新词学习，N1/N2/N3失败 | 无 | 否 |
| N3正式通过 | GOOD(3)，时间为本次完成 | 初始化一次 |
| 旧词O1正式PASS | GOOD(3)，时间为本次首次回忆 | 完成时更新一次 |
| 旧词O1正式FAIL | 冻结AGAIN(1)及时间 | 不更新，进入O2 |
| O2/O3未达到完成条件 | 保留原AGAIN | 否 |
| O3最终正式PASS | 使用冻结AGAIN及原时间 | 更新一次 |
| 暂停、刷新、查词、纠错未正式提交、异常、取消 | 无新增 | 否 |

首评冻结发生在服务端验证资格后、正式提交事务生效时。O1的“认识”若在答案核对时改成“记错了”，正式输入必须是FAIL；O3的成功不是第二次GOOD。选择题判分及替代回忆按04定义，算法不直接处理客户端pass、选项或答案。

### 5.2 完成计算的逻辑契约

输入由02状态机的完成意图与应用服务构成：

~~~text
CompletionIntent:
  userId, favoriteId, taskId, finalEventId, kind(INITIAL/DUE)
  expectedGeneration, expectedPlanRevision
  firstRating, observedAt, completedAt
  modelVersion, duePolicyVersion
~~~

INITIAL 无原代次/原计划，必须为GOOD且observedAt=completedAt；DUE必须有原计划、匹配任务引用及原到期证据，observedAt≥原actualDue且不早于上次lastReviewAt；GOOD的observedAt=completedAt；AGAIN的completedAt≥冻结observedAt。输入模型版本对DUE来自原状态，不从浏览器选择。当前有效收藏及LEARNED标记必须与任务类型相容。时钟倒退、数据损坏或资格冲突不交给FSRS自动纠正。

~~~text
prepareCompletion(intent, task, profile, previousPlan):
    validateIdentityAndState(...)
    if INITIAL:
        require NEW, no prior completion, no effective plan
        raw = calculator.initialize(GOOD, observedAt, version)
        nextGeneration = 1
    else:
        require LEARNED, previousPlan.generation == task.planGeneration
        require revision and original actualDue match
        raw = calculator.update(previousPlan.model, firstRating, observedAt)
        nextGeneration = checkedIncrement(previousPlan.generation)
    validateRawResult(raw, observedAt, config)
    actualDue = duePolicy.apply(kind, firstRating, raw.rawDue, completedAt)
    return ProposedPlan(nextGeneration, raw, actualDue, version, sourceEvent)
~~~

返回的ProposedPlan尚不是已成功计划。保存阶段不得再调用算法用其他时间计算第二份结果。若O1首次失败尚未完成，当前长期模型和原actualDue保持不变；不保存一个“待发布的新计划”作为权威状态，避免中途恢复时错误使用更新后的模型。

## 6. 日期策略：原生建议与实际到期分离

### 6.1 首版候选公式

~~~text
INITIAL: actualDue = min(rawDue, completedAt + 24h)
DUE + GOOD: actualDue = rawDue
DUE + AGAIN: actualDue = max(rawDue, completedAt + 24h)
~~~

使用 Duration.ofHours(24) 对Instant运算，而非LocalDate.plusDays(1)。不会改变rawDue、D/S、lastReviewAt。原生365天上限不应用于跨日保护后的actualDue。禁止将actualDue回填到库的Card.due，禁止把强化完成时刻写成lastReview。

真实实验：首次GOOD得到S=3.2602、D≈4.88463163、原生3天；实际首次24小时到期。若按实际1天复习GOOD，S≈6.41482615、原生6天；若实际3天复习GOOD，S≈11.32670658、原生11天。这不是固定1/6/11日的手写间隔表，而是固定样本轨迹。

### 6.2 为什么不能把强化完成时间作为失败时间

实验固定上次评价1月1日12:00 UTC、首次失败1月15日12:00 UTC，真实Again后S≈1.54046062、D≈7.23491864、rawDue为1月17日12:00。

| 强化完成 | 原生建议 | 实际到期 | lastReview |
| --- | --- | --- | --- |
| 1月15日12:10 | 1月17日12:00 | 1月17日12:00 | 1月15日12:00 |
| 1月17日12:00 | 同上 | 1月18日12:00 | 同上 |
| 2月14日12:00 | 同上 | 2月15日12:00 | 同上 |

~~~mermaid
sequenceDiagram
    participant U as 用户
    participant T as 任务
    participant M as 长期计划
    U->>T: 1月15日首次失败正式提交
    T->>T: 保存AGAIN及首次时间
    Note over M: 原代次及模型不变
    U->>T: 1月17日恢复并最终通过
    T->>M: 原AGAIN时间＋最终完成时间
    M->>M: 用原状态及1月15日计算rawDue
    M->>M: max(rawDue, 1月18日12:00)
    Note over T,M: 最终练习、完成、新代次同事务确认
~~~

若采用强化完成时间作为Again观测，等于错误地增加回忆之前的时间；若直接采用rawDue，则跨日完成可能立即到期。候选方案C保留真实失败证据，只推迟业务日期。

已知限制：FSRS没有接收强化末次成功，跨30天暂停时，到期模型预测R≈58.22%，随后GOOD原生间隔15天；这是合成轨迹的模型输出，不是用户真实保持率。400天长暂停时actualDue可以距首次失败401天，不违反原生365天上限。首版建议接受近似并记录风险；策略C及首次24小时、90%、365天等精确默认仍待产品批准。不擅自增加额外GOOD、暂停阈值或自动惩罚。

## 7. 计划代次、到期与任务物化

### 7.1 一次计划代表一次义务

~~~mermaid
flowchart TD
    A[有效收藏F1 NEW] --> B[首次任务T1完成]
    B --> C[计划g1 等待]
    C -->|now达到actualDue| D[唯一到期任务T2 引用g1]
    D -->|失败/暂停/强化| D
    D -->|完成| E[消费g1 生成g2]
    E -->|再次到期| F[唯一任务T3 引用g2]
~~~

- 不预先为所有旧词批量建任务，也不每天执行cron推进状态；当前计划达到精确时刻即形成逻辑义务，开始分组或确认阻断时按02物化唯一DUE任务。
- 查询条件：有效收藏＋LEARNED＋可靠当前计划＋actualDue≤serverNow。按actualDue及稳定身份排序，最多十词建组；已存在OPEN任务引用同一代次时继续它，不另计一次。
- 原到期任务在强化或暂停期间仍计待办。若可靠原任务存在但计划后来损坏，保留该义务并提示阻断；若无可信到期证据，只计计划异常，不制造到期任务。
- 完成后同事务旧任务COMPLETED、生成下一代次，新代次可能在旧组暂停期间到期；不得重新加入已固定的旧组。未完成组优先恢复仍由02/03管理。
- 逾期时间不改变模型或计划。没有登录、打开页面、跨日或放弃复习产生的虚拟Again。
- 取消立即停止当前计划；新收藏UUID重新NEW。旧计划、事件或作答资格不能转移到新UUID。

例如计划g1已经到期7天，仍只有一个T2。若此刻回忆成功，算法按上次真实评价至本次观测的实际完整天数计算，而不是按计划的原间隔或逾期次数计算。

### 7.2 查询、时间快照与可恢复性

首页统一从可靠数据计算待办和异常分组，同一请求使用一个serverNow避免多个计数跨到期边界。开始/继续时在短事务内重新取时间及核对资格，不能信任旧首页数字。前端在再次可见或操作时刷新，无后台逐词扫描；06应提供用户+有效性+实际到期查询索引候选，并分析已物化异常义务的去重查询。

模型R可按当前时间计算用于诊断，但不是权威待办字段，不在首版展示、不据此另设到期门槛。完成历史归属从完成事实查询，不依赖当前计划是否还存在。

## 8. 统一时间语义

### 8.1 六类时间必须分别保存

| 时间 | 来源与用途 |
| --- | --- |
| originalActualDue | 原计划实际到期，物化任务时冻结 |
| previousLastReview | 原模型真实评价时刻，FSRS计算经过时间 |
| observedAt | 正式首次回忆时刻（INITIAL为首次完成）；AGAIN冻结 |
| completedAt | 当前任务最终有效完成时刻；统计和完成保护 |
| rawDue | 库根据observedAt得到的原生建议 |
| actualDue | 产品日期策略输出，首页及常规复习使用 |

用注入Clock及UTC Instant，进入正式有效事件计算前统一截断到毫秒；持久化与读取不再隐式转换为系统当地时间。日期比较用Instant，不用格式化字符串或LocalDate；禁止使用浏览器时间、收到HTTP响应时刻或组结算时刻当作事件时间。时间向后跳导致observedAt或completedAt不满足已确认时间顺序时拒绝新事件，作为系统时间异常处理；不强行加毫秒或伪造天数。已经确认的历史请求先识别回执，不因它的旧时间拒绝重放。

实验中23h59m59s、24h、24h+1s分别按0、1、1完整天，跨午夜9小时仍0天。精确到期前1毫秒拒绝，等于允许；DST下本地钟表可相差23/25小时，24小时算法间隔不变。

### 8.2 04:00学习日不是FSRS到期边界

建议学习时区为用户级持久化IANA ZoneId：首次使用复习时由浏览器提供候选并经服务器校验、保存；此后显式变更（可由受控设置完成），不因每次打开页面或不同终端自动覆盖。该具体来源和跟随策略为技术建议，仍需产品确认；不硬编码UTC+8，也不把请求中任意偏移当作历史统计依据。时区缺失时要求建立有效偏好，不凭服务器时区写入完成归属。既有阅读设置没有该字段，复习配置独立。

对日期d，将d当地04:00转换为Instant得到boundary(d)，以区间 [boundary(d), boundary(d+1)) 判定学习日。推荐Java ZonedDateTime标准解析：不存在的本地04:00按时区间隙向后平移；重复的04:00采用较早offset作为边界，确保选择唯一瞬间。若需要其他语义在评审修改。实现应按Instant比较边界（不只比较当地LocalTime），避免重复时段错误归属。完成事实保存当时ZoneId与learningDate，切换时区只影响未来事件及当前查询口径，不重算历史。极端跳日导致空区间时，以实际有效的最新边界归属，加入定向验证。首页今日查询按该学习日标识，而非重解释历史UTC记录。

### 8.3 有效发生时间与数据库提交时刻：仍需07收口

需求明确03:59正式成功且04:00后响应属于前一学习日；03:59点击但04:00后才正式成功属于新学习日。普通应用Clock无法在同一个尚未提交的事务内准确预知物理commit瞬间。不能用请求进入时间冒充正式时间，也不能在事务提交后另开事务补日期和FSRS（破坏原子性）。

推荐评审一个可落地口径：在获取协调锁、回执核对、资格重检及必要准备之后，于正式状态变更前、短事务内采样一次acceptedAt，作为该事务成功才成立的业务有效时间；同一次最终事件的算法、完成及学习日都使用它。失败回滚不留该事件；明确未提交后重新尝试重新采样，已成功重放保留原值。选择这个逻辑确认点不等于知道物理commit时间。如果产品要求严格以数据库实际commit时刻划分04:00，则本候选不满足跨界场景，07必须明确解决或由需求评审批准业务确认点语义；本阶段不假称已解决。07需用锁等待跨界、写入后commit跨界、提交失败重试及响应延迟四类测试区分，不能只测普通路径。

## 9. 原子性、重复提交、失败及修复

### 9.1 正式完成事务

遵循01/02的同库短事务及每用户写协调建议。纯FSRS计算无外部IO，可在重检后执行；不在其中进行词典索引加载、远程翻译、网络等操作。真实锁顺序及协调行初始化由06/07确定。

~~~mermaid
sequenceDiagram
    participant A as ExerciseApplicationService
    participant DB as MySQL
    participant M as LongTermPlanService
    A->>DB: 认证归属后核对正式回执
    A->>DB: 取得协调锁并再次核对回执与当前资格
    A->>A: 状态机产生完成意图
    A->>M: 原计划和有效首评时间
    M-->>A: 待保存模型及新计划
    A->>DB: 写正式事件、完成事实、任务、计划、组与回执
    alt 成功提交
        DB-->>A: 事务成功
        A-->>A: 返回确认，下一题单独准备
    else 计算/保存失败
        DB-->>A: 回滚或待核对
    end
~~~

最终提交不能先写COMPLETED再异步生成计划，也不能用REQUIRES_NEW把长期更新提前提交。成功确认包含本次P/E、阶段、首评（若发生）、完成、profile、计划、组终态及回执的全部必要变更；首次Again的原事件已确认时，其后续失败回滚不撤销它。不同requestId也不能让同一练习或同一task完成两次。当前计划的代次和revision均参与竞争校验；不能把旧任务套用到新的模型。

### 9.2 幂等与异常决策表

| 场景 | 正式行为 |
| --- | --- |
| 同一请求已成功、响应丢失 | 按身份及原请求指纹核对历史回执，返回原确认及最新可访问状态，不再调用算法 |
| 相同请求ID、不同原始作答内容 | 冲突，不能仅比较冻结后的rating；实验曾发现并修正此漏洞 |
| 两终端同时提交同一题 | 同一正式练习/完成只能一次生效；另一请求核对或拒绝过期资格 |
| 计算失败/保存失败且已知未生效 | 整次最终事件回滚；此前阶段和首评保留；按原任务安全重试，允许计算再次执行但仅一次有效应用 |
| 事务结果未知 | 先核对回执及权威状态；不使用新ID绕过；不增加错误或完成数 |
| 词典资料/模型版本或必要状态确认单词级损坏 | 按02/04暂缓及作废旧资格；有可信义务保留待办，修复后继续原任务 |
| 整体DB/依赖故障或未分类异常 | 先核对/重试，不批量暂缓，不返回虚假零数 |
| 取消先于提交 | 阻止新完成及计划生成 |
| 提交先于取消 | 已真实完成及历史统计保留；停止未来计划 |
| 题面或下一题加载失败 | 若前一提交已确认，仅重试后续读取，不撤销长期更新 |

重复请求的判断顺序是先认证及归属、历史确认核对、再校验新事件当前代次/时间。不可先因旧计划已不存在而拒绝真实历史回执。回执重放不返回已删除的私人材料。错误分类应有稳定内部原因码及用户可理解反馈，06/07定义物理存储和协议；无须对正常词新增主动放弃机制。

### 9.3 日志与诊断

建议结构化记录taskId、事件身份、旧/新代次、模型版本、策略版本、时间差、异常分类、是否重放及耗时；避免输出原句、整份释义、用户输入、完整请求或敏感信息。监控计算失败、持久化冲突、计划状态损坏、日期保护触发及重试（与学习错误分开）。长期状态完整事实在事务中保存，日志不作为恢复权威。首版不建立实时画像或个性化训练平台。

## 10. 必须维持的设计不变量

| ID | 不变量 |
| --- | --- |
| MEM-I01 | 有效收藏唯一当前计划；NEW无正式计划，LEARNED缺计划是异常 |
| MEM-I02 | INITIAL完成生成g1；DUE消费g并生成g+1；非完成事件不推进代次 |
| MEM-I03 | 一task至多一有效长期更新、一完成；已确认事件重放不重算 |
| MEM-I04 | O1正式AGAIN的rating及observedAt跨组/跨日不可变；O2/O3不另输入评价 |
| MEM-I05 | FSRS输入为真实旧模型状态、原生due、显式observedAt，actualDue不得污染 |
| MEM-I06 | D/S完整精度恢复，模型配置可识别，未知版本或非法状态不静默修复 |
| MEM-I07 | 三种日期策略仅影响actualDue；365天约束原生间隔 |
| MEM-I08 | 精确到期和04:00学习日互不替代，时区变化不移动已生成的实际时刻 |
| MEM-I09 | 完成、最后练习、长期更新及待办/组事实共同生效；失败不造学习结果 |
| MEM-I10 | 已有可信原义务但阻断时仍保留；未知义务不造任务 |
| MEM-I11 | 取消/重新收藏隔离；历史完成不因普通取消回退 |
| MEM-I12 | 恢复同一代次须基于可信历史，修复不伪造新评价或新计划日期 |

## 11. 必要验收（设计用例，尚未执行正式应用测试）

已有23个逻辑场景及124次真实库调用的合成实验不重复大规模执行；开发侧先复用固定轨迹，增加真实持久化、并发和时间边界的少量高价值用例。

| 用例 | 场景 / 预期 |
| --- | --- |
| M01 | NEW、N1/N2失败及通过：无计划；N3正式通过：一份g1，原生3天/实际24h，S/D符合固定输入 |
| M02 | g1到期前1ms拒绝、等于可用、逾期30天仅一任务；回忆成功按实际时间更新 |
| M03 | O1认识后记错，O2/O3反复；首评AGAIN及时间固定，最终5练习2错误1完成1更新（指定轨迹） |
| M04 | 跨日及30/400天暂停恢复：原生状态不改写；实际到期保护正确，长暂停不是用户记忆效果证明 |
| M05 | 原生due晚于完成+24h，保留原生；连续Good达到365天原生上限 |
| M06 | MySQL保存并重启恢复全部字段，以同一后续观测与不重启分支比对：整数/时间精确、S/D沿实验1e-8相对/绝对容差 |
| M07 | 在真实应用classpath核对依赖、Spring启动、适配器调用及业务DTO序列化；不泄露第三方Card |
| M08 | 同请求丢响应、同ID异内容、不同ID同题、两个事务竞争：仅一次有效完成和长期更新 |
| M09 | 计算失败、保存前失败、commit未知：回滚/核对、无假P/E/C；此前首评保留 |
| M10 | 取消与最终提交两种顺序、重新收藏：隔离新旧UUID，历史事实正确 |
| M11 | 已完成旧词缺计划，未知代次/版本、非法S/D；有/无可信到期义务分别暂缓或报异常；可信修复不增代次 |
| M12 | 04:00前后、锁等待跨界、commit跨界、失败重试、响应延迟；按07最终批准的有效时间契约核对 |
| M13 | 上海/洛杉矶换时区、DST gap/overlap；实际Instant不变，历史learningDate不变，未来边界正确 |
| M14 | 某成员完成后组暂停至新代次到期；旧组保持固定状态，新任务仅分配一次 |
| M15 | 首页整体查询失败、计划异常、旧已物化到期义务与计划并存：不假零、不重复计数 |

FRS追踪：RV-SCHEDULE-001～005→M01/M02/M11/M14/M15；006～008→M03/M08/M09；009～011→M04/M05/M12/M13；012～014→M06/M08～M11；015→首页/接口契约及M02/M15。真实MySQL、多端并发、时间归属及用户体验仍需实施验收。

## 12. 向后续设计交付的契约与待决项

| 阶段 | 必须处理 |
| --- | --- |
| 06 数据模型 | MemoryState/ReviewPlan聚合字段、完整精度及UTC往返；task/生成代次唯一约束、完成事实与可信最小快照、当前计划与历史删除关系、有效到期索引、用户协调记录、学习时区和历史日期、迁移和修复 |
| 07 API与一致性 | 同库事务及锁顺序；历史回执优先核对、请求指纹、资格作废及并发；有效发生时间与commit跨04:00明确决策；异常响应及首页可靠性 |
| 08 实施计划 | FSRS依赖接入、核心适配/恢复验证、正式事务集成、回归固定轨迹、用户策略批准及发布验收 |

本轮推荐的技术决策：使用固定Java-FSRS1.0.0、独立业务状态字段、不可变版本配置、原生/实际日期分离、按完成意图同步计算、代次与revision分离、可信最小快照恢复；建议独立复习时区及事务内有效确认点候选。它们尚未在正式代码实现。待整体评审的重点是D-09候选默认及方案C近似、学习时区策略、有效事件时刻、物理约束与历史保留。没有修改需求、生产代码或数据库；没有声称正式应用测试通过。

下一步进入06统一数据模型详细设计，不为每个领域对象机械建表，先确定逻辑聚合、状态唯一性及最小历史，再给出ER关系、DDL草案、典型查询与迁移方案。
