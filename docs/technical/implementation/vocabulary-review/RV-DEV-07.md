# RV-DEV-07 正式前端接入

[任务导读](README.md) · [实施计划](../../architecture/vocabulary-review/08-implementation-plan.md)

## 交付与前置

正式接入先用 [RV-DEV-06 API 交接](../../../../validation/implementation/vocabulary-review/rv-dev-06/api-handoff.md) 和 [真实响应样本](../../../../validation/implementation/vocabulary-review/rv-dev-06/api-responses.json) 核对实现。原型移植与浏览器验收按本任务范围执行。

依赖 [RV-DEV-06](RV-DEV-06.md) 的可用真实 API、会话、版本和恢复契约。按 RV-P01/P02/P04 的已批准界面和时区行为，在正式应用提供学习首页、专注练习、服务端确认的结算、暂停恢复与结果核对。沿用原型的视觉和交互。

- 阅读 [UX 导读](../../../ux/design/vocabulary-review/README.md)、[设计规范 §3–8](../../../ux/design/vocabulary-review/design-spec.md)、[原型指南 §2、4–5](../../../ux/design/vocabulary-review/prototype-guide.md) 和 [07 §4–7、12.2](../../architecture/vocabulary-review/07-api-and-consistency.md)。复用 [原型 App 的 Home/Study/SummaryPage](../../../../prototypes/vocabulary-review-ui/src/App.tsx)、[Exercise 的 WordHead/Prompt/Feedback](../../../../prototypes/vocabulary-review-ui/src/components/Exercise.tsx)、[StudyHeader](../../../../prototypes/vocabulary-review-ui/src/components/StudyHeader.tsx)、[presentation](../../../../prototypes/vocabulary-review-ui/src/presentation.ts) 和原型的 [review.css](../../../../prototypes/vocabulary-review-ui/src/styles/review.css)。看 [原型运行与八张截图](../../../../prototypes/vocabulary-review-ui/validation/README.md) 的布局、词卡、选项、多义项展开、原句、底部按钮、暂停和未知反馈。
- [原型 README](../../../../prototypes/vocabulary-review-ui/README.md)、[mock/controller.ts](../../../../prototypes/vocabulary-review-ui/src/mock/controller.ts)、[fixtures.ts](../../../../prototypes/vocabulary-review-ui/src/mock/fixtures.ts)、[controller.test.ts](../../../../prototypes/vocabulary-review-ui/src/mock/controller.test.ts) 用于掌握演示状态和验证场景。阶段、判断、P/E/C、FSRS、题目和结算都以服务器确认值为准，正式运行不依赖 Mock。
- 真实应用入口为 [App.tsx](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/frontend/src/App.tsx)、[AppLayout](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/frontend/src/app/AppLayout.tsx)、[RouteGuard](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/frontend/src/app/RouteGuard.tsx)、[routes.ts](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/frontend/src/app/routes.ts)、[lib/http.ts 的 request/loadCsrf](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/frontend/src/lib/http.ts) 及 [routes.test.ts](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/frontend/src/app/routes.test.ts)。沿用 React hooks 和既有组件。依赖与测试脚本见 [frontend/package.json](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/frontend/package.json)。
- 复用 [favorites/api.ts 的 pronunciations](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/frontend/src/features/favorites/api.ts)、[useFavoriteAudio](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/frontend/src/features/favorites/useFavoriteAudio.ts)、[PronunciationPlayer](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/frontend/src/features/dictionary/PronunciationPlayer.ts) 和 [FavoriteExample](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/frontend/src/features/favorites/FavoriteExample.tsx)、[useTranslation](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/frontend/src/features/translation/useTranslation.ts)。后端权限匹配 [FavoritePronunciationService](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/favorites/application/FavoritePronunciationService.java) 和 [TranslationSourceResolver 的 FAVORITE_EXAMPLE](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/translation/application/TranslationSourceResolver.java)。

## 实施顺序与边界

1. 在 `features/review` 建立类型、严格 DTO decoder、review API 和状态控制 hooks。复用 `request`/CSRF 及应用错误解码。保留服务端十进制版本字符串和选项 UUID。认证下接 `/review` 与已有 AppLayout，`/review/new`、`/review/due` 和 `/review/summary/:groupId` 使用独立专注壳。精确扩展标题及 `safeReturnTo` 对这些路径和规范 UUID 的白名单。直接打开路径先核对归属/现有组，开始只由显式操作触发。
2. 移植原型的布局、按钮、单词卡片、语义及键盘交互。主页分别展示新/旧入口、已确认待办和今日计数，支持可靠空态、暂缓和查询失败。浏览器给 IANA ZoneId 建议，用户确认才保存独立偏好。按经过批准的触发点刷新首页，版本相同也根据 serverNow/学习日及查询顺序判断时效。保持全站提醒非打扰。
3. 按 07 的显式状态组织选题、待揭晓、反馈、提交、结果未知、已保存而下一题加载失败和结算。选择使用 optionId，回忆纠错只提交服务端暂定版本。保存最小未决命令描述及原键和 body，按账号/组隔离，刷新时从真实组和回执恢复。网络或响应解析异常进入核对，`NOT_FOUND_YET` 后依契约用原键核对或重试。原请求回执与当前 UI 快照分别处理。显式重答需要服务端确认栅栏。暂停和刷新保留合法题面及顺序。
4. 所有异步回调绑定账号 epoch、查询顺序和题目/作答版本，账号切换清可见题面，中止旧读及辅助播放，忽略迟到结果。保留原 key 的安全重放，避免将 Abort 当成服务器回滚。结算直接读固定终态，部分、系统异常与失效状态沿用原型真实含义。
5. 音频采用现有真实口音与认证资源，复习独立自动发音默认开，每个新 exerciseId 尝试一次，同实例恢复、揭晓和纠错不重复。手动发音可重试，离开停止播放。翻译仅在反馈显示的授权收藏例句按用户动作请求，已存在译文直接展示。翻译/音频失败给出局部反馈，不阻塞提交。过期结果不得覆盖当前例句或账户。
6. 清除演示入口、Mock 评分、推进和演示数据。改动限于复习 feature、必要的路由/导航、现有 npm test 的复习用例注册及复用的最小展示接口，避免共享 CSS 波及阅读、收藏或身份页。

## 验收与交接

[正式前端验收与实际截图](../../../../validation/implementation/vocabulary-review/rv-dev-07/README.md) 汇总页面、恢复行为、真实接口和 RV-DEV-08 的验证边界。

- **核心交互** · 以原型八张截图核对真实首页、三类题、释义展开、结算、未知提交。验证窄屏 390px、常用桌面宽度、键盘、焦点和反馈。正常流程、暂停/刷新恢复、单题未知核对、失败回退及迟到响应按 API 操作可复现。
- **真实接口/回归** · 登录前后安全回跳、账号切换、两窗口操作、未确认题无法改计数。确认后下一题失败只重试加载。验收音频只尝试一次、反馈译文主动加载、无媒体和失败仍可提交。前端运行 `npm run lint`、`npm test`、`npm run build`，浏览器回归书架、阅读器和收藏路径。
- **可选优化** · 以已批准截图为基准修正真实长释义细节及低成本可访问性问题，额外设备证据留待 08 或后续。
- **交接** · 记录实际 API 版本、用到的原型组件、正式环境截图及操作记录，说明浏览器、设备、音频/翻译可用性和 08 的验证前提。
