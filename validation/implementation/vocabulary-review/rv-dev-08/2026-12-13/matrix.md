# RV-DEV-08 验收追踪

[需求编号 AC-RV-01～35](../../../../../docs/requirements/modules/vocabulary-review/acceptance.md) · [统计约束 STAT-01～10](../../../../../docs/requirements/modules/vocabulary-review/business-state-transitions.md) · [本轮验收](README.md)

01–07 指各阶段已归档的正式应用证据。08 指本轮的隔离实机证据。单元／专项用例支持规则和边界，浏览器测试支持指定轨迹。

| 需求编号 | 核对内容 | 已有及本轮证据 |
| --- | --- | --- |
| AC-RV-01、02 | 未收藏无义务，重复收藏保持唯一身份和当前计划 | [03 收藏协作](../../rv-dev-03/README.md) · [05 计划](../../rv-dev-05/README.md) |
| AC-RV-03、04、05 | 两类组、固定成员与组上限，待办未知和真实空状态 | [03 建组、并发和有界扫描](../../rv-dev-03/README.md) · [06 首页契约](../../rv-dev-06/api-handoff.md) · [08 首页面](README.md) |
| AC-RV-06、07、08、09 | N1/N2 只推进阶段，N3 最终完成，失败重置当前词 | [02 轨迹](../../rv-dev-02/README.md) · [06 真实 HTTP](../../rv-dev-06/README.md) · [08 新词轨迹](README.md) |
| AC-RV-10、11、12、13 | O1 认识直接完成；Again 保留首评，强化失败回到选择题 | [02 轨迹](../../rv-dev-02/README.md) · [05 重启](../../rv-dev-05/README.md) · [06 真实 HTTP](../../rv-dev-06/README.md) · [08 旧词和同代次恢复](README.md) |
| AC-RV-14、15、16 | 自主回忆和替代题，纠错规则及显式重开边界 | [04 冻结题面](../../rv-dev-04/README.md) · [06 作答竞争](../../rv-dev-06/README.md) · [07 交互](../../rv-dev-07/README.md) |
| AC-RV-17、18、19 | 有效单句、最多三条例句、完整释义展开和题前信息边界 | [04 材料核验](../../rv-dev-04/README.md) · [06 API 投影](../../rv-dev-06/api-handoff.md) · [07 窄屏](../../rv-dev-07/README.md) |
| AC-RV-20、21、22 | 单例句译文，真实音频与缺失降级，A1 完整组和候选排除 | [04 A1 实装](../../rv-dev-04/README.md) · [07 音频、翻译及布局](../../rv-dev-07/README.md) |
| AC-RV-23、24、25 | 同组重复遗忘、暂停、两题间隔与按正式事件计数 | [03 36 题及 8 题轨迹](../../rv-dev-03/README.md) · [08 新旧词组](README.md) |
| AC-RV-26、27、28 | 暂停与原题、未知提交、下一题失败、四种终态、跨组保留 | [06 原子提交](../../rv-dev-06/README.md) · [07 浏览器](../../rv-dev-07/README.md) · [08 故障及终态](README.md) |
| AC-RV-29、30 | 逾期义务和实际到期，删除原书后可使用已保存例句 | [05 到期和计划](../../rv-dev-05/README.md) · [08 EPUB 原书删除实测](README.md) |
| AC-RV-31、32 | 所有关联组取消、固定历史、重收藏采用新身份 | [03 双组取消](../../rv-dev-03/README.md) · [06 双序竞争](../../rv-dev-06/README.md) · [08 失效结算](README.md) |
| AC-RV-33、34、35 | 词典代次竞争、单词级暂缓、跨账号隔离及计划只更新一次 | [04 激活竞争](../../rv-dev-04/README.md) · [05 同代次修复](../../rv-dev-05/README.md) · [06 正式事件](../../rv-dev-06/README.md) · [08 恢复及账号隔离](README.md) |

| 统计编号 | 核对内容 | 验证 |
| --- | --- | --- |
| STAT-01、10 | 未知和零独立，待办和异常原因去重 | [06 首页与 DTO](../../rv-dev-06/api-handoff.md) · [08 MySQL／HTTP 复验](README.md) |
| STAT-02、03、04、05 | N/R/C/B/P/E 顺序、组上限、暂停及四类结算 | [03 调度与取消](../../rv-dev-03/README.md) · [08 实际结算证据](README.md) |
| STAT-06、07 | 按有效任务唯一完成、代次唯一，非最终练习无计划 | [01 约束](../../rv-dev-01/README.md) · [05 计划恢复](../../rv-dev-05/README.md) · [06 真实事件和竞争](../../rv-dev-06/README.md) |
| STAT-08 | 终态计数、成员、类型固定，私人材料按当前权限 | [03 双组取消](../../rv-dev-03/README.md) · [06 读取](../../rv-dev-06/README.md) · [08 跨组修复](README.md) |
| STAT-09 | 今日真实完成、取消不回退、时间边界与跨日请求 | [06 读写事务与时间](../../rv-dev-06/README.md) · [08 定向 HTTP 复验](README.md) |

| 技术用例 | 证据与限制 |
| --- | --- |
| DB01、DB15 | [01 空库和回填](../../rv-dev-01/README.md) · [08 冻结制品和放行前恢复](migration-results.json) · [恢复手册](deployment-and-recovery.md)。历史自动清理延期。 |
| DB02–08 | [01 约束](../../rv-dev-01/README.md) · [03 活动组、占用、P/last](../../rv-dev-03/README.md) · 08 默认 MySQL IT 复跑持久化与组服务。 |
| DB09–12、DB14 | [05 计划恢复](../../rv-dev-05/README.md) · [06 原子性、取消、首页和时间](../../rv-dev-06/README.md) · [08 定向 HTTP 与恢复](README.md)。 |
| DB13 | 规模、索引容量以及生产负载留给容量验证，本轮未执行。 |
| Q01–08、Q10–13 | [04 OALD10、码点、A1 样本、并发发布及资源](../../rv-dev-04/README.md) · [08 真实 EPUB 材料与题型](README.md)。Q12 复用 100/1,000 词及两次 30 词样本，结构 100%、自动错误 0，语义质量仍为 `NOT_EVALUATED`。Q13 既有资源数据为本机冷建、热索引与小型替代词典切换，同规模词典激活资源及 HTTP 容量尚无实测。 |
| Q09、M08–10、M12–13、API06–11、API13–15 | [06 真实 HTTP 及并发](../../rv-dev-06/README.md) · [08 复验与浏览器读取故障](README.md)。 |
| M01–07、M11、M14–15 | [05 固定轨迹、跨 JVM 和计划异常](../../rv-dev-05/README.md) · [06 首页与计划提交](../../rv-dev-06/README.md) · [08 同代次修复](README.md)。 |
| API01–04 | [02 认证版本与用户隔离](../../rv-dev-02/README.md) · [03 双连接与续扫](../../rv-dev-03/README.md) · [06 首页和 HTTP 校验](../../rv-dev-06/README.md)。 |
| API05、API12、API16 | [04 选题、发布与版本](../../rv-dev-04/README.md) · [07 真实浏览器、音频和翻译](../../rv-dev-07/README.md) · [08 四类终态](README.md)。 |
| API17、API18 | [01 数据库校验](../../rv-dev-01/README.md) · [06 请求事务](../../rv-dev-06/README.md) · [08 默认套件及阅读收藏回归](README.md)。 |
