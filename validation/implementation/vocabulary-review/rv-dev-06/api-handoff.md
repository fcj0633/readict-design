# RV-DEV-07 复习 API 接入契约

使用 `/api/v1/review`。会话、CSRF、`application/problem+json` 和 `no-store` 沿用应用现有规则。写请求带 UUID `Idempotency-Key` 和 JSON 请求体；`X-Request-Id` 是本次 HTTP 的诊断编号。公开修订号、P、E、groupSeq 用规范十进制字符串。UUID 可用标准大写输入，回包和指纹规范化为小写。身份取登录会话。

| 方法与相对路径 | 请求体及结果 |
| --- | --- |
| GET `/home` | 首页一致快照。两类 `pending/blocked/unchecked/completedToday/activeGroup`，`anomalies.unknownDue/identity`，`countsStatus`、偏好、`userVersion/serverNow/learningDate`。未知数字可为 null。已知待办与另外报告的未知到期可共存。 |
| GET `/preferences` | `autoAudio/zoneId/userVersion/serverNow/learningDate`。未配置学习时区时 zoneId 和 learningDate 为 null。 |
| PUT `/preferences` | `expectedUserVersion,autoAudio,zoneId`。确认后的 current 为偏好快照。 |
| POST `/groups/start` | `kind` 取 INITIAL 或 DUE，另有 `expectedUserVersion` 和可选 `scanToken`。需续扫时 `confirmation:null,result:SCAN_MORE,nextAction:CONTINUE_SCAN,scanToken`，继续使用原 UUID 和原业务参数。 |
| GET `/groups/{groupId}` | 组的一致快照，含组种类、状态、groupRevision、进度、slot、exercise、settlement、nextAction。 |
| POST `/groups/{groupId}/pause`、`/resume`、`/retry`、`/select` | `expectedGroupRevision`。暂停及恢复保留合法题和暂定结果。重试核验可确认作废的题或阻断成员。 |
| POST `/groups/{groupId}/publish` | `slotRevision`。保留已有合法题；普通准备失败保留占用。 |
| POST `/exercises/{exerciseId}/reveal` | `slotRevision,attemptRevision,action`。SELECT_OPTION 另须带本题 optionId，其他动作省略该字段或明确 null。动作包括 SHOW_ANSWER、KNOW、DONT_KNOW。 |
| POST `/exercises/{exerciseId}/correct`、`/reopen`、`/submit` | `slotRevision,attemptRevision,answerRevision`。纠错增加 answerRevision，显式重开增加 attemptRevision 并将 answerRevision 归零，submit 正式确认。 |
| GET `/requests/{requestId}` | `status:CONFIRMED,confirmation:{…}` 或 `status:NOT_FOUND_YET,confirmation:null`。读取不可用返回 503。 |

组的 `status` 为 ACTIVE、PAUSED、TERMINAL。当前占用状态为 EMPTY、PREPARING、PUBLISHED。按 `nextAction` 进入 SELECT、PUBLISH、REVEAL、SUBMIT、RESUME、NEED_RECONCILE 或 SETTLEMENT。终态的 `slot/exercise` 为 null。暂缓数 B 无法可靠确认时为 null，`progress.unknown` 标出尚未核验的成员，P/E 和已正式确认的 C 可继续显示。

题前 DTO 提供题型、阶段、题和所属收藏 UUID、版本及对应白名单材料。四选一提供 `options[].id/text`；语境只提供一个英文原句、目标词及 UTF-16 高亮范围，题前 context 字段使用 `start/end`；自主回忆与降级题由题型字段区分。收藏 UUID 用于调用已授权的收藏发音，不出现在历史确认材料字段中。题前按公开服务端字段渲染，语境题可从 `context.surface` 得到展示词形。已有复习页应在揭晓后才显示翻译操作。

有效题进入 REVEALED 后，GET 组可恢复原反馈、暂定结果、完整可读义项组、最多三条授权例句和版本。例句给出 `exampleId/wordStart/wordEnd` 与可选的 `bookTitle/translation`，可与 `favoriteId` 组成既有 `FAVORITE_EXAMPLE` 引用。已有译文包含 `text/provider/translatedAt`。失效题的 exercise 为空，按组的 nextAction 核对。通过的回忆题由 `canCorrect` 指示可纠错。

固定结算包含 `outcome/endedAt/progress/members`。各成员给出 taskId、原位置和 DONE、BLOCKED、REMOVED；当前仍能授权读取时才附 headword 与简略 sense。有效规模为 N−R。首页的 activeGroup 提供组 UUID、状态及版本，当前组进度可通过 GET 组读取。取消后的成员历史与固定进度保留，当前词头或释义可为 null，按占位及状态显示。终态类型为 COMPLETE、PARTIAL、SYSTEM_BLOCKED、INVALID。

## 恢复顺序

- 成功写响应含 `confirmation/replayed/current/currentUnavailable`。原确认以最小安全字段保存。current 是写事务结束后独立读取的最新合法视图，可以晚于该确认，也可能为 null。确认成功后即使 currentUnavailable 为 true，也以确认和 GET 核对，下一题单独 select/publish。
- 网络、响应解码失败或一般 500/503 保留原 UUID、业务参数及页面版本。先查 requests，再以同键原内容安全重试。NOT_FOUND_YET 只说明查询当时未见回执。服务端成功显式重开才会清除旧作答资格。
- 迟到原键重放返回原确认。相同键改内容为 IDEMPOTENCY_KEY_REUSED。不同请求键提交已确认题返回 EXERCISE_ALREADY_CONFIRMED，按原键或 GET 组核对，不能继续以新键提交同题。
- 词典换代、收藏取消或别处推进时重新读组。REVIEW_MATERIAL_CHANGED 与 REVIEW_STATE_STALE 后按组快照恢复。要确认本次提交是否生效仍优先核对原键。已确认但下一题准备失败时只重试后续命令。

| HTTP 状态 | 代码与前端处理 |
| --- | --- |
| 400 | INVALID_REQUEST，修正参数。 |
| 401 | UNAUTHORIZED／SESSION_EXPIRED，清当前界面，登录后按原账号核对。 |
| 403 | CSRF_MISSING／CSRF_INVALID，沿用现有令牌刷新并使用原键。其他禁止路径使用应用既有错误。 |
| 404 | REVIEW_RESOURCE_NOT_FOUND，目标不存在或无权访问。 |
| 409 | IDEMPOTENCY_KEY_REUSED、EXERCISE_ALREADY_CONFIRMED、REVIEW_STATE_STALE、REVIEW_GROUP_PAUSED、REVIEW_SCAN_EXPIRED、REVIEW_ZONE_REQUIRED、REVIEW_MATERIAL_CHANGED，按各自状态同步。 |
| 503 | REVIEW_PREPARATION_UNAVAILABLE、REVIEW_RECONCILE_REQUIRED、REVIEW_SCAN_BUSY、SYSTEM_NOT_READY，准备可重试，写入未知仍按原键核对。 |
| 500 | INTERNAL_ERROR，按结果未知处理。 |

[真实响应样本](api-responses.json) 取自隔离库夹具及实际 HTTP 请求。部分 UUID 与时间来自各自独立场景。07 联调修正四选一和自主回忆的题前 headword／ipa 投影，当时的 06 样本继续保留。[07 验收](../rv-dev-07/README.md)
