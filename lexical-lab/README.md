# Readict M02-R02 lexical lab

独立词典选型实验，仅修改设计仓库。输入默认相对工程位置：`../dictionary-data`、`../epub`；正式应用位置为 `../../readict-app`。不使用 COL 数据与采用机制。

## 环境与安装

验证环境为 Windows、Python 3.10、JDK 21、Node 24。需要已有应用前端依赖（tsx）及后端打包 JAR 中的依赖。Java 源码从应用只读编译到本工程 `.local/java`，不会运行 Spring Boot、连接数据库或修改应用源码。

```powershell
python -m venv .venv
.venv/Scripts/python -m pip install -r requirements.lock
.venv/Scripts/python -m pip check
```

完整依赖版本见 `requirements.lock`；模型 wheel URL 与 SHA256 见 `dependency-artifacts.json`。本机首次安装遇到 pip 的 Windows 证书路径阻塞，实际通过 PyPI JSON 元数据下载 wheel、验证 SHA256 后离线安装；这一临时环境准备脚本不纳入源码。

## 重现顺序

下面所有命令均在本目录执行，`py` 表示 `.venv/Scripts/python`，逐条运行：

```powershell
.venv/Scripts/python lab.py export
.venv/Scripts/python lab.py freeze
.venv/Scripts/python lab.py reference
.venv/Scripts/python lab.py upstream
.venv/Scripts/python lab.py adapt
.venv/Scripts/python lab.py morphology
.venv/Scripts/python lab.py coverage
.venv/Scripts/python lab.py quality
.venv/Scripts/python lab.py quality-screen
.venv/Scripts/python lab.py roles
.venv/Scripts/python lab.py navigation
.venv/Scripts/python lab.py offline-index
.venv/Scripts/python lab.py offline-compare
.venv/Scripts/python lab.py replay
.venv/Scripts/python lab.py benchmark
.venv/Scripts/python lab.py blind
.venv/Scripts/python lab.py review-summary
.venv/Scripts/python lab.py combined
.venv/Scripts/python lab.py report
.venv/Scripts/python -m pytest
```

`upstream` 需要把 `upstream-lock.json` 中七个项目检出到 `.local/upstream/<name>`，并切换到锁定提交；只读研究相关代码与测试，不要求运行全部上游工程。`adapt` 拒绝覆盖已有 SQLite；重建时先归档 `.local/lexical.sqlite` 及本轮证据。`freeze` 和 `reference` 重跑必须与现有冻结内容相同，否则报错；换输入或抽样规则应创建新运行，不能改写这次基线。

本轮先全源导入，再把所有实际查询及其原型/原生/NLP 候选闭包按最终适配器从原始文件重放刷新；最终只读 `replay` 为零差异。完整初版全源结构快照保留为历史诊断，不作为最终内容质量计数。全新导入会对未被查询的条目也使用最终规则，因此数据库字节数和初版全源内容角色计数可能不同；评价查询的最终逻辑、输入摘要和冻结样本不变。

结构和覆盖工具可以重跑；AI 参考答案与审核判断属于显式证据，不是运行 Python 就能重新完成的语义审核。`reference-answers.tsv` 是本次从原句形成的独立参考答案，先于候选抽取冻结；审核表绑定冻结样本和盲化候选。`review_view.py` 可查看本机完整／紧凑盲审内容。紧凑模式的中文关键词仅用于帮助审核定位候选，不是语义评分器。

`supplement_audit.py` 的 30 对额外抽查依赖本轮本机冻结的句子和独立参考 `supplement-reference.tsv`，不在无人审核的新样本上自动复用。`quality-screen` 绑定源文件与中文视图摘要，输入变化会拒绝沿用。首轮安装之外不需要临时环境脚本；正式实验入口均在本目录。

## 实验边界

- T0：精确词头。T1：精确＋原生明确屈折／exchange。普通重定向保留为导航，不认定为同词形。
- T2：精确＋LemmInflect 词典候选，不采用 OOV 猜测。T3：精确＋spaCy 目标位置分析。T4：原生＋LemmInflect＋上下文候选，精确结果始终保留。
- T0/T1/T2 为全部成功导入书籍的不同词形测试；T0—T4 同时在 300 条语境运行。组合全量覆盖使用不含 NLP 的原生＋LemmInflect 联集，并单独命名，避免冒称 T4 全量语境分析。
- 命中是结构化可用性；语义正确性来自独立审核。多义词第一释义按精确优先、原词典顺序，不自动进行语境排序。
- 原型／词性参考允许真正歧义；缩约形式记录多个组成部分。候选中不符合当前语境的合法原型属于上下文噪声，不一律标成错误词形。
- 全量语料保留所有可选词和失败书籍；普通词、专名无法确定时不删分母。频率是两本有效 EPUB 的内部频率，不能当作通用英语词频。
- 语义初审为 AI，人工复核状态单列。公开产品授权是独立门槛，代码开源许可不等于商业词典内容授权。

## 输出与隐私

可提交汇总放在 `../validation/implementation/m02/lexical-r02`，总报告在 `../docs/technical/research`。原始书籍、词典、正文索引、全部词义、盲化候选、逐词查询和大型数据库只留在忽略的 `.local` 或原始输入目录。提交的样本定位可以在持有相同输入时重建证据，不包含 EPUB 原句或完整词典释义。
