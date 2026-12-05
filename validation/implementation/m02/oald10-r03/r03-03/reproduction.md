# R03-03 复现

## 常规检查

- frontend：`npm test`、`npm run build`、`npm run lint`。
- backend：`mvn test`；不会连接数据库或调用真实模型。
- tools/dictionary-import：`node --test test/audio/audio.test.mjs`，必须从工具目录运行，因为原有 CLI 测试以工具目录为工作目录。
- test 数据库：加载仅 test 的本机凭据，核对实际连接为 readict_test / readict_test_app，然后 `mvn -Pmysql-it verify`。默认不运行需显式资源参数的真实全量测试。

## 真实应用验收

工作目录为应用 backend。准备一个新的、忽略范围内的 work 目录；设置 `READICT_AUDIO_STORAGE_ROOT` 为 work 下原先不存在、末级名称为 readict_test 的目录。默认从新目录开始；恢复同一轮中断的验收时，必须显式提供与目录内所有权标记一致的 `oald10.media-owner`，否则拒绝复用。该标记只用于私有测试目录，不涉及词汇身份；书籍存储也必须属于 test。凭据与模型密钥只在进程环境中提供，不写入命令参数或仓库。已配置 Qwen 时，仅本次自编语料设置翻译 enabled / persist-results 为 true。

```powershell
mvn -Pmysql-it '-Dit.test=Oald10ApplicationIT' '-Doald10.application=true' `
  '-Doald10.work=<新的私有work绝对路径>' `
  '-Doald10.audio=<已转换完整音频包绝对路径>' `
  '-Doald10.browser=<应用仓库>/frontend/e2e/oald10.mjs' `
  '-Doald10.playwright=<本机Playwright>/index.mjs' verify
```

该测试固定核对 R03-01/R03-02 已冻结的数据集 ID 与 contentHash，不重新构建。测试资源中的自编 XHTML/OPF 自动生成私有 EPUB。真实上传、登录、读取、查词、收藏与取消均通过业务 HTTP；浏览器使用独立 15173 端口，后端使用随机端口，未改变正式 Vite 配置。端口被占用会失败，不停止其他进程。

输出 runtime.json、http-session.json、完整响应与日志包含本机会话或释义，仅保存在忽略目录。可提交摘要须移除账号、会话、正文、完整释义、媒体及凭据。AI 自动验证不代表人工听感或人工释义验收。

HTTP 测量通过同一个测试进程访问 Provider 现有内部 clearCache，不增加生产 HTTP 入口。清空词典应用缓存后发起真实 HTTP；音频、数据库缓冲池与其他缓存单独披露。暖缓存至少五轮，性能不包含媒体下载、翻译外呼或页面渲染。其结果不与 R03-02 Provider 内部耗时混用。

finally 在同一事务内先检查两个活动指针的版本和目标，只有仍由本次持有时才 CAS 恢复，版本递增。随后精确删除本次账号、业务记录、音频数据集与独立目录；保留原 OALD10 READY、原包、预存文件和无关数据。外部修改会阻断恢复和清理，必须按日志核查，禁止覆盖外部状态。

原 R03-02 全量查询回归继续使用 Oald10DatabaseIT，传入 `oald10.bundle`、`oald10.corpus`、`oald10.samples` 与 `oald10.database.report`，不设置 application 开关；两类需要临时活动指针的测试不可并行运行。


本轮曾另起补充验证服务；Windows 的 Oracle Java 启动器可能产生真正 JDK 子进程，关闭时应核对测试端口的 OwningProcess 和完整命令行，而不是只终止启动器父PID。不得让不同私有书籍目录的多个导入消费者同时操作同一 test 库。本轮已停止该子进程并重跑完整套件，结果通过。
