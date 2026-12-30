-- Lua 5.1 + luci.jsonc. All measurements, messages and targets are invented.
local j=require("luci.jsonc")
local tg=require("x28_telegram")
local e={quota=true,client=true,failover=true,wan=true,temp=true}
local now=1780000000
local changed=tg.advance({up=true,ip="192.0.2.1"},e,{up=true,ip="192.0.2.2"},now)
assert(#changed.pending==1 and changed.pending[1].text:find("192.0.2.2",1,true))
local hot=tg.advance({},e,{temp=61,limit=60},now)
hot=tg.advance(hot,e,{temp=61,limit=60},now+119)
assert(#hot.pending==1)
hot=tg.advance(hot,e,{temp=61,limit=60},now+120)
assert(#hot.pending==2)
local function update(s,x,offset)
	return tg.advance(j.parse(j.stringify(s)),e,x,now+(offset or 0))
end
local guest={enabled=true,clients={{mac="02:00:00:00:00:01"}}}
local d1="0 02:00:00:00:00:01 192.0.2.1 old *\n"
local d2="0 02:00:00:00:00:02 192.0.2.2 <A&B> *\n"
local existing=tg.leases(d1.."1 02:00:00:00:00:05 192.0.2.5 expired *\n",guest,now)
assert(#existing==1 and existing[1].guest)
local clients=tg.leases(d1..d2..d2,guest,now)
local u={foreach=function(_,_,_,fn) fn({node="demo"}) end,get=function(_,_,id,k)
	if id=="demo" and k=="default_node" then return "node1" end
	if id=="node1" then return k=="remarks" and "<Test>" or "nodes" end
end}
local current=tg.output(u,false)
assert(current.id=="node1" and current.label=="<Test>")
local s=update({},{clients=existing,node=current,up=true,temp=59,limit=60})
assert(#s.pending==0)
local next={clients=clients,node=tg.output(u,true),up=false,temp=60,limit=60}
s=update(s,next,60)
assert(#s.pending==4 and s.pending[1].kind=="wan" and s.pending[2].kind=="failover")
assert(s.pending[2].text:find("&lt;Test&gt;") and s.pending[4].text:find("&lt;A&amp;B&gt;"))
s=update(s,next,120)
assert(#s.pending==4 and s.up==false)
s=update(s,{},180)
assert(#s.pending==4 and s.up==false)
s=update(s,{up=true,node=current},240)
assert(#s.pending==6 and s.pending[5].text:find("3:00",1,true))
s=update(s,{temp=76,limit=60},1860)
assert(#s.pending==7)
assert(#tg.advance(s,{},next,now+1861).pending==0)
assert(#update(s,{clients=clients,up=true,node=current},1862).pending==0)
local q={enabled=true,cycle_id="A",cap_gb=20,used_gb=15.9}
local function quota(n)
	q.used_gb=n
	s=update(s,{quota=q},1900)
	return #s.pending
end
assert(quota(15.9)==0 and quota(16)==1 and quota(18)==1 and quota(19)==2 and quota(20)==2)
assert(s.pending[1].text:find("80.0%",1,true) and s.pending[2].text:find("95.0%",1,true))
q.cycle_id="B"
assert(quota(19)==3 and quota(16)==3)
q.enabled=false
assert(quota(20)==3)
q.enabled,q.cap_gb=true,0
assert(quota(20)==3)
q.cap_gb,q.warn_pct,q.crit_pct=20,70,90
assert(quota(14)==4 and quota(18)==5)
for _,kind in ipairs({"quota","critical","sms","temp","failover","wan","recovery","client","test"}) do
	local v=j.parse(tg.preview(kind,"555"))
	assert(v.chat_id=="555" and v.parse_mode=="HTML" and v.text:find("آزمایشی"))
end
assert(not pcall(tg.preview,"other","555"))
for _,cmd in ipairs({"/status","/signal","/quota","/sms","/bench","/bench_run","/switch","/help","/reboot_confirm"}) do
	local v=j.parse(tg.command(cmd,"A  <demo>&","555"))
	assert(v.text:find("&lt;demo&gt;&amp;") and v.protect_content and v.parse_mode=="HTML")
end
local msg=j.parse(tg.command("/sms",j.stringify({{sender="<A>",body="Test 123 <b>&"}}),"555"))
assert(msg.text:find("<code>123</code>",1,true) and msg.text:find("&lt;b&gt;&amp;"))
print("ALERT_TESTS_OK")
