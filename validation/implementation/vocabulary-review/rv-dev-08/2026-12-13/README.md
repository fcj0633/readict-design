# RV-DEV-08 单词复习集成验收

2026-12-13（Asia/Shanghai）｜[任务书](../../../../../docs/technical/implementation/vocabulary-review/RV-DEV-08.md) · [验收追踪](matrix.md) · [部署与恢复手册](deployment-and-recovery.md)

## 验收及发布判定

**首版通过隔离环境集成验收。实际环境尚未放行。** 本轮发现并修复刷新时回执核对顺序问题。实际部署须先确认目标 14 条迁移历史、停写与备份、应用的目标环境连接配置、负责人及受限范围冒烟。开发配置仍以 V12 为默认目标，数据库守卫当前接受本机 dev/test。实际环境的授权、备份、切换、上线后的冒烟均待发布窗口。 [运行手册](deployment-and-recovery.md)

- 应用起点 [15582c1](https://github.com/fcj0633/readict-app/commit/15582c1c7d7cf51503fbae95124fb7c6d56c6c8a)，验收修复版本 [5d17c42](https://github.com/fcj0633/readict-app/commit/5d17c424aa2b36e4d04f2e5037a1f259d5df43de)。设计起点 [4eb8b49](https://github.com/fcj0633/readict-design/commit/4eb8b49e20336f83689023462412d1960966b588)。
- 正式 Spring 应用连接 `127.0.0.1:3306/readict_test`。MySQL 8.0.44、Flyway 12.4.0、Java 21、Edge 158.0.4370.61；账号和权限范围复核后使用测试夹具。V13/V14 校验值 `1333881720`／`1609539489`。词典为 [04 已核验的 OALD10 包](../../rv-dev-04/README.md)，录音为已校验的本地真实 MPEG 子集。自编 EPUB 和测试账号用于实际流程。
- 开发与生产数据库未连接。恢复演练只使用本机端口 33308 的独立临时 MySQL。全套 A1 和 FSRS 实验、真实词典包全量导入留用既有结果。

## 自动化复验

命令在应用仓库根目录执行。MySQL 命令先加载专用的 test 环境。

| 命令 | 结果 |
| --- | --- |
| `mvn -f backend/pom.xml test` | 177 项，174 通过、3 跳过、0 失败 |
| `mvn -f backend/pom.xml -Pmysql-it verify` | 集成 101 项，91 通过、10 跳过、0 失败；Spring 验证 14 条迁移，当前 V14、执行 0 项 |
| `mvn -f backend/pom.xml -Pmysql-it '-Dtest=ReviewTimeTest' '-Dit.test=ReviewExerciseIT#reviewApi*' '-Doald10.bundle=<本机 OALD10 包>' verify` | 1 项时间单测及 3 项正式 HTTP 集成通过。包含原子回滚、回执确认、同题竞争、提交与取消／重开／词典激活两种顺序、等于到期及 04:00 生效时间 |
| 前端 `npm run lint`、`npm test`、`npm run build` | 修复后全部通过，102 项测试通过 |
| 实机浏览器脚手架 | 真实 Spring HTTP、MySQL、Vite 和 Edge。夹具直接构造仅用于起点的旧词种子，从有效完成快照产生 g1；浏览器对正式流程用真实请求。测试端切断响应及注入 503 只用来控制故障边界。 |

默认 MySQL 套件跳过需要显式词典包或外部材料的用例。06 的正式接口三项另以实际包执行。翻译授权与错误路径由默认 `TranslationIT` 复验；真实供应商 HTTP 200 及 390px 翻译展示沿用 [07 现有实机证据](../../rv-dev-07/README.md)。本轮未重复实付外呼。

## 浏览器与业务结果

| 场景 | 实测 |
| --- | --- |
| 阅读、查词、收藏和原书删除 | 真实上传自编 EPUB，阅读器打开正文，通过真实查词及收藏 API 保存三个词和三个原句。逻辑删除返回成功，书架隐藏、原书 manifest 不可读，收藏原句仍可读，新词 N2 使用这些句子。M08 的物理文件清理是独立交付项。 |
| 新词 | N1 选择、N2 语境回忆、N3 自主回忆，各三题。暂停保留同一题。正常两题间隔，固定 `COMPLETE`，C=3、P=9、E=0。 |
| 旧词 | 一词 O1 直接正式完成。另一词 O1 认识后通过「记错了」确认遗忘，再通过 O2、O3。组尾缩短间隔，固定 `COMPLETE`，C=2、P=4、E=1。首页按真实正式事件分别显示今日新词 3、旧词 2。 |
| 部分完成与跨组恢复 | 一词 O1 通过，另一词 O1 Again 后到 O2。以本机夹具移除该词当前计划，实际重试事务固定 `PARTIAL`，C=1、B=1、P=2、E=1。真实修复服务从可信完成快照恢复第 1 代和原两种到期，再复习时沿用原任务与 O2 阶段。O3 完成仍采用原 Again 与原观测时刻，生成第 2 代。原组结算保持相同。 |
| 系统暂缓、失效、账号隔离 | 单词计划确证阻断固定 `SYSTEM_BLOCKED`，C=0、B=1、P=0，且同代次可恢复。全组取消固定 `INVALID`，N=1、R=1、C=0；另一个账号读取历史组返回 404。 |
| 未知提交与后续失败 | 提交真实落库后在浏览器丢弃响应，原请求可核对为 `CONFIRMED`。旧前端刷新时先读组，组 503 阻止了原请求核对。修复后刷新先核对原请求，再尝试读当前组；503 时显示上一题已保存。后续题目准备故障单独重试，提交次数和已确认 P 保持不变。 |
| 音频、布局和前端回归 | 浏览器取得真实授权 MPEG 206。新增桌面与 390px 截图。多义项展开、授权翻译及原题恢复的对照图沿用 [07](../../rv-dev-07/README.md)。 |

[浏览器结构化结果](browser-results.json) · [刷新问题复现](browser-reproduction.json)

| 真实运行截图 | 证据 |
| --- | --- |
| 学习首页和 N1 选择 | [首页](screenshots/01-home-1440.png) · [四选一](screenshots/02-new-choice-1440.png) |
| 丢响应及已保存后的 GET 故障 | [结果未知](screenshots/03-unknown-submit-1440.png) · [已确认、下一题待加载](screenshots/04-confirmed-current-unavailable-1440.png) |
| 正常完成及旧词纠错 | [新词结算](screenshots/05-new-complete-1440.png) · [旧词纠错 390px](screenshots/06-old-corrected-390.png) |
| 异常结算与恢复 | [部分完成](screenshots/07-partial-1440.png) · [恢复到 O2 390px](screenshots/08-resumed-original-task-390.png) · [系统暂缓 390px](screenshots/09-system-blocked-390.png) · [全移除失效](screenshots/10-invalid-1440.png) |

## 迁移与恢复演练

- **放行前。** 逐字节核对应用打包的 V1–V14；使用 V12 检查点中的两个所有者、两条收藏和两条例句。在副本 V13 首张表后注入 MySQL 1146，观察到只留 `review_user_state`、历史 V13 失败、无 V14、原收藏与例句保持。将冷检查点恢复到独立数据目录，原制品 V13/V14 成功，V1–V12 历史保持，档案每收藏恰一份 `NEW`，其他复习表为空；Flyway validate 通过，二次迁移 0 项。 [演练结果](migration-results.json)
- **放行后。** 用实际应用核对测试账号的原 SUBMIT 回执与当前计划，精确导出一个合成账号的相关行至 V14 副本，再冷拷贝恢复。验证事件、任务、题、成员、原回执以及计划整行摘要相同。再次 Flyway validate，迁移 0 项。最终 O3 的第 2 代原回执仍指向相同完成事件，首评 Again 及观测时刻相同。副本复核通过 SQL 执行，应用侧确认使用受守卫保护的原测试实例。此演练覆盖备份恢复与事实保留，目标部署的备份恢复、日志回放、切换和冒烟另按运行手册执行。 [演练结果](opened-restoration-results.json)
- **清理。** 真实测试库保留原有 3 本书，收藏、例句及九张复习表均为空。字典与音频活动槽均恢复为空，版本按测试操作推进。首次浏览器夹具结束时发现清理步骤漏掉收藏变更回执，已按确切所有者补清并修正临时夹具；最终脚手架和清点均通过，两个批次八个临时账号、会话及收藏变更回执均为零。两组私有测试书库已移除。 [清点结果](postcheck.tsv)

DB13 大规模容量、Q13 同规模新词典激活的资源峰值、语义质量及自动历史清理仍沿用原边界。当前证据覆盖既有首版功能，不作为容量、学习效果或生产环境验收。 [验收追踪](matrix.md)
