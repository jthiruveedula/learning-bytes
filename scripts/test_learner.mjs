// Tests for assets/lb-learner.js and the generated data. No packages needed:
//   node scripts/test_learner.mjs
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const file = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

globalThis.window = globalThis;
vm.runInThisContext(file('assets/lb-map.js'), { filename: 'lb-map.js' });
vm.runInThisContext(file('assets/lb-learner.js'), { filename: 'lb-learner.js' });
const LB = globalThis.LBLearner;
const MAP = globalThis.LB_MAP;

const quotaError = () => Object.assign(new Error('full'), { name: 'QuotaExceededError' });

function fakeStorage(init = {}) {
  const s = {
    m: new Map(Object.entries(init)),
    writes: 0,
    failSet: null, // () => Error | null
    getItem: (k) => (s.m.has(k) ? s.m.get(k) : null),
    setItem(k, v) {
      const err = s.failSet && s.failSet(k, v);
      if (err) throw err;
      s.writes++;
      s.m.set(k, String(v));
    },
    removeItem(k) { s.writes++; s.m.delete(k); },
    key: (i) => [...s.m.keys()][i] ?? null,
    get length() { return s.m.size; },
  };
  return s;
}

// a, b stand alone; c builds on b; d builds on c.
const small = () => ({
  order: ['a', 'b', 'c', 'd'],
  title: { a: 'A', b: 'B', c: 'C', d: 'D' },
  pre: { a: [], b: [], c: ['b'], d: ['c'] },
  routes: [{ name: 'R', files: ['a', 'd'] }, { name: 'S', files: ['a', 'b'] }],
  qn: { a: 2, b: 2, c: 2, d: 2 },
});

function make({ storage = fakeStorage(), session = fakeStorage(), map = small() } = {}) {
  const clock = { t: new Date(2026, 0, 10, 12).getTime() };
  const app = LB.create({ storage, session, map, now: () => ++clock.t });
  const nextDay = (n = 1) => { clock.t += n * 864e5; };
  const answer = (slug, question, correct, more = {}) =>
    app.answer({ slug, question, correct, at: 'quiz', hinted: false, away: false, ...more });
  return { app, storage, session, clock, nextDay, answer, map };
}

const near = (got, want, tol = 0.001) => assert.ok(Math.abs(got - want) <= tol, `${got} is not ${want}`);

test('FSRS-6 matches the default-weight values', () => {
  const run = (steps) => {
    let card = {};
    for (const [grade, day, s, d, due, reps, lapses] of steps) {
      card = LB.fsrs.review(card, grade, day);
      near(card.s, s);
      near(card.d, d);
      assert.deepEqual([card.due, card.reps, card.lapses], [due, reps, lapses]);
    }
  };
  run([[3, 0, 2.3065, 2.1181, 2, 1, 0], [3, 2, 10.9643, 2.1112, 13, 2, 0], [3, 13, 46.2802, 2.1043, 59, 3, 0]]);
  run([[1, 0, 0.212, 6.4133, 1, 1, 0], [3, 1, 1.8868, 6.4021, 3, 2, 0]]);
  let card = LB.fsrs.review(LB.fsrs.review({}, 3, 0), 3, 2);
  card = LB.fsrs.review(card, 1, 13);
  near(card.s, 1.5383);
  near(card.d, 7.3922);
  assert.deepEqual([card.due, card.reps, card.lapses], [15, 3, 1]);
  for (const s of [0.5, 2.3065, 40]) near(LB.fsrs.retrievability(s, s), 0.9, 1e-9);
  assert.equal(LB.fsrs.interval(10), 10);
  assert.equal(LB.fsrs.interval(0.001), 1);
  assert.equal(LB.fsrs.interval(1e9), 36500);
});

test('BKT sequence and mastery labels', () => {
  let p = 0.3;
  for (const want of [0.666, 0.896, 0.973]) near((p = LB.bkt.update(p, true)), want);
  near(LB.bkt.update(0.3, false), 0.196);
  assert.equal(LB.skillLabel(null), null);
  assert.equal(LB.skillLabel({ p: 0.9, evidence: ['x', 'y'] }), 'solid');
  assert.equal(LB.skillLabel({ p: 0.9, evidence: ['x'] }), 'practised');
  assert.equal(LB.skillLabel({ p: 0.5, evidence: [] }), 'practised');
  assert.equal(LB.skillLabel({ p: 0.49, evidence: ['x', 'y'] }), 'shaky');
});

test('card ids', () => {
  assert.equal(LB.norm(' \u2018a\u2019  \u201Cb\u201D\n\tc '), '\'a\' "b" c');
  assert.equal(LB.fnv1a(''), '811c9dc5');
  assert.equal(LB.fnv1a('a'), 'e40c292c');
  assert.equal(LB.fnv1a('foobar'), 'bf9cf968');
  assert.equal(LB.cardId('a', 'foo  bar'), LB.cardId('a', ' foo bar '));
});

test('answer pipeline: first per day, hints, away, stats, weak section', () => {
  const t = make();
  const first = t.answer('a', 'q1', false, { at: 'beat1' });
  assert.equal(first.scheduled, true);
  assert.equal(t.app.skill('a').weakSection, 'beat1');
  assert.equal(t.app.skill('a').label, 'shaky');
  assert.equal(t.app.card(first.cardId).f, 0);
  assert.equal(t.answer('a', 'q1', true).scheduled, false); // same day: logged, nothing else
  assert.equal(t.app.card(first.cardId).reps, 1);
  t.nextDay();
  assert.equal(t.app.due().length, 1);
  t.answer('a', 'q1', true, { at: 'beat1' });
  assert.equal(t.app.skill('a').weakSection, null);
  assert.deepEqual([t.app.stats().firstN, t.app.stats().firstOk, t.app.stats().dueN, t.app.stats().dueOk], [1, 0, 1, 1]);

  // Hinted right: no memory state, no skill change, back tomorrow.
  const skillBefore = t.app.skill('a').p;
  const hinted = t.answer('a', 'q2', true, { hinted: true });
  let card = t.app.card(hinted.cardId);
  assert.deepEqual([card.reps, card.s, card.f, card.due - card.last], [0, 0, 0, 1]);
  assert.equal(t.app.skill('a').p, skillBefore);
  // Hinted wrong: scheduled as again, still no BKT.
  card = t.app.card(t.answer('a', 'q3', false, { hinted: true }).cardId);
  assert.equal(card.reps, 1);
  assert.equal(t.app.skill('a').p, skillBefore);
  assert.equal(t.app.stats().firstN, 1);

  // Away (home review, or a chat question from another lesson): no lesson record.
  t.answer('b', 'q1', true, { away: true });
  assert.equal(t.app.lesson('b'), null);
  assert.equal(t.app.stats().answered, 4);

  // A mission counts once a day; lesson_done logs only when it flips.
  t.app.missionWon('c', 'm1');
  const p = t.app.skill('c').p;
  t.app.missionWon('c', 'm1');
  assert.equal(t.app.skill('c').p, p);
  t.app.event('lesson_done', 'c', '', 1);
  t.app.event('lesson_done', 'c', '', 1);
  const log = t.app.exportData().data.log;
  assert.equal(log.filter((r) => r[1] === 'lesson_done').length, 1);
  assert.equal(log.filter((r) => r[1] === 'mission_won').length, 1);
  assert.equal(t.app.stats().finished, 1);
  t.app.answer({ slug: 'nope', question: 'q', correct: true });
  assert.equal(t.app.stats().answered, 4);
});

test('storage that throws on every access falls back to memory', () => {
  const boom = () => { throw new Error('blocked'); };
  const storage = { getItem: boom, setItem: boom, removeItem: boom, key: boom, get length() { return boom(); } };
  const t = make({ storage, session: storage });
  t.app.open('a');
  t.answer('a', 'q1', true);
  assert.equal(t.app.mode(), 'memory');
  assert.equal(t.app.stats().answered, 1);
  assert.equal(t.app.recommend({}).kind, 'resume');
  assert.equal(t.app.clearAll().ok, false);
});

test('full storage: trims the log and retries, else keeps the value in memory', () => {
  const log = JSON.stringify(Array.from({ length: 1500 }, (_, i) => [i, 'lab_open', 'a', '', 1]));
  const once = make({ storage: fakeStorage({ 'lb:v1:log': log }) });
  let failed = false;
  once.storage.failSet = () => (failed ? null : ((failed = true), quotaError()));
  once.app.open('a');
  assert.equal(JSON.parse(once.storage.getItem('lb:v1:log')).length, 500);
  assert.equal(once.app.mode(), 'ok');
  assert.ok(once.app.lesson('a'));

  const always = make();
  always.storage.failSet = () => quotaError();
  always.answer('a', 'q1', true);
  assert.equal(always.app.mode(), 'memory');
  assert.equal(always.app.stats().firstN, 1);
  assert.equal(always.storage.m.size, 0);
});

test('data from a newer schema is read-only', () => {
  const storage = fakeStorage({ 'lb:v1:meta': '{"schema":2}' });
  const t = make({ storage });
  t.app.open('a');
  t.answer('a', 'q1', true);
  t.app.prefs({ route: 'R' });
  assert.equal(storage.writes, 0);
  assert.equal(t.app.mode(), 'readonly');
  assert.equal(t.app.importData('{}').ok, false);
});

test('old progress migrates to opened, never done', () => {
  const storage = fakeStorage({ 'edu-seen': '{"a.html":1,"b.html":1,"gone.html":1}', 'edu-last': 'b.html' });
  const t = make({ storage });
  assert.equal(t.app.stats().opened, 2);
  t.app.open('c');
  assert.equal(t.app.lesson('a').done, false);
  assert.equal(t.app.lesson('a').t, 0);
  assert.ok(t.app.lesson('b').t > t.app.lesson('a').t);
  assert.equal(t.app.lesson('gone'), null);
  assert.ok(storage.getItem('edu-seen'));
});

test('reads never write', () => {
  const storage = fakeStorage({ 'edu-seen': '{"a.html":1}' });
  const t = make({ storage });
  t.app.stats(); t.app.due(); t.app.recommend({}); t.app.exportData(); t.app.lesson('a');
  t.app.skill('a'); t.app.card('a:00000000'); t.app.prefs(); t.app.prune([]);
  assert.equal(storage.writes, 0);
});

test('progress from before the learner model survives export and import', () => {
  const old = fakeStorage({ 'edu-seen': '{"a.html":1,"c.html":1}', 'edu-last': 'c.html' });
  const file = JSON.stringify(make({ storage: old }).app.exportData());
  const fresh = make();
  assert.equal(fresh.app.importData(file).ok, true);
  assert.deepEqual(JSON.parse(fresh.storage.getItem('edu-seen')), { 'a.html': 1, 'c.html': 1 });
  assert.equal(fresh.storage.getItem('edu-last'), 'c.html');
});

function filled() {
  const t = make();
  t.app.open('a');
  t.answer('a', 'q1', false, { at: 'beat1' });
  t.nextDay(2);
  t.answer('a', 'q1', true);
  t.answer('a', 'q2', true, { hinted: true });
  t.app.section('a', { id: 'sim', furthest: true, count: 4 });
  t.app.missionWon('b', '2');
  t.app.predict('b', 'cbq:0', true);
  t.app.hint('a', '0123abcd');
  t.app.prefs({ route: 'R' });
  t.app.open('b');
  return t;
}

test('export, delete, import, export is exact', () => {
  const t = filled();
  const before = t.app.exportData();
  t.app.clearAll();
  const fresh = LB.create({ storage: t.storage, session: t.session, map: t.map, now: () => t.clock.t + 5000 });
  assert.deepEqual(fresh.importData(JSON.stringify(before)), { ok: true });
  const after = fresh.exportData();
  assert.equal(JSON.stringify(after.data), JSON.stringify(before.data));
  assert.deepEqual([after.app, after.schema], [before.app, before.schema]);
  assert.notEqual(after.exported, before.exported);
  assert.deepEqual(JSON.parse(t.storage.getItem('edu-seen')), { 'a.html': 1, 'b.html': 1 });
  assert.equal(t.storage.getItem('edu-last'), 'b.html');
});

test('a bad import changes nothing', () => {
  const t = filled();
  const good = t.app.exportData();
  const snapshot = () => JSON.stringify([...t.storage.m]);
  const before = snapshot();
  const withData = (patch) => JSON.stringify({ ...good, data: { ...good.data, ...patch } });
  const bad = [
    'x'.repeat(1048577),
    'not json',
    JSON.stringify({ ...good, app: 'other' }),
    JSON.stringify({ ...good, schema: 2 }),
    withData({ lesson: { zzz: good.data.lesson.a } }),
    withData({ cards: { 'a:xyz': {} } }),
    withData({ log: [[1, 'nope', 'a', '', 1]] }),
    withData({ prefs: { route: 'Unknown' } }),
    JSON.stringify(good).replace('"prefs":{', '"prefs":{"__proto__":{"x":1},'),
  ];
  for (const text of bad) {
    const res = t.app.importData(text);
    assert.equal(res.ok, false, text.slice(0, 80));
    assert.ok(res.error);
    assert.equal(snapshot(), before);
  }
  // A write that fails part way is rolled back.
  let n = 0;
  t.storage.failSet = () => (++n === 3 ? quotaError() : null);
  assert.equal(t.app.importData(withData({ prefs: { route: 'S', analyticsOptOut: true } })).ok, false);
  assert.deepEqual(new Map(t.storage.m), new Map(JSON.parse(before)));
});

test('clearAll removes everything and stops later writes', () => {
  const t = filled();
  for (const k of ['lbq:x', 'edu-seen', 'edu-last', 'edu-capstone', 'lb-values', 'lb-plain', 'keep-me']) t.storage.setItem(k, '1');
  t.session.setItem('edu-trip', '1');
  assert.equal(t.app.clearAll().ok, true);
  assert.deepEqual([...t.storage.m.keys()], ['keep-me']);
  assert.equal(t.session.m.size, 0);
  t.app.open('a');
  t.answer('a', 'q9', true);
  t.app.prefs({ route: 'R' });
  assert.deepEqual([...t.storage.m.keys()], ['keep-me']);
});

test('recommendation: every row', () => {
  let t = make();
  assert.deepEqual(t.app.recommend({}), {
    kind: 'start', slug: 'a', href: 'a.html', reason: 'Needs no background. Start here.', count: null, skip: null,
  });

  // Due, singular and plural.
  t.answer('a', 'q1', false);
  t.nextDay();
  let r = t.app.recommend({});
  assert.deepEqual([r.kind, r.href, r.reason], ['review', 'index.html#lb-review', 'Due now. Checking again helps you remember.']);
  t.answer('a', 'q2', false);
  t.nextDay();
  assert.equal(t.app.recommend({}).count, 2);

  // Resume.
  t = make();
  t.app.open('a');
  t.answer('a', 'q1', true);
  t.app.section('a', { id: 'sim', furthest: true, count: 3 });
  r = t.app.recommend({});
  assert.deepEqual([r.kind, r.href, r.reason], ['resume', 'a.html#sim', 'You started this and have 1 question left.']);
  assert.notEqual(t.app.recommend({ current: 'a' }).slug, 'a');

  // Shaky latest lesson with a missing prerequisite.
  const map = small();
  map.qn.c = 1;
  t = make({ map });
  t.answer('c', 'q1', false);
  r = t.app.recommend({});
  assert.deepEqual([r.kind, r.slug, r.reason], ['prereq', 'b', 'You missed questions in C. It builds on B.']);

  // The next target on the route has a missing prerequisite.
  t = make();
  t.app.open('a');
  t.app.prefs({ route: 'R' });
  r = t.app.recommend({});
  assert.deepEqual([r.kind, r.slug, r.reason, r.skip], ['prereq', 'b', 'D builds on B.', { slug: 'd' }]);

  // Plain next lesson, on a route and off it.
  t.app.prefs({ route: 'S' });
  assert.equal(t.app.recommend({}).reason, 'Next on your route: S.');
  t.app.prefs({ route: null });
  r = t.app.recommend({});
  assert.deepEqual([r.kind, r.slug, r.reason], ['lesson', 'b', 'Next unread lesson.']);

  for (const s of ['b', 'c', 'd']) t.app.open(s);
  r = t.app.recommend({});
  assert.deepEqual([r.kind, r.href, r.reason], ['done', null, "You've opened every lesson."]);
});

test('LB_MAP agrees with the pages, the prerequisites and index.html', () => {
  const slugs = fs.readdirSync(path.join(ROOT, 'tracks')).flatMap((d) =>
    fs.readdirSync(path.join(ROOT, 'tracks', d)).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5)));
  assert.equal(MAP.order.length, 76);
  assert.deepEqual([...MAP.order].sort(), slugs.sort());
  const state = {};
  const walk = (s) => {
    assert.notEqual(state[s], 1, 'prerequisite cycle at ' + s);
    if (state[s]) return;
    state[s] = 1;
    MAP.pre[s].forEach(walk);
    state[s] = 2;
  };
  MAP.order.forEach(walk);
  const index = file('index.html');
  const start = index.indexOf('var ROUTES=[');
  const routes = vm.runInNewContext('(' + index.slice(start + 'var ROUTES='.length, index.indexOf('\n];', start) + 2) + ')');
  assert.equal(JSON.stringify(MAP.routes),
    JSON.stringify(routes.map((r) => ({ name: r.name, files: r.files.map((f) => f.replace('.html', '')) }))));
});

test('the two scripts stay within 30 KB gzip', () => {
  const size = ['assets/lb-map.js', 'assets/lb-learner.js'].reduce((n, p) => n + zlib.gzipSync(file(p)).length, 0);
  assert.ok(size <= 30 * 1024, size + ' bytes');
});

test('the question bank uses the same card ids as the browser', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lb-bank-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  execFileSync('python3', [path.join(ROOT, 'scripts', 'build_bank.py'), dir]);
  const bank = JSON.parse(fs.readFileSync(path.join(dir, 'lb-bank.json'), 'utf8'));
  assert.equal(bank.v, 1);
  assert.ok(bank.q.length >= 470, bank.q.length + ' questions');
  assert.equal(new Set(bank.q.map((q) => q.id)).size, bank.q.length);
  for (const q of bank.q) {
    assert.equal(q.id, LB.cardId(q.slug, q.q), q.q);
    assert.ok(q.o.length > 1 && q.a >= 0 && q.a < q.o.length && q.at, q.id);
  }
});

// Just enough DOM for resolve(): tag, class and attribute selectors.
function el(spec, ...kids) {
  const [head, ...attrs] = spec.split(' ');
  const [tag, ...classes] = head.split('.');
  const node = {
    tagName: tag.toUpperCase(),
    attrs: Object.fromEntries(attrs.map((a) => a.split('='))),
    classList: { contains: (c) => classes.includes(c) },
    parentElement: null,
    kids: kids.filter((k) => typeof k !== 'string'),
    getAttribute: (n) => node.attrs[n] ?? null,
    hasAttribute: (n) => n in node.attrs,
    matches: (selector) => selector.split(',').some((one) => {
      const [, t, cls, att] = /^([a-z0-9]*)((?:\.[\w-]+)*)((?:\[[\w-]+\])*)$/.exec(one.trim());
      return (!t || t === tag) && cls.split('.').filter(Boolean).every((c) => classes.includes(c)) &&
        [...att.matchAll(/\[([\w-]+)\]/g)].every((m) => m[1] in node.attrs);
    }),
    closest: (s) => { for (let n = node; n; n = n.parentElement) if (n.matches(s)) return n; return null; },
    querySelectorAll: (s) => node.kids.flatMap((k) => [...(k.matches(s) ? [k] : []), ...k.querySelectorAll(s)]),
    querySelector: (s) => node.querySelectorAll(s)[0] ?? null,
    textContent: kids.map((k) => (typeof k === 'string' ? k : k.textContent)).join(''),
  };
  node.kids.forEach((k) => { k.parentElement = node; });
  return node;
}

test('resolve() finds the answer behind a button in every quiz shape', () => {
  const ix = LB.index('a', [{ q: 'Which one?', o: ['Left side', 'Right side'], a: 1, s: 0 }], [{ id: 'quiz', h: 'Check' }]);
  const shape = (build) => {
    const button = build();
    return LB.resolve(button, ix);
  };
  const inside = (spec, button, ...kids) => { el(spec, ...kids, button); return button; };
  const cases = {
    story: () => { const b = el('button.xopt', 'Right side'); el('div.xq', el('h3', 'Which one?'), el('div.xopts', b)); return b; },
    numbered: () => inside('div.xq', el('button.xopt', 'Right side'), el('h3', el('span', 'Q1'), 'Which one?')),
    lettered: () => inside('li.qi', el('button', 'B. Right side'), el('h3', 'Which one?')),
    xs: () => inside('li.xs-q', el('button.xs-opt', 'Right side'), el('h3', '2. Which one?')),
  };
  for (const [name, build] of Object.entries(cases)) {
    const r = shape(build);
    assert.ok(r, name);
    assert.deepEqual([r.question, r.correct, r.source, r.at, r.h], ['Which one?', true, 'page', 'quiz', 'Check'], name);
  }
  assert.equal(shape(() => inside('div.xq', el('button', 'Left side'), el('h3', 'Which one?'))).correct, false);

  // A page quiz whose container shares the chat quiz's class name.
  const inQz = el('button', 'Right side');
  el('div.qz', el('div.qq', el('h3', el('small', 'Q4'), 'Which one?'), el('div.qo', inQz)));
  assert.equal(LB.resolve(inQz, ix).source, 'page');

  const chat = el('button.op', el('b', 'A'), el('span', 'Right side'));
  el('div.qz', el('div.ct', 'Quiz'), el('h4', 'Which one?'), el('ul', el('li', chat)));
  assert.deepEqual([LB.resolve(chat, ix).source, LB.resolve(chat, ix).correct], ['chat', true]);

  const still = el('button.xopt', 'Two');
  el('div.xq data-a=1', el('h3', 'Only in the HTML?'), el('div.xopts', el('button.xopt', 'One'), still));
  const r = LB.resolve(still, ix);
  assert.deepEqual([r.source, r.correct, r.question, r.at], ['static', true, 'Only in the HTML?', 'quiz']);

  // Same words as an option, but no matching heading: not a quiz.
  assert.equal(shape(() => inside('div', el('button', 'Right side'), el('h3', 'Pick a side of the road'))), null);
  assert.equal(shape(() => inside('div', el('button', 'Right side'), el('h3', 'Now: Which one?'))), null);
});

test('the log keeps its last 2000 rows', () => {
  const t = make();
  for (let i = 0; i < 2100; i++) t.app.hint('a', String(i));
  const log = JSON.parse(t.storage.getItem('lb:v1:log'));
  assert.equal(log.length, 2000);
  assert.equal(log.at(-1)[3], '2099');
});

test('damaged or hand-edited records read as absent, never as a crash', () => {
  const junk = [null, 1, 'x', [], {}, [null], { a: null }, { toString: null }];
  for (const bad of junk) {
    const nested = JSON.stringify({ a: bad, b: bad });
    const storage = fakeStorage({
      'lb:v1:meta': JSON.stringify({ schema: bad, stats: bad }), 'lb:v1:lesson': nested, 'lb:v1:cards': nested,
      'lb:v1:skill': nested, 'lb:v1:log': JSON.stringify([bad, [bad, bad, bad, bad, bad]]),
      'lb:v1:prefs': JSON.stringify({ route: bad, analyticsOptOut: bad }),
    });
    const t = make({ storage });
    t.app.recommend({});
    t.app.stats();
    t.app.due();
    t.app.open('a');
    t.answer('a', 'q1', false);
    t.app.recommend({ current: 'a' });
    assert.equal(t.app.stats().answered, 1);
    assert.equal(t.app.importData(JSON.stringify(t.app.exportData())).ok, true);
  }
});

// ----- the strip: order 4217's stop merged with "Before this" -----
// A tiny DOM: enough for LB.strip and LB.placeStrip.
function fakeDocument() {
  const make = (tag, text = '') => {
    const n = {
      tagName: tag.toUpperCase(), className: '', attrs: {}, kids: [], parent: null, href: '', own: text,
      get textContent() { return n.tagName === '#TEXT' ? n.own : n.kids.map((k) => k.textContent).join(''); },
      set textContent(v) { n.kids = v ? [make('#text', v)] : []; },
      appendChild(k) { k.parent = n; n.kids.push(k); return k; },
      prepend(k) { k.parent = n; n.kids.unshift(k); },
      replaceWith(k) { const sib = n.parent.kids; k.parent = n.parent; sib[sib.indexOf(n)] = k; },
      setAttribute(a, v) { n.attrs[a] = String(v); },
      getAttribute: (a) => n.attrs[a] ?? null,
      hasAttribute: (a) => a in n.attrs,
      all() { return n.kids.flatMap((k) => [k, ...k.all()]); },
      querySelectorAll(sel) {
        return n.all().filter((k) => sel.split(' ').at(-1).startsWith('.')
          ? k.className.split(' ').includes(sel.split(' ').at(-1).slice(1))
          : k.tagName === sel.toUpperCase());
      },
      querySelector: (sel) => n.querySelectorAll(sel)[0] ?? null,
    };
    return n;
  };
  const body = make('body'), main = body.appendChild(make('main'));
  return {
    body, main, make,
    createElement: (t) => make(t),
    createTextNode: (t) => make('#text', t),
    querySelector: (sel) => body.querySelector(sel),
  };
}

function withDocument(fn) {
  const doc = fakeDocument();
  const own = (k) => Object.getOwnPropertyDescriptor(globalThis, k);
  const saved = { document: own('document'), localStorage: own('localStorage'), app: LB.app, slug: LB.view.slug };
  Object.defineProperty(globalThis, 'document', { value: doc, configurable: true, writable: true });
  Object.defineProperty(globalThis, 'localStorage', { value: fakeStorage(), configurable: true, writable: true });
  LB.app = make({ map: MAP }).app;
  try { return fn(doc); } finally {
    for (const k of ['document', 'localStorage']) {
      if (saved[k]) Object.defineProperty(globalThis, k, saved[k]); else delete globalThis[k];
    }
    LB.app = saved.app;
    LB.view.slug = saved.slug;
  }
}
const links = (node) => node.querySelectorAll('a').map((a) => [a.href, a.textContent]);
const STORY = JSON.parse(file('scripts/lb_story.json'));
// The source file, not the generated copy, so these tests do not depend on lb-map.js being rebuilt.
const withStory = (fn) => () => {
  const saved = MAP.story;
  MAP.story = STORY;
  try { withDocument(fn); } finally { MAP.story = saved; }
};

test('lb_story.json is folded into LB_MAP: 12 stops, all live, each with a team', () => {
  assert.deepEqual(STORY.map((s) => s.stop), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  for (const s of STORY) assert.ok(s.live === true && s.team && MAP.title[s.slug], s.slug);
  assert.deepEqual(MAP.story, STORY); // fails until lb-map.js is rebuilt
});

test('the home page lists the same 12 floors as lb_story.json', () => {
  const floors = [...file('index.html').matchAll(/<li\b[^>]*\bdata-stop="(\d+)"[^>]*>/g)]
    .map((m) => [Number(m[1]), /\bdata-slug="([^"]+)"/.exec(m[0])?.[1]]).sort((a, b) => a[0] - b[0]);
  assert.deepEqual(floors, STORY.map((s) => [s.stop, s.slug]));
});

test('storyAt links both neighbours of every stop; floor 1 starts at the home lift', () => {
  STORY.forEach((s, i) => {
    const r = LB.storyAt({ story: STORY }, s.slug);
    assert.deepEqual([r.stop, r.of, r.verb, r.team], [i + 1, 12, s.verb, s.team]);
    assert.equal(r.prev.href, i ? STORY[i - 1].slug + '.html' : 'index.html#trip', s.slug);
    assert.equal(r.next && r.next.href, i < 11 ? STORY[i + 1].slug + '.html' : null, s.slug);
  });
  assert.equal(LB.storyAt({ story: STORY }, STORY[0].slug).prev.text, 'the lift on the home page');
  assert.equal(LB.storyAt({ story: STORY }, 'storage-01-object-storage'), null);
  assert.equal(LB.storyAt({}, STORY[0].slug), null);
});

test('storyAt skips a stop that is not live', () => {
  const story = ['a', 'b', 'c', 'd'].map((slug, i) => ({ stop: i + 1, verb: 'v', slug, line: slug + ' line', live: i % 2 === 1 }));
  assert.equal(LB.storyAt({ story }, 'a'), null);
  assert.deepEqual(LB.storyAt({ story }, 'b').prev, { slug: null, href: 'index.html#trip', text: 'a line' });
  assert.equal(LB.storyAt({ story }, 'b').next.slug, 'd');
  assert.equal(LB.storyAt({ story }, 'd').prev.slug, 'b');
});

test('a story page shows the stop and its prerequisites in one strip', withStory((doc) => {
  LB.view.slug = 'storage-04-delta-lake-log';
  LB.placeStrip();
  assert.equal(doc.main.kids.length, 1);
  const host = doc.main.kids[0];
  assert.deepEqual([host.tagName, host.className, host.getAttribute('aria-label')],
    ['SECTION', 'wrapc lrn-before lrn-thread', 'Order 4217 at this stop']);
  assert.equal(host.kids.length, 1);
  const strip = host.kids[0];
  assert.equal(strip.className, 'lrn-strip');
  assert.deepEqual(strip.kids.map((k) => k.className), ['lrn-where', 'lrn-pre']);
  assert.equal(strip.kids[0].textContent,
    'Order 4217 · floor 4 of 12 · now: filed · team: data platform · previous stop: sent as an event · next stop: read by the revenue job');
  assert.equal(strip.kids[1].textContent, 'Before this: ' +
    MAP.pre['storage-04-delta-lake-log'].map((x) => MAP.title[x]).join(' · '));
  assert.deepEqual(links(strip), [
    ['stream-04-exactly-once.html', 'sent as an event'],
    ['engines-06-managed-spark.html', 'read by the revenue job'],
    ['storage-01-object-storage.html', MAP.title['storage-01-object-storage']],
    ['storage-02-parquet-internals.html', MAP.title['storage-02-parquet-internals']],
  ]);
  for (const [href] of links(strip)) assert.ok(!href.includes('/'), 'bare filename: ' + href);
}));

test('a story page with its own .thread box gets the strip inside it, not a second strip', withStory((doc) => {
  LB.view.slug = 'engines-06-managed-spark';
  const sec = doc.main.appendChild(doc.make('section'));
  const host = sec.appendChild(doc.make('aside'));
  host.className = 'thread';
  host.setAttribute('aria-label', 'Order 4217 now');
  const old = host.appendChild(doc.make('p'));
  old.className = 'thread-where';
  old.textContent = 'Order 4217, now: read.';
  host.appendChild(doc.make('table')).className = 'thread-says';
  LB.placeStrip();
  assert.equal(doc.main.kids.length, 1);
  assert.equal(host.getAttribute('aria-label'), 'Order 4217 now');
  assert.deepEqual(host.kids.map((k) => k.className), ['lrn-strip', 'thread-says']);
  assert.equal(doc.body.querySelectorAll('.lrn-strip').length, 1);
  assert.equal(doc.body.querySelectorAll('.thread-where').length, 0);
  assert.deepEqual(links(host).slice(0, 2), [
    ['storage-04-delta-lake-log.html', 'filed in the table'],
    ['query-03-warehouses-compared.html', 'summed in the warehouse'],
  ]);
}));

test('a stop with no prerequisites shows the stop alone', withStory((doc) => {
  LB.view.slug = 'genai-01-vector-indexes';
  LB.placeStrip();
  const strip = doc.body.querySelector('.lrn-strip');
  assert.deepEqual(strip.kids.map((k) => k.className), ['lrn-where']);
  assert.equal(strip.textContent,
    'Order 4217 · floor 11 of 12 · now: answered · team: service desk · previous stop: learned from by a model · next stop: acted on at the service desk');
}));

test('other pages keep the plain "Before this" strip, and pages off the trip link no story', withStory((doc) => {
  LB.view.slug = 'storage-03-iceberg-deep-dive';
  LB.placeStrip();
  assert.equal(doc.main.kids.length, 1);
  const node = doc.main.kids[0];
  assert.deepEqual([node.tagName, node.className, node.hasAttribute('aria-label')], ['DIV', 'wrapc lrn-before', false]);
  assert.deepEqual(node.kids.map((k) => [k.tagName, k.className]), [['P', '']]);
  assert.ok(node.textContent.startsWith('Before this: '));
  assert.equal(doc.body.querySelector('.lrn-strip'), null);
  assert.equal(LB.strip('storage-01-object-storage'), null); // no prerequisites, not a stop: nothing
}));

// ----- focus, hints, folding, end card -----
// An element with just enough of the DOM for folding and focus.
function node(tag, attrs = {}, ...kids) {
  const n = {
    tagName: tag.toUpperCase(), attrs: {}, kids: [], parentElement: null, classes: new Set(), id: '', own: '',
    isConnected: true, focused: false, scrolled: 0,
    set className(v) { n.classes = new Set(v.split(' ').filter(Boolean)); },
    classList: {
      add: (c) => n.classes.add(c), contains: (c) => n.classes.has(c),
      toggle: (c, on) => (on ? n.classes.add(c) : n.classes.delete(c)),
    },
    get textContent() { return n.own + n.kids.map((k) => k.textContent).join(''); },
    set textContent(v) { n.own = v; n.kids = []; },
    setAttribute(a, v) { n.attrs[a] = String(v); },
    getAttribute: (a) => n.attrs[a] ?? null,
    addEventListener(type, fn) { n['on' + type] = fn; },
    appendChild(k) { k.parentElement = n; n.kids.push(k); return k; },
    after(k) { const sib = n.parentElement.kids; k.parentElement = n.parentElement; sib.splice(sib.indexOf(n) + 1, 0, k); },
    get previousElementSibling() { return n.parentElement.kids[n.parentElement.kids.indexOf(n) - 1] ?? null; },
    matches: (sel) => sel.split(',').some((one) => {
      const [, t, cls, att] = /^([a-z0-9]*)((?:\.[\w-]+)*)(\[.*\])?/.exec(one.trim());
      return (!t || t === tag) && cls.split('.').filter(Boolean).every((c) => n.classes.has(c)) &&
        (!att || att.slice(1, -1).split(/[\^=]/)[0] in n.attrs);
    }),
    closest: (sel) => { for (let x = n; x; x = x.parentElement) if (x.matches(sel)) return x; return null; },
    querySelectorAll: (sel) => n.kids.flatMap((k) => [...(k.matches(sel) ? [k] : []), ...k.querySelectorAll(sel)]),
    querySelector: (sel) => n.querySelectorAll(sel)[0] ?? null,
    getClientRects: () => [1],
    focus() { n.focused = true; },
    click() { n.onclick.call(n); },
    scrollIntoView() { n.scrolled++; },
  };
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') n.className = v; else if (k === 'id') n.id = v; else if (k === 'text') n.own = v; else n.attrs[k] = v;
  }
  kids.forEach((k) => n.appendChild(k));
  return n;
}

function withGlobals(values, fn) {
  const saved = Object.keys(values).map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]);
  for (const [k, value] of Object.entries(values)) Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
  try { return fn(); } finally {
    for (const [k, d] of saved) if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k];
  }
}

test('reference sections fold, and a hash, the learner or printing opens them', () => {
  const kick = node('p'), h2 = node('h2'), table = node('div', { id: 'inside' });
  const sec = node('section', { id: 'numbers' }, node('div', { class: 'wrapc' }, kick, h2, table));
  const form = node('section', { id: 'incidents' }, node('h2'), node('input'));
  const lab = node('section', { id: 'lab' }, node('h2'));
  const body = node('body', {}, sec, form, lab), on = {};
  const listen = (type, fn) => { const prior = on[type]; on[type] = prior ? (e) => { prior(e); fn(e); } : fn; };
  const document = {
    body, createElement: (t) => node(t), addEventListener: listen,
    querySelectorAll: () => body.querySelectorAll('button.lb-foldbtn').filter((b) => b.attrs['aria-expanded'] === 'false'),
    getElementById: (id) => body.querySelectorAll('section,div').find((x) => x.id === id) ?? null,
  };
  const location = { hash: '' };
  withGlobals({ document, location, addEventListener: listen, matchMedia: undefined }, () => {
    LB.fold();
    const button = sec.querySelector('button.lb-foldbtn');
    const folded = () => sec.classes.has('lb-folded');
    assert.ok(folded());
    assert.deepEqual([button.attrs['aria-expanded'], button.type], ['false', 'button']);
    assert.ok(button.textContent.startsWith('Show: '));
    for (const kept of [kick, h2, button]) assert.ok(kept.classes.has('lb-keep'));
    assert.ok(!table.classes.has('lb-keep'));
    assert.equal(h2.parentElement.kids.length, 4, 'nothing is wrapped');
    for (const open of [form, lab]) assert.ok(!open.classes.has('lb-fold'), open.id);
    button.onclick.call(button);
    assert.deepEqual([folded(), button.attrs['aria-expanded']], [false, 'true']);
    button.onclick.call(button);
    location.hash = '#inside';
    on.hashchange();
    assert.deepEqual([folded(), table.scrolled], [false, 1]);
    button.onclick.call(button);
    LB.openFold(table);
    assert.ok(!folded());
    button.onclick.call(button);
    on.beforeprint();
    assert.ok(!folded());
    button.onclick.call(button);
    const chat = node('div', { id: 'lbq-host' }), source = node('button', { class: 'src' });
    on.click({ target: chat, composedPath: () => [source] });
    assert.ok(folded(), 'a .src button outside the chat opens nothing');
    on.click({ target: chat, composedPath: () => [source, chat] });
    assert.ok(!folded(), 'the chat can show a folded passage');
    button.onclick.call(button);
    location.hash = '#ask=numbers';
    on.hashchange();
    assert.ok(!folded(), 'so can an #ask= link');
  });
});

test('focus goes to the explanation, else the question block, only when it was dropped', () => {
  const why = node('p', { class: 'why', text: 'Because.' }), block = node('div', {}, why);
  const bare = node('div'), body = node('body'), elsewhere = node('button');
  const at = (activeElement, target) => withGlobals({ document: { body, activeElement, querySelector: () => null } },
    () => LB.keepFocus(target));
  at(elsewhere, block);
  assert.ok(!why.focused);
  at(body, block);
  assert.deepEqual([why.focused, why.attrs.tabindex], [true, '-1']);
  at(body, bare);
  assert.ok(bare.focused);
});

// The whole script against a one-question page, to drive clicks through start().
function lessonRun(session) {
  const quiz = [{ q: 'Which one?', o: ['Left', 'Right'], a: 1, s: 0 }];
  const right = node('button', { text: 'Right' }), reset = node('button', { id: 'xs-retry', class: 'rst' });
  reset.id = 'xs-retry';
  const section = node('section', { id: 'quiz' }, node('div', {}, node('h3', { text: 'Which one?' }), right), reset);
  right.hasAttribute = reset.hasAttribute = () => false;
  const on = {};
  const context = vm.createContext({
    LB_MAP: MAP, TextEncoder, localStorage: fakeStorage(), sessionStorage: session, console, setTimeout: () => 0,
    addEventListener() {}, location: { hash: '' },
    MutationObserver: class { observe() {} },
    document: {
      readyState: 'complete', body: section, addEventListener: (type, fn) => { on[type] = fn; },
      querySelector: () => null, querySelectorAll: () => [],
      getElementById: (id) => (id === 'lbq-kb'
        ? { textContent: JSON.stringify({ slug: 'storage-01-object-storage', quiz, secs: [] }) } : null),
    },
  });
  vm.runInContext(file('assets/lb-learner.js'), context);
  const click = (button) => on.click({ isTrusted: true, composedPath: () => [button] });
  return { L: context.LBLearner, answer: () => click(right), reset: () => click(reset) };
}

test('a hint survives a reload until it is answered or reset', () => {
  const session = fakeStorage(), key = 'lb-hinted:storage-01-object-storage';
  lessonRun(session).L.markHinted('Which one?');
  assert.equal(JSON.parse(session.getItem(key)).length, 1);
  const again = lessonRun(session);
  assert.equal(Object.keys(again.L.view.hinted).length, 1, 'loaded on start');
  again.answer();
  assert.equal(session.getItem(key), null, 'gone once recorded');
  again.L.markHinted('Which one?');
  again.reset();
  assert.equal(session.getItem(key), null, 'gone on reset');
  again.L.markHinted('Which one?');
  again.L.app.clearAll();
  assert.equal(session.getItem(key), null, 'gone with all data');
});

test('[data-verdict] counts as a simulator verdict', () => {
  const verdict = lessonRun(fakeStorage()).L.VERDICT;
  for (const n of [node('p', { class: 'verd' }), node('p', { 'data-verdict': '' })]) assert.ok(n.matches(verdict));
  assert.ok(!node('p', { class: 'verdict' }).matches(verdict));
});

test('the end card adds the next lesson when it recommends going back', () => {
  const next = node('a', { class: 'ef-next', href: 'b.html', text: 'Next: B' });
  const links = (rec) => withGlobals({ document: { createElement: (t) => node(t), querySelector: () => next } },
    () => LB.onward(rec)[0].kids.map((a) => [a.href, a.textContent]));
  assert.deepEqual(links({ kind: 'review', href: 'index.html#lb-review', count: 2 }),
    [['index.html#lb-review', 'Review 2 due questions'], ['b.html', 'Next: B']]);
  assert.equal(links({ kind: 'prereq', href: 'a.html', slug: 'a' }).length, 2);
  assert.equal(links({ kind: 'prereq', href: 'b.html', slug: 'b' }).length, 1);
  assert.equal(links({ kind: 'lesson', href: 'a.html', slug: 'a' }).length, 1);
});

test('the step buttons hand focus on before they are disabled', () => {
  const li = () => node('li'), ctrl = node('div', { class: 'lbv-ctrl' }), made = [];
  const root = node('figure', { 'data-lbv': 'steps' }, node('ol', { class: 'lbv-steplist' }, li(), li()), ctrl);
  ctrl.append = (...kids) => kids.forEach((k) => ctrl.appendChild(k));
  const caps = root.querySelectorAll('li');
  const find = root.querySelectorAll;
  root.querySelectorAll = (sel) => (sel.includes('>') ? caps : sel === '[data-step]' ? [] : find(sel));
  const document = {
    documentElement: node('html'), readyState: 'complete', activeElement: null, querySelectorAll: () => [root],
    createElement(t) {
      const n = node(t);
      n.addEventListener = (type, fn) => { n['on' + type] = fn; };
      n.focus = () => { assert.ok(!n.disabled, 'focused a disabled control'); document.activeElement = n; };
      made.push(n);
      return n;
    },
  };
  vm.runInNewContext(file('assets/lb-visuals.js'), { document, window: {} });
  const [prev, next] = made;
  document.activeElement = next;
  next.onclick();
  assert.deepEqual([document.activeElement === prev, next.disabled, prev.disabled], [true, true, false]);
  prev.onclick();
  assert.deepEqual([document.activeElement === next, prev.disabled, next.disabled], [true, true, false]);
});

test('home page: every class in its markup has a style rule', () => {
  const html = file('index.html');
  const styles = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n')
    + fs.readdirSync(path.join(ROOT, 'assets')).filter((f) => f.endsWith('.css')).map((f) => file(`assets/${f}`)).join('\n');
  const defined = new Set([...styles.matchAll(/\.([a-zA-Z][\w-]*)/g)].map((m) => m[1]));
  const markup = html.replace(/<style[^>]*>[\s\S]*?<\/style>/g, '');
  const used = new Set([...markup.matchAll(/class="([^"'<>]*)/g)].flatMap((m) => m[1].match(/[a-zA-Z][\w-]*/g) || []));
  const plain = new Set(['tct', 'fbox', 'en-prev', 'en-next', 'ef-prev']); // styled through another class or their parent
  assert.ok(used.has('track') && used.has('card'));
  assert.deepEqual([...used].filter((c) => !defined.has(c) && !plain.has(c)), []);
});

// ---- the on-page chat: course files fetched by need, and the section being read
const asks = createRequire(import.meta.url)('../assets/lb-ask-engine.js');
const askData = (name) => { const window = {}; new Function('window', file('assets/' + name))(window); return window; };
const askPage = (slug) => askData(`ask-kb-${slug}.js`).LBAskShards[slug];
const askCourse = askData('ask-course.js').LBAskCourse;

function askWith(slug, question, every) {
  const engine = asks.create({ page: askPage(slug) });
  engine.setCourse(askCourse);
  const fetched = [];
  const add = (s) => { fetched.push(s); engine.addPage(askPage(s)); };
  if (every) askCourse.pages.forEach((p) => add(p.slug));
  let answer;
  while ((answer = engine.ask(question, { scope: 'course' })).need) answer.need.forEach(add);
  return { answer, fetched };
}

test('a course question fetches only some lessons and answers as if all were loaded', () => {
  for (const q of ['What is idempotency?', 'How does a Spark shuffle work?', 'compare Kafka and Pub/Sub', 'which lessons cover streaming?', 'how do I bake sourdough bread']) {
    const some = askWith('index', q);
    assert.deepEqual(some.answer, askWith('index', q, true).answer, q);
    assert.ok(some.fetched.length < askCourse.pages.length / 2, `${q}: ${some.fetched.length} lessons`);
  }
});

test('with no course loaded, or when told to stay on the page, the engine asks for no lessons', () => {
  const engine = asks.create({ page: askPage('be-01-http-api') });
  assert.equal(engine.ask('What is Delta Lake?', { scope: 'course' }).need, undefined);
  engine.setCourse(askCourse);
  assert.ok(engine.ask('What is Delta Lake?', { scope: 'course' }).need.length);
  assert.equal(engine.ask('What is Delta Lake?', { scope: 'course' }, { local: true }).need, undefined);
  engine.suggest();
  asks.create({ page: askPage('be-01-http-api'), course: [] }).suggest();
});

test('the section being read answers "this", and a named topic wins over it', () => {
  const engine = asks.create({ page: askPage('be-01-http-api') });
  const here = { scope: 'page', here: 'incidents' };
  for (const q of ['What is this section about?', 'Explain this']) {
    const a = engine.ask(q, here);
    assert.equal(a.kind, 'section', q);
    assert.ok(a.parts.length && a.sources.every((s) => s.sec === 'incidents'), q);
    assert.equal(a.state.here, undefined, 'the position is not kept');
    assert.equal(engine.ask(q, { scope: 'page' }).kind === 'section', false, q);
  }
  const named = engine.ask('What is idempotency?', here);
  assert.equal(named.kind, 'define');
  assert.match(named.parts[0].text, /ID/);
});

test('the chat label keeps the words as typed, and a follow-up still works', () => {
  const { answer } = askWith('be-01-http-api', 'how do kafka consumer groups commit offsets', true);
  assert.equal(answer.state.about, 'kafka consumer groups commit offsets');
  const engine = asks.create({ page: askPage('stream-01-kafka-log') });
  const next = engine.ask('why?', { ...answer.state, scope: 'page' });
  assert.notEqual(next.kind, 'none');
  assert.ok(next.parts.length);
});

test('every quiz question names the section that teaches it', () => {
  const dir = path.join(ROOT, 'tracks');
  const kinds = ['pieces', 'beat', 'sim', 'options', 'compare', 'clouds', 'numbers', 'recap', 'lab', 'incidents', 'deeper'];
  for (const d of fs.readdirSync(dir)) {
    for (const f of fs.readdirSync(path.join(dir, d)).filter((x) => x.endsWith('.html'))) {
      const html = fs.readFileSync(path.join(dir, d, f), 'utf8');
      const kb = JSON.parse(html.match(/id="lbq-kb">([\s\S]*?)<\/script>/)[1]);
      kb.quiz.forEach((q, i) => {
        const at = `${f} question ${i + 1}`;
        assert.ok(Number.isInteger(q.t), `${at} has no "t"`);
        assert.ok(kb.secs[q.t], `${at} names a missing section`);
        assert.ok(kinds.includes(kb.secs[q.t].kind), `${at} points at a ${kb.secs[q.t].kind} section`);
        // "Go deeper" is a long fold, so the question also names the heading or bullet inside it.
        if (kb.secs[q.t].kind === 'deeper') assert.ok(q.h, `${at} has no "h"`);
        if (q.h) {
          const lead = q.h.replace(/&/g, '&amp;');
          assert.ok(html.includes(`<h3>${lead}</h3>`) || html.includes(`<li><b>${lead}</b>`), `${at} names a missing heading: ${q.h}`);
        }
      });
    }
  }
});

test('the chat finds the section on screen, whatever order the sections are filed in', () => {
  const src = fs.readFileSync(path.join(ROOT, 'assets', 'lb-ask.js'), 'utf8');
  const fn = src.match(/^function reading\(\)\{.*\}$/m)[0];
  const secs = ['one', 'two', 'three', 'story'].map((id) => ({ id, h: id }));
  const at = (tops) => new Function('W', 'D', 'KB', 'list', `${fn};return reading()`)(
    { innerHeight: 1000 },
    { getElementById: (id) => ({ getClientRects: () => [1], getBoundingClientRect: () => ({ top: tops[id] }) }) },
    { secs }, (x) => x).id;
  // On the page the story comes first, though it is filed last.
  assert.equal(at({ story: 500, one: 1500, two: 2500, three: 3500 }), 'story');
  assert.equal(at({ story: 100, one: 900, two: 1900, three: 2900 }), 'story');
  assert.equal(at({ story: -900, one: 100, two: 1100, three: 2100 }), 'one');
  assert.equal(at({ story: -2900, one: -1900, two: -900, three: 100 }), 'three');
  // A short section at the top of the screen wins over the next one, which already reaches the reading line.
  assert.equal(at({ story: -900, one: 80, two: 300, three: 1300 }), 'one');
  assert.equal(at({ story: -900, one: -300, two: 300, three: 1300 }), 'two');
});

test('the chat finds a two-word term another lesson teaches, even where the joined form is also used', () => {
  for (const q of ['how do kafka consumer groups work', 'What is a Kafka consumer group?']) {
    const e = asks.create({ page: askPage('storage-04-delta-lake-log'), course: askCourse });
    let r;
    for (let i = 0; i < 8 && (r = e.ask(q, {})).need; i++) r.need.forEach((s) => e.addPage(askPage(s)));
    assert.equal(r.level, 'high', q);
    assert.equal(r.sources[0].slug, 'stream-01-kafka-log', q);
  }
});
