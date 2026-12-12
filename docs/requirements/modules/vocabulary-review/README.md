# Readict 单词学习与复习模块 — 文档导读

版本：vNext Draft 0.3（文档结构迁移）｜日期：2026-12-10｜状态：六份功能规格及公共异常与生命周期正文已完成，整体需求未冻结

## 1. 模块简介

本模块将用户主动收藏的英文词汇转化为新词学习与到期旧词复习任务。首次学习固定经过三个阶段；旧词复习仅认识和不认识，遗忘后先选择再自主回忆。现行 V1.1 不包含复习，本目录是后续版本设计，不是实施批准或上线声明。

## 2. 文档地图

| 文档 | 权威职责 | 当前状态 |
| --- | --- | --- |
| [PRD.md](PRD.md) | 模块背景、目标、用户旅程、范围 | 第一批内容已迁入 |
| [FRS-RV-01](specifications/FRS-RV-01-学习任务管理.md) | 首页、选词、分组入口、结算与提醒 | 详细正文已编写，统计默认待评审 |
| [FRS-RV-02](specifications/FRS-RV-02-新词学习.md) | 新词三阶段与失败重置 | 详细正文已编写，待整体评审 |
| [FRS-RV-03](specifications/FRS-RV-03-旧词复习.md) | 旧词首次回忆及遗忘强化 | 详细正文已编写，待整体评审 |
| [FRS-RV-04](specifications/FRS-RV-04-题型与卡片交互.md) | 题型、学习材料展示、反馈及评价提交 | 已按第二轮实测更新 A1 细则，待整体评审 |
| [FRS-RV-05](specifications/FRS-RV-05-组内调度与进度.md) | 组内顺序、重现、进度及恢复 | 详细正文已编写，精确默认待评审 |
| [FRS-RV-06](specifications/FRS-RV-06-长期复习计划.md) | 到期条件、复习结果与长期计划 | 按 RV-EXP-02 实测更新；FSRS 推荐规则待整体评审 |
| [business-rules.md](business-rules.md) | 术语、学习对象、公共生命周期及跨功能约束 | 公共异常细则已完成，第一轮评审修订已登记 |
| [decisions.md](decisions.md) | 已确认决策、依据及待研究事项 | 原 D-01～D-10 保留 |
| [acceptance.md](acceptance.md) | 跨功能验收、候选用例及发布准入 | 原 35 项候选用例保留，未执行 |
| [选择题技术实验 RV-EXP-01](../../../../validation/technical/vocabulary-review/choice-generation/README.md) | OALD10 数据与多义项组合、自动评价 | 第二轮已执行；推荐 A1，自动工程验证达标，语义未评价，待产品评审 |
| [长期调度实验 RV-EXP-02](../../../../validation/technical/vocabulary-review/long-term-scheduling/README.md) | Java-FSRS 库兼容、实际算法行为及业务时间适配 | 23/23场景通过；ENGINEERING_FEASIBLE_WITH_OPEN_POLICY，真实学习效果未评价 |

## 3. 按任务阅读

| 目标 | 建议阅读顺序 |
| --- | --- |
| 第一次了解模块 | PRD → 公共规则 → 本页文档地图 |
| 新词学习开发设计 | FRS-RV-02 → 04 → 05 → 01、06 的相关依赖 → 公共规则及验收 |
| 旧词复习开发设计 | FRS-RV-03 → 04 → 05 → 01、06 → 公共规则及验收 |
| 选择题可行性 | FRS-RV-04 第3、8、11.1节 → RV-EXP-01 第二轮报告 → D-04/05 |
| 长期调度评审 | FRS-RV-06 → D-09 → [RV-EXP-02 技术验证](../../../../validation/technical/vocabulary-review/long-term-scheduling/README.md) |
| 首页、结算与提醒 | FRS-RV-01 → 05、06 → 验收 |
| 全流程验收 | acceptance.md → 各规格的对应需求 → 实际验证证据 |

公共异常与生命周期：优先阅读 [公共业务规则第5～10节](business-rules.md)，包括 RV-COMMON-001～013、7个完整用例、验收追踪及 L-P01～08 决策。关联规格保留正常学习流程定义，不另外建立冲突的异常规则。

[第一轮需求评审及修订记录](review-round-01.md)：用户确认单条语境、04:00学习日、正常学习不放弃，并按推荐修复资料异常阻塞。[第二轮评审及修订记录](review-round-02.md) 已完成；跨规格联动以 [业务状态与事件转换](business-state-transitions.md) 为共同依据。[第三轮评审及修订记录](review-round-03.md) 已完成；组终态、跨组取消、系统异常暂缓及 STAT-01～10 统一见业务状态契约。实施检查和待批准细则见 [第八阶段实施计划](../../../technical/architecture/vocabulary-review/08-implementation-plan.md)。开发路径见 [任务导读](../../../technical/implementation/vocabulary-review/README.md)，首项为 [RV-DEV-01](../../../technical/implementation/vocabulary-review/RV-DEV-01.md)。

## 4. 文档维护规则

PRD 负责背景、目标、整体旅程和范围；详细行为由对应 FRS 定义，公共规则仅定义跨功能约束。其他文档可作简要概述，但不另立规则。决策记录说明选择及确认状态，不替代当前规格。若发现不同文档冲突，先暂停受影响设计或实施，核对批准记录并同步修订权威文档，不由开发者自行选择。

保留已有 D-01～D-10 与 AC-RV-01～35 编号；后续编写详细规格时按 RV-TASK、RV-NEW、RV-OLD、RV-CARD、RV-QUEUE、RV-SCHEDULE 分配稳定需求编号，验收引用需求编号，任务引用规格及验收编号。FRS-RV-02 已登记 RV-NEW-001～010，FRS-RV-03 已登记 RV-OLD-001～013，FRS-RV-04 已登记 RV-CARD-001～015，FRS-RV-05 已登记 RV-QUEUE-001～015，FRS-RV-01 已登记 RV-TASK-001～014；FRS-RV-06 已登记 RV-SCHEDULE-001～015。

每份详细规格按照功能目的、使用场景、整体流程、用户操作与系统响应、分支异常、完整用例、验收条件及依赖编写；简单规则不机械扩写。技术方案在 [技术目录](../../../technical/README.md)，交互设计在 [UX 目录](../../../ux/README.md)，实际实施证据在 [验证目录](../../../../validation/README.md)；尚未创建本模块的正式交互、技术或开发交付基线。

## 5. 迁移与后续工作

原 [主 PRD](https://github.com/fcj0633/readict-design/blob/95ad2584c90b499d1723132c38b381d61608856a/docs/requirements/prd/PRD-vNext-vocabulary-study-review-DRAFT.md) 和 [配套清单](https://github.com/fcj0633/readict-design/blob/95ad2584c90b499d1723132c38b381d61608856a/docs/requirements/prd/PRD-vNext-vocabulary-review-decisions-and-cases.md) 保留于 Git 历史；旧文件路径改为导航页。原第 1～4 章主体进入 PRD，第 5 章公共概念和生命周期进入公共规则，具体功能规则归入六份规格；原第 6～15 章尚未编写的安排已迁入各文档的后续编写范围。原选择题实验方案独立存放，35 项候选验收与 10 项决策保持原编号。

FRS-RV-01～06、公共规则、两项专项工程验证、可交互原型及详细技术设计均已形成。第八阶段任务包已编写，隔离验证可从 RV-DEV-01 开始。精确业务默认、模型策略、时区及历史政策的批准门槛见实施计划。A1 语义质量、使用真实服务的原型交互及正式应用验收仍待相应任务验证。
