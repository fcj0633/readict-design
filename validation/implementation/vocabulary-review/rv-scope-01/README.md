# RV-SCOPE-01 新词来源选择验收

2026-12-17 · [需求 CR-0010](../../../../docs/requirements/changes/CR-0010-按来源书籍学习新词.md) · [实施契约](../../../../docs/technical/implementation/vocabulary-review/RV-SCOPE-01.md)

后续部署见 [本机开发库 V15 启用与恢复记录](2026-12-17-dev/README.md)。以下为切换前的隔离验收。

应用基线 66a4c8f，交付提交 [7c9f337](https://github.com/fcj0633/readict-app/commit/7c9f337fec3a8c7db7fb13a240819bad50f8e6c0)。开发数据库和对外提供的静态构建均未切换。本次只验收增量功能，不重复进行 FSRS 或 A1 实验。

## 数据库和后端

- 仅连接本机 MySQL 8.0.44 的 readict_test。迁移前无复习组。V13 校验值 1333881720、V14 校验值 1609539489 保持不变。V15 新增 initial_source_keys，校验值 600557175。Flyway 后续检查无待执行迁移。
- ReviewCommandTest 2 项，FoundationIT 8 项，ReviewGroupIT 5 项通过。合成数据包含排在前面的 51 个无来源词、中文书名、一个共有词和范围外的到期旧词。验证多选去重、短组不补词、跨账号无来源泄露、暂停时拒换范围、相同键重排重放、不同内容冲突及旧词禁用来源参数。
- ReviewExerciseIT 的 reviewApiCompletesNewAndBothOldPathsWithRecoverableFeedbackAndHistory 首次未指定词典包而跳过，提供已验证的 OALD10 包后单独执行 1 项通过。使用真实 HTTP 和测试词典数据核对指定来源的 N2 原句及反馈优先于更早的其他来源例句，暂停恢复、首次完成、到期前 1 ms、等时到期、旧词认识及遗忘强化、取消后历史访问。
- 基础用例与组用例使用 mysql-it，限定 FoundationIT、ReviewGroupIT。接口用例额外传入 -Doald10.bundle 指向本机已验证词典包。所有合成账号和组按测试身份清理。

## 浏览器

使用 Edge 无头浏览器，1280 × 800 和 390 × 844。通过临时测试夹具将隔离构建资源提供给浏览器，业务接口使用真实 Spring Boot 随机端口、已登录的测试会话和 MySQL。使用合成标题、收藏和测试时钟。无业务响应模拟。测试账号先正式完成 Jane Eyre 的单词，时钟推进至该计划实际到期时刻。

| 操作 | 验证结果 |
| --- | --- |
| 全部来源 | 4 个待学新词 |
| 搜索、选择 1984 与 Animal Farm，再刷新 | 每本各有 2 词，交集 1 词，合计 3 词 |
| 只选择 Animal Farm | 2 个待学新词，仍有 1 个到期旧词 |
| 新词建组、退出、刷新、继续 | 未结束组锁定选书，恢复同一题 |
| 暂停新词，开始旧词复习 | 出现未选择的 Jane Eyre 来源的到期词 fragile |

前端 lint、104 项测试、TypeScript 和隔离目录构建通过。保留原有大包体积告警。首次窄屏观察发现确认按钮挤占已选书籍数量，调整样式并回归。初次浏览器夹具缺少阅读设置，补齐合成设置后重跑。未在 iOS 12 实机、个人开发库或校园网入口执行本次验收。

一次追加窄屏导航检查时，另一个 Maven 编译任务与测试共用 target 目录，准备测试数据的 publish 返回过一次 500。原响应未含异常类型，无法从该次日志确定根因。隔离编译和运行、增加测试异常记录后重跑完整流程通过，未再次出现 500。若在独立运行中复现，需保留请求号和服务端异常。末次确认测试账号与复习组无遗留。

## 截图

[桌面首页](home.png) · [桌面多选](picker.png) · [窄屏选择](mobile.png) · [单本与全局到期](single.png) · [暂停恢复入口](paused.png)

不入库真实词典题面、私人书籍、令牌或浏览器会话。
