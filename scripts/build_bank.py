#!/usr/bin/env python3
"""Write <outdir>/lb-bank.json: every quiz question, keyed by the same card id
assets/lb-learner.js computes. Run by scripts/build.sh; the file is not committed.
"""
import glob
import html
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KB_RE = re.compile(r'<script type="application/json" id="lbq-kb">(.*?)</script>', re.S)
SCRIPT_RE = re.compile(r"<script\b[^>]*>.*?</script>", re.S)
XQ_RE = re.compile(r'<div class="xq" data-a="(\d+)">\s*<h3[^>]*>(.*?)</h3>\s*<div class="xopts"[^>]*>(.*?)</div>'
                   r'(?:\s*<p class="xexp"[^>]*>(.*?)</p>)?', re.S)
XOPT_RE = re.compile(r'<button[^>]*class="xopt"[^>]*>(.*?)</button>', re.S)
# The characters JavaScript's \s matches, so norm() agrees with LB.norm.
SPACE_RE = re.compile("[\t\n\x0b\x0c\r \xa0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]+")
QUOTES = str.maketrans({"\u2018": "'", "\u2019": "'", "\u201c": '"', "\u201d": '"'})


def norm(s):
    return SPACE_RE.sub(" ", s.translate(QUOTES)).strip(" ")


def fnv1a(s):
    h = 0x811C9DC5
    for byte in s.encode("utf-8"):
        h = ((h ^ byte) * 0x01000193) & 0xFFFFFFFF
    return "%08x" % h


def card_id(slug, question):
    return slug + ":" + fnv1a(norm(question))


def text(markup):
    """Visible text of static HTML. Never used on lbq-kb strings, which are already plain."""
    return html.unescape(re.sub(r"<[^>]*>", "", markup)).strip()


def page_questions(path):
    slug = os.path.basename(path)[:-5]
    with open(path, encoding="utf-8") as f:
        source = f.read()
    m = KB_RE.search(source)
    kb = json.loads(m.group(1)) if m else {"quiz": [], "secs": []}
    seen = set()
    for q in kb["quiz"]:
        sec = kb["secs"][q["s"]]
        seen.add(norm(q["q"]))
        yield {"id": card_id(slug, q["q"]), "slug": slug, "q": q["q"], "o": q["o"], "a": q["a"],
               "why": q.get("why", ""), "at": sec["id"], "h": sec.get("h", "")}
    for answer, head, options, why in XQ_RE.findall(SCRIPT_RE.sub("", source)):
        question = text(head)
        if norm(question) in seen:
            continue
        seen.add(norm(question))
        yield {"id": card_id(slug, question), "slug": slug, "q": question,
               "o": [text(o) for o in XOPT_RE.findall(options)], "a": int(answer),
               "why": text(why), "at": "quiz", "h": ""}


def main():
    if len(sys.argv) != 2:
        sys.exit("usage: build_bank.py <outdir>")
    bank, ids = [], set()
    for path in sorted(glob.glob(os.path.join(ROOT, "tracks", "*", "*.html"))):
        for entry in page_questions(path):
            if entry["id"] in ids:
                sys.exit("build_bank: duplicate id %s (%s)" % (entry["id"], entry["q"]))
            ids.add(entry["id"])
            bank.append(entry)
    out = os.path.join(sys.argv[1], "lb-bank.json")
    with open(out, "w", encoding="utf-8") as f:
        json.dump({"v": 1, "q": bank}, f, ensure_ascii=False, separators=(",", ":"))
    print("build_bank: %d questions in %s" % (len(bank), out))


if __name__ == "__main__":
    main()
