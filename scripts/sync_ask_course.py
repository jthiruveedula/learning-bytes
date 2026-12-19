#!/usr/bin/env python3
"""Keep assets/ask-course.js in step with each page's lbq-kb chat data.

ask-course.js holds one JSON object per line, one per page, keyed by slug.
Each page carries its own copy in <script type="application/json" id="lbq-kb">.
The page copy is the source of truth.

Usage:
  scripts/sync_ask_course.py           rewrite stale lines, restamp ?v= in every page
  scripts/sync_ask_course.py --check   exit 1 if any line is stale/missing or a stamp is off
"""
import glob
import hashlib
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
COURSE = os.path.join(ROOT, "assets", "ask-course.js")
VER_RE = re.compile(r"ask-course\.js\?v=[0-9a-f]+")
KB_RE = re.compile(r'<script type="application/json" id="lbq-kb">(.*?)</script>', re.S)


def page_paths():
    return sorted(glob.glob(os.path.join(ROOT, "tracks", "*", "*.html"))) + [os.path.join(ROOT, "index.html")]


def stamp_pages(course_text, check):
    """Point every page at ask-course.js?v=<sha256 prefix> so browsers refetch on change."""
    want = "ask-course.js?v=" + hashlib.sha256(course_text.encode("utf-8")).hexdigest()[:10]
    off = []
    for path in page_paths():
        with open(path, encoding="utf-8") as f:
            text = f.read()
        new = VER_RE.sub(want, text)
        if new != text:
            off.append(os.path.basename(path))
            if not check:
                with open(path, "w", encoding="utf-8") as f:
                    f.write(new)
    return off


def page_kbs():
    kbs = {}
    for path in page_paths():
        with open(path, encoding="utf-8") as f:
            m = KB_RE.search(f.read())
        if m:
            raw = m.group(1).strip()
            kbs[json.loads(raw)["slug"]] = raw
    return kbs


def main():
    check = "--check" in sys.argv
    kbs = page_kbs()
    with open(COURSE, encoding="utf-8") as f:
        lines = f.read().split("\n")
    seen, stale = set(), []
    for i, line in enumerate(lines):
        if not line.startswith('{"slug"'):
            continue
        comma = line.endswith(",")
        entry = json.loads(line[:-1] if comma else line)
        slug = entry["slug"]
        seen.add(slug)
        if slug in kbs and json.loads(kbs[slug]) != entry:
            stale.append(slug)
            lines[i] = kbs[slug] + ("," if comma else "")
    missing = sorted(set(kbs) - seen)
    if check:
        off = stamp_pages("\n".join(lines), check=True)
        if stale or missing or off:
            print(f"ask-course.js out of sync: stale={stale} missing={missing} "
                  f"wrong ?v= stamp in {len(off)} pages", file=sys.stderr)
            print("run scripts/sync_ask_course.py", file=sys.stderr)
            return 1
        print(f"ask-course.js in sync ({len(seen)} pages)")
        return 0
    if missing:
        print(f"pages missing from ask-course.js (add by hand): {missing}", file=sys.stderr)
        return 1
    with open(COURSE, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    off = stamp_pages("\n".join(lines), check=False)
    print(f"updated {len(stale)}: {stale}; restamped {len(off)} pages")
    return 0


if __name__ == "__main__":
    sys.exit(main())
