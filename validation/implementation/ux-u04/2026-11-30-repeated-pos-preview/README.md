# UX-U04 每条释义显示词性预览（未提交）

2026-11-30，按用户最新“为每个单词都加上词性，看一下效果”指示，将预览调整为每条释义各显示一次已知词性；相邻同词性的组内间距仍8px，组间14px，每行保持32px词性列+8px间距。缺失词性不猜测补齐，编号仍不生成。查词、收藏列表和详情共享该呈现。

正式开发应用已生效，真实预览[maybe](screenshots/maybe-card.png)、[hand](screenshots/hand-card.png)、[plant](screenshots/planted-card.png)、[something](screenshots/something-card.png)、[收藏详情](screenshots/favorite-detail-card.png)。检查默认三条、展开/收起按钮位置、稳定定位和每条独立词性位置，结果见[browser-results.json](browser-results.json)。原始数据、排序、API和数据库不变，零翻译调用；预览后正常恢复阅读进度。

前端lint、86项测试及build通过，保留既有构建体积提示。前一版共享标签截图保存在2026-11-30-grouped-preview，供对照；本轮保持未提交、未推送，等待用户视觉确认。
