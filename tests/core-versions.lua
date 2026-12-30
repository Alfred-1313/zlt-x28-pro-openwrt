-- Lua 5.1. All I/O is virtual. Never execute a command or download a binary.
local chunk="assets/luci-theme-niliacore/root/usr/lib/lua/x28_versions.lua"
local worker="/usr/lib/lua/x28_versions.lua"
local stage="/usr/bin/.x28-core-update"
local config="/tmp/etc/passwall2/acl/acl_default.json"
local digest=string.rep("a",64)
local function scenario(core,fault)
    local x=core=="Xray"
    local name=x and "xray" or "sing-box"
    local from,to=x and "v26.12.22" or "v1.14.12",x and "v26.11.9" or "v1.14.11"
    local target="/usr/bin/"..name
    local asset=x and "Xray-linux-arm64-v8a.zip" or "sing-box-1.14.11-linux-arm64-musl.tar.gz"
    local repo=x and "XTLS/Xray-core" or "SagerNet/sing-box"
    local url="https://github.com/"..repo.."/releases/download/"..to.."/"..asset
    local file={name=asset,browser_download_url=url,state="uploaded",size=100,digest="sha256:"..digest}
    if fault=="no_digest" then file.digest=nil end
    if fault=="no_release" then file.browser_download_url="https://invalid.example/" end
    local disk={[target]=from,[config]="config",["/proc/meminfo"]="MemAvailable: 235000 kB",
        ["/proc/123/cmdline"]="/tmp/etc/passwall2/bin/"..name.."\0run\0-c\0"..config.."\0"}
    local calls,swaps=0,0
    local function stat(path,k)
        if path=="/proc/123/exe" then path=target end
        if not disk[path] then return end
        local st={dev=1,type=disk[path]=="dir" and "dir" or "reg",uid=0,size=100,ino=disk[path]}
        if k then return st[k] end
        return st
    end
    local function yes() return true end
    local function del(p) disk[p]=nil return true end
    local fs={stat=stat,lstat=stat,chmod=yes,access=yes,unlink=del,rmdir=del,
        statvfs=function() return {bavail=fault=="space" and 2 or 50000,frsize=4096} end,
        readfile=function(p) return disk[p] end,writefile=function(p,v) disk[p]=v return true end,
        mkdir=function(p) if disk[p] then return false end disk[p]="dir" return true end,
        link=function(a,b) disk[b]=disk[a] return true end,
        rename=function(a,b)
            if b==target then swaps=swaps+1 end
            disk[b]=assert(disk[a])
            return del(a)
        end}
    local function identity(t) return t end
    local modules={["nixio.fs"]=fs,["luci.jsonc"]={stringify=identity,parse=identity},
        nixio={getpid=function() return 12 end,nanosleep=yes,uname=function() return {machine="aarch64"} end}}
    local function popen(cmd)
        local v
        if cmd:match("^timeout 6 ") then
            local p=cmd:match("^timeout 6 (%S+) version")
            v=(x and "Xray " or "sing-box version ")..assert(disk[p]):sub(2).."\n"
        elseif cmd:match("^curl ") then
            local out=cmd:match(" %-o (%S+)")
            if cmd:find("api.github.com",1,true) then
                disk[out]={tag_name=to,assets={file}}
            else
                assert(cmd:find(url,1,true))
                disk[out]="compressed"
            end
            v="200"
        elseif cmd:match("^sha256sum") then v=fault=="checksum" and "bad" or digest
        elseif cmd:match("pidof") then v=fault=="inactive" and "" or "123"
        else error(cmd) end
        return {read=function() return v end,close=yes}
    end
    local function execute(cmd)
        if cmd:find("umask 077",1,true) then
            assert(cmd:find(worker.." install ",1,true) and not cmd:find(to,1,true))
        elseif cmd:match("^timeout 90 unzip") or cmd:match("^timeout 90 tar") then
            disk[stage.."/candidate"]=fault=="wrong_version" and from or to
        elseif cmd:match("^timeout 25") then
            assert(cmd:find(config,1,true))
            if fault=="config" then return 1 end
        elseif cmd:find("/etc/init.d/passwall2 restart",1,true) then
            calls=calls+1
            if fault=="recovery" or fault=="rolled_back" and calls==1 then return 1 end
        else error(cmd) end
        return 0
    end
    local function run(args)
        local env={arg=args,require=function(k) return assert(modules[k]) end,
            io={popen=popen},os={execute=execute,time=function() return 3000 end}}
        return setfenv(assert(loadfile(chunk)),setmetatable(env,{__index=_G}))()
    end
    local m=run({})
    local q={op="install_version",core=core,from=from,target=to}
    assert(not pcall(m.start,q))
    q.confirmed=true
    for _,bad in ipairs({"foo","v1.0.0;rm","v1.1.1/../test","https://example.org","$(cmd)",from}) do
        q.target=bad
        assert(not pcall(m.start,q))
    end
    q.target=to:sub(2)
    assert(m.start(q).running and m.busy())
    assert(not pcall(m.start,q))
    run({[0]=worker,"install"})
    local job=m.status().job
    local ok=not fault or fault=="inactive"
    assert(not m.busy() and job.step==(ok and "done" or "failed"),tostring(job.failure))
    if not ok then assert(job.failure==fault,tostring(job.failure).." expected "..fault) end
    assert(disk[target]==(ok and to or from))
    assert(not disk[stage] and not disk[stage.."/previous"])
    local rollback=fault=="rolled_back" or fault=="recovery"
    assert(calls==(rollback and 2 or not fault and 1 or 0))
    assert(swaps==(rollback and 2 or ok and 1 or 0))
end
for _,core in ipairs({"Xray","sing-box"}) do
    scenario(core)
    for _,fault in ipairs({"inactive","no_release","no_digest","checksum","space","wrong_version","config","rolled_back","recovery"}) do
        scenario(core,fault)
    end
end
print("Core versions: 20 isolated scenarios passed")
