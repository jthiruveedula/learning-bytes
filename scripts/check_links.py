"""Fail if any page in the built site points at a local .html or .js file that is missing."""
import pathlib
import re
import sys

site = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "_site")
ref = re.compile(r'["\'(]([a-z0-9][a-z0-9-]*\.(?:html|js))(?=[?#"\'\)])')
# Sample filenames that appear inside lesson code snippets, not real links.
known_examples = {"page.html", "executorspage.js"}

missing = {}
pages = sorted(site.glob("*.html"))
for page in pages:
    text = page.read_text(encoding="utf-8", errors="ignore")
    for name in set(ref.findall(text)):
        if name not in known_examples and not (site / name).exists():
            missing.setdefault(name, []).append(page.name)

for name, where in sorted(missing.items()):
    print(f"missing {name} (referenced by {', '.join(sorted(where)[:3])})")
print(f"checked {len(pages)} pages, {len(missing)} missing targets")
sys.exit(1 if missing else 0)
