# M02-R03-01 OALD10 正式离线构建执行结果

- 状态：R03-01 已完成，离线技术校验通过；AI 阶段抽查，不是人工验收或产品切换。
- 日期：2026-12-04。
- 实现提交：[readict-app d7aaef3](https://github.com/fcj0633/readict-app/commit/d7aaef342feea813a9d3bfd32b296c4bef0669e6)。
- 依据：[M02-R03设计](../../../../docs/technical/implementation/M02-R03-OALD10词典底座替换技术设计与执行计划.md)。
- 工具：[应用仓库离线工具](../../../../../readict-app/tools/oald10-import/README.md)。

> 当前阶段：R03-02、03、04 均已完成；dev 已正式启用 OALD10，切换和清理见 [R03-04执行总结](r03-04/README.md)。本页保留 R03-01 历史结果，R03-02/03 原始验证记录不改写。

## 实际产物

真实 OALD10 的30个连续 term bank，共293550源行。语义输入为32文件（index、tag、30个term bank）；样式不参与语义指纹。包内版本声明按原样记录，不重新选型或研究授权。

| 项目 | 结果 |
| --- | ---: |
| 独立词条记录 | 67,696 |
| 不同规范化词头 | 61,316 |
| 中文义项 | 100,910 |
| 词形及导航关系 | 212,037 |
| 可信屈折记录 | 33,622 |
| 仅参考导航记录 | 178,415 |
| 完整包体积 | 177,977,983 bytes |

两次独立进程构建 package-06/07 的全部五文件逐字节摘要一致，Python 自校验与独立 Java 校验均通过。datasetId=`3ebef0c1-175b-8611-98cf-9bc9e33e938b`；contentHash=`4d5b65df48690f53052dcc4983bd82d49bba5c2c0f240af1c141a0850f26b78b`。实际构建耗时 302.09/300.68秒，峰值工作集 905.1/905.0MiB。进程有重叠，不将这些成本当作隔离基准或正式接口性能。

## 质量与覆盖

复核原3本 EPUB 的SHA256和正式Java管线源码未变化，复用两本有效语料的8485不同词形、111648次选择；第三本 Procrastination 的 EPUB_INVALID_XHTML 失败仍保留，没有重跑或放宽XML安全规则。

| 口径 | 不同词形 | 按出现次数加权 |
| --- | ---: | ---: |
| 精确独立中文 | 5319/8485（62.69%） | 80.11% |
| 精确＋可信形态 | 7569/8485（89.20%） | 94.42% |
| 加入仅参考导航的可达上界 | 7787/8485（91.77%） | 96.63% |

导航不计可信覆盖，不能建立收藏身份；查询结构命中不等于语境意思正确。普通词与专名的全量独立身份标注尚缺，不能以大小写认定专名或以该覆盖率证明普通原型98%目标。词尾's及其他撇号等只做正字法切片。原始分母不删除未知项。

300项开发变形探针 300/300；100项中文审核状态为95项确认存在合理中文、3项无结果、1项仅参考导航、1项参考含义待复核，详见[质量记录](quality-review.md)。未进行1000普通原型、完整语境首义、正式MySQL/HTTP或浏览器验收。没有重做R02三词典盲审。

## 已落实的边界

构建器仅离线Python；新包 schema=`readict-oald10-bundle-1`，provider=`local-oald10`，规则=`oald10-structure-v3`，词形版本=`lemminflect-0.2.3-corroborated-v1`。不调用COL解析、身份固定点、MDX或spaCy。规范化对齐现有 DictionaryJson，Unicode15依赖解决实际跨语言差异，共1029项规范化样例与4项JSON/hash/UUID向量通过；全量entry/form键另经Java实际算法复核，不声称穷举所有Unicode字符串。

适配保留源行、owner、义项路径和同形词独立记录；中文只整理空白，不按分号拆义。附着词、短语、词形说明、导航和附属面板不冒充独立中文。原生动词表、明确单一名词复数和词典式屈折保留来源与POS证据；未类型化跳转只一跳，未解析、循环及自引用单独记录。复杂变体不推断，不逐词补丁。

实际验证：Python 25项通过；backend test profile 的 mvn verify（包含两包全量校验）通过，外呼测试明确跳过；前端88项测试与build、保留音频工具13项测试通过。没有修改生产源码或连接/迁移数据库，没有改活动指针、收藏、翻译、音频、界面；设计仓库既存未提交工作保留。原始数据、完整包和审核原文均不提交。

## 下一阶段条件

可以开始R03-02生产Java校验/冻结、导入与Provider开发，使用本次确定性包和契约；目前生产工具仍不接受新包，不能直接激活。必须保留INFLECTION身份条件及NAVIGATION禁收藏语义、同lemma多来源和全部合法候选，不能复用 richestSource 或把导航计成功。

an、特殊缩约、功能词POS兼容及复杂原生变体仍是显式缺口，不在本阶段扩写。R03-02只能隔离test导入，保留批次/租约/断点/READY/CAS；R03-03再接收藏/音频/UI聚合；R03-04才执行完整产品验收、明确dev切换和精确清理。1000普通原型、正式性能及人工复核必须另行形成真实证据，不以本阶段探针代替。

## 证据入口

[输入](input-manifest.json)、[两次构建与包摘要](build-summary.json)、[独立校验](bundle-validation.json)、[规范化](normalization-parity.json)、[词形差异](morphology-summary.json)、[结构诊断](source-structure-summary.json)、[冻结说明](sample-freeze.json)、[质量审核](quality-audit.json)、[覆盖](coverage-summary.json)、[R02差异](r02-baseline-comparison.json)、[构建成本](performance-summary.json)、[回归](regression-summary.json)、[复现](reproduction.md)。

运行标识、代码与成果摘要见[运行清单](run-manifest.json)。


## R03-03 后续执行入口（2026-12-05）

[查词界面、收藏及独立音频适配](r03-03/README.md) 已完成隔离test阶段验证，记录31项真实查询、浏览器收藏/取消/录音/翻译、完整回执、HTTP五轮测量和全量词形回归；test活动指针已恢复、dev未切换。原R03-01与R03-02历史结果保持，dev切换及历史清理留给R03-04。
