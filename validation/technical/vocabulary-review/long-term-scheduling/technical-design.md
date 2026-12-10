# RV-EXP-02 FSRS 长期复习技术验证设计

2026-12-10｜v0.2｜已按下述设计执行，实际结果见 [20261210-01](results/20261210-01/README.md)。23场景通过，ENGINEERING_FEASIBLE_WITH_OPEN_POLICY；本文参考表仍为设计公式参考，真实未舍入值以运行轨迹为准，候选未冻结。

## 1. 背景：本次到底需要验证什么

假设用户完成 fragile 的三个学习阶段，明天或几天后需要再次自主回忆。如果认识，系统应根据实际经过时间和已有记忆状态安排下次复习；如果忘记，系统先按 Readict 规则强化，之后更新长期计划。

当前需要的不是再做一套背单词系统，而是复用已有数学算法。前期 [长期复习需求 FRS-RV-06](../../../../docs/requirements/modules/vocabulary-review/specifications/FRS-RV-06-长期复习计划.md) 已确定首次完成建计划、到期才复习、首次回忆为评价依据、强化记录独立、逾期不自动遗忘。FSRS-6 是优先技术候选。

FSRS 自身也有学习步骤和重学步骤。若照搬它的全部流程，Readict 希望隔两道题再次练习的词可能被库安排到十分钟后；若每道强化题都输入算法，又会把短时识别和长期成功混为一谈。故本次验证的是**能否把 Java-FSRS 作为一个长期状态计算组件，而不是接管整个学习流程**。

| 要验证的技术 | 实际意义 | 如何验证 |
| --- | --- | --- |
| Maven 第三方库集成 | 不自研记忆公式即可计算 | 固定发行包、实际依赖管理、编译与执行 |
| FSRS-6 的 D/S/R 更新与间隔计算 | 成功/遗忘/逾期产生合理且可复现的状态 | 真实库调用、少量独立公式核对与固定时序 |
| Instant 时间语义与业务适配 | 不把跨日暂停当成首次回忆前经过时间，也不刚强化完立即到期 | 比较首次原生/首日限制、跨日策略，模拟下一次真实回忆 |
| 事件到长期计划的映射 | 一次到期任务只生效一次，不因重复提交污染记忆状态 | 极小的内存事件模拟及计数断言 |

不开展 Leitner/SM-2 大规模模拟，不以 FSRS 自身的遗忘函数制造用户数据证明自身优越。没有真实跨日回忆数据时，预测准确率、真实记忆率、学习负担及最优参数均不可评价。

## 2. E1：真实 Java-FSRS 库兼容性

### 2.1 输入版本与源码依据

| 项目 | 已核对的基线 |
| --- | --- |
| Java-FSRS 源码 | [c561ee6](https://github.com/open-spaced-repetition/java-fsrs/blob/c561ee6c56239b621a0a45b16a6c2e688441eae5/README.md)，构建版本 1.0.0，Java 17 |
| Maven 坐标候选 | io.github.open-spaced-repetition:fsrs:1.0.0 |
| Readict 应用 | [8bf7854 的 backend/pom.xml](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/pom.xml)，Java 21、Spring Boot 4.1.2、Maven |
| 库依赖 | [build.gradle](https://github.com/open-spaced-repetition/java-fsrs/blob/c561ee6c56239b621a0a45b16a6c2e688441eae5/build.gradle) 声明 jackson-databind 2.15.3、jackson-datatype-jsr310 2.19.2 |
| 核心 API | [Scheduler.java](https://github.com/open-spaced-repetition/java-fsrs/blob/c561ee6c56239b621a0a45b16a6c2e688441eae5/src/main/java/io/github/openspacedrepetition/Scheduler.java)、[Card.java](https://github.com/open-spaced-repetition/java-fsrs/blob/c561ee6c56239b621a0a45b16a6c2e688441eae5/src/main/java/io/github/openspacedrepetition/Card.java) |

源码版本和实际发行包不必然完全一致。执行前核对 Maven Central 实际 POM/JAR，记录 SHA256、resolved version、来源 URL；优先获取 sources JAR 对照关键方法或通过字节码/行为核查。若无法证明与源码提交完全对应，注明证据边界，不将源码 SHA 冒充 JAR SHA。若 1.0.0 无法获取，保留阻断记录，不静默换版本或改成自写算法。

### 2.2 为什么要做两种依赖环境的验证

独立 Maven 小工程可以证明库本身能运行，但不能证明加入 Readict 的 Spring Boot 依赖管理后仍可运行。Boot 4 的依赖管理可能改变 Jackson 2 实际解析版本，序列化也可能发生兼容问题。

使用 Java 21 和两个小 POM 环境，共用同一组兼容性探针：

- 独立环境：仅 Java-FSRS 及必要测试/执行工具。
- 应用等效环境：读取当前 readict-app 实际 backend/pom.xml，复制其父 POM、属性、依赖管理及相关运行时依赖（可复制完整依赖列表，去掉启动/打包应用的插件，不启动服务），添加 FSRS。记录实际应用提交与复制差异，输出 effective-pom、dependency:tree；若应用基线已变，说明差异并用实际目标环境验证。

不要为使测试通过而无记录地排除 Jackson、强制升级或改用手工 JSON。若出现冲突，报告原始依赖路径、异常与最小修复方案，修复后重新运行对应探针。仅独立环境通过，应用等效环境失败或未执行，则集成兼容尚未通过。

### 2.3 真实调用方法

以下代码依据固定源码 API 编写，是待执行的最小调用示例，不是本次实测。

~~~xml
<dependency>
    <groupId>io.github.open-spaced-repetition</groupId>
    <artifactId>fsrs</artifactId>
    <version>1.0.0</version>
</dependency>
~~~

~~~java
Scheduler scheduler = Scheduler.builder()
    .desiredRetention(0.90)
    .learningSteps(new Duration[]{})
    .relearningSteps(new Duration[]{})
    .maximumInterval(365)
    .enableFuzzing(false)
    .build();

Instant t0 = Instant.parse("2026-01-01T12:00:00Z");
Card initial = Card.builder().cardId(1).due(t0).build();
CardAndReviewLog result = scheduler.reviewCard(initial, Rating.GOOD, t0);
Card updated = result.card();
~~~

注意使用显式时间、固定内部 cardId 和初始 due，避免 Builder 默认读取系统时间和分配毫秒 ID 影响复现。业务身份仍是用户及收藏 UUID；内部 int 只是库的计算标识，不承担全局唯一性。每次调用记录旧 Card 和新 Card；库复制原对象，验证旧对象不变。使用带 Instant 的 getCardRetrievability 和 reviewCard 重载，不调用隐含 Instant.now 的重载。

恢复验证分两种：库自身 Card.toJson/fromJson 的往返；按业务独立字段构造 REVIEW Card（显式 state、step=null、stability、difficulty、lastReview、due、内部 ID），然后用同一真实时间及评价计算，比较语义结果。区分算法原始 due 与实际业务 due，不能让 JSON 覆盖实际业务日期。建议验证 Scheduler/ReviewLog 的序列化仅作为兼容性探针，不以必须存整对象为结论。

## 3. E2：FSRS 算法行为如何验证

### 3.1 先理解算法输入和输出

算法需要上次的难度 D、记忆稳定性 S、上次评价时间、本次评价与实际评价时间。D 表示估计难度，S 表示预测回忆率降到 90% 所需天数，R 表示指定时刻预测的回忆概率。R 随时间计算，不需要每天更新状态。

返回新的 D、S、lastReview、建议 due 与 ReviewLog。90% 是计算目标而非保证真实记忆率。Readict 映射认识为 GOOD (3)，不认识为 AGAIN (1)，首次完成以 GOOD 初始化一次；没有 HARD/EASY 或额外强化评分。

源码：[初始及状态更新 L169–291](https://github.com/open-spaced-repetition/java-fsrs/blob/c561ee6c56239b621a0a45b16a6c2e688441eae5/src/main/java/io/github/openspacedrepetition/Scheduler.java#L169-L291)、[间隔计算 L293–307](https://github.com/open-spaced-repetition/java-fsrs/blob/c561ee6c56239b621a0a45b16a6c2e688441eae5/src/main/java/io/github/openspacedrepetition/Scheduler.java#L293-L307)、[调度分支 L355–644](https://github.com/open-spaced-repetition/java-fsrs/blob/c561ee6c56239b621a0a45b16a6c2e688441eae5/src/main/java/io/github/openspacedrepetition/Scheduler.java#L355-L644)。

### 3.2 固定实验配置

显式冻结 21 个源码默认参数（以下值按源码及 README 对照），记录配置 SHA256；可用 Scheduler.toJson 核对实际生效参数。如发行包默认不同，报告差异而非静默混用。

~~~text
0.2172, 1.1771, 3.2602, 16.1507, 7.0114, 0.57, 2.0966,
0.0069, 1.5261, 0.112, 1.0178, 1.849, 0.1133, 0.3127,
2.2934, 0.2191, 3.0004, 0.7536, 0.3332, 0.1437, 0.2
~~~

候选配置采用 desiredRetention=0.90、learningSteps=[]、relearningSteps=[]、maximumInterval=365、enableFuzzing=false。首日限制、完成保护和精确到期由实验适配层实现，不能误写为 FSRS 参数。仅在间隔上限探针中另使用 36500 对照；不进行参数寻优。

### 3.3 算法公式参考与独立检查

不要在实验工程中重写完整 FSRS 并代替真实库。只用少量独立公式构造参考值，避免使用同一库输出验证它自己。

令 w 为上述参数（从 0 开始），g 为评价值，t 为完整经过天数，d=w20，F=0.9^(-1/d)-1。

- 初始 S = max(0.001,w[g-1])；初始 D = clamp(w4-exp(w5*(g-1))+1,1,10)。
- 回忆概率 R=(1+F*t/S)^(-d)。
- 成功跨日 S'=S*(1+exp(w8)*(11-D)*S^(-w9)*(exp((1-R)*w10)-1))，此处仅 GOOD，无 Hard/Easy 修正。
- 遗忘跨日 S'=max(0.001,min(w11*D^(-w12)*((S+1)^w13-1)*exp((1-R)*w14), S/exp(w17*w18)))。
- 不足 24 小时使用短期 S'=max(0.001,S*exp(w17*(g-3+w18))*S^(-w19))；GOOD 的增长倍数至少为 1。
- 难度 D'=clamp(w7*D初始(EASY)+(1-w7)*(D+(10-D)*(-w6*(g-3))/9),1,10)。D初始(EASY) 按同一初始化公式和边界计算。
- 间隔 I=clamp(round(S'/F*(r^(-1/d)-1)),1,365)，r 为目标记忆率。r=0.9 时，理论未取整间隔等于 S'。

以上为该固定源码的核心分支摘录，不是新算法设计。下面数值为独立公式推算的参考，**不是 Java-FSRS 已运行结果**。初始 GOOD：S=3.26020000，D=4.88463163，原生间隔 3 天。各行从相同初始 Card 独立分叉，不是连续复习序列。

| 经过完整天数 | 评价 | R | 更新后 S | 更新后 D | 建议间隔（天） |
| --- | --- | ---: | ---: | ---: | ---: |
| 0 | GOOD | 1.00000000 | 3.53624366 | 4.86805650 | 4 |
| 1 | GOOD | 0.96216136 | 6.41482615 | 4.86805650 | 6 |
| 3 | GOOD | 0.90600122 | 11.32670658 | 4.86805650 | 11 |
| 30 | GOOD | 0.67045557 | 35.27892392 | 4.86805650 | 35 |
| 30 | AGAIN | 0.67045557 | 1.88597030 | 7.23491864 | 2 |

执行时从真实库读取 R、S、D 和 due，按未舍入公式重算或对照参考表，数值容差见评价标准。日期和整数间隔必须精确相等。如不一致，定位版本、配置、时间单位或公式差异，不能调整预期以伪造通过。

### 3.4 观察什么，不应预设什么

连续成功通常增加 S；长期失败通常降低 S，D 增加或触及边界；建议间隔存在取整和上限，因此不要求每次成功都严格增大整数天数。两个同样经过 30 天的初始词分别认识和不认识，应分别调用跨日成功、遗忘函数。复习日期越晚，R 在相同状态下越低；不自动产生失败。所有输出必须有限，S>=0.001、1<=D<=10、建议间隔 1～365 天、REVIEW 且 step=null。成熟词遗忘不应被解释成新词初始化。测试仅对具体固定轨迹断言，不将某条轨迹的趋势泛化成所有用户。

## 4. E3：与 Readict 业务规则的结合

### 4.1 只在正确的业务事件调用算法

~~~mermaid
flowchart TD
  A[新词三阶段完成] --> B[GOOD 初始化一次]
  C[到期旧词首次独立回忆] --> D{正式核对结果}
  D -->|认识| E[GOOD 更新一次]
  D -->|遗忘| F[保存 AGAIN 及首次时间]
  F --> G[Readict 组内强化]
  G --> H{正式完成}
  H -->|否| G
  H -->|是| I[用首次 AGAIN 及时间更新一次]
  B --> J[业务实际到期]
  E --> J
  I --> J
~~~

初次失败时保留原计划和原任务，强化暂停期间不发布新计划。新词部分阶段、选择题、语境回忆、强化过程、答案浏览、逾期、暂停均不调用长期算法。内存适配模拟器只在正式完成事件中调用真实 Scheduler；记录 call count、applied event count，使用稳定 userId/favoriteId/taskId/eventId，模拟同一事件重试。此模拟不证明数据库事务、多端真实并发或故障恢复，生产技术设计再验证。

### 4.2 首次复习：原生间隔还是首日限制

新词 GOOD 初始化后的原生建议通常为 3 天。本项目候选在首次实际计划上采用 min(原建议时间, 完成时间+24h)，模型 S/D/lastReview 不改。两条轨迹各在自身实际到期时分别回忆 GOOD 或 AGAIN，并另用相同固定实际时刻对两初始状态计算，确认仅改业务 due 不会暗改记忆计算。

候选首日限制能使用户更早获得真实跨日回忆，但实验不能证明记忆效果优于 3 天。报告实际首日时间、原生时间、两者的后续 R/S/D/间隔差异与增加的一次提前检查机会，不凭人为假设选择最优记忆率。

### 4.3 精确时间：为什么不能直接用 LocalDate 相减

源码 ChronoUnit.DAYS.between(Instant,Instant) 使用完整 24 小时；不足 24 小时进入短期分支。例如初次完成为北京时间 1 月 1 日 23:00，第二天 08:00 仅经过 9 小时，而非 1 个算法天。实验使用 UTC Instant 做计算，ZoneId 仅用于展示；分别测试 23h59m59s、24h、24h+1s，另验证跨午夜 9h 与时区转换。正常业务不允许未到期提前练习；不足 24h 的直接调用仅为库行为探针。

精确到期候选为 now>=actualDue；前 1 秒不开放、等于即开放、后 1 秒仍开放。不得为按自然日展示伪造评价时间。若用户之后决定按自然日开放，另评审不足 24 小时分支；本轮不擅自变更。

### 4.4 跨日强化：算法时间与任务时间分离

例：上次有效评价 t0=1 月 1 日 12:00 UTC，第一次长期回忆在 tF=t0+14d 失败，强化在 tC=tF+2d 完成。算法应以 tF 计算 AGAIN；如果把 tC 当作失败时间，则实际保持时间被多算 2 天。如果直接采用 tF+建议间隔，则强化结束时可能已再次到期。

本轮主候选 C 是 FRS-RV-06 的 RV-SCHEDULE-010：

~~~text
oldState = 原任务绑定的有效长期状态
newState = scheduler.reviewCard(oldState, AGAIN, firstRecallAt).card()
rawDue = newState.due
actualDue = max(rawDue, completedAt + 24h)
modelLastReview = firstRecallAt
~~~

这里保持 newState 的模型时间、原生 due 与业务实际 due 分离。完成后不额外输入 GOOD，未来真实回忆仍从首次失败时间计算完整经过天数。这是业务近似：强化的记忆收益未进入模型，较长暂停使下一次模型经过时间偏长。不可通过偷偷改写 lastReview 或传入伪造日期掩盖。

为看清影响，使用同一旧状态、同一首次失败时间 tF 和完成时间 tC，比较以下仅用于诊断的策略：

| 策略 | 计算方式 | 意义 |
| --- | --- | --- |
| A 原生 | AGAIN@tF；实际 due=rawDue | 观察无保护时是否立即到期 |
| B 错误时间反例 | AGAIN@tC；实际 due 采用库建议 | 展示把强化时间计入首次回忆的数值偏差；不作为可推荐方案 |
| C 主候选 | AGAIN@tF；max(rawDue,tC+24h) | 保留真实首次评价、避免完成后立即复习 |

对同日完成（tC=tF+10min）、跨日完成（+2d）、长暂停（+30d），记录是否触发保护、延期时长、下一次实际到期和下一次 R/S/D。下一次用同一真实时刻（取各策略到期最大值再加1天）分别从各策略状态分叉 GOOD/AGAIN，避免把不同实际时间当成算法差异；再报告 C 在自己的实际到期时的结果。若同一状态且同一评价时间 A/C 的模型结果不同，说明业务 due 污染算法计算，应查原因。

另用已验证的固定成熟词状态，使原生建议时间晚于完成保护，确认不会错误缩短；用超长暂停（例如 400d）验证 365d 是原始建议间隔上限，不是整个任务跨暂停的时间上限。无需模拟大量用户。如 C 存在业务冲突、非法状态或明显依赖伪造时间，则不冻结；若仅存在预期模型近似，量化差异、明确风险，交由需求决策，不自创任意“误差不得超过几天”的科学阈值。若需研究末次无提示强化成功的独立算法事件，应另开范围，保留首次失败及完成统计，不在本轮直接采用。

## 5. 最小工程结构与证据

所有代码及实验文档位于本目录。建议单一 Maven 实验工程（普通 Java/JUnit 或 main 断言），增加应用等效 POM，使用同一源码和场景。不要创建正式 Spring 服务、数据库表、前端、完整学习队列或通用调度框架。业务事件模拟只实现完成、待办、保护、拒绝无效/重复事件所需最小状态。完整执行细节和命令见 [experiment-plan.md](experiment-plan.md)。

输出应包含每次真实调用的固定时间、评价、前后状态、R、原生与实际到期、事件身份、检查结果；按场景输出解释，而不是一堆日志。验证通过标准及选择结论见 [evaluation-rules.md](evaluation-rules.md)。
