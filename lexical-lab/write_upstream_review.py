from common import *

def main():
    lock=load(OUT/'upstream-lock.json')
    notes={
      'OALD10-Yomitan-Converter':'`Extractor` 提取词条 IR，renderer 将义项写为 oald-sense / oald-sense-single；部分英文定义内联到编号头部，不能只抓 oald-eng。中译通过 oald-chn 或头部 lang=zh 保存。源码区分 official、贡献者及 ai，但输出把两位贡献者合并为“人工校译”，官方来源通常不加标记；因此包内无标记不能独立证明官方授权或译文身份。redirect 行使用负分及 [target, rule-chain]，本实验保留导航，不把任意跳转当词形。tests/test_converter.py 包含来源、渲染及包审计测试。现成包足以做最小适配，暂不需要重新解析 MDX；需要精确贡献者身份时应索取 IR，而不是从展示文字猜测。',
      'LDOCE5pp-EnCn-for-Yomitan':'renderer 保留 ld-entry、ld-pos、ld-sense、ld-sense-cross / merge、ld-def 和 ld-defcn；例句用 ld-ex / ld-excn。同一 Yomitan 行可以包含多个 ld-entry，词性要跟随最近 entry，嵌套 sense 不能重复吞并。词族面板中的链接不等于屈折关系；ld-infl-form 才是直接可用的形态证据之一。audit2_schema.py 两遍检查别名目标，audit4_structure.py 检查结构和别名遮蔽，regress_alignment.py 检查展示对齐而非语义正确。本地包仍有纯词形说明、仅英文及附加展示块，不能把非空节点全部算词义。',
      'ECDICT':'stardict.py 实际提供 SQLite 大小写不敏感查词与 query_batch；数据库字段与本机表一致。README 明确 exchange 的 p/d/i/3/r/t/s/0 含义，0 的方向与其他屈折类型相反；生成来源为工具及语料，不构成每条关系正确的证明。definition 与 translation 是独立字符串，没有 sense ID 对齐契约；pos 可能为空，中文按行前缀可以保守识别部分词性。当前仓库 MIT 许可不能自动证明本机 340 万行数据库的获取链及全部上游内容授权。',
      'yomitan':'term-bank v3 schema 定义 structured-content、序列和条件等交换格式，不提供跨词典语义身份。English language transformer 有 POS 条件及规则链，测试同时覆盖屈折、所有格和 dirty→dirt 等派生关系；直接把全部去屈折结果认作同一单词会过宽。english-translator-pos-filter.test.js 证明查询阶段还需处理条件匹配。可以复用格式约定和检索思路，本轮不复制整套扩展运行时或 GPL 规则到正式 Java 代码。',
      'isdict-commons':'model/entry.go 将 entry、sense、英文 gloss 分开，model/content.go 的 EntryDefinition.SenseID 可空并保留 SourceRun，支持“词条级内容不强配义项”的处理。它主要是 Go/GORM/PostgreSQL 数据模型与迁移工具，不是可替代本次词形实验的上下文分析器。migration/migrate_test.go 的数据库安全约束是测试工程设计，不能据此宣称本机词典已通过其数据验证。仅借鉴最小来源、归属和可空对齐原则，不照搬正式数据库。',
      'LemmInflect':'Lemmatizer.getAllLemmas 是词典及覆盖表查询，保留按 UPOS 分组的多候选；getAllLemmasOOV / getLemma 的推测分支是另一条路径。本实验 T2/T4 只采纳前者，OOV 单列。tests/auto/LemmatizerTests.py 实测规则、不规则、多词性与 spaCy 集成。getAllInflections 可离线生成反向索引，Java 运行时只需检索；同形词仍保留多原型。资源与软件许可需分看：上游说明使用 NIH SPECIALIST Lexicon，并引用 AGID 进行测试；本轮未声称逐个资源的授权已重新审计完毕。',
      'spaCy':'pipeline/lemmatizer.py 的 lemma 依赖配置模式、POS、规则与例外表，cache 也不是语义裁决；测试展示 lookup 与 rule 模式及缺失表失败行为。目标位置用 char_span(strict) 对齐整个已选词，缩约允许多个 token；Python 索引与产品 UTF-16 位置显式转换。本机使用 en_core_web_sm 3.8.0 的 tagger、lemmatizer、NER 等实际管线，保存模型元数据。模型标签和 lemma 是候选证据，不可直接写入永久词汇身份。'
    }
    lines=['# 上游项目源码研究','', '研究针对实际检出的源码与测试；不以 README 功能列表代替验证。源码快照与本地词典包的转换提交不能自动建立等同关系。','']
    for p in lock['projects']:
        lines += ['## '+p['name'],'',f"固定提交：`{p['commit']}`；提交时间：`{p['commitDate']}`。代码许可：{p['codeLicense']}。",'',notes[p['name']],'','证据：','']
        lines += [f"- [{e['path']}]({e['url']})；SHA256 `{e['sha256']}`。" for e in p['reviewedFiles']]
        lines += ['']
    (OUT/'upstream-project-review.md').write_text('\n'.join(lines),encoding='utf-8')

if __name__=='__main__':main()
