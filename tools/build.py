"""Make the GitHub copy of Northgate EPR from the artifact's HTML.

Usage: python3 tools/build.py path/to/artifact.html [index.html]

Adds a robots meta tag (keeps the demo out of search engines) and two script
tags at the very top of <head> so that, outside Claude, config.js and
ng-ai-proxy.js load before the app. The app itself is unchanged.
"""
import sys

TAGS = '<meta name="robots" content="noindex, nofollow, noarchive"><script src="config.js"></script><script src="ng-ai-proxy.js"></script>'
ANCHOR = "<meta charset=utf8>"


def build(src, out):
    html = open(src, encoding="utf-8").read()
    if TAGS in html:
        html = html.replace(TAGS, "")
    assert html.count(ANCHOR) >= 1, "charset tag not found"
    html = html.replace(ANCHOR, ANCHOR + TAGS, 1)
    open(out, "w", encoding="utf-8").write(html)


if __name__ == "__main__":
    build(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else "index.html")
