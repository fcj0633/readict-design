# RV-EXP-02 FSRS 长期复习算法工程适配验证

2026-12-10｜v0.2｜已实施并运行，23/23逻辑场景通过，ENGINEERING_FEASIBLE_WITH_OPEN_POLICY；真实学习效果NOT_EVALUATED，候选产品策略未冻结。

[本轮结果与S-P01～10建议](results/20261210-01/README.md)：真实FSRS1.0.0在独立/应用等效环境通过；首次原生3天、1天适配、跨日保护、完整24小时、状态恢复及内存事件映射已验证。长暂停的模型近似有明确数值，建议进入正式技术设计和政策评审。

## 为什么要做本实验

Readict 的新词三阶段学习及旧词遗忘强化已经有独立流程。现在需要一个算法计算：一个词学完以后何时复习、认识或不认识后如何调整间隔。前期调研推荐 Java-FSRS 的 FSRS-6 实现，但源码能表达某项能力，不等于真实 Maven 依赖及业务适配已经通过。

本轮不再比较大量算法，不验证真实人群记忆效果。只回答三个问题：

| 实验 | 需要确认什么 |
| --- | --- |
| E1 真实库兼容 | Java 21/Maven 能否调用实际发布包，应用依赖管理下能否运行和恢复记忆状态 |
| E2 核心计算 | 关闭短期步骤后，Good/Again、首次计划、连续回忆、遗忘、逾期及间隔上限是否按源码预期执行 |
| E3 业务适配 | 首次学习只初始化一次、首次遗忘不被强化覆盖、跨日恢复及到期保护是否可实施，时间语义是否有不可接受的冲突 |

## 阅读与实施入口

| 文档 | 作用 |
| --- | --- |
| [technical-design.md](technical-design.md) | 实验背景、实际技术、源码、时间适配与设计原因 |
| [experiment-plan.md](experiment-plan.md) | 开发顺序、固定场景、预期、运行命令及证据 |
| [evaluation-rules.md](evaluation-rules.md) | 自动验收、通过/阻断定义、候选参数决策 |
| [results/README.md](results/README.md) | 真实执行结果归档入口 |

需求依据：[FRS-RV-06](../../../../docs/requirements/modules/vocabulary-review/specifications/FRS-RV-06-长期复习计划.md) 第 8、11 节及 [D-09](../../../../docs/requirements/modules/vocabulary-review/decisions.md)。实验参数是候选，不修改正式需求。使用设计仓库中的独立 Maven 工程，不修改 readict-app，不启动 Spring Boot 服务、不连接数据库，不训练模型，不要求人工评分或大规模测试。工程验证通过不等于已证明记忆效果最优，也不等于上线批准。

## 实际运行

Java21、Maven3.9.14；结果核对脚本使用PowerShell7.2+。两个POM共享同一测试源码，pom-app-compat.xml复制应用 `8bf7854` 的父POM/属性/全部依赖并加入FSRS，不包含启动应用或mysql-it插件。更新应用基线后须重新核对依赖差异，不能把本轮结果外推到任意版本。

在本目录执行，run-id换成新的目录，禁止覆盖历史。每个测试套件拒绝复用已有检查文件。

```powershell
$run = '.local/my-new-run'
java -version
mvn -version
mvn -B -f pom.xml help:effective-pom "-Doutput=$run/standalone-effective-pom.xml"
mvn -B -f pom.xml dependency:tree "-DoutputFile=$run/standalone-dependency-tree.txt"
mvn -B -f pom.xml test "-Drv.output=$run/standalone"
if ($LASTEXITCODE -ne 0) { throw '独立实验失败' }
mvn -B -f pom-app-compat.xml help:effective-pom "-Doutput=$run/app-effective-pom.xml"
mvn -B -f pom-app-compat.xml dependency:tree "-DoutputFile=$run/app-dependency-tree.txt"
mvn -B -f pom-app-compat.xml test '-Dtest=CompatibilityTest' '-Drv.mode=app-compat' "-Drv.output=$run/app-compat"
if ($LASTEXITCODE -ne 0) { throw '应用等效实验失败' }
mvn -B -f pom.xml test "-Drv.output=$run/replay"
if ($LASTEXITCODE -ne 0) { throw '复跑失败' }
./verify-results.ps1 -Standalone "$run/standalone" -AppCompat "$run/app-compat" -Replay "$run/replay" -Output "$run/verification.json"
```

上述命令只编译/运行本实验，不启动服务或连接数据库；模型21参数和时间固定在Probe.java，实际配置见结果model-config.json，变更参数须新版本/新结果目录。核对脚本执行E1-04、完整23场景分母及独立进程内容比较，不要求人工评分。所有输入为合成用户/收藏/事件ID，内部cardId1不承担应用全局身份。

本机实际目录 `.local/20261210-01/standalone-verified`、`app-verified`、`replay`；早期失败和修复前输出保留，不覆盖。归档见results/20261210-01，完整上游检出、依赖和日志不提交。原始JSON保留全部数值；独立公式容差1e-8，不用舍入隐藏差异。
