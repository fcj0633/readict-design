# R03-01 复现

先按应用仓库 `tools/oald10-import/README.md` 创建独立环境并安装固定依赖。输入目录显式传入；不得把本机绝对路径提交。所有build输出目录及诊断文件必须尚不存在，不覆盖旧证据。

依次运行 inventory、两次build、validate、inspect、verify-morphology、evaluate。源指纹必须为 input-manifest.json 的sourceHash。evaluate另提供真实source、历史frequency-freeze、冻结quality-freeze及新的本机输出目录；完整中文仅写本机。

在backend目录运行 README 的Java校验命令。两包同时核验可额外传 `-Doald10.bundle.second=../tools/oald10-import/.local/package-07`；使用test profile的mvn verify进行常规回归，不加mysql-it，不加载本机开发库环境，不运行import/activate命令。

两次包比较五个文件的大小和SHA256，包含manifest。哈希、UUID、源定位、POS、义项边界和证据约束失败均不能作为技术通过。仅修改构建规则时须提升相应版本，旧开发包不得冒充最终发布包。

AI审核无法靠重跑程序自动复现。公共参考答案、逐项结论、定位、中文摘要与本机候选文件摘要用于重建；换源、规则或审核视图后须重新检查，不能机械继承质量结论。源定位重放只是内容一致性验证。

未执行生产导入、浏览器、音频试听、HTTP性能或切换清理；不提供未实测的数据库成功命令。本机生成的包和完整审核证据仍在忽略目录。
