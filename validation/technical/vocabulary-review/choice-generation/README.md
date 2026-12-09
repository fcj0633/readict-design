# RV-EXP-01 牛津词典多义项选择题生成实验

2026-12-09｜v0.3 规则已实现并完成自动实验；人工语义审核 PENDING_REVIEW。实际结果见 [本轮记录](results/20261209-01/README.md)。这不是技术可行性通过或产品上线结论。

本轮任务很明确：一个正确选项可以同时展示目标单词多个真实词义；放不下时按词典原始顺序保留完整组，不研究原句消歧。错误选项也从其他词的真实释义组合构造，且不能包含目标词任何合法含义（包括未展示的词义）。

先验证数据是否可用（E1），再比较两种过滤技术（E2/E3）：A 使用全义项精确匹配等基础规则；B 在相同输入、组合、候选池、顺序与预算上增加包含匹配和字符 bigram Jaccard。人工盲审比较质量与覆盖，决定是否需要增强规则或其他技术。

| 阅读顺序 | 文档 |
| --- | --- |
| 先理解要验证的技术 | [技术设计](technical-design.md) 第 1～2、5～6 节 |
| 再核对数据与多义项组合 | 技术设计第 3～4 节 |
| 实施与运行 | [执行计划](experiment-plan.md) |
| 审核及选型 | [评价标准](evaluation-rules.md) |
| 实测归档 | [结果目录](results/README.md) |

需求入口：[FRS-RV-04](../../../../docs/requirements/modules/vocabulary-review/specifications/FRS-RV-04-题型与卡片交互.md)、[决策](../../../../docs/requirements/modules/vocabulary-review/decisions.md)。应用源码基线 8bf7854e4a78aac08d252bbf702286301216c726，历史正式包 67,696 entry、100,910 sense、212,037 form，须核验本机真实文件。

只读正式包，实验代码及结果在设计仓库，不修改 readict-app 或数据库。真实词典及完整题目留 .local。v0.2 单义项/语境匹配与随机基线方案已替代，旧版保留 Git 历史。显示预算、锚点 POS 与阈值为候选初值，其产品适用性和语义质量尚未验证；不能把自动结果视为真实通过。

## 运行与审核

实验本身仅使用 Python 标准库，本轮环境 Python 3.10.8 / Unicode 13.0.0。固定版本和 config.json 后复现；中文比较规范化与正式词头规范化是两件事，实验直接使用包内 lemmaKey，不重新生成英语查询键。正式输入校验仍使用应用工具已有锁定环境，不安装或调用模型。

从本目录执行，先按 [实施计划 P0](experiment-plan.md#2-p0确认本机正式输入) 调用已有离线 validate。以下 `$bundle` 为现有 package-06 绝对路径，`$run` 必须换成不存在的新目录；所有完整输出强制写入 .local。失败尝试同样输出。

```powershell
$bundle = (Resolve-Path ../../../../../readict-app/tools/oald10-import/.local/package-06).Path
$run = '.local/my-new-run'
python -m unittest discover -s tests -v
python choice_exp.py inventory --bundle $bundle --config config.json --out "$run/inventory-initial"
python choice_exp.py freeze --bundle $bundle --config config.json --out "$run/samples"
python choice_exp.py generate --bundle $bundle --config config.json --samples "$run/samples/dev.jsonl" --variants A B --seeds 20261209 --out "$run/dev"
# 开发结构检查完成、配置冻结后再执行正式集；不得根据正式结果调整后重称独立验证。
python choice_exp.py inventory --bundle $bundle --config config.json --out "$run/inventory-final"
python choice_exp.py generate --bundle $bundle --config config.json --samples "$run/samples/eval.jsonl" --variants A B --seeds 20261209 --out "$run/eval"
python choice_exp.py generate --bundle $bundle --config config.json --samples "$run/samples/repeat.jsonl" --variants B --seeds 20261210 20261211 --out "$run/repeat"
python choice_exp.py probe --bundle $bundle --config config.json --out "$run/probes"
python choice_exp.py review-export --runs "$run/eval" "$run/repeat" --audit-run "$run/probes" --out "$run/review"
python choice_exp.py summarize --runs "$run/eval" "$run/repeat" --out "$run/report-pending"
```

`inventory` 可增加 `--source <原始OALD10目录>`，对固定20项核对 bank SHA256、源行摘要、owner/sense 路径与归属；不重新抽取义项，程序定位验证不等于真人中英映射审核。原始源缺失时不得声称完成重放。

`probe` 另执行拒绝案例诊断：固定 lie/run/charge/go，各至多扫描1000个稳定随机排列的同锚点候选，用于补足自然生成中不足10例的 B 拒绝材料。`--audit-run` 将其并入单独的拒绝案例审核页，明确标注 `INDEPENDENT_RULE_SWEEP_NOT_GENERATION`；这些扫描不属于正式出题搜索，不加入100词覆盖、候选访问或正式过滤计数。优先展示可取得的 bigram 案例；文字相似不是语义正确证明。

用浏览器直接打开 `review/review.html`，无需服务器。先标记全部可接受项、可读性及独立判断，再揭晓，核对每组来源；填审核者、问题代码、最终结论，定期导出 JSONL/CSV。页面只做操作流程上的盲审，文件源码含答案，不能称双盲。另打开 `rejected-review.html` 检查 B 的拒绝案例，填写同名 CSV；这部分不计入生成题合格率。

完整审核后可导入，也支持部分审核，缺失项始终待审：

```powershell
python choice_exp.py summarize --runs "$run/eval" "$run/repeat" --ratings "$run/review/ratings.jsonl" --out "$run/report-reviewed"
```

审核导入拒绝重复/未知 attempt、答案对应错误、不完整 PASS；多答案/无答案等必须记录相应严重代码。汇总不会自动推荐方案，仍需按评价规则核对主实验、重复集及来源审核。未来拟推荐 A 时，必须先补同一30词的 A 重复实验及真人审核。

## 复现细节与数据边界

- `config.json` 冻结所有规则和种子。比较时仅在副本移除空白及 `; , 、`，括号外分段，保留否定词；原释义逐字保留。显示去重使用 NFKC/casefold/空白归一后的完整组相等，不按比较片段合并原义项。
- 困难层按 unknown、长组、重叠片段、身份歧义、小池轮流取样；其他层先多义后普通，形容词/副词各半。只使用元数据，不以出题结果筛选。抽样清单与配置摘要、源定位可重建样本。
- `run.json` 包含输入/配置/代码/样本/完整结果摘要、Python及Unicode版本、运行前Git基线和加载时间。`semanticHash` 排除耗时，其余尝试内容全部参与；重跑比较该摘要。峰值RSS没有可靠跨平台标准库测量，本轮明确 NA。
- `.local/20261209-01/` 为本机实际运行；`results/20261209-01/` 仅含聚合统计、ID、定位与独立评语。不要批量复制完整 attempts、inventory-details、questions 或审核原文到结果目录。
