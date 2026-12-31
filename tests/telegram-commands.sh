#!/bin/sh
# Router integration fixture. No live Telegram, UCI writes, SMS or service changes.
set -e
src=${1:-assets/luci-theme-niliacore/root/usr/bin/x28-tgbot}
dir=$(mktemp -d /tmp/x28-command-test.XXXXXX)
trap 'rm -rf "$dir"' EXIT
sed -e '/^case "/,$d' -e "s|/tmp/x28-tgbot|$dir/state|g" \
 -e "s|/etc/crontabs/root|$dir/cron|g" \
 -e "s|/usr/bin/x28-pw2-bench|$dir/bench|g" \
 -e "s|/tmp/x28-pw2-bench/rejected.json|$dir/rejected.json|g" \
 -e "s|/usr/bin/x28-routing|$dir/route|g" \
 -e "s|/usr/sbin/x28-sms|$dir/inbox|g" \
 -e "s|/usr/bin/x28-quota|$dir/quota|g" \
 -e "s|/sbin/x28-modem-status|$dir/signal|g" \
 -e 's/; reboot)/; simulated_reboot)/' "$src" > "$dir/lib"
grep -q 'simulated_reboot)' "$dir/lib"
. "$dir/lib"
cat >"$dir/bench" <<'BENCH'
#!/bin/sh
case "$1" in
 --start) if [ -f "$(dirname "$0")/vpn" ]; then echo '{"started":false,"error":"vpn"}'; exit 1; fi
          test "$2 $3" = "30 media" || exit 1; echo '{"started":true}';touch "$(dirname "$0")/started";;
 --status) echo '{"state":"done","results":[{"id":"down","loss_pct":100,"ok":0},{"id":"good","remarks":"Demo","loss_pct":0,"ok":2,"avg_ms":88}]}' ;;
esac
BENCH
cat >"$dir/route" <<'ROUTE'
#!/bin/sh
case "$1" in
 list) echo '{"enabled":true,"version":"v","nodes":[{"id":"good"}]}' ;;
 promote) [ "$(echo "$2"|jsonfilter -e '@.fallback')" = good ] || exit 1
  touch "$(dirname "$0")/switched"
  echo '{"selected":"active","profiles":[{"id":"active","fallback":"good"}]}' ;;
esac
ROUTE
cat >"$dir/inbox" <<'INBOX'
#!/bin/sh
echo '[{"time":9,"dir":"out","text":"PRIVATE_OUT"},{"time":1,"dir":"in","text":"OLDEST"},{"time":4,"dir":"in","text":"four"},{"time":3,"dir":"in","text":"three"},{"time":7,"dir":"in","text":"newest"},{"time":6,"dir":"in","text":"six"},{"time":2,"dir":"in","text":"two"}]'
INBOX
printf '%s\n' '#!/bin/sh' 'printf "serving\t42:17\t3\t-90\t-9\nrat\tendc\nnrsig\t-82\t-12\n"' >"$dir/signal"
printf '%s\n' '#!/bin/sh' 'echo "{\"cap_gb\":20,\"used_gb\":4,\"days_left\":12,\"talkers\":[{\"host\":\"demo_device\"}]}"' >"$dir/quota"
chmod 700 "$dir/bench" "$dir/route" "$dir/inbox" "$dir/signal" "$dir/quota"
echo '[{"remarks":"cannot-test"}]' >"$dir/rejected.json"
simulated_reboot(){ touch "$dir/rebooted"; }
pidof(){ return 0; }
crontab(){ cp "$1" "$dir/cron"; }
uci(){ echo __all__; }
build_status_text(){ echo status_OK; }
# Exercise the real API allowlist before substituting fixture responses.
(
 BOT_TOKEN=example
 tg_curl(){ printf '%s\n' "$sms_request"; }
 for method in getWebhookInfo getMe getUpdates getMyCommands setMyCommands sendMessage answerCallbackQuery; do
  command_api "$method" '{}' | grep -q "/$method\""
 done
 if command_api deleteWebhook '{}'; then exit 1; fi
)
command_api(){
 case "$1" in
  getWebhookInfo) echo '{"ok":true,"result":{"url":""}}' ;;
  getMe) echo '{"ok":true,"result":{"username":"DemoBot"}}';;
  setMyCommands) echo "$2" > "$dir/menu";echo '{"ok":true}' ;;
  getUpdates) cat "$dir/batch";;
  sendMessage) printf '%s\n' "$2" >>"$dir/messages";echo '{"ok":true}' ;;
  answerCallbackQuery) echo '{"ok":true}' ;;
  *) exit 1 ;;
 esac
}
enabled=1
load_cfg(){ ENABLED=1; BOT_TOKEN=demo; CHAT_ID=555; API_BASE=https://api.telegram.org; ALERT_SMS=0; COMMANDS=$enabled; }
load_cfg
echo '# preserve' >"$dir/cron"
sms_setup
sms_setup
[ "$(grep -c -- '--commands-watch' "$dir/cron")" -eq 1 ]
identity=$(command_identity)
command_start "$identity"
[ "$(jsonfilter -i "$dir/menu" -e '@.scope.chat_id')" = 555 ]
cp "$OFFSET_FILE" "$dir/before-refresh"
command_refresh
cmp "$dir/before-refresh" "$OFFSET_FILE"
[ "$(jsonfilter -i "$dir/menu" -e '@.commands[3].command')" = balance ]
[ "$(jsonfilter -i "$dir/menu" -e '@.commands[9].command')" = reboot_confirm ]
lua -e '
local j=require("luci.jsonc")
local data={}
local function add(text,extra,mode)
 local m={from={id=555},chat={id=555,type="private"},date=os.time(),text=text}
 for k,v in pairs(extra or {}) do m[k]=v end
 local u={update_id=101+#data}
 u[mode or "message"]=m
 data[#data+1]=u
end
add("/switch",{date=os.time()-3600})
add("/switch",{from={id=556}})
add("/switch",{chat={id=555,type="group"}})
add("/switch",{forward_origin={type="user"}})
add("/switch",{},"edited_message")
add("/switch@wrong")
add("/switch extra")
add("/switch_later")
add("/reboot_confirm",{from={is_bot=true,id=555}})
for _,cmd in ipairs({"status@DemoBot","signal","quota","id","sms","bench","bench_run","help","reboot_confirm"}) do add("/"..cmd) end
print(j.stringify({ok=true,result=data}))' >"$dir/batch"
poll_commands "$identity" 0
poll_commands "$identity" 0
[ "$(wc -l < "$dir/messages")" -eq 10 ]
lua -e '
local j=require("luci.jsonc")
for line in io.lines() do
 local data=j.parse(line)
 assert(data.parse_mode=="HTML" and data.protect_content and data.text:find("<b>",1,true))
 assert(data.text:find("</b>$") and data.chat_id=="555")
end' < "$dir/messages"
[ -f "$dir/started" ] && [ ! -f "$dir/switched" ] && [ ! -f "$dir/rebooted" ] || exit 1
for term in status_OK '5G NSA' '42' 'demo_device' 'newest' 'Demo' '۶۰' '۳۰' 'cannot-test'; do grep -q "$term" "$dir/messages"; done
! grep -Eq 'PRIVATE_OUT|OLDEST' "$dir/messages"
touch "$dir/vpn"
handle_command /bench_run 120
grep -q 'VPN مودم' "$dir/messages"
handle_command /cancel 121
[ ! -e "$STATE_DIR/reboot.pending" ]
handle_command /switch 122
[ -e "$dir/switched" ]
handle_command /reboot_confirm 123
[ ! -e "$dir/rebooted" ]
handle_command /reboot_confirm 124
sleep 3
[ -e "$dir/rebooted" ]
enabled=0
sms_setup
grep -q preserve "$dir/cron"
! grep -q -- '--commands-watch' "$dir/cron"
echo COMMAND_TESTS_OK
