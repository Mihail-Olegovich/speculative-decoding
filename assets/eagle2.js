// Conditional probabilities in two illustrative contexts. Each pair sums to one.
const contexts = [
  [[0.60, 0.40], [0.60, 0.40], [0.55, 0.45], [0.65, 0.35], [0.75, 0.25]],
  [[0.95, 0.05], [0.90, 0.10], [0.55, 0.45], [0.90, 0.10], [0.80, 0.20]]
];
const words = [['на', 'под'], ['ковре', 'стуле'], ['столом', 'окном'], ['.', 'и'], ['.', 'и']];
const rows = [[30, 78], [18, 48], [68, 90], [9, 29], [47, 65]];
const width = 2;
const budget = 6;
const demo = document.querySelector('#tree-demo');
const prefix = demo.querySelector('select');
const buttons = [...demo.querySelectorAll('button')];
const edges = demo.querySelector('svg');
const labels = demo.querySelector('.path-nodes');
const caption = demo.querySelector('#tree-reading');
const decimal = new Intl.NumberFormat('ru-RU', {maximumFractionDigits: 3});
let step = 0;

function ranked(nodes) {
  return [...nodes].sort((a, b) => b.value - a.value || a.depth - b.depth);
}

function makeTree(context) {
  function children(group, parent) {
    return words[group].map((word, index) => {
      const depth = parent ? parent.depth + 1 : 1;
      const confidence = context[group][index];
      return {
        word, parent, depth, confidence, y: rows[group][index],
        x: (depth - 0.5) * 100 / 3,
        // The example uses decimal fractions. Preserve exact ties between paths.
        value: Number(((parent?.value ?? 1) * confidence).toFixed(8))
      };
    });
  }
  const first = children(0, null);
  const second = first.flatMap((node, i) => children(i + 1, node));
  const expanded = ranked(second).slice(0, width);
  const third = expanded.flatMap((node, i) => children(i + 3, node));
  const nodes = [...first, ...second, ...third];
  return {nodes, expanded, selected: ranked(nodes).slice(0, budget)};
}

function draw() {
  const context = prefix.selectedIndex;
  const {nodes, expanded, selected} = makeTree(contexts[context]);
  edges.replaceChildren();
  labels.replaceChildren();
  for (const node of nodes.filter(node => node.depth <= step + 1)) {
    const included = selected.includes(node);
    const state = step === 3 ? (included ? 'selected' : 'dropped') :
      ((step === 0 && node.depth === 1) || (step === 1 && expanded.includes(node)) ? 'expand' : 'candidate');
    if (node.parent) {
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', node.parent.x);
      line.setAttribute('y1', node.parent.y);
      line.setAttribute('x2', node.x);
      line.setAttribute('y2', node.y);
      line.setAttribute('class', state);
      edges.append(line);
    }
    const card = document.createElement('div');
    card.className = 'path-token ' + state;
    card.style.left = node.x + '%';
    card.style.top = node.y + '%';
    const token = document.createElement('b');
    token.textContent = node.word;
    const score = document.createElement('span');
    score.textContent = decimal.format(node.value);
    const status = {selected:'на проверку', dropped:'вне отбора', expand:'продолжить', candidate:'кандидат'};
    const ancestors = [];
    for (let n = node; n; n = n.parent) ancestors.unshift(n.word);
    card.setAttribute('role','img');
    card.setAttribute('aria-label', ancestors.join(' ').replace(' .', '.') + ' — оценка пути ' + score.textContent + ', ' + status[state]);
    card.title = 'Вероятность токена ' + decimal.format(node.confidence) + ' · оценка пути ' + score.textContent;
    card.append(token, score);
    labels.append(card);
  }
  const notes = [
    'На первом уровне оценка пути совпадает с вероятностью самого токена. Оба узла выделены для следующего прохода.',
    'У двух выделенных узлов наибольшие оценки второго уровня. Черновик продолжит «ковре» и «стуле». Кандидаты после «под» остаются в дереве.',
    'За один проход добавились четыре кандидата. Две точки занимают разные узлы. У каждой свой префикс и своя оценка пути.',
    context === 0
      ? 'Синим выделены шесть узлов для проверки. Шестое место досталось «столом» (0,22). Точка после «стуле» (0,18) в бюджет не вошла.'
      : 'В этом контексте все шесть выбранных узлов начинаются с «на». Даже шестой узел — точка после «стуле» (0,076) — опережает «под» (0,05).'
  ];
  caption.textContent = notes[step];
  buttons.forEach((button, index) => button.setAttribute('aria-pressed', String(index === step)));
}

buttons.forEach((button, index) => button.addEventListener('click', () => {
  step = index;
  draw();
}));
prefix.addEventListener('change', draw);
draw();
demo.hidden = false;
