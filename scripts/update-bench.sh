#!/bin/sh
# Upgrade both halves of the test-only panel. Keep UCI and services intact.
set -eu
umask 077
base=$(cd "$(dirname "$0")/.." && pwd)
tool=/usr/bin/x28-pw2-bench
view=/www/luci-static/resources/view/x28_pw2bench/main.js
for target in "$tool" "$view"; do
	[ -f "$target" ] && [ ! -L "$target" ] && [ -s "$base$target" ] || exit 1
done
if [ -s /tmp/x28-pw2-bench/bench.pid ] && kill -0 "$(cat /tmp/x28-pw2-bench/bench.pid)" 2>/dev/null; then
	echo 'Wait until the running benchmark completes.' >&2
	exit 1
fi
sh -n "$base$tool"
grep -q '^route_guard()' "$base$tool"
grep -q 'pw2b_start' "$base$view"
backup=$(mktemp "$tool.prev.XXXXXX")
next_tool=""
next_view=""
trap 'rm -f "$backup" "$next_tool" "$next_view"' EXIT
next_tool=$(mktemp "$tool.new.XXXXXX")
next_view=$(mktemp "$view.new.XXXXXX")
cp -p "$tool" "$backup"
cp "$base$tool" "$next_tool"
cp "$base$view" "$next_view"
chmod 755 "$next_tool"
chmod 644 "$next_view"
mv -f "$next_tool" "$tool"
if ! mv -f "$next_view" "$view"; then
	mv -f "$backup" "$tool"
	exit 1
fi
