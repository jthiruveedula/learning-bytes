#!/usr/bin/env python3
"""Build the chat's course files from each page's lbq-kb chat data.

assets/ask-kb-<slug>.js holds one page's data. assets/ask-course.js is the index of all of them
(course statistics and which page holds what), written by scripts/ask_index.js (needs node).
The chat loads the index, then only the pages a question needs.
The page copy is the source of truth.

Usage:
  scripts/sync_ask_course.py           rewrite stale files, restamp ?v= in every page
  scripts/sync_ask_course.py --check   exit 1 if any file is stale/missing or a stamp is off
"""
import glob
import hashlib
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, "assets")
COURSE = os.path.join(ASSETS, "ask-course.js")
VER_RE = re.compile(r"ask-course\.js\?v=[0-9a-f]+")
KB_RE = re.compile(r'<script type="application/json" id="lbq-kb">(.*?)</script>', re.S)


def page_paths():
    return sorted(glob.glob(os.path.join(ROOT, "tracks", "*", "*.html"))) + [os.path.join(ROOT, "index.html")]


def digest(text):
    return hashlib.sha256(text.encode("utf-8")).hexdigest()[:10]


def read(path):
    if not os.path.exists(path):
        return None
    with open(path, encoding="utf-8") as f:
        return f.read()


def write(path, text):
    with open(path, "w", encoding="utf-8") as f:
        f.write(text)


def stamp_pages(course_text, check):
    """Point every page at ask-course.js?v=<sha256 prefix> so browsers refetch on change."""
    want = "ask-course.js?v=" + digest(course_text)
    off = []
    for path in page_paths():
        text = read(path)
        new = VER_RE.sub(want, text)
        if new != text:
            off.append(os.path.basename(path))
            if not check:
                write(path, new)
    return off


def page_kbs():
    kbs = {}
    for path in page_paths():
        m = KB_RE.search(read(path))
        if m:
            raw = m.group(1).strip()
            kbs[json.loads(raw)["slug"]] = raw
    return kbs


def course_files():
    """{path: content} for the page files and the index that carries their hashes."""
    files, rows = {}, []
    for slug, raw in sorted(page_kbs().items()):
        text = f"(window.LBAskShards=window.LBAskShards||{{}})[{json.dumps(slug)}]={raw};\n"
        files[os.path.join(ASSETS, f"ask-kb-{slug}.js")] = text
        rows.append([slug, digest(text), raw])
    files[COURSE] = subprocess.run(
        ["node", os.path.join(ROOT, "scripts", "ask_index.js")],
        input=json.dumps(rows), capture_output=True, encoding="utf-8", check=True).stdout
    return files


def main():
    check = "--check" in sys.argv
    files = course_files()
    stale = [os.path.basename(p) for p, text in files.items() if read(p) != text]
    extra = [p for p in glob.glob(os.path.join(ASSETS, "ask-kb-*.js")) if p not in files]
    if check:
        off = stamp_pages(files[COURSE], check=True)
        if stale or extra or off:
            print(f"course files out of sync: stale={stale} extra={[os.path.basename(p) for p in extra]} "
                  f"wrong ?v= stamp in {len(off)} pages", file=sys.stderr)
            print("run scripts/sync_ask_course.py", file=sys.stderr)
            return 1
        print(f"course files in sync ({len(files) - 1} pages)")
        return 0
    for p, text in files.items():
        write(p, text)
    for p in extra:
        os.remove(p)
    off = stamp_pages(files[COURSE], check=False)
    print(f"updated {len(stale)}; removed {len(extra)}; restamped {len(off)} pages")
    return 0


if __name__ == "__main__":
    sys.exit(main())
