# 单词复习模块技术设计

2026-12-12｜概要、详细设计与第八阶段实施准备已形成｜应用实现和正式验收待开展。

- [01 系统概要设计](01-system-design.md)：实际源码、架构、职责、领域模型、核心流程、事务边界、技术取舍及后续任务。
- [02 学习任务与状态详细设计](02-learning-task-and-state.md)：身份、显式生命周期初始化、阶段与终态、正式事件、跨组恢复、取消及状态不变量；待整体技术评审。
- [03 组内调度详细设计](03-group-scheduling.md)：独立waitOrder与P-last间隔、当前题占用、暂停与暂缓、固定结算及需求轨迹复核（0.2修正恢复队尾）；待整体技术评审。
- [04 学习材料与题目生成详细设计](04-question-generation.md)：实际词典材料、A1组合/索引/抽样、冻结题面与判分、代次和异常；待整体技术评审。
- [05 长期复习计划详细设计](05-long-term-scheduling.md)：真实FSRS适配、完整模型恢复、版本配置、原生/实际到期、计划代次、首次评价、时间与原子更新；候选策略及有效发生时间待评审。
- [06 统一数据模型详细设计](06-data-model.md)：基于真实V1～V12、收藏物理删除、九表聚合、唯一约束、查询、迁移及历史；附[DDL草案](06-schema-draft.sql)，未执行正式迁移。
- [07 API与一致性详细设计](07-api-and-consistency.md)：接口DTO、读/写分离、两阶段题面准备、幂等回执、重开栅栏、正式事务、锁顺序及时间确认口径；有效时间候选仍待批准。
- [08 实施计划](08-implementation-plan.md) 带实施准备度、剩余批准、复用矩阵和验收索引。按 [任务导读](../../implementation/vocabulary-review/README.md) 从 [RV-DEV-01 隔离验证与持久化基础](../../implementation/vocabulary-review/RV-DEV-01.md) 开始。

基线：[应用 8bf7854](https://github.com/fcj0633/readict-app/commit/8bf7854e4a78aac08d252bbf702286301216c726)、[设计与原型 c46b4b4](https://github.com/fcj0633/readict-design/commit/c46b4b4c94862101e3936dc8dc14f6c743e70a99)；[需求](../../../requirements/modules/vocabulary-review/README.md)、[统一业务契约](../../../requirements/modules/vocabulary-review/business-state-transitions.md)、[UI设计](../../../ux/design/vocabulary-review/README.md)、[原型验收](../../../../prototypes/vocabulary-review-ui/validation/README.md)。

维持 Java 模块化单体、React 前端、同一 MySQL。先确定职责和领域模型，再定表与接口；不引入微服务、Redis、MQ、通用工作流或事件溯源。当前仅新增增量设计，不修改正式 V1.1 基线、readict-app 或数据库。
