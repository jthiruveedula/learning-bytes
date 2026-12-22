#!/usr/bin/env python3
"""Report quiz questions whose options give the answer away.

Flags:
  long-answer  the correct option is more than 1.5x as long as the longest wrong one
  catch-all    an option says "all of the above" or "none of the above"

Reads each lesson's chat quiz (<script id="lbq-kb">, which also holds the
script-built quizzes) and its static <div class="xq"> questions.
Report only: always exits 0.

Usage:
  scripts/lint_quiz.py            every flagged question, then counts per track
  scripts/lint_quiz.py --summary  counts per track only
"""
import collections
import glob
import html
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RATIO = 1.5
KB_RE = re.compile(r'<script type="application/json" id="lbq-kb">(.*?)</script>', re.S)
XQ_RE = re.compile(r'<div class="xq" data-a="(\d+)">\s*<h3[^>]*>(.*?)</h3>\s*<div class="xopts"[^>]*>(.*?)</div>', re.S)
XOPT_RE = re.compile(r'<button[^>]*class="xopt"[^>]*>(.*?)</button>', re.S)
CATCH_ALL_RE = re.compile(r"\b(all|none) of (the above|these)\b", re.I)


def plain(s):
    return " ".join(html.unescape(re.sub(r"<[^>]+>", "", str(s))).split())


def questions(text):
    """Yield (question, options, answer index), each question once."""
    found = []
    m = KB_RE.search(text)
    if m:
        found += [(q["q"], q["o"], q["a"]) for q in json.loads(m.group(1)).get("quiz", [])]
    for a, q, opts in XQ_RE.findall(text):
        found.append((q, XOPT_RE.findall(opts), int(a)))
    seen = set()
    for q, opts, a in found:
        key = re.sub(r"\W+", "", plain(q)).lower()
        if key not in seen:
            seen.add(key)
            yield plain(q), [plain(o) for o in opts], a


def main():
    summary = "--summary" in sys.argv
    counts = collections.defaultdict(collections.Counter)
    for path in sorted(glob.glob(os.path.join(ROOT, "tracks", "*", "*.html"))):
        rel = os.path.relpath(path, ROOT)
        track = counts[os.path.basename(os.path.dirname(path))]
        with open(path, encoding="utf-8") as f:
            text = f.read()
        for q, opts, a in questions(text):
            if len(opts) < 2 or not 0 <= a < len(opts):
                print(f"bad-question  {rel}: {q}")
                track["bad"] += 1
                continue
            track["questions"] += 1
            right = len(opts[a])
            wrong = max(len(o) for i, o in enumerate(opts) if i != a)
            track["longest"] += right > wrong
            flags = []
            if right > RATIO * wrong:
                flags.append("long-answer")
            if any(CATCH_ALL_RE.search(o) for o in opts):
                flags.append("catch-all")
            for flag in flags:
                track[flag] += 1
                if not summary:
                    print(f"{flag:<12}  {rel} ({right} vs {wrong} chars): {q}")

    total = collections.Counter()
    print(f"\n{'track':<18}{'questions':>10}{'long-answer':>13}{'catch-all':>11}{'answer is longest':>19}")
    for name, c in sorted(counts.items()) + [("total", total)]:
        if name != "total":
            total.update(c)
        share = f"{100 * c['longest'] // max(c['questions'], 1)}%"
        print(f"{name:<18}{c['questions']:>10}{c['long-answer']:>13}{c['catch-all']:>11}{share:>19}")


if __name__ == "__main__":
    main()
