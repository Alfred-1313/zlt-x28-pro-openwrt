#!/bin/sh
# Run on OpenWrt with Lua, luci.jsonc and flock. No SIM or Telegram traffic.
set -e
dir=$(mktemp -d /tmp/x28-sms-test.XXXXXX)
trap 'rm -rf "$dir"' EXIT
source_file=${1:-assets/luci-theme-niliacore/root/usr/bin/x28-tgbot}
sh -n "$source_file"
mkdir "$dir/state"
sed -e '/^case "/,$d' -e "s|/tmp/x28-tgbot|$dir/state|g" \
    -e "s|/usr/sbin/x28-sms|$dir/reader|g" \
    -e "s|/etc/crontabs/root|$dir/cron|g" "$source_file" > "$dir/lib"
. "$dir/lib"
cat >"$dir/reader" <<'READER'
#!/bin/sh
case "$1" in
 poll) exit 0 ;;
 list) cat "$(dirname "$0")/inbox" ;;
 *) exit 1 ;;
esac
READER
chmod +x "$dir/reader"
load_cfg() { ENABLED=$enabled; ALERT_SMS=1; BOT_TOKEN=dummy; CHAT_ID=111; HOST=demo; }
pidof() { return 0; }
crontab() { cp "$1" "$dir/cron"; }
tg_send() {
	[ ! -e "$dir/fail" ] || return 1
	printf '%s\n' "$1" >> "$dir/out"
}
enabled=1
echo '# preserve this' >"$dir/cron"
echo '[{"dir":"in","time":1,"ids":[1],"text":"old"}]' >"$dir/inbox"
sms_setup ''
sms_setup ''
[ "$(grep -cF -- '--sms-watch' "$dir/cron")" = 1 ]
grep -q 'preserve this' "$dir/cron"
# Use the actual cron entry point with a stub worker. It must return while
# the worker is still busy so the next minute is not skipped by crond.
cat >"$dir/launch" <<'STUB'
dir=$2
sms_watch() {
	touch "$dir/started"
	sleep 2
	touch "$dir/finished"
}
STUB
sed -n '/^case "/,$p' "$source_file" >> "$dir/launch"
sh "$dir/launch" --sms-watch "$dir"
sleep 1
[ -e "$dir/started" ] && [ ! -e "$dir/finished" ] || exit 1
sleep 2
[ -e "$dir/finished" ]
sms_once
[ ! -f "$dir/out" ]
echo '[{"dir":"in","time":1,"ids":[1],"text":"old"},{"dir":"out","time":2,"ids":[2],"text":"outgoing"},{"dir":"in","time":3,"ids":[3,4],"number":"sample","text":"سلام تست\nX28"}]' >"$dir/inbox"
touch "$dir/fail"
if sms_once; then exit 1; fi
[ ! -e "$dir/out" ]
rm "$dir/fail"
sms_once
sms_once
[ "$(grep -c 'سلام تست X28' "$dir/out")" = 1 ]
! grep -Eq 'old|outgoing' "$dir/out"
echo 'bad input' >"$dir/inbox"
if sms_once; then exit 1; fi
echo '[{"dir":"in","time":3,"ids":[3,4],"text":"duplicate"},{"dir":"in","time":4,"ids":[3,4],"text":"new-message"}]' >"$dir/inbox"
sms_once
[ "$(grep -c new-message "$dir/out")" = 1 ]
! grep -q duplicate "$dir/out"
enabled=0
sms_setup ''
! grep -q 'sms-watch' "$dir/cron"
enabled=1
echo '* * * * * /usr/bin/x28-tgbot --tick >/dev/null 2>&1' >> "$dir/cron"
sms_setup ''
! grep -q 'sms-watch' "$dir/cron"
grep -q 'preserve this' "$dir/cron"
echo SMS_TESTS_OK
