import { H, VOCAB, weights, linear, rmsNorm, decoder, softmax } from './model.js';

export const EMBEDDING = weights(VOCAB.length, H, 30, .8);
export const HEAD = weights(VOCAB.length, H, 40, .65);
export const FC = weights(H, H * 2, 35, .28);

export function teacherTrace(ids) {
  if (!ids.length || ids.some(id => !Number.isInteger(id) || !VOCAB[id])) throw new Error('Invalid token ids');
  const embeddings = ids.map(id => [...EMBEDDING[id]]);
  let hidden = embeddings;
  const layers = [];
  for (let i = 0; i < 3; i++) {
    const trace = decoder(hidden, i * 43);
    layers.push({ input: hidden, ...trace });
    hidden = trace.predicted;
  }
  const features = rmsNorm(hidden);
  const logits = linear(features, HEAD);
  return { ids, embeddings, layers, beforeNorm: hidden, features, logits, probabilities: logits.map(softmax) };
}
export function draftTrace(features, ids) {
  if (features.length !== ids.length) throw new Error('Feature/token shift is misaligned');
  const embeddings = ids.map(id => [...EMBEDDING[id]]);
  const concat = features.map((f, i) => [...embeddings[i], ...f]);
  const projected = linear(concat, FC);
  const block = decoder(projected);
  const logits = linear(block.predicted, HEAD);
  const probabilities = logits.map(softmax);
  const last = probabilities.at(-1);
  return { features, embeddings, concat, projected, predicted: block.predicted, block, logits, probabilities, nextId: last.indexOf(Math.max(...last)) };
}
export function lessonData(anchor = 3) {
  const teacher = teacherTrace([0, 1, 2]);
  const draft = draftTrace(teacher.features, [1, 2, anchor]);
  const target = teacherTrace([0, 1, 2, anchor]);
  const rollout = draftTrace([...teacher.features, draft.predicted.at(-1)], [1, 2, anchor, draft.nextId]);
  const targetP = target.probabilities.at(-1);
  const q = draft.probabilities.at(-1);
  const error = draft.predicted.at(-1).map((x, i) => x - target.features.at(-1)[i]);
  const featureLoss = error.reduce((sum, x) => sum + (Math.abs(x) < 1 ? .5 * x * x : Math.abs(x) - .5), 0) / H;
  const tokenLoss = -targetP.reduce((sum, p, i) => sum + p * Math.log(q[i]), 0);
  return { anchor, teacher, draft, target, rollout, targetP, error, featureLoss, tokenLoss, loss: featureLoss + .1 * tokenLoss };
}
