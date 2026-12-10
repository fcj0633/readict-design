# 验证与证据

| 分类 | 入口 | 用途 |
|---|---|---|
| UI 验收 | [2026-11-18 报告](ui/2026-11-18/report.md) | Mock 界面的布局与交互验证；证据在相邻 evidence |
| 阅读器核心技术 | [实验报告](technical/reader-core/REPORT.md) | 实际 EPUB、CFI、选词、联网和兼容性实验 |
| 正式工程 M00 | [实施与验收记录](implementation/m00/README.md) | 应用提交 ced5f6e 的本机验收、截图和后续目录归档说明 |
| 正式工程 M01 | [实施与验收记录](implementation/m01/README.md) | 核心账号、本地模拟流程及固定 +86；真实通道待接入 |
| 正式工程 M02 | [实施与阻断记录](implementation/m02/README.md) | 6.0.6 全源枚举通过；提取质量未通过，未导入数据库 |
| M02 质量归因 | [2026-11-21 分析验证](implementation/m02/quality-analysis-2026-11-21/README.md) | 双读取路径、技术／源内容问题、样本实验及后续修复建议 |
| M02 r3复验 | [2026-11-21 修复与复验](implementation/m02/extractor-r3-2026-11-21/README.md) | 57项测试通过、两次全量一致；整体质量仍阻断 |
| 目录迁移 | [迁移记录](migration/2026-11-18/README.md) | 文件完整性、路径与新位置运行验证 |

报告必须区分真实接口、模拟数据和未验证项。截图、失败记录与原始响应支持具体结论，不以构建通过替代功能/兼容性证明。

UI 新输出默认在原型 .artifacts/ux 中，确认归档时复制选定证据到新的日期/运行目录并建立报告。已有技术实验 evidence 为历史基线，重跑前先保存并按日期归档新结果，防止报告与证据错配。临时测试目录和依赖不提交。

- [正式工程 M06 实施记录](implementation/m06/2026-11-25-local/README.md)：收藏事务、回执、并发、删书保留及浏览器流程；自建词条／样书，与真实词典质量验收区分。

- [M07 翻译组件真实 API 选型验证](technical/translation/README.md)：阿里云通用翻译、Qwen-MT-Flash、Hy-MT3-Pro；20条固定语料、真实调用、匿名评审、延迟与计费，当前仅设计待执行。

- [RV-EXP-01 牛津词典数据可用性与纯规则选择题实验](technical/vocabulary-review/choice-generation/README.md)：基于正式 OALD10 包的独立实验；第二轮自动验证已执行，推荐 A1 候选，语义未评价。

- [RV-EXP-02 FSRS 长期复习算法工程适配验证](technical/vocabulary-review/long-term-scheduling/README.md)：真实 Java-FSRS 依赖、核心行为及业务时间策略的最小自动验证；已实施执行，23/23逻辑场景通过，ENGINEERING_FEASIBLE_WITH_OPEN_POLICY，候选策略待整体评审，真实学习效果未评价。
