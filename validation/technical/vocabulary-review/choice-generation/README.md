# RV-EXP-01 牛津词典多义项选择题生成实验

2026-12-09｜v0.4｜第一轮自动实验已完成，当前 AUTOMATED_COVERAGE_BELOW_TARGET，语义 NOT_EVALUATED。用户已取消人工评审，不再等待 ratings 文件；历史原始结果不改写。

## 当前结论与阅读入口

- [本轮执行分析与下一步](results/20261209-01/analysis-v0.4.md)：A/B 均79%覆盖，仅一题选项变化；主要瓶颈为未知POS、词形歧义和预算，不是干扰项筛选。当前全量前置条件上限约79.43%。
- [原始执行报告](results/20261209-01/README.md)：历史运行事实、统计及旧 PENDING_REVIEW 状态；其要求人工审核的后续步骤已被本版取消。
- [技术设计](technical-design.md)：多义项组合、全义项排除、A 基础精确过滤、B 额外包含及 bigram。
- [自动评价标准](evaluation-rules.md)：替代旧人工审核标准，保留80%覆盖门槛。
- [执行计划](experiment-plan.md)：实验 CLI、输入校验及复现步骤。

需求入口：[FRS-RV-04](../../../../docs/requirements/modules/vocabulary-review/specifications/FRS-RV-04-题型与卡片交互.md)、[决策](../../../../docs/requirements/modules/vocabulary-review/decisions.md)。

## 运行边界

已有代码使用 Python 标准库；本轮环境 Python 3.10.8 / Unicode 13.0.0。只读现有正式 OALD10 数据包，不改应用、数据库，不重建词典或引入模型。完整数据及题目留 .local，提交仅聚合、ID、摘要和自写分析。配置与数据版本冻结后复现；源定位重放不等于翻译语义核验。

后续优先以 A 为候选基线，研究未知POS的候选池与选项预算，按执行分析冻结独立样本。保留旧版 review-export、review.html 和评分导入程序作为历史工具，不要求执行、填写或改造。现有 summarize 可不传 --ratings，输出自动指标但仍有旧 PENDING_REVIEW 字段；下一轮调整汇总默认状态及自动验收逻辑，不伪造 P/S 或把空值填零。无需为取消人工审核而重复本轮实验。

原完整运行命令、参数及复现细节见 [执行计划](experiment-plan.md)；旧 README 可查 [第一轮提交](https://github.com/fcj0633/readict-design/blob/a86b646af6c1d0ffdb690f4a22d37578e7b3ec70/validation/technical/vocabulary-review/choice-generation/README.md)。本次更新只调整文档和决策口径，不修改实验算法、配置、历史结果或应用源码。
