# 单词复习：API 与一致性详细设计

版本：RV-DD-07 0.1｜2026-12-12｜状态：技术设计草案，待整体评审及正式应用验证；未实施。

[导读](README.md) · [任务状态](02-learning-task-and-state.md) · [组内调度](03-group-scheduling.md) · [题目](04-question-generation.md) · [长期计划](05-long-term-scheduling.md) · [数据模型](06-data-model.md) · [DDL草案](06-schema-draft.sql)

## 1. 目标与实际工程约束

本轮定义前后端交互、幂等和事务的可实现契约，解决“什么时候正式确认”“如何知道上一题是否保存”“两个窗口同时操作怎么办”。不新增业务功能，不修改正式应用、需求或运行数据库。设计基线0634a06；本轮核实 readict-app main 仍为 [8bf7854](https://github.com/fcj0633/readict-app/commit/8bf7854e4a78aac08d252bbf702286301216c726)。

| 真实依据 | 本设计影响 |
| --- | --- |
| [FavoriteController](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/favorites/api/FavoriteController.java) | /api/v1、直接JSON、UUID Idempotency-Key、Cache-Control:no-store；沿用 |
| [SecurityConfiguration](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/shared/config/SecurityConfiguration.java)、[AuthVersionFilter](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/identity/infrastructure/security/AuthVersionFilter.java) | Session+CSRF、认证版本、默认denyAll；复习路由须显式加入认证白名单，写事务再次核对账号 |
| [ApiExceptionHandler](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/shared/web/ApiExceptionHandler.java)、[Problems](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/shared/web/Problems.java) | ProblemDetail、code/title/requestId/retryable；通用DB/事务异常503，不能从503推断未提交 |
| [http.ts](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/frontend/src/lib/http.ts) | same-origin、CSRF预取、GET/POST/PUT/DELETE、ApiError及AbortSignal；不自动重发写请求 |
| [FavoriteService](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/favorites/application/FavoriteService.java)、[SettingsService](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/settings/application/SettingsService.java) | 收藏先锁book后favorite，删除物理删除；设置先锁app_user再settings；新增协调协议必须前置，不能反向调用写服务 |
| [DictionaryMapper.xml](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/resources/mapper/lexical/DictionaryMapper.xml)、[DictionaryImporter](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/lexical/core/DictionaryImporter.java) | 激活先lockActive再lockDataset，均FOR UPDATE；复习采用active共享锁核对代次 |
| [TranslationService](https://github.com/fcj0633/readict-app/blob/8bf7854e4a78aac08d252bbf702286301216c726/backend/src/main/java/com/readict/translation/application/TranslationService.java) | 已有FAVORITE_EXAMPLE权限、独立回执和缓存；复用，不纳入正式学习事务 |
| [公共规则](../../../requirements/modules/vocabulary-review/business-rules.md)、[统一状态契约](../../../requirements/modules/vocabulary-review/business-state-transitions.md)、[FRS-RV-04](../../../requirements/modules/vocabulary-review/specifications/FRS-RV-04-题型与卡片交互.md)、[UX规范](../../../ux/design/vocabulary-review/design-spec.md) | 正式提交、组恢复、未知结果、题面不泄露、自动发音默认开启 |

发现06把自动发音默认写成false，与RV-CARD及UX已确认的默认开启冲突；本次同步将DDL及06说明修正为true。其他模型结构保持不变。下文接口、版本粒度、时间确认点、扫描预算是技术设计建议，不代表已上线或所有产品候选获批。

## 2. 总体交互：读取、准备、揭晓、正式提交分离

GET仅返回可靠快照，不在GET随机生成题、变更阶段、作废资格、创建组或更新FSRS。选择题生成可能加载词典索引，不能放进长事务。将准备进一步分为选择占用和发布题面两个内部命令（UI仍然一次“加载下一题”）。正式提交独立返回确认，下一题加载失败不撤销已保存的练习。

~~~mermaid
sequenceDiagram
    participant UI
    participant API
    participant DB as MySQL
    UI->>API: GET home
    UI->>API: POST groups/start
    API->>DB: 短事务建立或恢复组
    UI->>API: POST groups/id/select
    API->>DB: 短事务取得当前slot
    UI->>API: POST groups/id/publish
    API->>API: 事务外准备材料及题目
    API->>DB: 短事务复检并发布
    UI->>API: POST exercises/id/reveal
    API->>DB: 保存暂定反馈
    opt 记错了
        UI->>API: POST exercises/id/correct
        API->>DB: 更新暂定反馈版本
    end
    UI->>API: POST exercises/id/submit
    API->>DB: 一次事务正式确认及必要长期更新
    API-->>UI: 原事件确认和最新可读状态
    UI->>API: 再次select及publish，或读取固定结算
~~~

Controller只做参数、认证、DTO；应用层SessionApplicationService、ExerciseApplicationService、ReviewQueryService、ReviewPreferencesService及收藏同步协作负责事务；领域模块02～05不依赖HTTP和Spring事务。DTO不直接返回Entity、数据库map、第三方Card或内部JSON。

## 3. 通用协议与数据类型

统一前缀 /api/v1/review；下文省略前缀。全部认证，响应no-store；错误沿用application/problem+json，不另包一层code/data。POST/PUT均要求UUID Idempotency-Key；GET无副作用。X-Request-Id是单次HTTP诊断标识，绝不当幂等键。userId只取ReadictPrincipal，任何body/query不得指定操作用户。UUID严格标准形式，服务端规范化小写；所有版本、代次、P/E等BIGINT在wire用十进制字符串（避免JS超过2^53-1），计数N/R/C/B和一般首页词数使用经过范围校验的非负安全整数；时间ISO UTC毫秒、学习日YYYY-MM-DD、ZoneId为IANA。请求DTO拒绝未知字段、非法枚举、负数、超long及错误类型；服务端不接受浏览器时间为评价时间。

### 3.1 快照和确认是两种不同事实

每个成功命令返回：

~~~json
{
  "confirmation": {
    "requestId":"UUID-request",
    "operation":"SUBMIT",
    "result":"APPLIED",
    "confirmedAt":"2026-12-12T04:00:00.123Z",
    "userVersion":"38",
    "groupId":"UUID-group",
    "exerciseId":"UUID-exercise",
    "eventId":"UUID-event",
    "groupSeq":"7",
    "formalResult":"PASS",
    "taskCompleted":true
  },
  "replayed":false,
  "current":null
}
~~~

UUID-xxx均为示意占位，真实响应为规范UUID。confirmation为不可变最小原结果（保存review_receipt.confirmation_json）；replayed仅表示原请求重放；current为独立最新合法状态（见下），读取失败可null并给currentUnavailable=true，不把已确认事件变为失败。current只在有权限时返回；取消后不恢复题面或例句。命令不需要给出完整首页统计，前端返回首页再读。首次响应的最新快照允许比确认更新；绝不把最新C/P当成旧事件确认的内容。

通用结果枚举按操作定义：APPLIED、REUSED_GROUP、REUSED_SLOT、REUSED_EXERCISE、ALREADY_TERMINAL、NO_DUE_WORK、BLOCKED_ONLY、SCAN_MORE、NEED_RECONCILE等。只有持久确认的终结结果才有confirmation；SCAN_MORE/暂时未知是非终结响应（confirmation=null、明确nextAction），不能伪造成功回执。读接口直接返回快照，不带confirmation。

所有快照附userVersion、serverNow、learningDate（未配置zone则null）及必要groupRevision。userVersion来自review_user_state（缺行时0）；只在影响复习权威状态的写入后递增，原回执重放不增。到期和04:00不产生写入，所以同version的新时间快照仍可能改变待办；前端同时检查账号epoch、查询序列、版本、学习日及serverNow，不能只按版本判断所有时效。

### 3.2 版本与资格粒度

| 字段 | 使用场景 |
| --- | --- |
| userVersion | 首页/扫描快照、新建组启动的前置条件；并非每次答题都要求相等 |
| groupRevision | 组级选择/暂停/恢复/重试的前置条件；其他成员变化不能无条件作废合法当前题 |
| slotRevision | 当前占用或发布；释放/替换时递增；同占用重复准备不增加 |
| attemptRevision | 同题重开作答递增，旧attempt永不再生效 |
| answerRevision | 当前attempt中揭晓或纠错更新；正式提交绑定精确反馈版本 |
| taskRevision/planRevision | 服务端准备和持久化CAS；不让客户端提供模型参数 |
| activeVersion+datasetId | 词典活动代次；题目冻结，发布/揭晓/纠错/提交时复检 |

正式提交绑定exerciseId、slotRevision、attemptRevision、answerRevision；只要本题及相关事实仍合法，不因无关组/其他成员变更而拒绝。服务端同时检查任务阶段、当前组、真实收藏、计划身份及材料。所有写入由用户协调锁及唯一约束保护，CAS为补充，不将HTTP版本号视为授权。

## 4. HTTP接口总表

| 方法和路径 | 用途 | 关键请求字段 |
| --- | --- | --- |
| GET /home | 待办、今日完成、两个入口、异常、偏好 | 无 |
| GET /preferences | 独立复习偏好 | 无 |
| PUT /preferences | 保存偏好 | expectedUserVersion, autoAudio, zoneId |
| POST /groups/start | 开始指定类型或恢复同类未终态组 | kind, expectedUserVersion, 可选scanToken |
| GET /groups/{groupId} | 只读组/slot/当前题或结算 | 无 |
| POST /groups/{groupId}/resume | 显式恢复组，不自动重开作答 | expectedGroupRevision |
| POST /groups/{groupId}/pause | 暂停，不作废当前资格 | expectedGroupRevision |
| POST /groups/{groupId}/retry | 主动有限核验阻断成员 | expectedGroupRevision |
| POST /groups/{groupId}/select | 选择/恢复当前占用 | expectedGroupRevision |
| POST /groups/{groupId}/publish | 准备并发布选定占用 | slotRevision |
| POST /exercises/{exerciseId}/reveal | 作答或看答案，暂定反馈 | slotRevision, attemptRevision, action, optionId（条件必需） |
| POST /exercises/{exerciseId}/correct | 回忆暂定PASS改FAIL | slotRevision, attemptRevision, answerRevision |
| POST /exercises/{exerciseId}/reopen | 明确放弃未确认暂定作答并重新作答 | slotRevision, attemptRevision, answerRevision |
| POST /exercises/{exerciseId}/submit | 正式提交当前反馈 | slotRevision, attemptRevision, answerRevision |
| GET /requests/{requestId} | 核对本用户请求历史 | 无 |

不新增专门跳词、重置进度、手工调度、主动困难词放弃、任意作答评分、后台轮询或历史编辑API。结算从GET group固定终态获取，不需要另一个“结算提交”。两类组可各有一个活动组及当前题；切换学习类型不强制另一类退出。

## 5. 首页、配置及开始学习

### 5.1 首页DTO

~~~json
{
  "userVersion":"38",
  "serverNow":"2026-12-12T04:00:00.123Z",
  "learningDate":"2026-12-12",
  "zoneId":"Asia/Shanghai",
  "countsStatus":"CONFIRMED",
  "initial":{"pending":13,"blocked":1,"unchecked":2,"completedToday":4,
    "activeGroup":{"groupId":"UUID-group","status":"PAUSED","groupRevision":"9"}},
  "due":{"pending":8,"blocked":2,"unchecked":0,"completedToday":3,"activeGroup":null},
  "anomalies":{"unknownDue":1,"identity":0},
  "preferences":{"autoAudio":true,"zoneId":"Asia/Shanghai"}
}
~~~

pending含可靠BLOCKED及已知义务但未核验资格；blocked、unchecked为互斥子集，不相加到pending上。pending不代表全部可立即学习；计划未知不计到已确认due，单独提示；未知到期与身份异常按收藏去重，冲突不得双计。每类统计独立：若某数字不能确认，字段null及countsStatus=PARTIAL_UNKNOWN（返回仍可靠的其他字段），整体失败503；不把无法确认的值设0。zone未配置时完成日/今日数null，其他可靠待办可展示。通知入口使用同一个home快照，非独立计数API。

采用06推荐短只读REPEATABLE_READ一致非锁定读，所有投影同一连接和事务、固定serverNow；不在里面访问网络或生成题。若调用方已经处于默认READ_COMMITTED写事务，禁止靠内部self-invocation假装改变隔离级别，独立查询在写事务结束后读取。返回首页、重新前台、明确操作时刷新，不持续轮询；版本和查询序列防迟到覆盖。

### 5.2 复习配置

自动发音默认开启，两类共用；与阅读配置独立。首次使用浏览器提供IANA ZoneId候选，明确确认后PUT保存；后续显式修改，不自动因另一个设备的时区变化覆盖。请求包含完整复习偏好及expectedUserVersion；无行时按0初始化协调记录；只改变未来学习日归属，不移动计划时刻，不重写历史。时区缺失不阻止浏览/查询，正式开始前引导确认（已有组/事件仍按原权限可核对）；最终完成无有效zone必须明确拒绝且不推进。自动发音字段缺省不等于false；不得修改阅读pronunciation。zone来源、DST策略是05候选，待整体批准。

### 5.3 开始学习、扫描及公平性

请求示例：{"kind":"DUE","expectedUserVersion":"38"}。先在短协调事务识别历史回执、检查当前同类未终态组；若存在，返回该组（不换成员，不自动废弃作答），PAUSED由resume恢复。若无组且启动版本过期，则返回STATE_STALE，不将一个迟到的旧start请求当成下一组；已确认原start始终返回其原groupId，即使它已终态。

正常新组候选按06的稳定键（新词createdAt/id、旧词dueAt/id）。事务外每页初始50、每次最多200个义务核验（工程初始预算，非性能SLA）；最多保留10个已核验READY；确认单词级阻断可以短事务物化原义务并记录，不生成练习。不能因首批都是暂缓就返回无词。临时故障且影响更早顺序时停止并提示核对。

推荐有界续扫：SCAN_MORE返回不透明短期scanToken，绑定user、原start requestId、kind、固定cutoff、已扫描稳定游标、至多10个候选及证据、当前权威版本/词典代次。可先采用有容量/TTL限制的进程内上下文（仅加速，无权威任务/组数据）；重启或过期返回SCAN_EXPIRED，重新从第一页读取真实事实，不恢复伪组。服务器保存/验证token，客户端不能任意跳页。每批确认阻断后只允许本扫描自身已知版本变更更新上下文；外部版本/代次变更则丢弃候选，重新核对，避免漏掉前缀。后续请求仍用原key及原业务body，scanToken仅续扫定位，不计入业务指纹；SCAN_MORE不是成功建组回执。若上下文丢失且原版本已过期，先核对原请求及当前组，再明确重新开始（新key）；不能静默把旧命令改写成新start。候选上下文只能存短期身份/摘要，不存用户原句；建议TTL 5分钟、全实例最多128个、每用户每类型最多一个，后续按实测调整；资源不足返回可重试错误，不虚构无待办。

固定cutoff是候选快照，不是未来到期承诺；新增收藏、修复及并发状态变化由版本检测，随后自然到期的更晚计划不插队至已验证前缀。最终事务重检当前组、快照版本、候选来源与资格；已确认阻断保留原身份；选到10个或可靠扫描结束且1～9个才创建组。若没有候选但存在确认阻断返回BLOCKED_ONLY；可靠无义务返回NO_DUE_WORK；存在未知不能假称无词。最终建组及receipt同事务，失败没有半组。一个请求可能做多个资格确认短事务，这些是独立幂等事实，不是正式start完成；重试核对后允许保留它们。

## 6. 组快照和当前题准备

### 6.1 GET group

~~~json
{
  "userVersion":"39","serverNow":"2026-12-12T04:01:00.000Z",
  "groupId":"UUID-group","kind":"INITIAL","status":"ACTIVE",
  "groupRevision":"12",
  "progress":{"N":10,"R":0,"C":2,"B":1,"P":"9","E":"2","unknown":0},
  "slot":{"state":"PUBLISHED","slotRevision":"4","taskId":"UUID-task","exerciseId":"UUID-exercise"},
  "exercise":null,"settlement":null,"nextAction":"READ_OR_PREPARE"
}
~~~

实际PUBLISHED且有效时exercise包含第7节题面/反馈DTO；null只在未发布、权限/代次失效或需核对时出现并附对应nextAction，不与可作答语义混用。slot.state=EMPTY/PREPARING/PUBLISHED；EMPTY无task/exercise；PREPARING无exercise。TERMINAL无slot，settlement为06固定快照及outcome/endedAt，永不重算历史；成员材料仅当前有权访问才按需读。未知影响进度时对应数null，禁止用0替代。GET可检测活动词典版本变更或材料归属失效并返回NEED_RECONCILE，不在GET作废/重新抽题。

### 6.2 pause/resume/retry

pause保存PAUSED、保留成员及slot；不递增attempt，不放弃已揭晓反馈；重复已确认请求返回原确认。resume将PAUSED→ACTIVE，当前原题合法则保留。若明确未提交且用户选择重新作答，随后调用reopen；不能将每次刷新或GET视作reopen。两个窗口同时操作时可按组版本冲突同步；已终态直接返回固定结果。若pause请求响应未知，仍可离开页面，恢复从权威状态核对。关闭浏览器不依赖unload请求成功，ACTIVE未终态同样可恢复。前端对UNKNOWN提交提供核对/重试/退出，不允许自动reopen。

retry针对活动组已确认阻断或待核对者，一次最多10成员，事务外核验、协调事务内按原waitOrder恢复到队尾；不动P/last。若全部确认阻断且无可练成员，按03固定PARTIAL/SYSTEM_BLOCKED；若有影响判断的未知，不造终态。已有合法slot不抢占。终态组不能retry复开，后续新组start负责原任务恢复。

### 6.3 select与publish

select在短事务检查已有合法slot（复用并确认REUSED_SLOT），或依03按FIFO/正常间隔选择。需要核验时事务外读取再重检；未知不绕过。选中仅保存slot_task_id及slotRevision，确认回执，不发布虚假题、不增P。只有该占用有效才允许publish。

publish先核对回执和slot快照，再释放事务，准备可信材料/A1，最后在协调事务重检用户、组、slotRevision、task/phase/revision、当前有效收藏及词典代次。多个窗口同一slot重复计算只允许一个有效题面发布，后到返回REUSED_EXERCISE且固定选项相同。若slot已变化，返回STALE，不覆盖新题。普通临时准备失败保留原占用，可用原key重试；未发生终结确认不写成功回执。确认材料阻断或已发坏题需要作废时同事务清slot/题、按03暂缓或重新入队、固定可能终态，返回明确的APPLIED及nextAction=SELECT/SETTLEMENT。后续选词用新命令，不让一个请求无限循环出题。若PAUSED则不发布新题；resume后原占用可重试。整个流程无跨HTTP的数据库锁、无需后台租约。准备线程迟到、实例重启、索引失败均不能使正式事件重复。

## 7. 题面、揭晓和反馈DTO

### 7.1 作答前严格白名单

~~~json
{
  "exerciseId":"UUID-exercise","taskId":"UUID-task","groupId":"UUID-group",
  "phase":"N1","questionType":"CHOICE","state":"UNANSWERED",
  "slotRevision":"4","attemptRevision":"1","answerRevision":"0",
  "headword":"fragile","ipa":null,
  "options":[{"id":"UUID-1","text":"易碎的"},{"id":"UUID-2","text":"临时的"},
             {"id":"UUID-3","text":"平坦的"},{"id":"UUID-4","text":"宽敞的"}],
  "context":null
}
~~~

CHOICE只给四个不透明ID和原文组合，绝不发送correctOptionId、候选lemma、义项来源、完整答案、可推断正确性的digest。CONTEXT_RECALL只给一个有效context（exampleId、英文、surface、UTF16 start/end），不含译文、其他例句、词性或答案。FREE_RECALL/FALLBACK_RECALL仅词头/真实音标/发音辅助，不发送上下文和选项；phase保留原阶段。替代题型不需要给用户内部降级原因。题前不得通过复习DTO附加隐藏答案字段（CSS隐藏不算保护）。

### 7.2 reveal

action=SELECT_OPTION / SHOW_ANSWER / KNOW / DONT_KNOW。只有SELECT_OPTION携带optionId，且必须属于当前冻结四项。CHOICE允许前两种；回忆类允许后两种。非法操作400/409，不记错。服务端比对冻结correctOptionId；SHOW_ANSWER为FAIL；自评由合法动作映射。核对可靠完整答案材料后才确认REVEALED、保存provisional_result/selected_option_id，answerRevision加1及receipt；无可靠答案不可给出暂定通过。答案材料可事务外准备，发布暂定反馈前锁定复核来源、版本及资格；失败不推进。不能先持久化通过再异步发现无可靠核对材料。

成功反馈示意：

~~~json
{
  "state":"REVEALED",
  "exerciseId":"UUID-exercise","slotRevision":"4","attemptRevision":"1","answerRevision":"1",
  "provisionalResult":"FAIL",
  "feedback":{"kind":"CHOICE","selectedText":"临时的","correctText":"易碎的"},
  "senses":[{"pos":"adj.","text":"易碎的"}],
  "examples":[{"exampleId":"UUID-example","sentence":"It is fragile.",
    "surface":"fragile","wordStart":6,"wordEnd":13,"bookTitle":null,"translation":null}],
  "canCorrect":false
}
~~~

senses为完整合法真实义项组，前端默认前三组、可展开全部；不是40码点选择项组合。examples最多三条真实收藏例句，已有合法译文仅在反馈显示；来源缺失不虚构。示例为结构说明，不是词典验证结果。回忆类反馈kind=RECALL，选项字段无；暂定PASS且可纠错时canCorrect=true。正式进度不变。

### 7.3 correct与reopen

correct只允许当前REVEALED回忆类且provisional=PASS、精确版本；写FAIL及answerRevision+1，不可改回PASS，不适用CHOICE。原答案仍可查看，不重复播放或自动翻译。相同key返回原确认；不同key携带旧answerRevision冲突。若submit先确认，correct不能撤销。

reopen是显式放弃本题未提交反馈，不是普通读/刷新。服务器取得协调锁，先查exercise唯一正式事件及已知回执；若已确认返回原事件/最新状态（不得重开）。若尚无event、题仍有效且版本匹配，在同一事务增加attemptRevision、清provisional/selected、answerRevision归0、状态UNANSWERED；冻结题面及slotRevision保持。这个原子操作同时证明此前无正式生效并栅栏化旧资格：即使旧submit在网络中迟到，也因旧attempt被拒绝。若旧submit已先提交则重开不成立；若DB不可用/结果未知则不允许前端自行放弃。对于已经明确发起但尚未知的submit，UI先核对/用原key重试；仅在用户明确选择放弃未生效作答且服务端成功完成上述栅栏后，才可重答。不得用GET未见回执直接判定未生效。词典变更/取消导致题本身无效时走作废同阶段重入，而非复用失效题。reopen不增P/E/C。

## 8. 正式提交：唯一能够推进学习的接口

~~~json
{"slotRevision":"4","attemptRevision":"1","answerRevision":"2"}
~~~

body不接受pass、rating、phase、客户端时间、completed或下一题ID。由服务端冻结结果及状态机决定。本题已揭晓、归属/材料/资格/计划可靠才允许新提交。具体事务：

1. 从认证principal提取user；验证请求结构与规范指纹。预读历史回执可优化，必须在最终写事务再次核对。
2. 获取账号共享锁及用户协调行锁，重新检查原请求回执：匹配即重放，不再检查当前题是否已经结束；异指纹冲突。
3. 查同exercise正式event；不同key但同题已确认返回EXERCISE_ALREADY_CONFIRMED并指示GET组/原请求确认（可用当前用户拥有的最小event确认，不为异内容声明成功）。不能再评分。
4. 核对group ACTIVE、slot、task OPEN、phase、attempt/answer、真实收藏及必要资料；词典active共享锁和固定dataset验证，原计划代次及revision检查。事务外已准备的材料/证据需复检；不要持锁重新构建索引。
5. 采样本次候选正式有效时间（第11节），按02状态机计算下一状态。若最终完成，同步调用05纯计算；否则不调用FSRS。
6. 插入review_event（组P+1、结果、时间；完成才写长期快照/学习日），更新task/profile/plan；组P/E、last/waitOrder或DONE、清slot；关闭exercise并清payload。
7. 评估03终态；必要时冻结结算、释放全部活动占用。保存review_receipt、推进userVersion；在同一事务提交。任一写入失败，整次新事件回滚，保留此前确认事实。
8. 事务成功返回confirmation；之后可读最新状态，失败仍返回确认+currentUnavailable或由GET请求核对。下一题select/publish永远是独立操作。

~~~mermaid
flowchart TD
    A[submit] --> B[认证及协调锁]
    B --> C{已确认原key}
    C -->|是| D[重放原确认]
    C -->|否| E{同题已正式确认}
    E -->|是| F[拒绝第二次并同步]
    E -->|否| G[校验资格与资料]
    G --> H[状态机 完成意图]
    H --> I{单词最终完成}
    I -->|是| J[FSRS及实际到期]
    I -->|否| K[正式事件与组状态]
    J --> K
    K --> L[必要终态及回执]
    L --> M[一次事务commit]
    M --> N[确认与后续读取分离]
~~~

FSRS、P/E/C、计划、组和回执不能使用REQUIRES_NEW拆开。数据库死锁/明确回滚可在外层有限重试；已未知commit不得无条件再次执行业务，先核对原key。在错误已明确未生效且确认单词级状态损坏时，由独立受协调的暂缓事务作废旧资格并保留原任务；整体故障不批量暂缓。若该操作本身结果未知，也必须恢复核对而不是假定已暂缓。

## 9. 幂等、请求指纹与未知恢复

### 9.1 标识与指纹

review_receipt主键(user_id,request_id)，覆盖所有复习写命令。同一user不同operation复用key也冲突。每个命令定义规范字段顺序：协议版本、operation、path目标UUID、业务body中的必要枚举/布尔/规范十进制版本/可空条件字段。使用固定类型DTO按规范JSON（UTF-8、确定属性顺序、无多余空白、明确null/缺省统一规则）序列化，SHA-256得到32字节。禁止直接散列原始HTTP字符串导致JSON键顺序不同被误判，也不只散列最终rating。serverNow、CSRF、X-Request-Id、scanToken等传输元数据不进入业务指纹。DTO拒绝未知字段与歧义组合；规范化后的请求跨进程和Jackson版本需固定测试向量。重复key不同规范内容409 IDEMPOTENCY_KEY_REUSED。

成功确认与真实变更同事务持久化，回执仅含安全原事实。无变更但成功复用/可靠空状态同样可保存确认（userVersion不因receipt本身递增）；重复确认不再次写。原请求回执读取先于当前资源状态和版本（认证归属仍先）。历史确认可在资源已取消/组终态后重放，但当前数据按权限独立读取。首版不沿用收藏24h回执，也不擅自设置永久保留；批准清理期限和请求有效期前不自动清理。即使将来清理，也必须保证旧命令不能重新生效（版本栅栏和正式事件唯一键；start依原userVersion且不能对无变更空结果无限重放，需另定过期键策略）。

### 9.2 核对接口与状态

GET /requests/{requestId}在当前用户范围查询：
- 有匹配回执：200 {"status":"CONFIRMED","confirmation":{...}}；不返回历史答案/完整响应。
- 无回执且读取可靠：200 {"status":"NOT_FOUND_YET"}；仅说明查询时未观察到已提交记录，**不是已回滚或不会再提交**。
- 查询失败：503，仍UNKNOWN；其他用户的key不透露存在性。

前端对发出的写命令保存requestId、操作、目标及原规范body、账号身份和阶段；同一用户恢复用相同key及body。建议在sessionStorage保存最小未决命令描述（无释义、原句、token），仅一个用户每类组当前未决操作；账号切换时不得读取旧用户的展示状态。sessionStorage不是安全凭据或服务端权威。若存储被清理，GET组/题及事件确认恢复真实当前状态；无法证明原命令的结果时明确提示，reopen需原子栅栏。无网络连续答题或事后批量同步。

~~~mermaid
flowchart TD
    A[提交超时 断网或响应解析失败] --> B[保存原命令身份 禁止推进]
    B --> C[核对原requestId]
    C --> D{观察到回执}
    D -->|是| E[确认旧事件 读取最新状态]
    D -->|否或未知| F[同key同内容安全重试]
    F --> G{服务器确认}
    G -->|成功| E
    G -->|明确拒绝| H[核对组及资格]
    G -->|仍未知| I[保留未决 可退出]
    H --> J[仅允许合法重试或原子重开]
~~~

HTTP超时、AbortError、通用503/500、代理错误、成功响应解码失败均可能已commit；不能在前端catch中恢复作答资格。已明确事务回滚可使用原key重试；若收到业务冲突，也优先核对原回执及事件。区别：当前submit已确认但下一题失败，页面必须显示“上一题已保存，下一题加载失败”，只重试select/publish。

## 10. 并发控制、锁顺序和读写事务

### 10.1 推荐统一顺序

使用同一MySQL、同一DataSource及事务管理器。现有默认READ_COMMITTED写事务保留；显式锁定读取得最新已提交值。新增用户级review_user_state协调行，避免多个同用户复习/收藏写入穿插。考虑现有身份/设置锁及FK隐式锁，本轮推荐所有涉及复习的写路径先共享锁定app_user，再取得review_user_state排他锁，顺序固定：

| 顺序 | 资源 | 方式及说明 |
| --- | --- | --- |
| 0 | app_user | SELECT ... FOR SHARE，验证ACTIVE及principal.authVersion；候选共享账号闸门，避免密码/禁用写入竞争及FK逆序 |
| 1 | review_user_state | 幂等初始化，再SELECT FOR UPDATE；不持book/favorite锁后补取 |
| 2 | 历史回执 | 同用户锁下普通/锁定核对；已确认直接结束，不锁当前题 |
| 3 | book（仅收藏写入需要） | 现有lockOwned；先于favorite，复习本身不锁原书 |
| 4 | dictionary_active（需要材料的命令） | SELECT ... FOR SHARE；核对slot=1、dataset/version；若需锁dataset则active之后 |
| 5 | favorite及profile | 按稳定UUID顺序锁定/复检；新收藏按原lemma唯一键访问；材料来源读仅短查询 |
| 6 | task、plan | 按favorite/task稳定顺序锁定或读取+CAS |
| 7 | group、member、exercise | 按groupId、memberId/exerciseId稳定顺序；同用户协调锁已经排除了写竞争 |
| 8 | event、receipt、版本 | 插入正式事实、必要FK核对，最后更新协调版本；同事务结束 |

此表是新协议的目标顺序，不是声称现有所有代码已遵守；单用户协调行避免同用户组/任务环路，但FK、索引间隙锁与身份/词典/书籍其他事务仍须真实并发验证。写入review_user_state本身不再升级app_user共享锁；普通settings仍app_user独占→settings，不调用review；账号禁用/密码变更可在app_user独占后更新，禁止在持review锁后升级用户锁。认证过滤器只做请求前校验，不足以替代写事务中的再核对。会话退出阻止新请求及UI使用，已进入合法事务的请求可先完成；不通过浏览器取消HTTP推断服务端回滚。

词典activate实际active排他→dataset排他，新复习材料确认采用active共享→必要dataset共享，与激活顺序相同；无需对所有entry/sense逐行加锁，READY数据应不可变。确认事件在激活前或后有明确先后，旧代次未提交资格不能在新代次确认。收藏保存现状先book→favorite，接入复习后必须先app_user共享→协调→book；如需要核对活动代次也按上述顺序；重复收藏旧回执只读重放不产生学习写入。书籍删除锁book、更新progress/import任务，不进入复习协调，因为V10例句独立；未来若改变书籍删除语义必须重新审查。翻译远程调用、词典批量导入、音频、文件IO不进入协调事务。历史清理、账号删除、词典迁移批量清收藏在首版未启用，若增加必须遵守同顺序或维护窗口。

### 10.2 Spring落地

推荐应用服务使用现有TransactionTemplate的显式事务边界（或者独立代理Bean的@Transactional，避免同类方法调用失效）。prepare/select/publish使用外层非事务编排调用短事务Bean；正式submit只在一个写事务中更新。纯算法异常必须传播触发回滚，不在捕获后返回成功；未知commit异常交回恢复协议。CAS/条件UPDATE受影响行数不符抛冲突并回滚；唯一键冲突在事务结束后重新读取，不在部分写入事务内吞掉异常继续。对明确回滚的瞬态锁错误，初始最多2次额外尝试、短随机退避（事务外），每次同key重新校验和采样；非确定提交结果先查原回执。此次数为技术默认，不自动重试翻译或用户失败。

锁定读只在短事务用，禁止网络、索引构建、长时间排序/用户等待；用真实MySQL观察锁顺序、锁等待、死锁日志和事务时长。首页独立只读一致快照，正式结果后读取不共享写事务。对未提交反馈的完整答案读取，可先事务外准备，再在写事务重检数据来源；返回反馈DTO必须属于已确认的合法实例。已确认回执的current在提交后单独读，失败不回滚历史。

### 10.3 收藏取消与提交竞态

收藏新建及取消调用小型同步ReviewFavoriteLifecycle接口，共用调用方事务；不是异步监听器。新建仅真实createdWord时INSERT profile。取消按06顺序停计划、取消OPEN、作废所有live题、处理所有活动组（含DONE）、固定必要终态、墓碑及删除收藏/例句/原回执标记。账户/收藏归属必须核实。原删除API仍204，客户端若结果未知按原favoriteId核对，不影响重新收藏的新UUID。

| 首先取得并成功确认的事务 | 后续结果 |
| --- | --- |
| submit | 正式event/完成/长期更新保留；随后取消停未来计划，已终态不改 |
| cancel | 旧题/任务资格失效；迟到新submit拒绝，不能写event或计划 |
| correct | 旧answerRevision的submit拒绝 |
| submit（在correct之前） | 历史正式结果固定，correct不得撤回 |
| reopen | 旧attempt的submit被栅栏拒绝 |
| submit（在reopen之前） | 不重开已正式题，恢复真实最新状态 |
| activate词典 | 旧资料未提交资格不可确认；按04作废/阻断 |
| submit先于activate | 原有效正式事件保留，不重判历史 |

两端先点击的时刻不决定数据库顺序。上述序列以成功事务为准；先锁后回滚不产生正式事实。

## 11. 时间边界的最终工程候选（需评审批准）

需求已确认当地04:00为学习日起点，精确到期与学习日独立。关键问题是实际MySQL commit瞬间在同一事务内无法提前可靠获得；不能通过afterCommit再另事务补写FSRS/日期，否则会存在完成但没有计划的中间状态。也不能声称应用Clock读数等于物理提交时间。

推荐将“服务端确认的有效发生时间”定义为：**取得必要锁、核对回执/资格/材料、准备可靠后，在短事务内正式状态变更之前采样一次acceptedAt（UTC毫秒）；只有该事务成功commit才成为正式事件时间。** 非最终练习同样保存该时刻，INITIAL及旧词O1成功的observedAt=acceptedAt；O1失败时冻结它，O3完成保留原observedAt并使用本次acceptedAt作为completedAt。学习日按05的IANA ZoneId及04:00边界从completedAt求得，保存当时zone/date。失败未生效不固定时间，重新实际成功的事务重新采样；已确认重放保持原值。锁等待发生在采样之前，下一题准备发生在提交之后。不得从客户端传时间或人为加毫秒掩盖时钟倒退。

| 例（同一用户当地时区） | 推荐有效时间口径 | 说明 |
| --- | --- | --- |
| 03:59点击，等待协调锁至04:00:01，随后采样并成功 | 新学习日 | 不用点击时间 |
| 03:59:59.900采样，04:00:00.100物理commit成功 | 前一学习日 | 与严格物理commit归属不同；必须明确批准 |
| 03:59成功确认，04:00:03收到响应 | 前一学习日 | 不用响应时刻 |
| 03:59尝试回滚，04:05重试成功采样 | 新学习日 | 未生效时间不保存 |
| 03:59已确认，04:05重放 | 原学习日 | 不重复计数 |

这不是把尚未提交的事件提前展示成功：响应仍必须等待事务commit。此候选在工程上统一原子模型与统计，但若需求坚持以物理commit时刻为严格分界，第二行不满足该解释；应在整体需求/技术评审中显式批准逻辑有效时间，或者重新设计严格提交时间及原子性方案。**在批准前不进入该部分正式实现冻结，不把该差异藏在代码中。** 首版建议采用逻辑有效时间并缩短事务；不以人为提前/延后时间或04:00停止服务规避。

时区使用05建议的持久IANA ZoneId、边界Instant比较及DST gap向后平移/overlap较早offset；切换时区只影响未来归属。实际到期用Instant与Duration.ofHours(24)，不受本地午夜、04:00或DST影响。候选策略D-09及zone来源仍待批准。

## 12. 错误、恢复提示及前端控制器

### 12.1 错误契约

沿用现有ProblemDetail code/title/status/requestId/retryable（不把retryable当作事务是否生效）。建议业务码均大写下划线，与前端现有校验兼容。

| HTTP / code | 意义 | 前端 |
| --- | --- | --- |
| 400 INVALID_REQUEST | 结构/字段不合法 | 不推进，修正请求 |
| 401 SESSION_EXPIRED / UNAUTHORIZED | 会话失效 | 清当前UI、停止音频/翻译，重新登录后核对 |
| 403 CSRF_MISSING / CSRF_INVALID | CSRF失败 | 现有流程刷新token，原命令安全重试 |
| 404 REVIEW_RESOURCE_NOT_FOUND | 不存在或无权访问 | 不透露他人资源，返回权威入口 |
| 409 IDEMPOTENCY_KEY_REUSED | 同key异内容 | 不改原结果，停止自动重试 |
| 409 REVIEW_STATE_STALE | 版本/资格/组状态已变化 | 查询权威组，禁止本地回滚 |
| 409 EXERCISE_ALREADY_CONFIRMED | 本题已有正式事件 | 核对历史确认及最新状态 |
| 409 REVIEW_SCAN_EXPIRED | 续扫上下文失效 | 核对原start，再重新扫描 |
| 409 REVIEW_ZONE_REQUIRED | 未建立有效学习时区 | 确认时区后继续，不推进 |
| 409 REVIEW_MATERIAL_CHANGED | 未提交题面资料代次失效 | 走合法作废/重入，非学习错误 |
| 503 REVIEW_PREPARATION_UNAVAILABLE | 索引/材料临时故障 | 重试当前准备，非BLOCKED |
| 503 REVIEW_RECONCILE_REQUIRED / SYSTEM_NOT_READY | 状态/提交未能可靠核对 | 原key核对/安全重试，允许退出 |
| 500 INTERNAL_ERROR / 网络/解码错误 | 未知事务结果 | 原key核对，不假定回滚 |

确认单词级阻断、固定部分结算、可靠空状态属于正常业务状态，而不是将所有异常映射成500；只有已保存的真实分类才返回BLOCKED/终态。错误不返回堆栈、原句、词典内部正确答案或他人身份。对已确认事件current不可读不改confirmation；若完整HTTP响应丢失使用回执恢复。

### 12.2 前端状态组织

在features/review建立reviewApi、严格decode DTO、ReviewController及独立audio/translation辅助控制器；复用lib/http.ts，不在组件直接写业务状态。状态区分LOADING_HOME、LOADING_GROUP、PREPARING、QUESTION、FEEDBACK、SUBMITTING、CONFIRM_UNKNOWN、SAVED_NEXT_LOADING、TERMINAL、RETRY_REQUIRED。已确认进度只来自服务端current/GET；不在点“认识”或“下一词”时乐观加C/P。揭晓期间禁重复点击但保留原key；记错了更新answerRevision后才能提交；UNKNOWN禁发新submit和新题。前端点击防抖不是幂等保障。

账号epoch变化时清可见题面、abort旧读、停止播放及翻译，忽略旧写响应的展示；Abort不能撤销服务器事务。每个异步回调绑定accountEpoch、groupId、exerciseId、attemptRevision（反馈再绑定answerRevision或当前合法反馈）；只接受匹配当前页面和查询序列的结果。原确认处理与latest快照分别维护，不能用旧确认覆盖新状态。路由 /review、/review/new、/review/due 为UX候选，实际RouteGuard与safeReturnTo明确白名单，直接URL不自动建组。

发音复用现有收藏pronunciations与词典audio认证接口，en-GB优先、真实口音标记；每个新exerciseId自动尝试一次（默认true），恢复同实例/揭晓/纠错不重复播。可在同账号会话记录最近已尝试实例，浏览器拒播仍可手动；不承诺跨设备全局一次播放。离题停止旧音频。翻译仅反馈页提供已有例句FAVORITE_EXAMPLE动作，沿用现有权限/缓存/请求key，缺译文才主动调用；不自动写收藏，不阻塞正式提交。晚到翻译需核对当前题与例句；已有收藏/翻译公共接口不属于防作弊边界，复习页面不得提前调用或展示答案。首版不追求阻止用户主动离开应用查词。

## 13. 端到端验收和实现门槛

以下为设计验证用例，不是已执行测试。与前阶段验收合并，不需要为每个表字段单独建立低价值测试。

| ID | 必要场景 |
| --- | --- |
| API01 | 认证、CSRF、白名单、账号隔离、严格DTO/版本/UUID/no-store |
| API02 | 首页一致快照、缺计划/未知、到期/04:00刷新、无假零 |
| API03 | 双窗口同类start唯一；不同类型可并存；旧start迟到不造下一组 |
| API04 | 有界扫描越过200确认阻断、token丢失/版本变化、无候选与未知区分 |
| API05 | select后重启、双publish、迟到草稿、词典切换、坏题重入不增P |
| API06 | 三题型题前无泄露；服务端判分、看答案、记错了、同key异body |
| API07 | pause/resume原题同选项；reopen原子栅栏，旧submit两种竞争顺序 |
| API08 | submit回滚、commit后丢响应、下一题失败；正式event/计划/组/回执仅一次 |
| API09 | 不同key同题、旧已确认请求晚于后续题、同key跨操作冲突 |
| API10 | 取消与提交竞争、已完成成员仍在另一活动组、历史固定、新UUID隔离 |
| API11 | 词典激活与提交竞争、账号authVersion变更及锁顺序，真实MySQL并发 |
| API12 | 暂缓/恢复/部分/系统异常/失效四种终态；未知不能结算 |
| API13 | 时间采样前锁等待、物理commit跨界、失败重试、响应晚到；按批准口径验证 |
| API14 | 时区变更及DST、精确到期前1ms/等于、跨日Again保留首评 |
| API15 | 网络超时/Abort/解码失败/刷新，回执缺失不等于未提交 |
| API16 | 自动发音默认开、同实例不重复、翻译晚到与账号切换、辅助失败不阻塞 |
| API17 | 真实MySQL DDL及FK/生成列、事务传播、死锁明确回滚重试、真实应用启动 |
| API18 | 原始读写接口回归：阅读、收藏、删除书、设置、翻译不因复习改动退化 |

## 14. 技术决策与剩余门槛

本轮推荐确定：GET纯读、内部select/publish双命令、反馈与正式提交分离、UUID原请求回执、BIGINT wire字符串、版本粒度、reopen原子栅栏、账号共享锁在用户协调锁之前、词典active共享锁、首页一致快照、独立自动发音默认开启。短期扫描token容量/TTL、每批预算和有限重试为初始技术默认，需实际验证；不依赖token保证权威一致性。实际SQL锁顺序及死锁验证尚未执行；严格物理commit与逻辑acceptedAt的差异、FSRS精确候选策略、学习时区和历史清理政策仍需明确批准。DDL草案只同步修正已确认自动发音默认值，未运行迁移或正式应用测试。

下一阶段08实施计划与开发任务拆分：以01～07契约建立可独立验证的小批次，先完成整体设计收口及MySQL/事务高风险验证，再按依赖实施持久化与生命周期、任务/组、材料、FSRS/正式事件、API及前端集成。不得直接把所有未决候选当生产要求交给Agent自由决定。
