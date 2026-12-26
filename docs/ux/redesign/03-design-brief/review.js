const byId = id => document.getElementById(id);
const storageKey = 'readict-rd03-20261226';
const samples = groups.flatMap(group => group.items);
const ratings = ['喜欢', '只喜欢局部', '一般', '不喜欢'];
const viewer = byId('viewer');
const summary = byId('summary');
let groupIndex = 0;
let imageIndex = 0;
let feedback = { items: {}, extra: '' };

function storageWarning() {
  byId('storage').textContent = '浏览器无法保存选择，请在关闭前复制或下载反馈。';
}

try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (saved?.items && typeof saved.items === 'object') feedback = saved;
} catch {
  storageWarning();
}

function saveFeedback() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(feedback));
  } catch {
    storageWarning();
  }
}

function updateProgress() {
  const rated = samples.filter(item => feedback.items[item.id]?.rating);
  byId('progress').textContent = '已评 ' + rated.length + ' / ' + samples.length;
}

function updateChoices(id) {
  for (const btn of document.querySelectorAll('[data-sample="' + id + '"]')) {
    btn.setAttribute('aria-pressed', feedback.items[id].rating === btn.textContent);
  }
  updateProgress();
}

function addChoices(container, id) {
  container.setAttribute('aria-label', '评价 ' + id);
  container.replaceChildren();
  for (const rating of ratings) {
    const button = document.createElement('button');
    button.textContent = rating;
    button.dataset.sample = id;
    button.setAttribute('aria-pressed', feedback.items[id].rating === rating);
    button.onclick = () => {
      const vote = feedback.items[id];
      vote.rating = vote.rating === rating ? '' : rating;
      updateChoices(id);
      saveFeedback();
    };
    container.append(button);
  }
}

function showImage(index) {
  const items = groups[groupIndex].items;
  imageIndex = (index + items.length) % items.length;
  const item = items[imageIndex];
  byId('current').textContent = [item.id, item.product, item.caption].join(' · ');
  byId('enlarged').src = item.asset;
  byId('enlarged').alt = item.caption;
  byId('original').href = item.asset;
  addChoices(byId('largeChoices'), item.id);
  if (!viewer.open) viewer.showModal();
}

function showGroup(index) {
  groupIndex = index;
  const group = groups[index];
  const cards = byId('cards');
  cards.replaceChildren();
  cards.classList.toggle('portrait', group.letter === 'E' || group.letter === 'F');
  byId('question').textContent = group.q;
  byId('hint').textContent = group.hint;
  [...byId('tabs').children].forEach((tab, pos) => {
    if (pos === index) tab.setAttribute('aria-current', 'step');
    else tab.removeAttribute('aria-current');
  });
  group.items.forEach((item, position) => {
    const entry = feedback.items[item.id] ??= { rating: '', note: '' };
    const card = byId('sample').content.cloneNode(true);
    const image = card.querySelector('img');
    image.src = item.asset;
    image.alt = item.product + ' · ' + item.caption;
    const picture = card.querySelector('.picture');
    picture.setAttribute('aria-label', '放大 ' + item.id + ' ' + item.product);
    picture.onclick = () => showImage(position);
    card.querySelector('b').textContent = item.id;
    card.querySelector('h2').textContent = item.product;
    card.querySelector('a').href = item.source;
    card.querySelector('a').textContent = item.kind;
    card.querySelector('.subtitle').textContent = item.caption;
    addChoices(card.querySelector('.choices'), item.id);
    const note = card.querySelector('input');
    note.setAttribute('aria-label', item.id + ' 的感受');
    note.value = entry.note;
    note.oninput = () => {
      entry.note = note.value;
      saveFeedback();
    };
    cards.append(card);
  });
  byId('back').disabled = index === 0;
  byId('next').textContent = index === groups.length - 1 ? '汇总反馈' : '下一组 · ' + groups[index + 1].title;
  updateProgress();
  window.scrollTo(0, 0);
}

function updateReport() {
  const lines = ['Readict 界面偏好 · RD-03'];
  for (const sample of samples) {
    const entry = feedback.items[sample.id];
    if (entry?.rating || entry?.note.trim()) {
      lines.push([sample.id, sample.product, entry.rating, entry.note.trim()].filter(Boolean).join(' · '));
    }
  }
  if (feedback.extra.trim()) lines.push('整体感受　' + feedback.extra.trim());
  if (lines.length === 1) lines.push('还没有记录评价。');
  byId('output').value = lines.join('\n');
  byId('message').textContent = '';
}

function showReport() {
  byId('extra').value = feedback.extra;
  updateReport();
  summary.showModal();
}

for (const [index, group] of groups.entries()) {
  const tab = document.createElement('button');
  tab.textContent = group.letter + '　' + group.title;
  tab.onclick = () => showGroup(index);
  byId('tabs').append(tab);
}
byId('back').onclick = () => showGroup(groupIndex - 1);
byId('next').onclick = () => groupIndex === groups.length - 1 ? showReport() : showGroup(groupIndex + 1);
byId('results').onclick = showReport;
byId('previousImage').onclick = () => showImage(imageIndex - 1);
byId('nextImage').onclick = () => showImage(imageIndex + 1);
viewer.onkeydown = event => {
  if (event.key === 'ArrowLeft') showImage(imageIndex - 1);
  if (event.key === 'ArrowRight') showImage(imageIndex + 1);
};
for (const button of document.querySelectorAll('[data-close]')) {
  button.onclick = () => button.closest('dialog').close();
}
byId('extra').oninput = event => {
  feedback.extra = event.target.value;
  updateReport();
  saveFeedback();
};
byId('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(byId('output').value);
    byId('message').textContent = '已复制，可以粘贴到对话。';
  } catch {
    byId('output').select();
    byId('message').textContent = '已选中文字，请使用系统复制。';
  }
};
byId('save').onclick = () => {
  const blob = new Blob(['\uFEFF', byId('output').value], {type: 'text/plain;charset=utf-8'});
  const link = document.createElement('a');
  link.download = 'Readict-RD03-界面偏好.txt';
  link.href = URL.createObjectURL(blob);
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
};
showGroup(0);
