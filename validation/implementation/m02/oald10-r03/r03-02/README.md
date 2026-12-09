# M02-R03-02：OALD10 后端词典底座执行结果

- 日期：2026-12-05（Asia/Shanghai）。
- 状态：后端阶段验证完成，具备进入 R03-03 的条件；尚未完成前端/音频/收藏完整兼容、dev 切换或产品验收。
- 实现提交：[readict-app 979c6ba](https://github.com/fcj0633/readict-app/commit/979c6ba4d893f0df7d030a9b98cbb4a2da6d3ca4)。
- 依据：[M02-R03 设计](../../../../../docs/technical/implementation/M02-R03-OALD10词典底座替换技术设计与执行计划.md)、[R03-01 历史记录](../README.md)。

## 真实结果

| 项目 | 结果 |
| --- | --- |
| 正式校验 | OALD10 唯一契约；生产校验器与独立工具 JAR 通过，classpath 资源逐字节匹配离线工具 |
| 数据导入 | readict_test / MySQL 8.0.44；V12 成功；67,696 entry、100,910 sense、212,037 form 完整进入 READY |
| 身份关系 | 33,622 可信屈折、178,415 参考导航；NAVIGATION 不提供身份或收藏 draft |
| 内容一致性 | 三表共 380,643 条逐条核对 metadata、独立标量列和 ID，差异 0；manifest 结构一致，无空义项词条 |
| 查询对照 | 原 8,485 种词形、111,648 次选择分母保持；候选/顺序及义项 ID 无接入差异 |
| 形态探针 | 原 300 项开发探针全部保持正确 lemma/POS 和中文候选；不是新独立盲测 |
| 导入成本 | 首次全量 81.60 秒；首次重复导入 2.26 秒；正式 JAR 再次 import 验证 READY 幂等 |
| 回归 | 单测 139 项：138 通过、1 既有联网测试跳过；MySQL 77 项按套件汇总通过；前端 88 项及构建通过；独立音频工具 13 项通过 |
| 环境边界 | test 临时激活后 CAS 恢复空指针，版本从阶段初始 2 单调增加至 26；保留真实 READY 数据集。dev 活动版本 1、旧活动 ID、11 条收藏及 11 条例句、迁移版本 11 的选定快照均一致 |

MySQL 全套运行先暴露 FoundationIT 遗漏已存在的 V11 翻译表；补齐精确表清单后，重新运行完整单测及 FoundationIT/DictionaryIT/Oald10DatabaseIT 共 21 项 IT。77 项为最终各套件结果合计，详细轮次、历史失败及陈旧 XML 排除见 regression-summary.json，没有删除或禁用原测试。

数据身份沿用 R03-01：datasetId `3ebef0c1-175b-8611-98cf-9bc9e33e938b`，contentHash `4d5b65df48690f53052dcc4983bd82d49bba5c2c0f240af1c141a0850f26b78b`。没有重新构建词典、改变适配规则或扩展 NLP 服务。

## 实际查询与差异

- obscure、reluctant、apprehension、wistful 返回可信中文；saw 保留 saw/see，left 保留 left/leave，written 保留 written/write，people 保留 people/person。
- went→go、children→child、oxen→ox、can't→can 保持；lie/lying 保留 lie 下全部合法独立记录。
- verandah 返回 porch/veranda、okay 返回 ok 的参考候选：status=NOT_FOUND、resultKind=REFERENCE_ONLY，resolvedLemmaKey/entry/lookupId 为空。an 与不存在词无候选。
- men/geese/knives 只返回可信 man/goose/knife 候选，不混入其他 POS 的参考导航。
- 精确或可信结果存在时抑制导航，因此不等于离线“全部边”枚举；这属于已定义查询策略，不是丢失可信词条。没有重新进行语境义项盲审或人工验收。

## 本机性能

单位 ms；每格为 P50 / P95，均为五轮，分组样本量保留。

| 类别 | 应用冷缓存 | 应用暖缓存 | 冷/暖样本数 |
| --- | ---: | ---: | ---: |
| 精确 | 2.36 / 3.96 | 0.63 / 0.64 | 20 / 20 |
| 可信词形 | 3.57 / 4.74 | 0.57 / 0.89 | 20 / 20 |
| 多原型/同形词 | 2.92 / 5.06 | 0.30 / 0.90 | 20 / 20 |
| 参考导航 | 3.36 / 4.16 | 0.33 / 0.99 | 5 / 5 |
| 未命中 | 1.48 / 2.89 | 0.25 / 0.69 | 10 / 10 |

暖缓存仍读取活动指针，每次 1 个 mapper select；冷缓存分别约 4、5、4—5、6、4 个 select，按批读取而非逐候选查询。EXPLAIN 确认精确使用 ix_dictionary_lemma、词形使用主键 surface 前缀。未清空 InnoDB 缓冲池；在集成进程中测量，小样本结果不等于正式 HTTP SLA、容量或冷启动性能。

## 交付与下一阶段

代码覆盖正式 BundleValidator/classpath 契约、V12、Importer/Tool/Mapper、LocalDictionaryProvider、LookupService/DTO、故障和真实数据测试；未修改前端、音频与翻译源码。完整模块说明见 [implementation-summary.md](implementation-summary.md)。

现有前端仍可能丢弃同形词记录并覆盖后端排序；音频规范化尚未解耦，新词典调用返回辅助音频错误。收藏动态展示及已有主体的关系过滤也留给 R03-03。后端已保证导航不能生成收藏 draft，并验证保存入口拒绝相关 sense。dev 仍为旧活动词典，新后端会拒绝该数据集；本轮没有启动 dev 应用，不宣称整个应用已可切换使用。

入口：[输入](input-manifest.json)、[校验](bundle-validation.json)、[导入](import-verification.json)、[全量数据库一致性](database-consistency.json)、[查询对照](query-comparison.json)、[性能](performance-summary.json)、[回归](regression-summary.json)、[环境边界](environment-boundary.json)、[问题](issues.json)、[下一阶段条件](next-stage-conditions.md)、[复现](reproduction.md)、[运行绑定](run-manifest.json)。完整释义及日志保留本机，不提交。
