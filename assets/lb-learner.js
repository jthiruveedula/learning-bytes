// The on-device learner model. Everything stays in this browser.
// Core (storage, scheduling, mastery, recommendation) never touches the DOM; the DOM
// part at the bottom only listens, so quiz, sim and chat code are unchanged.
// scripts/stamp_shared.py stamps this file into every page: rerun it after any edit here.
(function (root) {
  'use strict';
  var LB = root.LBLearner = root.LBLearner || {};

  var PRE = 'lb:v1:', HINTED = 'lb-hinted:', SCHEMA = 1, LOG_MAX = 2000, LOG_TRIM = 500, MB = 1048576, BIG = 1e15;
  var KEYS = ['meta', 'lesson', 'cards', 'skill', 'log', 'prefs'];
  var STATS = ['firstN', 'firstOk', 'dueN', 'dueOk'];
  var TYPES = ['quiz_answer', 'predict', 'sim_touch', 'mission_won', 'sim_fail_reached',
    'sim_fixed', 'lab_open', 'section_seen', 'lesson_done', 'hint_used'];

  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function obj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function num(v, lo, hi) { return typeof v === 'number' && isFinite(v) && v >= lo && v <= hi; }
  function int(v, lo, hi) { return num(v, lo, hi) && Math.floor(v) === v; }
  function str(v) { return typeof v === 'string' && v.length <= 100; }
  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

  // ---------- card ids (scripts/build_bank.py must stay identical) ----------
  function norm(s) {
    return String(s).replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"')
      .replace(/\s+/g, ' ').trim();
  }
  function fnv1a(s) {
    var bytes = new TextEncoder().encode(s), h = 0x811c9dc5, i;
    for (i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes[i], 0x01000193);
    return ('0000000' + (h >>> 0).toString(16)).slice(-8);
  }
  function cardId(slug, q) { return slug + ':' + fnv1a(norm(q)); }
  function dayNumber(d) { return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); }

  // ---------- FSRS-6 ----------
  // FSRS-6 scheduler and default parameters from open-spaced-repetition (github.com/open-spaced-repetition)
  var W = [0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796,
    1.4835, 0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542];
  var RETENTION = 0.9, DECAY = -W[20], FACTOR = Math.pow(0.9, 1 / DECAY) - 1;

  function retrievability(t, S) { return Math.pow(1 + FACTOR * t / S, DECAY); }
  function interval(S) {
    return clamp(Math.round(S / FACTOR * (Math.pow(RETENTION, 1 / DECAY) - 1)), 1, 36500);
  }
  function d0(grade) { return W[4] - Math.exp(W[5] * (grade - 1)) + 1; }
  // grade: 1 again, 2 hard, 3 good, 4 easy. card.reps 0 means no memory state yet.
  function review(card, grade, day) {
    var c = Object.assign({}, card), S, D, r;
    var reps = c.reps || 0, lapses = c.lapses || 0;
    if (!reps) {
      S = Math.max(W[grade - 1], 0.001);
      D = clamp(d0(grade), 1, 10);
    } else {
      r = retrievability(Math.max(0, day - c.last), c.s);
      if (grade === 1) {
        S = Math.min(W[11] * Math.pow(c.d, -W[12]) * (Math.pow(c.s + 1, W[13]) - 1) * Math.exp(W[14] * (1 - r)),
          c.s / Math.exp(W[17] * W[18]));
        lapses++;
      } else {
        S = c.s * (1 + Math.exp(W[8]) * (11 - c.d) * Math.pow(c.s, -W[9]) * (Math.exp(W[10] * (1 - r)) - 1) *
          (grade === 2 ? W[15] : 1) * (grade === 4 ? W[16] : 1));
      }
      S = Math.max(S, 0.001);
      D = c.d + (-W[6] * (grade - 3)) * (10 - c.d) / 9;
      D = clamp(W[7] * d0(4) + (1 - W[7]) * D, 1, 10);
    }
    c.s = S; c.d = D; c.reps = reps + 1; c.lapses = lapses; c.last = day; c.due = day + interval(S);
    return c;
  }

  // ---------- Bayesian Knowledge Tracing: one skill per lesson ----------
  var PRIOR = 0.3, SLIP = 0.1, GUESS = 0.25, LEARN = 0.15;
  function bktUpdate(p, correct) {
    var yes = p * (correct ? 1 - SLIP : SLIP), no = (1 - p) * (correct ? GUESS : 1 - GUESS);
    var post = yes / (yes + no);
    return post + (1 - post) * LEARN;
  }
  function skillLabel(k) {
    if (!k) return null;
    if (k.p >= 0.85 && k.evidence.length >= 2) return 'solid';
    return k.p < 0.5 ? 'shaky' : 'practised';
  }

  // ---------- validation, shared by export (drop bad entries) and import (reject) ----------
  function clean(data, map, strict) {
    var out = { meta: {}, lesson: {}, cards: {}, skill: {}, log: [], prefs: {} };
    function bad() { if (strict) throw new Error('it has data this course does not recognise'); }
    function known(s) { return typeof s === 'string' && own(map.title, s); }
    function records(name, okKey, pick) {
      var src = data[name];
      if (src === undefined) return;
      if (!obj(src)) return bad();
      Object.keys(src).forEach(function (k) {
        var r = okKey(k) && obj(src[k]) && pick(src[k]);
        if (r) out[name][k] = r; else bad();
      });
    }

    var m = data.meta;
    if (m !== undefined && !(obj(m) && !Object.keys(m).length)) {
      if (obj(m) && m.schema === SCHEMA && num(m.created, 0, BIG) && num(m.updated, 0, BIG) && obj(m.stats) &&
          STATS.every(function (k) { return int(m.stats[k], 0, 1e9); })) {
        out.meta = { schema: SCHEMA, created: m.created, updated: m.updated, stats: {} };
        STATS.forEach(function (k) { out.meta.stats[k] = m.stats[k]; });
      } else bad();
    }
    records('lesson', known, function (r) {
      return num(r.opened, 0, BIG) && int(r.n, 0, 1000) && (r.furthestSection === null || str(r.furthestSection)) &&
        typeof r.done === 'boolean' && num(r.t, 0, BIG) &&
        { opened: r.opened, n: r.n, furthestSection: r.furthestSection, done: r.done, t: r.t };
    });
    records('cards', function (id) { return /^[a-z0-9-]+:[0-9a-f]{8}$/.test(id) && known(id.split(':')[0]); }, function (r) {
      return num(r.s, 0, 1e7) && num(r.d, 0, 10) && int(r.due, 0, 1e7) && int(r.reps, 0, 1e6) &&
        int(r.lapses, 0, 1e6) && int(r.last, 0, 1e7) && (r.f === 0 || r.f === 1) && (!r.reps || (r.s > 0 && r.d >= 1)) &&
        { s: r.s, d: r.d, due: r.due, reps: r.reps, lapses: r.lapses, last: r.last, f: r.f };
    });
    records('skill', known, function (r) {
      var won = {};
      if (!(num(r.p, 0, 1) && Array.isArray(r.evidence) && r.evidence.length <= 50 && r.evidence.every(str) &&
          (r.weakSection === null || str(r.weakSection)) && obj(r.won))) return null;
      if (!Object.keys(r.won).every(function (k) {
        if (k === '__proto__' || !str(k) || !int(r.won[k], 0, 1e7)) return false;
        won[k] = r.won[k];
        return true;
      })) return null;
      return { p: r.p, evidence: r.evidence.slice(), weakSection: r.weakSection, won: won };
    });
    if (data.log !== undefined) {
      if (!Array.isArray(data.log) || data.log.length > LOG_MAX) bad();
      if (Array.isArray(data.log)) data.log.slice(-LOG_MAX).forEach(function (r) {
        if (Array.isArray(r) && r.length === 5 && num(r[0], 0, BIG) && TYPES.indexOf(r[1]) >= 0 && known(r[2]) &&
            str(r[3]) && (num(r[4], -1e9, 1e9) || str(r[4]))) out.log.push(r.slice());
        else bad();
      });
    }
    var p = data.prefs;
    if (p !== undefined) {
      if (!obj(p)) bad();
      else {
        if (p.route !== undefined) {
          if (p.route === null || map.routes.some(function (x) { return x.name === p.route; })) out.prefs.route = p.route;
          else bad();
        }
        if (p.analyticsOptOut !== undefined) {
          if (typeof p.analyticsOptOut === 'boolean') out.prefs.analyticsOptOut = p.analyticsOptOut;
          else bad();
        }
      }
    }
    return out;
  }

  // ---------- the app: storage, event pipeline, recommendation ----------
  function create(opts) {
    var storage = opts.storage, session = opts.session, now = opts.now || Date.now;
    var map = opts.map || { order: [], title: {}, pre: {}, routes: [], qn: {} };
    var overlay = {}; // keys that could not be written; read before storage
    var dead = false; // set by clearAll: this instance writes nothing more

    function today() { return dayNumber(new Date(now())); }
    function known(slug) { return typeof slug === 'string' && own(map.title, slug); }

    function raw(key) {
      if (own(overlay, key)) return overlay[key];
      try { return storage.getItem(key); } catch (e) { return null; }
    }
    function parse(key, list) {
      try {
        var v = JSON.parse(raw(key));
        if (list ? Array.isArray(v) : obj(v)) return v;
      } catch (e) { /* unparsable reads as empty */ }
      return list ? [] : {};
    }
    // Only records of the right shape come back, so a damaged or hand-edited entry can never break a page.
    function read(name) {
      var data = {};
      data[name] = parse(PRE + name, name === 'log');
      return clean(data, map, false)[name];
    }
    function newer() { var v = parse(PRE + 'meta').schema; return typeof v === 'number' && v > SCHEMA; }

    function put(name, value) {
      var key = PRE + name, text = JSON.stringify(value);
      try {
        storage.setItem(key, text);
        delete overlay[key];
        return;
      } catch (e) {
        if (e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22)) {
          try {
            if (name === 'log') text = JSON.stringify(value.slice(-LOG_TRIM));
            else {
              var log = read('log');
              if (log.length > LOG_TRIM) storage.setItem(PRE + 'log', JSON.stringify(log.slice(-LOG_TRIM)));
            }
            storage.setItem(key, text);
            delete overlay[key];
            return;
          } catch (e2) { /* fall through to memory */ }
        }
      }
      overlay[key] = text;
    }

    function seen() { // slugs the lesson pages themselves marked as visited
      var out = {};
      Object.keys(parse('edu-seen')).forEach(function (f) {
        var s = f.replace(/\.html$/, '');
        if (s !== f && known(s)) out[s] = true;
      });
      return out;
    }
    function lastSeen() {
      var s = String(raw('edu-last') || '').replace(/\.html$/, '');
      return known(s) ? s : null;
    }
    function newLesson() { return { opened: now(), n: 0, furthestSection: null, done: false, t: now() }; }

    // Old progress counts as "opened", never as "done". Runs when meta is first created.
    function withOld(lessons) {
      var last = lastSeen();
      Object.keys(seen()).forEach(function (s) {
        if (own(lessons, s)) return;
        lessons[s] = newLesson();
        lessons[s].t = s === last ? now() - 1 : 0;
      });
      return lessons;
    }
    function migrate() {
      if (Object.keys(seen()).length) put('lesson', withOld(read('lesson')));
    }

    // Every write starts here. Returns meta (save it with put), or null when writing is off.
    function begin() {
      if (dead || newer()) return null;
      var m = read('meta');
      if (!m.schema) {
        m = { schema: SCHEMA, created: now(), updated: now(), stats: { firstN: 0, firstOk: 0, dueN: 0, dueOk: 0 } };
        migrate();
        put('meta', m);
      }
      if (!obj(m.stats)) m.stats = { firstN: 0, firstOk: 0, dueN: 0, dueOk: 0 };
      m.updated = now();
      return m;
    }

    function addLog(type, slug, itemKey, value) {
      var log = read('log');
      log.push([now(), type, slug, String(itemKey == null ? '' : itemKey).slice(0, 100), value]);
      put('log', log.slice(-LOG_MAX));
    }

    function lessonRec(lessons, slug) {
      if (!own(lessons, slug) || !obj(lessons[slug])) lessons[slug] = newLesson();
      return lessons[slug];
    }
    function skillRec(skills, slug) {
      var k = own(skills, slug) && obj(skills[slug]) ? skills[slug] : {};
      if (!num(k.p, 0, 1)) k.p = PRIOR;
      if (!Array.isArray(k.evidence)) k.evidence = [];
      if (k.weakSection === undefined) k.weakSection = null;
      if (!obj(k.won)) k.won = {};
      skills[slug] = k;
      return k;
    }
    function addEvidence(k, item) {
      if (k.evidence.indexOf(item) < 0) k.evidence = k.evidence.concat(item).slice(-50);
    }

    // Write wrapper for the simple events.
    function write(slug, fn) {
      if (!known(slug)) return;
      var m = begin();
      if (!m) return;
      fn(m);
      put('meta', m);
    }

    function open(slug) {
      write(slug, function () {
        var lessons = read('lesson');
        lessonRec(lessons, slug).t = now();
        put('lesson', lessons);
      });
    }

    // a: {slug, question, correct, at, hinted, away}
    function answer(a) {
      var id = cardId(a.slug, a.question), out = { cardId: id, scheduled: false, due: null };
      write(a.slug, function (m) {
        var day = today(), correct = !!a.correct, cards = read('cards');
        var c = own(cards, id) && obj(cards[id]) ? cards[id] : null;
        if (!a.away) {
          var lessons = read('lesson');
          lessonRec(lessons, a.slug).t = now();
          put('lesson', lessons);
        }
        addLog('quiz_answer', a.slug, id.slice(-8), correct ? 1 : 0);
        if (c && c.last === day) { out.due = c.due; return; } // one answer per card per day counts
        var isNew = !c;
        if (isNew) c = { s: 0, d: 0, due: day + 1, reps: 0, lapses: 0, last: day, f: correct && !a.hinted ? 1 : 0 };
        if (!a.hinted) {
          if (isNew) { m.stats.firstN++; m.stats.firstOk += correct ? 1 : 0; }
          else if (c.reps > 0 && c.due <= day) { m.stats.dueN++; m.stats.dueOk += correct ? 1 : 0; }
          c = review(c, correct ? 3 : 1, day);
          var skills = read('skill'), k = skillRec(skills, a.slug);
          k.p = bktUpdate(k.p, correct);
          if (correct) {
            addEvidence(k, id);
            if (k.weakSection === a.at) k.weakSection = null;
          } else k.weakSection = a.at || null;
          put('skill', skills);
        } else if (correct) {
          c.due = day + 1;
          c.last = day;
        } else c = review(c, 1, day);
        cards[id] = c;
        put('cards', cards);
        out.scheduled = true;
        out.due = c.due;
      });
      return out;
    }

    return {
      open: open,
      answer: answer,
      section: function (slug, s) {
        write(slug, function () {
          var lessons = read('lesson'), rec = lessonRec(lessons, slug);
          rec.n = Math.max(rec.n || 0, s.count || 0);
          if (s.furthest) rec.furthestSection = String(s.id).slice(0, 100);
          put('lesson', lessons);
          addLog('section_seen', slug, s.id, 1);
        });
      },
      hint: function (slug, itemKey) { write(slug, function () { addLog('hint_used', slug, itemKey, 1); }); },
      predict: function (slug, key, correct) {
        write(slug, function () { addLog('predict', slug, key, correct == null ? '' : correct ? 1 : 0); });
      },
      missionWon: function (slug, key) {
        key = String(key).slice(0, 90);
        write(slug, function () {
          var day = today(), skills = read('skill'), k = skillRec(skills, slug);
          if (own(k.won, key) && k.won[key] === day) return;
          k.won[key] = day;
          k.p = bktUpdate(k.p, true);
          addEvidence(k, 'mis:' + key);
          put('skill', skills);
          addLog('mission_won', slug, key, 1);
        });
      },
      event: function (type, slug, itemKey, value) {
        if (TYPES.indexOf(type) < 0) return;
        write(slug, function () {
          if (type === 'lesson_done') {
            var lessons = read('lesson'), rec = lessonRec(lessons, slug);
            if (rec.done) return;
            rec.done = true;
            put('lesson', lessons);
            addLog(type, slug, '', 1);
          } else addLog(type, slug, itemKey, value === undefined ? 1 : value);
        });
      },

      lesson: function (slug) { var l = read('lesson'); return own(l, slug) ? l[slug] : null; },
      skill: function (slug) {
        var s = read('skill');
        if (!own(s, slug) || !obj(s[slug])) return null;
        var k = skillRec(s, slug);
        return Object.assign({ label: skillLabel(k) }, k);
      },
      card: function (id) { var c = read('cards'); return own(c, id) ? c[id] : null; },
      prefs: function (patch) {
        var p = Object.assign({ route: null, analyticsOptOut: false }, read('prefs'));
        if (patch) {
          var m = begin();
          if (m) {
            if (patch.route !== undefined) p.route = patch.route;
            if (patch.analyticsOptOut !== undefined) p.analyticsOptOut = !!patch.analyticsOptOut;
            put('prefs', p);
            put('meta', m);
          }
        }
        return p;
      },
      due: due,
      // Forget cards for questions that were edited. Only touches lessons the id list covers.
      prune: function (ids) {
        var keep = {}, covered = {};
        ids.forEach(function (id) { keep[id] = true; covered[id.split(':')[0]] = true; });
        var cards = read('cards');
        var gone = Object.keys(cards).filter(function (id) { return own(covered, id.split(':')[0]) && !own(keep, id); });
        var m = gone.length && begin();
        if (!m) return 0;
        gone.forEach(function (id) { delete cards[id]; });
        put('cards', cards);
        put('meta', m);
        return gone.length;
      },
      recommend: recommend,
      stats: function () {
        var lessons = read('lesson'), opened = seen(), m = read('meta'), skills = read('skill');
        var out = { opened: 0, finished: 0, answered: Object.keys(read('cards')).length, due: due().length,
          firstN: 0, firstOk: 0, dueN: 0, dueOk: 0, solid: [], practised: [], shaky: [] };
        Object.keys(lessons).filter(known).forEach(function (s) {
          opened[s] = true;
          if (lessons[s].done) out.finished++;
        });
        out.opened = Object.keys(opened).length;
        if (obj(m.stats)) STATS.forEach(function (k) { out[k] = m.stats[k] || 0; });
        map.order.forEach(function (s) {
          if (own(skills, s) && obj(skills[s])) out[skillLabel(skillRec(skills, s))].push(s);
        });
        return out;
      },
      exportData: function () {
        var data = {};
        KEYS.forEach(function (n) { data[n] = read(n); });
        // Progress from before this file existed must be in the export, or importing it would wipe it.
        if (!data.meta.schema) data.lesson = withOld(data.lesson);
        return { app: 'learning-bytes', schema: SCHEMA, exported: new Date(now()).toISOString(),
          data: clean(data, map, false) };
      },
      importData: importData,
      clearAll: clearAll,
      hinted: hinted,
      mode: function () {
        if (newer()) return 'readonly';
        if (dead) return 'ok';
        if (Object.keys(overlay).length) return 'memory';
        try {
          storage.setItem(PRE + 'probe', '1');
          storage.removeItem(PRE + 'probe');
          return 'ok';
        } catch (e) { return 'memory'; }
      }
    };

    // Due cards, oldest first. knownIds (array, optional) limits them to questions that exist.
    function due(knownIds) {
      var cards = read('cards'), day = today(), ok = null;
      if (knownIds) { ok = {}; knownIds.forEach(function (id) { ok[id] = true; }); }
      return Object.keys(cards).filter(function (id) {
        return obj(cards[id]) && cards[id].due <= day && known(id.split(':')[0]) && (!ok || own(ok, id));
      }).map(function (id) {
        return Object.assign({ id: id, slug: id.split(':')[0] }, cards[id]);
      }).sort(function (a, b) { return a.due - b.due || a.last - b.last || (a.id < b.id ? -1 : 1); });
    }

    function recommend(q) {
      var current = (q && q.current) || null;
      var lessons = read('lesson'), cards = read('cards'), visited = seen();
      var order = map.order, title = map.title;
      var recorded = Object.keys(lessons).filter(known).sort(function (a, b) { return lessons[b].t - lessons[a].t; });
      var perLesson = {};
      Object.keys(cards).forEach(function (id) {
        var s = id.split(':')[0];
        perLesson[s] = (own(perLesson, s) ? perLesson[s] : 0) + 1;
      });
      function cardCount(s) { return own(perLesson, s) ? perLesson[s] : 0; }
      function opened(s) { return own(lessons, s) || own(visited, s); }
      function firstUnmet(s) {
        var pre = map.pre[s] || [], i;
        for (i = 0; i < pre.length; i++) if (!opened(pre[i])) return firstUnmet(pre[i]) || pre[i];
        return null;
      }
      function rec(kind, slug, href, reason, count, skip) {
        return { kind: kind, slug: slug, href: href, reason: reason, count: count || null, skip: skip || null };
      }
      function go(kind, s, reason, skip) { return rec(kind, s, s + '.html', reason, null, skip); }

      var fresh = !recorded.length && !Object.keys(cards).length && !Object.keys(visited).length;
      if (fresh && order[0] && order[0] !== current) return go('start', order[0], 'Needs no background. Start here.');

      var n = due().length;
      if (n) return rec('review', null, 'index.html#lb-review',
        'Due now. Checking again helps you remember.', n);

      var started = recorded.filter(function (s) {
        return s !== current && !lessons[s].done && (cardCount(s) > 0 || lessons[s].n >= 3) &&
          (map.qn[s] || 0) > cardCount(s);
      })[0];
      if (started) {
        var left = map.qn[started] - cardCount(started), at = lessons[started].furthestSection;
        return rec('resume', started, started + '.html' + (at ? '#' + at : ''),
          'You started this and have ' + left + (left === 1 ? ' question' : ' questions') + ' left.', left);
      }

      var L = recorded[0], skills = read('skill');
      if (L && own(skills, L) && obj(skills[L]) && skillLabel(skillRec(skills, L)) === 'shaky') {
        var need = firstUnmet(L);
        if (need && need !== current) return go('prereq', need, 'You missed questions in ' + title[L] + '. It builds on ' + title[need] + '.');
      }

      function free(s) { return s !== current && !opened(s); }
      var name = read('prefs').route, route = map.routes.filter(function (r) { return r.name === name; })[0];
      var target = route && route.files.filter(free)[0], onRoute = !!target;
      if (!target) {
        // Same order as nextPage() in index.html.
        var last = lastSeen();
        if (!last || !opened(last)) last = L;
        if (last) target = order.slice(order.indexOf(last) + 1).filter(free)[0];
        if (!target) {
          var furthest = -1;
          order.forEach(function (s, i) { if (opened(s)) furthest = i; });
          target = order.slice(furthest + 1).filter(free)[0] || order.filter(free)[0];
        }
      }
      if (target) {
        var pre = firstUnmet(target);
        if (pre && pre !== current) return go('prereq', pre, title[target] + ' builds on ' + title[pre] + '.', { slug: target });
        return go('lesson', target, onRoute ? 'Next on your route: ' + route.name + '.' : 'Next unread lesson.');
      }
      return rec('done', null, null, "You've opened every lesson.");
    }

    function importData(text) {
      function fail(why) { return { ok: false, error: why }; }
      if (dead) return fail('your data was just deleted. Reload the page.');
      if (newer()) return fail('this browser has data from a newer version. Reload the page.');
      if (typeof text !== 'string' || text.length > MB || new TextEncoder().encode(text).length > MB) {
        return fail('it is larger than 1 MB.');
      }
      var file, data;
      try {
        file = JSON.parse(text, function (k, v) {
          if (k === '__proto__') throw new Error('reserved key');
          return v;
        });
      } catch (e) { return fail('it is not a valid data file.'); }
      if (!obj(file) || file.app !== 'learning-bytes') return fail('it is not a Learning Bytes export.');
      if (file.schema !== SCHEMA) return fail('it was saved by a different version.');
      if (!obj(file.data)) return fail('it has no data.');
      try { data = clean(file.data, map, true); } catch (e) { return fail(e.message + '.'); }

      var next = {};
      KEYS.forEach(function (n) {
        var v = data[n];
        next[PRE + n] = (Array.isArray(v) ? v.length : Object.keys(v).length) ? JSON.stringify(v) : null;
      });
      // The lesson pages' own progress marks, in the format their nav script writes.
      var visited = {}, last = null;
      Object.keys(data.lesson).forEach(function (s) {
        visited[s + '.html'] = 1;
        if (!last || data.lesson[s].t > data.lesson[last].t) last = s;
      });
      next['edu-seen'] = last ? JSON.stringify(visited) : null;
      next['edu-last'] = last ? last + '.html' : null;

      function apply(values) {
        Object.keys(values).forEach(function (k) {
          if (values[k] === null) storage.removeItem(k); else storage.setItem(k, values[k]);
        });
      }
      var before = {};
      try {
        Object.keys(next).forEach(function (k) { before[k] = storage.getItem(k); });
        apply(next);
      } catch (e) {
        try { apply(before); } catch (e2) { /* storage is gone */ }
        return fail('this browser is blocking storage or is out of space.');
      }
      overlay = {};
      return { ok: true };
    }

    // Questions hinted but not yet answered, per lesson, for this tab: a reload must not forget them.
    function hinted(slug, ids) {
      var out = {};
      try {
        if (!ids) (JSON.parse(session.getItem(HINTED + slug)) || []).forEach(function (id) { out[id] = true; });
        else if (dead) return ids;
        else if (Object.keys(ids).length) session.setItem(HINTED + slug, JSON.stringify(Object.keys(ids)));
        else session.removeItem(HINTED + slug);
      } catch (e) { /* blocked */ }
      return ids || out;
    }

    function clearAll() {
      dead = true;
      overlay = {};
      var ok = true, keys = ['edu-seen', 'edu-last', 'edu-capstone', 'lb-values', 'lb-plain'], i, k;
      try {
        for (i = 0; i < storage.length; i++) {
          k = storage.key(i);
          if (k.indexOf(PRE) === 0 || k.indexOf('lbq:') === 0) keys.push(k);
        }
        keys.forEach(function (key) { storage.removeItem(key); });
      } catch (e) { ok = false; }
      try {
        session.removeItem('edu-trip');
        for (i = session.length - 1; i >= 0; i--) {
          k = session.key(i);
          if (k.indexOf(HINTED) === 0) session.removeItem(k);
        }
      } catch (e) { /* blocked */ }
      return { ok: ok };
    }
  }

  LB.norm = norm;
  LB.fnv1a = fnv1a;
  LB.cardId = cardId;
  LB.dayNumber = dayNumber;
  LB.fsrs = { review: review, retrievability: retrievability, interval: interval };
  LB.bkt = { update: bktUpdate };
  LB.skillLabel = skillLabel;
  LB.create = create;

  // Where order 4217 is on this lesson, from map.story (scripts/lb_story.json). Null unless the
  // lesson is a live stop. Only live stops are linked; with none earlier, "previous" is the home trip.
  LB.storyAt = function (map, slug) {
    var stops = map && Array.isArray(map.story) ? map.story : [], i, k, prev = null, next = null;
    for (i = 0; i < stops.length && stops[i].slug !== slug; i++);
    if (i === stops.length || stops[i].live !== true) return null;
    function to(s) { return { slug: s.slug, href: s.slug + '.html', text: s.line }; }
    for (k = i - 1; k >= 0 && !prev; k--) if (stops[k].live === true) prev = to(stops[k]);
    for (k = i + 1; k < stops.length && !next; k++) if (stops[k].live === true) next = to(stops[k]);
    return { stop: stops[i].stop, of: stops.length, verb: stops[i].verb, team: stops[i].team || null,
      prev: prev || { slug: null, href: 'index.html#trip', text: i ? stops[i - 1].line : 'the lift on the home page' },
      next: next };
  };

  // ---------- DOM layer: which answer was clicked ----------
  var PREFIX = /^Q?\s?\d{1,2}[.):]?\s*$/i;

  LB.index = function (slug, quiz, secs) {
    var ix = { slug: slug, quiz: quiz || [], secs: secs || [], q: [], byQ: Object.create(null), byOpt: Object.create(null) };
    ix.quiz.forEach(function (item, i) {
      ix.q[i] = norm(item.q);
      ix.byQ[ix.q[i]] = i;
      item.o.forEach(function (o) {
        var key = norm(o);
        (ix.byOpt[key] || (ix.byOpt[key] = [])).push(i);
      });
    });
    return ix;
  };

  function hit(ix, i, option, block, source) {
    var item = ix.quiz[i], sec = ix.secs[item.s] || {};
    return { slug: ix.slug, question: item.q, options: item.o, correct: option === norm(item.o[item.a]),
      block: block, source: source, at: sec.id || '', h: sec.h || '' };
  }

  // The chat bot's quiz card. Pages use class "qz" too, so the button class matters.
  function chatBox(button) { return button.classList.contains('op') ? button.closest('.qz') : null; }

  // Returns the quiz answer a button stands for, or null. Never guesses.
  LB.resolve = function (button, ix) {
    var chat = chatBox(button);
    if (chat) {
      var span = button.querySelector('span'), h4 = chat.querySelector('h4');
      if (!span || !h4) return null;
      var found = ix.byQ[norm(h4.textContent)], said = norm(span.textContent);
      if (found === undefined || ix.quiz[found].o.map(norm).indexOf(said) < 0) return null;
      return hit(ix, found, said, chat, 'chat');
    }
    var text = norm(button.textContent), cands = ix.byOpt[text];
    if (!cands) {
      text = text.replace(/^[A-F][.)]\s+/, '');
      cands = ix.byOpt[text];
    }
    var node = button.parentElement, depth, i, j;
    for (depth = 0; cands && node && depth < 4; depth++, node = node.parentElement) {
      var heads = node.querySelectorAll('h3,h4');
      for (i = 0; i < heads.length; i++) {
        var head = norm(heads[i].textContent);
        for (j = 0; j < cands.length; j++) {
          var q = ix.q[cands[j]];
          if (head === q || (head.slice(-q.length) === q && PREFIX.test(head.slice(0, -q.length)))) {
            return hit(ix, cands[j], text, node, 'page');
          }
        }
      }
    }
    var box = button.classList.contains('xopt') && button.closest('.xq[data-a]');
    var h3 = box && box.querySelector('h3');
    if (!h3) return null;
    var options = Array.prototype.slice.call(box.querySelectorAll('.xopt'));
    return { slug: ix.slug, question: norm(h3.textContent), options: options.map(function (o) { return norm(o.textContent); }),
      correct: options.indexOf(button) === Number(box.getAttribute('data-a')), block: box, source: 'static', at: 'quiz', h: '' };
  };

  // ---------- hooks for the visible features ----------
  var handlers = {};
  LB.on = function (name, fn) { (handlers[name] || (handlers[name] = [])).push(fn); };
  function emit(name, detail) {
    setTimeout(function () { // after the page's own click handlers
      (handlers[name] || []).forEach(function (fn) {
        try { fn(detail); } catch (e) { console.error(e); }
      });
    }, 0);
  }
  LB.home = LB.home || function () {};

  // view: this page load. ix is null unless the page is a lesson.
  var view = LB.view = { slug: null, ix: null, tally: {}, hinted: {} };

  // Call when a hint is shown: the next answer to this question is stored as hinted.
  LB.markHinted = function (question) {
    if (!view.slug) return null;
    var id = cardId(view.slug, question);
    view.hinted[id] = true;
    LB.app.hinted(view.slug, view.hinted);
    LB.app.hint(view.slug, id.slice(-8));
    return id;
  };

  var bank = null;
  LB.loadBank = function () {
    if (!bank) {
      bank = fetch('lb-bank.json', { cache: 'no-cache' }).then(function (r) {
        if (!r.ok) throw new Error('lb-bank.json ' + r.status);
        return r.json();
      });
      bank.catch(function () { bank = null; });
    }
    return bank;
  };

  function initDOM() {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
  }

  function start() {
    var map = root.LB_MAP;
    if (!map || LB.app) return;
    function webStorage(name) { try { return root[name]; } catch (e) { return null; } }
    var app = LB.app = create({ storage: webStorage('localStorage'), session: webStorage('sessionStorage'), map: map });
    var trusted = false, once = {}, touched = {}, sectionsSeen = {}, wasBad = new WeakSet();
    var VERDICT = LB.VERDICT = '.verd,[data-verdict]'; // a simulator's verdict line

    function safe(fn) {
      return function () {
        try { return fn.apply(this, arguments); } catch (e) { console.error(e); }
      };
    }
    function first(key) {
      if (once[key]) return false;
      once[key] = true;
      return true;
    }
    function indexIn(el, scope, selector) { return Array.prototype.indexOf.call(scope.querySelectorAll(selector), el); }

    function record(r) {
      var id = cardId(r.slug, r.question), away = r.slug !== view.slug;
      var res = app.answer({ slug: r.slug, question: r.question, correct: r.correct, at: r.at,
        hinted: view.hinted[id] === true, away: away });
      if (view.hinted[id]) {
        delete view.hinted[id];
        app.hinted(view.slug, view.hinted);
      }
      var detail = Object.assign({ id: id, away: away, scheduled: res.scheduled, due: res.due }, r);
      if (!away) {
        if (r.source === 'page' && !view.tally[id]) view.tally[id] = detail;
        if (view.ix.quiz.length && view.ix.quiz.every(function (q) { return app.card(cardId(view.slug, q.q)); })) {
          app.event('lesson_done', view.slug, '', 1);
        }
      }
      emit('answer', detail);
    }

    // A chat quiz question from another lesson: find it in the question bank.
    function fromBank(button, box) {
      var span = button.querySelector('span'), h4 = box.querySelector('h4');
      if (!span || !h4) return;
      var question = norm(h4.textContent), said = norm(span.textContent);
      LB.loadBank().then(safe(function (data) {
        var q = data.q.filter(function (x) { return norm(x.q) === question && x.o.map(norm).indexOf(said) >= 0; })[0];
        if (q) record({ slug: q.slug, question: q.q, options: q.o, correct: said === norm(q.o[q.a]), block: box,
          source: 'chat', at: q.at, h: q.h });
      })).catch(function () { /* no bank: the answer goes unrecorded */ });
    }

    // "Guess first" style controls. Logged only; value '' when the page does not mark the guess at once.
    // True when the button was one of them.
    function predict(button) {
      var box, key, name;
      function log(k, correct) { if (first(k)) app.predict(view.slug, k, correct); }
      // The page marks the choice in its own handler (some re-render), so look afterwards.
      function later(k, correct) { setTimeout(safe(function () { log(k, correct()); }), 0); }
      function has(n) { return button.hasAttribute(n); }
      function marked(el, right, wrong) {
        return el && el.classList.contains(right) ? true : el && el.classList.contains(wrong) ? false : null;
      }
      box = button.closest('.cb-q');
      if (box && has('data-i')) {
        key = 'cbq:' + indexIn(box, document, '.cb-q');
        later(key, function () { return marked(button, 'cbq-ok', 'cbq-no2'); });
        return true;
      }
      box = button.closest('.predict');
      name = box && ['data-p', 'data-v', 'data-g', 'data-guess'].filter(has)[0];
      if (name) {
        log('p:' + (box.id || indexIn(box, document, '.predict')),
          box.hasAttribute('data-answer') ? button.getAttribute(name) === box.getAttribute('data-answer') : null);
        return true;
      }
      box = button.classList.contains('lbv-primary') && button.closest('[data-lbv="predict"]');
      if (box) {
        var checked = box.querySelector('input:checked');
        if (checked) {
          log('v:' + (box.id || indexIn(box, document, '[data-lbv="predict"]')),
            box.hasAttribute('data-answer') ? checked.value === box.getAttribute('data-answer') : null);
        }
        return true;
      }
      box = button.classList.contains('pchip') && button.closest('#sPred,#sGuess,#sAsk,#ask');
      name = box && ['data-p', 'data-g', 'data-v', 'data-i'].filter(has)[0];
      if (name) {
        var asked = box.querySelector('p'), choice = '.pchip[' + name + '="' + button.getAttribute(name) + '"]';
        later('g:' + box.id + ':' + fnv1a(norm(asked ? asked.textContent : '')),
          function () { return marked(box.querySelector(choice), 'ok', 'no'); });
        return true;
      }
      if (button.id === 'kpgo') {
        var q = document.getElementById('kpq');
        log('kp:' + fnv1a(norm(q ? q.textContent : '')), null);
        return true;
      }
      if (button.classList.contains('iguess')) {
        var incident = document.querySelector('.icard[aria-pressed="true"]');
        later('iq:' + (incident ? incident.getAttribute('data-inc') : ''),
          function () { return marked(button, 'right', 'wrong'); });
        return true;
      }
      if (has('data-pred')) {
        later('run', function () { return null; });
        return true;
      }
      return false;
    }

    function touch(target, isClick) {
      if (!view.slug || !target.closest || target.closest('[data-lrn]')) return;
      var sec = target.closest('section#sim,section#options');
      if (!sec) {
        var control = target.closest('.simctl');
        sec = control && control.closest('section[id]');
      }
      if (sec) {
        touched[sec.id] = true;
        if (first('touch:' + sec.id)) app.event('sim_touch', view.slug, sec.id, 1);
      }
      if (isClick && target.closest('section#lab') && first('lab')) app.event('lab_open', view.slug, '', 1);
    }

    function onClick(e) {
      if (!e.isTrusted) return;
      var path = e.composedPath(), button = null, i;
      trusted = true;
      for (i = 0; i < path.length && !button; i++) if (path[i].tagName === 'BUTTON') button = path[i];
      touch(path[0], true);
      if (!button || button.disabled || button.getAttribute('aria-disabled') === 'true' || button.hasAttribute('data-lrn') ||
          button.classList.contains('term') || button.closest('h1,h2,h3,h4')) return;
      if (view.slug && button.closest('section#quiz') && (button.classList.contains('rst') || button.id === 'xs-retry')) {
        view.tally = {};
        view.hinted = app.hinted(view.slug, {});
        emit('reset', {});
        return;
      }
      if (view.slug && predict(button)) return;
      var r = view.ix && LB.resolve(button, view.ix);
      if (r) record(r);
      else {
        var box = chatBox(button);
        if (box) fromBank(button, box);
      }
    }

    // Missions and simulator verdicts show up only as class changes (some pages redraw the buttons instead).
    var MISSION = ['button.won', 'button.solved', 'button.icard[data-inc].ok', 'button.kmcard[data-i].done',
      'button.ko-mb[data-i].done', 'button.k-mb[data-i].done'].concat(['kn-mb', 'km', 'kb-mb', 'mb', 'ko-mc',
      'mcard', 'pbtn'].map(function (c) { return 'button.' + c + '[data-m].done'; })).join(',');

    function mission(el) {
      var key = ['data-m', 'data-mission', 'data-mi', 'data-i', 'data-inc', 'data-c'].map(function (n) {
        return el.getAttribute(n);
      }).filter(function (v) { return v !== null; })[0];
      if (key === undefined) key = String(indexIn(el, el.closest('section[id]') || document, 'button:not([data-lrn])'));
      if (first('mission:' + key) && trusted) app.missionWon(view.slug, key);
    }

    function onChanges(changes) {
      changes.forEach(function (change) {
        var el = change.target;
        if (change.type === 'childList') {
          Array.prototype.forEach.call(change.addedNodes, function (node) {
            if (node.nodeType !== 1) return;
            if (node.matches(MISSION)) mission(node);
            else if (node.firstElementChild) Array.prototype.forEach.call(node.querySelectorAll(MISSION), mission);
          });
          return;
        }
        if (el.tagName === 'BUTTON') {
          if (el.matches(MISSION)) mission(el);
          return;
        }
        var cls = el.classList, old = ' ' + (change.oldValue || '') + ' ';
        if (!el.matches(VERDICT)) return;
        var sec = el.closest('section[id]');
        if (!sec || !touched[sec.id]) return; // load state is never an event
        var id = el.id || sec.id + ':' + indexIn(el, sec, VERDICT);
        if (old.indexOf(' bad ') >= 0 || cls.contains('bad')) wasBad.add(el);
        if (cls.contains('bad') && old.indexOf(' bad ') < 0 && first('fail:' + id)) {
          app.event('sim_fail_reached', view.slug, id, 1);
        }
        if (wasBad.has(el) && cls.contains('good') && !cls.contains('bad') && first('fixed:' + id)) {
          app.event('sim_fixed', view.slug, id, 1);
        }
      });
    }

    function watchSections() {
      if (!root.IntersectionObserver) return;
      var all = Array.prototype.slice.call(document.querySelectorAll('section[id]'));
      var ids = all.map(function (s) { return s.id; });
      var io = new IntersectionObserver(safe(function (entries) {
        entries.forEach(function (entry) {
          var id = entry.target.id;
          if (!entry.isIntersecting || sectionsSeen[id]) return;
          sectionsSeen[id] = true;
          io.unobserve(entry.target);
          var rec = app.lesson(view.slug);
          app.section(view.slug, { id: id, count: Object.keys(sectionsSeen).length,
            furthest: ids.indexOf(id) > ids.indexOf(rec && rec.furthestSection) });
        });
      }), { rootMargin: '0px 0px -40% 0px' });
      all.forEach(function (s) { io.observe(s); });
    }

    safe(function () {
      var el = document.getElementById('lbq-kb'), kb = el && JSON.parse(el.textContent);
      if (kb && own(map.title, kb.slug)) {
        view.slug = kb.slug;
        view.ix = LB.index(kb.slug, kb.quiz, kb.secs);
        app.open(kb.slug);
        view.hinted = app.hinted(kb.slug);
      }
    })();
    document.addEventListener('click', safe(onClick), true);
    document.addEventListener('input', safe(function (e) {
      if (!e.isTrusted) return;
      trusted = true;
      touch(e.composedPath()[0], false);
    }), true);
    if (view.slug) {
      safe(function () {
        Array.prototype.forEach.call(document.querySelectorAll(MISSION), mission); // already won at load
        new MutationObserver(safe(onChanges)).observe(document.body,
          { subtree: true, childList: true, attributeFilter: ['class'], attributeOldValue: true });
        watchSections();
      })();
    }
    safe(LB.home)();
    emit('ready', {});
  }

  // ---------- visible features ----------
  // Own scope: these names must not collide with the model's above.
  (function () {
  var CSS = [
    '.lrn-c{--ink:#0b1020;--ink2:#334155;--ink3:#475569;--line:#e2e8f0;--av:#4338ca;--ok:#047857;--bad:#e11d48;box-sizing:border-box;min-width:0;margin:20px 0;padding:16px 18px;background:#fff;color:var(--ink);border:2px solid var(--line);border-radius:12px;font:400 15.5px/1.55 var(--sans,system-ui,sans-serif);text-align:left;overflow-wrap:anywhere}',
    '.lrn-c p{margin:8px 0;padding:0;max-width:70ch;color:var(--ink2);font:inherit}',
    '.lrn-c p:empty{margin:0}',
    '.lrn-c h2,.lrn-c h3{margin:0 0 8px;color:var(--ink)}',
    '.lrn-c h3{font-size:18px;line-height:1.35}',
    '.lrn-c a,.lrn-why a,.lrn-mydata a,.lrn-before a,.lrn-strip a{color:var(--av,#4338ca);font-weight:700;text-decoration:underline;text-underline-offset:3px}',
    '.lrn-c .lrn-row a,.lrn-mydata a{display:inline-flex;align-items:center;min-height:44px}',
    '.lrn-c ul{margin:4px 0;padding:0;list-style:none}',
    '.lrn-c .lrn-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px 16px;margin-top:10px}',
    'button.lrn-btn:not(#_){box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;width:auto;min-height:44px;margin:0;padding:8px 14px;background:#fff;color:#0b1020;border:2px solid #cbd5e1;border-radius:9px;box-shadow:none;font:700 14.5px/1.3 var(--sans,system-ui,sans-serif);letter-spacing:0;text-transform:none;text-align:left;cursor:pointer;transform:none;transition:none}',
    'button.lrn-btn:not(#_):hover{border-color:#64748b;background:#f8fafc}',
    'button.lrn-btn:not(#_):active{background:#eef2ff}',
    'button.lrn-btn:not(#_)[hidden]{display:none}',
    'button.lrn-btn:not(#_):disabled{color:#475569;background:#f1f5f9;cursor:default}',
    'button.lrn-btn:not(#_)[aria-pressed="true"]{border-color:#4338ca;background:#eef2ff}',
    'button.lrn-btn:not(#_)[data-state="right"]{border-color:#047857;background:#ecfdf5}',
    'button.lrn-btn:not(#_)[data-state="wrong"]{border-color:#e11d48;background:#fff1f2}',
    '.lrn-c .lrn-opts{display:grid;gap:8px;margin-top:10px}',
    '.lrn-opts button.lrn-btn:not(#_){justify-content:flex-start}',
    '.lrn-c :focus-visible,.lrn-c:focus-visible,button.lrn-btn:not(#_):focus-visible,.lrn-why a:focus-visible,.lrn-before a:focus-visible,.lrn-strip a:focus-visible,.lrn-mydata a:focus-visible,.lrn-target:focus-visible{outline:3px solid #4338ca;outline-offset:2px;transition:none}',
    '.lrn-hint{display:block;margin:10px 0;text-align:left;grid-column:1/-1;flex-basis:100%}',
    '.lrn-hint .lrn-c{margin:8px 0 0;padding:10px 14px}',
    '.lrn-hint .lrn-c:empty,.lrn-hint .lrn-note:empty{display:none}',
    '.lrn-back{margin:8px 0}',
    '@media screen{.lb-folded>:not(.lb-keep),.lb-folded .lb-path>:not(.lb-keep){display:none!important}}',
    'button.lrn-btn.lb-foldbtn:not(#_){margin:4px 0 8px;max-width:100%}',
    '@media print{button.lrn-btn.lb-foldbtn:not(#_){display:none}}',
    '.lrn-why{margin:10px 0 0;font-size:14.5px;line-height:1.5;color:var(--ink2,#334155)}',
    '.lrn-why a{display:inline-block;box-sizing:border-box;min-height:44px;margin-left:10px;padding:11px 0}',
    '.lrn-lab{display:block;margin-top:auto;font:700 12.5px/1.4 var(--sans,system-ui,sans-serif);color:#475569}',
    '.lrn-follow{margin:0 0 12px}',
    'button.lrn-btn.lrn-follow:not(#_){margin:4px 0 12px}',
    '.lrn-before>p,.lrn-strip{box-sizing:border-box;margin:12px 0 0;padding:4px 14px;background:#fff;color:#334155;border:2px solid #e2e8f0;border-radius:12px;font:400 14.5px/1.5 var(--sans,system-ui,sans-serif);text-align:left;overflow-wrap:anywhere}',
    '.lrn-strip p{margin:0;padding:0;max-width:none;color:inherit;font:inherit}',
    '.lrn-strip strong{color:#0b1020;font-weight:800}',
    '.lrn-before a,.lrn-strip a{box-sizing:border-box;display:inline-block;min-height:44px;padding:10px 0}',
    '.lrn-strip .lrn-pre{border-top:1px solid #e2e8f0}',
    '@media (max-width:560px){.lrn-strip{padding:2px 10px;font-size:14px}}',
    '.lrn-mydata{max-width:1240px;margin:0 auto 24px;padding:0 16px;font:400 14px/1.5 var(--sans,system-ui,sans-serif)}',
    '.lrn-c summary{min-height:44px;display:flex;align-items:center;gap:8px;font-weight:800;cursor:pointer}',
    '.lrn-c summary::before{content:"+";width:1ch}',
    '.lrn-c details[open]>summary::before{content:"-"}',
    '.lrn-c pre{max-height:320px;overflow:auto;margin:8px 0;padding:10px;background:#f8fafc;border:1px solid var(--line);border-radius:9px;font:12.5px/1.45 ui-monospace,monospace;white-space:pre-wrap}',
    '.lrn-c input[type=file]{max-width:100%;min-height:44px;font:inherit}',
    '.lrn-c label{display:block;margin-top:12px;font-weight:700}'
  ].join('\n');

  function style() {
    if (document.getElementById('lrn-css')) return;
    var node = document.createElement('style');
    node.id = 'lrn-css';
    node.textContent = CSS;
    document.head.appendChild(node);
  }
  function guard(fn) {
    return function () {
      try { return fn.apply(this, arguments); } catch (e) { console.error(e); }
    };
  }
  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
  }
  function add(parent) {
    for (var i = 1; i < arguments.length; i++) if (arguments[i]) parent.appendChild(arguments[i]);
    return parent;
  }
  function btn(label, fn) {
    var node = el('button', 'lrn-btn', label);
    node.type = 'button';
    node.setAttribute('data-lrn', '');
    if (fn) node.addEventListener('click', guard(fn));
    return node;
  }
  function link(href, text) {
    var node = el('a', '', text);
    node.href = href;
    return node;
  }
  function list(nodes) { return Array.prototype.slice.call(nodes); }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
  function titleOf(slug) { return own(root.LB_MAP.title, slug) ? root.LB_MAP.title[slug] : slug; }
  function scrollTo(node, block) {
    var calm = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    openFold(node);
    node.scrollIntoView({ behavior: calm ? 'instant' : 'smooth', block: block || 'start' });
  }
  function focusOn(node) {
    openFold(node);
    if (!node.matches('a[href],button,input,summary,[tabindex]')) node.setAttribute('tabindex', '-1');
    node.classList.add('lrn-target');
    node.focus({ preventScroll: true });
  }

  // Reference sections fold to their heading. A class on the section hides the rest: nothing is
  // wrapped, so the chat's section anchors still match. Screen only, so print shows everything.
  var FOLD = {
    clouds: 'the same job on each cloud', numbers: 'limits, defaults and prices',
    incidents: 'what goes wrong and how to spot it', interview: 'questions you may be asked'
  };

  function setFold(sec, open) {
    var button = sec.querySelector('button.lb-foldbtn');
    sec.classList.toggle('lb-folded', !open);
    button.setAttribute('aria-expanded', String(open));
    button.textContent = open ? 'Hide this section' : 'Show: ' + FOLD[sec.id];
  }
  function openFold(node) {
    var sec = node && node.closest && node.closest('.lb-fold');
    if (sec) setFold(sec, true);
    for (var d = node && node.closest && node.closest('details'); d; d = d.parentElement && d.parentElement.closest('details')) d.open = true;
  }
  function byHash(hash) { return hash ? document.getElementById(hash.slice(1)) : null; }

  function fold() {
    var made = [];
    Object.keys(FOLD).forEach(function (id) {
      var sec = document.getElementById(id);
      // A section with a simulator or a form stays open.
      if (!sec || sec.classList.contains('lb-fold') || sec.querySelector('input,select,textarea,canvas,.simctl')) return;
      var h2 = sec.querySelector('h2'), n, before;
      if (!h2) return;
      for (n = h2; n !== sec; n = n.parentElement) { // keep the way to the heading, and what is above it
        n.classList.add('lb-keep');
        if (n !== h2) n.classList.add('lb-path');
        for (before = n.previousElementSibling; before; before = before.previousElementSibling) before.classList.add('lb-keep');
      }
      var button = btn('', function () { setFold(sec, sec.classList.contains('lb-folded')); });
      button.classList.add('lb-foldbtn');
      button.classList.add('lb-keep');
      h2.after(button);
      sec.classList.add('lb-fold');
      setFold(sec, false);
      made.push(sec);
    });
    // The chat finds its passage itself and cannot see into a fold, so open every fold first:
    // before its "show on page" handler runs, and when a link arrives with #ask=.
    function openAll() {
      list(document.querySelectorAll('button.lb-foldbtn[aria-expanded="false"]')).forEach(function (b) { b.click(); });
    }
    document.addEventListener('click', guard(function (e) {
      var path = e.composedPath ? e.composedPath() : [];
      if (path.some(function (n) { return n.id === 'lbq-host'; }) &&
          path.some(function (n) { return n.classList && n.classList.contains('src'); })) openAll();
    }), true);
    function fromAsk() { if (/^#ask=/.test(root.location.hash)) openAll(); }
    fromAsk();
    root.addEventListener('hashchange', guard(fromAsk), true); // capture: ahead of the chat's listener
    function fromLink() {
      var node = byHash(root.location.hash);
      if (!node) return;
      openFold(node);
      node.scrollIntoView(); // folding moved the page
    }
    fromLink();
    root.addEventListener('hashchange', guard(fromLink));
    // A link to the hash already in the address bar fires no hashchange.
    document.addEventListener('click', guard(function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#"]');
      if (a) openFold(byHash(a.getAttribute('href')));
    }), true);
    root.addEventListener('beforeprint', guard(function () { made.forEach(function (sec) { setFold(sec, true); }); }));
  }
  LB.fold = fold;
  LB.openFold = openFold;

  // The part of the lesson that teaches a question. Each question names it in "t" (-1: no section
  // teaches it), and "h" names the heading or bullet when it sits inside a "Go deeper" fold. Without "t", most questions are filed under the quiz, so rank the other sections by the words of the question and all
  // of its options (never the right one alone, so the choice gives nothing away).
  var TEACH = { pieces: 1.1, beat: 1.25, sim: 1, options: 1, compare: 1, clouds: 1, numbers: 1, recap: 1, lab: 0.8, incidents: 0.8 };
  var STOP = {};
  ('the and for are was with that this from what which why how does can not you your its has have one two when each ' +
    'into than then they them will would all any but only more most also same new use used uses').split(' ')
    .forEach(function (w) { STOP[w] = true; });
  var taught = {};

  function words(text) {
    return (String(text).toLowerCase().match(/[a-z0-9]{3,}/g) || []).filter(function (w) { return !own(STOP, w); })
      .map(function (w) { return w.length > 3 ? w.replace(/s$/, '') : w; });
  }
  function find(selector) { try { return selector ? document.querySelector(selector) : null; } catch (e) { return null; } }

  function rank(item) {
    var docs = [];
    view.ix.secs.forEach(function (sec, i) {
      var node = own(TEACH, sec.kind) && find(sec.a);
      if (!node || !(node.closest('.lb-folded') || node).getClientRects().length) return;
      var tf = Object.create(null), all = words(node.textContent);
      all.forEach(function (w) { tf[w] = (tf[w] || 0) + 1; });
      docs.push({ i: i, sec: sec, node: node, tf: tf, len: all.length || 1 });
    });
    var avg = docs.reduce(function (a, d) { return a + d.len; }, 0) / (docs.length || 1);
    var query = words(item.q + ' ' + item.o.join(' ')).filter(function (w, i, all) { return all.indexOf(w) === i; });
    var best = null, top = 0;
    query = query.map(function (w) {
      var df = docs.filter(function (d) { return d.tf[w]; }).length;
      return { w: w, idf: Math.log(1 + (docs.length - df + 0.5) / (df + 0.5)) };
    });
    docs.forEach(function (d) {
      var score = 0;
      query.forEach(function (t) {
        var f = d.tf[t.w] || 0;
        score += t.idf * f * 2.2 / (f + 1.2 * (0.25 + 0.75 * d.len / avg));
      });
      score *= TEACH[d.sec.kind];
      if (score > top) { top = score; best = d; }
    });
    return best;
  }

  // The block under a heading, or the bullet with this bold lead-in, inside a section.
  function spot(sec, name) {
    var at = list(sec.querySelectorAll('h3,li>b')).filter(function (n) { return n.textContent.trim() === name; })[0];
    return at ? at.parentElement : null;
  }

  // {node, id, h} for quiz item i, or null when no section teaches it.
  function teaching(i) {
    if (own(taught, i)) return taught[i];
    var item = view.ix.quiz[i], filed = item && view.ix.secs[item.s];
    if (!item || item.t === -1) return null;
    var found = null, named = view.ix.secs[item.t];
    if (named) found = { i: item.t, sec: named, node: find(named.a) };
    if ((!found || !found.node) && filed && filed.kind !== 'quiz') found = { i: item.s, sec: filed, node: find(filed.a) };
    if (!found || !found.node) found = rank(item);
    if (!found) found = filed && { i: item.s, sec: filed, node: find(filed.a) };
    if (!found || !found.node) return null;
    var inner = item.h && found.i === item.t ? spot(found.node, item.h) : null;
    var node = inner || found.node, head = node.querySelector('h2,h3');
    if (!node.id) node.id = 'lrn-s' + found.i + (inner ? '-q' + i : '');
    var text = String((inner && item.h.replace(/\.$/, '')) || (head && head.textContent) || found.sec.h || 'this section').replace(/\s+/g, ' ').trim();
    return (taught[i] = { node: node, id: node.id, h: text });
  }

  // ----- lesson pages -----
  var answered = {};

  function removeBack() { list(document.querySelectorAll('.lrn-back')).forEach(function (n) { n.remove(); }); }

  function showMe(place, from) {
    removeBack();
    var head = place.node.querySelector('h2,h3') || place.node;
    var box = el('div', 'lrn-back');
    var back = btn('Back to the question', function () {
      // Answering removes the hint; the quiz section is then the nearest place to return to.
      var to = from.isConnected ? from : document.querySelector('section#quiz');
      box.remove();
      if (!to) return;
      scrollTo(to, 'center');
      focusOn(to);
    });
    add(box, back);
    if (head === place.node) place.node.prepend(box); else head.after(box);
    scrollTo(place.node);
    focusOn(head);
  }

  function hintFor(question, id) {
    var wrap = el('div', 'lrn-hint');
    wrap.setAttribute('data-q', id);
    var note = el('div', 'lrn-note');
    note.setAttribute('aria-live', 'polite');
    var open = btn('Hint', function () {
      if (open.getAttribute('aria-expanded') === 'true') {
        note.textContent = '';
        open.setAttribute('aria-expanded', 'false');
        return;
      }
      var i = view.ix.byQ[norm(question)], place = i === undefined ? null : teaching(i);
      if (i === undefined) return;
      open.setAttribute('aria-expanded', 'true');
      var card = el('div', 'lrn-c');
      if (!place) {
        note.appendChild(add(card, el('p', '', 'No section covers this one directly. Pick an answer to see why.')));
        return;
      }
      LB.markHinted(question);
      add(card, el('p', '', 'Look again at: ' + place.h + '.'),
        add(el('div', 'lrn-row'), btn('Show me where', function () { showMe(place, open); })));
      note.appendChild(card);
    });
    open.setAttribute('aria-expanded', 'false');
    open.setAttribute('aria-label', 'Hint for: ' + String(question).replace(/\s+/g, ' ').trim());
    open.addEventListener('click', function (e) { e.stopPropagation(); });
    return add(wrap, open, note);
  }

  // One hint per knowledge-base question, after its options.
  function hints() {
    var quiz = document.querySelector('section#quiz');
    if (!quiz) return;
    var groups = Object.create(null);
    list(quiz.querySelectorAll('button')).forEach(function (b) {
      if (b.hasAttribute('data-lrn')) return;
      var r = LB.resolve(b, view.ix);
      if (!r || r.source !== 'page') return;
      var id = cardId(view.slug, r.question);
      (groups[id] || (groups[id] = { question: r.question, buttons: [] })).buttons.push(b);
    });
    Object.keys(groups).forEach(function (id) {
      if (answered[id] || view.tally[id] || quiz.querySelector('.lrn-hint[data-q="' + id + '"]')) return;
      var buttons = groups[id].buttons, box = buttons[0].parentElement, depth = 0;
      while (depth++ < 4 && !buttons.every(function (b) { return box.contains(b); })) box = box.parentElement;
      var onlyOptions = list(box.children).every(function (c) { return c.tagName === 'BUTTON' || c.tagName === 'LI'; });
      var hint = hintFor(groups[id].question, id);
      if (box.tagName === 'UL' || box.tagName === 'OL' || onlyOptions) box.after(hint);
      else if (buttons[buttons.length - 1].parentElement === box) box.appendChild(hint);
      else buttons[buttons.length - 1].parentElement.after(hint);
    });
  }

  function endCard() {
    var ix = view.ix, host = document.querySelector('section#quiz > div.wrapc') || document.querySelector('section#quiz');
    if (!host || !ix.quiz.length || host.querySelector('.lrn-end')) return;
    var results = ix.quiz.map(function (q) { return view.tally[cardId(view.slug, q.q)]; });
    if (!results.every(Boolean)) return;
    var right = results.filter(function (r) { return r.correct; }).length;

    var wrap = el('div', 'lrn-end lrn-c');
    wrap.setAttribute('aria-live', 'polite');
    host.appendChild(wrap);
    setTimeout(guard(function () { // the live region must exist before it is filled
      add(wrap, el('p', '', 'You got ' + right + ' of ' + results.length + ' right.'));
      if (right < results.length) {
        var missed = el('ul'), seenIds = {};
        results.forEach(function (r, i) {
          var place = !r.correct && teaching(i);
          if (!place || seenIds[place.id]) return;
          seenIds[place.id] = true;
          add(missed, add(el('li', 'lrn-row'), link('#' + place.id, place.h)));
        });
        if (missed.firstChild) add(wrap, el('p', '', 'Reread:'), missed);
        add(wrap, el('p', '', 'Missed questions come back sooner, as reviews.'));
      }
      add.apply(null, [wrap].concat(onward(LB.app.recommend({ current: view.slug }))));
    }), 60);
  }

  // Where to go after the quiz: the recommendation, and the next lesson too when the
  // recommendation points back (a review or a prerequisite).
  function onward(next) {
    var row = el('div', 'lrn-row'), after = null;
    var page = document.querySelector('nav#edufoot a.ef-next');
    function pageLink() { add(row, link(page.getAttribute('href'), page.textContent.replace(/\s+/g, ' ').trim())); }
    if (next.kind === 'review') add(row, link(next.href, 'Review ' + plural(next.count, 'due question', 'due questions')));
    else if (next.href) {
      add(row, link(next.href, (next.kind === 'prereq' ? 'Start with ' : 'Next: ') + titleOf(next.slug)));
      after = el('p', '', next.reason);
    } else if (page) pageLink();
    else after = el('p', '', next.reason);
    if ((next.kind === 'review' || next.kind === 'prereq') && page && page.getAttribute('href') !== next.href) pageLink();
    return [row, after];
  }
  LB.onward = onward;

  // One strip at the top of a lesson. Every page: "Before this:" prerequisites. A live story stop
  // adds where order 4217 is, in the same box and landmark. A page may hold its own .thread box
  // (the SAYS / IS table); the strip then goes at its top, replacing a static .thread-where line.
  var THREAD = 'Order 4217 at this stop';
  LB.strip = function (slug) {
    var map = root.LB_MAP, pre = (map.pre || {})[slug] || [], story = LB.storyAt(map, slug);
    if (!story && !pre.length) return null;
    var p = null, visited = {};
    if (pre.length) {
      try { visited = JSON.parse(root.localStorage.getItem('edu-seen')) || {}; } catch (e) { /* blocked */ }
      p = el('p', story ? 'lrn-pre' : '');
      p.appendChild(document.createTextNode('Before this: '));
      pre.forEach(function (s, i) {
        if (i) p.appendChild(document.createTextNode(' · '));
        var read = (LB.app && LB.app.lesson(s)) || own(visited, s + '.html');
        add(p, link(s + '.html', titleOf(s) + (read ? ' (read)' : '')));
      });
    }
    if (!story) return add(el('div', 'wrapc lrn-before'), p);
    function text(t) { return document.createTextNode(t); }
    var where = add(el('p', 'lrn-where'), text('Order 4217 · floor ' + story.stop + ' of ' + story.of + ' · now: '), el('strong', '', story.verb),
      story.team && text(' · team: ' + story.team),
      text(' · previous stop: '), link(story.prev.href, story.prev.text),
      story.next && text(' · next stop: '), story.next && link(story.next.href, story.next.text));
    return add(el('div', 'lrn-strip'), where, p);
  };

  function beforeThis() {
    var main = document.querySelector('main'), node = main && LB.strip(view.slug);
    if (!node) return;
    if (node.className !== 'lrn-strip') return main.prepend(node);
    var host = document.querySelector('main .thread');
    if (!host) {
      host = el('section', 'wrapc lrn-before lrn-thread');
      main.prepend(host);
    }
    if (!host.hasAttribute('aria-label') && !host.hasAttribute('aria-labelledby')) host.setAttribute('aria-label', THREAD);
    var old = host.querySelector('.thread-where');
    if (old) old.replaceWith(node); else host.prepend(node);
  }
  LB.placeStrip = beforeThis;

  // "Reread" from a home review: #lb-see=CARDID opens the section that teaches that question.
  function seeFromHash() {
    var m = /^#lb-see=(.+)$/.exec(root.location.hash);
    if (!m) return;
    var want = m[1]; // a card id needs no decoding, and a stray % must not throw
    view.ix.quiz.some(function (q, i) {
      if (cardId(view.slug, q.q) !== want) return false;
      var place = teaching(i);
      if (place) {
        scrollTo(place.node);
        focusOn(place.node.querySelector('h2,h3') || place.node);
      }
      return true;
    });
  }

  function lessonPage() {
    var foot = document.querySelector('nav#edufoot');
    if (foot) foot.after(add(el('p', 'lrn-mydata'), link('index.html#lb-data', 'Your data')));
    if (!view.slug) return;
    guard(fold)();
    guard(beforeThis)();
    var quiz = document.querySelector('section#quiz');
    if (quiz) {
      guard(hints)();
      new MutationObserver(guard(hints)).observe(quiz, { childList: true, subtree: true });
    }
    guard(seeFromHash)();
    root.addEventListener('hashchange', guard(seeFromHash));
  }

  // ----- home page -----
  function recommendation() {
    var go = document.getElementById('go');
    if (!go) return;
    var rec = LB.app.recommend(), why = document.getElementById('lb-why');
    if (!why) {
      why = el('p', 'lrn-why');
      why.id = 'lb-why';
      go.parentElement.after(why);
    }
    why.textContent = rec.reason;
    if (rec.skip) add(why, document.createTextNode(' '), link(rec.skip.slug + '.html', 'Skip to ' + titleOf(rec.skip.slug)));

    // Put the page's own button back unless the page has rewritten it since.
    if (go.lrnText && go.textContent === go.lrnText) {
      go.innerHTML = go.lrnHTML;
      go.setAttribute('href', go.lrnHref);
    }
    go.lrnText = null;
    if (rec.kind === 'start' || rec.kind === 'done' || rec.href === go.getAttribute('href')) return;
    go.lrnHTML = go.innerHTML;
    go.lrnHref = go.getAttribute('href');
    go.textContent = rec.kind === 'review' ? 'Review ' + plural(rec.count, 'due question', 'due questions')
      : (rec.kind === 'resume' ? 'Resume: ' : rec.kind === 'prereq' ? 'Start with ' : 'Continue: ') + titleOf(rec.slug);
    go.setAttribute('href', rec.href);
    go.lrnText = go.textContent;
  }

  var session = null; // the review in progress, or finished and still on screen

  function reviewSection() {
    var node = document.getElementById('lb-review'), main = document.querySelector('main');
    if (node || !main) return node;
    node = el('section', 'sec');
    node.id = 'lb-review';
    var card = el('div', 'lrn-c'), head = el('h2', '', 'Review'), body = el('div', 'lrn-body'), live = el('div', 'lrn-live');
    live.setAttribute('aria-live', 'polite');
    add(node, add(el('div', 'wrapc'), add(card, head, body, live)));
    var before = document.getElementById('continue');
    if (before && before.parentElement === main) main.insertBefore(node, before); else main.prepend(node);
    return node;
  }

  function parts() {
    var node = reviewSection();
    return { head: node.querySelector('h2'), body: node.querySelector('.lrn-body'), live: node.querySelector('.lrn-live') };
  }

  function clear() {
    var ui = parts();
    ui.body.textContent = '';
    ui.live.textContent = '';
    return ui;
  }

  function homeReview() {
    var node = document.getElementById('lb-review');
    if (session) return;
    var n = LB.app.mode() === 'readonly' ? 0 : LB.app.due().length; // answers could not be saved
    if (!n) {
      if (node) node.remove();
      return;
    }
    var created = !node;
    reviewSection();
    var ui = parts();
    if (ui.body.getAttribute('data-n') !== String(n)) {
      ui.body.textContent = '';
      ui.body.setAttribute('data-n', n);
      add(ui.body, el('p', '', n === 1 ? '1 question is due.' : n + ' questions are due.'),
        add(el('div', 'lrn-row'), btn('Start review', function () { load(this); })));
    }
    if (created && root.location.hash === '#lb-review') showReview();
  }

  function showReview() {
    var node = document.getElementById('lb-review');
    if (!node) return;
    scrollTo(node);
    focusOn(node.querySelector('h2'));
  }

  // "Next" sits low on a phone: bring the top of the block back so the new question is on screen.
  function reveal(node) {
    var top = node.getBoundingClientRect().top;
    if (top < 64 || top > root.innerHeight / 2) scrollTo(document.getElementById('lb-review'));
  }

  function load(button) {
    session = {};
    button.disabled = true;
    button.textContent = 'Loading questions...';
    LB.loadBank().then(guard(function (data) {
      var byId = Object.create(null), ids = data.q.map(function (q) { byId[q.id] = q; return q.id; });
      LB.app.prune(ids);
      session = { ids: ids, queue: LB.app.due(ids).slice(0, 10).map(function (c) { return byId[c.id]; }), i: 0, right: 0 };
      if (session.queue.length) ask(); else finish();
    })).catch(function () {
      session = null;
      var ui = clear();
      ui.body.removeAttribute('data-n');
      var again = btn('Try again', function () { load(this); });
      add(ui.live, el('p', '', "Couldn't load the questions."), add(el('div', 'lrn-row'), again));
      again.focus();
    });
  }

  function ask() {
    var q = session.queue[session.i], ui = clear();
    var head = el('h3', '', q.q), options = el('div', 'lrn-opts'), right = q.o[q.a];
    var shuffled = q.o.slice();
    for (var i = shuffled.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = shuffled[i];
      shuffled[i] = shuffled[j];
      shuffled[j] = t;
    }
    shuffled.forEach(function (text) {
      var option = btn(text, function () {
        var ok = text === right;
        list(options.children).forEach(function (b) {
          b.disabled = true;
          if (b.textContent === right) b.setAttribute('data-state', 'right');
        });
        if (!ok) option.setAttribute('data-state', 'wrong');
        if (ok) session.right++;
        LB.app.answer({ slug: q.slug, question: q.q, correct: ok, at: q.at, hinted: false, away: true });
        var more = session.i + 1 < session.queue.length;
        var next = btn('Next', function () {
          session.i++;
          if (more) ask(); else finish();
        });
        var see = q.at && q.at !== 'quiz' ? q.at : 'lb-see=' + q.id;
        add(ui.live, el('p', '', ok ? 'Right.' : 'Not quite. The answer is: ' + right), el('p', '', q.why),
          add(el('div', 'lrn-row'), link(q.slug + '.html#' + see, 'Reread'), next));
        next.focus();
        guard(recommendation)();
        guard(labels)();
        guard(dataStats)();
      });
      options.appendChild(option);
    });
    options.setAttribute('role', 'group');
    options.setAttribute('aria-label', 'Answers');
    add(ui.body, el('p', '', (session.i + 1) + ' of ' + session.queue.length + '. From: ' + titleOf(q.slug)), head, options);
    if (session.i) {
      focusOn(head);
      reveal(head);
    } else {
      head.setAttribute('tabindex', '-1');
      head.classList.add('lrn-target');
      head.focus({ preventScroll: true });
    }
  }

  function finish() {
    var ui = clear(), total = session.queue.length;
    var done = el('p', '', total ? 'Done. ' + session.right + ' of ' + total + ' right.' : 'Nothing is due.');
    add(ui.body, done);
    var left = LB.app.due(session.ids).length;
    if (left) {
      add(ui.body, add(el('div', 'lrn-row'), btn('Review ' + left + ' more', function () {
        session = null;
        load(this);
      })));
    }
    focusOn(done);
    reveal(done);
  }

  function follow() {
    var host = document.getElementById('pathhost');
    if (!host) return;
    var chosen = LB.app.prefs().route;
    list(host.querySelectorAll('ol.route')).forEach(function (ol) {
      var files = list(ol.querySelectorAll('a[href]')).map(function (a) { return a.getAttribute('href').replace(/\.html.*$/, ''); });
      var route = null, best = 0.8;
      root.LB_MAP.routes.forEach(function (r) {
        var shared = r.files.filter(function (f) { return files.indexOf(f) >= 0; }).length;
        var score = shared / Math.max(r.files.length, files.length);
        if (score > best) { best = score; route = r; }
      });
      if (!route) return;
      var button = ol.parentElement.querySelector('button.lrn-follow');
      if (!button) {
        button = btn('', function () {
          var name = this.getAttribute('data-route');
          LB.app.prefs({ route: LB.app.prefs().route === name ? null : name });
          LB.home();
        });
        button.classList.add('lrn-follow');
        ol.before(button);
      }
      button.hidden = LB.app.mode() === 'readonly'; // the choice could not be saved
      var on = chosen === route.name, label = on ? 'Following this route' : 'Follow this route';
      button.setAttribute('data-route', route.name);
      button.setAttribute('aria-pressed', String(on));
      if (button.textContent !== label) button.textContent = label; // unchanged text must not wake the observer
    });
  }

  function labels() {
    list(document.querySelectorAll('#tracks a.card')).forEach(function (card) {
      var skill = LB.app.skill(card.getAttribute('href').replace(/\.html.*$/, ''));
      var node = card.querySelector('.lrn-lab');
      if (!skill || !skill.label) {
        if (node) node.remove();
        return;
      }
      if (!node) node = card.appendChild(el('span', 'lrn-lab'));
      node.textContent = 'Quiz answers: ' + skill.label;
    });
  }

  function percent(ok, n) { return ok + ' of ' + n + ' (' + Math.round(ok / n * 100) + '%)'; }

  function dataStats() {
    var out = document.querySelector('#lb-data .lrn-stats');
    if (!out) return;
    var s = LB.app.stats(), mode = LB.app.mode();
    out.textContent = '';
    if (mode === 'memory') add(out, el('p', '', 'This browser is blocking storage, so nothing is being saved.'));
    if (mode === 'readonly') add(out, el('p', '', 'This data was saved by a newer version. Reload the page.'));
    if (!s.opened && !s.answered) {
      add(out, el('p', '', 'Nothing yet.'));
    } else {
      add(out, el('p', '', 'Lessons opened: ' + s.opened + '. Finished: ' + s.finished + '. Questions answered: ' +
        s.answered + '. Due now: ' + s.due + '.'),
        el('p', '', 'Right on first try: ' + (s.firstN ? percent(s.firstOk, s.firstN) : 'no answers yet')),
        el('p', '', 'Remembered at review: ' + (s.dueN ? percent(s.dueOk, s.dueN) + ' (aim: about 90%)' : 'no reviews yet')));
      [['Solid', s.solid], ['Practised', s.practised], ['Shaky', s.shaky]].forEach(function (row) {
        if (row[1].length) add(out, el('p', '', row[0] + ': ' + row[1].map(titleOf).join('; ')));
      });
    }
    var raw = document.querySelector('#lb-data .lrn-raw');
    if (raw && raw.open) raw.querySelector('pre').textContent = JSON.stringify(LB.app.exportData(), null, 1);
  }

  function reloadWith(hash) {
    root.location.hash = hash;
    root.location.reload();
  }

  function confirmStep(host, message, yes, onYes, back) {
    host.textContent = '';
    var cancel = btn('Cancel', function () {
      host.textContent = '';
      back.value = '';
      back.focus();
    });
    add(host, el('p', '', message), add(el('div', 'lrn-row'), btn(yes, onYes), cancel));
    cancel.focus();
  }

  function dataPanel() {
    var main = document.querySelector('main');
    if (!main || document.getElementById('lb-data')) return;
    var section = el('section', 'sec');
    section.id = 'lb-data';
    var panel = el('details');
    var stats = el('div', 'lrn-stats');
    var raw = el('details', 'lrn-raw');
    add(raw, el('summary', '', 'Show raw data'), el('pre'));
    raw.addEventListener('toggle', guard(dataStats));
    var status = el('p', 'lrn-status');
    status.setAttribute('role', 'status');
    var confirm = el('div', 'lrn-confirm');
    confirm.setAttribute('aria-live', 'polite');

    var exporting = btn('Export my data', function () {
      var url = URL.createObjectURL(new Blob([JSON.stringify(LB.app.exportData())], { type: 'application/json' }));
      var a = link(url);
      a.download = 'learning-bytes-data.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    });

    var file = el('input');
    file.type = 'file';
    file.id = 'lrn-file';
    file.accept = '.json,application/json';
    var label = el('label', '', 'Import a saved file');
    label.htmlFor = 'lrn-file';
    file.addEventListener('change', guard(function () {
      var picked = file.files[0];
      status.textContent = '';
      if (!picked) return;
      function failed(why) {
        confirm.textContent = '';
        file.value = '';
        status.textContent = "That file couldn't be read: " + why;
      }
      if (picked.size > 1048576) return failed('it is larger than 1 MB.');
      picked.text().then(guard(function (text) {
        confirmStep(confirm, "This replaces what's stored on this device.", 'Replace', function () {
          var result = LB.app.importData(text);
          if (result.ok) reloadWith('lb-data-imported'); else failed(result.error);
        }, file);
      })).catch(function () { failed('it could not be opened.'); });
    }));

    var removing = btn('Delete my data', function () {
      status.textContent = '';
      confirmStep(confirm, 'This deletes your progress, review cards and chat history on this device. It cannot be undone.',
        'Delete', function () {
          if (LB.app.clearAll().ok) reloadWith('lb-data-deleted');
          else status.textContent = 'This browser is blocking storage, so nothing could be deleted.';
        }, removing);
    });

    add(panel, el('summary', '', 'Your data'),
      el('p', '', 'Your progress is stored only in this browser. Some browsers, Safari among them, can clear it after a ' +
        'week without a visit. Export keeps a copy.'),
      stats, raw, add(el('div', 'lrn-row'), exporting), el('p', '', 'The export does not include chat history.'),
      label, file, add(el('div', 'lrn-row'), removing), confirm, status);
    add(section, add(el('div', 'wrapc'), add(el('div', 'lrn-c'), panel)));
    main.appendChild(section);
  }

  function fromHash() {
    var hash = root.location.hash;
    if (hash === '#lb-review') return showReview();
    if (hash.indexOf('#lb-data') !== 0) return;
    var section = document.getElementById('lb-data');
    if (!section) return;
    var panel = section.querySelector('details');
    panel.open = true;
    var done = hash === '#lb-data-imported' ? 'Imported.' : hash === '#lb-data-deleted' ? 'Deleted.' : '';
    if (done) {
      root.history.replaceState(null, '', '#lb-data');
      setTimeout(function () { section.querySelector('.lrn-status').textContent = done; }, 60);
    }
    scrollTo(section);
    focusOn(panel.querySelector('summary'));
  }

  function isHome() { return !view.slug && !!document.getElementById('pathhost'); }

  LB.home = function () {
    if (!LB.app || !isHome()) return;
    style();
    [dataPanel, recommendation, homeReview, follow, labels, dataStats].forEach(function (step) { guard(step)(); });
  };

  LB.on('ready', function () {
    style();
    if (!isHome()) return lessonPage();
    var host = document.getElementById('pathhost');
    new MutationObserver(guard(follow)).observe(host, { childList: true, subtree: true });
    root.addEventListener('hashchange', guard(fromHash));
    root.addEventListener('storage', guard(function (e) {
      if (!e.key || e.key.indexOf('lb:v1:') === 0) LB.home();
    }));
    guard(fromHash)();
  });

  // Many quizzes disable the answered button, which drops keyboard focus to the page. Put it on
  // the explanation, or on the question block when there is none.
  function keepFocus(block) {
    var at = document.activeElement;
    if (at && at !== document.body && !at.disabled) return;
    // A redrawn block is gone: take the quiz itself, not another question's explanation.
    var gone = !block || !block.isConnected;
    if (gone) block = document.querySelector('section#quiz');
    if (!block) return;
    var why = !gone && list(block.querySelectorAll('.why,.xs-why,.ans,[aria-live]')).filter(function (n) {
      return n.textContent.trim() && n.getClientRects().length;
    })[0];
    focusOn(why || block);
  }
  LB.keepFocus = keepFocus;

  LB.on('answer', function (d) {
    if (d.away || !view.slug) return;
    answered[d.id] = true;
    var hint = document.querySelector('.lrn-hint[data-q="' + d.id + '"]');
    if (hint) hint.remove();
    keepFocus(d.block);
    endCard();
  });

  LB.on('reset', function () {
    answered = {};
    list(document.querySelectorAll('.lrn-end,.lrn-back')).forEach(function (n) { n.remove(); });
    if (view.slug) hints();
  });
  })();

  if (typeof document !== 'undefined') initDOM();
})(typeof window !== 'undefined' ? window : globalThis);
