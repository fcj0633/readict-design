# 复现、输入绑定与审核入口

## 环境与数据边界

应用基线 `a0d88dcf2e96ac84ed4830b79544d2cc1c01d9ed`，设计基线 `e19e83cecedc7e08f16ef6c5c70fc564fb624798`；两仓库同为 `q01-04-shared-index-identity-e03`。Node24.14.0、Java21.0.10，依赖锁沿用仓库；当前工具固定 Node24，coverage 直接读取阅读器 TypeScript 的 wordAt。代码及 M03/选词源码摘要见 [code-fingerprints.json](code-fingerprints.json)、[pipeline-fingerprints.json](pipeline-fingerprints.json)。本任务没有修改 Java 或前端业务源码。

MDX位于设计仓库本机忽略目录 `dict/col/col.mdx`，摘要见主报告；MDD不参与本轮映射实验。应用忽略目录 `.artifacts/q01-05a-dev1-20261203/` 保留完整诊断、映射流水、EPUB索引、失败证据及单次核对工具。单次准备脚本未纳入长期应用工具。下列命令从应用仓库根执行，尖括号为占位，不得直接照抄。

## 两次独立诊断与审计

```powershell
node --max-old-space-size=512 tools/dictionary-import/src/cli.mjs diagnose --mdx ../readict-design/dict/col/col.mdx --experiment e01-e02-e03-scope --out <新诊断A>
node --max-old-space-size=512 tools/dictionary-import/src/cli.mjs diagnose --mdx ../readict-design/dict/col/col.mdx --experiment e01-e02-e03-scope --out <新诊断B>
node --max-old-space-size=512 tools/dictionary-import/src/cli.mjs audit-mappings --diagnostic <新诊断A> --out <新映射A>
node --max-old-space-size=512 tools/dictionary-import/src/cli.mjs audit-mappings --diagnostic <新诊断B> --out <新映射B>
```

本次最终诊断为 refined-a/b；最终代码再审计为 delivery-a/b-mappings，亦与 refined-a/b-mappings 确定性文件一致。只有 run.json 含实测耗时/RSS，不做字节确定性要求。完成目录无 `.partial`；正常诊断退出3表示不可发布，不是命令失败；审计成功退出0。初始 scope-a/scope-b、final-a/final-b 和失败的早期映射目录均保留，不能混用其计数。最终映射清单与输入摘要见 mapping-complete.json、本机完整文件摘要见 local-artifact-manifest.json。

旧模式分别为无experiment、e01、e02、e01-e02、e03、e01-e02-e03；在新目录使用相同MDX重新诊断并审计。比较旧 `.artifacts/q01-04-20261203/` 中 r4/e01/e02/combined/e03-a/combined-e03-a，E03映射以最终 `*-mappings-v2` 为准。诊断比较全部JSONL与quality-report，审计比较forms/rejected/identity-warnings，E03另比较decisions/aliases。旧模式没有因新角色字段改变而重算历史原产物。

## 逐键索引的关联方式

- 映射键固定 `(surfaceKey,targetComponentKey,relation)`，不能只按词面统计；重复源组件保留不同key。
- removed-mapping-results.tsv以05A历史31806索引为左表，连接最终forms和decisions；保留历史互斥分类、新采用状态、工程原因和scope。25327结构潜力分母不变。
- mapping-diff.tsv取E03与DEV1映射键并集；共同映射以旧目标全部Sense与新scope比较成员集合。`diagnosticRowCanonicalSha256` 是 Python `json.dumps(row,sort_keys=True)` UTF8摘要（默认ensure_ascii=True与分隔符），不是forms.jsonl原行摘要。
- alias-results.tsv以历史3375源为左表，连接新aliases/decisions；保留原类别、目标交叉证据候选数、实际采用与新决策ID。原类别不自动改名为“语义审核通过”。
- historical-components/failures沿原153/643集合关联最终dispositions，不用新集合替换原分母。new-source-regressions为E03非FAIL、新模式FAIL源；sourceRecordHash和ordinal可回到原文。
- 元数据索引的决策ID可连接本机完整decisions.jsonl；其scopeDecisions、uncoveredTargets、原始resolutions、路径、源坐标和各claim证据说明采用/拒绝。完整商业正文只在本机ParserAdapter按sourceOrdinal、sourceRecordHash读取；UTF16范围针对原解码源文本。

## M03真实EPUB与覆盖入口

四本原始材料与SHA见 corpus-processing.json 及05A盘点清单。Moby-Dick为现有设计仓库技术验证材料，其余为本机用户文件；不提交个人路径、EPUB、正文、清洗产物或完整索引。用现有 `EpubPipeline(EpubLimits.defaults(), JsonMapper.builder().build())` 调用 `build(inputPath, outputDirectory, verifiedInputSha256, null)`，不启动Spring、不访问数据库；Java运行明确UTF8。用实际input SHA核对盘点值后读取输出index.json。版本必须为 readict-text-index-1 / epub-safe-v1 / segment-rules-v1，索引块逐条核对textHash与UTF16长度。

本次前三本成功输出索引；Procrastination发生ImportFailure/EPUB_INVALID_XHTML，清单登记FAILED。没有跳过无效章节、替换书或修改M03解析行为。清单模板 [evaluation-manifest.template.json](evaluation-manifest.template.json) 仅替换 `REPLACE_*` 本机路径，目录相对清单解析；历史诊断/映射目录须来自同一MDX。模板中第四本FAILED是此次事实，修复后必须重新生成索引摘要、冻结高频集，不能把本轮三书结论改称四书验收。

[evaluation-catalog.json](evaluation-catalog.json) 是比较前冻结的“查询键→历史来源证据类别”对象，SHA绑定在模板中。它从历史E03独立内容词头及全部关系尝试（包括拒绝项）分类并集生成：屈折/同形为FORM，明确拼写为SPELLING_VARIANT，缩约为CONTRACTION，多类型为MULTI_ROLE，其余为UNRESOLVED；这是来源类别而非语义金标准，不能由DEV1采用集合重建分母。

```powershell
node --max-old-space-size=512 tools/dictionary-import/src/cli.mjs coverage --evaluation-manifest <填好本机路径的清单> --diagnostic <完成的DEV1诊断> --mappings <完成的DEV1映射> --out <全新覆盖目录>
```

最终覆盖目录为 coverage-accepted。工具在加载词典前冻结2000键，校验输入完成状态、同源/同规则版本、文件指纹、scope成员；结束时重验候选与映射指纹。最大trace仍为1000词，没有放宽。覆盖查询覆盖所有语料键，queries.jsonl附总体出现次数；保存独立命中候选与pN，不包含正文。DEV1映射源是refined-a-mappings，其forms与最终delivery-a-mappings逐字节相同。

unique为各书不同规范键命中率，weighted为规范词选择出现次数命中率，总体unique取三书键并集。unsupported词选择与非可选单位保留单独分母。精确或映射存在只算structuralHit，最终INDEPENDENT义项存在才算独立释义覆盖；RELATION_ONLY单列relationDisplayAvailable。旧模式用最终诊断及隔离源的同坐标角色统一评分，缺少角色证据按UNRESOLVED，不能与旧报告未经角色过滤的状态混称。

上下文按块/坐标哈希固定抽取候选，随后按书籍、恢复、歧义和普通高频分层选100个不同坐标；文中片段仅在本机查看。context-review-index保留坐标、文本哈希、初审结果及修正前后候选，两个短语上下文标记待进一步审核。该抽样不是随机全文准确率估计。

## 检查与数据边界

`npm test`在tools/dictionary-import下最终312项通过；CLI使用 `convert --experiment e01-e02-e03-scope` 在读取MDX/创建输出前以INPUT_INVALID拒绝，未生成包。全量映射Scope生成过程中同时运行成员、claims及证据关联断言；固定50和专项投影22项检查通过。旧六模式全量对照、新两次诊断/审计及文件摘要见各JSON。

所有新规则仍为诊断候选。24个可信定义过度隔离、稀有类型holdout不足、比较级/缩约范围未决及第四本失败阻断本轮完整验收。未执行正式Node/Java包双校验、数据库迁移、Provider、回执或收藏验收；不能将这里的测试通过外推到DEV2—DEV6。
