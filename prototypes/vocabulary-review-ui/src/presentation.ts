// Readict's concise POS labels, adapted from readict-app 8bf7854 sense-groups.ts.
const labels: Record<string, string> = {
  NOUN: 'n.', VERB: 'v.', ADJ: 'adj.', ADV: 'adv.', PREP: 'prep.', PRON: 'pron.',
  CONJ: 'conj.', DET: 'det.', AUX: 'aux.', MODAL: 'modal v.', INTERJ: 'interj.',
  NUM: 'num.', ARTICLE: 'art.', PHRASE: 'phr.', 'PHRASAL VERB': 'phr. v.', ABBR: 'abbr.',
};
export const partOfSpeech = (pos?: string) => labels[pos ?? ''] ?? '';
