// All definitions, examples and translations are authored teaching fixtures.
export interface Sense {
  pos: string;
  text: string;
}
export interface Example {
  sentence: string;
  start: number;
  end: number;
  book: string;
  translation: string;
  saved?: boolean;
}
export interface Word {
  lemma: string;
  ipa?: string;
  recording: 'mock' | 'missing';
  senses: Sense[];
  examples: Example[];
}
interface Fixture extends Word {
  choice?: { options: readonly string[]; correct: number };
}

function example(before: string, surface: string, after: string, translation: string, saved = false, book = '走过河谷（模拟书籍）'): Example {
  return { sentence: before + surface + after, start: before.length, end: before.length + surface.length, book, translation, saved };
}

function fixture(lemma: string, ipa: string | undefined, pos: string, text: string, options?: string[], examples: Example[] = []): Fixture {
  const distractors = options?.slice(1);
  const correct = lemma.length % 4;
  if (distractors && options) distractors.splice(correct, 0, options[0]);
  return {
    lemma, ipa, recording: ipa ? 'mock' : 'missing', senses: [{ pos, text }], examples,
    choice: distractors ? { options: distractors, correct } : undefined,
  };
}

const reluctant = fixture('reluctant', 'rɪˈlʌktənt', 'ADJ', '不情愿的；勉强的', [
  '不情愿的；勉强的', '慷慨的；大方的', '疲惫的；劳累的', '短暂的；临时的',
], [example('She was ', 'reluctant', ' to accept the offer without reading the letter first.', '没先读那封信，她不愿意接受这个提议。')]);

const charge = fixture('charge', 'tʃɑːdʒ', 'VERB', '收费；要价', [
  '收费；要价 / 指控；控告 / 冲锋；向前猛冲 / 给电池充电', '估算；对成本和风险作初步判断',
  '把物品分成单独的份额 / 向各处散发', '核实说法是否属实 / 查明事情的来龙去脉',
], [example('They ', 'charged', ' us for the extra night at the inn.', '旅馆向我们收取了多住一晚的费用。')]);
charge.senses.push(
  { pos: 'VERB', text: '指控；控告' },
  { pos: 'VERB', text: '冲锋；向前猛冲' },
  { pos: 'VERB', text: '给电池充电' },
  { pos: 'VERB', text: '赋予某人职责；委托某人完成某项工作' },
  { pos: 'VERB', text: '把某笔费用记在某人的账户上，留待以后结算' },
  { pos: 'VERB', text: '使充满强烈情感；使气氛变得紧张' },
  { pos: 'NOUN', text: '费用；为使用某项服务而支付的钱' },
  { pos: 'NOUN', text: '正式指控；对某人违法行为的正式陈述' },
  { pos: 'NOUN', text: '掌管；照料；在一段时间内对某人或某事承担责任' },
  { pos: 'NOUN', text: '电荷；物体所带的电量' },
  { pos: 'NOUN', text: '冲锋；一次突然向目标发动的冲击' },
);

const subtle = fixture('subtle', 'ˈsʌtl', 'ADJ', '细微的；不易察觉的', [
  '细微的；不易察觉的', '鲜明的；一目了然的', '沉重的；笨拙的', '空旷的；无人居住的',
], [
  example('There was a ', 'subtle', ' change in her voice when she read the last line of the letter, although everyone at the table pretended that nothing had happened.', '她读到信的最后一行时，声音起了一点微妙的变化，虽然桌边的人都装作什么也没发生。', true, '山谷来信：写给那些在冬夜临窗读书的人（模拟书籍）'),
  example('The morning light brought out the ', 'subtle', ' shades of blue in the hills that we could never see from the road after sunset.', '清晨的光照出了山丘上层次细微的蓝色，日落后我们在路上从来见不到这些颜色。', false, '山谷来信：写给那些在冬夜临窗读书的人（模拟书籍）'),
  example('Only after a second reading did I notice the ', 'subtle', ' way the author had linked the opening scene with the final conversation by the river.', '第二次读的时候，我才注意到作者如何不着痕迹地把开篇和河边最后的谈话联系在一起。'),
]);
subtle.senses.push({ pos: 'ADJ', text: '微妙的；需要仔细体会才能理解的' }, { pos: 'ADJ', text: '机敏的；善于以细致的方式处理复杂问题的' });

export const newWords = [
  reluctant, charge, subtle,
  fixture('fragile', 'ˈfrædʒaɪl', 'ADJ', '易碎的；脆弱的', ['易碎的；脆弱的', '宽敞的；开阔的', '直率的；坦诚的', '湿润的；潮湿的']),
  fixture('counter-revolutionary', undefined, 'ADJ', '反革命的', ['反革命的', '竞争性的', '可互换的', '跨大陆的']),
  fixture('ad hoc', undefined, 'unknown', '为某一具体目的临时设立的；特设的'),
  fixture('linger', 'ˈlɪŋɡə', 'VERB', '逗留；迟迟不走', ['逗留；迟迟不走', '阻挡；挡住去路', '宣布；正式公布', '熄灭；扑灭'], [example('We decided to ', 'linger', ' by the window for a little longer.', '我们决定在窗边再停留一会儿。')]),
  fixture('vanish', 'ˈvænɪʃ', 'VERB', '消失；突然不见', ['消失；突然不见', '聚集；逐渐增多', '弯曲；折叠', '宽恕；原谅']),
  fixture('glimpse', 'ɡlɪmps', 'NOUN', '一瞥；短暂的看见', ['一瞥；短暂的看见', '边界；分界线', '回声；反射回来的声音', '证词；证言']),
  fixture('steady', 'ˈstedi', 'ADJ', '平稳的；稳定的', ['平稳的；稳定的', '浅薄的；肤浅的', '吵闹的；喧嚣的', '陡峭的；险峻的']),
  fixture('restore', 'rɪˈstɔː', 'VERB', '恢复；使回复原状', ['恢复；使回复原状', '回避；避开', '忽略；不理会', '责备；指责']),
  fixture('spare', 'speə', 'ADJ', '备用的；多余的', ['备用的；多余的', '自然的；未经加工的', '短暂的；转瞬即逝的', '清醒的；不困倦的']),
];

export const dueWords = [
  fixture('resolve', 'rɪˈzɒlv', 'VERB', '解决；作出决定', ['解决；作出决定', '折叠；对折', '遮盖；覆盖', '观察；注视'], [example('They hoped to ', 'resolve', ' the dispute before the winter arrived.', '他们希望在冬天到来前解决这场争端。')]),
  fixture('vivid', 'ˈvɪvɪd', 'ADJ', '生动的；鲜明的', ['生动的；鲜明的', '勉强的；不情愿的', '僻静的；隐蔽的', '沉闷的；乏味的']),
  fixture('withdraw', 'wɪðˈdrɔː', 'VERB', '撤回；退出', ['撤回；退出', '确立；创立', '紧握；抓住', '联系；联络']),
  fixture('doubt', 'daʊt', 'NOUN', '怀疑；疑虑', ['怀疑；疑虑', '风暴；暴风雨', '承诺；许诺', '敬意；尊敬']),
  fixture('distant', 'ˈdɪstənt', 'ADJ', '遥远的；远处的', ['遥远的；远处的', '严厉的；苛刻的', '复杂的；难懂的', '害羞的；腼腆的']),
  fixture('weary', 'ˈwɪəri', 'ADJ', '疲倦的；疲劳的', ['疲倦的；疲劳的', '精确的；准确的', '宽阔的；广阔的', '昂贵的；价格高的']),
  fixture('shelter', 'ˈʃeltə', 'NOUN', '庇护所；遮蔽处', ['庇护所；遮蔽处', '道路；路径', '宴会；盛宴', '插图；图解']),
  fixture('stumble', 'ˈstʌmbl', 'VERB', '绊脚；跌跌撞撞地走', ['绊脚；跌跌撞撞地走', '歌唱；吟唱', '埋葬；掩埋', '启发；启迪']),
  fixture('brief', 'briːf', 'ADJ', '短暂的；简短的', ['短暂的；简短的', '柔软的；松软的', '偏远的；难以到达的', '宽松的；不紧的']),
  fixture('dread', 'dred', 'VERB', '非常害怕；惧怕', ['非常害怕；惧怕', '讨论；商议', '悬挂；垂下', '庆祝；庆贺']),
  fixture('faint', 'feɪnt', 'ADJ', '微弱的；不清楚的', ['微弱的；不清楚的', '顺滑的；光滑的', '丰富的；充足的', '热烈的；热情的']),
  fixture('murmur', 'ˈmɜːmə', 'VERB', '低声说；轻声抱怨', ['低声说；轻声抱怨', '起身；站起来', '保留；继续持有', '交换；互换']),
];
