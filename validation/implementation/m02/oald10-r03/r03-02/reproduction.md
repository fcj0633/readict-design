# R03-02 复现

在应用仓库 backend 目录执行。使用已有正式 OALD10 包，核对 datasetId/contentHash 与 input-manifest.json；缺包时按 R03-01 复现，不使用旧开发包。所有包、完整结果及日志留在忽略目录。不要启动 dev 配置或运行任何收藏/词典删除。

## 环境和命令

Java 21、Maven、本机 MySQL 8.0；通过本机秘密配置加载 readict_test_app / readict_test_migrate 的独立密码，不提交凭据。URL、用户、Flyway clean-disabled 与实际数据库身份先由现有 guard 和测试检查；只允许 readict_test，禁止 clean/删除重建库。test 执行 V12，dev 保持其原迁移版本。

```powershell
mvn test
mvn -Pmysql-it verify
```

普通测试不连接数据库；第二条为实际 MySQL 回归。完整私有包检查额外显式提供参数：

```powershell
mvn -Pmysql-it `
  '-Doald10.bundle=<完整包目录>' `
  '-Doald10.corpus=<R03-01 evaluation-release/corpus-results.json>' `
  '-Doald10.database.report=<新的本机报告文件>' `
  '-Doald10.production.report=<新的本机校验报告文件>' verify
```

corpus-results 的 query/occurrences/band 及顺序必须逐项等于历史 frequency-freeze.json 的 key/count/band；本轮已核对并记录在 corpus-reuse-check.json。300 项参考默认来自 tools/oald10-import/fixtures/quality-freeze.json，可用 oald10.samples 显式指定同一冻结文件。它们是开发探针，不是新盲测。

完整 IT 冻结包后导入，逐条比较三表的 metadata 与独立标量列，复查 manifest，临时 CAS 激活，执行样例/8485/300 查询和五轮性能测量。结束后 CAS 恢复原 test 活动指针，版本单调递增，保留真实 READY 数据集；如有外部活动版本变化，停止恢复和清理并报错。重复运行会走 READY 幂等分支；首次新导入时间独立保留，不拿重复运行时间代替。

从不含 Python 工程的工作目录执行绝对路径 JAR：

```powershell
java -jar <dictionary-tool.jar> validate --bundle <完整包目录>
```

JAR 验证不启动 Spring/数据库/Python。import/inspect/activate 示例见应用根 README；激活必须读取当前 activeVersion，不照抄证据中的旧版本。query 的 words 文件最多 1000 行，完整语料由显式 full IT 评估。

## 结果解释

性能为本机真实 Java Provider/MySQL，冷指清空应用缓存；没有清空 InnoDB 缓冲池。暖缓存仍读取活动指针，不能按纯内存函数解释。测试集较小、集成环境非独占，不等同生产 HTTP 延迟或容量验收。

同目录 JSON 仅含摘要、计数、ID、查询词和结论；完整释义、正文和故障日志不提交。AI 未重新进行语义盲审，不声称人工验收。第三本 EPUB 的既有 EPUB_INVALID_XHTML 保留。
