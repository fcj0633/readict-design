# UX-U04 查词与翻译卡片：第一版实施与视觉评审

日期：2026-11-30。状态：**正式前端已实现并在本机开发服务生效，待用户视觉评审**。依据用户本轮粘贴的 UX-U04 请求及附图，独立于既有 UX-U03 与 M07；不倒改历史验收结论。

应用基线dcc73bf，实施提交08d02ea（main，已推送）；设计基线0e63a49。本目录为本轮新证据，不替换历史记录。

## 视觉取舍与范围

- 查词卡片桌面520px、圆角12px、内边距20～24px；词头30px、音标16px、释义/原文/译文18px，正文行高1.6。窄屏正文17px、两侧16px；高度按内容自然增长，上限视口80%，使用细滚动条。
- COL来源置顶左，真实收藏与关闭在右；音标与英/美发音同行，标题下保留一条分隔线。采用已有纸面、墨色、绿色token，不新增字体、依赖或全屏遮罩。
- 已知词性映射为常见缩写并保留及物性、可数性；相邻相同词性仅视觉显示一次，屏幕阅读器仍可读取。保留每个真实sense组与次序，默认三组，展开延续编号；未知来源标签原样显示，不猜测含义。真实数据中的PRON-INDEF、V-RECIP仍会折行，这是保持未知语义的取舍。
- 原文、翻译按钮、说明与译文在同一内容模块；独立选区卡片宽480px，按内容决定高度，不展示词典、音标、发音或收藏。
- 首次定位预留后续内容空间，展开/译文返回不重新定位。共享SenseGroups的词性缩写也用于现有收藏显示，不改收藏业务。

修改仅涉及正式前端 DictionaryCard、SenseGroups、FavoriteButton紧凑呈现、TranslationPanel、PassageTranslationCard、placeCard及相应样式和必要测试。没有改动ReaderPage、EPUB引擎、正文DOM/索引、DOM Range、useTranslation请求逻辑、API或后端；没有新增迁移、Mock、原型工程或Storybook。

## 真实页面证据

使用本机正式开发服务5173/8080、已有开发账号、真实《Flipped》及活动COL/录音；Chromium桌面1440×900和窄屏390×844。截图包含实际书籍片段，仅作本项目本机视觉验证，不提交书籍文件或词典/录音材料。

| 场景 | 证据 |
| --- | --- |
| 改造前默认查词 | [改造前](screenshots/before-default-1440.png) |
| maybe默认三组、准确更多3组 | [改造后](screenshots/after-default-1440.png)、[卡片近照](screenshots/preview-card.png) |
| maybe全部六组 | [展开](screenshots/after-expanded-1440.png) |
| run多词性/长释义，共53组 | [默认](screenshots/run-default-1440.png)、[展开](screenshots/run-expanded-1440.png) |
| something较长词，共7组 | [默认](screenshots/long-word-default-1440.png)、[展开](screenshots/long-word-expanded-1440.png) |
| 真实原句译文，原文与译文同模块 | [返回译文](screenshots/sentence-translation-1440.png)、[内部滚动](screenshots/sentence-translation-scrolled-1440.png) |
| 真实短语选区翻译 | [整页](screenshots/passage-translation-1440.png)、[卡片近照](screenshots/preview-passage.png) |
| 窄屏play真实查词 | [390px](screenshots/narrow-390.png)、[原文区域](screenshots/narrow-source-390.png) |

已向用户发送第一版真实预览，未收到最终视觉确认。对比可见字号、正文间距与可用宽度增加，重复词性和横线减少；长内容以内部滚动保留，未通过删减真实释义追求外观。长词something可正常换行；更极端超长词未单独造数据验证。

## 核心交互回归

- 桌面左右边缘真实点击，卡片保持在视口内；窄屏边距和80%高度检查通过。展开及两类译文返回前后坐标保持，内部滚动不触发正文翻页，Escape关闭保持。
- 英音实际录音请求成功（HTTP200/206）；音频不可用、加载、错误反馈代码保留。本轮未做人工音质/英美听辨验收。
- 右上角真实收藏添加成功；仅在服务端确认本轮创建新主体后取消，恢复原未收藏状态，不删除已有收藏。原请求冻结、回执、翻译快照绑定条件保持。
- 点词不自动翻译，原生拖选不自动翻译；只有按钮触发。共**2次真实请求**，原句和短语各1次，均为qwen/qwen-mt-flash且cacheHit=false；未重跑模型选型。结果translationId为空，开发持久化仍关闭。
- 每轮预览结束经正常版本化进度接口恢复预览前位置；版本号按正常保存递增，无直接数据库回写。没有修改数据库结构、迁移目标或持久化授权。
- 真实未收录词分支也曾检查，错误与可重试反馈保留。未注入供应商故障，未将既有自动化的错误路径当作本轮真实外部故障证据。

检查摘要：[视觉与真实操作](visual-results.json)、[边界与窄屏](layout-results.json)、[较长词](long-word-results.json)、[翻译调用统计](translation-results.json)。

早期浏览器脚本误将EPUB横向分页iframe内的屏外文字作为点击目标，未出现卡片；[当时截图](screenshots/inspection-failure.png)保留供核查。修正测试脚本的可视画布裁切后，真实点击通过；未改产品选词或定位来源来配合脚本。

## 工程验证与交付边界

最终前端lint通过，现有测试**84通过、0失败**（含必要词性呈现和大卡片边界回归），TypeScript与生产build通过。测试输出见[日志](tests.txt)。构建CSS48.59kB、JS894.07kB（gzip281.04kB），仍有既有大于500kB分包提示，本轮不扩展阅读引擎分包或依赖升级。未改后端，未运行无关数据库集成测试。

开发服务保持可用，浏览器刷新即可体验；开发库维持已有V11、翻译启用而持久化关闭。单次验证脚本、登录会话、密钥、本地配置与书籍材料均未提交。设计仓库原有原型/需求索引等无关修改保留。

限制：本轮仅本机Chromium；触屏真机、跨浏览器、全部主题人工视觉、人工音质与用户最终视觉确认未完成。未宣称整体视觉验收通过。
