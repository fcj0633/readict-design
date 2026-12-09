# Q01-02 引用关系作用域实验 E01 实施与验证报告

日期：2026-12-02。应用基线 `4c13d55`，设计基线 `40ba280`；任务分支均为 `q01-02-reference-scope-e01`。关联：[Q01 设计与执行计划](../../../../docs/technical/implementation/M02-Q01-COL词典覆盖质量优化设计与执行计划.md)、[Q01-01 实际报告](../coverage-q01-2026-12-02/README.md)。

## 结论与验收状态

**引用作用域技术实验通过；新增候选整体采用的语义验收仍阻断。** E01 证明：独立主词释义不应依赖符合严格 DOM 语法的短语导航目标。全源 121,872 条，最终 FAIL 从 5,311 降至 5,110，恢复 201 条物理源记录（184 ENTRY、17 ALIAS），新增 355 个词条组件、2,834 个义项候选。原有 92,907 个有效组件均保留，核心字段无变化。未启用部分记录采用。

阻断原因是映射身份证据：新恢复的 `give-and-take` 记录仅有指向 `give` 的 SEE 跳转，现有映射算法会生成归向 give 的 REDIRECT（9 个源组件目标）。跳转目标可用并不证明复合词与 give 属于同一 lemma。本轮不扩大到 Q01-04 修改映射，因此不能将全部新增候选批准为可采用数据。另发现 leave 某原文释义存在中英文语义不匹配，未修补或批准排除。

本轮未生成正式包，未执行数据库查询、迁移、导入、切换或 HTTP 验收。当前活动库和正式 r4 数据集继续原样使用。下述覆盖均为诊断投影，不是实际数据库或页面命中改善；`diagnosticOnly=true`、`releaseEligible=false` 始终保持。

## 实施与兼容边界

开始记录工作区后同步远程（无需快进更新），从 Q01-01 建立两个任务分支。设计仓库原有需求、原型、词典和音频未提交内容均保留，不纳入本任务。

实现文件位于应用 `tools/dictionary-import/`：

| 文件 | 作用 |
|---|---|
| `src/experiment.mjs`、`src/cli.mjs` | 显式 E01 开关；仅 diagnose/trace 接受，convert/validate 拒绝实验参数 |
| `src/references.mjs` | DOM 短语导航语法、作用域、必要性、分类证据；原有 kind 和严格图遍历保留 |
| `src/extract.mjs` | 延迟确认当前组件自己的独立义项；不借用相邻组件，不改分段/子头/身份 |
| `src/diagnose.mjs` | 仅已证明可选的引用免除依赖；保留解析分支及警告、整源隔离、固定点传播 |
| `src/trace.mjs` | 同一分类器与依赖判定；记录失败分支、导航警告、必要依赖；旧包明确为跨版本比较层 |
| `src/forms.mjs`、`src/bundle.mjs` | 提取原有映射算法为无发布副作用函数，正式转换调用行为保持 |
| `src/mapping-audit.mjs` | 本机映射候选、拒绝原因及身份风险独立审计，不发布包 |
| `test/e01.test.mjs`、README、package.json | 合成结构正反例、回归及长期命令入口 |

新增导航分类同时要求：wt-container 内 major 的直接 p；多词英文前缀完整接“→ see”及单个末尾 entry 链接；包含当前词头或显式 pattern 词形；无中文/POS/子头/未知尾部；显示与目标一致；**所属组件自己存在原规则已提取义项**。定义正文内局部链接、编辑性词形/同义关系陈述、无义项导航、单词前缀、目标冲突和未知结构均不能据此降级。正式规则未使用 trace 的 phraseReferenceCandidate 正则。

最终引用计数：PHRASE_NAVIGATION 1,606（848 条源记录），OPTIONAL_REFERENCE 3,784，ROOT_REDIRECT 4,068，SENSE_REQUIRED_REFERENCE 229，UNKNOWN 1,193。未知 SEE 保持必要，不能假定其语义已知。明确屈折说明仍按原规则严格检查，trace 附 INFLECTION 标识。纯跳转、混合成功/失败分支、循环、悬空、八跳及预算限制未放宽。

## 全量复现与退化对照

| 口径 | r4 | E01 | 差异 |
|---|---:|---:|---:|
| 局部 FAIL | 4,917 | 4,917 | 0 |
| 局部 ENTRY / ALIAS / SKIP | 87,626 / 4,036 / 25,293 | 相同 | 0 |
| 依赖检查后 FAIL | 5,311 | 5,110 | -201 |
| 最终 ENTRY | 87,401 | 87,585 | +184 |
| 最终 ALIAS | 3,867 | 3,884 | +17 |
| 有效组件 | 92,907 | 93,262 | +355 |
| 有效义项 | 149,337 | 152,171 | +2,834 |
| 映射候选 | 73,624 | 74,336 | +712 |

原 394 条依赖追加隔离中恢复 201 条，剩余 193 条（41 局部 ENTRY、152 局部 ALIAS）仍阻断：175 条目标隔离、17 条循环、1 条悬空，见 [剩余关系审核](remaining-relations.json)。没有原成功→失败。局部中文边界错误 1,140 次、SOURCE_TEXT_DEFECT 1,779 次保持原值。issues 为事件数且含警告，不能相加解释为损坏单词数。完整状态转移、错误及引用分支口径见 [full-comparison.json](full-comparison.json)。

最终两次 E01 全量运行分别耗时 155.687 秒、159.599 秒，Node 峰值 RSS 为 417,067,008、346,222,592 字节，均低于 1GiB。两次均按诊断语义退出 3；六份 JSONL 和质量报告逐字节相同。运行信息不参与确定性比较。[repeatability.json](repeatability.json) 保存摘要、大小及运行信息。最终实现较审核冻结候选只收紧了两个引用分类并细化 UNKNOWN 元数据，所有候选核心字段一致；没有用审核样本调试中文或归属规则。

默认 r4 全量重跑的六份 JSONL 与 Q01-01 逐字节相同。对全部旧有效组件比较中文、POS、IPA、标签、顺序、词头、身份、来源及旧引用字段，仅排除 E01 新增的作用域/解析元数据：移除 0、核心变化 0。[旧内容回归](old-content-regression.json) 记录口径。

## 九个重点词的真实原文核对

| 词 | 主记录序号 | E01 可信候选与限制 |
|---|---:|---|
| open | 74352 | 4 区域、43 义项；独立释义保留，短语导航不变成词形 |
| see | 95294 | 2 区域、26 义项；wait and see 等导航失效不牵连主词 |
| think | 108962 | 2 区域、23 义项；必要和未知关系仍参与校验 |
| leave | 60803 | 3 区域、25 义项；原文有中英文不匹配，单列源质量风险 |
| lie | 61511 | 2 区域、10 义项；不同义项/词头不相互归并 |
| spring | 102013 | 1 区域、7 义项；导航与独立义项分别保存 |
| close | 20454 | 3 区域、27 义项；POS、顺序维持原文 |
| quick | 86564 | 主组件 7 义项，不吸收 quickly |
| quickly | 无独立索引 | quick 的 c1/c2/c3 各 1 义项，独立 lemma quickly、无自有 IPA 时留空 |

重点词全部独立组件、义项及引用均已按原文结构核对。重复物理记录未去掉；表中计数为代表物理记录，全部重复来源及 UTF-16 段落/链接范围、目标、分支、作用域见 [focus-evidence.json](focus-evidence.json)。原始 HTML 保留换行，由 JavaScript 读取并按 UTF-16 范围切片；没有把 Python 字符偏移套入 parse5 定位。

固定 50 词诊断投影为 41 FOUND、5 AMBIGUOUS、4 NOT_FOUND；r4 的实际活动库历史结果是 30/3/17，本轮没有重查数据库。尚未覆盖 read、reads、light、can't。saw、seen 可由 see 的显式词形候选覆盖，但不代表 saw 独立名词已恢复；thought 的 think 候选也不补回独立名词。left 可落 leave，独立其他义项仍缺。lying 保留 lie 与 lying 歧义。详见 [offline-query-projection.json](offline-query-projection.json)，不能用候选覆盖掩盖独立义项缺失。

## 映射影响与明确阻断

r4 诊断重建映射与旧正式包按来源坐标、surfaceKey、目标组件、relation、priority 及完整 evidence 对齐，73,624 条全量一致。E01 新增 712，旧条目移除 0；14 条旧映射增加证据，原证据移除 0（best 相关 7 条各增 1；better 相关 7 条各增 4）。两次映射文件及拒绝清单、身份风险清单也逐字节一致。PHRASE_NAVIGATION 不生成映射。

严格目标检查仍拒绝 536 次尝试。ROOT SEE 的跨词面身份警告由 800 增至 801；唯一新增为 source 45233 `give-and-take → give`。警告说明证据不足，并不证明全部 801 条都错。新警告与实际复核表明：**可达性和 lemma 等价必须分开**。本轮只加诊断风险标记，不修改旧映射算法、身份/契约或自动排除该记录。所有 712 条新增映射仍为候选，整体语义采用未通过。17 条新 ALIAS 的 19 条引用、多目标和分支已核对，见 [alias-review.json](alias-review.json)、[mapping-identity-review.json](mapping-identity-review.json)。

## 审核方法与真实范围

候选实现冻结后按 sourceRecordHash 与主 lemma 分组，确定性排序 SHA256(sourceRecordHash + E01-holdout-1)。先保留重点 8 条主记录（覆盖 9 个词），再选恢复及旧成功组；恢复池仅剩 83 个无重复交叉组，因此全审这些组，没有假称存在 100 个独立恢复组。83+8 共 91 个语义组件集合覆盖全部 184 条恢复 ENTRY（146 个不同原文摘要）；另外审核 100 个 r4 旧成功记录。完整选择清单见 [review-sample-freeze.json](review-sample-freeze.json)。

执行代理已逐项读取这 91 个恢复集合及 100 个旧成功记录的全部中文输出、POS、归属，合计代表样本 191 条、1,522 个义项；另用独立 parse5 原文对照扩展检查全部 184 条恢复物理记录及 100 条旧成功记录，即 **284 条记录、461 个组件、2,994 个义项**。检查 zh 是原文正文片段、POS/标签顺序、组件词头、IPA 不继承、义项顺序及范围，无字段对应差异。[字段审核摘要](field-review-summary.json) 不含完整中文。机器检查、执行代理核对与用户批准三者分开；这不是全词典人工音义审查，也不是逐条英文重新翻译。

真实正反结构审核 10 个导航正例、10 个严格关系反例，含同词形 pattern、中文正文关系、纯跳转、variant、unknown。全文仅留本机；[reference-review.json](reference-review.json) 只存源摘要、坐标、目标与结论。合成测试另覆盖冲突、嵌套定义链接、无义项、混合分支、同形多源、循环和第九跳。

发现的源文风险：leave source 60803 的一个“从上次中断处继续”的英文解释对应中文为“死灰复燃”，二者不匹配；这不是 E01 新生成的文字，源原文已如此。本轮不补写或自动排除。此风险与 give-and-take 映射身份风险都需要下一阶段明确处置，不能仅因字段一致就宣称所有语义正确。

## 测试、复用入口与未执行项

统一 Node 测试 **121/121 通过**（开始基线 81 项）。包含 DOM 正反例、真正纯跳转/自环/跨记录循环、八跳/第九跳、同形多分支、组件独立性、默认 r4、trace/diagnose 一致、旧包比较层以及正式转换回归。没有 Java 源码修改，不执行 Maven/MySQL 写入测试；没有迁移、导入、激活或全量正式转换。本轮没有真实 HTTP/页面验证。

```powershell
npm run diagnose -- --mdx <源MDX> --out <全新目录> --experiment e01
npm run trace -- --mdx <源MDX> --words-file <词表> --diagnostic <E01诊断目录> --bundle <旧r4包> --out <全新目录> --experiment e01
npm run audit:mappings -- --diagnostic <诊断目录> --out <全新审计目录>
```

原始资料和全量结果在应用忽略目录 `.artifacts/q01-02-20261202/`；最终诊断为 `e01-publish-a/b`，映射为 `publish-a/b-mappings`，trace 为 `e01-trace-delivery`。包来源、软件版本和文件指纹见 [baseline.json](baseline.json)。商业词典全文、完整释义、原始 HTML 和一次性脚本均不提交。结束再次核验源 MDX/MDD/CSS 与开始一致。

## 后续优先级

1. Q01-03：处理 read、light 等仍被中文边界/必要段落结构阻断的问题，继续保持组件归属及完整记录策略；不以导航实验替代分段修复。
2. Q01-04：将“跳转可达”与“词形/lemma 等价”分开，重点审核 give-and-take 和现有 ROOT SEE 别名、多候选原型。明确映射身份后再评估 712 条新增候选，不能直接将纯 SEE 当词形证据。
3. 对 leave 的源文语义问题独立登记审核；不自动补写。Q01-05/06、部分采用、正式包/数据库启用均未实施。

本任务交付状态：**E01 引用作用域和兼容复现实验已完成；新增候选整体语义采用仍阻断，未替换当前可用数据集。**

最终 trace 已用交付代码重新执行，57词、625个源证据记录，两个依赖固定点轮次；耗时 204.304 秒，峰值 RSS 712818688 字节。显式 releaseEligible=false。与前轮 trace 的摘要、结构、依赖路径三文件逐字节一致，见 [运行摘要](trace-run.json)及[57词追踪摘要](trace-summary.json)。

应用提交：[0a28974](https://github.com/fcj0633/readict-app/commit/0a28974)，已推送任务分支；未合并main。设计提交以本目录Git历史为准，同样推送任务分支。
