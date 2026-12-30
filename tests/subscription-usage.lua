-- Run under Lua 5.1 with synthetic providers. No network access or UCI writes.
local disk,providers={},{}
local now=1800000000
local tokens=0
local fs={
    lstat=function(p,k)
        if disk[p] then
            local st={type="dir",uid=0,mtime=now}
            if k then return st[k] end
            return st
        end
    end,
    chmod=function() return true end,
    mkdir=function(path) disk[path]="dir";return true end,
    readfile=function(path) return disk[path] end,
    writefile=function(path,data) disk[path]=data;return true end,
    rename=function(a,b) disk[b]=disk[a];disk[a]=nil;return true end
}
local function copy(a) local b={};for k,v in pairs(a) do b[k]=v end;return b end
local modules={
    ["nixio.fs"]=fs,
    nixio={getpid=function() return 7 end,bin={crc32=function(s) return s:byte(-1) end}},
    ["luci.jsonc"]={stringify=copy,parse=copy},
    uci={cursor=function() return {get_all=function(_,_,k) return providers[k] end} end}
}
local env={arg={},require=function(name) return assert(modules[name]) end,
    os={time=function() return now end,execute=function(cmd)
        assert(not cmd:find("example.invalid",1,true));tokens=tokens+1;return 0
    end}}
local mod=setfenv(assert(loadfile("assets/luci-theme-niliacore/root/usr/lib/lua/x28_pw2.lua")),setmetatable(env,{__index=_G}))()
local function add(k)
    providers[k]={[".name"]=k,[".type"]="subscribe_list",url="https://example.invalid/"..k}
    return providers[k]
end
local first,second=add("s1"),add("s2")
local h="HTTP/2 200\r\nSuBsCrIpTiOn-UsErInFo: upload=5; Download = 45; total=100; expire=1900000000\r\n"
mod.recordUsage(first,h)
mod.recordUsage(second,"subscription-userinfo: download=1234567890123; upload=0; expire=0; total=0")
local a=mod.usage({id="s1"})
local b=mod.usage({id="s2"})
assert(a.used==50 and a.total==100 and a.expire==1900000000)
assert(b.used==1234567890123 and b.total==0 and b.expire==0)
assert(not a.url and not b.url and tokens==0)
mod.recordUsage(first,nil)
a=mod.usage({id="s1"})
assert(a.used==50 and a.problem=="offline" and a.at==now)
assert(not mod.usageCounters(h.."HTTP/2 200\r\nX-Ignore: yes\r\n"))
assert(not mod.usageCounters("Subscription-Userinfo: upload=1; download=-1; total=200"))
assert(not mod.usageCounters("Subscription-Userinfo: upload=0; download=99999999999999999999999"))
assert(not mod.usageCounters("Content-Type: application/json"))
assert(mod.usageCounters("Subscription-userinfo: expire=1900000000000").expire==1900000000)
assert(mod.usageCounters("Subscription-userinfo: expire=0").expire==0)
assert(mod.usageCounters("Subscription-userinfo: total=10").used==nil)
assert(mod.usageCounters("Subscription-userinfo: download=0; upload=0").used==0)
assert(mod.usageCounters(h.."HTTP/2 200\r\nSubscription-Userinfo: download=4;upload=6").used==10)
mod.recordUsage(first,"HTTP/2 200\r\n")
assert(mod.usage({id="s1"}).problem=="missing")
first.url="https://example.invalid/a"
assert(mod.usage({id="s1",poll=true}).used==nil)
first.hwid="1"
assert(not mod.usage({id="s1"}).manual and tokens==0)
first.hwid="0"
first.access_mode="proxy"
assert(not mod.usage({id="s1"}).manual and tokens==0)
first.access_mode=nil
assert(not pcall(mod.usage,{id="bad;id"}))
assert(mod.usage({id="s1"}).running and tokens==1)
assert(mod.usage({id="s1",force=true}).running and tokens==1)
assert(mod.usage({id="s2"}).used==1234567890123)
print("Independent usage, expiry, stale data, redirects, missing headers, link change, protected modes and single-flight reads OK")
