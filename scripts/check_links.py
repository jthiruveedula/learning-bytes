#!/usr/bin/env python3
"""Fail if any page in the flat site points at a file or anchor that isn't there.

Checks three things:
  - page and script names written as strings (nav data built by JavaScript)
  - href / src / poster attributes and CSS url() for local CSS, JS, images and pages,
    including absolute links to this site (canonical, og:image)
  - "#anchor" targets, on the same page or another one
"""
import html.parser
import pathlib
import posixpath
import re
import sys
from urllib.parse import unquote, urlsplit

site = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "_site")
BASE = "https://jthiruveedula.github.io/learning-bytes/"
ref = re.compile(r'["\'(]([a-z0-9][a-z0-9-]*\.(?:html|js))(?=[?#"\'\)])')
css_url = re.compile(r'url\(\s*["\']?([^"\')\s]+)')
# ids that scripts build at run time, such as id="kc-${k.id}" or id="t'+tr.id
made_id = re.compile(r'id=\\?["\']([a-z][\w-]*?)(?:\$\{|\\?["\']\s*\+)')
known_examples = {"page.html", "executorspage.js"}  # sample text inside lessons, not links


class Page(html.parser.HTMLParser):
    """Collect ids and links from real tags; script contents are not parsed as markup."""

    def __init__(self, text):
        super().__init__()
        self.ids, self.links, self.in_style = set(), [], False
        self.id_prefixes = set(made_id.findall(text))
        self.feed(text)

    def handle_starttag(self, tag, attrs):
        self.in_style = tag == "style"
        meta = dict(attrs)
        for name, value in attrs:
            if value is None:
                continue
            if name == "id" or (tag == "a" and name == "name"):
                self.ids.add(value)
            elif name in ("href", "src", "poster", "xlink:href"):
                self.links.append(value)
            elif name == "content" and meta.get("property", meta.get("name", "")) in ("og:image", "og:url", "twitter:image"):
                self.links.append(value)
            elif name == "style":
                self.links.extend(css_url.findall(value))

    def handle_endtag(self, tag):
        self.in_style = False

    def handle_data(self, data):
        if self.in_style:  # url(#x) in a style block names an SVG paint, not a place to go
            self.links.extend(u for u in css_url.findall(data) if not u.startswith("#"))


files = {p.relative_to(site).as_posix() for p in site.rglob("*") if p.is_file()}
texts = {p.name: p.read_text(errors="replace") for p in sorted(site.glob("*.html"))}
pages = {name: Page(text) for name, text in texts.items()}

missing = {}  # problem -> one page that has it


def check(source, link):
    if link.startswith(BASE):
        link = link[len(BASE):] or "index.html"
    url = urlsplit(link.strip())
    if url.scheme or url.netloc:
        return
    target = posixpath.normpath(unquote(url.path)) if url.path else source
    if target == ".":
        target = "index.html"
    if target not in files:
        missing.setdefault(f"file {target}", source)
        return
    anchor = unquote(url.fragment)
    if not anchor or anchor == "top" or target not in pages:
        return
    page = pages[target]
    built = any(anchor.startswith(p) and (p.endswith("-") or anchor[len(p):].isdigit()) for p in page.id_prefixes)
    if anchor not in page.ids and not built:
        missing.setdefault(f"anchor {target}#{anchor}", source)


for name, text in texts.items():
    for target in set(ref.findall(text)) - known_examples:
        if target not in files:
            missing.setdefault(f"file {target}", name)
    for link in pages[name].links:
        check(name, link)
for css in sorted(site.glob("*.css")):
    for link in css_url.findall(css.read_text(errors="replace")):
        if not link.startswith("#"):
            check(css.name, link)

for problem, source in sorted(missing.items()):
    print(f"missing {problem} (referenced by {source})")
print(f"checked {len(pages)} pages, {len(missing)} missing targets")
sys.exit(1 if missing else 0)
