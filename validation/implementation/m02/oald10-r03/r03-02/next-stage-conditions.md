# R03-03 进入条件与产品边界

R03-02 的工程进入条件以 bundle-validation、import-verification、database-consistency、query-comparison、regression-summary 的真实结果为准；任何未通过项不得以本文件替代。未执行 dev 切换、清理或浏览器产品验收。

R03-03 应完成：

1. 前端按 provider 展示 OALD10，同 lemma 保留全部真实独立记录，删除 richestSource 选择；按后端数组及 regionOrder 展示，不以 providerOrder 覆盖 hint 排序。默认三组/展开/候选切换沿用交互。
2. 解码 resultKind/matchKind/identityConfirmed/favoritable，展示 REFERENCE_ONLY 为相关词条，不将其作为原词命中，不开放原文收藏。后端已不为导航生成 draft；前端隐藏按钮不是安全边界。
3. 收藏动态释义同步保留同形记录与排序；已有主体识别的 formEvidence/matchWords 仅接受可信身份边，排除 NAVIGATION。保留来源、账户、幂等及快照保护，核对新包中文和 IPA 长度与现有快照边界。
4. AudioCatalog/收藏发音使用独立音频规范化契约，复用 golden 证明的算法等价性；不改旧音频包身份、格式或录音数据。
5. 完成真实查词 HTTP/浏览器、候选切换、收藏/取消及发音/翻译联动验证，不能以 Provider IT 或前端构建代替。

已知数据缺口继续沿用 R03-01：an 缺少普通冠词身份，部分缩约/复杂词形或 POS 兼容仍有限；okay/verandah 为相关导航。300 开发探针通过不能外推完整变形或语义质量。不在本阶段追逐特殊词、换词典或新增语言服务。

R03-04 才能执行 dev 导入/激活、历史收藏及 COL 精确清理、旧回执失效和正式产品验收。本轮保留真实 test READY 数据；其活动指针恢复原值且版本递增。
