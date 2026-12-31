-- Telegram HTML is composed here only. Device, network and SIM values
-- are always text, even when they contain markup or control characters.
local j = require("luci.jsonc")
local M = {}

local function balance_label(operator)
	local labels = {
		irancell = "ایرانسل",
		mci = "همراه اول",
		rightel = "رایتل"
	}
	return labels[operator] or "اپراتور"
end
local TEMP_ALERT_COOLDOWN = 120

local function html(s)
	return (s:gsub("&","&amp;"):gsub("<","&lt;"):gsub(">","&gt;"))
end
-- OpenWrt Lua 5.1 patterns are byte-oriented. Match whole UTF-8 characters
-- and keep punctuation in one code span only when it joins two digits.
local function sms_body(text)
	local chars,out = {},{}
	local digits = "0123456789۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩"
	local separators = ".,٬٫:/-"
	local function digit(c)
		return c and digits:find(c,1,true) ~= nil
	end
	for c in text:gmatch("[%z\1-\127\194-\244][\128-\191]*") do chars[#chars+1] = c end
	local mono = false
	for i,c in ipairs(chars) do
		local numeric = digit(c) or (separators:find(c,1,true) and digit(chars[i-1]) and digit(chars[i+1]))
		if numeric and not mono then out[#out+1] = "<code>" end
		if mono and not numeric then out[#out+1] = "</code>" end
		out[#out+1] = html(c)
		mono = numeric
	end
	if mono then out[#out+1] = "</code>" end
	return table.concat(out)
end
local function can_reply(n)
	if n:match("^%+98") then return #n == 13 and n:match("^%+989%d+$") end
	return #n>=9 and #n<=16 and n:match("^%+[1-9]%d+$")
end
-- Telegram limits a copy_text button to 256 characters. Never truncate
-- a long SMS or break a UTF-8 character at a button boundary.
local function buttons(text,number,origin)
	local parts,rows = {},{}
	local start,count = 1,0
	for pos in text:gmatch("()[%z\1-\127\194-\244]") do
		if count == 256 then
			parts[#parts+1] = text:sub(start,pos-1)
			start,count = pos,0
		end
		count = count+1
	end
	parts[#parts+1] = text:sub(start)
	for i,part in ipairs(parts) do
		if i%2 == 1 then rows[#rows+1] = {} end
		local row = rows[#rows]
		local title = #parts==1 and "کپی پیام" or ("کپی پیام "..i.."/"..#parts)
		row[#row+1] = {text=title,style="danger",copy_text={text=part}}
	end
	if origin and can_reply(number) then
		if #parts>1 then rows[#rows+1] = {} end
		local row = rows[#rows]
		row[#row+1] = {text="ارسال پیام",style="primary",url=origin..number:gsub("^%+","%%2B")}
	end
	return {inline_keyboard=rows}
end
-- Unix epoch starts on 1348/10/11. The contemporary Persian leap cycle
-- and Tehran time are independent of the router display timezone.
local function sms_stamp(value)
	local t = tonumber(value)
	if t and t>=1000000000000 then t = math.floor(t/1000) end
	if not t or t<=0 or t>=4102444800 then t = os.time() end
	local tehran = t+12600
	local day,year = math.floor(tehran/86400)+286,1348
	local leap = {[1]=true,[5]=true,[9]=true,[13]=true,[17]=true,[22]=true,[26]=true,[30]=true}
	while day>=365 do
		local length = leap[year%33] and 366 or 365
		if day<length then break end
		day,year = day-length,year+1
	end
	local month = day<186 and (1+math.floor(day/31)) or (7+math.floor((day-186)/30))
	local dom = 1+(day<186 and day%31 or (day-186)%30)
	return string.format("%d/%d/%d | %02d:%02d",year,month,dom,math.floor(tehran/3600)%24,math.floor(tehran/60)%60)
end

function M.sms(chat,sender,name,text,stamp,number,origin)
	local header = "<blockquote><b>"..html(sender~="" and sender or "شماره نامشخص")
		.."\n"..html(name or "بدون نام").."</b></blockquote>\n\n"
	return j.stringify({
		chat_id=chat, parse_mode="HTML", disable_web_page_preview=true,
		text=header..sms_body(text).."\n\n<b>"..sms_stamp(stamp).."</b>",
		reply_markup=buttons(text,number,origin)
	})
end

local function plain(value)
	local s = tostring(value or ""):gsub("[%c]+"," ")
	if #s>220 then s=s:sub(1,220):gsub("[\194-\244][\128-\191]*$","").."…" end
	return html(s)
end
local function code(value) return "<code>"..plain(value).."</code>" end
local function quote(body) return "<blockquote>"..body.."</blockquote>" end
local function card(title,body,stamp,demo)
	return (demo and "🧪 <b>نمونهٔ آزمایشی</b>\n" or "").."<b>"..title.."</b>\n\n"..body
		.."\n\n<b>"..sms_stamp(stamp).."</b>"
end
local function payload(chat,text)
	return j.stringify({chat_id=chat,parse_mode="HTML",text=text,disable_web_page_preview=true,protect_content=true})
end
local function meter(pct)
	local filled=math.max(0,math.min(10,math.floor(pct/10)))
	return code(string.rep("▰",filled)..string.rep("▱",10-filled).."  "..string.format("%.1f%%",pct))
end
local titles={
	["/start"]="🧭 راهنمای مودم", ["/help"]="🧭 راهنمای مودم",
	["/status"]="🖥 وضعیت مودم", ["/signal"]="📶 سیگنال شبکه",
	["/quota"]="📊 مصرف سیم‌کارت", ["/sms"]="📩 صندوق سیم‌کارت",
	["/bench"]="🏆 پایداری سرورها", ["/bench_run"]="⏱ آزمون سرورها",
	["/switch"]="🔀 انتخاب سرور", ["/id"]="🪪 چت خصوصی",
	["/reboot"]="⚠️ راه‌اندازی مجدد", ["/reboot_confirm"]="⚠️ راه‌اندازی مجدد",
	["/cancel"]="✅ لغو درخواست"
}
local medals={"🥇","🥈","🥉","④","⑤"}
local function metric(text)
	local name,value=text:match("^(.-)  +(.+)$")
	if not name then return plain(text) end
	return "<b>"..plain(name).."</b>  "..code(value)
end
function M.command(cmd,text,chat)
	local rows={}
	local function add(s) rows[#rows+1]=s end
	if cmd=="/id" then
		add("شناسهٔ چت شما\n"..quote(code(chat)))
	elseif cmd=="/sms" and text:sub(1,1)=="[" then
		for _,m in ipairs(j.parse(text) or {}) do
			add(quote("<b>"..plain(m.sender).."</b>\n"..sms_body(m.body)))
		end
	else
		local sections={status="📡 <b>مودم و سیم‌کارت</b>",bench="\n🌐 <b>سرورها</b>",id="\n🔐 <b>مدیریت</b>"}
		for line in text:gmatch("[^\n]+") do
			local rank,name=line:match("^([1-5])%. (.+)$")
			if cmd=="/start" or cmd=="/help" then
				local cmdName=line:match("^/([^ ]+)")
				if sections[cmdName] then add(sections[cmdName]) end
				add(plain(line))
			elseif rank then
				add("\n"..medals[tonumber(rank)].." <b>"..plain(name).."</b>")
			elseif cmd=="/bench" and line:find("^اتلاف ") then
				add(code(line))
			elseif cmd=="/bench" and line=="رتبه‌بندی پایداری سرورها" then
				add("<i>اتلاف بسته  ·  تأخیر  ·  سرعت</i>")
			elseif cmd=="/quota" and line:find("^مصرف این دوره") then
				local used,cap=line:match("([%d.]+) GB / ([%d.]+) GB")
				add(quote(metric(line)..(tonumber(cap) and tonumber(cap)>0 and "\n"..meter(100*tonumber(used)/tonumber(cap)) or "")))
			elseif cmd=="/quota" and line=="دستگاه‌های پرمصرف" then
				add("\n<b>📱 دستگاه‌های پرمصرف</b>")
			elseif cmd=="/signal" or cmd=="/status" or cmd=="/quota" then
				local parts={}
				for p in (line.."  •  "):gmatch("(.-)  •  ") do parts[#parts+1]=metric(p) end
				local s=table.concat(parts,"   ·   ")
				add(#rows==0 and quote(s) or s)
			elseif cmd=="/bench" and line:find("^• ") then add(plain(line))
			else add(quote(plain(line))) end
		end
	end
	return payload(chat,card(titles[cmd] or "💬 راهنمای فرمان‌ها",table.concat(rows,"\n")))
end

local function render(kind,v,now,demo)
	local title,body
	if kind=="quota" then
		title=v.critical and "🔴 بسته رو به پایان است" or "🟠 هشدار مصرف بسته"
		body=quote("<b>مصرف این دوره</b>  "..code(string.format("%.2f / %.2f GB",v.used,v.cap)).."\n"..meter(v.pct))
			.."\nحجم باقی‌مانده  "..code(string.format("%.2f GB",math.max(0,v.cap-v.used))).."\nجزئیات مصرف  /quota"
	elseif kind=="temp" then
		title="🌡 دمای مودم بالاست"
		body=quote("بالاترین دما  "..code(string.format("%.1f °C",v.temp)).."\nحد هشدار  "..code(v.limit.." °C"))
			.."\nمسیر تهویهٔ مودم را بررسی کنید.  /status"
	elseif kind=="client" then
		title="📱 دستگاه تازه در شبکه"
		body=quote("<b>"..plain(v.name).."</b>  ·  "..(v.guest and "شبکهٔ مهمان" or "شبکهٔ اصلی"))
			.."\nآدرس محلی  "..code(v.ip).."\nشناسهٔ دستگاه  "..code(v.mac)
	elseif kind=="failover" then
		title="🔀 تغییر خروجی PassWall 2"
		body=quote("قبلی  "..code(v.old).."\nجدید  "..code(v.new)).."\nوضعیت فعلی  /status"
	elseif kind=="wan" then
		if v.previous then
			title="🌐 تغییر آدرس WAN"
			body=quote("آدرس قبلی  "..code(v.previous).."\nآدرس جدید  "..code(v.ip))
		else
			title=v.up and "🟢 اتصال WAN برقرار شد" or "🔴 اتصال WAN قطع شد"
			body=quote(v.up and "مسیر پیش‌فرض و آدرس IPv4 دوباره در دسترس‌اند." or "مودم مسیر پیش‌فرض یا آدرس IPv4 ندارد.")
		end
		if v.duration then body=body.."\nمدت قطعی تقریبی  "..code(string.format("%d:%02d",math.floor(v.duration/60),v.duration%60)).." دقیقه و ثانیه" end
		body=body.."\nوضعیت مودم  /status"
	elseif kind=="test" then
		title="✅ ارتباط تلگرام برقرار است"
		body=quote("مودم این پیام آزمایشی را به چت ذخیره‌شده فرستاد.").."\nراهنمای فرمان‌ها  /help"
	else error("unknown alert") end
	return card(title,body,now,demo)
end
function M.preview(kind,chat)
	if kind=="sms" then
		return M.sms(chat,"X28 DEMO","پیامک آزمایشی","🧪 این پیام نمونه است.\nشمارهٔ نمونه ۱۴۰۵",os.time(),"",nil)
	end
	local demos={
		quota={used=16,cap=20,pct=80}, critical={used=19,cap=20,pct=95,critical=true},
		temp={temp=84.5,limit=82},client={name="Demo Phone",ip="192.0.2.10",mac="02:00:00:00:00:01"},
		failover={old="Demo A",new="Demo B"},wan={up=false},recovery={up=true,duration=180},test={}
	}
	local data=assert(demos[kind],"unknown sample")
	return payload(chat,render(({critical="quota",recovery="wan"})[kind] or kind,data,os.time(),kind~="test"))
end

-- Apply one observation. Missing measurements leave the previous baseline
-- intact. Disabled options forget their baseline and discard unsent events.
function M.advance(s,enabled,x,now)
	local pending={}
	for _,event in ipairs(s.pending or {}) do
		if enabled[event.kind] and now-event.time<86400 then pending[#pending+1]=event end
	end
	s.pending=pending
	local function emit(kind,data)
		if #pending>=32 then table.remove(pending,1) end
		s.serial=(s.serial or 0)+1
		pending[#pending+1]={id=s.serial,kind=kind,time=now,text=render(kind,data,now,false)}
	end
	if not enabled.wan then s.up,s.since,s.ip=nil,nil,nil
	elseif x.up~=nil then
		if s.up~=nil and s.up~=x.up then
			emit("wan",{up=x.up,duration=x.up and s.since and math.max(0,now-s.since) or nil})
		elseif x.up and s.ip and x.ip and s.ip~=x.ip then
			emit("wan",{previous=s.ip,ip=x.ip})
		end
		if x.up then s.since=nil elseif not s.since then s.since=now end
		s.up,s.ip=x.up,x.ip
	end
	if not enabled.failover then s.node=nil
	elseif x.node then
		if s.node and s.node.id~=x.node.id then emit("failover",{old=s.node.label,new=x.node.label}) end
		s.node=x.node
	end
	if not enabled.temp then s.hot=nil
	elseif x.temp and x.temp>=x.limit and (not s.hot or now-s.hot>=TEMP_ALERT_COOLDOWN or now<s.hot) then
		emit("temp",{temp=x.temp,limit=x.limit})
		s.hot=now
	end
	local q=x.quota
	if not enabled.quota or (q and (not q.enabled or (tonumber(q.cap_gb) or 0)<=0)) then s.cycle,s.level=nil,nil
	elseif q and q.cycle_id and tonumber(q.used_gb) then
		local cap,used=tonumber(q.cap_gb),tonumber(q.used_gb)
		local pct=tonumber(q.used_pct) or 100*used/cap
		local level=pct>=(tonumber(q.crit_pct) or 95) and 2 or pct>=(tonumber(q.warn_pct) or 80) and 1 or 0
		local cycle=q.cycle_id.."/"..cap
		if s.cycle~=cycle then s.cycle,s.level=cycle,0 end
		if level>s.level then
			emit("quota",{used=used,cap=cap,pct=pct,critical=level==2})
			s.level=level
		end
	end
	if not enabled.client then s.known=nil
	elseif x.clients then
		local known=s.known or {}
		for mac,last in pairs(known) do if now-last>2592000 then known[mac]=nil end end
		for _,item in ipairs(x.clients) do
			if s.known and not known[item.mac] then emit("client",item) end
			known[item.mac]=now
		end
		s.known=known
	end
	s.checked=now
	return s
end

local function read(path)
	local f=io.open(path,"r")
	if not f then return end
	local data=f:read("*a")
	f:close()
	return data
end
local function run(cmd)
	local p=io.popen(cmd.." 2>/dev/null")
	if not p then return "" end
	local data=p:read("*a")
	p:close()
	return data or ""
end
local function parse(data)
	local ok,result=pcall(j.parse,data or "")
	if ok and type(result)=="table" then return result end
end
function M.leases(data,guest,now)
	local rows,visitors={},{}
	for _,item in ipairs(guest and guest.enabled and guest.clients or {}) do
		visitors[tostring(item.mac):upper()]=true
	end
	for line in data:gmatch("[^\n]+") do
		local expiry,mac,ip,name=line:match("^(%d+)%s+(%S+)%s+(%S+)%s+(%S+)")
		if expiry and (expiry=="0" or tonumber(expiry)>now) and #mac==17 and mac:match("^[%x:]+$") then
			mac=mac:upper()
			rows[#rows+1]={mac=mac,name=name~="*" and name or "بدون نام",ip=ip,guest=visitors[mac]}
		end
	end
	return rows
end
function M.output(u,fallback)
	if fallback then return {id="_fallback",label="اتصال مستقیم اضطراری"} end
	local active
	u:foreach("passwall2","global",function(section)
		active=section.node
		return false
	end)
	if not active or active=="" then return end
	local id=u:get("passwall2",active,"default_node") or active
	if id=="_direct" then return {id=id,label="اتصال مستقیم"} end
	if id=="_blackhole" then return {id=id,label="مسدود"} end
	if not u:get("passwall2",id) then return end
	return {id=id,label=u:get("passwall2",id,"remarks") or id}
end
function M.observe(flags,now)
	local x={}
	if flags.wan then
		local dev=run("ip -4 route show default"):match("%sdev%s+([%w_.:@%-]+)")
		local addresses=run("ip -4 -o addr show")
		if addresses~="" then
			x.up=false
			for name,addr in addresses:gmatch("%d+:%s+([^%s@]+)[^%s]*%s+inet%s+([%d.]+)/") do
				if name==dev then x.up,x.ip=true,addr;break end
			end
		end
	end
	if flags.temp then
		x.limit=tonumber(os.getenv("TEMP_TH")) or 82
		for t in run("cat /sys/class/thermal/thermal_zone*/temp"):gmatch("%-?%d+") do
			local c=tonumber(t)/1000
			if c>1 and c<120 then x.temp=math.max(x.temp or 0,c) end
		end
	end
	if flags.client then
		local data=read("/tmp/dhcp.leases")
		if data then x.clients=M.leases(data,parse(run("/usr/bin/x28-guestwifi --status")),now) end
	end
	if flags.failover or flags.quota then
		local u=require("uci").cursor()
		if flags.failover then
			x.node=M.output(u,read("/tmp/x28-pw2-watchdog.fallback")~=nil)
		end
		if flags.quota then
			if u:get("x28_quota","main","enabled")=="1" and (tonumber(u:get("x28_quota","main","cap_gb") or "") or 0)>0 then
				x.quota=parse(run("/usr/bin/x28-quota --status"))
			else x.quota={enabled=false} end
		end
	end
	return x
end

-- The shell holds a separate flock while scanning and acknowledging. The
-- queue lives in the private tmpfs directory, never in flash or UCI.
local function save(path,s)
	local file=assert(io.open(path..".next","w"))
	assert(file:write(j.stringify(s)))
	assert(file:close())
	assert(os.rename(path..".next",path))
end
function M.scan()
	local path,owner=os.getenv("ALERT_STATE"),os.getenv("ALERT_OWNER")
	local s=parse(read(path)) or {}
	if s.owner~=owner then s={owner=owner} end
	local flags={}
	for _,kind in ipairs({"wan","quota","temp","client","failover"}) do
		flags[kind]=os.getenv("ALERT_"..kind:upper())=="1"
	end
	local now=os.time()
	M.advance(s,flags,M.observe(flags,now),now)
	save(path,s)
	for i=1,math.min(4,#s.pending) do
		local event=s.pending[i]
		print(event.id.."\t"..payload(os.getenv("CID"),event.text))
	end
end
function M.ack()
	local path=os.getenv("ALERT_STATE")
	local s=assert(parse(read(path)))
	assert(s.pending[1].id==tonumber(os.getenv("ACK")))
	table.remove(s.pending,1)
	save(path,s)
end

function M.balance_menu(chat)
	return j.stringify({
		chat_id=chat, parse_mode="HTML", disable_web_page_preview=true,
		protect_content=true,
		text="<b>📦 استعلام ماندهٔ بسته</b>\n\nاپراتور سیم‌کارت داخل مودم را انتخاب کنید.",
		reply_markup={inline_keyboard={
			{{text="ایرانسل", callback_data="balance:irancell"},
			 {text="همراه اول", style="primary", callback_data="balance:mci"}},
			{{text="رایتل", style="danger", callback_data="balance:rightel"}}
		}}
	})
end

function M.balance_result(chat, operator, raw)
	local d = parse(raw) or {}
	local label = balance_label(operator)
	local body
	if d.ok==true and (type(d.raw_text)=="string" and d.raw_text~="" or tonumber(d.remaining_gb) or (d.expire_date or "")~="") then
		local rows={"<b>اپراتور</b>  "..html(label)}
		if tostring(d.remaining_gb or "") ~= "" then rows[#rows+1]="حجم باقی‌مانده  "..code(d.remaining_gb).." GB" end
		if tostring(d.expire_date or "") ~= "" then rows[#rows+1]="تاریخ پایان  "..code(d.expire_date) end
		if type(d.raw_text)=="string" and d.raw_text~="" then
			-- Preserve multiline replies and stay below the Telegram text limit.
			local text=d.raw_text:gsub("\r\n?","\n"):gsub("[%z\1-\9\11-\31\127]"," ")
			local n=0
			for pos in text:gmatch("()[%z\1-\127\194-\244]") do
				n=n+1
				if n>1750 then text=text:sub(1,pos-1).."…"; break end
			end
			rows[#rows+1]="\n<b>پاسخ اپراتور</b>\n"..quote(html(text))
		end
		body=table.concat(rows,"\n")
	else
		local reason="پاسخی دریافت نشد. اپراتور سیم‌کارت و آنتن مودم را بررسی کنید."
		if d.invalid_preset then
			reason="پیامکی ارسال نشد. اتصال به شبکهٔ ایرانسل، سرشماره و متن استعلام ذخیره‌شده در پنل را بررسی کنید."
		elseif d.sms_only then
			reason="پاسخ USSD دریافت نشد. مودم در وضعیت «فقط پیامک» ثبت شده است."
			if operator=="irancell" then
				reason=reason.." برای استعلام پیامکی، سرشماره و متن معتبر ایرانسل را در بخش استعلام بستهٔ پنل ذخیره کنید."
			end
		elseif d.sent and not d.replied then
			reason="پیامک استعلام ارسال شد. هنوز پاسخی از "..label.." نرسیده است. کمی بعد صندوق پیامک را بررسی کنید."
		elseif d.sent==false then
			reason="ارسال پیامک استعلام انجام نشد. توانایی ارسال پیامک سیم‌کارت را بررسی کنید."
		end
		body="<b>اپراتور</b>  "..html(label).."\n\n"..quote("⚠️ "..reason)
	end
	return payload(chat,card("📦 نتیجهٔ استعلام مانده",body,os.time()))
end

function M.balance_callback(callback_id, text)
	return j.stringify({callback_query_id=callback_id, text=text or "در حال استعلام…", show_alert=false})
end
return M
