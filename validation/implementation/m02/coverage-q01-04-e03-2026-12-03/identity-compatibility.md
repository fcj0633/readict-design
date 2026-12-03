# E03 身份变更与收藏兼容性分析

本轮仅离线实验，未修改正式应用、数据集或用户收藏。本文件是未来调整的风险分析，不是数据库迁移方案批准。

## 已核对的代码事实

- V9__favorites.sql 的 user_favorite_word 有 UNIQUE(user_id,lemma_key)，保存dictionary_dataset_id、dataset_version、entry_key、sense_key、lemma_method、normalization_version和快照。
- FavoriteService 根据当前查询回执构建FavoriteDraft；formEvidence先核对当前lemma键和first_surface，再查保存数据集的词形证据。新数据集不应破坏旧数据集证据读取。
- FavoriteLexicalView优先匹配保存的entryKey；跨版本可能按同lemma最丰富source重组当前释义，失败退回快照并标dictionaryChanged。lemma相同不保证语义身份相同，这里需要未来兼容夹具。
- LookupReceiptStore回执有效期600秒，绑定user/book/artifact/dataset及真实entry/sense列表；收藏幂等回执另存，不能混作新查询凭据。
- entry-v2带datasetId，sense-v1带entryId；同源跨版本UUID不同。新旧比较使用源坐标、词头、POS和原文摘要，不能仅比较UUID。

## 未来调整的必要原则

1. 新查询拒绝错误映射不自动删除旧收藏。若旧give-and-take映射到give，该收藏主体有历史事实；不得静默改为give-and-take或合并另一收藏。
2. ran/seen/feet的纯关系说明与真正独立的saw/thought/left等不同。组件拆分、关系说明退出独立lemma或新增作用域，需明确新回执的lemmaMethod及选择范围，不能批量按表面词归并。
3. 保存时的义项与上下文快照不随词典切换重写。旧READY只要被收藏或回执依赖就不能清理；切换和回退保持数据集身份。
4. POS/义项级映射需要在Node输出、Java校验、Provider、回执签发及FavoriteService.formEvidence同一语义下设计；拼写/缩约也应有明确类型，不能伪装屈折。
5. Node/Java新旧契约只接受显式版本组合，未知关系和错作用域拒绝；必要时新数据集/转换器/规则版本独立命名。现有数据库是否足够须在正式设计阶段评估，禁止改已执行迁移。

## 后续必须验证的场景（本轮未执行）

旧收藏打开及快照回退；跨版本同lemma不同组件；旧词形证据保留；新回执不引用旧义项；旧回执过期与权限；两个旧主体不可自动合并；幂等保存/取消重放；新旧READY切换和回退；关系-only及多原型查询的收藏选择。真实数据库测试只在独立授权的readict_test，本轮未连接任何库。
