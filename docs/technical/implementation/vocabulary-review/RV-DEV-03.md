# RV-DEV-03 建组、调度与收藏协作

[任务导读](README.md) · [实施计划](../../architecture/vocabulary-review/08-implementation-plan.md)

2026-12-12｜已通过定向验收｜[实施证据、批准细则与 04 交接](../../../../validation/implementation/vocabulary-review/rv-dev-03/README.md)

## 交付与前置

依赖 [RV-DEV-02](RV-DEV-02.md)。在 [RV-P02、RV-P05 的相关默认](../../architecture/vocabulary-review/08-implementation-plan.md) 批准后，交付固定成员的建组、恢复、暂停、选题占用、确认阻断、取消及固定结算。真实收藏新建和取消同复习状态一起确认。向 04 提供可重试 slot 及资料资格边界，向 06 提供可复用组变更与结算逻辑。

- 按 [FRS-RV-01 §4–10](../../../requirements/modules/vocabulary-review/specifications/FRS-RV-01-学习任务管理.md)、[FRS-RV-05 §4–12](../../../requirements/modules/vocabulary-review/specifications/FRS-RV-05-组内调度与进度.md)、[业务状态转换 §4–7](../../../requirements/modules/vocabulary-review/business-state-transitions.md) 和 [公共规则 §5、7](../../../requirements/modules/vocabulary-review/business-rules.md)。
- [03 §2–11](../../architecture/vocabulary-review/03-group-scheduling.md) 给出 36/8 题轨迹、四类终态、`waitOrder` 和 `P-last`。复用 [原型恢复/结算用例](../../../../prototypes/vocabulary-review-ui/src/mock/controller.test.ts) 的场景，组内计数及复查走真实服务与 MySQL。
- 真实入口为 [FavoriteController.save/delete](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/favorites/api/FavoriteController.java)、[FavoriteService.save/persist/delete](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/favorites/application/FavoriteService.java)、[FavoriteRepository](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/favorites/infrastructure/persistence/FavoriteRepository.java)、[FavoriteMapper.xml](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/resources/mapper/favorites/FavoriteMapper.xml)、[BookMapper.lockOwned](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/library/infrastructure/persistence/mapper/BookMapper.java) 和 [FavoriteIT](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/test/java/com/readict/favorites/FavoriteIT.java)。按 [06 §7–8](../../architecture/vocabulary-review/06-data-model.md) 和 [07 §5.3、6、10](../../architecture/vocabulary-review/07-api-and-consistency.md) 对接。

## 实施顺序与边界

1. 以现有活动组优先。无同类组时，按建组有效时刻和稳定键分页，新词按收藏创建顺序，旧词按可信原实际到期义务。去重物化任务与当前计划。按 07 执行有界资格核验与续扫，区分确证阻断、未知/临时故障和真实无待办。04/05 交付正式核验器之前，在测试中使用显式的受控材料/计划输入，保留可注入边界。
2. 在短协调事务复检前提、合并有界核验结果、物化至多 10 个任务和固定成员，并写命令回执。两类活动组独立，每类最多一组。暂停保留阶段、顺序、间隔和合法 slot，恢复不重开答题。并发或迟到由版本与回执核对。
3. 实现纯队列选择与事务应用。按 `waitOrder` 扫描满足首次或两题间隔的候选，只有确认无正常候选才允许按设计缩短。未知资格先核验。正式事件才增 P / 更新 last，恢复阻断与确认坏题重入分配队尾序号。跨组沿用任务事实，在新组重新建立队内序号。组进展变化与占用一起落库。只剩确证阻断或全部移除时在触发事务内写固定终态，未知状态不得触发结算。
4. 调整收藏写入口，使可信主体版本可在事务内重核。先取得账号和用户协调锁，再按 07 §10 取得 book / dictionary（有需要时）/ favorite 等。仅实际新建收藏时插入 NEW profile，同一事务保留既有例句快照和收藏回执。重复请求和既有收藏不重置已学习状态，缺少可信 profile 走异常核对。
5. 一次取消事务覆盖所有相关活动组（包括 DONE 成员）：作废 live 题并清材料，取消 OPEN 任务，移除当前 plan，更新成员与 slot，必要时固定终态，标记墓碑，按现有接口物理删除收藏及级联例句并标记原收藏回执。保持已确认事件和历史结算。旧收藏不存在按既有幂等/隔离行为处理，重收藏走新 UUID。禁止把组取消、状态清理和收藏物理删除拆成不同事务。
6. 给 06 留出在同一个提交事务内驱动组、成员和结算变化的入口。保留既有收藏与删除书籍兼容。应用集成测试夹具新增 FK 时按精确用户键清理对应复习数据。

改动限于应用复习分组、协调用例和收藏写入接点、关联仓储和测试。题面内容由 04 提供，正式提交和整体 HTTP 入口由 06 完成。

## 验收与交接

- **核心业务** · 36/8 题确定性轨迹、缩短、暂停恢复、重复开始、阻断恢复回尾和跨组保留首评。检查四类组终态、P/E/C 和固定结算，普通失败持续练习。覆盖 [STAT-01～10](../../../requirements/modules/vocabulary-review/business-state-transitions.md) 的组与取消部分。
- **数据库/接口** · 两窗同类开始唯一、两类可并存、选择与恢复可重入、失效扫描不能创建新组。真实收藏创建/重复/取消/重收藏和跨组取消原子验证，包含 DONE 成员、取消回滚和保留历史。取消与真实 submit 竞争在 06 联合验收。
- **可选优化** · 用较长稳定候选序列采集分页核验与锁等待时间。
- **交接** · 提交队列和事务轨迹、收藏 API 回归结果、实际改动及遗留问题，说明 04 是否可开始使用 slot。
