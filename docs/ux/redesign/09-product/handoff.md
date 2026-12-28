# 从试读稿到正式应用

2026-12-29 · [RD-09 交互稿](README.md) · [RD-10 规范](../10-design-system/README.md) · [现有实施计划](../implementation-bridge.md)

## 静态核对

以下以 `readict-app@94e97e7` 的 `frontend/src/features` 为根路径。请求路径省略 `/api/v1`。只读核对，未调用应用接口。页面中出现的数字、题序、译文和异常均为演示数据。

| 界面 | 现有实现与数据来源 | 正式衔接要求 |
| --- | --- | --- |
| 书架与搜索 | `library/api.ts`、`BookshelfPage.tsx`，`/books` 的书名、作者、状态、进度、封面、时间、下一游标 | 原型用小数组模拟检索和逐页展开。正式端处理未取完、请求顺序、零进度、封面失效。最近阅读只用可读且有进度的记录 |
| 导入与移除 | `/books/imports`、`/books/imports/{id}`、`DELETE /books/{id}` | 正式端保留上传、异步状态、重复请求保护与后台文件清理。演示只读本地文件，移除仅影响本页。保留已有收藏快照 |
| EPUB | `reader/api.ts`、`reader/engine`、`reader/progress`，`reader-manifest`、书籍资源、目录、`progress` | 复用原引擎与进度协议。试读稿按词分页与章节百分比只用于评审。正式端需验证跨页选区、图片、章节边界、换字号、失效定位、关闭与多设备冲突 |
| 阅读偏好 | `reader/ReaderPanels.tsx`、`settings/model.ts`，`/me/settings` | 现有保存模型包含字体、字号、行高、660 或 720 宽度、三种主题、英美发音、版本和请求标识。保留已有偏好，明确新用户默认值。遇冲突先显示差异 |
| 查词与翻译 | `dictionary/api.ts`、`translation/api.ts`，`/dictionary/lookups`、`/translations` | 词元、原文词形和定位分离。切词取消旧请求。无词典释义时按既有未收录词规则主动触发解释。原句、选区与解释不可混存 |
| 收藏写入 | `favorites/api.ts`，`state`、`state-source`、`POST /favorites`、`DELETE /favorites/{id}` | 保留 lookupId、senseId、选区、定位、可选译文与幂等键。一次点击只产生一条写入。失败不改变已保存状态 |
| 词表与详情 | `favorites/api.ts`、`model.ts`、`FavoriteExample.tsx`，`list`、`sources`、`stats`、`detail`、`pronunciations` | 来源、排序及 nextCursor 一起维护。统计接口总数不可当成筛选分母。跳转只展示当前已加载项。来源没有可靠书籍 ID 时按返回标题显示，不猜封面 |
| 学习首页 | `review/api.ts`、`ReviewHome.tsx`，`/review/home`、`/review/groups/{id}`、`/review/preferences` | 复用现有已实现路径，未扩展学习规则。有效组进度按完成数与剔除移除项后的总量展示。未知数值、失效来源、空范围与活动组分别处理 |
| 学习过程 | `review/api.ts` 的 start、resume、pause、select、reveal、correct、reopen、submit 及 `/review/requests/{id}` | 复用原控制器与请求确认，不重建调度。模拟核对按一次成功返回，正式端还需处理仍未确认、重复请求、换日以及系统阻断 |
| 账户 | `auth/api.ts`、`Pages.tsx`、`AccountPage.tsx`，`me`、`register`、`login`、`logout`、`password`、`verification`、`password-reset` | 复用登录态、校验、验证码冷却、改密与恢复流程。原型只做表单与反馈，禁止带入演示码、账号与模拟状态 |

## 需决策的差异

1. **阅读宽度和段距**。正式设置解码仅接受 660、720。不可直接写入 940 或字符串 auto。候选做法是先在隔离试用中保留本地布局覆盖，跨设备持久化另行评审协议、迁移与旧端兼容。段距同理。不要用覆盖历史偏好验证新默认值。
2. **收藏详情**。[CR-0008](../../../requirements/changes/CR-0008-收藏词汇库精简与例句主动翻译.md) F03 原约定桌面非模态侧栏。中号模态框与快捷跳词需比较连续查看、随机查看、退出与焦点，再决定是否变更。快速跳转不增加全库搜索请求。
3. **分页和学习**。原型的游标错误、提交核对与冲突均为场景注入，不能据此确认后端行为。对照现有控制器复测延迟、先后顺序、分页失败、焦点恢复、重复提交与退出恢复。

## 后续实施顺序

- RD-11 优先验证有风险的交互。引擎上用同书同章做行宽、字距与定位对照，词表验证跨页和跳词，答题验证暂停、待核对与来源变更。保留当前稿作为参考，按需建立隔离 React 实验。
- RD-12 评审页面、偏好和正式改动范围。用户确认前不改正式应用。首批建议只在收藏路径验证共享样式与交互边界。
- RD-13 获准后依次推进收藏、书架与导入、学习、阅读与查词、账户设置。每批仅挂载一个版本，保留原请求层和业务状态。用隔离数据检查同一操作只有一次写入。提交前保留前后截图、回归记录、旧版切回步骤。切回界面不能撤销已成功的业务操作。
