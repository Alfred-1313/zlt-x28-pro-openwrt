#!/bin/sh
# Upgrade only the temporary benchmark generator. Installed shunt management,
# launcher, media targets, status API and local settings stay in place.
set -eu
umask 077
target=/usr/bin/x28-pw2-bench
source_file=$(dirname "$0")/x28-pw2-bench
[ -f "$target" ] && [ ! -L "$target" ] && [ -f "$source_file" ] || exit 1
if [ -s /tmp/x28-pw2-bench/bench.pid ] && kill -0 "$(cat /tmp/x28-pw2-bench/bench.pid)" 2>/dev/null; then
	echo 'Wait until the running benchmark completes.' >&2
	exit 1
fi
for file in "$target" "$source_file"; do
	[ "$(grep -c '^generate_xray_bench_cfg() {' "$file")" = 1 ]
	[ "$(grep -c '^probe_one_sample() {' "$file")" = 1 ]
	grep -q '/tmp/x28-pw2-bench/nodes.json' "$file"
done
grep -q 'local function accepts(ob)' "$source_file"
tmp=$(mktemp "$target.new.XXXXXX")
trap 'rm -f "$tmp"' EXIT
awk '
 FNR==NR {
  if (/^generate_xray_bench_cfg\(\) \{/) collect=1
  if (/^probe_one_sample\(\) \{/) collect=0
  if (collect) body=body $0 "\n"
  next
 }
 /^generate_xray_bench_cfg\(\) \{/ { skip=1; printf "%s", body }
 /^probe_one_sample\(\) \{/ { if (!skip) exit 1; skip=0; done=1 }
 !skip { print }
 END { if (!done || !length(body)) exit 1 }
' "$source_file" "$target" >"$tmp"
sh -n "$tmp"
if cmp -s "$target" "$tmp"; then exit 0; fi
chmod 755 "$tmp"
mv "$tmp" "$target"
