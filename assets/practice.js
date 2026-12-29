const estimate = document.querySelector('#cache-estimate');
const fields = estimate.querySelector('.cache-fields');
const result = estimate.querySelector('output');
const detail = estimate.querySelector('.cache-detail');
const positions = estimate.querySelector('#positions');
const layers = estimate.querySelector('#layers');
const width = estimate.querySelector('#width');
const dtype = estimate.querySelector('#dtype');
const units = ['байт', 'кБ', 'МБ', 'ГБ', 'ТБ', 'ПБ', 'ЭБ'];
const count = new Intl.NumberFormat('ru-RU');
const volume = new Intl.NumberFormat('ru-RU', {maximumFractionDigits: 1});

function updateEstimate() {
  const tokens = positions.valueAsNumber;
  const bytes = Number(dtype.value);
  const total = tokens * layers.valueAsNumber * width.valueAsNumber * bytes;
  if (fields.querySelector(':invalid') || !Number.isFinite(total)) {
    result.textContent = '—';
    detail.textContent = 'Введите число токенов, число слоёв и ширину состояния целыми положительными числами.';
    return;
  }
  let value = total;
  let unitIndex = 0;
  while (value >= 1000 && unitIndex < units.length - 1) {
    value /= 1000;
    unitIndex++;
  }
  result.textContent = volume.format(value) + ' ' + units[unitIndex];
  detail.textContent = [tokens, layers.valueAsNumber, width.valueAsNumber, bytes]
    .map(number => count.format(number)).join(' × ') + ' = ' + count.format(total) + ' байт';
}

fields.addEventListener('input', updateEstimate);
fields.hidden = false;
updateEstimate();

const contextCost = document.querySelector('#context-cost');
const modeButtons = contextCost.querySelectorAll('[data-fixed]');
const effectiveRate = contextCost.querySelector('#effective-rate');
const contextRows = contextCost.querySelectorAll('tbody tr');
const contextSummary = contextCost.querySelector('.context-summary');
const rateNote = contextCost.querySelector('small');
const lengths = [8192, 32768, 131072];
const examplesAt8K = 10000;
const millions = new Intl.NumberFormat('ru-RU', {maximumFractionDigits: 2});
let fixedTokens = false;

function forwardFlops(tokens, length) {
  const linearWeights = 8e9;
  const attentionLayers = 32;
  const hiddenSize = 4096;
  return tokens * (2 * linearWeights + 2 * attentionLayers * hiddenSize * (length + 1));
}

function renderContextCost() {
  const baselineTokens = examplesAt8K * lengths[0];
  const baselineFlops = forwardFlops(baselineTokens, lengths[0]);
  const rate = effectiveRate.valueAsNumber;
  const validRate = effectiveRate.validity.valid && Number.isFinite(rate);
  modeButtons.forEach(button => {
    button.setAttribute('aria-pressed', String((button.dataset.fixed === 'tokens') === fixedTokens));
  });
  lengths.forEach((length, index) => {
    const row = contextRows[index];
    const tokens = fixedTokens ? baselineTokens : examplesAt8K * length;
    const cacheBytes = tokens * 4 * 4096 * 2;
    const flops = forwardFlops(tokens, length);
    row.cells[1].textContent = count.format(tokens / length);
    row.cells[2].textContent = millions.format(tokens / 1e6);
    row.cells[3].textContent = volume.format(cacheBytes / 1e12);
    row.cells[4].textContent = millions.format(flops / baselineFlops) + '×';
    row.cells[5].textContent = validRate ? volume.format(flops / (rate * 1e12 * 3600)) : '—';
  });
  contextSummary.textContent = fixedTokens
    ? 'Число токенов фиксировано. При переходе с 8K на 128K кэш остаётся тем же, а вычислений на токен требуется в 2,78 раза больше.'
    : 'Число примеров фиксировано. При переходе с 8K на 128K кэш растёт в 16 раз, а объём вычислений — в 44,4 раза.';
  rateNote.textContent = validRate
    ? 'Для всех длин принята одна и та же средняя производительность GPU. Генерация ответов, обучение черновика и работа с диском в оценку не входят.'
    : 'Введите среднюю производительность от 1 TFLOP/s на GPU, чтобы рассчитать GPU·ч.';
}

modeButtons.forEach(button => button.addEventListener('click', () => {
  fixedTokens = button.dataset.fixed === 'tokens';
  renderContextCost();
}));
effectiveRate.addEventListener('input', renderContextCost);
contextCost.querySelector('.context-controls').hidden = false;
renderContextCost();
