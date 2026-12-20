"""Syntax-check Northgate's application script.

Usage: python3 tools/check.py [index.html]

index.html holds several <script> blocks. The largest is SNOMED/dm+d data,
so this picks the application script (the one defining ng2WW) and runs
`node --check` on it.
"""
import re
import subprocess
import sys
import tempfile

path = sys.argv[1] if len(sys.argv) > 1 else "index.html"
html = open(path, encoding="utf-8").read()
blocks = [b for b in re.findall(r"<script[^>]*>([\s\S]*?)</script>", html) if "function ng2WW" in b]
if len(blocks) != 1:
    sys.exit(f"expected one application script, found {len(blocks)}")
with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False, encoding="utf-8") as f:
    f.write(blocks[0])
r = subprocess.run(["node", "--check", f.name], capture_output=True, text=True)
if r.returncode:
    sys.exit(r.stderr[-2000:])
print("syntax OK")
