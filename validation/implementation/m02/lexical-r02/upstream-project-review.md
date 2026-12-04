# 上游项目源码研究

研究针对实际检出的源码与测试；不以 README 功能列表代替验证。源码快照与本地词典包的转换提交不能自动建立等同关系。

## OALD10-Yomitan-Converter

固定提交：`5f60aed80ede1bf5c09ee49eb341546b1f452b5b`；提交时间：`2026-08-23T22:54:20+08:00`。代码许可：AGPL-3.0。

`Extractor` 提取词条 IR，renderer 将义项写为 oald-sense / oald-sense-single；部分英文定义内联到编号头部，不能只抓 oald-eng。中译通过 oald-chn 或头部 lang=zh 保存。源码区分 official、贡献者及 ai，但输出把两位贡献者合并为“人工校译”，官方来源通常不加标记；因此包内无标记不能独立证明官方授权或译文身份。redirect 行使用负分及 [target, rule-chain]，本实验保留导航，不把任意跳转当词形。tests/test_converter.py 包含来源、渲染及包审计测试。现成包足以做最小适配，暂不需要重新解析 MDX；需要精确贡献者身份时应索取 IR，而不是从展示文字猜测。

证据：

- [main.py](https://github.com/shoujocyber/OALD10-Yomitan-Converter/blob/5f60aed80ede1bf5c09ee49eb341546b1f452b5b/main.py)；SHA256 `11e8266ecf7d5ff0f9294a414b468ef7b2a4d5b4f5739c49b6d7d463ea0d7ccc`。
- [tests/test_converter.py](https://github.com/shoujocyber/OALD10-Yomitan-Converter/blob/5f60aed80ede1bf5c09ee49eb341546b1f452b5b/tests/test_converter.py)；SHA256 `f0d55572c562f804071ab129af5dbd38eab8bd653813f75f41c81b3bf21e5045`。
- [tools/package_audit.py](https://github.com/shoujocyber/OALD10-Yomitan-Converter/blob/5f60aed80ede1bf5c09ee49eb341546b1f452b5b/tools/package_audit.py)；SHA256 `a2183ee37c14b78d72a4854cf49da11bd9ce830a972eeaca2ef962625fa459af`。

## LDOCE5pp-EnCn-for-Yomitan

固定提交：`4dbabcb210b128385519f8f34f2cbe8976c029f7`；提交时间：`2026-11-20T15:10:14+08:00`。代码许可：GPL-3.0。

renderer 保留 ld-entry、ld-pos、ld-sense、ld-sense-cross / merge、ld-def 和 ld-defcn；例句用 ld-ex / ld-excn。同一 Yomitan 行可以包含多个 ld-entry，词性要跟随最近 entry，嵌套 sense 不能重复吞并。词族面板中的链接不等于屈折关系；ld-infl-form 才是直接可用的形态证据之一。audit2_schema.py 两遍检查别名目标，audit4_structure.py 检查结构和别名遮蔽，regress_alignment.py 检查展示对齐而非语义正确。本地包仍有纯词形说明、仅英文及附加展示块，不能把非空节点全部算词义。

证据：

- [converter/ldoce2yomitan.py](https://github.com/zitons/LDOCE5pp-EnCn-for-Yomitan/blob/4dbabcb210b128385519f8f34f2cbe8976c029f7/converter/ldoce2yomitan.py)；SHA256 `7bebf3a5db256a3d84ec40c361c9118068d2275fa01a40e5fa58b01088e2fd1d`。
- [converter/audit2_schema.py](https://github.com/zitons/LDOCE5pp-EnCn-for-Yomitan/blob/4dbabcb210b128385519f8f34f2cbe8976c029f7/converter/audit2_schema.py)；SHA256 `1e809ab1ff88c2b3532ea1c01dc0e35a0daa1f156b729b0f4833c6267441eb08`。
- [converter/audit4_structure.py](https://github.com/zitons/LDOCE5pp-EnCn-for-Yomitan/blob/4dbabcb210b128385519f8f34f2cbe8976c029f7/converter/audit4_structure.py)；SHA256 `35a41efb2cb59818bab4e9ecf3e8e70d452f2f7f1866c10f565251425f03f9b2`。
- [converter/regress_alignment.py](https://github.com/zitons/LDOCE5pp-EnCn-for-Yomitan/blob/4dbabcb210b128385519f8f34f2cbe8976c029f7/converter/regress_alignment.py)；SHA256 `c98f241b52a340016c7ebd11c638edae2a55df272f7e7f9f4ed6d6a52140ace1`。

## ECDICT

固定提交：`39cfb9672c0906b63569e0453c2e6abfb9ab182a`；提交时间：`2026-11-02T15:58:21+08:00`。代码许可：MIT (repository; local DB origin unverified)。

stardict.py 实际提供 SQLite 大小写不敏感查词与 query_batch；数据库字段与本机表一致。README 明确 exchange 的 p/d/i/3/r/t/s/0 含义，0 的方向与其他屈折类型相反；生成来源为工具及语料，不构成每条关系正确的证明。definition 与 translation 是独立字符串，没有 sense ID 对齐契约；pos 可能为空，中文按行前缀可以保守识别部分词性。当前仓库 MIT 许可不能自动证明本机 340 万行数据库的获取链及全部上游内容授权。

证据：

- [stardict.py](https://github.com/skywind3000/ECDICT/blob/39cfb9672c0906b63569e0453c2e6abfb9ab182a/stardict.py)；SHA256 `ee63d9528cbadfee3a51d8c4ca24ca340340345b979a81edcc35b6653ef4af6c`。
- [README.md](https://github.com/skywind3000/ECDICT/blob/39cfb9672c0906b63569e0453c2e6abfb9ab182a/README.md)；SHA256 `89ec09a5cb470c58d264dffee3951a1f661851e2518c0f84b827c7eb85783485`。
- [LICENSE](https://github.com/skywind3000/ECDICT/blob/39cfb9672c0906b63569e0453c2e6abfb9ab182a/LICENSE)；SHA256 `94aa2a1f6a17dc1adf325074026a2b39299b36feb263691cfe7a40f239e09906`。

## yomitan

固定提交：`dec411cbe08edb82547885aa4f511611006df734`；提交时间：`2026-11-30T06:12:26Z`。代码许可：GPL-3.0-or-later。

term-bank v3 schema 定义 structured-content、序列和条件等交换格式，不提供跨词典语义身份。English language transformer 有 POS 条件及规则链，测试同时覆盖屈折、所有格和 dirty→dirt 等派生关系；直接把全部去屈折结果认作同一单词会过宽。english-translator-pos-filter.test.js 证明查询阶段还需处理条件匹配。可以复用格式约定和检索思路，本轮不复制整套扩展运行时或 GPL 规则到正式 Java 代码。

证据：

- [ext/data/schemas/dictionary-term-bank-v3-schema.json](https://github.com/yomidevs/yomitan/blob/dec411cbe08edb82547885aa4f511611006df734/ext/data/schemas/dictionary-term-bank-v3-schema.json)；SHA256 `665904fcaac715a018a7df6b49d3ace08390d614a9da4f62222bce32c8030b87`。
- [ext/js/language/en/english-transforms.js](https://github.com/yomidevs/yomitan/blob/dec411cbe08edb82547885aa4f511611006df734/ext/js/language/en/english-transforms.js)；SHA256 `2fea24ca321c0ccc2c4ed505195f4ab6b70fc618e2850fc72e82c43650b4aeb4`。
- [test/language/english-transforms.test.js](https://github.com/yomidevs/yomitan/blob/dec411cbe08edb82547885aa4f511611006df734/test/language/english-transforms.test.js)；SHA256 `89a4c13e8d9399477fa20a8a541cd7f0c905e8a046e87d40c46faf37af5e7b54`。
- [test/language/english-translator-pos-filter.test.js](https://github.com/yomidevs/yomitan/blob/dec411cbe08edb82547885aa4f511611006df734/test/language/english-translator-pos-filter.test.js)；SHA256 `a5406f15144b8fca858cbcf128d3c50900e93960bcf540bfdeb2f4c54a4c1e47`。

## isdict-commons

固定提交：`45b8436bf82e421577338dcd9b31607248242985`；提交时间：`2026-05-12T20:43:26+08:00`。代码许可：MIT。

model/entry.go 将 entry、sense、英文 gloss 分开，model/content.go 的 EntryDefinition.SenseID 可空并保留 SourceRun，支持“词条级内容不强配义项”的处理。它主要是 Go/GORM/PostgreSQL 数据模型与迁移工具，不是可替代本次词形实验的上下文分析器。migration/migrate_test.go 的数据库安全约束是测试工程设计，不能据此宣称本机词典已通过其数据验证。仅借鉴最小来源、归属和可空对齐原则，不照搬正式数据库。

证据：

- [model/entry.go](https://github.com/simp-lee/isdict-commons/blob/45b8436bf82e421577338dcd9b31607248242985/model/entry.go)；SHA256 `500d50afe28abf07f7e260bba2de68410eff818868da32e805161ff4ecf017b0`。
- [model/content.go](https://github.com/simp-lee/isdict-commons/blob/45b8436bf82e421577338dcd9b31607248242985/model/content.go)；SHA256 `33845c36436b24779ce8b7c8edda0c8ceb4de918df9233b7fd8e31cfa744f3a7`。
- [migration/migrate_test.go](https://github.com/simp-lee/isdict-commons/blob/45b8436bf82e421577338dcd9b31607248242985/migration/migrate_test.go)；SHA256 `2abe71114de89cf9909de0b9f18fa02c9e5fc3f2190750833be8c3af7c5bb909`。

## LemmInflect

固定提交：`b7699808106a4ce843fc7f0e8e5d87fcb84cc636`；提交时间：`2023-09-14T07:17:58-06:00`。代码许可：MIT (resource provenance separately documented upstream)。

Lemmatizer.getAllLemmas 是词典及覆盖表查询，保留按 UPOS 分组的多候选；getAllLemmasOOV / getLemma 的推测分支是另一条路径。本实验 T2/T4 只采纳前者，OOV 单列。tests/auto/LemmatizerTests.py 实测规则、不规则、多词性与 spaCy 集成。getAllInflections 可离线生成反向索引，Java 运行时只需检索；同形词仍保留多原型。资源与软件许可需分看：上游说明使用 NIH SPECIALIST Lexicon，并引用 AGID 进行测试；本轮未声称逐个资源的授权已重新审计完毕。

证据：

- [lemminflect/core/Lemmatizer.py](https://github.com/bjascob/LemmInflect/blob/b7699808106a4ce843fc7f0e8e5d87fcb84cc636/lemminflect/core/Lemmatizer.py)；SHA256 `078b39f1e2d1ca21d4e4705189fa1648af0fb0be80c3b691487e31d0432b9996`。
- [lemminflect/__init__.py](https://github.com/bjascob/LemmInflect/blob/b7699808106a4ce843fc7f0e8e5d87fcb84cc636/lemminflect/__init__.py)；SHA256 `096f990346db9757eb770b502f61c206d49272274df79ea24c10926809513606`。
- [tests/auto/LemmatizerTests.py](https://github.com/bjascob/LemmInflect/blob/b7699808106a4ce843fc7f0e8e5d87fcb84cc636/tests/auto/LemmatizerTests.py)；SHA256 `d011590ce2a1ef13ddb2e0bb01409245d779ec3d8c40d7b95aae5da617d0f745`。
- [docs/test_dev.md](https://github.com/bjascob/LemmInflect/blob/b7699808106a4ce843fc7f0e8e5d87fcb84cc636/docs/test_dev.md)；SHA256 `82e8817aacb8ee82f62811b0d2aab4080607f965386ce07dad3272c0e22d83d1`。
- [setup.py](https://github.com/bjascob/LemmInflect/blob/b7699808106a4ce843fc7f0e8e5d87fcb84cc636/setup.py)；SHA256 `c3c0622cbab5975da1e8601716ca534e2db688fd4e49f958f30494ec87b02ddc`。

## spaCy

固定提交：`a83cdd39f99fc405838029e3311890c24c5cd095`；提交时间：`2026-11-21T10:45:11+01:00`。代码许可：MIT。

pipeline/lemmatizer.py 的 lemma 依赖配置模式、POS、规则与例外表，cache 也不是语义裁决；测试展示 lookup 与 rule 模式及缺失表失败行为。目标位置用 char_span(strict) 对齐整个已选词，缩约允许多个 token；Python 索引与产品 UTF-16 位置显式转换。本机使用 en_core_web_sm 3.8.0 的 tagger、lemmatizer、NER 等实际管线，保存模型元数据。模型标签和 lemma 是候选证据，不可直接写入永久词汇身份。

证据：

- [spacy/pipeline/lemmatizer.py](https://github.com/explosion/spaCy/blob/a83cdd39f99fc405838029e3311890c24c5cd095/spacy/pipeline/lemmatizer.py)；SHA256 `cdc8a9a13c35d5bf51fbab10ee950a405463722504e311560bec7b7b2eb4cd3d`。
- [spacy/tests/pipeline/test_lemmatizer.py](https://github.com/explosion/spaCy/blob/a83cdd39f99fc405838029e3311890c24c5cd095/spacy/tests/pipeline/test_lemmatizer.py)；SHA256 `718b88a04c452ee4ad14027a26b7247c9a04206a8dbd84f567897a4ccd2da986`。
- [spacy/tests/tokenizer/test_tokenizer.py](https://github.com/explosion/spaCy/blob/a83cdd39f99fc405838029e3311890c24c5cd095/spacy/tests/tokenizer/test_tokenizer.py)；SHA256 `6fefe3fe975340a3471f2a81edf0c29e34e12aad21f5a09b55b24201ea20bf4c`。
