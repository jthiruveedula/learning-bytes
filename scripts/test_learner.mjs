// Tests for assets/lb-learner.js and the generated data. No packages needed:
//   node scripts/test_learner.mjs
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
