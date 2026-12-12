# RV-DEV-07 正式前端接入验收

2026-12-13。实施起点为应用 `311818a`、设计 `b7e5ea5`，应用实现 [15582c1](https://github.com/fcj0633/readict-app/commit/15582c1c7d7cf51503fbae95124fb7c6d56c6c8a)。按 [任务书](../../../../docs/technical/implementation/vocabulary-review/RV-DEV-07.md)、[原型验收](../../../../prototypes/vocabulary-review-ui/validation/README.md) 和 [06 API 交接](../rv-dev-06/api-handoff.md) 组织实现与验证。

## 实现及复用

- `/review` 使用正式 AppLayout，学习和结算采用原型专注布局，并纳入 RouteGuard 与精确登录回跳白名单。首页读取独立复习偏好、两个活动组及服务端计数。直接进入学习路由先核对活动组，建组由明确操作触发。
- 保留原型 Home、Study、SummaryPage、WordHead、Prompt、Feedback 与 StudyHeader 的展示结构。复习 CSS 局部作用于复习页面，沿用固定底部动作、长选项换行、前三组释义和可展开反馈。
- 复用 `lib/http.ts` 的会话和 CSRF。按实际组、题、作答和反馈修订调用接口。按账号及种类在 sessionStorage 保存原请求 UUID 和最小待确认命令。提交确认与最新快照独立处理，查不到回执保留原身份，下一题失败重试选题或发布。页面退出和账号切换后屏蔽原页面异步回调。
- 发音沿用 `useFavoriteAudio` 和 `PronunciationPlayer`。原句展示和请求沿用 `FavoriteExample`、`useTranslation` 与授权收藏例句接口。反馈展示已保存译文，用户操作才发送新翻译。
- 联调发现 06 的题前词头条件写反，四选一和自主回忆的 headword／ipa 为空。使用原端点修正投影。语境题继续用原句目标词形显示。原 06 抓包保留当时结果，07 的真实界面采用修正后的报文。

## 验证

- 工程检查通过 `npm run lint`、`npm test` 和 `npm run build`。102 项前端测试覆盖既有功能，以及新增的真实形状解码、原键恢复、账号隔离和安全回跳。
- Edge 158.0.4370.61 实际连接正式 Spring 后端、MySQL 8.0.44 的 `readict_test` 和 OALD10。用测试账号完成新词 3/3 共 9 次正式练习，以及旧词遗忘后强化 1/1、3 次练习、1 次未通过。验证暂停、刷新、恢复原反馈、显式重开和另一窗口重开的旧版本拒绝。切号后使用独立时区与待办。取消收藏后读到真实失效结算。
- 在浏览器侧分别注入已实际提交后丢响应和下一题发布失败。原键核对取得已提交确认，仅重试下一题发布，第一次正式提交只发送一次且服务端 P 仍为 1。
- 真实 MPEG 播放返回 HTTP 206，同题揭晓、刷新及暂停恢复总计一次自动发音查询。仅在 test 临时挂载 5 条原录音，复制前逐条核对 SHA-256。开发库仅以只读事务核对既有音频映射。授权旧译文直接显示，主动翻译以合成例句调用已有千问配置并取得 HTTP 200。
- 视觉检查覆盖 1440×900、1366×768、1920×1080 和 390×844。实测长释义默认三组、展开全部、无横向溢出且主操作保留在视口。实际回归收藏列表、书架 EPUB 导入及阅读器正文。删除接口返回 202。短轮询内未观察到后台物理删除，测试书籍记录和独立存储由夹具按范围清理。正式浏览器重点覆盖正常结算和失效结算，部分和全暂缓的完整实机轨迹留给 RV-DEV-08。
- 后端定向复验的真实 HTTP 新旧词流程通过，新增题面投影断言。V13／V14 沿用原迁移。测试词典及音频恢复原未激活状态，复习夹具、临时音频、例句翻译请求和会话均已清理。开发与生产环境维持本轮开始时的部署。

## 正式浏览器截图

| 核验点 | 实际截图 |
| --- | --- |
| 首页、待办与导航 | [01 · 1440×900](screenshots/01-home-1440.png) |
| 四选一与长选项 | [02 · 1440×900](screenshots/02-choice-1440.png) |
| 查看答案与真实释义 | [03 · 1366×768](screenshots/03-choice-feedback-1366.png) |
| 单条语境回忆 | [04 · 1366×768](screenshots/04-context-1366.png) |
| 自主回忆纠错反馈 | [05 · 1920×1080](screenshots/05-recall-feedback-1920.png) |
| 正常固定结算 | [06 · 1440×900](screenshots/06-summary-1440.png) |
| 窄屏长释义及原句 | [07 · 390×844](screenshots/07-expanded-mobile-390.png) |
| 已提交但响应未知 | [08 · 1440×900](screenshots/08-unknown-submit-1440.png) |
| 已保存而下一题加载失败 | [09 · 1440×900](screenshots/09-saved-next-failure-1440.png) |
| 主动翻译真实结果 | [10 · 390×844](screenshots/10-translation-390.png) |
| 取消后固定失效结算 | [11 · 1440×900](screenshots/11-invalid-settlement-1440.png) |
| 阅读器载入真实 EPUB 正文 | [12 · 1440×900](screenshots/12-reader-regression-1440.png) |

RV-DEV-08 可在正式前端基线上开展整体验收和部署恢复说明。用户可见功能开放由 RV-DEV-08 发布判定处理。[RV-DEV-08 任务书](../../../../docs/technical/implementation/vocabulary-review/RV-DEV-08.md)
