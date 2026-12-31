#!/bin/sh
# Exercise the polling loop and all callbacks without SIM, network or UCI writes.
set -e
src=$1
[ -n "$src" ] || src=assets/luci-theme-niliacore/root/usr/bin/x28-tgbot
dir=$(mktemp -d /tmp/x28-balance-test.XXXXXX)
trap 'rm -rf "$dir"' EXIT
sed -e '/^case "/,$d' -e "s|/tmp/x28-tgbot|$dir/state|g" \
    -e "s|/usr/bin/x28-balance|$dir/balance|g" "$src" > "$dir/lib"
grep -q "$dir/balance --check-sms" "$dir/lib"
! grep -q /usr/bin/x28-balance "$dir/lib"
. "$dir/lib"
cat >"$dir/balance" <<'BALANCE'
#!/bin/sh
printf '%s\n' "$*" >>"$(dirname "$0")/calls"
case "$1" in
 --check-ussd|--check-irancell) echo '{"ok":true,"remaining_gb":12.5,"expire_date":"2027-01-01","raw_text":"نمونه پاسخ اپراتور <1> &"}' ;;
 --check-sms) [ "$BAL_MCI_REPLY" = 1 ] || exit 1
     echo '{"ok":true,"remaining_gb":8.25,"expire_date":"2027-02-02","raw_text":"پاسخ پیامکی نمونه"}' ;;
 *) exit 1 ;;
esac
BALANCE
chmod 700 "$dir/balance"
load_cfg(){ ENABLED=1; COMMANDS=1; BOT_TOKEN=demo; CHAT_ID=555; API_BASE=https://api.telegram.org; }
command_api(){
 case "$1" in
  getUpdates)
    printf '%s' "$2" | grep -q '"callback_query"' || return 1
    cat "$dir/batch" ;;
  sendMessage) printf '%s\n' "$2" >>"$dir/messages"; echo '{"ok":true}' ;;
  answerCallbackQuery) printf '%s\n' "$2" >>"$dir/callbacks"; echo '{"ok":true}' ;;
  *) return 1 ;;
 esac
}
load_cfg
identity=$(command_identity)
echo "$identity DemoBot 0 0" >"$OFFSET_FILE"
lua -e '
local j=require("luci.jsonc")
local owner={id=555,type="private"}
local updates={{update_id=1,message={chat=owner,from={id=555},text="/balance",date=os.time()}}}
local function tap(data,uid,chat,id)
 local k=#updates+1
 updates[k]={update_id=k,callback_query={id=id or tostring(k),data=data,
   from={id=uid or 555},message={chat=chat or {id=555,type="private"}}}}
end
tap("balance:irancell",556)
tap("balance:mci",555,{id=555,type="group"})
tap("balance:mci",555,{id=556,type="private"})
tap("balance:mci extra")
tap("balance:other")
tap("balance:rightel",555,nil,"bad\n88 message /switch -")
tap("balance:irancell")
tap("balance:mci")
tap("balance:rightel")
print(j.stringify({ok=true,result=updates}))' >"$dir/batch"
poll_commands "$identity" 0
poll_commands "$identity" 0
[ "$(wc -l < "$dir/calls")" -eq 3 ]
[ "$(wc -l < "$dir/callbacks")" -eq 3 ]
[ "$(wc -l < "$dir/messages")" -eq 4 ]
grep -Fxq -- '--check-irancell' "$dir/calls"
grep -Fxq -- '--check-sms 8080 0' "$dir/calls"
grep -Fxq -- '--check-ussd *200*5*2#' "$dir/calls"
grep -q ' /balance$' "$STATE_DIR/command_last_reply"
DIR="$dir" lua -e '
local j=require("luci.jsonc")
local m=require("x28_telegram")
local lines={}
for line in io.lines(os.getenv("DIR").."/messages") do
 local d=j.parse(line)
 assert(d.chat_id=="555" and d.parse_mode=="HTML" and d.protect_content)
 lines[#lines+1]=d
end
local rows=lines[1].reply_markup.inline_keyboard
assert(#rows==2 and #rows[1]==2 and #rows[2]==1)
assert(rows[1][1].callback_data=="balance:irancell" and rows[1][1].text=="ایرانسل")
assert(rows[1][2].callback_data=="balance:mci" and rows[1][2].text=="همراه اول" and rows[1][2].style=="primary")
assert(rows[2][1].callback_data=="balance:rightel" and rows[2][1].text=="رایتل" and rows[2][1].style=="danger")
assert(lines[2].text:find("ایرانسل") and lines[2].text:find("12.5",1,true))
assert(lines[2].text:find("نمونه پاسخ اپراتور &lt;1&gt; &amp;",1,true))
assert(lines[3].text:find("همراه اول") and lines[3].text:find("8.25",1,true))
assert(lines[4].text:find("رایتل") and lines[4].text:find("2027-01-01",1,true))
local id=8
for line in io.lines(os.getenv("DIR").."/callbacks") do
 assert(j.parse(line).callback_query_id==tostring(id))
 id=id+1
end
for _,raw in ipairs({"bad",[[{"ok":false,"sms_only":true}]],[[{"ok":false,"sent":true,"replied":false}]]}) do
 assert(j.parse(m.balance_result("555","mci",raw)).text:find("⚠️"))
end
local raw=string.rep("ب",180).."\nend"
assert(j.parse(m.balance_result("555","mci",j.stringify({ok=true,raw_text=raw}))).text:find(raw,1,true))'
# Exercise the actual balance helper against a simulated SIM and inbox.
helper=$(dirname "$src")/x28-balance
sed -e "s|/usr/sbin/x28-sms|$dir/sms|g" -e 's|/sbin/x28-modem-status|/bin/true|g' \
    -e "s|/tmp/x28-balance-last.json|$dir/cache|g" -e "s|/tmp/x28-balance.lock|$dir/lock|g" \
    -e 's/os.execute("sleep 3")/-- no delay/' "$helper" >"$dir/query"
if grep -q '/usr/sbin/x28-sms' "$dir/query"; then exit 1; fi
grep -q "$dir/sms send" "$dir/query"
cat >"$dir/sms" <<'SMS'
#!/bin/sh
cd "$(dirname "$0")" || exit 1
case "$1" in
 send) [ "$2 $3" = "8080 0" ] || exit 1; touch requested; echo '{"ok":true}' ;;
 poll) if [ -f first ]; then touch second; else touch first; fi ;;
 list)
  if [ -f second ]; then
   echo '[{"dir":"in","time":9,"number":"8080","text":"CARRIER_REPLY"}]'
  elif [ -f requested ]; then
   echo '[{"dir":"in","time":8,"number":"12345","text":"UNRELATED"}]'
  else echo '[{"dir":"in","time":7,"number":"8080","text":"OLD_REPLY"}]'
  fi ;;
esac
SMS
chmod 700 "$dir/sms"
reply=$(BAL_MCI_REPLY=1 sh "$dir/query" --check-sms 8080 0)
[ "$(printf '%s' "$reply" | jsonfilter -e '@.raw_text')" = CARRIER_REPLY ]
# Test both Irancell methods with a fake preset, modem and SMS sender.
# Remove the AT transport entirely so no test can initiate live USSD.
sed -e '/^local uci = /c\local uci = {get=function(_,_,_,k) return ({method=os.getenv("METHOD"),sms_to=os.getenv("TO"),sms_text="TEST"})[k] end}' \
    -e '/^local function read_modem_info()/,/^end$/c\local function read_modem_info() return os.getenv("NETWORK") end' \
    -e '/^local function at_open_socket()/,/^end$/c\local function at_open_socket() return nil end' \
    -e '/^local function at_mipc(/,/^end$/c\local function at_mipc(cmd) if cmd:find("*555*1*4*1#",1,true) then return [[+CUSD: 0,"SIMULATED",15]] end return "" end' \
    "$dir/query" > "$dir/ir"
if grep -Eq 'mipc_wan_cli|adb_atci_socket|/usr/sbin/x28-sms|luci.model.uci' "$dir/ir"; then exit 1; fi
export NETWORK=43235 TO=123 METHOD=ussd
reply=$(sh "$dir/ir" --check-irancell)
[ "$(printf '%s' "$reply" | jsonfilter -e '@.raw_text')" = SIMULATED ]
cat >"$dir/sms" <<'IR'
#!/bin/sh
cd "$(dirname "$0")" || exit 1
case "$1" in
 send) [ "$2 $3" = "123 TEST" ] || exit 1; touch sent_ir; echo '{"ok":true}' ;;
 list)
  if [ -f sent_ir ]; then
   echo '[{"dir":"in","time":19,"number":"77777","text":"UNRELATED 99GB"},{"dir":"in","time":12,"number":"Irancell","text":"IR_REPLY"}]'
  else echo '[]'; fi ;;
esac
IR
export METHOD=sms
if NETWORK=43211 sh "$dir/ir" --check-irancell >/dev/null; then exit 1; fi
if TO=8080 sh "$dir/ir" --check-irancell >/dev/null; then exit 1; fi
if TO=1234567890 sh "$dir/ir" --check-irancell >/dev/null; then exit 1; fi
[ ! -e "$dir/sent_ir" ]
reply=$(sh "$dir/ir" --check-irancell)
[ "$(printf '%s' "$reply" | jsonfilter -e '@.raw_text')" = IR_REPLY ]
echo TELEGRAM_BALANCE_TESTS_OK
