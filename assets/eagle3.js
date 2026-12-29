const inferenceSteps = [
  ['Вход', 'Две позиции в префиксе', 'Основная модель получает «How can». Таблица эмбеддингов даёт по вектору для каждого токена. Слева на схеме две позиции идут параллельно снизу вверх.'],
  ['Low', 'Сохраняем признаки нижнего слоя', 'Первые блоки декодера обработали оба эмбеддинга. Сохраняем два скрытых состояния этого слоя. Первое относится к «How», второе уже учитывает весь префикс «How can». На схеме они обозначены буквой l.'],
  ['Mid', 'Сохраняем признаки среднего слоя', 'Те же две позиции прошли ещё несколько блоков. Сохраняем их состояния на средней глубине — m для «How» и m для «can». Признаки нижнего слоя понадобятся вместе с ними.'],
  ['High', 'Сохраняем признаки верхнего слоя', 'На верхнем уровне сохраняем h для обеих позиций. Основная модель завершает обычный проход. По выходу последней позиции LM head даёт распределение следующего токена, из которого в примере выбран «I».'],
  ['Concat', 'Собираем три уровня отдельно для каждой позиции', 'Центральный столбец читается сверху вниз. В левом наборе собраны три признака «How», в правом — три признака «can». Для каждого токена конкатенация даёт вектор ширины 3d. Общий линейный слой FC сжимает его до d. Эти два вектора g переходят в черновик.'],
  ['Шаг 1', 'Черновик предлагает «do»', 'Справа внизу две пары со сдвигом на один токен. К признаку «How» добавляем эмбеддинг «can», к признаку «can» — эмбеддинг выбранного «I». Слой FC сжимает каждую пару, а блок декодера учитывает историю. С последней позиции берём состояние a для «I». После LM head и выборки получаем «do».'],
  ['Шаг 2', 'Состояние после «I» возвращается на вход', 'Основная модель выбрала «I», но ещё не обработала его. Поэтому признака g для «I» у нас нет. К прежним позициям добавляется пара из собственного состояния черновика после «I» и эмбеддинга «do». Тот же блок вычисляет состояние после «do», а LM head даёт распределение, из которого выбираем «it».'],
  ['Шаг 3', 'К истории добавляется ещё одна пара', 'Теперь на вход идут состояние черновика после «do» и эмбеддинг «it». Это четвёртая пара в верхнем ряду. Первые две опираются на признаки основной модели, следующие две — на состояния самого черновика. Так он может продолжать эту ветвь до проверки.']
];
const maskSteps = [
  ['Исходный текст', 'Три префикса в одном проходе', 'У каждого слова есть доступ к себе и словам слева. Последняя строка видит «How can I», средняя — «How can». Черновик строит прогноз для каждого из этих префиксов одновременно.'],
  ['Первая имитация', 'Три продолжения на разных ветвях', 'Вычисленные состояния возвращаются на вход. «are» продолжает «How», «we» — «How can», «do» — «How can I». В блоке новых ключей у каждой строки отмечена только собственная позиция. Так в одном проходе можно обработать все три продолжения, сохранив контекст каждого.'],
  ['Вторая имитация', 'Ещё одно собственное состояние на входе', 'На ветви «we» появилось «help», на ветви «are» — «you», на ветви «do» — «it». Каждый запрос сохраняет доступ к своему исходному префиксу, предыдущему слову своей ветви и текущей позиции. Поэтому справа появилась ещё одна диагональ.']
];

function makeStepper(figure, steps, render) {
  const controls = figure.querySelector('.e3-steps');
  const caption = figure.querySelector('.e3-caption');
  const buttons = steps.map(([label], index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.addEventListener('click', () => select(index));
    controls.append(button);
    return button;
  });
  function select(index) {
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    caption.querySelector('h3').textContent = steps[index][1];
    caption.querySelector('p').textContent = steps[index][2];
    render(index);
  }
  controls.hidden = false;
  select(0);
}

const inference = document.querySelector('#inference-demo');
const viewport = inference.querySelector('.pipeline-scroll');
makeStepper(inference, inferenceSteps, step => {
  inference.querySelectorAll('[data-appear]').forEach(group => {
    const pending = Number(group.dataset.appear) > step;
    group.classList.toggle('pending', pending);
    group.setAttribute('aria-hidden', String(pending));
  });
  const fraction = step < 4 ? 0 : step === 4 ? 0.44 : 1;
  viewport.scrollTo({
    left: fraction * (viewport.scrollWidth - viewport.clientWidth),
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
  });
});

// Each column is a key. Within a simulated round, the three columns are
// independent continuations from three different lengths of training prefix.
const groups = [
  ['How', 'can', 'I'],
  ['are', 'we', 'do'],
  ['you', 'help', 'it']
];
const groupLabels = ['Текст', 'Прогноз 1', 'Прогноз 2'];
const mask = document.querySelector('#mask-demo');
const table = mask.querySelector('table');
const path = mask.querySelector('.mask-path div');
let selectedRow = 1;

function chip(word, group) {
  const chip = document.createElement('span');
  chip.className = 'key-chip group-' + group;
  chip.textContent = word;
  return chip;
}

function showMask(step) {
  const keys = groups.slice(0, step + 1);
  table.replaceChildren();
  const head = table.createTHead();
  const bands = head.insertRow();
  const labels = head.insertRow();
  const corner = document.createElement('th');
  corner.textContent = 'Запрос';
  corner.rowSpan = 2;
  corner.scope = 'col';
  bands.append(corner);
  keys.forEach((words, group) => {
    const band = document.createElement('th');
    band.colSpan = words.length;
    band.textContent = groupLabels[group];
    band.className = 'key-band group-' + group;
    bands.append(band);
    for (const word of words) {
      const label = document.createElement('th');
      label.scope = 'col';
      label.append(chip(word, group));
      labels.append(label);
    }
  });
  const body = table.createTBody();
  function select(rowIndex) {
    selectedRow = rowIndex;
    Array.from(body.rows).forEach((row, i) => {
      row.classList.toggle('selected-row', i === rowIndex);
      row.querySelector('button').setAttribute('aria-pressed', String(i === rowIndex));
    });
    path.replaceChildren();
    const context = [...keys[0].slice(0, rowIndex + 1).map(word => [word, 0]),
      ...keys.slice(1).map((words, index) => [words[rowIndex], index + 1])];
    context.forEach(([word, group]) => path.append(chip(word, group)));
  }
  groups[step].forEach((query, rowIndex) => {
    const row = body.insertRow();
    const header = document.createElement('th');
    header.scope = 'row';
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = query;
    button.setAttribute('aria-label', 'Контекст для «' + query + '»');
    button.addEventListener('click', () => select(rowIndex));
    header.append(button);
    row.append(header);
    keys.forEach((words, group) => {
      words.forEach((key, index) => {
        const allowed = group === 0 ? index <= rowIndex : index === rowIndex;
        const cell = row.insertCell();
        cell.textContent = allowed ? '✓' : '·';
        cell.className = allowed ? 'allowed group-' + group : 'blocked';
        cell.setAttribute('aria-label', query + ' → ' + key + (allowed ? ' доступен' : ' закрыт'));
      });
    });
  });
  select(selectedRow);
}

mask.querySelector('.mask-content').hidden = false;
makeStepper(mask, maskSteps, showMask);
