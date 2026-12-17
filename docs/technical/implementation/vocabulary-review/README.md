# 单词复习开发任务与进度

2026-12-13｜第八阶段任务包｜RV-DEV-01～08 已完成隔离验收

先读 [实施计划及批准记录](../../architecture/vocabulary-review/08-implementation-plan.md)，再打开 **[RV-DEV-01](RV-DEV-01.md)**。任务以[应用基线 8bf7854](https://github.com/fcj0633/readict-app/commit/8bf7854e4a78aac08d252bbf702286301216c726) 和[详细设计基线 0d010df](https://github.com/fcj0633/readict-design/commit/0d010df438533a766baa9bcd8a3969d56941c0fe) 为起点。每次开工先核对当前应用提交与本任务依赖的文件。正式交付基线待相应批准后按 [handoff 模板与索引](../../../handoffs/README.md) 发布。

## 独立增量

[RV-SCOPE-01 按来源书籍学习新词](RV-SCOPE-01.md) · 旧词复习继续覆盖全部到期单词。

## 路线和进度

| 任务 | 依赖 | 开工或进入下一步的条件 | 状态 | 实现提交 / 验证证据 |
| --- | --- | --- | --- | --- |
| [RV-DEV-01 隔离验证与持久化基础](RV-DEV-01.md) | 无 | 先核实 `readict_test` 和实装版本。RV-P05 迁移所需最小数据政策、RV-P06 技术签收及核心 DB 检查完成后，移交持久化基线。 | 完成 | [eb1fe93](https://github.com/fcj0633/readict-app/commit/eb1fe93355176ed01d2281fb172aac6414a17937) · [隔离与应用验证记录](../../../../validation/implementation/vocabulary-review/rv-dev-01/README.md) |
| [RV-DEV-02 状态机、写入协调与回执基础](RV-DEV-02.md) | 01 | 状态机、协调及回执已通过定向验收。 | 完成 | [7a6ba05](https://github.com/fcj0633/readict-app/commit/7a6ba0506a55acbbf67f0d2060d4e0767d5f3179) · [验证与调用契约](../../../../validation/implementation/vocabulary-review/rv-dev-02/README.md) |
| [RV-DEV-03 建组、调度与收藏协作](RV-DEV-03.md) | 02 | RV-P02/P05 本阶段细则已批准，组与收藏事务已通过定向验收。 | 完成 | [90177be](https://github.com/fcj0633/readict-app/commit/90177be3cb22ded691c1eb8510b7965ca8af6a7b) · [验收与调用契约](../../../../validation/implementation/vocabulary-review/rv-dev-03/README.md) |
| [RV-DEV-04 可信词典材料、A1 与题面发布](RV-DEV-04.md) | 03 | RV-P01/P05 本阶段细则已批准，固定样本和版本竞争通过。 | 完成 | [2826eaf](https://github.com/fcj0633/readict-app/commit/2826eaf25a8e6732b84335f9bb16b5fdeb83fe57) · [验收与 06 交接](../../../../validation/implementation/vocabulary-review/rv-dev-04/README.md) |
| [RV-DEV-05 FSRS 适配与计划恢复](RV-DEV-05.md) | 02 | RV-P03 已批准，实际应用的完成计算、资格核验及真实 MySQL 跨进程恢复通过。 | 完成 | [d4475f6](https://github.com/fcj0633/readict-app/commit/d4475f669e276379039a6fc70217ba25b09208e8) · [验收与 06 交接](../../../../validation/implementation/vocabulary-review/rv-dev-05/README.md) |
| [RV-DEV-06 作答、原子提交与完整 API](RV-DEV-06.md) | 04、05 | RV-P02/P03/P04/P05 受影响契约关闭。真实并发与正常 API 可交给前端。 | 完成 | [311818a](https://github.com/fcj0633/readict-app/commit/311818ac90ccea77655c272470ed79bc4693604f) · [验收记录](../../../../validation/implementation/vocabulary-review/rv-dev-06/README.md) · [正式 API 交接](../../../../validation/implementation/vocabulary-review/rv-dev-06/api-handoff.md) |
| [RV-DEV-07 正式前端接入](RV-DEV-07.md) | 06 | 已批准的时区和界面口径可由真实 API 验证，登录后完整学习及恢复通过。 | 完成 | [15582c1](https://github.com/fcj0633/readict-app/commit/15582c1c7d7cf51503fbae95124fb7c6d56c6c8a) · [浏览器验收与截图](../../../../validation/implementation/vocabulary-review/rv-dev-07/README.md) |
| [RV-DEV-08 集成验收与部署恢复说明](RV-DEV-08.md) | 07 | 核心真实验收和恢复通过，记录首版发布决定及遗留限制。 | 完成（隔离验收） | [5d17c42](https://github.com/fcj0633/readict-app/commit/5d17c424aa2b36e4d04f2e5037a1f259d5df43de) · [08 验收记录](../../../../validation/implementation/vocabulary-review/rv-dev-08/2026-12-13/README.md) · [部署与恢复](../../../../validation/implementation/vocabulary-review/rv-dev-08/2026-12-13/deployment-and-recovery.md) |

本机 `readict_dev` 已在独立授权下迁移到 V14 并通过启用冒烟。正式运行范围见 [本机启用记录](../../../../validation/implementation/vocabulary-review/rv-dev-08/2026-12-13-dev/README.md)。

关键路径为 `01 → 02 → 03 → 04 → 06 → 07 → 08`。并行路径为 `02 → 05 → 06`。04 与 05 的交付接口由 [04 §11](../../architecture/vocabulary-review/04-question-generation.md)、[05 §5、12](../../architecture/vocabulary-review/05-long-term-scheduling.md) 和 [07 §7–8](../../architecture/vocabulary-review/07-api-and-consistency.md) 约定。中间任务成果可合入支撑后续开发，复习入口整体开放须通过 08。

## 执行和更新约定

1. 使用任务页中的固定源码链接定位现有实现。更新实际起点提交，核对相关决定和已验收依赖。遇到已确认需求与实现冲突，定位来源与影响，先修正受影响的技术契约。候选决定按 [实施计划 §3](../../architecture/vocabulary-review/08-implementation-plan.md) 记录批准人、日期和证据。
2. 一个完整开发任务原则上一个清晰的应用实现提交。阶段记录、截图和验证证据归入设计仓库 [validation/implementation](../../../../validation/README.md) 的对应模块路径，应用提交引用任务号及设计提交。遵循两仓库协作规则，保留用户改动，分别提交各自文件。
3. 状态使用“可开始 / 进行中 / 阻塞 / 完成”。阻塞时列实际缺项、影响的后续任务及可先做的验证。完成须满足本任务必要验收，记录真实环境、命令、结果及证据，失败、未执行和模拟分别标明。
4. 每项完成报告包含 **实现能力、复用的设计/实验、实际改动路径、执行的必要验证、尚未解决的问题、是否满足下一项开工条件**。回填本表的应用提交 SHA 和证据路径。可选优化单独进入待办。
