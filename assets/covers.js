// A small standalone deferred script, scheduled before the chapters' module graphs.
(() => {
  const canvas = document.querySelector('.chapter-plate');
  const phase = (Number(canvas.dataset.chapter) - 1) * .52;
  const w = 1200, h = 292;
  canvas.width = w * 2;
  canvas.height = h * 2;
  const c = canvas.getContext('2d');
  if (!c) return;
  c.scale(2, 2);

  // The 88 strokes share the same 721 columns. Sample the surface only once
  // and reuse its paths when the colour theme changes.
  const columns = [];
  for (let i = -60; i <= 660; i++) {
    const t = i / 600, p = 2 * Math.PI * t;
    const theta = 1.67 * p + .39 * Math.sin(p * 2 + phase) + phase + .2;
    columns.push({
      x: w * t, y: h * .5 + 39 * Math.sin(p * 1.5 + phase - .42),
      theta, twist: Math.sin(theta), offset: 40 * Math.sin(p + phase),
      swell: .83 + .17 * Math.sin(p * 1.6 - .42 + phase), p: 2.2 * p
    });
  }
  const paths = [];
  for (let n = 0; n < 88; n++) {
    const v = n / 87 - .5, bend = Math.cos(3 * v);
    const path = new Path2D();
    for (const col of columns) {
      const x = col.x + 96 * v * col.twist + col.offset * bend;
      const y = col.y + v * 171 * Math.cos(col.theta + .9 * v) * col.swell
        + 26 * Math.sin(col.p + v * 2 + phase);
      path.lineTo(x, y);
    }
    paths.push(path);
  }

  let previousTone;
  function paint() {
    const tone = document.documentElement.dataset.tone;
    if (tone === previousTone) return;
    previousTone = tone;
    const rgb = tone === 'dark' ? '247,247,247' : '12,12,12';
    const fade = c.createLinearGradient(0, 0, w, 0);
    for (const [x, a] of [[0,0],[.09,.35],[.29,.93],[.72,.86],[.91,.37],[1,0]]) {
      fade.addColorStop(x, 'rgba(' + rgb + ',' + a + ')');
    }
    c.clearRect(0, 0, w, h);
    c.strokeStyle = fade;
    c.lineWidth = .85;
    for (const path of paths) c.stroke(path);
  }
  paint();
  window.readerScheme?.addEventListener('change', paint);
})();
