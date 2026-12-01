# UX-U05：收藏词汇库与例句主动翻译技术执行文档

- 日期：2026-11-30；状态：设计完成，待实施与视觉评审。独立任务 UX-U05（非追认 M06/M07 已完成范围）。
- 实施关联：[2026-12-01实施与验证记录](../../../validation/implementation/ux-u05/2026-12-01/README.md)：正式代码及核心验证完成，最终视觉待用户评审；本轮真实录音材料限制见报告。以下设计基线与原验收要求保留。
- 应用源码基线：[b300b26a72a8e921fac1375934980bcbc34a13b3](https://github.com/fcj0633/readict-app/tree/b300b26a72a8e921fac1375934980bcbc34a13b3)；设计基线 d794140be487f4cc2b0feb3e3ce4d52efdd0fc8c。
- 需求：[CR-0008](../../requirements/changes/CR-0008-收藏词汇库精简与例句主动翻译.md)；继承 [CR-0006](../../requirements/changes/CR-0006-查词卡片与单词收藏规则调整.md)、[CR-0007](../../requirements/changes/CR-0007-阅读器选区主动翻译.md)、[M07执行设计](M07-主动句子与选区翻译技术执行文档.md)、[ADR-0009](../decisions/ADR-0009-M07采用千问翻译专项模型.md)；视觉基线 [UX-U04最终记录](../../../validation/implementation/ux-u04/2026-11-30-final/README.md)。旧设计冲突以 CR-0008 为准，历史报告不改写。
- 目标：精简收藏浏览、取消搜索、独立详情及收藏例句主动翻译；保持 Java21/Spring Boot、MyBatis XML/MySQL、React/TS 现有架构；不重做词典/阅读器/翻译供应商、无新表和迁移。
- 当前运行事实：[M07开发环境应用](../../../validation/implementation/m07/2026-11-30-dev/README.md) 已记录 readict_dev V11、即时翻译开启、持久化关闭，非早期 V10 状态；本轮未重新读取本机数据库、未确认当前进程仍运行。用户本机环境变量已配置，勿重新申请、打印或提交。
- 视觉参数、取消收藏入口移动、后端搜索兼容策略及即时译文不自动写回是本设计执行默认，不声称用户逐项确认；按实际预览微调而不扩大功能。

## 1. 当前实现分析

路径均相对 readict-app，以下为实际已读取代码。

| 文件/方法 | 当前实现 | 问题及变更 |
| --- | --- | --- |
| frontend/src/features/favorites/FavoritesPage.tsx | q/search 双状态、source/sort/cursor、list effect、more()、Dialog、每行 SenseGroups 前3/窄屏2、音标、发音/取消按钮 | 列表过高；删除搜索，使用摘要组件，详情改宽屏侧栏；保留真实状态和数据 |
| favorites/favorites.css | max-width1080、单词标题22、释义13、row padding13、独立操作区、720px窄屏改成下方操作行 | 大留白、窄屏进一步增高；重新组织 Grid、字体和控制栏 |
| favorites/api.ts | list(q,source,sort,cursor,signal) 总发送 q；detail/remove/pronunciations | 删除 q 参数与请求字段，保持其他接口 |
| favorites/model.ts | FavoriteWord 含 groups/ipa/definitionStatus/dictionaryChanged/createdAt；WordExample 含 id/sentence/surface/wordStart/wordEnd/bookTitle/nullable translation；decodeExample 校验UTF16高亮 | 足够支撑 UI 与例句翻译；不必增加位置或文本字段 |
| favorites/useFavoriteAudio.ts | 共享 PronunciationPlayer、懒查录音、口音优先、errors/loadingWord；loadingWord 在查询结束清空，不代表完整播放 | 保留单播放器；图标状态需区分获取/播放/停止，切换/关闭取消；不把查询结束当播放结束 |
| dictionary/SenseGroups.tsx、sense-groups.ts | displayPos 映射 COL 原始词性；连续同显示词性分组，但每条均显示标签；无额外编号 | 保持 UX-U04 最终版，列表不再直接复用完整 SenseGroups；详情仍复用 |
| components/ui/Dialog.tsx | Base UI Portal/Backdrop/Popup，标题和关闭行为 | 仅窄屏复用；宽屏不能把 Dialog 伪装为侧栏导致遮罩/焦点陷阱 |
| FavoriteController.java / FavoriteQueries.java | GET list(view,q,source,sort,cursor,limit)，默认20，范围1–100；list 每行 word(row,3)，detail word(row,Integer.MAX_VALUE) | 移除关键词语义，列表返回前2条；保持 detail 全量和源筛选分页 |
| FavoriteLexicalView.java | 按 lemmaKey/原 entryKey/词典版本选择真实来源及词典顺序；limit 截取；异常降级已保存 meaning_snapshot | 继续复用，不重写词义，不将摘要当上下文消歧 |
| FavoriteMapper.xml / Repository | list 用 pattern LIKE 单词/例句、sourceTitle EXISTS、created_at/id游标；examples join 用户收藏返回所有快照 | 删除 LIKE 分支；新增按两个ID和user读取单例句 |
| FavoriteService.java / V10 | 收藏删除锁定主体、DELETE、回执标记 deleted，附属例句随主体删除；V10删除原书/章节/CFI等字段，保留快照 | 例句新来源以快照为准，不改两态和旧hash |
| TranslationDtos/Controller/SourceResolver | POST /api/v1/translations 仅 WORD_SENTENCE/PASSAGE，必须 bookId/活动artifact；UUID Idempotency-Key、Session/CSRF | 增加 FAVORITE_EXAMPLE 第三分支，在书籍校验之前分流；复用一个接口 |
| TranslationService / QwenTranslationProvider | 来源先校验，用户缓存、receipt hash、single-flight、额度、5s截止、千问专项模型 | 保留全部机制；旧请求hash兼容；新增收藏来源不绕过校验 |
| TranslationPanel/useTranslation/model/api | 两种 target union，sourceText()、请求spread、strict decode；hook管理generation/abort/retry，面板支持 caption+children | 增加第三种 target，显式白名单wire；例句组件独立hook；既有保存译文单独渲染 |

当前已有 V9/V10 的 translation_id/translation_snapshot/translation_provider/translated_at 字段；V11 两张翻译表已实现。无新增 DDL、索引迁移或批量修改历史收藏的必要。UX-U04 最终记录明确逐条词性、无编号，用户已选择，不得借本次改版回退为只显示首条词性。

## 2. 页面视觉及布局

### 2.1 页面结构

桌面默认没有详情：标题“我的收藏”+单词总数，简洁来源与排序控件靠右/同一工具栏；下方为紧凑列表，最多约1200–1280px内容宽度，外边距24–32px。保留现有应用壳、导航、“返回阅读”，不新增搜索/复习/批量管理。背景沿用正式应用 neutral/warm token（--ink、--muted、--line、--green、--selection），避免重做全站配色。页面不堆叠单词大卡片。

~~~text
我的收藏  10 个单词                        全部来源 ▾  最近收藏 ▾
────────────────────────────────────────────────────────────────
over          prep. 在……之上；adv. 越过                     [音量]  ›
personal      adj. 个人的；私人的；adj. 亲自的                [音量]  ›
something     pron. 某物；某事；pron. 有点像；差不多           [音量]  ›
────────────────────────────────────────────────────────────────
                         加载更多（有下一页时）
~~~

示意释义基于用户截图，不硬编码到正式应用。桌面 row 采用 Grid：主按钮内部单词列约160–200px、摘要列 minmax(0,1fr)、右侧 chevron；独立发音按钮作为 sibling，避免 button 内嵌 button；可将 chevron 放在主按钮内靠右、音量紧邻，按视觉合理调整。整行除发音区均可点击；aria-expanded/aria-controls 指向当前详情，焦点样式清晰。单词字号20–22px，释义15–16px，词性13–14px，常规行高56–64px、水平内边距12px、列间距16px；长词允许自然断行或显式省略并保留可访问名称，不产生横向滚动。摘要单行 CSS text-overflow ellipsis，不能仅截字符串码点导致破坏词义；不使用 title 作为唯一完整释义入口。行分隔线浅、hover/selected 轻背景；不需要每项圆角边框和底部大按钮。

窄屏常规72–84px：单词和摘要在主按钮内上下排列，发音和详情箭头仍靠右，不换成独立操作底栏；正文过长时允许按可用空间增长，触屏命中区域至少44px。列表不显示音标、例句/译文、完整释义、收藏时间、每行取消收藏按钮。失败提示作为行内小字可让该行增长，不能隐藏必要错误。

### 2.2 摘要规则

后端返回 groups 前2条，前端仍 slice(0,2) 防兼容旧服务返回3条；每条原生 SenseGroup 只取 displayPos(pos,rawPos) + 完整 zh；词性重复允许（符合最后确认的逐条识别），用轻量分号分隔不同义项，未知词性不显示虚构标签。不跨词性/候选合并，不按中文逗号分号拆分，不清洗原始正文，不用 AI 生成摘要。原始释义末尾已有标点时避免重复分隔仅属视觉连接，不改数据。无 groups 显示“暂无释义”。definitionStatus=snapshot 时保留小型状态文字/可访问说明，不能暗示当前词典完整；dictionaryChanged 延续原有语义。不展示虚构“当前语境词义”。

新增 FavoriteWordRow.tsx、FavoriteMeaningSummary.tsx（或在同文件内拆小组件，按现有风格）；不将 SenseGroups 作为列表渲染。详情完整 SenseGroups 无 slice、逐条词性 Grid 约32px+8px，标签14px，正文18px/1.6（窄屏17px）、组内8px、组间14px；保留 UX-U04 的无编号/无横线及未知词性策略，较长 pos 如 modal v. 自然适配、不裁切。

### 2.3 右侧详情

~~~text
词汇列表（滚动位置保留）             ┌──────── 单词详情 ──────── × ┐
over       ...                       │ something                  │
personal   ...                       │ 音标  [发音]  [取消收藏]   │
something  ...   ← 选中              │ pron. 某物；某事           │
                                     │ pron. 有点像；差不多       │
                                     │ ……全部真实义项……          │
                                     │ 原文例句                    │
                                     │ ┌ Flipped     翻译原句 ┐   │
                                     │ │ 英文原文，词面高亮   │   │
                                     │ │ 中文译文（点击后）   │   │
                                     │ └─────────────────────┘   │
                                     └───────────────────────────┘
~~~

容器可用宽度>=约1080px才启用双列，列表至少约560px、详情440–480px、间距24px；小于该宽度用现有 Base UI Dialog 单列详情，不强制在1280窗口扣掉导航后仍双栏。用容器查询或 ResizeObserver 单一 breakpoint 状态（不要用两份不同窗口判断），如现有 app shell 内容足够可用 matchMedia 对应真实可用宽度；实际检查1440、1280及390。宽屏非模态 aside，独立 sticky/滚动区域 max-height=可用视口减壳/header；标题关闭按钮可见，详情滚动切词回顶部，列表 DOM/scroll 不重建；在窄屏复用 Dialog 及焦点管理，新增明确 X 关闭（可选保留可访问 Title，不重复大标题），Esc/outside按现有行为。宽窄切换只挂载一个详情实例，避免两个翻译hook并存；允许临时译文因重新挂载丢失，不自动请求。桌面切词不触发路由、页面滚动归零或遮罩；保持原返回阅读路径和 navigation.state。

详情 header：单词30px、音标16px、真实发音图标，右上取消收藏与关闭为独立按钮；取消操作明确文本/aria-label，低权重，hover危险色，不新增二次确认，不误触关闭。删除成功仅关闭对应id；失败保留原数据与错误提示。释义区后为“原文例句”，每条轻量浅背景、书名小字静态显示、英文18px/1.65、词面按真实 UTF16 偏移 mark，译文17px/1.6。历史多例句逐个展示，空状态真实说明；不添加回原文、单独收藏句子、额外例句或语法分析。

## 3. 收藏页面状态与请求

- 删除 FavoritesPage 的 Search import、q/search 两状态、搜索form、提交事件、关键词空状态、clearFilters中的q操作及 favorites-search CSS；保留 source/sort/reload/cursor/stats。控制区只有来源筛选及最近/最早排序；无匹配仅“当前来源暂无收藏”“查看全部来源”，完全空库引导书架。总数明确为全库（现 stats 不按筛选），不显示错误匹配总数。source 失效（删掉最后一条例句/词）时回全部来源并刷新，不静默选别的书名。
- favoriteApi.list(source,sort,cursor,signal) 只发 view=words/source/sort/cursor，limit默认20，改所有调用与测试。不以 q="" 继续发送关键词参数。服务端仍返回原 FavoritePage shape；不增加额外 REST 资源。
- list effect 按 source/sort/reload 重新起 generation/AbortController；more() 新增独立 AbortController（当前只有 generation 防旧写回）、按当前 cursor+generation 加载；切换筛选、排序、离页取消旧请求，finally 仅清理自己的锁，防旧请求解锁新分页。重试首屏/加载更多分别处理；append 按 id 防重复但保留排序，不客户端全量加载。加载、错误、空状态与已有列表分开。
- selectedId 单一来源，替代当前 detailOpen 与 detail 数据脱节；open(id) 立即标中、取消旧详情请求、stop audio（当前 open 不主动停止旧词），使用 generation + selectedId + signal 检查；成功/错误/finally 都必须核对。关闭详情只清理对应 state/translation，列表保留；重新选中当前词不重复请求（明确重试除外）。筛选/排序主动关闭详情，避免指向当前不可见词。
- remove(id) 仅详情操作，冻结目标id，按钮 pending 防重复；网络失败保留并提供重试（必要时重新 GET detail/列表确认结果），成功过滤对应行，刷新统计/来源；不要因旧删除响应关闭已切换的新详情。优先保持当前列表页和滚动，不强制重置全部；若现 reload 实现需重取首屏，记录并恢复可用滚动锚点，不伪造加载更多。页尾删除导致空页可加载下一页或明确刷新。
- useFavoriteAudio 保持单播放器、已提交口音偏好；新增 activeWord/status（currentWord 与 playback状态相结合），loadingWord 仅查录音阶段，播放图标/停止行为必须跟实际状态；行内 aria-label、tooltip，音频缺失仅显示该词错误。关闭/换详情/删目标/离页停止对应播放，不播放新词。不得为了列表批量请求录音或生成TTS。

建议拆分 FavoritesPage（编排）、FavoriteWordRow（摘要与动作）、FavoriteDetailContent（完整资料）、FavoriteExample（独立翻译），共用一个 useFavoriteAudio。不要另建页面路由/全局状态框架。

## 4. 后端列表取消搜索

当前 FavoriteController.list 接受 q 默认空；FavoriteQueries.list 校验长度并生成 pattern，scope 为 hash("cr6|words|"+sort+"|"+q+"|"+source)，Mapper 执行 LIKE；FavoriteIT 现有测试还依赖搜索。

建议兼容策略：Controller 暂保留 q 参数作为旧客户端兼容（缺省/空字符串接受；非空返回400 INVALID_REQUEST “收藏关键词搜索已取消”，而非忽略导致用户误以为已过滤）。FavoriteQueries.list 保持签名或保留一层兼容方法，入口拒绝非空 q；删除 pattern、escape 与 XML LIKE 分支（先全仓检索 escape/queries.list 使用，不删其他用途）。scope 继续使用原格式且 q固定空，保证旧非搜索游标有效，不改变 keyset created_at/id 排序；旧搜索游标与新 scope 不匹配拒绝400，刷新列表。view=words、limit1–100、source<=512、sort recent/old 等校验不变，SQL参数绑定/用户隔离不变。

列表 word(row,3) 改 word(row,2)，详情仍 Integer.MAX_VALUE。保留现有 FavoriteLexicalView 来源选择/快照降级，不引入额外 N+1（当前每行本来一次词典查找，默认20，未来测量后优化，不在本轮增加缓存/批量词典查询）。不删 user_favorite_word 的 created_at、书名、例句字段或索引；不修改任何 Flyway 迁移。FavoriteIT 中原关键词 child/%_! 测试改为空 q 的来源筛选及非空拒绝测试；保留分页无效/用户隔离/历史保存幂等测试，不删除旧功能之外的回归。

## 5. 收藏例句翻译：统一 M07 第三种来源

### 5.1 业务架构

~~~mermaid
flowchart TD
 A[FavoriteExample 翻译按钮] --> B[useTranslation / TranslationPanel]
 B --> C[POST /api/v1/translations]
 C --> D[TranslationSourceResolver]
 D -->|WORD_SENTENCE / PASSAGE| E[现有书籍产物及索引校验]
 D -->|FAVORITE_EXAMPLE| F[FavoriteRepository.ownedExample]
 F --> G[服务端 sentence_snapshot]
 E --> H[TranslationService]
 G --> H
 H --> I[现有用户缓存/回执/额度/single-flight]
 I --> J[QwenTranslationProvider]
 J --> B
~~~

保留现有 TranslationController 与 Session/CSRF 白名单，不另建一套收藏翻译API/额度/Provider。增加 DTO 及解析分支；TranslationSourceResolver 仅依赖 FavoriteRepository（不能注入 FavoriteService，后者已依赖 TranslationService，会形成循环）。必要时封装 favorite source reader 为仅依赖 repository 的组件，不额外引入领域服务框架。

### 5.2 API

现有 POST /api/v1/translations；Idempotency-Key UUID；新 kind FAVORITE_EXAMPLE：

~~~json
{
  "kind": "FAVORITE_EXAMPLE",
  "sourceLang": "en",
  "targetLang": "zh-CN",
  "favoriteSource": {
    "favoriteId": "<真实收藏UUID>",
    "exampleId": "<真实附属例句UUID>"
  }
}
~~~

禁止提交 sentence/text、userId、bookId、artifactId、wordSource、passageSource、书名或偏移。DTO 新增 FavoriteSource(UUID favoriteId,UUID exampleId) 和 Request 的 nullable favoriteSource，三种来源互斥。旧 WORD_SENTENCE/PASSAGE 仍必须 bookId 与对应 source，favoriteSource 必须 null；新分支要求 bookId/其他 source null。语言固定不变，未知字段 Jackson 严格拒绝。旧 Java 测试/调用构造6参数 Request 可用显式兼容构造器转7参数（null），不要误改请求语义。

成功响应完全复用 TranslationDtos.Response：
~~~json
{
  "translationId": null,
  "sourceText": "She took his silence for consent.",
  "text": "她把他的沉默当作了同意。",
  "provider": "qwen",
  "model": "qwen-mt-flash",
  "sourceLang": "en",
  "targetLang": "zh-CN",
  "translatedAt": "2026-11-30T00:00:00Z",
  "cacheHit": false
}
~~~
结构示意，非本轮真实调用。持久化关闭时 translationId=null。正常响应只表示即时翻译成功，不代表例句已保存新译文。已存在历史合法快照的详情直接展示，不渲染翻译按钮；新接口若绕过 UI 主动提交已存在非空快照的例句，返回409 FAVORITE_EXAMPLE_ALREADY_TRANSLATED（不消耗额度，不返回伪造 qwen metadata），前端提示刷新对应详情读取已有译文；旧快照可能非 qwen、时间可空，不通过严格新结果 decoder。

### 5.3 所有权及 SQL

FavoriteMapper/FavoriteRepository 新增 ownedExample(user,favoriteId,exampleId)（参数绑定 UUID binary，具名参数或沿用现有 mapper 约定）：

~~~sql
SELECT c.id, c.favorite_word_id, c.context_kind, c.sentence_snapshot,
       c.translation_snapshot
FROM favorite_word_context c
JOIN user_favorite_word w ON w.id = c.favorite_word_id
WHERE w.user_id = #{user}
  AND w.id = #{favorite}
  AND c.id = #{example}
~~~

使用主键及现有外键关联；不扫描全文、不按书名/文本反查原书。查询不到统一404 FAVORITE_EXAMPLE_NOT_FOUND（不存在、别人的、父子不匹配、已删除同样响应）。不得先按 exampleId 查再暴露 owner 或分别给权限错误。合法例句原文来自 sentence_snapshot，只接受既有 sentence/fragment 合法 context_kind（实际值在 V9/FavoriteService 确认，兼容历史合法值），用 TranslationSourceResolver.validateText 校验1000 code points、2000 UTF16、英文、空白、代理对，不截断。无论原书是否存在均走此分支，不能调用 BookMapper 或 ReadingIndexCache；快照已由首次收藏校验过或合法历史迁移保留。不恢复 V10 删除字段。

来源校验必须在缓存/回执查询前（现 TranslationService 已这样做），即使缓存存在也不能读取别人的或已删除例句。增加返回前轻量归属复核（新 kind 专用，成功/缓存命中/同 key replay 都覆盖；可在 Controller 对新 kind 调用 resolver 的独立 requireOwned 方法或在服务公开入口包住核心，不再次触发已存在快照 gate）；外呼中删除收藏可能已消耗额度，不自动撤单、不把翻译结果写回、不恢复记录；复核失败404。并发删除发生在复核后是正常读写竞态，前端仍按 selectedId/generation 丢弃旧结果，不能承诺取消已发的云调用。不要在外呼期间持有收藏行锁或DB事务。

### 5.4 幂等兼容与共享调用控制

当前 request_hash=SHA256(DictionaryJson.json(List.of("m07-request-v1",body)))；直接给 Request record 新增字段可能改变旧序列化（即使 null），破坏24h历史回执。显式 LegacyRequest record 按原6字段名/顺序/类型和实际 Jackson 配置序列化旧两类，保持 "m07-request-v1" 与原字节一致；新 kind 使用明确 "m07-favorite-request-v1" + 新 DTO，绑定 favoriteId/exampleId/语言及 canonical text（快照不可变）；不按同文本替代请求哈希。同 key 不同 kind/例句必须409 IDEMPOTENCY_KEY_REUSED，测试旧格式真实回执重放、当前请求不重新外呼。已有快照 gate 只对新来源，没有旧回执；本任务不新增快照写入，常规同 key replay 无此变化。若并发其他已授权路径生成历史快照，返回已翻译/刷新，不再收费。

cache_key 继续沿用 m07-v1 + provider/model/lang/exact text；来源不同但同一用户同文本可共享缓存/flight，不跨用户。保留现有用户小时60次、日20000字符、全局100000字符、4并发、5秒外呼超时、5分钟/256条有界内存、24h摘要回执及 UNKNOWN/EXPIRED 不自动重发；同文本不同例句可以共享翻译结果，但不能串 UI 状态。没有新增供应商、重试器、定时任务或消息队列。QwenTranslationProvider 只收到 exact sentence_snapshot，不发送收藏ID、原书名、单词或前后文；不额外提示词。

已知现有 M07 配置无效时可能先预留额度、缓存/回执分短事务，本轮不为视觉改版重构已验证核心；如涉及新来源发现真实阻断，最小修正并记录，不扩大架构。现有 error code/Retry-After 保留；新404/409 在前端显示可理解提示而非重试付费。

### 5.5 数据生命周期

本轮新增入口只即时翻译。开发配置 persist-results=false 保持不变，不写 sentence_translation 和 favorite_word_context 的译文列，仍有摘要回执及短时用户缓存；刷新/离开详情后可能需主动再点（缓存期内复用）。若独立授权环境开启 persist-results，允许 M07 通用用户缓存按原政策运作，但本入口不自动将翻译关联到例句快照。已有合法译文展示、阅读器首次收藏合法快照、CR-0006两态及历史数据不变。不得为方便而将新译文写进 localStorage、sessionStorage 或日志。未来需要保存时另行确认：按 owned favoriteId+exampleId 短事务条件 UPDATE 空译文、服务器读取可信结果、禁止覆盖、删收藏不得复活；本任务不实现该写接口。当前设计不承诺持久保存或跨会话查看新译文。

## 6. 前端例句翻译实现

在 translation/model.ts 扩展 union：
~~~ts
type FavoriteExampleTarget = {
  kind: 'FAVORITE_EXAMPLE';
  favoriteSource: { favoriteId: string; exampleId: string };
  expectedText: string; // 本地解码与 targetKey 用，绝不发送给服务器
};
~~~
sourceText(target) 新分支返回 expectedText。translation/api.ts 当前 body={...target,...}，必须改成显式 wireTarget switch 或单独分支，保证 expectedText 不被 spread 到 JSON；旧两种 wire 字段保持不变。decodeTranslation 仍核验 sourceText 全等、qwen/model/lang/时间/UUID/文本上限。已有例句快照不进入该 decoder，沿用 favorites/model.decodeSnapshot 允许旧 provider/time 可空。新增针对 wire 与 decode 的少量测试，特别是本地 expectedText 不外发、未知响应/错误的处理。

FavoriteExample.tsx 每条 keyed by favoriteId+example.id，传入父ID与真实 WordExample。已有合法非空 translation.text 直接在原文下显示，标注实际 provider（未知只显示“已保存译文”），不自动调用；空/非法译文按未翻译处理，服务端 gate 同样采用非空合法文本判定。未翻译的子组件内部 useTranslation(target)，不能在 map 循环或条件分支直接调用 hook；可拆 SavedExample 与 TranslatableExample 或 hook 无条件在子组件调用但只由按钮发请求。复用 UX-U04 TranslationPanel caption/children：标题“原文例句”或书名+“翻译原句”（context_kind 若未传，使用中性“翻译原文”，不必新增 DTO 字段），原文 mark、译文、错误及 pending 在同一区域；书名静态，不再出现重复大标题。

- 点击才调用，打开收藏/详情/切换词/页面加载零翻译请求。pending 只该例句禁重复，其他例句仍可按全局额度独立操作。网络未知重用原 key、明确 UNKNOWN/EXPIRED 再由用户确认新请求；429倒计时、失败保留原文。若返回 FAVORITE_EXAMPLE_ALREADY_TRANSLATED，显示“已有译文，刷新详情”并由父组件重新 GET 当前详情，不自动重翻；404显示例句不可用，允许回列表，不重试付费。关闭/切词/删除/unmount abort、generation 防旧结果污染。旧 M07 UI 逻辑不重新实现。
- 详情切换、窄屏重挂载不把译文显示到其他例句；已翻译结果在当前挂载中可继续看，暂存只用 hook，不能标为已保存。若同例句在宽窄切换后丢失即时结果允许再次点击，优先不为此增加全局状态管理。所有文本 React安全渲染。
- 保持 UX-U04 已移除逐卡外发说明的最终状态；隐私政策/正式上线告知仍需落实，不宣称数据不外发或零保留。

## 7. 实施顺序及文件清单

| 任务 | 修改重点 | 完成证据 |
| --- | --- | --- |
| U05-01 | FavoriteQueries/Controller/Mapper/Repository、前端 api、搜索测试；移除搜索 | 无搜索UI/请求，旧空q兼容、非空拒绝、来源排序分页正确 |
| U05-02 | FavoritesPage、FavoriteWordRow/summary、favorites.css、useFavoriteAudio | 紧凑列表与真实发音，加载/错误/筛选稳定 |
| U05-03 | FavoriteDetailContent、响应式 aside/Dialog、详情状态及取消收藏 | 完整逐条释义、切换/关闭/滚动、历史例句及快照 |
| U05-04 | TranslationDtos/SourceResolver/Service、ownedExample SQL、旧hash兼容；translation/model/api、FavoriteExample | 第三来源真实翻译，归属/去重/删除边界，保留即时模式 |
| U05-05 | 核心测试、正式真实页面视觉预览、实施记录 | 通过下节最低检查，用户最终视觉评审待确认 |

不创建新原型工程、Storybook、Mock词典、重复App或临时worktree；直接改正式 app。按 AGENTS 每个完整任务一次中文提交、设计与应用仓库分别提交推送，只纳入任务相关文件；不修改旧迁移，不提交个人EPUB/词典/音频、凭据或本机环境文件。验收证据归档 validation/implementation/ux-u05/<date-run>/README.md；原截图/历史报告不覆盖。

## 8. 最少必要验证

| 检查组 | 重点 | 方式 |
| --- | --- | --- |
| T1 列表及摘要 | 非空q拒绝、旧空q游标、来源/排序/分页、前2原义项、详情完整；长释义/未知词性/快照 | FavoriteIT定向与少量前端纯函数测试 |
| T2 第三来源 | 自己例句、原书已删、他人/错父子/已删/空白/超长、已有合法快照、无CSRF | TranslationIT/FavoriteIT fake provider计数；非法零外呼 |
| T3 幂等及竞态 | 旧两类 hash重放、同key不同例句冲突、相同文本用户缓存、外呼期间删除、关闭迟到结果、持久关闭无写入 | 定向IT，2线程足够；无全量压测 |
| T4 真实视觉 | 1440/1280及390；列表、来源/排序、详情快速切换、取消操作、原文高亮、长释义、已有译文、发音 | 真实COL和录音；截图前后对照，人工评审不由AI代替 |
| T5 真翻译 | 从合法自编例句进入收藏详情，未点击零外呼，点击真实千问成功、再点/切换观察缓存；可选删原书再翻译 | 1～2次真实外呼预算；删书归属可由IT覆盖，不为截图重复付费 |

优先 readict_test 做数据库IT，已有 V11；禁止 clean 或修改开发数据库结构。真实视觉可以复用现有本机开发环境与用户已授权资料，不删除其真实收藏或书籍做验证；涉及实际删除、测试数据写入和持久化使用隔离 test 自编样本，按主键清理。第三方书籍原文不提交仓库、不作为真实云调用测试输入（除用户明确授权）。真实测试例句用自编文字，证据不记录密钥、响应头、完整供应商request id、私有书籍正文；截图如含私人内容仅本机预览或脱敏后归档。

执行一次前端 npm run lint / npm test / npm run build；后端 mvn test；隔离 test 连接核验后 mvn -Pmysql-it '-Dit.test=FavoriteIT,TranslationIT' verify。默认普通测试不联网；不重复 QwenLiveTest 或20句选型。真实浏览器查看最小必要状态：紧凑列表、展开右侧详情、窄屏详情、例句译文/失败。若 test 缺真实词典/音频，在 dev 仅非破坏性预览已有数据并记录限制。真实调用不可用就明确阻断，不使用 mock 冒充。记录列表常规行高实际值、宽度、实际外呼数量、未验证触屏/生产网络/账单等，不以截图尺寸或测试数量代替体验。

## 9. 完成与不做

代码与核心验证完成后提供真实页面截图，请用户最终评审。不要声称视觉已确认、生产已上线或新译文已持久化。本轮不需要 V12、任何数据库迁移、搜索替代方案、复习功能、句子独立收藏、原书跳转、任意文本翻译、模型重选、语境消歧或整站重构。旧 M07 已启用的本机状态不修改，当前只写设计文档，不执行代码/付费请求。
