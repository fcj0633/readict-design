const groups = [
  {
    "title": "书架",
    "q": "打开书库时，你希望先看见什么？",
    "hint": "想象这里放着你最近读过的二十本书。先看整体，再想想找一本旧书时会记住什么。",
    "letter": "A",
    "items": [
      {
        "id": "A1",
        "product": "Apple Books",
        "caption": "浅色侧栏与大封面",
        "asset": "../02-visual-research/images/A1-apple3.png",
        "source": "https://support.apple.com/guide/books/welcome/mac",
        "kind": "官方界面图"
      },
      {
        "id": "A2",
        "product": "Koodo Reader",
        "caption": "深色书库与文字摘要",
        "asset": "../02-visual-research/images/A2-koodo2.png",
        "source": "https://www.koodoreader.com/en",
        "kind": "官方界面图"
      },
      {
        "id": "A3",
        "product": "calibre",
        "caption": "木质书架与书脊",
        "asset": "../02-visual-research/images/A3-calibre1.png",
        "source": "https://manual.calibre-ebook.com/gui.html",
        "kind": "官方界面图"
      }
    ]
  },
  {
    "title": "阅读",
    "q": "哪种版式让你愿意读完一章？",
    "hint": "放大画面，试读几行英文。留意行宽、字体、留白，以及周围工具有没有分散注意力。",
    "letter": "B",
    "items": [
      {
        "id": "B1",
        "product": "Standard Ebooks",
        "caption": "居中的单栏章节",
        "asset": "../02-visual-research/images/B1-chapter.png",
        "source": "https://standardebooks.org/ebooks/jane-austen/pride-and-prejudice/text/chapter-1",
        "kind": "本轮网页实拍"
      },
      {
        "id": "B2",
        "product": "Foliate",
        "caption": "章节目录与双栏书页",
        "asset": "../02-visual-research/images/B2-foliate0.webp",
        "source": "https://johnfactotum.github.io/foliate/",
        "kind": "官方界面图"
      },
      {
        "id": "B3",
        "product": "微信读书",
        "caption": "双栏正文与边缘工具",
        "asset": "../../assets/references/weread-reader.png",
        "source": "../../assets/references/weread-reader.png",
        "kind": "仓库调研截图"
      }
    ]
  },
  {
    "title": "查词",
    "q": "遇到生词时，你想在哪里看到解释？",
    "hint": "先找到画面里的选中词，再试着找回它的下一行。喜欢译文的位置，也可以单独评价样式。",
    "letter": "C",
    "items": [
      {
        "id": "C1",
        "product": "微信读书",
        "caption": "单词旁的查词浮层",
        "asset": "../../assets/references/weread-dictionary.png",
        "source": "../../assets/references/weread-dictionary.png",
        "kind": "仓库调研截图"
      },
      {
        "id": "C2",
        "product": "Readlang",
        "caption": "原词上方的短译文",
        "asset": "../../research/vocabulary-review/phase-01/evidence/readlang/04-reading-translation.png",
        "source": "../../research/vocabulary-review/phase-01/evidence/index.md",
        "kind": "历史实测"
      },
      {
        "id": "C3",
        "product": "Readlang",
        "caption": "正文旁的词条侧栏",
        "asset": "../../research/vocabulary-review/phase-01/evidence/readlang/05-word-two-contexts.png",
        "source": "../../research/vocabulary-review/phase-01/evidence/index.md",
        "kind": "历史实测"
      }
    ]
  },
  {
    "title": "收藏",
    "q": "回看收藏时，你喜欢怎样浏览？",
    "hint": "把每条内容想成一个单词和当时读到的句子。比较找词、查看详情和返回列表时的视线路径。",
    "letter": "D",
    "items": [
      {
        "id": "D1",
        "product": "Bear",
        "caption": "分类、摘要与内容三栏",
        "asset": "../02-visual-research/images/D1-bear1.jpg",
        "source": "https://bear.app/",
        "kind": "官方界面图"
      },
      {
        "id": "D2",
        "product": "Readwise Reader",
        "caption": "深色列表与右侧摘录",
        "asset": "../02-visual-research/images/D2-reader1.webp",
        "source": "https://readwise.io/read",
        "kind": "官方界面图"
      },
      {
        "id": "D3",
        "product": "Readlang",
        "caption": "词头与上下文列表",
        "asset": "../../research/vocabulary-review/phase-01/evidence/readlang/03-words-baseline.png",
        "source": "../../research/vocabulary-review/phase-01/evidence/index.md",
        "kind": "历史实测"
      }
    ]
  },
  {
    "title": "手机首页",
    "q": "拿起手机时，哪种首页最吸引你？",
    "hint": "只看手机屏幕内的内容。想象一次继续阅读和一次开始学习，你会先点哪里？",
    "letter": "E",
    "items": [
      {
        "id": "E1",
        "product": "Koodo Reader",
        "caption": "续读、快捷入口与藏书",
        "asset": "../02-visual-research/images/E1-koodo5.png",
        "source": "https://www.koodoreader.com/en",
        "kind": "官方界面图"
      },
      {
        "id": "E2",
        "product": "Readwise Reader",
        "caption": "深色分组书架",
        "asset": "../02-visual-research/images/E2-reader2.webp",
        "source": "https://readwise.io/read",
        "kind": "官方界面图"
      },
      {
        "id": "E3",
        "product": "不背单词",
        "caption": "风景背景与学习入口",
        "asset": "../../research/vocabulary-review/phase-01/evidence/bubeidanci/40-home-after-sessions.png",
        "source": "../../research/vocabulary-review/phase-01/evidence/index.md",
        "kind": "历史实测"
      }
    ]
  },
  {
    "title": "单词学习",
    "q": "看到答案时，哪种文字组织最舒服？",
    "hint": "比较词头、释义、例句的阅读顺序。F1 和 F3 来自商店展示图，请只评价手机屏幕内的界面。",
    "letter": "F",
    "items": [
      {
        "id": "F1",
        "product": "LookUp",
        "caption": "大字例句与释义选项",
        "asset": "../02-visual-research/images/F1-lookup5.webp",
        "source": "https://apps.apple.com/us/app/lookup-dictionary-learn-daily/id872564448",
        "kind": "商店展示图"
      },
      {
        "id": "F2",
        "product": "不背单词",
        "caption": "渐变背景与语境反馈",
        "asset": "../../research/vocabulary-review/phase-01/evidence/bubeidanci/05-new-word-answer.png",
        "source": "../../research/vocabulary-review/phase-01/evidence/index.md",
        "kind": "历史实测"
      },
      {
        "id": "F3",
        "product": "Merriam-Webster",
        "caption": "彩色词头区与分段释义",
        "asset": "../02-visual-research/images/F3-mw2.webp",
        "source": "https://apps.apple.com/us/app/merriam-webster-dictionary/id399452287",
        "kind": "商店展示图"
      }
    ]
  }
];
