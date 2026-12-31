#!/bin/sh
# OpenWrt fixture. Synthetic UCI, routes and curl. Xray only opens loopback
# listeners for dummy nodes. No socket client or public connection is used.
set -eu
src=${1:-assets/luci-theme-niliacore/root/usr/bin/x28-pw2-bench}
export D="$(mktemp -d /tmp/x28-proxy-test.XXXXXX)"
trap 'test ! -x "$D/bench" || "$D/bench" --stop >/dev/null; rm -rf "$D"' EXIT
sed -e "s|/tmp/x28-pw2-bench|$D/state|g" -e "s|/usr/bin/xray|$D/xray|g" \
	-e "s|curl \"|$D/curl \"|g" "$src" > "$D/bench"
export PATH="$D:$PATH" LUA_PATH="$D/?.lua;;"
cat > "$D/lua" <<'SH'
#!/bin/sh
exec /usr/bin/lua -l fake "$@"
SH
cat > "$D/fake.lua" <<'LUA'
local uci = {
	get = function() end, get_first = function() return "0" end,
	foreach = function(_,_,_,f)
		for i = 1,4 do
			f({[".name"]="demo"..i, remarks="Test "..i, protocol=(i==1 or i==4) and "vless" or "shadowsocks", type="Xray",
			   group=i==1 and "Other" or "Demo", address="192.0.2.1", port="443",
			   tls=(i==1 or i==4) and "1" or "0", tls_serverName="fixture.invalid",
			   transport=i==1 and "xhttp" or "raw", uuid="b0032137-1111-4abc-851a-053ead8a822c", ss_method="aes-128-gcm", password="not-a-real-key"})
		end
	end
}
if os.getenv("ACTION")=="generate" then
	arg={}
	local x=require("luci.passwall2.util_xray")
	local native=x.gen_outbound
	x.gen_outbound=function(flag,s,tag)
		assert(NO_RUN)
		if s[".name"]=="demo3" then error("fixture") end
		return native(flag,s,tag)
	end
end
package.loaded["luci.model.uci"] = {cursor=function() return uci end}
LUA
cat > "$D/uci" <<'SH'
#!/bin/sh
case "$3" in
	*enabled) if [ -f "$D/vpn" ]; then echo 1; else echo 0; fi ;;
	*auto_duration) echo 30 ;;
	*auto_mode) echo light ;;
esac
SH
cat > "$D/ip" <<'SH'
#!/bin/sh
case "$*" in
	*link*) test ! -f "$D/wg" || echo '3: wg0: <UP>' ;;
	*default*) echo 'default dev ccmni1' ;;
	*) if test -f "$D/wrong"; then echo 'via dev tun4'; else echo 'via dev ccmni1'; fi ;;
esac
SH
cat > "$D/ubus" <<'SH'
#!/bin/sh
echo '{"up":true,"l3_device":"ccmni1"}'
SH
cat > "$D/pidof" <<'SH'
#!/bin/sh
if test -f "$D/proxy"; then echo 234; fi
SH
cat > "$D/iptables-save" <<'SH'
#!/bin/sh
if test -f "$D/fw"; then echo '-A OUTPUT -j PSW2_OUTPUT'; fi
SH
cat > "$D/curl" <<'SH'
#!/bin/sh
case "$*" in *'--proxy socks5h://127.0.0.1:'*) ;; *) exit 1 ;; esac
echo x >>"$D/requests"
case "$*" in
	*__down*) echo '200 2097152 0 2.000'; if test -f "$D/partial"; then exit 28; fi ;;
	*__up*) test "$(wc -c)" -eq 524288 || exit 1; echo '200 0 524288 1.000' ;;
	*) echo '204 0 0 0.075' ;;
esac
SH
cat > "$D/xray" <<'SH'
#!/bin/sh
touch "$D/started"
if [ "$2" != "-test" ]; then
	grep -q ccmni1 "$3" || exit 1
	if test -f "$D/bind"; then echo 'address already in use' >&2; exit 1; fi
elif [ "$4" = "$D/state/xray.json" ] && test -f "$D/bad"; then
	exit 1
fi
exec /usr/bin/xray "$@"
SH
chmod +x "$D"/*
field() { "$D/bench" --status | jsonfilter -e "@.$1"; }
reject() {
	out=$("$D/bench" "$2" 30 "$3" Demo "$4") && exit 1
	test "$(echo "$out" | jsonfilter -e '@.error')" = "$1"
	test ! -e "$D/started" && test ! -e "$D/requests"
}
for flag in vpn wg wrong proxy fw; do
	touch "$D/$flag"
	reason=vpn
	test "$flag" != wrong || reason=route
	test "$(field blocked)" = "$reason"
	reject "$reason" --start speed demo2
	reject "$reason" --daemon light demo2
	rm "$D/$flag"
done
test "$(field total_nodes)" = 4
if "$D/bench" --status | grep -q not-a-real-key; then exit 1; fi
reject single --start speed __all__
reject missing --start light demo1
reject missing --start speed stale
echo 'PASS VPN, tunnel, route, proxy, firewall, stale/wrong node and redaction'
for flag in bad bind; do
	touch "$D/$flag"
	if "$D/bench" --daemon 30 speed Demo demo2; then exit 1; fi
	if [ "$flag" = bad ]; then test "$(field error)" = config; else test "$(field error)" = ports; fi
	test ! -f "$D/requests"
	rm "$D/$flag"
done
echo 'PASS invalid combined config, port conflict'
"$D/bench" --daemon 30 speed Demo demo2
test "$(field state)" = done && test "$(field node_count)" = 1 || exit 1
test "$(field 'results[0].id')" = demo2
test "$(printf '%.2f' "$(field 'results[0].download_mbps')")" = 8.39
test "$(printf '%.2f' "$(field 'results[0].upload_mbps')")" = 4.19
test "$(field 'results[0].avg_ms')" = 75
test ! -f "$D/state/xray.json"
echo 'PASS isolated Xray, synthetic speed, latency and cleanup'
touch "$D/partial"
"$D/bench" --daemon 30 speed Demo demo2
test "$(field 'results[0].fail')" = 1
test -z "$(field 'results[0].download_mbps' || true)"
echo 'PASS partial transfer'
rm -f "$D/requests"
"$D/bench" --start 30 light __all__ __all__ | grep -q '"started":true'
sleep 2
test "$(field state)" = running && test "$(field node_count)" = 3 || exit 1
test "$(field 'rejected[0].id')" = demo3
test -s "$D/requests"
touch "$D/vpn"
sleep 2
test "$(field error)" = vpn
test ! -f "$D/state/xray.json"
echo 'PASS group, unsupported node and abort on VPN change'
rm "$D/vpn"
"$D/bench" --start 30 light Demo demo2 | grep -q '"started":true'
sleep 2
test "$(field state)" = running
"$D/bench" --stop | grep -q '"ok":true'
sleep 2
test "$(field state)" = stopped
test ! -e "$D/state/xray.json"
echo 'PASS explicit stop'
