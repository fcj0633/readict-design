# RV-EXP-01 牛津词典多义项选择题生成实验

2026-12-10｜v0.5｜第二轮已执行四配置对照，推荐候选 A1（未知词性通用池、40码点）。自动工程验证达标，语义质量 NOT_EVALUATED；不是产品上线批准。第一轮配置及原始结果完整保留。

## 第二轮结果与运行

[第二轮报告](results/20261210-02/README.md)：旧100词回归 A0/A1/A2/A3 分别79/87/80/89题；排除首轮120目标后均匀抽取的新1000词分别788/944/792/953题。推荐A1的两额外种子各27/30；独立核对来源、完整组、精确排除、POS模式、预算及降级，语义不评价。不再要求评分文件或盲审页面。

仅在未知锚点且开关开启时使用所有可展示lemma组成的通用池，结果标 `POS_UNKNOWN_POOL`，不伪称同词性。已知锚点继续使用原POS池，歧义规则保持。配置矩阵在 [configs/round2.json](configs/round2.json)，原始 config.json 不修改。

```powershell
# 本目录，Python 3.10.8；$run换为新的不存在的本机目录。
$bundle = (Resolve-Path ../../../../../readict-app/tools/oald10-import/.local/package-06).Path
$run = '.local/my-round2'
python -m unittest discover -s tests -v
python round2.py freeze --bundle $bundle --out "$run/samples"
foreach ($c in @('A0','A1','A2','A3')) {
  python round2.py run --bundle $bundle --samples "$run/samples" --configuration $c --out "$run/$c"
  if ($LASTEXITCODE -ne 0) { throw "实验失败：$c" }
}
python round2.py run --bundle $bundle --samples "$run/samples" --configuration A1 --seeds 20261210 20261211 --out "$run/A1-repeat"
# 独立进程复现：将输出换成 $run/replay/A0 等新目录，重跑对应命令并比较 *-summary.json 的 semanticHash。
```

本轮复用正式包，正式离线 validate 及基线契约在运行前核对，不 import/activate、重建或连接数据库。新工具输入、配置、输出全部文件化；完整产物强制在 .local 中。冻结样本记录种子、排除名单摘要及输入身份；run的配置、代码、Python与Unicode版本均有摘要。全量前置上限与实际生成覆盖分开统计。

`choice_exp.py summarize` 不传 `--ratings` 时默认自动汇总、语义 NOT_EVALUATED。可传 `--bundle` 对A结果独立核对；未核对不能宣称自动验证达标。四配置对照使用 round2.py，其每次运行强制独立核对、保存每题检查结果。显式 `--ratings` 与 review-export 只保留历史能力，不是当前流程。未修改第一轮原始数据或把 PENDING_REVIEW 追认为通过。

## 当前结论与阅读入口

- [本轮执行分析与下一步](results/20261209-01/analysis-v0.4.md)：A/B 均79%覆盖，仅一题选项变化；主要瓶颈为未知POS、词形歧义和预算，不是干扰项筛选。当前全量前置条件上限约79.43%。
- [原始执行报告](results/20261209-01/README.md)：历史运行事实、统计及旧 PENDING_REVIEW 状态；其要求人工审核的后续步骤已被本版取消。
- [技术设计](technical-design.md)：多义项组合、全义项排除、A 基础精确过滤、B 额外包含及 bigram。
- [自动评价标准](evaluation-rules.md)：替代旧人工审核标准，保留80%覆盖门槛。
- [执行计划](experiment-plan.md)：实验 CLI、输入校验及复现步骤。

需求入口：[FRS-RV-04](../../../../docs/requirements/modules/vocabulary-review/specifications/FRS-RV-04-题型与卡片交互.md)、[决策](../../../../docs/requirements/modules/vocabulary-review/decisions.md)。

## 运行边界

已有代码使用 Python 标准库；本轮环境 Python 3.10.8 / Unicode 13.0.0。只读现有正式 OALD10 数据包，不改应用、数据库，不重建词典或引入模型。完整数据及题目留 .local，提交仅聚合、ID、摘要和自写分析。配置与数据版本冻结后复现；源定位重放不等于翻译语义核验。

第二轮已按 A 基线完成未知POS候选池与选项预算对照，见上方。保留旧版 review-export、review.html 和评分导入程序作为历史工具，不要求执行、填写或改造。当前自动汇总不伪造 P/S 或把空值填零。无需为取消人工审核而重复第一轮盲审实验。

原完整运行命令、参数及复现细节见 [执行计划](experiment-plan.md)；旧 README 可查 [第一轮提交](https://github.com/fcj0633/readict-design/blob/a86b646af6c1d0ffdb690f4a22d37578e7b3ec70/validation/technical/vocabulary-review/choice-generation/README.md)。本轮只增量修改实验程序，未修改应用源码或历史结果。
