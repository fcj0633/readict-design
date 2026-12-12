# 架构与模块设计

- [单词复习模块](vocabulary-review/README.md) 包含概要与 02–07 详细技术设计。[08 实施计划](vocabulary-review/08-implementation-plan.md) 连接设计依据、剩余门槛和 [正式开发任务](../implementation/vocabulary-review/README.md)。

存放整体架构、阅读内核、接口与数据、认证和部署等技术设计。

- [Readict V1.1 系统技术设计文档](Readict-V1.1-系统技术设计.md)：面向正式开发的完整设计草案，以 PRD V1.1 为唯一功能基线，集中定义架构、核心模块、数据库、API 和验收门槛。未决项尚未完成验证，不代表正式功能已实现。
- [模块化开发计划](../implementation/Readict-V1.1-模块化开发计划.md)：按 2026-11-19 修订后的需求和选型安排任务，本机 MySQL 开发验收，音频材料已提供、样本技术验证通过，新增A02独立安排，人工试听未确认。
- [M00 独立执行文档](../implementation/M00-工程基础与本机环境执行文档.md)：按 MyBatis-Plus＋XML 持久层方案逐步建立与验证正式工程基础，不代表 M00 已实施。

- [M01 独立执行文档](../implementation/M01-用户认证与个人设置执行文档.md)：认证／CSRF、V2～V4、偏好、验证码及密码恢复，区分本地模拟与真实通道完成状态。

- [M02 词典底座独立文档](../implementation/M02-COL词典数据底座技术设计与执行文档.md)：COL结构提取、词形证据、数据契约、V5、导入恢复／激活及Provider，供正式开发使用。

使用 [技术设计模板](../../../templates/technical-design.md)，按主题命名，例如“阅读内核适配设计.md”。每份设计关联需求基线、已有验证、待验证项与相关 ADR。草案和已确认方案应明确区分。

- [A02 独立执行文档](../implementation/A02-本地发音库处理与播放接入执行文档.md)：发音处理、独立存储、鉴权接口、卡片播放；详细工程契约与独立验收，不倒改M02。
