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
    -e "s|/etc/crontabs/root|$dir/cron|g" \
    -e "s|uci -q get network.lan.ipaddr|echo 192.168.33.1|g" "$source_file" > "$dir/lib"
. "$dir/lib"
cat >"$dir/reader" <<'READER'
#!/bin/sh
case "$1" in
 poll) exit 0 ;;
 list) cat "$(dirname "$0")/inbox" ;;
 contacts) echo '[{"number":"09120000000","name":"نام <نمونه> & تست"}]' ;;
 *) exit 1 ;;
esac
READER
chmod +x "$dir/reader"
load_cfg() { ENABLED=$enabled; ALERT_SMS=1; BOT_TOKEN=dummy; CHAT_ID=111; HOST=demo; }
pidof() { return 0; }
crontab() { cp "$1" "$dir/cron"; }
sms_send() {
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
echo '[{"dir":"in","time":1,"ids":[1],"text":"old"},{"dir":"out","time":2,"ids":[2],"text":"outgoing"},{"dir":"in","time":1790692200,"ids":[3,4],"number":"+989120000000","text":"سلام تست\nX28 & <b>"}]' >"$dir/inbox"
touch "$dir/fail"
if sms_once; then exit 1; fi
[ ! -e "$dir/out" ]
rm "$dir/fail"
sms_once
sms_once
[ "$(wc -l < "$dir/out")" -eq 1 ]
lua -e '
local p=require("luci.jsonc").parse(io.read("*l"))
assert(p.chat_id=="111" and p.parse_mode=="HTML")
assert(p.text=="<blockquote><b>+989120000000\nنام &lt;نمونه&gt; &amp; تست</b></blockquote>\n\nسلام تست\nX<code>28</code> &amp; &lt;b&gt;\n\n<b>1405/7/7 | 18:00</b>")
local r=p.reply_markup.inline_keyboard[1]
assert(#r==2 and r[1].text=="کپی پیام" and r[1].copy_text.text=="سلام تست\nX28 & <b>")
assert(r[1].style=="danger" and r[2].style=="primary")
assert(r[2].text=="ارسال پیام" and r[2].url=="https://192.168.33.1/cgi-bin/luci/admin/services/telephony/messages?to=%2B989120000000")
' <"$dir/out"
! grep -Eq 'old|outgoing' "$dir/out"
echo 'bad input' >"$dir/inbox"
if sms_once; then exit 1; fi
echo '[{"dir":"in","time":1790692200,"ids":[3,4],"text":"duplicate"},{"dir":"in","time":4,"ids":[3,4],"text":"new-message"}]' >"$dir/inbox"
sms_once
[ "$(grep -c new-message "$dir/out")" = 1 ]
! grep -q duplicate "$dir/out"
lua -e '
local j=require("luci.jsonc")
local messages={}
for i,n in ipairs({"Bank","3000","09121111111","00989120000000","+9890003919"}) do
	messages[i]={dir="in",time=10+i,id=i,number=n,text=i==1 and string.rep("ی",255).."✨\nپایان" or "پیام"}
end
print(j.stringify(messages))
' >"$dir/inbox"
sms_once
sms_once
tail -n +3 "$dir/out" | lua -e '
local count=0
for line in io.lines() do
	local p=require("luci.jsonc").parse(line)
	count=count+1
	assert(p.text:find(count==4 and "نام &lt;نمونه&gt;" or "بدون نام",1,true))
	local r=p.reply_markup.inline_keyboard[1]
	for _,row in ipairs(p.reply_markup.inline_keyboard) do
		for _,button in ipairs(row) do
			assert(button.style==(button.copy_text and "danger" or "primary"))
		end
	end
	if count==1 then
		assert(#r==2 and r[1].copy_text.text==string.rep("ی",255).."✨" and r[2].copy_text.text=="\nپایان")
	elseif count==3 or count==4 then
		assert(#r==2 and r[2].url:find("?to=%2B98912",1,true))
	else assert(#r==1 and r[1].copy_text.text=="پیام") end
end
assert(count==5)
'
echo '[{"dir":"in","time":45,"id":7,"number":"Bank","text":"ساعت ۱۸:۳۰\nمبلغ ۱٬۲۳۴٫۵۰ و 123.45 ریال، ٠١٢ / 12-34! <code>A</code> ✨۷"}]' >"$dir/inbox"
sms_once
tail -n 1 "$dir/out" | lua -e '
local p=require("luci.jsonc").parse(io.read("*l"))
local body=p.text:match(".*</blockquote>\n\n(.*)\n\n<b>.-</b>$")
assert(body=="ساعت <code>۱۸:۳۰</code>\nمبلغ <code>۱٬۲۳۴٫۵۰</code> و <code>123.45</code> ریال، <code>٠١٢</code> / <code>12-34</code>! &lt;code&gt;A&lt;/code&gt; ✨<code>۷</code>")
assert(p.reply_markup.inline_keyboard[1][1].copy_text.text=="ساعت ۱۸:۳۰\nمبلغ ۱٬۲۳۴٫۵۰ و 123.45 ریال، ٠١٢ / 12-34! <code>A</code> ✨۷")
'
echo '[{"dir":"in","time":1742472000,"text":"a"},{"dir":"in","time":1774038540,"text":"b"},{"dir":"in","time":1774038600000,"text":"c"}]' >"$dir/inbox"
sms_once
tail -n 3 "$dir/out" | lua -e '
local expected={"1403/12/30 | 15:30","1404/12/29 | 23:59","1405/1/1 | 00:00"}
for _,stamp in ipairs(expected) do
	local m=require("luci.jsonc").parse(io.read("*l"))
	assert(m.text:find("<blockquote><b>شماره نامشخص\nبدون نام</b></blockquote>",1,true)==1)
	assert(m.text:find("\n\n<b>"..stamp.."</b>",1,true))
end
'
enabled=0
sms_setup ''
! grep -q 'sms-watch' "$dir/cron"
enabled=1
echo '* * * * * /usr/bin/x28-tgbot --tick >/dev/null 2>&1' >> "$dir/cron"
sms_setup ''
! grep -q 'sms-watch' "$dir/cron"
grep -q 'preserve this' "$dir/cron"
echo SMS_TESTS_OK
