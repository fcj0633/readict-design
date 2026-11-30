# M07 应用到本机开发环境

日期：2026-11-30（Asia/Shanghai）。授权依据：用户在正式M07实现交付后明确要求“应用到开发环境”。本轮将已验证的M07应用于本机readict_dev；译文持久化仍关闭，不扩大此前仅测试语料的快照授权。

- 功能输入提交：readict-app `39e63da5eebc02731ffd77f1ab6f6554751ca0da`；M07代码未改。本轮提交只更新运行事实与本报告，原[本机MVP验证](../2026-11-30/README.md)保留当时的测试库限定与原始证据。
- 迁移前核对实际数据库readict_dev、应用用户readict_dev_app，V1～V10全部成功；原数据1个账号、4本书、10个收藏。使用single-transaction、hex-blob私有备份，保存在应用忽略目录 `.local/backups/m07-20261130/readict_dev-before-v11.sql`，不提交SQL或任何用户数据。
- 当前源码重新打包后，以dev profile启动，由Flyway校验11个迁移，仅执行V11两张翻译表；日志确认成功迁移到V11。没有修改历史迁移、clean或删除重建数据库，未改生产/测试环境。
- 迁移后仍为1个账号、4本书、10个收藏；翻译缓存与回执均0行。校验状态见[verification.json](verification.json)。本轮没有新增供应商调用、上传书籍或修改既有收藏。
- 本机忽略文件 `.local/Load-LocalEnvironment.ps1` 为dev持久设置target11、翻译enabled=true、persist-results=false；切换test时显式关闭翻译及持久化。仓库通用dev默认target10保持不变，其他机器不自动迁移；密钥只使用既有环境变量，不输出值。
- 后端8080、前端5173已隐藏启动并保留运行；前端代理8080。后端就绪检查/system status及前端HTML/代理status全部HTTP200，状态UP。后端私有运行包与日志位于 `.local/runtime/`，不提交；启动时有效Java进程PID21112，Vite PID33020（仅记录当时状态）。
- 本轮是部署与就绪验证，不重复先前5次真实翻译、模型选型或MySQL IT。正式界面按原交互主动点击翻译；首次使用仍显示外发说明，译文持久缓存/收藏译文快照未在dev开启。

访问：前端 http://127.0.0.1:5173 ，后端 http://127.0.0.1:8080 。后续手动启动继续先加载本机dev环境脚本，再在backend运行原Maven命令；另一终端在frontend启动开发服务。已有服务运行时无需重复启动。

输出提交见本轮Git历史；没有提交本机配置、备份、用户数据或凭据，设计仓库原有未提交修改保留。
