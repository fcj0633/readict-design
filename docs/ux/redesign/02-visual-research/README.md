# RD-02 · 界面参考研究

2026-12-26 · [图册](../03-design-brief/gallery.md) · [本地评审页](../03-design-brief/index.html) · [计划](../README.md)

六组各三张，共 18 张首轮样本。另列 30 张补充样本，在意见分歧或需要控制变量时使用。初筛关注可辨认的真实内容、相互区别的构图和可追溯来源。屏幕截图和官方展示图用于比较视觉组织，实际可用性需要后续原型验证。

官方界面图和商店图沿用发布方排版，外框、宣传字和设备角度可能干扰判断。B1 为本轮用 Chrome 打开的在线章节。B3、C1 取自仓库[阅读器调研资料](../../research/阅读器界面调研分析.docx)，原截图日期与版本未核实。Readlang 和不背单词使用 [2026-11-23 项目实测记录](../../research/vocabulary-review/phase-01/evidence/index.md)。不跨设备推断尺寸，不从单图推断操作成功率。样本均用于设计研究，产品名称、界面和素材归各自权利人。

## A · 书架

打开书库时，你希望先看见什么？

| 画面 | 来源 | 可观察的设计和需要验证的取舍 |
|---|---|---|
| [A1 Apple Books](../02-visual-research/images/A1-apple3.png) | [官方界面图](https://support.apple.com/guide/books/welcome/mac) · [原图](https://ipcdn-web.apple.com/assets/v2/web/72d5c8e5-65e7-4883-8aef-4bc180ee658b) | 封面占主要面积，进度贴着书封底边。检验书名只出现在封面上时，缺图和相似封面如何辨认。 |
| [A2 Koodo Reader](../02-visual-research/images/A2-koodo2.png) | [官方界面图](https://www.koodoreader.com/en) · [原图](https://www.koodoreader.com/demo2.png) | 封面旁排书名、作者、摘要，适合通过文字找回书。需要用长书名检验行距和可扫读性。 |
| [A3 calibre](../02-visual-research/images/A3-calibre1.png) | [官方界面图](https://manual.calibre-ebook.com/gui.html) · [原图](https://manual.calibre-ebook.com/_images/bookshelf.png) | 书脊和层板建立实体书架感。比较氛围与竖排书名的辨认成本，单独询问是否喜欢材质。 |

## B · 阅读

哪种版式让你愿意读完一章？

| 画面 | 来源 | 可观察的设计和需要验证的取舍 |
|---|---|---|
| [B1 Standard Ebooks](../02-visual-research/images/B1-chapter.png) | [本轮网页实拍](https://standardebooks.org/ebooks/jane-austen/pride-and-prejudice/text/chapter-1) | 同一本《傲慢与偏见》可与 B3 比较。观察段首缩进、章节空白与短行宽，另测大字号下的翻页频率。 |
| [B2 Foliate](../02-visual-research/images/B2-foliate0.webp) | [官方界面图](https://johnfactotum.github.io/foliate/) · [原图](https://johnfactotum.github.io/foliate/screenshot.webp) | 侧栏显示书与章节，双栏保持书页感。检验窄屏收起目录时的断行与位置恢复。 |
| [B3 微信读书](../../assets/references/weread-reader.png) | [仓库调研截图](../../assets/references/weread-reader.png) | 浅色背景衬托页边工具，正文采用无衬线。留意较宽词间距及靠近屏幕边缘的翻页动作。 |

## C · 查词

遇到生词时，你想在哪里看到解释？

| 画面 | 来源 | 可观察的设计和需要验证的取舍 |
|---|---|---|
| [C1 微信读书](../../assets/references/weread-dictionary.png) | [仓库调研截图](../../assets/references/weread-dictionary.png) | 浮层指向所选单词，词头、发音和几个义项集中。需要测试靠边点词、长义项与遮挡。 |
| [C2 Readlang](../../research/vocabulary-review/phase-01/evidence/readlang/04-reading-translation.png) | [历史实测](../../research/vocabulary-review/phase-01/evidence/index.md) | 译文与词贴在一起。观察单个词和多个词同时显示时的阅读节奏，避免把短译文当成完整词典。 |
| [C3 Readlang](../../research/vocabulary-review/phase-01/evidence/readlang/05-word-two-contexts.png) | [历史实测](../../research/vocabulary-review/phase-01/evidence/index.md) | 正文与词条同时可见，可容纳多条语境。检验正文被压窄后是否丢失原来的行和页。 |

## D · 收藏

回看收藏时，你喜欢怎样浏览？

| 画面 | 来源 | 可观察的设计和需要验证的取舍 |
|---|---|---|
| [D1 Bear](../02-visual-research/images/D1-bear1.jpg) | [官方界面图](https://bear.app/) · [原图](https://bear.app/images/home/hero_mac.jpg) | 深色分类栏与浅色内容构成分区。借用摘要与正文的层级关系，检验来源、词表和例句是否都需要常驻。 |
| [D2 Readwise Reader](../02-visual-research/images/D2-reader1.webp) | [官方界面图](https://readwise.io/read) · [原图](https://d34adp677peecb.cloudfront.net/static/images/reader/Hero-Screen@1x.72ad6bf1deaa.webp) | 缩略图、条目和摘录同屏，选中项与右栏关联。观察高亮与密集文字是否争夺注意。 |
| [D3 Readlang](../../research/vocabulary-review/phase-01/evidence/readlang/03-words-baseline.png) | [历史实测](../../research/vocabulary-review/phase-01/evidence/index.md) | 词头放在句中，以行呈现来源和状态。长句和重复词会影响纵向查找，需要比较独立词头列。 |

## E · 手机首页

拿起手机时，哪种首页最吸引你？

| 画面 | 来源 | 可观察的设计和需要验证的取舍 |
|---|---|---|
| [E1 Koodo Reader](../02-visual-research/images/E1-koodo5.png) | [官方界面图](https://www.koodoreader.com/en) · [原图](https://www.koodoreader.com/mobile-mockup.png) | 顶部展示当前书与进度，下方组织快捷入口和书封。检验小屏单手触及与少量书籍的布局。 |
| [E2 Readwise Reader](../02-visual-research/images/E2-reader2.webp) | [官方界面图](https://readwise.io/read) · [原图](https://d34adp677peecb.cloudfront.net/static/images/reader/Hero-Phone@1x.f61ef28b293d.webp) | 深底上按组排列封面与标题，底部保留导航。观察分组带来的浏览节奏与首屏信息量。 |
| [E3 不背单词](../../research/vocabulary-review/phase-01/evidence/bubeidanci/40-home-after-sessions.png) | [历史实测](../../research/vocabulary-review/phase-01/evidence/index.md) | 大幅山景决定页面气质，底部有两项学习入口。分开评价照片本身和这种任务组织。 |

## F · 单词学习

看到答案时，哪种文字组织最舒服？

| 画面 | 来源 | 可观察的设计和需要验证的取舍 |
|---|---|---|
| [F1 LookUp](../02-visual-research/images/F1-lookup5.webp) | [商店展示图](https://apps.apple.com/us/app/lookup-dictionary-learn-daily/id872564448) · [原图](https://is1-ssl.mzstatic.com/image/thumb/PurpleSource211/v4/25/a6/4e/25a64e6f-6222-6a75-73e1-82583be4d6a1/Examples_2_Copy_5.png/460x998bb.webp) | 原句作为主要视觉内容，选项独立成块。验证长句占屏时是否还看得到主要操作。 |
| [F2 不背单词](../../research/vocabulary-review/phase-01/evidence/bubeidanci/05-new-word-answer.png) | [历史实测](../../research/vocabulary-review/phase-01/evidence/index.md) | 单词与音标位于上方，语境和释义分组呈现。长释义下需测试字色对比和动作位置。 |
| [F3 Merriam-Webster](../02-visual-research/images/F3-mw2.webp) | [商店展示图](https://apps.apple.com/us/app/merriam-webster-dictionary/id399452287) · [原图](https://is1-ssl.mzstatic.com/image/thumb/Purple211/v4/66/89/73/66897349-991d-4d6b-975a-427c1243dfb4/pr_source.png/460x996bb.webp) | 词头独立成区，正文按定义和示例组织。只借鉴揭晓后的信息层级，题面需保留回忆空间。 |

## 补充样本

以下为初筛时查看过的补充画面，外部原图使用发布方链接，历史实测直接链接到仓库。优先用同一产品的变体核实偏好。例如喜欢 A2 时可追问同一产品的浅色网格，喜欢 F2 时可对照作答前及错选画面。商店标题和宣传色不计入产品界面评价。

### 书架与书籍

- [Apple Books 大幅推荐](https://ipcdn-web.apple.com/assets/v2/web/10e138a8-bf1f-4fb8-970d-e60054920d23) · [发布页](https://support.apple.com/guide/books/welcome/mac)
- [Koodo 浅色书封网格](https://www.koodoreader.com/demo1.png) · [发布页](https://www.koodoreader.com/en)
- [Bookworm 深色封面墙](https://babluboy.github.io/bookworm/images/BookwormLibraryView.png) · [发布页](https://babluboy.github.io/bookworm/)
- [Bookworm 书目与评分](https://babluboy.github.io/bookworm/images/LibraryListView.png) · [发布页](https://babluboy.github.io/bookworm/)
- [calibre 纯封面网格](https://manual.calibre-ebook.com/_images/cover_grid.png) · [发布页](https://manual.calibre-ebook.com/gui.html)
- [calibre 立体封面浏览](https://manual.calibre-ebook.com/_images/cover_browser.png) · [发布页](https://manual.calibre-ebook.com/gui.html)

### 正文与工具

- [Apple Books 不同设备的行宽](https://ipcdn-web.apple.com/assets/v2/web/c5b7c9a4-da9b-4f77-a9a1-9cb28b2a3c36) · [发布页](https://support.apple.com/guide/books/welcome/mac)
- [Koodo 跨页阅读](https://www.koodoreader.com/demo4.png) · [发布页](https://www.koodoreader.com/en)
- [Foliate 随文注释](https://johnfactotum.github.io/foliate/annotation.webp) · [发布页](https://johnfactotum.github.io/foliate/)
- [Bookworm 设置与注释浮层](https://babluboy.github.io/bookworm/images/BookwormReadingView.png) · [发布页](https://babluboy.github.io/bookworm/)
- [Apostrophe 焦点段落](https://static.gnome.org/catalog/app-screenshot/org.gnome.gitlab.somas.Apostrophe/image-5_orig.png) · [发布页](https://apps.gnome.org/Apostrophe/)
- [iA Writer 手机上下文弱化](https://static.ia.net/writer/landing/iaw-compare-writer-iphone-en-f81956.webp) · [发布页](https://ia.net/writer)

### 导航与内容层次

- [Bear 网页三栏](https://bear.app/images/home/hero_web.jpg) · [发布页](https://bear.app/)
- [Bear 手机导航](https://bear.app/images/home/hero_iphone.jpg) · [发布页](https://bear.app/)
- [Obsidian 帮助站目录与段落](https://obsidian.md/images/publish-example-dark.png) · [发布页](https://obsidian.md/)
- [Dialect 原译文并排](https://static.gnome.org/catalog/app-screenshot/app.drey.Dialect/image-1_orig.png) · [发布页](https://apps.gnome.org/Dialect/)
- [Dialect 窄屏原译文](https://static.gnome.org/catalog/app-screenshot/app.drey.Dialect/image-3_orig.png) · [发布页](https://apps.gnome.org/Dialect/)
- [Alfred 紧凑即时释义](https://www.alfredapp.com/help/features/dictionary/dictionary-define.png) · [发布页](https://www.alfredapp.com/help/features/dictionary/)

### 词条、反馈与色彩

- [LookUp 词头与义项](https://is1-ssl.mzstatic.com/image/thumb/PurpleSource211/v4/02/20/47/022047e1-f582-7cda-7d03-cfda3a945b08/English_Dictionary_Copy_4.png/460x998bb.webp) · [发布页](https://apps.apple.com/us/app/lookup-dictionary-learn-daily/id872564448)
- [LookUp 图片与单词](https://is1-ssl.mzstatic.com/image/thumb/PurpleSource211/v4/18/92/0d/18920d40-adf9-8d9d-f71d-6ce06f237af8/Discover_New_Words_-_Illustrations.png/460x998bb.webp) · [发布页](https://apps.apple.com/us/app/lookup-dictionary-learn-daily/id872564448)
- [LookUp 发音提示](https://is1-ssl.mzstatic.com/image/thumb/PurpleSource221/v4/cd/62/38/cd62381f-fdcd-d3bc-2256-0dff2855e649/Pronunciation_Tips.png/460x998bb.webp) · [发布页](https://apps.apple.com/us/app/lookup-dictionary-learn-daily/id872564448)
- [LookUp 解释面板](https://is1-ssl.mzstatic.com/image/thumb/PurpleSource221/v4/d4/95/5a/d4955aa7-3901-a28c-f80c-8a9eaf8a4877/Your_AI_Word_Coach_v2_Copy.png/460x998bb.webp) · [发布页](https://apps.apple.com/us/app/lookup-dictionary-learn-daily/id872564448)
- [Merriam-Webster 词头分区](https://is1-ssl.mzstatic.com/image/thumb/Purple211/v4/e0/e5/e2/e0e5e2b0-e32c-a140-e397-fb7c03dd26e7/pr_source.png/460x996bb.webp) · [发布页](https://apps.apple.com/us/app/merriam-webster-dictionary/id399452287)
- [Merriam-Webster 测验入口](https://is1-ssl.mzstatic.com/image/thumb/Purple221/v4/2d/da/82/2dda8218-63d0-d728-2cea-8786b03ade94/pr_source.png/460x996bb.webp) · [发布页](https://apps.apple.com/us/app/merriam-webster-dictionary/id399452287)

### 学习连续状态

- [Readlang 语境选择](../../research/vocabulary-review/phase-01/evidence/readlang/08-blitz-question.png)
- [Readlang 错误反馈](../../research/vocabulary-review/phase-01/evidence/readlang/09-blitz-incorrect.png)
- [Readlang 回忆后自评](../../research/vocabulary-review/phase-01/evidence/readlang/13-classic-three-ratings.png)
- [不背单词 选择题面](../../research/vocabulary-review/phase-01/evidence/bubeidanci/04-new-word.png)
- [不背单词 错选对照](../../research/vocabulary-review/phase-01/evidence/bubeidanci/11-wrong-choice.png)
- [不背单词 阶段总结](../../research/vocabulary-review/phase-01/evidence/bubeidanci/21-learning-summary.png)

## 给后续设计的实验问题

- 如果喜欢 A1 和 E3，分别试验以封面为主的书库和带氛围的首页，先判断两者是否要占用同一屏。
- 如果偏爱 B1 的留白又喜欢 C3 的并排解释，验证侧栏出现时可否保留稳定的正文宽度和起始行。窄屏单独比较底部面板。
- 如果喜欢 D3 的词与句关联和 F2 的层次，使用同一个已收藏词串联查词、详情、答题反馈。分别检验当前原句和历史来源的辨识度。
- 如果反馈只提颜色或图片，在相同布局上切换主题或书封再询问。风格汇总只记录用户确认过的证据。
