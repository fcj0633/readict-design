# UX-U04 词性展示与间距修正

2026-11-30，基于用户反馈及其确认的修正计划。应用基线08d02ea，设计基线6f401a5。本次是UX-U04现有范围的缺陷修正；历史第一版报告及截图保持原样。状态：**代码与本机回归完成，待用户视觉评审**。

应用实施提交394f073，已推送main。

## 原因与修正

1. 原映射漏掉PRON-SING、PRON-INDEF等标签，未知标签直接回显原始编码。现在先识别明确的词性及其后缀族，再回退服务端规范词性；都不认识则留空。代词显示pron.，名词显示n.，V-RECIP/V-LINK/V-ERG显示v.，保留vt.、vi.及vt./vi.组合。
2. 移除词性标签中的可数性、单复数等附加说明，包括[C/U]、[C]、[U]；中文释义里的括号和说明不改。
3. 未知词性不再生成横杠，不猜测词性或继承上一条；仍保留空列、真实释义和连续编号。相邻简化后相同的词性只视觉显示一次，保留可访问文本。
4. 查词卡片桌面及窄屏均为44px词性列、8px列间距、标签不拆行，替代原桌面56px+14px。收藏列表和详情同用共享映射，保留其紧凑列宽34px/38px，列间距统一8px。

仅修改前端展示函数、两处页面样式和必要回归测试；没有修改后端、API、数据库、词典数据、选区、查词/收藏/翻译请求逻辑。

## 实际预览与验证

采用已有开发服务与登录会话、真实《Flipped》、活动COL词典及已有收藏，Chromium 1440×900及390×844。没有Mock或额外测试词条，没有添加/取消收藏；浏览结束通过正常版本化接口恢复原阅读位置，进度版本正常递增。

| 场景 | 截图 |
| --- | --- |
| 用户反馈原图 | [修正前I](screenshots/before-user-I.png) |
| I：pron.、n.、未知留空 | [修正后近照](screenshots/I-card.png)、[默认](screenshots/I-default.png)、[展开](screenshots/I-expanded.png) |
| maybe：相邻重复词性、折叠衔接 | [默认](screenshots/maybe-default.png)、[展开](screenshots/maybe-expanded.png) |
| run：多词性、及物/不及物组合 | [默认](screenshots/run-default.png)、[展开](screenshots/run-expanded.png) |
| something：PRON-INDEF简化 | [默认](screenshots/something-default.png)、[展开](screenshots/something-expanded.png) |
| 窄屏play：N-UNCOUNT、V-RECIP简化 | [390px](screenshots/play-390.png) |
| 收藏列表与详情 | [桌面列表](screenshots/favorites-1440.png)、[窄屏列表](screenshots/favorites-390.png)、[详情](screenshots/favorite-detail-1440.png) |

[浏览器检查记录](browser-results.json)包括各词默认/展开无编码、方括号或横杠，实际计算样式44px/8px/nowrap，收藏页面及零翻译调用。人工检查截图确认编号对齐、中文释义内容和留白正常。未把缺失词性误补为n.或其他标签。

前端lint通过；测试**86通过、0失败**，覆盖词性后缀、动词组合、未知回退/留空、缺失不继承、相邻重复可访问显示、展开续编号及原有回归；TypeScript与build通过。CSS48.60kB，JS894.02kB（gzip281.03kB），仍有既有500kB体积提示。

本轮**0次翻译调用**，不需要后端或数据库集成测试，没有更改开发环境迁移目标和持久化权限。截图为实际本机页面；触屏真机、跨浏览器和最终用户视觉确认未完成。临时验证脚本、登录会话和原书文件不提交，设计仓库无关工作区改动保留。
