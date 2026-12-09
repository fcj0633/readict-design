# 选择题实验结果归档

状态：NOT_RUN（2026-12-09）。尚无真实数据运行、生成题目或人工审核，不能使用本目录作为通过证据。

每次实际运行在独立 run-id 子目录归档 run-manifest.json（源码提交、数据摘要、规则、种子、样本摘要、环境、运行状态）、inventory-summary.json、generation-summary.json、review-summary.json（完成/失败/待复核数）、failure-analysis.md、REPORT.md、checksums.json（公开证据摘要）。公开结果保留必要 ID 和自写评语、聚合指标，不提交原词典全文、完整选项或个人阅读原句。私有文件及其摘要引用留 .local 对应 run 目录；公开报告记录本地相对路径及 SHA256，便于本人复核。

未执行、输入阻断、人工未审、规则失败和真实通过须明确区分。不生成空的 PASS 报告，不覆盖历史结果。报告应指出实际执行的阶段、未完成的阶段、是否达到候选准入标准及后续建议。
