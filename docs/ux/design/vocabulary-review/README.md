# 单词复习模块 UI/UX 设计

日期：2026-12-12｜设计版本 UX-RV 0.1｜待原型体验确认，非正式应用实现。

## 阅读顺序与用途

1. [UI/UX 详细设计规格](design-spec.md)：本轮主要交付，决定页面、布局、样式、信息层级、交互状态、异常反馈、响应式和可访问性。Agent 应直接按此实现，不自行再做三套视觉方案。
2. [Agent 原型实施与验收指南](prototype-guide.md)：具体原型范围、Mock 数据、演示路径、工程边界和交付检查；完成后由用户体验并评审。

## 基线与优先级

- 需求基线：readict-design [8a8ab4c](https://github.com/fcj0633/readict-design/commit/8a8ab4c5eeb5b560a1da270b87b405d0e8f1ef2f)，见 [模块PRD](../../../requirements/modules/vocabulary-review/PRD.md)、[题型规格](../../../requirements/modules/vocabulary-review/specifications/FRS-RV-04-题型与卡片交互.md)、[任务管理](../../../requirements/modules/vocabulary-review/specifications/FRS-RV-01-学习任务管理.md)、[统一业务契约](../../../requirements/modules/vocabulary-review/business-state-transitions.md)、[公共规则](../../../requirements/modules/vocabulary-review/business-rules.md)。
- 实际前端：readict-app [8bf7854](https://github.com/fcj0633/readict-app/commit/8bf7854e4a78aac08d252bbf702286301216c726)。设计依据为源码而非旧阅读器概念稿，未启动正式应用做截图核验。
- 竞品依据：[已有不背单词体验报告](../../research/vocabulary-review/phase-01/reports/bubeidanci.md)、[综合体验分析](../../research/vocabulary-review/phase-01/reports/competitive-experience-analysis.md)。只借鉴本仓已记录的回忆、反馈、纠错与结算，不照搬三档评价、拼写或广告。
- 需求决定业务语义，本规格决定如何呈现。遇到冲突按需求与已确认决策执行并登记，不擅自变更。数值布局和新增视觉默认属于设计推荐，需原型确认；未冻结整体需求、未修改正式应用或旧设计资产。

首版选定无边框、居中限宽的专注学习页，首页与结算沿用应用外壳视觉语言。先做隔离的 React Mock 原型，再根据体验完善 UI；正式数据、接口、事务、算法集成留技术设计。

首版可交互原型已实现，启动及演示路径见 [原型 README](../../../../prototypes/vocabulary-review-ui/README.md)，实际浏览器检查见 [验收记录](../../../../prototypes/vocabulary-review-ui/validation/README.md)。
