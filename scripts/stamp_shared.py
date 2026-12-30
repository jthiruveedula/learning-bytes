#!/usr/bin/env python3
"""Generate assets/lb-map.js and stamp the learner scripts into every page.

  python3 scripts/stamp_shared.py           write the map and the stamps
  python3 scripts/stamp_shared.py --check   write nothing, exit 1 if anything is stale

The map comes from TRACKS and ROUTES in index.html, scripts/lb_prereqs.json,
scripts/lb_story.json (the order 4217 thread) and each page's quiz data. Each
script tag carries a content hash, so rerun this after editing any of them.
The shared files in SHARED (course nav, code blocks, chat) get the same hash
wherever a page links them; every page must link each one exactly once.
"""
import glob
import hashlib
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAP = os.path.join(ROOT, "assets", "lb-map.js")
JS = r'"(?:[^"\\]|\\.)*"'
TRACK_RE = re.compile(r'\{t:(%s),d:%s,f:"([a-z0-9-]+)\.html"' % (JS, JS))
ROUTE_RE = re.compile(r'name:"([^"]+)".*?files:\[([^\]]*)\]', re.S)
KB_RE = re.compile(r'<script type="application/json" id="lbq-kb">(.*?)</script>', re.S)
STAMP_RE = re.compile(r"<!--lb-learner:start-->.*?<!--lb-learner:end-->", re.S)

# Shared by every page; the home page has no code blocks, so it skips LESSON_ONLY.
SHARED = ("lb-nav.css", "lb-nav.js", "lb-code.css", "lb-code.js",
          "lb-ask.css", "lb-ask-engine.js", "lb-ask.js")
LESSON_ONLY = ("lb-code.css", "lb-code.js")


def read(path):
    with open(path, encoding="utf-8", newline="") as f:
        return f.read()


def write(path, text):
    with open(path, "w", encoding="utf-8", newline="") as f:
        f.write(text)


def fail(msg):
    sys.exit("stamp_shared: " + msg)


def pages():
    return sorted(glob.glob(os.path.join(ROOT, "tracks", "*", "*.html"))) + [os.path.join(ROOT, "index.html")]


def build_story(title):
    """The order 4217 thread: twelve stops in order. Only live stops are ever linked."""
    stops = json.loads(read(os.path.join(ROOT, "scripts", "lb_story.json")))
    keys = {"stop", "verb", "slug", "line", "live", "team"}
    if not isinstance(stops, list) or len(stops) != 12:
        fail("lb_story.json must list 12 stops")
    for n, s in enumerate(stops, 1):
        where = "lb_story.json stop %d" % n
        if not isinstance(s, dict) or set(s) - keys or not {"stop", "verb", "slug", "line", "live"} <= set(s):
            fail(where + ": needs stop, verb, slug, line, live (and optional team) only")
        if s["stop"] != n:
            fail(where + ": stops must be numbered 1 to 12 in order")
        if s["slug"] not in title:
            fail(where + ": unknown lesson " + repr(s["slug"]))
        if not isinstance(s["live"], bool):
            fail(where + ": live must be true or false")
        for k in ("verb", "line", "team"):
            if k in s and (not isinstance(s[k], str) or not s[k].strip() or len(s[k]) > 60):
                fail(where + ": %s must be a short non-empty string" % k)
    for k in ("verb", "slug"):
        if len({s[k] for s in stops}) != 12:
            fail("lb_story.json: every stop needs its own " + k)
    return stops


def build_map():
    index = read(os.path.join(ROOT, "index.html"))
    try:
        tracks = index[index.index("var TRACKS=["):index.index("var BUILT=")]
        start = index.index("var ROUTES=[")
        routes_src = index[start:index.index("\n];", start)]
    except ValueError:
        fail("cannot find TRACKS / BUILT / ROUTES in index.html")

    order, title = [], {}
    for name, slug in TRACK_RE.findall(tracks):
        order.append(slug)
        title[slug] = json.loads(name)

    qn = {}
    for path in pages():
        slug = os.path.basename(path)[:-5]
        if slug == "index":
            continue
        m = KB_RE.search(read(path))
        if not m:
            fail("no lbq-kb in " + slug)
        kb = json.loads(m.group(1))
        if kb["slug"] != slug:
            fail("lbq-kb slug %r does not match the file name %s" % (kb["slug"], slug))
        qn[slug] = len(kb["quiz"])
    if len(set(order)) != len(order) or set(order) != set(qn):
        fail("TRACKS and tracks/ differ: %s" % sorted(set(order) ^ set(qn)))

    pre = json.loads(read(os.path.join(ROOT, "scripts", "lb_prereqs.json")))
    if set(pre) != set(order):
        fail("lb_prereqs.json keys differ from TRACKS: %s" % sorted(set(pre) ^ set(order)))
    for slug, needs in pre.items():
        unknown = [n for n in needs if n not in title]
        if unknown:
            fail("unknown prerequisite of %s: %s" % (slug, unknown))
    done = set()

    def walk(slug, path):
        if slug in path:
            fail("prerequisite cycle: " + " > ".join(path + [slug]))
        if slug not in done:
            for need in pre[slug]:
                walk(need, path + [slug])
            done.add(slug)

    for slug in order:
        walk(slug, [])

    routes = []
    for name, files in ROUTE_RE.findall(routes_src):
        slugs = re.findall(r'"([a-z0-9-]+)\.html"', files)
        unknown = [s for s in slugs if s not in title]
        if unknown:
            fail("unknown file in route %s: %s" % (name, unknown))
        routes.append({"name": name, "files": slugs})
    if not routes:
        fail("no routes found")

    data = {"order": order, "title": title, "pre": {s: pre[s] for s in order},
            "routes": routes, "qn": {s: qn[s] for s in order}, "story": build_story(title)}
    body = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    return "// Generated by scripts/stamp_shared.py. Do not edit.\nwindow.LB_MAP=%s;\n" % body


def version(text):
    return hashlib.sha256(text.encode("utf-8")).hexdigest()[:10]


def stamp_assets(html, page, versions):
    """Point the page's shared CSS and JS links at the current content hashes."""
    for name, ver in versions.items():
        if page == "index.html" and name in LESSON_ONLY:
            continue
        html, n = re.subn(r'((?:src|href)="%s)(?:\?v=[^"]*)?"' % re.escape(name),
                          lambda m: '%s?v=%s"' % (m.group(1), ver), html)
        if n != 1:
            fail("expected one link to %s in %s, found %d" % (name, page, n))
    return html


def main():
    check = "--check" in sys.argv[1:]
    map_text = build_map()
    learner = read(os.path.join(ROOT, "assets", "lb-learner.js"))
    block = ('<!--lb-learner:start--><script defer src="lb-map.js?v=%s"></script>'
             '<script defer src="lb-learner.js?v=%s"></script><!--lb-learner:end-->'
             % (version(map_text), version(learner)))

    versions = {name: version(read(os.path.join(ROOT, "assets", name))) for name in SHARED}

    changed = {}
    if not os.path.exists(MAP) or read(MAP) != map_text:
        changed[MAP] = map_text
    for path in pages():
        html = read(path)
        if STAMP_RE.search(html):
            new = STAMP_RE.sub(lambda _: block, html)
        else:
            if html.count("</body>") != 1:
                fail("expected one </body> in " + os.path.relpath(path, ROOT))
            new = html.replace("</body>", block + "</body>")
        new = stamp_assets(new, os.path.relpath(path, ROOT), versions)
        if new != html:
            changed[path] = new

    if check:
        for path in changed:
            print("stale: " + os.path.relpath(path, ROOT))
        if changed:
            sys.exit("stamp_shared: run python3 scripts/stamp_shared.py and commit the result")
        print("stamp_shared: map and %d pages are current" % len(pages()))
        return
    for path, text in changed.items():
        write(path, text)
    print("stamp_shared: wrote %d file(s)" % len(changed))


if __name__ == "__main__":
    main()
