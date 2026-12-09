# Q01-05A 词汇身份与映射范围：实际设计验证报告

日期：2026-12-03。状态：**完成设计及必要离线探针，待审核；未完成正式契约开发或全量语义采用。** 正式规格见[设计与执行计划](../../../../docs/technical/implementation/M02-Q01-05A-词汇身份与词形映射作用域设计与执行计划.md)，历史对照见[E03报告](../coverage-q01-04-e03-2026-12-03/README.md)。

## 实际结论

推荐保留组件，使用ENTRY_ALL/SENSE_SET限制映射返回义项；v1使用现有metadata_json，正式变体/缩约枚举另需新迁移扩展CHECK。必须共同修改Node、Java校验、SQL/Provider、回执与收藏，不能只添加JSON字段。

31,806条移除映射全部关联完整本机差异和最终E03流水，其中25,327为结构恢复潜力、488无带词性独立候选、2,334旧目标/POS纠正、2,428身份/路径未证、738非身份关系、367变体/缩约待契约、95目标源阻断、29证据源阻断。**潜力不是已经恢复数量**；本轮复核31个映射子集，其中20个属于已移除映射，另4个为目标交叉证据支持的拼写入口。它们仍是待用户审核的代理初审。

3,375条别名逐源结构分类为631拼写变体候选、5缩约、723同义导航、2,016身份不明；明确屈折/短语导航在这个E03成功解析集合中均为0。272条有目标侧变体声明候选；只复核其中4个。70条多分支为附加标签。不能将零短语导航外推到全词典，也不能把MDX_LINK或SEE当身份等价。

新增643条FAIL包含517个原ALIAS、126个原ENTRY；后者丢失153组件/310义项。63原ENTRY的全部阻断引用前均有双语内容结构候选，涉及66组件；另63原ENTRY涉及87组件仍有必要或不明关系。纯根关系517条继续隔离。本轮没有恢复这些源，只完成全量结构审计和原文重点复核。

## 查询实验及限制

| 模式 | 映射 | 查询键 | 固定50：FOUND / AMBIGUOUS / NOT_FOUND |
|---|---:|---:|---|
| r4 |73624|88141|30 / 3 / 17 |
| E01+E02 |74516|88557|38 / 12 / 0 |
| 组合E03 |42729|78093|40 / 8 / 2 |
| 范围探针 |42744|78023|40 / 9 / 1 |

探针保留E03源候选，重点词按真实范围替换映射，其他42,713行仍是临时沿用，未获新契约语义认证。关系说明投影使用E03的provisional角色，只有重点词做原文审核。这不是完整拟议转换器结果或可导入包。明确范围恢复books/reads，保留reading、running、saw、thought、left、lay、lying、better/best真实歧义；can't关系说明退出独立主体，但展开目标仍未获证，变成NOT_FOUND。这一退化显式保留，不能用假的独立词义凑FOUND。

books当前样例仅验证book两个动词义，名词复数未证明完整；seen不带入主教教区和only imper；ran排除only cont；better/best不带入well语气词/水井/涌出。完整范围和未覆盖项见[初审记录](semantic-review.md)。

## 实际验证

- 从真实MDX定向读取3467个源（重点词、别名目标和新FAIL），逐源摘要与E03一致；未执行HTML/JS。
- Node24.14.0与独立Java21.0.10范围探针各64个向量通过：33个结构/版本正反例、31个真实范围。结果逐项一致。这不是正式BundleValidator升级；Java探针surface只覆盖本组ASCII样例。
- 20项查询投影不变量通过；原Node测试195/195通过，退出0。
- 映射附范围/claims的序列化估算21,794,652 bytes，最大单行1849 bytes；原同口径17,271,412 bytes。这不是完整包体积或数据库性能测试。
- 最终MDX/MDD/依赖锁与历史指纹一致；原始E03证据只读。Node原文读取探针峰值RSS484,417,536 bytes，使用512MiB堆限制；不代表未来全量正式转换预算已通过。

未执行：正式Node/Java契约开发、Flyway、MySQL连接/测试、正式包生成、导入/激活、收藏集成、前端/HTTP、频率覆盖、EPUB覆盖和真实SQL性能。未启用PARTIAL_ENTRY。无应用仓库受版本控制文件修改，因此无需应用空提交。

## 交付索引

| 文件 | 内容与审核边界 |
|---|---|
| [classification-summary.json](classification-summary.json) | 主分类计数；自动分类与20个初审子集分开 |
| [removed-mapping-classification.tsv](removed-mapping-classification.tsv) | 全部31806键、主分类、工程原因、初审状态、决策列表摘要；无词典正文 |
| [alias-classification.tsv](alias-classification.tsv) | 全部3375源、目标组件、交叉证据数、多分支及审核状态 |
| [alias-examples.json](alias-examples.json) | 部分别名目标证据坐标；缩约未采用 |
| [new-failures-assessed.json](new-failures-assessed.json) | 全部643新FAIL及阻断边、段落/前缀摘要、自动角色评估 |
| [removed-components-assessed.json](removed-components-assessed.json) | 全部153组件的源、摘要、原义项数及范围评估 |
| [reference-scope-summary.json](reference-scope-summary.json) | 517/63/63分组和重点引用例 |
| [reviewed-scope-fixtures.json](reviewed-scope-fixtures.json) | 31个已初审映射子集；原始证据ID、坐标与目标义项 |
| [reviewed-recovery.json](reviewed-recovery.json) | 属于31806移除集的20个恢复子集 |
| [four-way-projection.json](four-way-projection.json) | 四模式固定50+6扩展词；逐词候选及senseKeys，无中文正文 |
| [scope-contract-vectors.json](scope-contract-vectors.json) | 64个范围子契约向量，含极小上下文，不是正式包 |
| [contract-example.json](contract-example.json) | 新契约Entry/Sense/Mapping示意及确定性ID、范围claims；中文占位，不能导入 |
| [node-contract-results.json](node-contract-results.json)、[java-contract-results.json](java-contract-results.json) | 同向量实际执行结果；独立可行性探针 |
| [projection-checks.json](projection-checks.json) | 20项不变量及大小估算 |
| [corpus-inventory.json](corpus-inventory.json) | 四本英文材料候选指纹/OPF；覆盖NOT_RUN，未提交个人路径 |
| [source-evidence.json](source-evidence.json) | 应用HEAD、源码指纹、证据行号 |
| [verification.json](verification.json) | 输入指纹、私有产物/探针指纹、运行版本、已执行和未执行项 |
| [artifact-manifest.json](artifact-manifest.json) | 本次交付文件及主设计文档的指纹，不包含清单自身 |
| [reproduction.md](reproduction.md) | 复现输入、分类优先级、投影算法与完整契约校验规格 |
| [semantic-review.md](semantic-review.md) | 代理原文初审范围与未定关系；不冒称全量人工审核 |

本机完整JSONL、原文HTML/中文、实验脚本在readict-app忽略目录`.artifacts/q01-05a-20261203/`。按仓库规则不提交单次脚本；向量、分类索引和算法规格用于后续正式测试实现。历史E03目录未覆盖。设计仓库原有原型、CR、图片、dict/audio等无关改动不纳入本次提交。

## 高频与后续采用状态

本轮完成2000键/至少3本真实EPUB协议及材料盘点，不运行覆盖。默认候选为Moby-Dick、And Then There Were None、Flipped，Procrastination可补非虚构。后续必须从M03可信文本索引按wordAt/normalizer口径抽取，分母保留失败/专名/范围外，分别报告原型、词形、unique、weighted及语境有效覆盖。

05B尚未启用。优先解决本契约与必要引用角色，再判断残余源级隔离是否仍具有值得承担的局部采用收益。提交推送只交付设计和实验，等待审核；不把此次完成解释为正式数据集采用批准。
