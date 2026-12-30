#!/bin/sh
# Run on OpenWrt. Stub cron, measurements and Telegram; no UCI writes.
set -e
src=$1
dir=$(mktemp -d /tmp/x28-alert-test.XXXXXX)
trap 'rm -rf "$dir"' EXIT
sed -e '/^case "/,$d' -e "s|/tmp/x28-tgbot|$dir/state|g" -e "s|/etc/crontabs/root|$dir/cron|g" "$src" > "$dir/lib"
. "$dir/lib"
enabled=1
load_cfg() {
	ENABLED=1; COMMANDS=0; BOT_TOKEN=demo; CHAT_ID=555; API_BASE=https://api.telegram.org
	ALERT_SMS=0; ALERT_WAN=$enabled; ALERT_CLIENT=0; ALERT_FAILOVER=0; ALERT_TEMP=0; ALERT_QUOTA=0
}
pidof(){ return 0; }
crontab(){ cp "$1" "$dir/cron"; }
sms_send(){
	test ! -f "$dir/offline" || return 1
	printf '%s\n' "$1" >> "$dir/messages"
}
echo '# keep' >"$dir/cron"
sms_setup
sms_setup
[ "$(grep -cF -- '--alerts-watch' "$dir/cron")" = 1 ]
load_cfg
[ "$(alerts_schedule)" = alerts ]
lua() {
	command lua -e 'require("x28_telegram").observe=function() return {up=os.getenv("UP")=="1"} end' "$@"
}
export UP=1
alerts_watch
[ ! -e "$dir/messages" ]
touch "$dir/offline"
export UP=0
if alerts_watch; then exit 1; fi
rm "$dir/offline"
export UP=1
alerts_watch
alerts_watch
test "$(wc -l < "$dir/messages")" -eq 2
head -n1 "$dir/messages" | grep -q 'قطع شد'
tail -n1 "$dir/messages" | grep -q 'برقرار شد'
echo '* * * * * /usr/bin/x28-tgbot --tick >/dev/null 2>&1' >>"$dir/cron"
sms_setup
test "$(alerts_schedule)" = suite
! grep -q -- '--alerts-watch' "$dir/cron"
enabled=0
sms_setup
test ! -f "$STATE_DIR/alerts.json"
grep -q '# keep' "$dir/cron"
echo ALERT_WORKER_OK
