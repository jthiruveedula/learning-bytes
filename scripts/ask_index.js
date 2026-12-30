// Builds the course index for the chat from every page's chat data, using the engine's own tokenizer
// so course statistics match. Run by sync_ask_course.py: stdin is [[slug, hash, kbJSON], ...] in course order.
'use strict';
const { build, makeIndex, split } = require('../assets/lb-ask-engine.js')._;
const input = JSON.parse(require('fs').readFileSync(0, 'utf8'));
const books = input.map(([, , raw]) => build(JSON.parse(raw)));
const ix = makeIndex(books, true);

const at = []; books.forEach((b, i) => b.docs.forEach(() => at.push(i)));
const words = [...ix.post].map(([t, a]) => {
  const best = new Map();
  for (let i = 0; i < a.length; i += 2) best.set(at[a[i]], Math.max(best.get(at[a[i]]) || 0, Math.round(a[i + 1] * 10)));
  return t + ' ' + a.length / 2 + (ix.heads.has(t) ? '!' : '') + ' ' + [...best].map(([p, v]) => p.toString(36) + '.' + v.toString(36)).join(',');
});

const names = new Map();
books.forEach((b, i) => b.names.forEach((_, k) => names.set(k, (names.get(k) || []).concat(i))));

const pages = books.map((b, i) => {
  const k = b.kb, meta = { slug: input[i][0], h: input[i][1] };
  for (const f of ['title', 'h1', 'desc', 'track', 'prev', 'next', 'nav']) if (k[f] !== undefined) meta[f] = k[f];
  meta.secs = k.secs.map(s => ({ h: s.h }));
  meta.terms = Object.fromEntries(Object.entries(k.terms || {}).map(([n, t]) => [n, { n: t.n }]));
  if (b.asks.length) meta.asks = b.asks.map(a => a.w);
  return meta;
});

const raw = [...split].filter(([w, st]) => w.length >= 4 && st.length < 2).map(([w]) => w).join(' ');
process.stdout.write('window.LBAskCourse=' + JSON.stringify({
  n: ix.N, pages, words: words.join('\n'), names: [...names].map(([k, p]) => k + '\t' + p.join(',')).join('\n'), raw,
}) + ';\n');
