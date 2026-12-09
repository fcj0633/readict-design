# R03-03 实现说明

本阶段沿用 R03-01 的 package-06 以及 R03-02 的 OALD10 Provider。未重建词典、改变词形关系、增加迁移、切换 dev 或清理 COL。前端保持现有卡片布局、默认三义项及展开方式。

## 响应与展示

前端明确解码 TRUSTED / REFERENCE_ONLY / NONE。身份字段必须为布尔值，关系与 priority、状态、原型数量及 resolvedLemmaKey 必须一致；非法 UUID、词性和核心文本拒绝。可选音标、标签、rawPos 不可用时不会丢弃合法中文。完整音频数据仍走原音频接口。

候选按照 lemmaKey 首次出现排列；同一候选遍历 regions 数组及 senses 数组，只去除重复 senseId。独立 entry、不同 ID 的相同中文均保留，不再使用 richestSource、源序重排或中文相似度去重。保留每个展示义项所属 region，用于收藏资格与音标选择。canonical POS 优先，rawPos 仅对明确标签有限回退。

参考卡片标题使用原始 surface，标明相关词条，使用既有候选、释义和展开控件。可播放相关词条的真实录音，但不会挂载收藏按钮或调用 state-source。可信响应缺少回执时只读展示；无候选及查询错误保留 source-only 识别已有收藏的入口。

## 收藏

候选收藏状态只使用 lookupId + 实际首个展示 senseId；状态失败只提供重试，不回退到原文匹配。两种按钮模式在类型上区分。候选 key 使切换后的状态与旧请求隔离，保留来源、账户、幂等及服务端 draft 校验。

动态释义聚合当前收藏 lemmaKey 的所有可信 regions，按数组顺序去重 ID。列表上限为二，详情保留全部；当前释义无法取得时仍使用原 meaning_snapshot 与 ipa_snapshot，不覆盖历史快照。

formEvidence / matchWords 仅接受 INFLECTION AND identity_confirmed=TRUE，保留 dataset 与目标 entry 约束。source-only 另查询匹配收藏所依据数据集内全部精确及可信形态原型；即使其中只有一个已收藏，只要存在多个合法 lemma 就拒绝自动选中。不使用导航建立收藏身份。

## 音频与音标

AudioCatalog 的快照从音频 manifest 验证 normalizeVersion。只接受已有 col-normalize-v1 音频算法标识；该标识仅属于既有音频契约，不再由 OALD10 的 lexical-normalize-v1 传入。一次查词固定一次快照，包括未配置状态；每个词在同一快照内查找。收藏发音按真实 lemma 直接查询音频目录。没有修改录音、manifest、ID、哈希、导入格式及媒体文件。

音标从首个展示义项所属 region 选择：en-GB → unknown → en-US，跳过空值。前端、draft、动态收藏采用相同规则；unknown 不标为英式，历史快照回退保持原值。辅助音频故障不阻断中文。

## 回归入口

常规前端 test / build / lint；后端 mvn test；test 的 mysql-it；独立工具 tools/dictionary-import 中 node --test test/audio/audio.test.mjs。

Oald10ApplicationIT 是显式启用的真实集成测试，检查实际库和指针，创建 it_ 账号，经真实登录、上传、阅读和业务 HTTP 验证，启动独立本机 Vite 端口，不改变正式代理配置。音频使用 work 下专属私有目录；默认新建，只有显式匹配本轮所有权标记时才能恢复同一轮中断的目录，拒绝未知旧目录。恢复时先在事务中核对两种指针的 CAS 状态，外部变化会阻断恢复和清理。仅删除本次账号及其业务记录、本次音频数据集和自有目录。

正式完成状态、真实检查结果与未执行项见本目录 README 和结果摘要；本说明本身不构成验收结论。
