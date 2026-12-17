# RV-SCOPE-01 新词来源选择与全局到期复习

[CR-0010](../../../requirements/changes/CR-0010-按来源书籍学习新词.md) · [验证与交付](../../../../validation/implementation/vocabulary-review/rv-scope-01/README.md)

学习页内切换范围的后续规则见 [RV-SCOPE-02](RV-SCOPE-02.md)。

## 依赖和实现顺序

基于应用 66a4c8f、设计 654d8fe。独立增量沿用 RV-DEV-01～08 的账号锁、回执优先、组内调度和收藏生命周期。

1. V15 给 review_group 新增可空 initial_source_keys。旧组和 DUE 组为空，原版本迁移不改。V14 不展示选书，指定来源不可建组。启动后根据实际列可用性决定是否提供来源。
2. GET /api/v1/review/home 接受可选 sourceKeys。返回 sourceKeys、sources（key、title、pending）和 allInitialPending。initial 使用所选并集，due 和 completedToday 不使用筛选。activeGroup 和组快照返回组建立时的 sourceKeys。
3. 来源键为用户 UUID 无连字符小写十六进制拼接收藏书名 UTF-8 的 SHA-256 小写十六进制。键用于匹配，所有查询仍按登录用户过滤。历史组只写摘要，不复制书名、原句和译文。客户端按账号保存选择，浏览器禁用存储时仅当前会话有效。
4. POST /api/v1/review/groups/start 只有 INITIAL 可选传 sourceKeys。全部来源省略字段，保持历史请求指纹。多本书逗号分隔，服务端排序去重，首版最多 64 项以限制请求长度。续扫、重试保持同一原请求与范围。DUE 携带筛选返回 INVALID_REQUEST。过期来源返回 REVIEW_SOURCE_UNAVAILABLE，异范围活动组返回 REVIEW_SCOPE_CONFLICT，回首页核对后重试。
5. 在账号及用户锁下核实来源，候选 SQL 使用 EXISTS 在分页前筛选。组、范围、成员、任务和回执同事务保存。响应未知按原编号核对。暂停保留占用。已保存的原题不重新筛选，发布 N2 时对可信例句按来源优先排序。
6. 结算页按组范围重新读取首页，再学一组复用原选择。新词来源变化时提示回首页。新词选择不随旧词复习切换。

## 部署边界

本次仅迁移 readict_test。开发库启用前需单独授权，停写并完成可恢复备份，更新后端包并将开发目标显式设为 15，验证 Flyway、历史组、新词选书和全局旧词，再更新局域网静态前端。首次启动后核实校验值和二次零迁移。失败时停写核对真实表结构及迁移历史，禁止 clean、随意 repair 或覆盖已确认学习事实。不向 V14 旧程序交接有筛选的活动组。
