#!/bin/sh
# Telegram balance command fixture. No SIM, USSD, Telegram or UCI writes.
set -e
src=${1:-assets/luci-theme-niliacore/root/usr/bin/x28-tgbot}
dir=$(mktemp -d /tmp/x28-balance-test.XXXXXX)
trap 'rm -rf "$dir"' EXIT
sed -e '/^case "\${1:-status}"/,$d' -e "s|/tmp/x28-tgbot|$dir/state|g" \
    -e "s|/usr/bin/x28-balance|$dir/balance|g" "$src" > "$dir/lib"
. "$dir/lib"
mkdir -p "$dir/state"
cat >"$dir/balance" <<'BALANCE'
#!/bin/sh
printf '%s\n' "$*" >>"$(dirname "$0")/calls"
case "$1" in
 --check-ussd) echo '{"ok":true,"remaining_gb":12.5,"expire_date":"2027-01-01","raw_text":"نمونه پاسخ اپراتور"}' ;;
 --check-sms) echo '{"ok":true,"remaining_gb":8.25,"expire_date":"2027-02-02","raw_text":"پاسخ پیامکی نمونه"}' ;;
 *) echo '{"ok":false,"error":"unsupported"}' ;;
esac
BALANCE
chmod 700 "$dir/balance"
enabled=1
load_cfg(){ ENABLED=1; COMMANDS=1; BOT_TOKEN=demo; CHAT_ID=555; API_BASE=https://api.telegram.org; ALERT_SMS=0; }
pidof(){ return 0; }
command_api(){
 case "$1" in
  sendMessage) printf '%s\n' "$2" >>"$dir/messages"; echo '{"ok":true}' ;;
  answerCallbackQuery) printf '%s\n' "$2" >>"$dir/callbacks"; echo '{"ok":true}' ;;
  *) return 1 ;;
 esac
}
load_cfg
command_balance
test "$(wc -l < "$dir/messages")" -eq 1
MSG="$dir/messages" lua -e '
local j=require("luci.jsonc")
local d=j.parse(io.open(os.getenv("MSG"),"r"):read("*a"))
assert(d.chat_id=="555" and d.parse_mode=="HTML")
local rows=d.reply_markup.inline_keyboard[1]
assert(#rows==3 and rows[1].callback_data=="balance:irancell" and rows[2].style=="primary" and rows[3].style=="danger")
 '
handle_balance_callback irancell cb-ir 1
handle_balance_callback mci cb-mci 2
handle_balance_callback rightel cb-rt 3
test "$(wc -l < "$dir/messages")" -eq 4
test "$(wc -l < "$dir/callbacks")" -eq 3
grep -q -- '--check-ussd \*555\*1\*4\*1#' "$dir/calls"
grep -q -- '--check-sms 8080 0' "$dir/calls"
grep -q -- '--check-ussd \*200\*5\*2#' "$dir/calls"
for term in '12.5' '8.25' 'Ù†Ù…ÙˆÙ†Ù‡ Ù¾Ø§Ø³Ø® Ø§Ù¾Ø±Ø§ØªÙˆØ±' 'Ù‡Ù…Ø±Ø§Ù‡ Ø§ÙˆÙ„' 'Ø±Ø§ÛŒØªÙ„'; do grep -q "$term" "$dir/messages"; done
echo TELEGRAM_BALANCE_TESTS_OK
