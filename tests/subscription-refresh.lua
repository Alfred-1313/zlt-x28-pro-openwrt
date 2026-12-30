-- Run on OpenWrt with the panel installed. This is a separate Lua process:
-- private UCI, local files, isolated job directory, intercepted service calls.
local fs,nixio=require("nixio.fs"),require("nixio")
local api=require("luci.passwall2.api")
local uci=require("uci")
local dir="/tmp/x28-refresh-test-"..nixio.getpid()
local app="passwall2"
local parser=assert(fs.readfile(arg[1] or "/usr/share/passwall2/subscribe.lua"))
local manager=assert(fs.readfile(arg[2] or "/usr/lib/lua/x28_pw2.lua"))
local baseline=arg[3]=="baseline"
assert(parser:find("X28_REFRESH_1",1,true) or (baseline and parser:find("X28_USAGE_1",1,true)))
assert(fs.mkdir(dir,"0700"))
local function test()
    assert(fs.mkdir(dir.."/delta","0700"))
    assert(fs.writefile(dir.."/"..app,""))
    local c=uci.cursor(dir,dir.."/delta")
    local function section(t,k,fields)
        assert(c:set(app,k,t))
        for field,v in pairs(fields) do assert(c:set(app,k,field,v)) end
        return k
    end
    local function sub(id)
        section("subscribe_list",id,{remark=id,url=dir.."/"..id,vless_type="global",filter_keyword_mode="0"})
    end
    section("global","main",{enabled="1",node="route"})
    section("global_subscribe","defaults",{x28_core="Xray",vless_type="xray"})
    section("nodes","route",{protocol="_shunt",remarks="Test",type="Xray",direct="_direct",deny="_blackhole"})
    section("nodes","manual",{protocol="vless",remarks="Local",type="Xray",address="manual.example",port="443",add_mode="1"})
    sub("alpha");sub("beta")
    assert(c:commit(app))
    local restarts,commits=0,0
    -- Replace the entire subscription API's configuration surface before
    -- evaluating any upstream code. Never use the system's UCI commit path.
    api.uci={
        section=function(_,pkg,t,k,fields) assert(pkg==app);return section(t,k,fields) end,
        revert=function(_,pkg) assert(pkg==app) end
    }
    api.uci_get_c=function(k,f)
        if f then return c:get(app,k,f) end
        return c:get_all(app,k)
    end
    api.uci_foreach_c=function(t,fn) return c:foreach(app,t,fn) end
    api.uci_del_c=function(k,f) if f then return c:delete(app,k,f) end;return c:delete(app,k) end
    api.uci_set_c=function(k,f,v)
        if v=="" or (type(v)=="table" and #v==0) then return c:delete(app,k,f) end
        return assert(c:set(app,k,f,v))
    end
    api.uci_save_c=function(commit,apply)
        assert(commit and not apply)
        commits=commits+1
        assert(c:commit(app))
    end
    api.LOCK_PREFIX=dir.."/test"
    api.log=function() end
    api.curl_auto=function()return 22,"404" end
    api.curl_proxy,api.curl_direct=api.curl_auto,api.curl_auto
    local sys=require("luci.sys")
    local originalCall=sys.call
    sys.call=function(cmd)
        if cmd:find("/etc/init.d/",1,true) then restarts=restarts+1;return 0 end
        return originalCall(cmd)
    end
    local dash=true
    local getenv=os.getenv
    os.getenv=function(k)
        if k=="X28_DASH_JOB" then return dash and "1" or nil end
        return getenv(k)
    end
    parser=parser:gsub("^#![^\n]*\n",""):gsub("/tmp/x28%-pw2%-job",dir)
    manager=manager:gsub("/tmp/x28%-pw2%-job",dir)
    local m=assert(loadstring(manager,"@refresh-manager"))()
    package.loaded.x28_pw2=m
    local function refresh(id,expected)
        fs.unlink(dir.."/done")
        arg={"start",id,dash and "manual" or "cron"}
        assert(loadstring(parser,"@refresh-parser"))()
        if dash then
            local result=fs.readfile(dir.."/done")
            assert(result==expected,"Expected "..expected..", got "..tostring(result))
        end
        assert(c:get(app,"main","node")=="route" and c:get(app,"route","direct")=="_direct" and
            c:get(app,"route","deny")=="_blackhole" and c:get(app,"manual","add_mode")=="1")
    end
    local function feed(id,rows)
        local links={}
        for _,tag in ipairs(rows) do
            local name,port=tag:match("^(%a+):(%d+)$")
            links[#links+1]="vless://00000000-0000-4000-8000-000000000001@"..name..".example:"..port.."?security=tls&type=tcp#"..name
        end
        assert(fs.writefile(dir.."/"..id,nixio.bin.b64encode(table.concat(links,"\n"))))
    end
    local function find(tag)
        local result
        c:foreach(app,"nodes",function(n) if n.remarks==tag then result=n end end)
        return result and result[".name"],result
    end
    feed("alpha",{"one:443","two:443"})
    feed("beta",{"three:443"})
    refresh("all","complete")
    local a,b,h=find("one"),find("two"),find("three")
    assert(a and b and h)
    assert(c:set(app,"route","default_node",a))
    assert(c:commit(app))
    restarts,commits=0,0
    refresh("alpha",baseline and "complete" or "unchanged")
    if baseline then
        assert(restarts==1)
        print("Reproduced: identical manual refresh requested a service restart")
        return
    end
    assert(find("one")==a and find("two")==b and commits==0)
    feed("alpha",{"two:443","one:443"})
    refresh("all","unchanged")
    assert(find("one")==a and find("two")==b and find("three")==h)
    feed("alpha",{"one:443","four:443"})
    refresh("alpha","complete")
    assert(not find("two") and find("one")==a and find("four") and find("three")==h)
    assert(c:get(app,"route","default_node")==a and not fs.access(dir.."/pending"))
    fs.unlink(dir.."/beta")
    refresh("beta","failed")
    feed("alpha",{"one:2443","four:443"})
    refresh("all","partial")
    local changed,node=find("one")
    assert(changed and node.port=="2443" and c:get(app,"route","default_node")==changed)
    assert(find("three")==h and restarts==0)
    if m.runtime().Xray or m.runtime()["sing-box"] then assert(m.summary(c).refreshPending) end
    feed("alpha",{"four:443"})
    refresh("alpha","complete")
    assert(not find("one") and c:get(app,"route","default_node")==find("four"))
    local kept=find("four")
    feed("alpha",{"four:443","four:443"})
    refresh("alpha","complete")
    feed("alpha",{"four:443"})
    refresh("alpha","complete")
    assert(find("four")==kept and c:get(app,"route","default_node")==kept)
    assert(fs.writefile(dir.."/pending","0:1"))
    assert(not m.summary(c).refreshPending)
    assert(restarts==0)
    print("Manual refresh: unchanged/reordered/changed/removed, one/all, partial failure, stable IDs, routing and no restart OK")
    dash=false
    feed("alpha",{"four:443","five:443"})
    refresh("alpha")
    assert(find("five") and restarts==1)
    print("Native scheduled update behavior preserved")
end
local ok,e=pcall(test)
for _,p in ipairs({"delta/passwall2","passwall2","test_sub_rule.lock","alpha","beta","pending","done"}) do fs.unlink(dir.."/"..p) end
fs.rmdir(dir.."/delta");fs.rmdir(dir)
if not ok then error(e) end
