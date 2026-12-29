const demo = document.querySelector('#batch-demo');
const controls = demo.querySelector('.batch-controls');
const view = demo.querySelector('.batch-view');
const lanes = demo.querySelector('.batch-lanes');
const legend = demo.querySelector('.batch-legend');
const note = demo.querySelector('.batch-note');

// Each row has its own KV cache. The first input is the most recently sampled token.
const requests = [
  {name: 'А', anchor: 'a₀', draft: ['a', 'b', 'c'], accepted: 3, extra: 'd', finished: true, label: 'бонус'},
  {name: 'Б', anchor: 'x₀', draft: ['x', 'y'], accepted: 1, extra: 'z', label: 'замена для y'},
  {name: 'В', anchor: 'v₀', draft: [], accepted: 0, extra: 'v', label: 'обычный токен'},
];

const stages = [
  {
    left: 'Вход основной модели',
    right: 'Позиций в батче',
    legend: [['anchor', 'Уже выбран'], ['draft', 'Кандидат']],
    heading: 'На входе 8 позиций',
    text: 'У А один известный токен и три кандидата, у Б — один и два. Для В достаточно одного известного токена. Эти 4 + 3 + 1 позиции входят в общий проход основной модели.',
  },
  {
    left: 'Один проход основной модели',
    right: 'Новые токены ответа',
    legend: [['accepted', 'Принят'], ['rejected', 'Отклонён'], ['target', 'Выбран основной моделью']],
    heading: 'В ответах появилось 4 + 2 + 1 = 7 токенов',
    text: 'Для А модель принимает все три кандидата и добавляет бонусный токен d. Для Б она принимает x, отклоняет y и выбирает ему на замену z. Для В модель сразу генерирует v.',
  },
  {
    left: 'Результат прошлого шага',
    right: 'Состав следующего батча',
    legend: [['new', 'Новый запрос'], ['ongoing', 'Продолжение запроса']],
    heading: 'А завершён, в батч входит Г',
    text: 'Токен d завершил ответ на запрос А. Движок берёт из очереди новый запрос Г. Для Б и В следующий шаг начинается с обработки последних выбранных токенов z и v соответственно.',
  },
];

function item(text, className) {
  const element = document.createElement('span');
  element.className = className;
  element.textContent = text;
  return element;
}

function renderBatch(index) {
  const stage = stages[index];
  [...controls.children].forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
  view.querySelector('.batch-left').textContent = stage.left;
  view.querySelector('.batch-right').textContent = stage.right;
  lanes.replaceChildren();
  requests.forEach(request => {
    const row = document.createElement('div');
    row.className = 'batch-row';
    const input = document.createElement('div');
    const output = document.createElement('div');
    input.className = output.className = 'batch-run';
    row.append(item(request.name, 'batch-id'), input, output);

    if (index === 2) {
      const finished = request.finished;
      input.append(item(request.extra, 'batch-token target'), item(finished ? 'Ответ завершён' : 'Ответ продолжается', 'batch-label'));
      output.append(item(finished ? 'Г' : request.name, 'batch-token ' + (finished ? 'new' : 'ongoing')),
        item(finished ? 'Из очереди' : 'Следующий шаг после ' + request.extra, 'batch-label'));
    } else {
      input.append(item(request.anchor, 'batch-token anchor'));
      request.draft.forEach((word, position) => {
        const accepted = position < request.accepted;
        const state = accepted ? 'accepted' : 'rejected';
        input.append(item(word, 'batch-token ' + (index === 0 ? 'draft' : state)));
        if (index === 1 && accepted) output.append(item(word, 'batch-token accepted'));
      });
      if (index === 0) {
        const size = request.draft.length;
        output.append(item(size ? '1 + ' + size + ' = ' + (size + 1) : '1', 'batch-sum'));
      } else {
        output.append(item(request.extra, 'batch-token target'), item(request.label, 'batch-label'));
      }
    }
    lanes.append(row);
  });
  legend.replaceChildren(...stage.legend.map(([state, label]) => item(label, state)));
  note.querySelector('strong').textContent = stage.heading;
  note.querySelector('p').textContent = stage.text;
}

[...controls.children].forEach((button, index) => {
  button.addEventListener('click', () => renderBatch(index));
});
renderBatch(0);
controls.hidden = false;
view.hidden = false;
