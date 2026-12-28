// Original demonstration passages. All IDs, context and translations are local fixtures.
for (const book of books) book.src = book.src.slice(3);
const samplePages = [
  [
    'The Robin',
    [
      ['The morning after the rain, a robin came to the window.', '雨后的清晨，一只知更鸟来到窗前。'],
      [
        'He stood on the stone, very still, with a single drop of water on his wing.',
        '它一动不动地站在石头上，翅膀上挂着一滴水。',
      ],
      ['There was a narrow path beyond the trees.', '树那边有一条小路。', 1],
      [
        'She had seen it before, but today it seemed to lead somewhere new.',
        '她以前也见过它，可今天它似乎通往了一个全新的地方。',
      ],
      [
        'The robin turned his head, as if to say, “Will you come?”',
        '知更鸟歪了歪脑袋，仿佛在问：“你来吗？”',
        1,
      ],
      ['She took her coat and went out into the garden.', '她拿起外套，走进了花园。', 1],
    ],
  ],
  [
    'The Door in the Wall',
    [
      ['The first thing she noticed was the silence.', '她最先察觉到的是四周的寂静。'],
      [
        'Beyond the narrow path, where the ivy grew thick against the wall, even the wind seemed reluctant to follow her.',
        '小径尽头，常春藤沿着墙壁密密地生长，就连风似乎也不愿跟着她走下去。',
      ],
      ['A robin landed on a branch just above her head.', '一只知更鸟落在她头顶上方的树枝上。', 1],
      [
        'For a moment he was quite still, his bright eyes fixed on a little patch of earth at her feet.',
        '有那么一会儿，它一动不动，明亮的双眼盯着她脚边的一小块泥土。',
      ],
      ['Then, with a sudden flutter of wings, he was gone.', '接着，它突然扑扇了几下翅膀，飞走了。'],
      ['She bent down and brushed the leaves aside.', '她弯下腰，拂开了树叶。', 1],
      ['Something caught the light.', '有什么东西在光里闪了一下。'],
      [
        'It was a small brass key, warm from the sun, and so familiar in her hand that she could almost remember the door it opened.',
        '那是一把小小的黄铜钥匙，被太阳晒得暖暖的，握在手里如此熟悉，让她几乎想起了它所开启的那扇门。',
      ],
      [
        '“I wonder,” she whispered, “how long you have been waiting for me.”',
        '“我在想，”她轻声说，“你等我多久了？”',
        1,
      ],
      [
        'Somewhere on the other side of the wall a bird began to sing.',
        '墙的另一边，某处传来了鸟儿的歌声。',
        1,
      ],
      [
        'It was the same little song she had heard at the window, only now there was a second voice.',
        '那正是她曾在窗前听到的小曲，只不过这回又多了一个声音。',
      ],
      [
        'She put the key in her pocket and began to walk slowly along the wall.',
        '她把钥匙放进口袋，沿着墙慢慢走着。',
        1,
      ],
      ['At every step the leaves brushed against her coat.', '她每走一步，树叶都轻轻拂过她的外套。'],
      ['There was no sign of a door.', '一点也看不出这里有扇门。'],
      ['Then the wind came.', '这时起风了。', 1],
      [
        'It lifted the curtain of ivy, and for a moment she could see a narrow line of green paint under the leaves.',
        '风掀开常春藤的帘幕，有那么一瞬，她看见叶子底下露出了一道细细的绿漆。',
      ],
      ['She took one step back.', '她往后退了一步。'],
      ['The leaves fell into place again.', '叶子又落回了原处。'],
      ['“I know where you are now,” she said.', '“现在我知道你在哪儿了。”她说。', 1],
      [
        'This time she held the ivy aside and ran her hand down the wood.',
        '这一次，她拨开常春藤，用手顺着木板向下摸去。',
      ],
      [
        'Under a thick patch of moss her fingers came to a little hole.',
        '在一块厚厚的苔藓下面，她的手指摸到一个小孔。',
      ],
      ['She took the key out of her pocket.', '她从口袋里取出钥匙。', 1],
      [
        'The robin was on the wall again, his head on one side, waiting.',
        '知更鸟又回到了墙头，歪着脑袋等着。',
      ],
      [
        'For the first time in a very long while, she was glad to have someone with her.',
        '很久以来，她头一次因为有人陪伴而感到高兴。',
        1,
      ],
      [
        '“If the key is the right one,” she said to the bird, “you will have to show me where to go.”',
        '“如果这把钥匙是对的，”她对鸟儿说，“你就得给我带路。”',
        1,
      ],
      [
        'He gave a little hop along the wall and looked down into the garden.',
        '它在墙头往前跳了一小步，低头朝花园里望去。',
      ],
      ['She was glad he did not fly away.', '她很高兴它没有飞走。'],
      ['For a moment she stood with her hand on the door and listened.', '她手扶着门，站着听了一会儿。', 1],
      [
        'On this side of the wall she could hear the sound of the wind in the trees and the distant bell of the house.',
        '在墙的这一边，她听得到风吹树响，还听得到远处宅子里的钟声。',
      ],
      ['On the other side she could hear nothing at all.', '墙的另一边却什么也听不到。'],
      ['Then, very slowly, she put the key into the lock.', '然后，她慢慢地把钥匙插进锁里。', 1],
      ['It went in so easily that she almost laughed.', '钥匙就这样轻易地插了进去，她差点笑出声来。'],
      ['The little bird turned his head.', '小鸟歪了歪脑袋。', 1],
      ['“I know,” she whispered.', '“我知道，”她轻声说。'],
      ['“You have been waiting a long time.”', '“你已经等了很久了。”'],
    ],
  ],
  [
    'A Little Light',
    [
      ['The key turned with a soft click.', '钥匙轻轻转动，发出一声咔哒声。'],
      ['A little light came through a crack in the garden wall.', '一线光从花园围墙的缝隙中透了进来。'],
      ['Inside, the apple trees were in blossom.', '里面，苹果树正开着花。', 1],
      [
        'Under the first tree she saw a stone, and on the stone a single word, Wetherwick.',
        '她看见第一棵树下有一块石头，上面只有一个词，韦瑟威克。',
      ],
      ['She sat down on the grass and waited for the robin.', '她坐在草地上，等待那只知更鸟。', 1],
      ['He came at last, with a leaf in his beak.', '它终于来了，嘴里衔着一片叶子。'],
      ['She held out her hand.', '她伸出了手。', 1],
      ['This time he was not afraid.', '这回它不害怕了。'],
    ],
  ],
];
const phraseBook = {
  'a narrow path': '一条狭窄的小径',
  'the narrow path': '那条狭窄的小径',
  'beyond the narrow path': '在小径的尽头',
  'the first thing': '第一件事',
  'the first thing she noticed': '她最先注意到的事',
  'a robin': '一只知更鸟',
  'a moment': '片刻',
  'for a moment': '有那么一会儿',
  'against the wall': '紧贴着墙壁',
  'a sudden flutter of wings': '翅膀突然扑扇了几下',
  'a small brass key': '一把小小的黄铜钥匙',
  'brass key': '黄铜钥匙',
  'the silence': '这片寂静',
  'a little light': '一线光',
  'a little patch of earth': '一小块泥土',
  'reluctant to follow her': '不愿跟着她',
  'the other side of the wall': '墙的另一边',
  'caught the light': '在光里闪了一下',
  'quite still': '一动不动',
  'a branch': '一根树枝',
  'a single drop of water': '一滴水',
  'the door': '那扇门',
  'brushed the leaves aside': '拂开树叶',
  'even the wind': '就连风也',
  'where the ivy grew thick against the wall': '常春藤沿着墙壁密密地生长',
  'in her hand': '在她手中',
};
const lexicon = [
  ['silence', 'ˈsaɪləns', 'n.', '寂静，沉静|沉默，不作声|静默，默哀|缄默，守口如瓶'],
  ['robin', 'ˈrɑːbɪn', 'n.', '知更鸟，鸲'],
  ['branch', 'bræntʃ', 'n.', '树枝，枝条|分支，分部|支流|分科，学科'],
  ['beyond', 'bɪˈjɑːnd', 'prep.', '在…的那一边|超出…的范围'],
  ['flutter', 'ˈflʌtər', 'n.', '扑动，振翅|飘动，颤动|紧张，激动'],
  ['brass', 'bræs', 'n.', '黄铜|黄铜制品|铜管乐器'],
  ['notice', 'ˈnoʊtɪs', 'v.', '注意到，察觉|留意，关注'],
  ['path', 'pæθ', 'n.', '小路，小径|路线，路径|途径，方法'],
  ['still', 'stɪl', 'adj.', '静止的，不动的|平静的，安静的'],
  ['patch', 'pætʃ', 'n.', '一小块地|斑块|补丁'],
  ['wonder', 'ˈwʌndər', 'v.', '想知道|感到惊奇'],
  ['wind', 'wɪnd', 'n.', '风，气流|呼吸，气息'],
  ['wall', 'wɔːl', 'n.', '墙，墙壁|屏障，隔阂'],
  ['garden', 'ˈɡɑːrdn', 'n.', '花园，园圃'],
  ['key', 'kiː', 'n.', '钥匙|关键，要诀|键，按键|调，调性'],
  ['leaf', 'liːf', 'n.', '树叶，叶子|一页纸'],
  ['follow', 'ˈfɑːloʊ', 'v.', '跟随|接着发生|遵循'],
  ['bright', 'braɪt', 'adj.', '明亮的|鲜艳的|聪明的|有希望的'],
  ['door', 'dɔːr', 'n.', '门|门口|途径'],
  ['wing', 'wɪŋ', 'n.', '翅膀|翼，侧翼'],
  ['earth', 'ɜːrθ', 'n.', '泥土，土壤|地球|陆地'],
  ['sudden', 'ˈsʌdn', 'adj.', '突然的，意外的'],
  ['bend', 'bend', 'v.', '弯腰，俯身|使弯曲'],
  ['brush', 'brʌʃ', 'v.', '轻拂，刷去|刷，擦'],
  ['land', 'lænd', 'v.', '降落，着陆|到达'],
  ['aside', 'əˈsaɪd', 'adv.', '在旁边，向一边'],
  ['thick', 'θɪk', 'adj.', '稠密的，浓密的|厚的|浓稠的'],
  ['fix', 'fɪks', 'v.', '盯住，注视|固定|修理'],
  ['tree', 'triː', 'n.', '树，乔木'],
];
const inflections = {
  gave: 'give',
  is: 'be',
  looked: 'look',
  listened: 'listen',
  laughed: 'laugh',
  lifted: 'lift',
  fell: 'fall',
  said: 'say',
  are: 'be',
  ran: 'run',
  fingers: 'finger',
  coming: 'come',
  hid: 'hide',
  lay: 'lie',
  loved: 'love',
  crossed: 'cross',
  noticed: 'notice',
  whispered: 'whisper',
  landed: 'land',
  wings: 'wing',
  bent: 'bend',
  brushed: 'brush',
  fixed: 'fix',
  leaves: 'leaf',
  trees: 'tree',
  feet: 'foot',
  eyes: 'eye',
  grew: 'grow',
  seemed: 'seem',
  caught: 'catch',
  opened: 'open',
  began: 'begin',
  waiting: 'wait',
  stood: 'stand',
  seen: 'see',
  turned: 'turn',
  took: 'take',
  went: 'go',
  came: 'come',
  were: 'be',
  was: 'be',
  been: 'be',
  had: 'have',
  held: 'hold',
  sat: 'sit',
  waited: 'wait',
  saw: 'see',
  did: 'do',
  made: 'make',
  led: 'lead',
  knew: 'know',
  broke: 'break',
  moved: 'move',
  tested: 'test',
  entered: 'enter',
  stopped: 'stop',
  heard: 'hear',
};
const basic = {
  'n.': 'hop 跳跃 house 房子 lock 锁 song 歌曲 pocket 口袋 step 步子 sign 迹象 line 线条 paint 油漆 wood 木头 moss 苔藓 finger 手指 hole 小孔 while 一段时间 curtain 帘幕 stream 小溪 morning 清晨 rain 雨 window 窗户 stone 石头 drop 水滴 water 水 today 今天 head 头 coat 外套 thing 事物 moment 片刻 eye 眼睛 foot 脚 sun 太阳 hand 手 side 一边 bird 鸟 click 咔哒声 crack 缝隙 apple 苹果 word 单词 grass 草地 beak 鸟喙 time 时间 page 书页 story 故事 end 结尾 name 名字 sound 声音 footsteps 脚步声 change 变化 voice 嗓音 meeting 会面 mistake 错误 road 路 bell 钟声 bridge 桥 boat 小船 dawn 黎明 year 年 memory 记忆力 names 名字 detail 细节 clock 钟 place 地方 smile 微笑',
  'v.': 'give 给 look 看 fly 飞 listen 听 laugh 笑 put 放置 walk 走路 lift 掀起 fall 落下 run 跑，滑过 leave 离开，留下 hide 隐藏 lie 躺，位于 love 喜欢 cross 穿过 stand 站立 have 有 see 看见 seem 似乎 lead 通往 turn 转动 say 说 come 来 take 拿起 go 去 grow 生长 catch 接住，捕捉到 remember 想起 open 打开 begin 开始 sing 歌唱 sit 坐 wait 等候 hold 握住 be 是，处于 know 知道 hear 听到 make 使得 move 移动 admit 承认 break 打破 test 考验 enter 进入 stop 停下 smile 微笑 show 展示 do 做',
  'adj.':
    'right 正确的 same 相同的 one 一个 no 没有 glad 高兴的 green 绿色的 surprising 令人惊讶的 single 单个的 new 新的 first 最初的 little 小的 small 小的 warm 温暖的 other 另外的 soft 轻柔的 afraid 害怕的 long 漫长的 second 第二的 old 旧的 whole 整个的 quiet 安静的',
  'adv.':
    'easily 轻易地 away 离开 nothing 没有什么 all 全部 someone 某个人 only 只是 slowly 缓慢地 along 沿着 back 往后 again 再次 there 那里，存在 very 很 before 以前 somewhere 在某处 out 向外 even 甚至 just 就，正好 quite 十分 then 然后 gone 离开了 down 向下 so 如此 almost 几乎 how 多么 inside 在里面 last 最后 not 不 never 从不 now 现在 home 回家',
  'prep.':
    'after 在…之后 to 向，到 on 在…上面 with 带着 of …的 in 在…里面 into 到…里面 against 靠着 above 在…上方 for 为了，在…期间 at 在 from 从 through 穿过 under 在…下方',
  'pron.':
    'he 他，它 his 他的，它的 she 她 her 她的，她 it 它 you 你 i 我 me 我 something 某物 that 那，那个 this 这，当前 them 他们 we 我们 my 我的 every 每个',
  'conj.': 'but 但是 as 如同 if 如果 and 和，并且 where 在…的地方',
  'art.': 'a 一个 the 这，那 an 一个',
  'aux.': 'will 将要 could 能够 would 将会',
};
for (const [pos, line] of Object.entries(basic)) {
  const parts = line.split(' ');
  for (let i = 0; i < parts.length; i += 2) lexicon.push([parts[i], null, pos, parts[i + 1]]);
}
const seedCount = samples.length;
for (const [word, ipa, pos, defs] of lexicon)
  if (!samples.some((s) => s.word === word))
    samples.push({ word, ipa, pos, defs: defs.split('|'), id: samples.length, kind: 'new' });
const wordMap = new Map(samples.map((s) => [s.word, s]));
const lookupWord = (surface) => wordMap.get(inflections[surface.toLowerCase()] ?? surface.toLowerCase());
const pageFor = (book, index) =>
  book === 0
    ? samplePages[index]
    : [
        'Reading Sample',
        samples
          .slice(0, seedCount)
          .filter((s) => s.book === book)
          .map((s) => [s.text, s.translation, 1]),
      ];
const chapterBase = [7, 12, 15, 4, 7, 3],
  progressBase = [37, 21, 52, 8, 19, 27];
const savedExample = (book, sentence, surface, wordStart, zh, stored = false) => ({
  bookTitle: books[book].title,
  sentence,
  surface,
  wordStart,
  wordEnd: wordStart + surface.length,
  zh,
  translation: stored ? { text: zh, provider: 'sample' } : null,
});
function readingDefaults() {
  return {
    font: 'Georgia',
    size: matchMedia('(max-width:800px)').matches ? 20 : 22,
    leading: 1.8,
    paragraph: 1,
    width: 'auto',
    layoutRevision: 3,
    theme: 'warm',
  };
}
function initialState() {
  const saved = samples.slice(0, seedCount).map((w) => ({
    id: w.id,
    examples: [savedExample(w.book, w.text, w.word, w.text.indexOf(w.word), w.translation, w.id === 6)],
  }));
  saved[6].examples.push(
    savedExample(5, 'I caught a glimpse of the green light.', 'light', 32, '我瞥见了那盏绿灯。'),
  );
  saved[0].examples.push(
    savedExample(
      2,
      'He was reluctant to leave the old house.',
      'reluctant',
      7,
      '他舍不得离开这栋老房子。',
      true,
    ),
  );
  return {
    saved,
    anchors: {},
    positions: [1, 0, 0, 0, 0, 0],
    recent: [0, 2, 1],
    prefs: readingDefaults(),
    scale: 1,
    scope: [0],
    today: { new: 4, due: 0 },
    sessions: { new: { queue: [0, 3, 6, 9, 10, 11], finished: 4, total: 10 } },
    done: [],
    stages: {},
    auto: false,
  };
}
