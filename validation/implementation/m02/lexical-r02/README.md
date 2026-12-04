# M02-R02 实验与验收证据

总报告：[词典数据源与查询技术选型报告](../../../../docs/technical/research/M02-R02-词典数据源与查询技术选型报告.md)。

复现入口在 `readict-design/lexical-lab/README.md`。这里保存可提交的输入摘要、冻结样本定位、独立参考、显式 AI 判断、矩阵、性能和研究结论。原文、完整词义、逐词原始结果、上游检出、数据库和依赖只留在忽略目录。

- `source-inventory.json`、`upstream-lock.json`、`upstream-project-review.md`：输入与源码证据。
- `sample-freeze.json`、`frequency-freeze.json`、`context-reference-freeze.json`：冻结评价口径。
- `corpus-summary.json`、`epub-failure-diagnostic.json`：全部输入尝试及失败。
- `dictionary-coverage.json`：T0/T1/T2 全量；`morphology-comparison.json`：300 语境的 3×5 矩阵。
- `context-review-summary.json`、`context-review-results.json`：AI 语义初审及不确定性；不是人工验收。
- `navigation-candidate-probe.json`：无类型导航的候选可达性，不是身份或有效覆盖证明。
- `combined-dictionary-comparison.json`、`supplement-semantic-audit.json`：组合结构收益和新增含义抽查。
- `offline-index-summary.json`、`performance-summary.json`：实际离线索引与实验 SQLite 性能。
- `projection-replay-validation.json`、`review-evidence-rebinding.json`：最终查询闭包重放与审核地址一致性。
- `decision.md`、`next-development-plan.md`：优先建议及最小补充工作；`run-manifest.json` 关联本轮摘要。

`structure-statistics.json` 是适配演进中的全源结构快照，内容角色计数不作为最终语义覆盖；最终查询数据已由当前适配器直接从原始输入重放验证。新运行应归档本轮证据，不能改写冻结样本后沿用本轮结论。
