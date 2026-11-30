# UX-U04 连续词性分组排版预览（待确认，未提交）

2026-11-30，按用户新指定的视觉方案重构，应用基线deb0e0f、设计基线218225c。本轮属于UX-U04释义展示修正，历史截图与报告不变。用户要求确认视觉后再提交，因此本轮源码与证据均暂留工作区，未提交、未推送。

## 变化

公共SenseGroups按原次序顺序遍历，只将相邻且简化词性相同的真实义项放入同一个视觉分组，每组一个词性标签；未知词性仍留空，不继承、不猜测。每个真实义项各保留一个段落，不重排、不拼接、不删减文本。前端额外编号及对应接口参数删除，原始释义中自带数字不改。

每组Grid为32px + 8px间距 + minmax(0,1fr)，词性14px斜体浅色，正文18px/1.6（窄屏17px）；组内8px、组间14px。长释义自然换行并与正文左侧对齐。收藏详情共用同样布局并移除释义横线；收藏列表也复用分组，保留其原紧凑字号和密度。

查词默认仍是三条真实义项；展开时把所有义项交给同一个SenseGroups，避免第三条边界切断同词性组，更多数量仍按真实隐藏义项计算。更多/收起按钮始终位于可见释义之后，展开不重新定位。

## 真实预览

正式开发服务5173/8080、已有登录账号和真实《Flipped》/COL查询，无Mock。plant通过原文真实词形planted查得，保留词形说明。完成后正常恢复预览前阅读位置，版本按正常保存递增；没有改收藏数据。

| 场景 | 证据 |
| --- | --- |
| plant，不同词性和未知词性 | [卡片](screenshots/planted-card.png)、[展开](screenshots/planted-expanded.png) |
| maybe，同词性多条、长释义 | [卡片](screenshots/maybe-card.png)、[展开](screenshots/maybe-expanded.png) |
| hand，多义项及内部滚动 | [卡片](screenshots/hand-card.png)、[展开底部](screenshots/hand-expanded-bottom.png) |
| something，同词性连续七条 | [卡片](screenshots/something-card.png)、[展开](screenshots/something-expanded.png) |
| 收藏详情统一排版 | [近照](screenshots/favorite-detail-card.png)、[390px](screenshots/favorite-detail-390.png) |
| 收藏列表 | [整页](screenshots/favorites-1440.png) |

浏览器实际检查各词默认三条、无前端编号、32px/8px网格、相邻分组、按钮DOM位置、展开坐标稳定与收起恢复三条。收藏详情实际18px、无释义横线，见[browser-results.json](browser-results.json)。截图经查看，短词和长释义均完整，分组无装饰框。

## 验证与边界

前端lint、86项测试（0失败）、TypeScript和build通过。必要回归验证不合并不连续同词性、未知不继承、保留每条释义及原始数字。CSS47.98kB、JS893.79kB，既有500kB体积提示仍在。

本轮零翻译调用，无后端/数据库/API/词典解析或正文引擎改动。仅本机Chromium，未作触屏真机或跨浏览器验证。单次脚本和会话仅在忽略目录，设计仓库其他未提交内容保留。最终状态：等待用户确认当前真实视觉效果，再按用户要求提交。
