const phases = [
  ['Префикс', 'Основная модель прочитала «Diffusion is good»', 'Голубых квадратов три — по одному на токен префикса. Каждый объединяет скрытые состояния пяти выбранных слоёв на одной позиции. После «good» основная модель выбрала «for».', [14, 15, 207, 180]],
  ['Вход блока', 'Один якорь и три маски', 'Жёлтая позиция — известный «for». Зелёные — три копии специального токена маски, каждая на своей позиции. Через таблицу эмбеддингов основной модели черновик получает четыре входных вектора.', [14, 210, 207, 169]],
  ['Первый слой', 'Один запрос читает и префикс, и свой блок', 'Внутри пунктирной рамки — первый слой черновика. Три голубых признака дают ключи и значения для префикса. Четыре позиции блока дают свои Q, K и V. Внимание собирает информацию, затем MLP обновляет каждую позицию блока.', [256, 79, 286, 300]],
  ['Следующие слои', 'У каждого слоя свой KV-кэш префикса', 'Верхняя линия ведёт от одних и тех же признаков ко всем слоям черновика. Каждый слой применяет к ним собственные проекции K и V. Готовые записи для уже обработанного префикса можно использовать в следующих циклах.', [570, 79, 169, 300]],
  ['LM head', 'Три кандидата готовы одновременно', 'На местах масок общая LM head даёт три распределения по словарю. В примере получились «speculative», «decoding» и конец последовательности.', [765, 79, 170, 300]]
];

const design = document.querySelector('#design-demo');
const focus = design.querySelector('#design-focus');
const map = design.querySelector('.df-map');
const controls = design.querySelector('.df-controls');
const pane = design.querySelector('.df-pan');
function selectPhase(index) {
  const [, heading, note, region] = phases[index];
  for (const [i, button] of [...controls.children].entries()) {
    button.setAttribute('aria-pressed', String(i === index));
  }
  design.querySelector('.df-caption h3').textContent = heading;
  design.querySelector('.df-caption p').textContent = note;
  ['x', 'y', 'width', 'height'].forEach((attr, i) => focus.setAttribute(attr, region[i]));
  const center = (region[0] + region[2] / 2) / map.viewBox.baseVal.width;
  const left = center * map.clientWidth - pane.clientWidth / 2;
  pane.scrollTo({ left, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
}
phases.forEach(([label], index) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  button.addEventListener('click', () => selectPhase(index));
  controls.append(button);
});
controls.hidden = false;
selectPhase(0);

// Match Figure 4: six target keys and three groups of four draft keys.
const words = ['Почему', 'видна', 'полная', 'Луна?', 'Она', 'отражает', 'свет', 'от', 'Солнца', '.'];
const promptSize = 4;
const blockSize = 4;
const blocks = 3;
const contextSize = promptSize + blocks - 1;
const queries = blocks * blockSize;
const table = document.querySelector('.df-table');
const sub = '₁₂₃₄';
function blockToken(position) {
  const block = Math.floor(position / blockSize);
  const offset = position % blockSize;
  return offset === 0 ? 'r' + sub[block] : 'm' + sub[offset - 1];
}
function teacherToken(column) {
  return column < promptSize ? 'p' + sub[column] : 'r' + sub[column - promptSize];
}
function keyType(row, column) {
  const block = Math.floor(row / blockSize);
  if (column < contextSize) return column < promptSize + block ? 'ctx' : 'closed';
  const draftKey = column - contextSize;
  if (Math.floor(draftKey / blockSize) !== block) return 'closed';
  return draftKey % blockSize === 0 ? 'anchor' : 'mask';
}

const head = table.createTHead();
const bands = head.insertRow();
function header(row, text, span, scope) {
  const cell = document.createElement('th');
  cell.colSpan = span;
  cell.scope = scope;
  cell.textContent = text;
  row.append(cell);
  return cell;
}
header(bands, 'Запрос', 1, 'col').rowSpan = 2;
header(bands, 'Признаки учителя', contextSize, 'colgroup');
for (let block = 0; block < blocks; block++) header(bands, 'Блок ' + (block + 1), blockSize, 'colgroup');

let selectedRow = 5;
let selectedColumn = 4;
function addButton(cell, label, accessibleName, onClick) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  button.setAttribute('aria-label', accessibleName);
  button.addEventListener('click', onClick);
  cell.append(button);
  return button;
}
const keyRow = head.insertRow();
const keyButtons = [];
for (let col = 0; col < contextSize + queries; col++) {
  const token = col < contextSize ? teacherToken(col) : blockToken(col - contextSize);
  const source = col < contextSize ? 'учителя' : 'блока ' + (Math.floor((col - contextSize) / blockSize) + 1);
  keyButtons.push(addButton(header(keyRow, '', 1, 'col'), token, 'Ключ ' + source + ' ' + token, () => selectCell(selectedRow, col)));
}
const body = table.createTBody();
const rowButtons = [];
for (let row = 0; row < queries; row++) {
  const tr = body.insertRow();
  const token = blockToken(row);
  const number = Math.floor(row / blockSize) + 1;
  rowButtons.push(addButton(header(tr, '', 1, 'row'), number + ' · ' + token, 'Запрос блока ' + number + ' ' + token, () => selectCell(row, selectedColumn)));
  for (let col = 0; col < keyButtons.length; col++) {
    const cell = tr.insertCell();
    cell.className = keyType(row, col);
    cell.textContent = cell.className === 'closed' ? '·' : '✓';
    cell.addEventListener('click', () => selectCell(row, col));
  }
}
function selectCell(row, col) {
  body.rows[selectedRow].cells[selectedColumn + 1].classList.remove('selected');
  selectedRow = row;
  selectedColumn = col;
  rowButtons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === row)));
  keyButtons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === col)));
  body.rows[row].cells[col + 1].classList.add('selected');
  const block = Math.floor(row / blockSize);
  const anchor = words[promptSize + block];
  const offset = row % blockSize;
  const prefix = offset === 0 ? 'Запрос от якоря «' + anchor + '». ' : 'На этой маске нужно предсказать «' + words[promptSize + block + offset] + '». ';
  const type = keyType(row, col);
  let reason;
  if (col < contextSize) {
    const key = 'Признак «' + words[col] + '» ';
    if (type === 'ctx') reason = key + 'вычислен до якоря «' + anchor + '» и доступен в KV-кэше.';
    else if (col === promptSize + block) reason = key + 'относится к самому якорю. Доступен эмбеддинг якоря внутри блока, а его состояние из основной модели ещё не получено.';
    else reason = key + 'относится к продолжению после якоря. При генерации такого признака в кэше ещё нет.';
  } else if (type === 'closed') {
    reason = 'Ключ принадлежит другому обучающему блоку. У него свой якорь и своя история.';
  } else if (type === 'anchor') {
    reason = 'Токен «' + anchor + '» дан на входе. К его состоянию может обратиться каждая позиция этого блока.';
  } else {
    reason = 'Это состояние маски из того же блока. Двустороннее внимание разрешает его читать, даже если маска стоит правее запроса. Её правильный токен используется только в лоссе.';
  }
  const caption = document.querySelector('#mask-demo .df-caption');
  caption.querySelector('h3').textContent = 'Блок ' + (block + 1) + ' · ' + (type === 'closed' ? 'ключ закрыт' : 'ключ доступен');
  caption.querySelector('p').textContent = prefix + reason;
}
document.querySelector('#mask-interactive').hidden = false;
selectCell(selectedRow, selectedColumn);
