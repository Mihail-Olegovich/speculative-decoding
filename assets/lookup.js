const promptLines = [
  'Вчера поезд в Омск прибыл вовремя .',
  'Сегодня поезд в Омск опоздал на час .',
  'Завтра поезд в Омск отменили .',
].map(line => line.split(' '));
const prefix = ['Итог', ':', 'Сегодня', 'поезд', 'в', 'Омск'];
const lookup = document.querySelector('#lookup-demo');

function token(word, state = '') {
  const item = document.createElement('span');
  item.textContent = word;
  item.className = state;
  return item;
}

// Use the first eligible earlier occurrence at the longest available length.
function matchSuffix(tokens, maxWindow, count) {
  for (let size = maxWindow; size > 0; size--) {
    const suffix = tokens.slice(-size);
    for (let start = 0; start + size < tokens.length - size; start++) {
      const after = start + size;
      if (after + count > tokens.length) break;
      if (suffix.every((word, i) => tokens[start + i] === word)) {
        return {start, after, size, draft: tokens.slice(after, after + count)};
      }
    }
  }
  return null;
}

function renderLookup() {
  const maxWindow = Number(lookup.querySelector('#lookup-window').value);
  const count = Number(lookup.querySelector('#lookup-length').value);
  const match = matchSuffix([...promptLines.flat(), ...prefix], maxWindow, count);
  const history = lookup.querySelector('.lookup-history');
  history.replaceChildren();
  let index = 0;
  for (const line of promptLines) {
    const row = document.createElement('div');
    row.className = 'token-run';
    for (const word of line) {
      let state = '';
      if (match && index >= match.start && index < match.after) state = 'hit';
      if (match && index >= match.after && index < match.after + count) state = 'proposal';
      row.append(token(word, state));
      index++;
    }
    history.append(row);
  }
  const answer = lookup.querySelector('.lookup-answer');
  answer.replaceChildren(...prefix.map((word, i) => token(word, match && i >= prefix.length - match.size ? 'hit' : '')));
  const note = lookup.querySelector('.lookup-caption');
  if (!match) {
    note.textContent = 'Совпадения нет. Следующий токен выбирает основная модель.';
    return;
  }
  answer.append(...match.draft.map(word => token(word, 'proposal')));
  const lead = maxWindow > match.size ? 'Фрагмент «: Сегодня поезд в Омск» в промпте не встречается. Убираем двоеточие слева. ' : '';
  const source = match.start < promptLines[0].length ? 'в первом' : 'во втором';
  note.textContent = lead + 'Первое совпадение «' + prefix.slice(-match.size).join(' ') +
    '» — ' + source + ' сообщении. Копируем «' + match.draft.join(' ') + '».';
}
lookup.querySelector('.lookup-controls').hidden = false;
lookup.addEventListener('change', renderLookup);
renderLookup();

const suffixDemo = document.querySelector('#suffix-demo');
const limitSelect = suffixDemo.querySelector('#tree-limit');
const stageNames = ['Где ищем', 'Отбор узлов', 'Сравнение', 'Проверка'];
const steps = suffixDemo.querySelector('.lookup-steps');
let stage = 0;

// The two indexes share the same matched suffix. Counts refer to continuations only.
const local = promptLines.map(line => ({words: line.slice(4), count: 1}));
const globalHistory = [
  {words: ['опоздал', 'на', 'час'], count: 5},
  {words: ['опоздал', 'на', 'день'], count: 2},
  {words: ['прибыл', 'вовремя'], count: 2},
  {words: ['прибыл', 'утром'], count: 1},
];
function continuationTree(history) {
  const root = {count: 0, children: [], score: 1};
  for (const {words, count} of history) {
    let parent = root;
    for (const word of words) {
      let node = parent.children.find(child => child.word === word);
      if (!node) {
        node = {word, parent, children: [], count: 0};
        parent.children.push(node);
      }
      node.count += count;
      parent = node;
    }
  }
  const nodes = [];
  function visit(parent) {
    const total = parent.children.reduce((sum, child) => sum + child.count, 0);
    for (const child of parent.children) {
      child.score = parent.score * child.count / total;
      nodes.push(child);
      visit(child);
    }
  }
  visit(root);
  return {root, nodes};
}

function expand(root, limit) {
  const available = [...root.children];
  const selected = [];
  while (selected.length < limit && available.length) {
    available.sort((a, b) => b.score - a.score);
    const next = available.shift();
    selected.push(next);
    available.push(...next.children);
  }
  return {selected, score: selected.reduce((sum, node) => sum + node.score, 0)};
}
const localTree = continuationTree(local);
const globalTree = continuationTree(globalHistory);
const format = new Intl.NumberFormat('ru', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const nodePositions = {
  'опоздал': [220, 54], 'на': [402, 54], 'час': [604, 26], 'день': [604, 82],
  'прибыл': [220, 164], 'вовремя': [402, 136], 'утром': [402, 192],
};
const svg = suffixDemo.querySelector('.suffix-tree');
const ns = 'http://www.w3.org/2000/svg';
function shape(tag, attrs, content) {
  const item = document.createElementNS(ns, tag);
  for (const [key, value] of Object.entries(attrs)) item.setAttribute(key, value);
  if (content) item.textContent = content;
  return item;
}
for (const node of globalTree.nodes) {
  const [x, y] = nodePositions[node.word];
  const [px, py] = node.parent === globalTree.root ? [59, 109] : nodePositions[node.parent.word];
  const left = px + (node.parent === globalTree.root ? 56 : 75);
  const right = x - 75;
  const mid = (left + right) / 2;
  node.edge = shape('path', {d: 'M'+left+' '+py+' C'+mid+' '+py+' '+mid+' '+y+' '+right+' '+y});
  svg.querySelector('.tree-lines').append(node.edge);
  node.group = shape('g', {transform: 'translate('+x+' '+y+')'});
  node.group.append(
    shape('rect', {x: -75, y: -21, width: 150, height: 42, rx: 7}),
    shape('text', {x: -16, y: 0}, node.word),
    shape('text', {x: 50, y: 0, class: 'tree-percent'}, Math.round(node.score * 100) + '%')
  );
  svg.querySelector('.tree-labels').append(node.group);
}

const panels = {
  matches: suffixDemo.querySelector('#matches'),
  tree: suffixDemo.querySelector('#tree-example'),
  scores: suffixDemo.querySelector('#scores'),
};
const caption = suffixDemo.querySelector('.lookup-caption');
const nodeSteps = suffixDemo.querySelector('.node-steps');
const result = suffixDemo.querySelector('.suffix-result');
const legend = suffixDemo.querySelector('.tree-key');
const verified = ['опоздал', 'на', 'час'];
let pickedCount = 1;

function renderMatches(selector, history) {
  const panel = suffixDemo.querySelector(selector);
  for (const {words, count} of history) {
    const row = document.createElement('div');
    row.append(token('в Омск', 'hit'), token(words.join(' ').replace(' .', '.')), token('×' + count, 'occurrences'));
    panel.append(row);
  }
}
renderMatches('#prompt-matches', local);
renderMatches('#history-matches', globalHistory);

function explain(title, description) {
  caption.querySelector('strong').textContent = title;
  caption.querySelector('p').textContent = description;
}

function renderScores(source, draft, winner) {
  const card = panels.scores.querySelector('[data-source="' + source + '"]');
  const title = card.querySelector('h3');
  card.replaceChildren(title);
  card.classList.toggle('winner', winner);
  for (const node of draft.selected) {
    const words = [];
    for (let current = node; current.parent; current = current.parent) words.unshift(current.word);
    const line = document.createElement('div');
    line.className = 'score-line';
    const value = source === 'local' ? '⅓' : format.format(node.score);
    line.append(token(words.join(' ').replace(' .', '.')), token(value));
    card.append(line);
  }
  const total = document.createElement('strong');
  total.textContent = 'SCORE = ' + format.format(draft.score);
  card.append(total);
}

function showSelection(draft) {
  const explanations = [
    ['Первым берём «опоздал»', 'Из 10 фраз со словами «в Омск» семь продолжались словом «опоздал», три — словом «прибыл». Сравниваем 70% и 30%. Выбираем «опоздал». Теперь можно рассмотреть и следующий токен этой ветви.'],
    ['Вторым берём «на»', 'Во всех семи примерах после «опоздал» идёт «на». Вся цепочка «опоздал на» встречается в 7 из 10 случаев. Она по-прежнему опережает «прибыл» с его 3 из 10.'],
    ['Третьим берём «час»', 'Теперь доступны «час», «день» и «прибыл». Из десяти фраз пять содержат «опоздал на час», две — «опоздал на день», ещё три — «прибыл». Выбираем путь с частотой 50%.'],
    ['Четвёртым берём «прибыл»', 'Остались «прибыл» с частотой 30% и «день» с частотой пути 20%. Выгоднее начать ещё одну ветвь. «Прибыл» стоит сразу после «в Омск», на той же позиции, что и «опоздал».'],
    ['Пятым берём «день»', 'После добавления «прибыл» доступны ещё два слова. Пути «опоздал на день» и «прибыл вовремя» встречались по два раза, «прибыл утром» — один раз. При равенстве оценок в этом примере берём узел, который стал доступен раньше.'],
    ['Шестым берём «вовремя»', 'Из десяти примеров в двух поезд «прибыл вовремя», а в одном «прибыл утром». Выбираем «вовремя». В поддереве шесть токенов, распределённых между несколькими продолжениями.'],
  ];
  nodeSteps.replaceChildren(token('Отобрано узлов'));
  draft.selected.forEach((node, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = String(index + 1);
    button.setAttribute('aria-label', 'Шаг ' + (index + 1) + ' · ' + node.word);
    button.setAttribute('aria-pressed', String(index + 1 === pickedCount));
    button.addEventListener('click', () => {
      pickedCount = index + 1;
      renderTree();
      nodeSteps.querySelector('[aria-pressed=true]').focus({preventScroll: true});
    });
    nodeSteps.append(button);
  });
  const [title, detail] = explanations[pickedCount - 1];
  explain(title, detail + (pickedCount === draft.selected.length ? ' Лимит исчерпан.' : ' Выберите следующий номер, чтобы продолжить отбор.'));
}

function renderTree() {
  const limit = Number(limitSelect.value);
  const localDraft = expand(localTree.root, limit);
  const globalDraft = expand(globalTree.root, limit);
  const checking = stage === 3;
  panels.matches.hidden = stage !== 0;
  panels.tree.hidden = stage !== 1 && !checking;
  panels.scores.hidden = stage !== 2;
  suffixDemo.querySelector('#budget-control').hidden = stage === 0;
  nodeSteps.hidden = checking;
  for (const [index, button] of [...steps.children].entries()) {
    button.setAttribute('aria-pressed', String(index === stage));
  }
  if (stage === 0) {
    explain('Откуда взялись две группы фраз?',
      'Первая группа — три сообщения из промпта выше. В каждом «в Омск» встречается один раз. Вторая группа — фрагменты ответов, которые модель закончила раньше. Из десяти совпадений пять продолжились словами «опоздал на час», ещё два — «опоздал на день». Поэтому первый токен «опоздал» встречается семь раз из десяти.');
    return;
  }
  if (stage === 2) {
    const globalWins = globalDraft.score > localDraft.score;
    renderScores('local', localDraft, !globalWins);
    renderScores('global', globalDraft, globalWins);
    explain('Какое поддерево отправить на проверку?',
      'В каждой строке показан путь до одного выбранного узла. В промпте на каждый путь приходится одно из трёх совпадений. В прошлых ответах несколько путей встречаются чаще. Складываем оценки в каждой колонке. При одинаковом лимите оценки составляют ' +
      format.format(globalDraft.score) + ' по прошлым ответам и ' + format.format(localDraft.score) +
      ' по промпту. Выбираем поддерево из прошлых ответов.');
    return;
  }

  const selected = checking ? globalDraft.selected : globalDraft.selected.slice(0, pickedCount);
  let parent = globalTree.root;
  const accepted = [];
  if (checking) {
    for (const word of verified) {
      const next = parent.children.find(node => node.word === word);
      if (!selected.includes(next)) break;
      accepted.push(next);
      parent = next;
    }
  }
  for (const node of globalTree.nodes) {
    let appearance = 'outside';
    if (selected.includes(node)) appearance = 'chosen';
    if (accepted.includes(node)) appearance = 'confirmed';
    if (!checking && node === selected.at(-1)) appearance = 'current';
    node.group.setAttribute('class', appearance);
    node.edge.setAttribute('class', appearance);
  }
  const focus=(checking?accepted:selected).at(-1)?.group;
  if(focus){
    const pane=focus.closest('.suffix-pan');
    const target=focus.getBoundingClientRect(),box=pane.getBoundingClientRect();
    if(target.right>box.right-6||target.left<box.left+6){
      pane.scrollBy({left:target.left+target.width/2-box.left-box.width/2,
        behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    }
  }
  legend.replaceChildren();
  if (checking) {
    legend.append(token('Принятый путь', 'yes'), token('Другие кандидаты', 'kept'), token('Вне бюджета'));
  } else {
    legend.append(token('Добавили сейчас', 'new'), token('Уже выбрали', 'kept'), token('Остальные узлы'));
  }
  result.replaceChildren();
  if (!checking) {
    showSelection(globalDraft);
    return;
  }
  result.append(...prefix.slice(-4).map(word => token(word)), ...accepted.map(node => token(node.word, 'confirmed')));
  const acceptedWords = accepted.map(node => node.word).join(' ');
  const reason = limit === 2
    ? 'В бюджет вошли только «опоздал» и «на». Токен «час» не предлагали, поэтому он не входит в зелёную часть ответа.'
    : 'В этом примере после «в Омск» основная модель выбирает «опоздал». Ветка «прибыл» сразу отпадает. Следующие два выбора модели — «на» и «час».';
  explain('В ответ добавляем «' + acceptedWords + '»', 'Основная модель проверяет выбранные узлы одним проходом. ' +
    reason + ' Принятые токены пополняют локальное дерево.');
}

stageNames.forEach((name, index) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = name;
  button.addEventListener('click', () => {
    if (index === 1 && stage !== 1) pickedCount = 1;
    stage = index;
    renderTree();
  });
  steps.append(button);
});
steps.hidden = false;
limitSelect.addEventListener('change', () => {
  pickedCount = Number(limitSelect.value);
  renderTree();
});
renderTree();
