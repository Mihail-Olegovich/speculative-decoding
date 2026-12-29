// Arithmetic miniature for teaching shapes and causal dependencies.
// These deterministic weights are synthetic, not EAGLE checkpoint weights.
export const H = 8;
export const VOCAB = ['кот', 'сидит', 'на', 'ковре', 'стуле', '.', 'под', 'диване'];
export const PARENTS = [-1, 0, 0, 1, 1, 2, 2];
export const TREE_WORDS = ['сидит', 'на', 'под', 'ковре', 'стуле', 'столом', 'окном'];
export const DRAFT_Q = [.5, .2, .2, .1];
export const TARGET_P = [.15, .45, .3, .1];

export function softmax(values) {
  const maximum = Math.max(...values);
  const exp = values.map(value => Math.exp(value - maximum));
  const total = exp.reduce((a, b) => a + b, 0);
  return exp.map(value => value / total);
}
export function weights(rows, columns, seed, scale = .34) {
  return Array.from({ length: rows }, (_, i) => Array.from({ length: columns }, (_, j) =>
    Math.sin((i + 1) * 1.731 + (j + 1) * 2.317 + seed) * scale));
}
export function linear(input, weight) {
  return input.map(row => weight.map(w => row.reduce((sum, value, j) => sum + value * w[j], 0)));
}
export function rmsNorm(input) {
  return input.map(row => {
    const denominator = Math.sqrt(row.reduce((sum, x) => sum + x * x, 0) / row.length + 1e-6);
    return row.map(x => x / denominator);
  });
}
function add(left, right) { return left.map((row, i) => row.map((x, j) => x + right[i][j])); }
export function decoder(input, offset = 0) {
  const normalized = rmsNorm(input);
  const q = linear(normalized, weights(H, H, 2 + offset));
  const k = linear(normalized, weights(H, H, 5 + offset));
  const v = linear(normalized, weights(H, H, 9 + offset));
  const attention = q.map((row, i) => {
    const scores = k.map((key, j) => j > i ? -Infinity : row.reduce((sum, x, d) => sum + x * key[d], 0) / Math.sqrt(H));
    return softmax(scores);
  });
  const context = attention.map(row => Array.from({ length: H }, (_, d) => row.reduce((sum, a, j) => sum + a * v[j][d], 0)));
  const attentionOutput = linear(context, weights(H, H, 12 + offset));
  const residual = add(input, attentionOutput);
  const normalizedResidual = rmsNorm(residual);
  const gate = linear(normalizedResidual, weights(H * 2, H, 16 + offset));
  const up = linear(normalizedResidual, weights(H * 2, H, 21 + offset));
  const gated = gate.map((row, i) => row.map((x, j) => x / (1 + Math.exp(-x)) * up[i][j]));
  const mlpOutput = linear(gated, weights(H, H * 2, 27 + offset, .22));
  return { predicted: add(residual, mlpOutput), attention, normalized, q, k, v, context, attentionOutput, residual, normalizedResidual, gate, up, gated, mlpOutput };
}
export function computeDraft(anchor = 3) {
  if (![3, 4, 7].includes(anchor)) throw new Error('Unknown anchor token');
  const features = Array.from({ length: 3 }, (_, i) => Array.from({ length: H }, (_, j) =>
    Math.sin((i + 1) * 1.3 + j * .83) * .8 + Math.cos(i * .5 + j * .2) * .15));
  const embeddingTable = weights(VOCAB.length, H, 30, .8);
  const shiftedIds = [1, 2, anchor];
  const embeddings = shiftedIds.map(id => [...embeddingTable[id]]);
  const concat = features.map((f, i) => [...embeddings[i], ...f]);
  const projected = linear(concat, weights(H, H * 2, 35, .28));
  const { predicted, attention } = decoder(projected);
  const logits = linear(predicted, weights(VOCAB.length, H, 40, .65));
  const probabilities = logits.map(softmax);
  const nextTokenId = probabilities[2].indexOf(Math.max(...probabilities[2]));
  return { features, embeddings, concat, projected, predicted, logits, probabilities, attention, shiftedIds, nextTokenId };
}
export function ancestors(index) {
  if (!Number.isInteger(index) || index < 0 || index >= PARENTS.length) throw new Error('Unknown tree node');
  const path = [];
  while (index >= 0) { path.unshift(index); index = PARENTS[index]; }
  return path;
}
export function treeMask() { return PARENTS.map((_, i) => PARENTS.map((_, j) => Number(ancestors(i).includes(j)))); }
export function residualDistribution(p = TARGET_P, q = DRAFT_Q) {
  const residual = p.map((x, i) => Math.max(0, x - q[i]));
  const total = residual.reduce((sum, x) => sum + x, 0);
  return total > 0 ? residual.map(x => x / total) : null;
}
export function acceptance(index, p = TARGET_P, q = DRAFT_Q) {
  if (q[index] <= 0) throw new Error('Cannot propose a token of zero draft probability');
  return Math.min(1, p[index] / q[index]);
}
