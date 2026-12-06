# R03-04：dev 正式切换 OALD10

日期：2026-12-06。状态：完成。readict_dev 已正式启用 OALD10，真实阅读、查词、收藏/取消、录音及翻译冒烟通过。

## 实际修改

- dev 默认 Flyway target 更新至 V12，本机启动配置同步更新；现有迁移文件未修改。
- 删除 COL 词典 Node 解析、构建、特殊词形及身份实验规则、废弃 CLI 和专用测试。音频目录、入口、MDX/MDD 适配器、UUID、`col-normalize-v1` 及 js-mdict/parse5 保留。
- 将音频使用的严格 JSON/JSONL 函数抽成共享模块，保留重复键、Unicode、行边界与预算检查，音频不再加载 COL 词典构建链路。更新应用及音频工具 README。
- 未修改查词界面、正式词形规则、翻译实现、音频格式及媒体，也未加入自动删除逻辑。

## 数据库执行

目标身份经核实为 `readict_dev` / `readict_dev_app@127.0.0.1`。执行前无运行中的 Java/Node 应用实例；V11→V12 成功。正式 Java 工具校验并导入既有 package-06，未重建或重复逐条比对。

- provider：`local-oald10`；schema：`readict-oald10-bundle-1`。
- datasetId：`3ebef0c1-175b-8611-98cf-9bc9e33e938b`。
- contentHash：`4d5b65df48690f53052dcc4983bd82d49bba5c2c0f240af1c141a0850f26b78b`。
- READY：67,696 entry / 100,910 sense / 212,037 form。
- READY 后事务清理：收藏 11→0、例句 11→0、FAVORITE_SAVE 回执 15→0。按实际外键依赖清理，未禁用 FK、未 TRUNCATE。
- 词典 CAS：旧 COL → OALD10，实际活动版本 1→2。重新启动应用，旧查词回执和内存缓存不再保留。
- 新词典真实 HTTP 查词通过后，按旧数据集 ID 及 `readict-col-bundle-2` 身份确认非 active，事务删除 73,624 form、149,337 sense、92,907 entry、1 dataset。最终仅保留 OALD10 READY 数据集。

切换前后账号 1、书籍 4、正文产物 4、章节 141、阅读进度 2、设置 1 不变；独立译文记录均为 0，其他业务操作回执均为 0。启动后既有 TranslationService 每分钟过期清理任务自动移除了 1 条过期 translation_request，维护 SQL 未删除翻译数据。

音频活动数据集 `f6c163ff-131c-8968-8b23-6a1f21db6d4c`、版本 1 保持；1 个数据集、248,283 资源、220,844 映射。未重导入、转码或删除媒体。

## 必要检查

- 后端 package 与 32 项针对性测试：PASS；前端 build：PASS，保留原有大 chunk 提示。
- 独立音频及共享解析测试 34 项：PASS。
- 正式 dev Provider 查询：reluctant FOUND；went→go；saw AMBIGUOUS（saw/see）；lie FOUND（9 义项）；run FOUND（52 义项）；okay REFERENCE_ONLY→ok；不存在的词 NONE。
- 用户在验证窗口登录已有 dev 账号；未重置密码，未创建或迁移用户。真实打开已有《Flipped》，点击原文 run，默认三项、展开全部释义、收藏列表与详情 52 个义项及原文例句通过。
- 查词卡片与收藏详情均真实播放现有录音，以媒体 HTTP 206/Range、播放进度和 ended 事件验证；不声称人工听感审核。
- 原句真实千问翻译成功（上游耗时 1,231 ms、输入 57 / 输出 21 tokens）；保持既有 dev 不持久化翻译配置，未修改翻译实现。
- okay 实际原文点击展示 ok 参考导航且无收藏按钮；left 实际原文点击后切换候选及标题归属通过。saw 两原型由正式 Provider 查询验证。
- 取消测试 run 收藏，确认列表为空；仅精确清除本次已删除 run 收藏产生的 1 条保存回执。最终收藏、例句及 FAVORITE_SAVE 回执均为 0，其他操作回执为 0。
- 返回阅读器、真实下一页/上一页及读取阅读进度正常，候选验证后返回原阅读页。未发现本次新增核心功能问题。
- 早期冒烟脚本因 EPUB 分栏坐标、未挂载 DOM 的 Audio 事件及异步详情加载导致检查失败；修正本机脚本后上述实际功能通过，未以 mock 或修改业务实现规避失败。

## 当前启动与使用

已启动后端 `127.0.0.1:8080`、前端 `127.0.0.1:5173`，使用 dev 配置及现有私有书籍/音频根目录。打开 `http://127.0.0.1:5173/books` 登录使用。后续在应用仓库根目录加载 `.local/Load-LocalEnvironment.ps1 dev`，后端执行 `mvn spring-boot:run -Dspring-boot.run.profiles=dev`；另一终端 frontend 下执行 `npm run dev`。凭据及本机配置不提交。

## 保留问题与边界

音频继续依赖现有目录内的 MDX/MDD 适配器、UUID 和规范化模块，因此保留目录名称及有效共享模块；没有 COL 词典查询或回退入口。前端已有大 chunk 提示未扩大处理。

不重复全量语料、形态、质量、性能或全套测试；不做授权研究，不开发 COL 回退。完整包、响应、维护 SQL 和日志仅留本机忽略目录 `.local/r03-04/`。保留设计仓库既有未提交修改及所有历史技术文档。
