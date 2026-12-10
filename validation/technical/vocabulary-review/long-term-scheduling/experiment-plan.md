# RV-EXP-02 实验执行计划

2026-12-10｜v0.2｜已执行，23/23逻辑场景通过，见 [结果](results/20261210-01/README.md)。以下保留原计划和固定输入；实际命令见 [README](README.md#实际运行)。技术原理见 [技术设计](technical-design.md)，判定见 [评价标准](evaluation-rules.md)。

## 1. 实施顺序与目录

本次采用必要的固定场景自动验证，不做大规模压力、完整业务集成或人工评分。只允许修改 readict-design 的本实验及相应报告；readict-app 只读。

~~~text
long-term-scheduling/
  README.md
  technical-design.md
  experiment-plan.md
  evaluation-rules.md
  pom.xml                 # 已实现，独立 Maven 实验
  pom-app-compat.xml      # 已实现，实际应用等效依赖环境
  src/test/java/...       # 复用同一核心探针，少量测试/辅助模拟
  results/
    README.md
    YYYYMMDD-NN/          # 新运行证据
  .local/                 # 临时完整日志，不提交
  target/                 # 构建产物，不提交
~~~

以下接口和执行步骤现已实现，实际执行结果见 results/20261210-01。优先一组参数化测试而非每种排列写一个类。使用 Java 21，显式时钟/Instant，关闭 fuzzing，所有数据合成，不需要词典、真实用户账号或网络服务（依赖下载除外）。

| 步骤 | 产出及停止条件 |
| --- | --- |
| P0 锁定输入 | 记录实际 app 提交、POM 差异、JDK/Maven、FSRS POM/JAR 与摘要、模型参数；缺依赖则 BLOCKED_INPUT |
| P1 E1 | 独立和应用等效依赖树，真实调用/状态恢复结果；独立环境无法运行则停止 E2/E3，应用环境单独失败则可保留独立行为诊断但不宣称集成通过 |
| P2 E2 | 固定序列和独立公式参考比对，明确具体状态与日期 |
| P3 E3 | 小型事件/时间适配模拟，比较候选时间规则及反例 |
| P4 汇总 | 自动断言、原始数据、典型数值解释、S-P01～10 决策建议；必要重复执行核对确定性 |

## 2. 固定场景

统一 t0=2026-01-01T12:00:00Z，初始 Card 显式 ID、due=t0、LEARNING，首次 GOOD。默认参数见技术设计。除特别标明外，所有轨迹相互独立；每条从全新初始状态或该条明确的已验证状态开始。时间用固定 Instant 加 Duration；不读取系统当前日期。不得为让检查通过删除失败场景。

### E1：兼容性与状态恢复

| ID | 输入及操作 | 必须检查 |
| --- | --- | --- |
| E1-01 | 独立 POM Java 21，解析指定 FSRS 发行包，构建 Scheduler、创建 Card、GOOD | 编译/执行成功，REVIEW、非空有限 S/D、真实返回 due/log；记录依赖版本 |
| E1-02 | 应用等效 POM 下运行同一核心探针，调用库 JSON 往返 | 依赖管理实际生效，无链接/序列化异常；记录 effective-pom 及 Jackson 解析路径 |
| E1-03 | GOOD 后 Card JSON 往返，以及独立字段重建 REVIEW Card；在相同 t0+3d 调用 GOOD | S/D、state、step、lastReview、原生 due 一致；内部 ID 显式；原对象不变 |
| E1-04 | 独立环境与应用等效环境对同一固定调用比对 | 配置相同则语义输出一致；不比较运行耗时等无关信息 |

### E2：真实算法固定轨迹

| ID | 输入 | 验证目标 |
| --- | --- | --- |
| E2-01 | 新 Card GOOD@t0 | S=3.2602，D 按参考值，REVIEW/step=null，原生间隔3天 |
| E2-02 | 同一初始状态分叉：0、1、3、30 完整天 GOOD；30天 AGAIN | 与技术设计参考表及未舍入公式核对；真实 R/S/D/间隔 |
| E2-03 | 初始化后按各次原生 due 连续 GOOD 6 次 | 连续学习的实际间隔轨迹；检查具体公式、合法边界，不要求每次整数间隔严格递增 |
| E2-04 | 同一初始 Card 按原生 due 连续 AGAIN 4 次 | 保持 REVIEW；D/S 更新与 1天最小间隔；不进入分钟级重学 |
| E2-05 | 连续 GOOD 3 次后，在原生 due 上 AGAIN，再按新 due GOOD | 成熟记忆遗忘与后续恢复，非新卡初始化 |
| E2-06 | 初始 Card 在 t0+30d 的 GOOD/AGAIN（复用 E2-02） | 使用真实 30 天而非原计划3天；无自动失败，两个结果分开 |
| E2-07 | 同一初始 Card，直接在 t0+24h-1s、+24h、+24h+1s GOOD 和 AGAIN | 0/1/1 个完整天；短期与跨日公式，边界无时间伪造 |
| E2-08 | 默认 365 与仅用于对照的 36500 上限，连续 GOOD 至首个未封顶间隔>365（至多30次），共享同一前缀和评价时刻 | 证明确实触发上限、原始建议封顶；若没有触发则用显式合法 REVIEW 状态构造额外探针，记录构造状态 |
| E2-09 | 同一固定状态/时刻/评价在新 Scheduler 及独立进程中复现 | 语义结果一致，不依赖墙上时钟、随机数或调用顺序 |

仅 E2-02、E2-07 及初始值需要独立公式核对；其余复用必要范围、时间和状态断言。E2 的不足 24h 等直接库探针不表示产品允许提前复习。

### E3：最小业务适配验证

| ID | 输入及过程 | 预期 |
| --- | --- | --- |
| E3-01 | 新词收藏、阶段1/2通过、第三阶段失败后重练，最终正式完成；重复提交同一事件 | 之前0次算法调用；完成后1次 GOOD 初始化、1个有效计划，不等整组结束 |
| E3-02 | 首次原生间隔与首日限制，两种分叉分别在自身到期 GOOD/AGAIN；同一固定后续时刻再分叉 | 模型初始状态不变、实际到期按 min 规则；说明后续数值差异来源 |
| E3-03 | 到期首次认识，答案核对通过并提交；另一路认识后记错并提交 | 第一种 GOOD 完成一次，第二种首次 AGAIN 固定且暂未完成 |
| E3-04 | 首次 AGAIN、选择题成功、自主失败、选择题成功、自主成功 | 强化前/中无新计划；最后1次 AGAIN 更新、1次完成；练习次数与长期事件分离 |
| E3-05 | 同一旧状态 tF=t0+14d 首次失败，完成 tC 分别 +10min、+2d、+30d；A/B/C 策略 | 保存首次评价、原始建议、实际到期、保护差；下一次同一真实时刻的 GOOD/AGAIN 分叉；C 自身到期观察 |
| E3-06 | E2-05 已验证成熟状态中选择可使原始 due 晚于完成保护的失败分支；再测 +400d 暂停 | 不缩短原建议；原始间隔上限与跨日保护分离；必要时构造合法固定状态并记录 |
| E3-07 | 精确到期前1秒、等于、后1秒；另以 Asia/Shanghai 的23:00→次日08:00 显示，再换 UTC、America/Los_Angeles | 精确比较不随时区改变；跨午夜不足24h 不等于算法1天；正常任务未到期拒绝 |
| E3-08 | 首次遗忘暂停未完成、材料暂不可用、旧任务未完成数日 | 保留原任务/首次时间/待办，不自动生成新计划、完成或失败 |
| E3-09 | 同一 event 重试、冲突评价、过期任务迟到请求；取消收藏后重新收藏、新身份；另一用户同 lemma | 重复不更新；旧请求不作用于新状态；不同用户与收藏隔离；未到期/时间倒退拒绝 |
| E3-10 | 模拟一次计算或保存失败（提交前故障），随后恢复原事件；另模拟已提交但响应丢失 | 最终有效状态与完成事件一次、无假成功/假遗忘；重试计算次数可多于1，必须区分计算尝试与生效次数 |

E3 是单线程内存模拟，用事件集合和状态映射验证业务契约；不能把模拟重复请求当作真实数据库并发测试。故障注入只验证设计语义，实际事务、持久化、跨进程并发留正式工程。对于原组 A 已完成而再次到期，只需核对任务身份可区分、不修改原完成记录，不再实现 FRS-RV-05 整个队列。

## 3. 运行方式

建议两个 POM 位于同一目录，共享测试源码，分别配置不同 target 输出目录，避免互相覆盖。固定必要插件版本及 Java release=21，输出目录由属性传入。以下是需要实现并在 README 更新为真实可运行命令的目标调用方式（Windows PowerShell 示例）：

~~~powershell
# 在本实验目录执行；run-id 使用新的目录，不覆盖历史
java -version
mvn -version
mvn -B -f pom.xml help:effective-pom "-Doutput=.local/standalone-effective-pom.xml"
mvn -B -f pom.xml dependency:tree "-DoutputFile=.local/standalone-dependency-tree.txt"
mvn -B -f pom.xml clean test "-Drv.output=.local/run-01/standalone"
mvn -B -f pom-app-compat.xml help:effective-pom "-Doutput=.local/app-effective-pom.xml"
mvn -B -f pom-app-compat.xml dependency:tree "-DoutputFile=.local/app-dependency-tree.txt"
mvn -B -f pom-app-compat.xml clean test "-Drv.output=.local/run-01/app-compat"
# E2/E3 只须在独立环境完整运行；应用环境复用 E1 核心探针
# 另开进程重跑独立环境，输出到 .local/run-01/replay，对照规范化语义摘要
~~~

执行者应先建立 .local 目录并检查每步退出码；若 Maven 不可用则记录，不用 mock 输出替代。E1 探针可以使用 Maven profile 或 test 过滤选择；最终报告必须写出实际执行的命令、环境及哪些场景未运行。配置、来源摘要及实际 Maven 依赖树必须留证据。

## 4. 输出与报告

每条真实算法调用记录 scenarioId、step、fixtureId、rating、reviewAt、before/after 的 D/S/state/step/lastReview/due、完整 elapsedDays、复习前 R（初始无历史记 NA）、原生间隔、业务 actualDue、firstRecallAt/completedAt（适用时）、调用/事件生效次数、断言结果。记录无法运行、异常及失败原因，不能只保存成功结果。

将可提交证据归档到新的 results/YYYYMMDD-NN/，建议：

| 文件 | 内容 |
| --- | --- |
| README.md | 用简单语言说明验证了什么、怎么做、实测结果、主要风险、推荐方案 |
| provenance.json | 源码与应用基线、实际发行包 SHA256、JDK/Maven、配置及执行命令 |
| dependency-summary.txt | 两环境依赖树关键内容与差异、实际 Jackson 版本；本地敏感路径脱敏 |
| algorithm-traces.jsonl | E1/E2 固定状态和真实输出 |
| time-adaptation.csv | E3 首次/跨日/逾期/保护对照结果 |
| verification.json | 场景级 PASS/FAIL/BLOCKED/NOT_RUN、独立参考比对和语义复现摘要 |
| decision-summary.md | 对 S-P01～10 逐项建议及剩余限制 |

可合并同类文件，不重复写大量报告。比较语义摘要时排序并排除耗时、运行目录、墙上时间、测试框架随机 ID；保留所有业务状态、日期、评价及断言。原始输入、配置与代码变更应可追溯。只提交真实证据和实验源码，不提交 target、依赖 JAR、临时日志、真实用户数据。
