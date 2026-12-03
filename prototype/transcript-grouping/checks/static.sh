#!/bin/bash
# Usage: static.sh [index.html] [output dir]
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
F=$(realpath "${1:-$here/../index.html}")
OUT=${2:-$(mktemp -d)}
mkdir -p "$OUT"
python3 - "$F" "$OUT" <<'PY'
import sys, re
from html.parser import HTMLParser
void = {'meta', 'link', 'br', 'hr', 'img', 'input', 'col', 'area', 'base', 'wbr', 'source'}
class P(HTMLParser):
    def __init__(s):
        super().__init__(); s.st = []; s.err = []
    def handle_starttag(s, t, a):
        if t not in void: s.st.append(t)
    def handle_endtag(s, t):
        if t in void: return
        if not s.st or s.st[-1] != t: s.err.append((t, s.st[-3:], s.getpos()))
        else: s.st.pop()
src = open(sys.argv[1]).read()
p = P(); p.feed(src)
print("tag balance: unclosed", p.st, "errors", p.err)
for i, m in enumerate(re.findall(r'<script>(.*?)</script>', src, re.S)):
    open(f'{sys.argv[2]}/s{i}.js', 'w').write(m)
sys.exit(1 if p.st or p.err else 0)
PY
for f in "$OUT"/s*.js; do node --check "$f" && echo "node --check $(basename "$f") ok"; done
status=0
for q in "mode=a" "mode=b" "mode=both&narrow=1" "mode=b&open=all" "mode=a&narrow=1" "mode=b&narrow=1"; do
  out=$(chromium --headless=new --no-sandbox --disable-gpu --window-size=1800,3000 --virtual-time-budget=2000 --dump-dom "file://$F?$q" 2>/dev/null)
  err=$(echo "$out" | grep -o 'data-error="[^"]*"' | head -1 || true)
  m=$(echo "$out" | grep -o 'data-lines="[0-9]*" data-rows="[0-9]*"\|data-rows="[0-9]*" data-lines="[0-9]*"' | tr '\n' ' ' || true)
  echo "$q: ${err:-no data-error} | $m"
  [ -z "$err" ] || status=1
  echo "$out" > "$OUT/dump-$(echo "$q" | tr '&=' '__').html"
done
exit $status
