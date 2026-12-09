# Q01-01 基线复现与缺词追踪实际执行报告

日期：2026-12-02（Asia/Shanghai）。范围：**仅 Q01-01**。依据 [优化设计与执行计划](../../../../docs/technical/implementation/M02-Q01-COL词典覆盖质量优化设计与执行计划.md)。本轮实际执行本机 MDX/MDD 读取、r4 全量诊断、parse5 全量结构扫描、正式包追踪、开发库只读 SQL 和真实 Java Provider 查询，并交付可重复运行的诊断工具。

应用工具提交：[4c13d55](https://github.com/fcj0633/readict-app/commit/4c13d55)，已推送 `q01-01-dictionary-trace`；设计记录使用同名任务分支，未合并 main。

结论：**当前活动数据集完整对应既有 r4 包；固定50词的17个历史缺词已复现，均未发现“包有该查询结果但开发库漏导入”的证据。主要阻断发生在边界提取、短语引用依赖传播和源级整条隔离。** 没有修复正式规则、采用局部内容、生成新正式包或切换数据集。Q01-02～06 未实施。

## 1. 仓库、输入与实际运行

- 应用同步后基线 `d319aa220f6a6a841f9465c9a846895ee61465f5`，与计划基线一致；设计仓库由 `2cc0d76` 快进至 `1322d7ff4521f8c618c75ea32b16c63fd7c6aa09`。两仓库建立 `q01-01-dictionary-trace` 分支。原有设计原型／需求改动和商业输入保持原样，未自动 stash／覆盖。
- 输入 `col.mdx` 24,594,337 bytes，SHA-256 `60045536048014fa8f137ef2d1f1e85f31f0329715bb5749a4b1fb1b5f49f611`；`col.mdd` 1,853 bytes，SHA-256 `3fc9d9e79e09dc1766880c7755291893d9b1b3e723e1a61a34fef5829ffeaaa3`；独立 CSS SHA-256 `8e7df4686258fc5eae1e9e5c13aab8ba0a5afe39f8d35306f0625695b141316b`。结束时再次核对一致；独立 CSS 与 MDD 内 CSS 不混用。
- Node v24.14.0、js-mdict 6.0.6、parse5 8.0.0、Java 21.0.10；规则 `col-extract-r4`、转换器 `readict-col-converter-4`、规范化 `col-normalize-v1`，未升级。
- `npm ci` 成功；原76项 Node 测试通过。真实 inspect 枚举完整源；真实 diagnose 退出3（预期），169.092秒、峰值RSS414,478,336 bytes。实际退出与计数不是引用历史成绩。
- 新诊断的 candidates、dispositions、issues、quarantine、references、representative-review 六个 JSONL 均与历史 v4-b.diagnostic **逐字节一致**，quality-report 的 JSON 内容也完全一致。[比较证据](diagnostic-comparison.json)。
- 最终trace真实运行128.784秒，峰值RSS686,108,672 bytes，完整扫描121872源，保存887个证据位置；与上一轮trace的摘要、结构统计、依赖图三文件逐字节一致。[最终运行](trace-run.json)、[重复性](trace-repeatability.json)。期间试运行保留为独立目录，没有覆盖旧证据。
- 本机完整证据留应用忽略目录 `.artifacts/q01-01-20261202/`；正式包只读使用既有 `.artifacts/m02-mvp-20261122-v4-b`。sources 内有商业 HTML／JSON，不纳入 Git。

指纹与环境：[基线](baseline.json)、[输入指纹](input-fingerprints.json)、[inspect](inspect.json)、[诊断运行](diagnostic-run.json)、[完整性](integrity.json)。

## 2. 活动数据库和固定50词

开发库实际活动指针：datasetId **`9ebe9056-db26-8dac-99c6-f45713f0b6d9`**，activeVersion **1**，READY；datasetVersion `col-local-mvp-1`，schema `readict-col-bundle-2`，usageProfile LOCAL_MVP，policy `col-local-mvp-v1`。entry 92,907、sense 149,337、form 73,624，manifest／contentHash 与所查正式包对应。

新增 `dictionary-tool query --words-file … --spring.profiles.active=dev`。独立启动配置只导入数据源、Mapper、Provider，不加载 Flyway、Importer、Web、Session 或后台任务；复用环境隔离检查及应用账号。REPEATABLE READ 查询事务中实际验证 MySQL `@@transaction_read_only=1`，在同一快照内完成活动指针、SQL、Provider 查询。没有迁移或数据写入，查询前后活动指针、manifest、计数相同。证据见 [active-query.json](active-query.json)。

初版使用 Spring 额外 `SET TRANSACTION READ ONLY`，被 Connector/J 的只读连接检查以 S1009 拒绝，尚未执行查词；已去掉冗余语句，继续由 Connector/J 传播服务端只读模式，并在任何诊断查询前验证服务端标志。不是通过关闭只读来绕过错误。打包期间曾误读到正在重打包的 JAR，失败后在打包结束再运行；失败日志留本机，不当作成功证据。

固定50词重新实际查询：**30 FOUND、3 AMBIGUOUS、17 NOT_FOUND**，状态50/50与历史一致。当前 Provider 较早期 r4 多返回 sourceOrdinal，因此33个有内容结果的原始 resultHash 不同；只移除此新增字段后，**legacyR4Hash 50/50与历史一致**，不是丢失词义。逐词 lemma、entry、sense 数以及 SQL 行数均归档。[50词结果](fixed-50-results.csv)、[比较摘要](fixed-50-comparison.json)。

17缺词的正式包候选 entry 数和活动库 SQL 查询 entry 数均为0；没有发现 DB_ABSENT 或 LOOKUP_MISMATCH。固定50加7个新增词共57项，正式包与数据库／Provider的entry身份集合、sense数量、form数量逐项一致，见 [合并追踪结果](joined-trace-summary.json)。因未进行真实阅读器请求，SELECTION_MISMATCH 为 NOT_CHECKED，不能据本轮排除用户页面的选词问题。

## 3. 17个历史缺词的具体阻断

下面的组件／义项是**局部提取候选**，尚未通过整源／依赖检查；不是已确认可发布数量。源序号从0开始；majorOrder／paragraphOrder、UTF-16原文范围、正文摘要、关系和路径见 [逐词证据](historical-17-evidence.json) 与 [逐词台账](historical-17-trace.csv)。不在报告复制商业释义全文。

| 词 | 主源序号 | 新运行确认的阻断 | 局部组件／义项 |
| --- | ---: | --- | ---: |
| read | 87730 | 联合过去式／过去分词说明以英文 read 衔接中文，segment 无法给出边界；同源 read 自指随后指向隔离记录 | 1／14 |
| reads | 87765 | 正文摘要与 read 相同，同段失败；read 词形表虽含 reads，但主组件不可采用，正式映射为0 | 1／14 |
| saw | 93750 | `(see)` 引导的中文关系段边界失败；独立 saw 的3义项同时隔离；see 目标也被阻断 | 1／3 |
| see | 95294 | 本地 ENTRY 成功，后续短语导航依赖 day／dead／eye 的失败分支，整源变 FAIL | 2／26 |
| seen | 95343 | `(see)` 引导的过去分词说明边界失败；see 原型的依赖也不可用 | 0／0 |
| thought | 109112 | `(think)` 引导的联合屈折说明边界失败，另有6义项也随整源隔离 | 1／6 |
| think | 108962 | 本地 ENTRY；短语导航依赖 better 的失败分支，后续传播至其他目标 | 2／23 |
| left | 60882 | `(leave)` 引导的关系段失败，其他独立区域一起隔离 | 2／7 |
| leave | 60803 | 本地 ENTRY；导航依赖 take，再依赖 word 的子头结构失败 | 3／25 |
| lie | 61511 | 本地 ENTRY；导航依赖 take → word，整源隔离 | 3／11 |
| lying | 63579 | `(lie)` 引导的现在分词说明无法分段；不能因 lie 存在于原文件就声称映射可用 | 0／0 |
| light | 61633 | 第22个major（majorOrder=21）的 `(Light)` 组合词说明无法分段，11组件／34义项整条隔离 | 11／34 |
| spring | 102013 | 本地 ENTRY；依赖 mind → piece → bit，末端源含缺目标／边界错误 | 1／7 |
| close | 20454 | 本地 ENTRY；eye、quarter 目标失败，整条隔离；quarter 的数字释义 `1/4` 不满足 segment 必含汉字条件 | 10／34 |
| open | 74352 | 本地 ENTRY；多段导航依赖 eye／mind 的隔离分支，9组件／48义项被删除出候选 | 9／48 |
| quickly | 无独立索引；主来源86564 | quick 中3个带义项子组件已实际提取，quick → flash 失败导致一起隔离；另发现19163的前置词形候选 | quick源合计4／10 |
| can't | 15847 | `(cannot)` 开头的口语形式说明边界失败，源索引存在但包中没有条目／映射 | 0／0 |

### 3.1 精确代码原因

- **英文括注边界**：`segment.mjs:19`起要求含汉字，随后候选单元必须以汉字／特定中文引号或“括号内部含汉字”起头。`(see)` 后接中文形成同一个词法单元，但括号内部只有英文；`read` 紧接中文也不是汉字起头。`extract.mjs:94–95` 得到 null 后登记 MEANING_BOUNDARY_UNKNOWN，而非原文无中文。Light／left／thought／can't 属同类结构，具体段落不同。
- **短语导航硬依赖**：`references.mjs` 将箭头后的 see 标成 SEE；`diagnose.mjs:9`只把非根 SEE_ALSO／COMPARE 当可选；`:27`把其他引用聚成源级 dependencies；`:40`遇任何非 TARGET_PRESENT／OUT_OF_SCOPE_PHRASE 分支便把整源 available 改为false；`:66`把 ENTRY 改为 FAIL 并清空正式 regions。引用前的短语虽未当释义，仍成为主词硬依赖。
- **局部失败放大**：`extract.mjs:20`和末尾 issues 判断把局部义项保留在 quarantinedRegions，却不进入正式 regions。light／read／saw 的其他有效候选并非没读到，而是采用前被隔离。
- **映射链断裂**：正式 bundle 只消费采用候选；完整词形表也必须有可用主组件及可接受目标，ALIAS／候选存在不等于最终 form 存在。本轮查包和SQL确认这些缺词无有效映射，不能靠在线删词尾解决。
- **真实源缺陷仍存在**：flash 40709 在第9个major存在缺失的 same-as 英文目标（中文尚有内容），触发 `extract.mjs:78` SOURCE_TEXT_DEFECT；本轮没有补回目标。它不应直接证明 quick 的其他独立释义也缺失。

源码版本、精确行号与判断片段见 [rule-locations.json](rule-locations.json)。未改任何这些正式规则。

### 3.2 新查实的依赖路径与结构区别

- **quick 86564 → flash 40709**：quick本地成功，flash源说明缺目标；quickly3子组件随主源隔离。这条路径同时有原HTML范围、真实提取、正式包零候选和DB未命中的证据。
- **open 74352 → eye 38239 → mind 67461 → piece 80201 → bit 10800／10825**：不是眼前一个链接失败，而是多层依赖传播；其他同词头分支也保留在本机图中。
- **see 95294 → dead 27471 → track 110858 → beaten 9129**，末端 SOURCE_TEXT_DEFECT；另有 day／eye 路径，不能只修第一个目标便宣称 see 恢复。
- **leave／lie → take → word**：末端 SUBENTRY_STRUCTURE_UNKNOWN，说明子头识别也能经引用影响无关主词。
- **close → quarter 86369**：局部段落有英语及分数表达，但没有汉字；它不是典型“英文括注+中文”问题。需要独立设计数字义项处理或正确局部作用域，不能套同一边界补丁。
- **quickly 的补充来源19163**：标题是 chop chop，当前 SKIP；直接p中出现前置 quickly＋ADV，机器发现结构候选。它仍可能是该短语解释的编排，不据此批准为独立 quickly 词条；本轮主恢复证据仍来自 quick 中的3组件。trace已覆盖该候选，不因无独立MDX索引而判 RAW_ABSENT。

逐词JSON只列最多128条因果路径示例，BUDGET_OR_CYCLE明确表示截断／循环，不冒称悬空；完整有界邻接证据留本机 dependency-paths.json。ROOT别名、多源分支和实际自循环与read同形语法说明分开分析。

## 4. 全量结构、统计口径与恢复候选

### 4.1 与文档独立lxml扫描对照

| 项目 | 本轮parse5实际值 | 文档值 | 解释 |
| --- | ---: | ---: | --- |
| wt-container | 123412 | 123412 | 相同 |
| major直接p | 199996 | 199996 | 相同；不同于r4所有后代p |
| 箭头＋链接p | 13903 | 13903 | 相同 |
| 多词英文前缀＋see导航p／记录 | 1680／905 | 1680／905 | 相同；属于候选结构，不自动批准降级 |
| see also p／记录 | 3368／3261 | 3368／3261 | 相同 |
| pattern节点 | 54071 | 54071 | 相同 |
| 非简单词形表节点／记录 | 15859／15286 | 15859／15286 | 相同；不等于可生成这么多屈折映射 |
| 无词典区域记录 | 13 | 13 | 相同 |
| 英文括注后中文p／记录 | 2265／2181 | 2262／2178 | 有3条差异，尚未闭合 |

括注扫描本轮明确使用安全DOM文本compact及支持直／弯撇号、括注后空白的正则；计划中的独立lxml原探针和该集合逐记录清单未提供，不能只凭总数确定3条属于哪一方口径。它是**未解决的统计差异**，不是多恢复3词；本轮不追认两扫描完全一致。其他匹配计数提供了结构复现证据。初版诊断旁路的更窄正则曾只计441个括注候选，已修正旁路计数并保留旧运行；没有动正式segment。

### 4.2 源处置与报警

实际局部extract：4917 FAIL、87626 ENTRY、4036 ALIAS、25293 SKIP；最终：5311 FAIL、87401 ENTRY、3867 ALIAS、25293 SKIP。依赖阶段额外隔离 **225条原ENTRY＋169条原ALIAS＝394条源记录**。这比单看17个固定词更能量化依赖传播影响，但包含同正文／同词头重复源位置。

| ERROR类别 | 事件 | 源记录 |
| --- | ---: | ---: |
| HEADWORD_UNSUPPORTED | 2146 | 2113 |
| SOURCE_TEXT_DEFECT | 1779 | 1632 |
| MEANING_BOUNDARY_UNKNOWN | 1140 | 1075 |
| REFERENCE_TARGET_QUARANTINED | 448 | 443 |
| SUBENTRY_STRUCTURE_UNKNOWN | 59 | 51 |
| SENSE_MISSING | 45 | 45 |
| INFLECTION_TARGET_QUARANTINED | 18 | 18 |

其他循环／冲突／悬空等见 [全部严重级别计数](issue-severity-counts.json)。类别重叠不能相加。REFERENCE_TARGET_QUARANTINED另有207次WARNING；所以质量报告合计655、转换门槛ERROR448同时成立。SOURCE_TEXT_DEFECT仍是机器问题定位，不等于1632条均由执行代理确认源损坏。

全5311 FAIL按 issue×同源DOM签名形成 **76组**；按SHA256(源摘要＋十进制序号)选每组前5条，不足则全选，合计314个组样本关系、240个独立源位置。执行代理核对全部组样本的局部处置、直接p数、问题数、候选数及同源关联口径；这只是结构元数据审核，**不是240条全部释义的语义准确性审核**，不伪造人工验收。[结构分布](structure-signatures.json)、[样本审核范围](signature-sample-review.csv)。

### 4.3 可恢复候选的上限，非采用决定

- 1758条FAIL仍保留局部义项候选：2200组件、9603义项。
- 394条仅关系类最终失败的记录中，存在404组件、2968义项候选；其中ALIAS没有自身义项，不能把394都当完整词条。
- 数量按物理源位置累计，包含重复正文，不是去重词数，也不代表全部字段或关系已通过。
- 已查实结构适合优先实验：短语导航局部化、英文括注／联合词形说明、子头归属以及映射可追踪。数字释义、未知词头和真实缺目标单列，不放进“边界规则修好便全部可恢复”的分母。

## 5. 工具、测试与未完成项

长期Node命令：`npm run trace -- --mdx … --words-file … --diagnostic … --bundle … --out …`；应用工具README提供用法。复用r4 extract／resolver，不覆盖重复key，扫描全部物理源；完整来源HTML及段落词法单元留本机，Git只归档摘要。词表上限1000词／128KiB，单词128 UTF-16单元；源2MiB、JSONL512KiB、依赖8跳／1024访问，单词摘要2MiB、摘要／关系报告64MiB，RSS1GiB。输出已有目录拒绝，失败保留.partial。

| 检查 | 实际结果 |
| --- | --- |
| Node既有基线 | 76通过 |
| Node最终统一入口 | 81通过；含真实自建MDX trace、重复key、无独立索引子头、严格词表、覆盖拒绝、图分支／循环／八跳、Unicode位置和原子隔离不变 |
| Java相关普通测试 | 14通过：DictionaryQueryTest、DictionaryTest、BundleValidatorTest；不连接数据库 |
| Web／dictionary-tool双JAR打包 | 通过 |
| 开发库真实只读查询 | 57词完成，事务只读=1；固定50词状态和兼容摘要完全复现 |
| 生产规则／源摘要 | 8个解析／采用模块与同步HEAD一致；源及锁文件前后摘要一致 |
| 新r4诊断与历史结果 | 六文件逐字节一致，quality JSON一致 |
| 完整MySQL IT、浏览器、性能 | 未运行；本轮禁止迁移／写库，不借旧成绩充当通过 |

本轮没有新建／修改数据库表、没有导入、没有修改活动指针、没有改用户收藏／翻译／书籍。应用自有数据库会话之外的其他进程可能独立产生业务变化，本报告不声称冻结了整个共享数据库；本轮自身无SQL写入。

本轮可登记：**Q01-01主要追踪目标完成：真实基线、长期工具及17词失败链已交付；括注结构3条跨实现统计差异仍待闭合，结构样本未做全量语义审核。** 不登记r5开发、词典覆盖改善或完整词典质量通过。

## 6. 后续重点（仅建议，未实施）

1. **Q01-02优先**：open／see／think／quick／close等已产生独立候选却因短语导航连带失败，先验证引用作用域与必要关系的区分；保持整源采用，不提前启用PARTIAL_ENTRY。基线记录394条关系类最终隔离，不能承诺全部恢复。
2. **Q01-03紧接**：read／saw／seen／thought／left／lying／light／can't的括注／联合词形结构有直接源证据；另加quarter数字释义负例，防止把不同问题用同一规则强行放行。对quickly19163保持归属审查。
3. **Q01-04不可省**：在目标可用之后，逐条验证reads／seen等形式真正进入forms，并按主／子组件和lemma消歧；命中别名统计不能替代映射存在性。
4. 本次没有数据库漏导入证据，不优先重导入旧包或改查询SQL；没有证据要求更换MDX解析器。Q01-05局部采用仍需独立决策，Q01-06激活不在本轮授权范围。

完整原始证据及试运行留本机，源数据权利仍UNVERIFIED、快照与分发false。用户未批准任何源补写／排除。提交和推送标识见两仓库本任务分支历史。
