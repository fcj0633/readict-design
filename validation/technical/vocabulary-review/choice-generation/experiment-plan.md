# RV-EXP-01 实验实施与执行计划

2026-12-09｜修订 v0.3｜待实施；本文件用于指导开发 Agent 在设计仓库完成实验，不是运行报告。

## 1. 实施目标与目录

先阅读[技术设计](technical-design.md)第 1～2 节明确 E1/E2/E3 与对照技术，第 3～5 节理解多义项组合及过滤，第 6～7 节理解验证与参数。本文负责落地步骤，不另立算法规则。

只在 readict-design/validation/technical/vocabulary-review/choice-generation 下开发。输入为同级 readict-app 现成的 OALD10 正式包。优先 Python 标准库，Python 3.10+；Windows PowerShell 7。独立命令行程序，不新增正式应用依赖或数据库操作。

~~~text
choice-generation/
  README.md
  technical-design.md
  experiment-plan.md
  evaluation-rules.md
  .gitignore
  config.json                 # 待实现，冻结规则和种子
  choice_exp.py               # 待实现，CLI
  choice_exp/                 # 待实现，模块
    bundle.py                 # 加载和校验
    inventory.py              # 统计
    sampling.py               # 样本冻结与身份探针
    generator.py              # A/B、过滤和题目验证
    review.py                 # 盲审表导出与汇总
  tests/                      # 待实现，少量关键合成测试
  results/README.md
  results/<run-id>/           # 后续运行的脱敏证据
  .local/                     # 私有样本、完整题目、临时输出
~~~

无需为了保持目录形式拆成过多文件；可合并短模块，但保证输入、生成、评估职责分离。CLI 和配置名是本次设计的待实现契约，并非已经存在。实验脚本、合成数据、配置及公开结果提交到设计仓库；真实词典、全文、私有原句和人工审核原文不提交。

## 2. P0：确认本机正式输入

1. 在本机检查两个仓库的实际 commit，记录应用包构建基线及本实验代码版本。不要求强制切回旧提交或覆盖用户修改；如果契约发生变化，先记录差异并调整实验版本。
2. 指定已完成的 package-06 目录或其他经验证的同版正式包；检查 manifest 与历史基线相符。若包不在默认路径，请从实际已构建目录定位，不编造文件或重跑全量构建。若没有正式包，阻断 P1～P5；可运行合成单测但不算真实实验。
3. 在应用的 tools/oald10-import 下复用已有离线 validate CLI；使用已有环境，不连接数据库、不运行 import/activate，不启动 Spring。验证报告写设计仓库本机私有目录。

现有命令（PowerShell，以设计仓库根目录开始，显式替换包路径；先准备空的 .local/p0 目录）：

~~~powershell
$design = (Get-Location).Path
$app = (Resolve-Path ../readict-app).Path
$exp = Join-Path $design 'validation/technical/vocabulary-review/choice-generation'
$bundle = (Resolve-Path (Join-Path $app 'tools/oald10-import/.local/package-06')).Path
New-Item -ItemType Directory -Force (Join-Path $exp '.local/p0') | Out-Null
Push-Location (Join-Path $app 'tools/oald10-import')
try {
  & ./.venv/Scripts/python.exe cli.py validate --bundle $bundle --report (Join-Path $exp '.local/p0/bundle-validation.json')
  if ($LASTEXITCODE -ne 0) { throw 'OALD10 bundle validation failed' }
} finally { Pop-Location }
~~~

如现有 .venv 不在此路径，按应用工具 README 使用锁定环境；不得静默回退 COL 或 synthetic-bundle。核对正式 schema/provider、datasetId、contentHash、文件哈希。历史基线不等于当前实际文件；新版合法包需显式登记新实验基线。无需重复 Python+Java 全量验证、MySQL 集成测试或音频试验；已记录的正式验证用于来源，当前输入校验是本次必要检查。

## 3. P1：实现加载及数据体检

实现技术设计第 3～4 节的关联、全量统计与多义项选项组合。按 lemma 聚合全义项；生成每 lemma 的多组完整释义选项、锚点 POS 桶，统计展示组数、预算遗漏和候选池；保留全量合法义项供排除。读取 JSONL、验证摘要及 ID 唯一性、所有 sense/form 指向存在 entry，记录总数和差异。以 sourceLocator 验证抽取字段，不重写解析器。

输出：
- 私有 inventory-details.json：按词性/长度/词条分类的详情及异常记录；
- 可提交 inventory-summary.json：版本、总数、不同 lemma、POS 分布、长度分布、质量原因、候选池大小、身份歧义、选项组合组数及预算遗漏统计；
- material-review.csv（本机）：至少 20 个真实义项的 ID、源定位、人工映射检查结果。若真实原始源缺失，标记 SOURCE_REPLAY_NOT_AVAILABLE，仍能检查正式包内引用，但不能宣称重放源已验证。

初始体检与出题使用同一配置文件；开发集调参后用冻结配置重新生成候选池统计，分别保存初始和最终摘要。阶段门槛：输入完整、关联无错、目标主要词性池有可用候选；若数据体检发现严重源义项问题，先报告，不能继续用错误数据宣称成功。小词性池不足可保留为真实降级，不要求所有 POS 都能出题。

## 4. P2：冻结样本与目标选择

### 4.1 样本构成

开发集 20 个不同 lemma（五类各 4），仅用于调整规则和阈值；正式评估集 100 个不同 lemma（五类各 20），与开发集不重叠。在观察题目输出之前冻结两份清单、抽样方法、目标输入、样本 SHA256 以及随机种子。正式评估集按有意分层样本解释，不代表用户自然分布。

| 分层 | 推荐选取方法 |
|---|---|
| 普通名词 20 | 有名词义项且 lemma 的义项总数 ≤5 |
| 普通动词 20 | 有动词义项且义项总数 ≤5 |
| 形容词/副词 20 | 两类均覆盖，建议各10，义项总数 ≤5 |
| 多义词 20 | 多 entry、多 POS 或义项总数 ≥6；包括常见高多义词 |
| 困难词 20 | unknown、长义项、相近表达、真实词形/同形/低候选池等；不能仅选能成功生成的词 |

先固定困难、多义类，再从未选 lemma 中抽普通三类；同一 lemma 只能归一主层，但可附加标签。抽样从真实包候选集合出发，使用稳定排序+固定种子；不能从已成功生成题目的词反向抽样。若本地已有 EPUB，允许按固定采样策略提供一部分实际阅读词头，记录书目/提取版本及来源标签；否则用包内抽样，不伪称真实阅读数据。不要重复以历史 M02 100/300 开发探针作为独立随机验证；其常见边界词放入独立探针集。

正式样本以真实 lemmaKey 为主，可将每层部分样本构造为 simulated-favorite 引用，用于验证身份一致性；收藏首义只作引用证据，不限制展示组，不要求模拟原句或真实用户操作。不研究语境消歧，不设置语境目标匹配指标。

冻结样本私有 CSV/JSONL 字段 sampleId、split、stratum、lemmaKey、surface（可选）、datasetId、entryKey、senseKey、senseId（按输入类型）、sourceKind、context（可选）、tags。样本冻结时只固定目标身份；开发集调参结束、正式配置冻结后，才按最终预算构造正式集的正确选项并保存完整 senseId 列表。A/B 及随机种子共享，不按结果更换义项。源资料缺失导致目标无法确定也保留分母。

### 4.2 独立边界探针（不混入 100 分母）

至少检查 saw、lie、run、charge、okay、went（这些是现有需求/历史代码探针，实际结果由包确认）；另取一个不存在的字符串、无效收藏引用、unknown POS 或不可读义项。测试形态、普通导航、同 lemma 多 entry、非首义排除、降级；没有某类真实数据则用合成样本验证结构并单独标明。不能把探针成功计入总体覆盖率。

## 5. P3：实现规则并对比

按技术设计第 4～5 节实现多义项组合、共享候选池和候选排列。A 使用身份/锚点 POS/全义项精确过滤；B 在 A 基础上增加包含及 bigram Jaccard。两者搜索预算、长度窗、目标身份和降级条件相同，不引入原句义项选择。只在开发集调整参数，冻结 config.json 后运行正式集；A/B 均为待审核候选。

主种子建议 20261209；开发样本抽样种子 20261201，正式抽样 20261202。正式 100 词各生成 A、B 一次（200 个尝试）。另从正式样本预先冻结 30 词（每层6），以第二、第三种子 20261210、20261211 重复 B（60 个额外尝试）；评估稳定性，不能只展示效果最好的一组。如主实验最终推荐 A，另以相同 repeat.jsonl 和两个种子复测 A，完整审核后才能给出完整推荐结论。全部生成成功题需人工审核；若资源不足先完成主实验并标明重复实验未完成，不给完整通过结论。

每次尝试均记录 status、失败原因、耗时、候选池规模、不同候选数 uniqueCandidatesExamined、含重复访问次数 candidateVisits、每类过滤数量（主原因与多原因分开）；无论是否生成，不静默丢弃。相同输入同规则同种子重跑应产生相同目标、选项 ID、顺序及原因；耗时、时间戳和 runId 可不同。无可靠释义与无合格干扰项要有不同输出。

### 5.1 仅保留必要测试

使用自编合成数据，至少覆盖：
- 真实包契约错误：摘要/ID/关联不匹配阻断；
- 同 lemma 的多 entry 和跨 POS 合法义项不得成为干扰项；
- 确认 INFLECTION 与 NAVIGATION 不混用，歧义显示词头保守降级；
- 中文完整组保留，规范化仅供比较，重复和包含冲突被过滤；
- 四选一唯一正确 optionId、同锚点 POS、三个不同干扰 lemma；正确和错误项均组合多个完整组、预算不足跳过而不截断；未展示合法组冲突及任一候选组冲突均拒绝；候选不足/无可靠释义分别降级；
- 固定种子重现、A/B 共用候选排列；错误引用不能猜身份，正确组合不依赖收藏首义或原句。
不新增完整应用集成测试、浏览器测试或压力测试。合成通过只能证明算法流程，不能证明真实题质量。

## 6. P4：人工评价及结果汇总

按 [评估规则](evaluation-rules.md) 导出盲审表。先提供题面和四个选项，不显示方案、系统答案或过滤规则；评价者在查词确认后标记所有包含任意目标合法义项的选项、可读性等；正确选项不必覆盖所有义项。第二步揭晓系统答案并核对目标及每个展示组来源。A/B 混排，blindId 与内部记录的映射本机保存；同一人也可审核但声明非独立双评审。不得用 AI 代替人工唯一性判定；无法判断则待复核而非通过。

审核每一成功生成题，未生成尝试由程序保留原因并检查降级。对 A/B 全部严重错误和待复核题逐条归因，报告同一目标的配对结果；人工检查至少 10 个被 B 的包含/bigram 过滤拒绝的候选（两种规则尽量均覆盖，包含高风险误排）了解覆盖损失，不必全面枚举每个词的所有候选。

## 7. 待实现的 CLI 契约

以下命令为开发完成后在实验目录执行的目标接口，不是现有命令。实现时保持参数与输出含义；若调整须同步本文和 README。所有输出使用新 run 目录，禁止覆盖旧结果。传入 bundle 路径后再次校验本轮固定摘要。

~~~powershell
Set-Location $exp
python -m unittest discover -s tests
python choice_exp.py inventory --bundle $bundle --config config.json --out .local/run-01/inventory-initial
python choice_exp.py freeze --bundle $bundle --config config.json --out .local/run-01/samples
python choice_exp.py generate --bundle $bundle --config config.json --samples .local/run-01/samples/dev.jsonl --variants A B --seeds 20261209 --out .local/run-01/dev
# 开发集审查、规则调整后冻结 config，记录 SHA256；正式集未用于调参
python choice_exp.py inventory --bundle $bundle --config config.json --out .local/run-01/inventory-final
python choice_exp.py generate --bundle $bundle --config config.json --samples .local/run-01/samples/eval.jsonl --variants A B --seeds 20261209 --out .local/run-01/eval
python choice_exp.py generate --bundle $bundle --config config.json --samples .local/run-01/samples/repeat.jsonl --variants B --seeds 20261210 20261211 --out .local/run-01/repeat
# 若主实验推荐 A，额外执行下行（并将 repeat-a 加入审核、汇总的 --runs）
# python choice_exp.py generate --bundle $bundle --config config.json --samples .local/run-01/samples/repeat.jsonl --variants A --seeds 20261210 20261211 --out .local/run-01/repeat-a
python choice_exp.py probe --bundle $bundle --config config.json --out .local/run-01/probes
python choice_exp.py review-export --runs .local/run-01/eval .local/run-01/repeat --out .local/run-01/review
# 人工填写 ratings.csv 并保留审核者/日期
python choice_exp.py summarize --runs .local/run-01/eval .local/run-01/repeat --ratings .local/run-01/review/ratings.csv --out .local/run-01/report
~~~

生成输出尝试 JSONL 包含全部输入，包括失败和阻断；审核导出支持 CSV UTF-8 BOM（Windows Excel 读取）或 UTF-8 JSONL，防止公式注入，源文字不改变；汇总校验样本、尝试和审核记录一一对应、不得漏审、重复审或用不同输入混算。CLI 非零退出用于输入/契约/内部错误；合法单词无法出题不是运行错误，而是每条尝试的明确状态。

## 8. P5：归档、结论与实施顺序

| 任务 | 交付物与完成条件 |
|---|---|
| EXP-01 输入与体检 | validate 真实通过；实际 hash/counts；初始及冻结配置的体检统计、源检查边界 |
| EXP-02 样本冻结 | 20/100/30 重复子集及探针清单、分层方法、hash；开发/正式不重叠 |
| EXP-03 生成实现 | CLI、配置、必要单测；A/B 同输入运行和固定种子复现 |
| EXP-04 审核 | 每道生成题的真实人工判定，保留不确定；全样本覆盖率及错误归因 |
| EXP-05 结论 | A/B 是否各自达门槛、配对差异及增强过滤的收益与损失、下一步技术选型、实际限制；脱敏证据归档 |

P0/P1 失败则不进入真实生成；P3 无需等待完整产品需求冻结，但不能直接提交生产功能。若 A/B 均失败，先按错误类型修正规则，在新独立评估集重测；不能用原正式集反复调参后称独立验证。实验结果通过也只批准“候选技术具备可行性”，不代表自动出题质量、产品效果或上线通过。

每批任务提交前核对 git diff，禁止 add .local、真实源包、电子书、私有句子、凭据。没有真实文件、没有人工判断、没有实际执行时分别写明 NOT_RUN/BLOCKED_INPUT/PENDING_REVIEW，不生成假报告或填充假指标。
