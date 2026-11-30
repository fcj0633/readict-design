# UX-U04 释义排版最终提交记录

2026-11-30。用户在真实预览后要求删除“所选英文将发送至阿里云百炼用于翻译。点击翻译即同意本次外部处理。”并提交推送。本记录接续grouped-preview和repeated-pos-preview两轮工作区预览；两轮报告中的“未提交”描述保留当时事实，最终交付以本记录为准。

## 最终行为

- 删除前端额外义项编号；每条真实释义前显示自己的简洁词性，重复标签不省略；来源缺少词性时仍留空，不猜测。
- 保留连续同词性的视觉组和原始顺序；每行Grid为32px词性列+8px间距，组内8px、组间14px，标签14px斜体浅色，查词与收藏详情正文18px/1.6、窄屏17px。收藏列表复用结构，保持原有紧凑字号。
- 不生成释义横线或背景框；自然换行与释义正文左侧对齐。默认三条不变，展开仍显示全部真实义项；按钮始终位于所有当前可见释义之后。
- 按用户最新明确要求删除翻译外发说明及仅服务于该说明的会话内显示标记。原句与独立选区共用TranslationPanel，因此两处均不再显示；翻译按钮、主动调用、重试及可能再次计费提示仍保留。没有修改useTranslation或后端。

## 验证

前端lint、86项测试（0失败）、TypeScript及build通过，仍有既有大于500kB构建提示。本轮不更改数据库、API、解析或原始词典数据。

正式开发环境真实《Flipped》/COL词条：plant（原文planted）、maybe、hand、something，默认与展开均检查；确认外发说明已移除、每条独立词性、无额外编号、32px/8px网格、默认三条、按钮在底部、展开不移动及收起恢复。收藏详情正文和横线移除、390px详情也检查，见[browser-results.json](browser-results.json)。本轮零翻译调用，未更改收藏数据；通过正常版本化接口恢复阅读位置。

主要截图：[maybe](screenshots/maybe-card.png)、[plant](screenshots/planted-card.png)、[hand](screenshots/hand-card.png)、[something](screenshots/something-card.png)、[展开底部](screenshots/hand-expanded-bottom.png)、[收藏详情](screenshots/favorite-detail-card.png)。此前两种方案的历史截图分别保存，未覆盖。用户已要求当前方案提交，不将此表述为触屏、跨浏览器或全部视觉场景验收。

应用基线deb0e0f、设计基线218225c。只提交本次源码、必要测试、文档和真实截图，不提交会话、脚本或原书；保留设计仓库原有无关工作区内容。

应用最终提交b300b26，已推送main。
