const markovDemo = document.querySelector('#markov-demo');
const choices = markovDemo.querySelectorAll('[data-predecessor]');
const candidates = [
  {token: 'course', base: 2.4, bias: {of: 0.8, no: -0.4}},
  {token: 'problem', base: 2.6, bias: {of: -0.5, no: 0.7}},
];
const logitFormat = new Intl.NumberFormat('ru', {minimumFractionDigits: 1, maximumFractionDigits: 1});
const biasFormat = new Intl.NumberFormat('ru', {minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'always'});
const decimal = new Intl.NumberFormat('ru', {maximumFractionDigits: 1});
const percent = new Intl.NumberFormat('ru', {style: 'percent', maximumFractionDigits: 0});

function renderMarkov(predecessor) {
  const logits = candidates.map(candidate => candidate.base + candidate.bias[predecessor]);
  const winner = logits.indexOf(Math.max(...logits));
  candidates.forEach(({token, bias}, index) => {
    const row = markovDemo.querySelector('[data-candidate="' + token + '"]');
    row.cells[2].textContent = biasFormat.format(bias[predecessor]);
    row.cells[3].textContent = logitFormat.format(logits[index]);
    row.classList.toggle('ds-winner', index === winner);
  });
  const selected = candidates[winner].token;
  markovDemo.querySelector('[data-first]').textContent = predecessor;
  markovDemo.querySelector('[data-second]').textContent = selected;
  markovDemo.querySelector('.ds-caption').textContent =
    'После «' + predecessor + '» выше логит «' + selected + '». В примере показаны два токена словаря и условные логиты.';
  choices.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.predecessor === predecessor)));
}

choices.forEach(button => button.addEventListener('click', () => renderMarkov(button.dataset.predecessor)));
markovDemo.querySelector('.ds-controls').hidden = false;

const budgetDemo = document.querySelector('#budget-demo');
const profiles = {
  spare: [100, 99, 98, 96, 94, 92, 90],
  busy: [100, 95, 85, 78, 66, 55, 49],
};
const requests = [
  {name: 'A', confidence: [0.9, 0.8, 0.5]},
  {name: 'B', confidence: [0.8, 0.4, 0.5]},
];
const ranked = requests.flatMap(({name, confidence}) => {
  let survival = 1;
  return confidence.map((conditional, index) => {
    survival *= conditional;
    return {name, position: index + 1, survival};
  });
}).sort((left, right) => right.survival - left.survival || left.position - right.position);
const body = budgetDemo.querySelector('tbody');
const metrics = Array.from(budgetDemo.querySelectorAll('thead th'), th=>th.textContent).slice(1);
const profileButtons = budgetDemo.querySelectorAll('[data-profile]');

function renderBudget(profile) {
  const sps = profiles[profile];
  const lengths = Object.fromEntries(requests.map(({name}) => [name, 0]));
  const baseline = requests.length;
  let expectedTokens = baseline;
  let bestThroughput = baseline * sps[0];
  const rows = [
    {label: 'Без черновика', chance: '—', batchSize: baseline, rate: sps[0], throughput: bestThroughput},
  ];
  for (const [index, candidate] of ranked.entries()) {
    const rate = sps[index + 1];
    expectedTokens += candidate.survival;
    const throughput = expectedTokens * rate;
    const stop = throughput <= bestThroughput;
    rows.push({
      label: candidate.name + ' · позиция ' + candidate.position + (stop ? ' · стоп' : ''),
      chance: percent.format(candidate.survival),
      batchSize: baseline + index + 1,
      rate,
      throughput,
      stop,
    });
    if (stop) break;
    bestThroughput = throughput;
    lengths[candidate.name] = candidate.position;
  }

  body.replaceChildren();
  rows.forEach(({label, chance, batchSize, rate, throughput, stop}, index) => {
    const row = body.insertRow();
    const header = document.createElement('th');
    header.scope = 'row';
    header.textContent = label;
    row.append(header);
    [chance, batchSize, rate, decimal.format(throughput)].forEach((value,i) => {
      const cell = row.insertCell();
      cell.dataset.label = metrics[i];
      cell.textContent = value;
    });
    row.classList.toggle('ds-stopped', Boolean(stop));
    row.classList.toggle('ds-winner', throughput === bestThroughput);
    if (throughput === bestThroughput && index > 0) header.textContent += ' · бюджет';
  });
  const result = 'На проверку: A — ' + lengths.A + ', B — ' + lengths.B + ' черновых токенов.';
  const reason = rows.at(-1).stop ? ' Следующее добавление снизило ожидаемый throughput.' : ' При этом профиле выгодно проверить оба блока целиком.';
  budgetDemo.querySelector('.ds-caption').textContent = result + reason + ' Значения профиля условные.';
  profileButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.profile === profile)));
}

profileButtons.forEach(button => button.addEventListener('click', () => renderBudget(button.dataset.profile)));
renderBudget('busy');
budgetDemo.querySelector('.ds-controls').hidden = false;
