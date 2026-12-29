import { VOCAB } from './model.js';
import { lessonData } from './lesson-model.js';

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const treeSteps = [
  ['Исходная фраза', 'Основная модель выбрала «сидит» после «Кот». Это общее начало двух будущих ветвей.'],
  ['Первый проход черновика', 'EAGLE предсказывает признак после «сидит». Из распределения для следующей позиции оставляем два кандидата — «на» и «под».'],
  ['Второй проход черновика', 'EAGLE обрабатывает обе ветви параллельно. После «на» предлагается «ковре», после «под» — «столом». Каждый прогноз зависит от слов своей ветви.'],
  ['Проверка основной моделью', 'В этом примере используется жадный выбор. После «сидит» основная модель выбирает «на», затем «ковре». В ответ входят два кандидата верхней ветви и бонусный токен, выбранный после «ковре».']
];
let treeStep = 0;
function updateTree() {
  const [title, explanation] = treeSteps[treeStep];
  $('#tree-stage').textContent = title;
  $('#tree-note').textContent = explanation;
  $$('.fork-lane span').forEach(node => {
    node.style.visibility = Number(node.dataset.level) <= treeStep ? 'visible' : 'hidden';
  });
  $('.fork').dataset.step = treeStep;
  $('#tree-back').disabled = treeStep === 0;
  $('#tree-next').disabled = treeStep === treeSteps.length - 1;
}
$('#tree-back').onclick = () => { treeStep--; updateTree(); };
$('#tree-next').onclick = () => { treeStep++; updateTree(); };


function selectContinuation(tokenId) {
  const word = VOCAB[tokenId];
  const draft = lessonData(tokenId).draft;
  const probability = draft.probabilities.at(-1)[VOCAB.indexOf('.')];
  $('[data-feature-title]').textContent = `Теперь черновик предсказывает состояние после «Кот сидит на ${word}». По нему LM head оценивает следующее продолжение.`;
  $('#next-prob').value = probability;
  $('#next-value').textContent = probability.toLocaleString('ru-RU', {style: 'percent', maximumFractionDigits: 1});
  $$('[data-word]').forEach(button => {
    button.setAttribute('aria-pressed', String(Number(button.dataset.word) === tokenId));
  });
}
$$('[data-word]').forEach(button => {
  button.addEventListener('click', () => selectContinuation(Number(button.dataset.word)));
});
selectContinuation(3);
updateTree();
