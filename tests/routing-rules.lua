-- Run from the repository root with Lua 5.1. No router or real UCI files are used.
-- Exercise the production mutation and its post-commit verification on a tiny cursor.
local file=assert(io.open("assets/luci-theme-niliacore/root/usr/bin/x28-routing","rb"))
local source=file:read("*a"):gsub("^#![^\n]*\n","")
file:close()
local rows={
    {[".type"]="global",[".name"]="main",node="route",enabled="1"},
    {[".type"]="nodes",[".name"]="a",protocol="vless"},
    {[".type"]="nodes",[".name"]="b",protocol="vmess"},
    {[".type"]="nodes",[".name"]="route",protocol="_shunt",type="Xray",shunt_group="test",default_node="a"},
    {[".type"]="nodes",[".name"]="other",protocol="_shunt",type="sing-box",shunt_group="other",default_node="a"}
}
local cursor,changes={},0
local function find(name)
    for i,row in ipairs(rows) do if row[".name"]==name then return row,i end end
end
function cursor:foreach(package,kind,fn)
    assert(package=="passwall2" and not kind)
    for _,row in ipairs(rows) do fn(row) end
end
function cursor:get(package,id,key)
    assert(package=="passwall2")
    local row=find(id)
    if row then return row[key or ".type"] end
end
function cursor:set(package,id,key,value)
    assert(package=="passwall2")
    changes=changes+1
    if value then find(id)[key]=value
    else assert(not find(id));rows[#rows+1]={[".name"]=id,[".type"]=key} end
    return true
end
function cursor:delete(package,id,key)
    assert(package=="passwall2")
    changes=changes+1
    local row,i=find(id)
    if key then row[key]=nil else table.remove(rows,i) end
    return true
end
function cursor:commit(package)
    assert(package=="passwall2")
    changes=changes+1
    return true
end
local stubs={
    ["luci.jsonc"]={},uci={cursor=function() return cursor end},["nixio.fs"]={},
    x28_pw2={describe=function(row) return {id=row[".name"]} end}
}
local function compile(text)
    local fn=assert(loadstring(text))
    setfenv(fn,setmetatable({require=function(name) return assert(stubs[name],name) end},{__index=_G}))
    return fn
end
compile(source)
local prefix=assert(source:match("^(.-)local function main%(%)"))
local mutate=compile(prefix.."return mutation")()
local function rule(id,out,domain,ip)
    return {id=id,out=out,remarks=id,domain_list=domain or "",ip_list=ip or "",
        network="tcp,udp",port="",inbound="",protocol="",source=""}
end
local function save(node,rules)
    mutate(cursor,{id="route",fallback=node,rules=rules})
    assert(find("main").node=="route" and find("route").default_node==node)
    assert(find("other").default_node=="a")
end
local direct,block="rb_000000000001","rb_000000000002"
local a=rule(direct,"_direct","domain:example.org")
local b=rule(block,"_blackhole","domain:ads.example")
for _,node in ipairs({"a","b","a"}) do
    save(node,{a,b})
    assert(find("route")[direct]=="_direct" and find("route")[block]=="_blackhole")
end
for _,case in ipairs({
    {"domain:ir","domain:site.ir"}, {"geosite:ir","geosite:ir"},
    {"domain:EXAMPLE.org","example.org"}, {"","", "geoip:ir","geoip:ir"},
    {"","", "192.0.2.5","192.0.2.5"}, {"","", "2001:db8::/32","2001:db8::/32"}
}) do
    local first=rule(direct,"_direct",case[1],case[3])
    local second=rule(block,"_blackhole",case[2],case[4])
    for _=1,2 do
        local before=changes
        local ok,why=pcall(save,"b",{first,second})
        assert(not ok and why=="route_conflict" and before==changes,"conflict must fail before writing")
        first.out,second.out=second.out,first.out
    end
end
save("b",{a})
assert(not find(block) and not find("route")[block] and find("route")[direct]=="_direct")
save("a",{})
assert(not find(direct) and not find("route")[direct])
save("b",{})
assert(#rows==5)
print("Lua routing: repeated node changes, 2/1/0 rules, conflicts in both directions and no writes on rejection passed")
