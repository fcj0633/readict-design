# RV-EXP-02 FSRS 长期复习算法工程适配验证

2026-12-10｜v0.1｜设计完成，未实施、未执行、未冻结。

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
| [results/README.md](results/README.md) | 真实执行结果归档入口（当前无结果） |

需求依据：[FRS-RV-06](../../../../docs/requirements/modules/vocabulary-review/specifications/FRS-RV-06-长期复习计划.md) 第 8、11 节及 [D-09](../../../../docs/requirements/modules/vocabulary-review/decisions.md)。实验参数是候选，不修改正式需求。使用设计仓库中的独立 Maven 工程，不修改 readict-app，不启动 Spring Boot 服务、不连接数据库，不训练模型，不要求人工评分或大规模测试。工程验证通过不等于已证明记忆效果最优，也不等于上线批准。
