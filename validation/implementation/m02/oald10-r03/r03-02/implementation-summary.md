# R03-02 后端实现说明

本阶段将正式词典校验、导入及 Java 查询切换为单一 OALD10 契约。基线为应用 d7aaef3、设计 be2432e；R03-01 包及离线规则未修改。实际验证见同目录 JSON，不以合成测试代替真实数据验证。

## 模块与存储

- BundleValidator 使用正式 schema、跨记录身份/定位/证据检查及冻结副本。BundleSchema 仅实现当前锁定 schema 使用的有限约束集合，不提供多词典 registry 或任意外部 schema 执行入口。schema/resource-lock 位于 classpath；测试逐字节核对离线工具原文件。JAR 在不含 Python 工程的工作目录运行 validate。
- 必需字段、类型/空值、长度、UTF-8 字节预算、源 bank/row/owner/sense 路径归属、同源 sequence/hash、连续义项、引用/唯一性、实际 POS、priority 和身份边均检查。仅支持 oald10-structure-v3 的证据，REDIRECT 保留在格式枚举中但本规则版本拒绝。
- V12 只扩展关系约束并添加 identity_confirmed；旧行默认 false，不将其解释为新可信词形，不改写旧 metadata，不执行任何删除。V1—V11 未修改。现有 (dataset_id,lemma_key) 及 form 主键 (dataset_id,surface_key,entry_id,relation) 支撑查询，没有额外建重复索引。
- DictionaryImporter 适配新 counts，完整保存 entry/sense/form JSON 及可查询列。保留 500 行/参数字节预算分批事务、租约/心跳、checkpoint、恢复、身份冲突、READY 与 active CAS。
- DictionaryTool 保留 validate/import/inspect/activate/query；词典不再接收旧 LOCAL_MVP 参数或 COL 包。AudioTool 及独立音频格式未更改。DictionaryQuery 移除旧 R4 比较字段并输出 resultKind，继续使用只读事务。

## 查询与响应契约

精确与可信 INFLECTION 同时读取；无可信结果才读取 NAVIGATION 一跳。按 entryId 去重，精确优先，其次原生 10、LemmInflect 20、导航 30；不同独立 entry 全部保留。批量读取缺少的目标和 senses，每批最多 500 ID，不使用逐候选查询。

响应数组顺序为展示顺序。regionOrder 与数组一致；hint 在同层稳定优先，义项可稳定优先匹配 POS，原 providerOrder 不改写。无 hint 时按 sourceOrdinal/sectionOrder/componentOrder/entryId 与原始义项顺序。后续前端必须服从数组顺序，不再按旧 richestSource 逻辑择一或恢复原序。

FOUND/AMBIGUOUS 表示一个/多个可信 lemmaKey；同一 lemma 的多个独立记录仍可为 FOUND。仅导航为 NOT_FOUND + resultKind=REFERENCE_ONLY，related regions 的 identityConfirmed/favoritable=false，resolvedLemmaKey/entry/lookupId=null。完全无候选为 NOT_FOUND + NONE；非法选词沿用 UNSUPPORTED_QUERY。region 携带 matchKind/priority/matchEvidence、真实 entry/sense ID、来源和数据版本，不伪造 COL 源区间或授权属性。

LookupService 仅为可信可收藏义项生成 FavoriteDraft；导航测试还直接调用 FavoriteService.save，确认相关 sense 没有 draft 时被拒绝，且不进入写事务。保留原来源/书籍归属和账户检查。缓存仍按 datasetId/queryKey 保存基础结果，hint 对深拷贝生效；每次请求先检查当前活动数据集，旧 COL 即使已缓存也不可继续查询。

## 本阶段边界

没有启动 dev 应用或改变 dev 活动指针。当前 dev 仍保存旧 COL，运行新后端时该数据集会被拒绝，这是尚未切换的阶段边界，不是 COL 回退支持。未清空收藏、旧词典或音频。

音频仍要求 col-normalize-v1；新词典版本传入时返回 AUDIO_NORMALIZATION_UNSUPPORTED，由查词服务作为辅助错误处理而保留文本结果。本阶段不重建音频、不伪装词典规范化版本。前端仍存在旧同形词聚合/排序和未展示导航的问题；完整收藏展示及已有主体形态识别过滤待 R03-03，一致性测试通过不等于浏览器及完整 HTTP 产品验收。

实现提交：[979c6ba](https://github.com/fcj0633/readict-app/commit/979c6ba4d893f0df7d030a9b98cbb4a2da6d3ca4)。
