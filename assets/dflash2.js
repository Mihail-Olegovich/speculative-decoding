const pathDemo = document.querySelector('#path-demo');
const steps = [
  ['DFlash · top‑1', 'DFlash выбирает «decoding» дважды. Основная модель отклоняет уже первое предложение.'],
  ['DFlash‑2 · top‑16', 'Для каждой маски остаётся список кандидатов. Среди них есть «speculative» на первой позиции. Линии соединяют соседние позиции, для которых селектор уже может вычислить оценки пар.'],
  ['Выбранный путь', 'Из оценок для «for» селектор выбирает «speculative». В следующем столбце он берёт оценки переходов из «speculative» и выбирает «decoding». Третий переход ведёт к концу последовательности.'],
  ['Проверка', 'Основная модель проверяет одну цепочку «speculative decoding ⟨eos⟩». В этом примере она принимает все три кандидата.']
];

function makeButtons(group, labels, select) {
  const buttons = labels.map((label, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.addEventListener('click', () => activate(index));
    group.append(button);
    return button;
  });
  function activate(index) {
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    select(index);
  }
  group.hidden = false;
  return activate;
}

const selectStep = makeButtons(pathDemo.querySelector('.d2-switches'), steps.map(([label]) => label), index => {
  pathDemo.dataset.step = index;
  const panel=pathDemo.querySelector('.d2-scroll');
  const end=panel.scrollWidth-panel.clientWidth;
  panel.scrollTo({left:index===3?end:index===0?0:end*.5,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  pathDemo.querySelector('.d2-note').textContent = steps[index][1];
});
selectStep(0);

const recallDemo = document.querySelector('#recall-demo');
const series = Array.from(recallDemo.querySelectorAll('[data-series]'), group => {
  const value = document.createElement('b');
  const legendItem = document.createElement('li');
  const marker = document.createElement('i');
  marker.style.setProperty('--series-light', group.dataset.color);
  legendItem.append(marker, group.dataset.series, value);
  recallDemo.querySelector('.d2-series').append(legendItem);
  return {value, points: group.querySelectorAll('circle'), scores: group.dataset.values.split(',').map(Number)};
});
const chart = recallDemo.querySelector('.d2-chart');
const guide = recallDemo.querySelector('.d2-guide');
// Adapt the plot's coordinate system, keeping labels and markers undistorted.
const ticks = [...chart.querySelectorAll('text[y="253"]')];
const axis = [...chart.querySelectorAll('text[x="46"]')];
const caption = chart.querySelector('text[y="278"]');
const grid = [...chart.querySelectorAll('.d2-grid')];
let narrowChart;
function layoutPlot(width) {
  const narrow = width < 470;
  if (narrowChart === narrow) return;
  narrowChart = narrow;
  const left = narrow ? 85 : 56;
  const bottom = narrow ? 318 : 230;
  const y = percent => 30 + (90 - percent) * (bottom - 30) / 25;
  chart.setAttribute('viewBox',narrow ? '0 0 640 410' : '0 0 640 286');
  chart.classList.toggle('compact',narrow);
  caption.setAttribute('y',narrow ? 395 : 278);
  caption.setAttribute('x',(608+left)/2);
  axis.forEach((label,i)=>{
    const row = y(parseFloat(label.textContent));
    label.setAttribute('x',left-(narrow?14:10));
    label.setAttribute('y',row+(narrow?7:4));
    grid[i].setAttribute('d','M'+left+' '+row+'H612');
  });
  const xs=ticks.map((tick,i)=>{
    const x=left+(608-left)*i/(ticks.length-1);
    tick.setAttribute('x',x);
    tick.setAttribute('y',bottom+(narrow?38:23));
    return x;
  });
  series.forEach(({points,scores})=>{
    const coords=scores.map((value,i)=>{
      const row=y(value);
      points[i].setAttribute('cx',xs[i]);
      points[i].setAttribute('cy',row);
      return xs[i]+','+row;
    });
    points[0].parentElement.querySelector('polyline').setAttribute('points',coords.join(' '));
  });
  const x = xs[ticks.findIndex(t=>t.classList.contains('at-position'))];
  guide.setAttribute('x1',x);guide.setAttribute('x2',x);
  guide.setAttribute('y2',bottom);
}
const formatter = new Intl.NumberFormat('ru', {style: 'percent', maximumFractionDigits: 2});
const selectPosition = makeButtons(
  recallDemo.querySelector('.d2-switches'),
  Array.from(series[0].points, (_, index) => 'Позиция ' + (index + 1)),
  index => {
    const x = series[0].points[index].getAttribute('cx');
    ticks.forEach((tick,i)=>tick.classList.toggle('at-position', i===index));
    guide.setAttribute('x1', x);
    guide.setAttribute('x2', x);
    series.forEach(({value, points, scores}) => {
      value.textContent = formatter.format(scores[index] / 100);
      points.forEach((point, i) => point.setAttribute('r', i === index ? '5.5' : '3'));
    });
  }
);
recallDemo.querySelectorAll('.d2-switches button').forEach((button,i) => {
  button.setAttribute('aria-label', button.textContent);
  button.textContent = i + 1;
});
recallDemo.querySelector('.d2-chart-controls').hidden = false;
recallDemo.querySelector('.d2-series').setAttribute('aria-live', 'polite');
selectPosition(6);
layoutPlot(chart.clientWidth);
new ResizeObserver(([entry])=>layoutPlot(entry.contentRect.width)).observe(chart);
