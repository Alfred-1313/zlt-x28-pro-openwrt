-- Run on an OpenWrt X28 with the panel installed. Only a private test UCI
-- package is written. Cron and PassWall2 services are never reconfigured.
local fs,nixio,uci=require("nixio.fs"),require("nixio"),require("uci")
local dir="/tmp/x28-calendar-test-"..nixio.getpid()
local app="passwall2"
local file=dir.."/"..app
assert(fs.mkdir(dir,"0700"))
local ok,err=pcall(function()
    assert(fs.mkdir(dir.."/delta","0700"))
    assert(fs.writefile(file,[[
config subscribe_list 'one'
    option url 'https://example.invalid/one'
    option remark 'One'
    option update_week_mode '7'
    option update_time_mode '0:00'
config subscribe_list 'two'
    option url 'https://example.invalid/two'
    option update_week_mode '0'
    option update_time_mode '4:30'
config global 'settings'
    option enabled '1'
]]))
    local function cursor() return uci.cursor(dir,dir.."/delta") end
    local cron,loop="",false
    local fakeFs=setmetatable({
        readfile=function(p)
            if p=="/etc/crontabs/root" then return cron end
            if p=="/proc/123/cmdline" then return loop and "sh\0/usr/share/passwall2/tasks.sh\0" or "" end
            return fs.readfile(p)
        end,
        dir=function() return string.gmatch("123","%d+") end
    },{__index=fs})
    local env={os=setmetatable({execute=function(cmd)
        assert(cmd:find("pidof crond",1,true));return 0
    end},{__index=os}),require=function(k)
        if k=="nixio.fs" then return fakeFs end
        return require(k)
    end}
    local chunk=assert(loadfile(arg[1] or "/usr/lib/lua/x28_pw2.lua"))
    local m=setfenv(chunk,setmetatable(env,{__index=_G}))()
    local function row(k) return cursor():get_all(app,k) end
    local function save(q) q.op="schedule";m.write(cursor(),q,dir) end
    local function applied(q) return m.scheduleApplied(cursor(),q) end
    local q={id="one",mode="0",boot=true,time="08:20"}
    save(q)
    assert(row("one").update_week_mode=="0" and row("one").update_time_mode=="8:20")
    assert(row("one").boot_update=="1" and row("two").update_time_mode=="4:30")
    assert(not applied(q))
    cron="20 8 * * 0 setsid lua /usr/share/passwall2/subscribe.lua start one cron >/dev/null"
    assert(applied(q))
    q={id="all",mode="7",time="23:59",boot=false}
    save(q)
    cron="59 23 * * * lua /usr/share/passwall2/subscribe.lua start two,one cron > /dev/null"
    assert(applied(q) and row("two").update_time_mode=="23:59")
    cron=cron.."\n"..cron
    assert(not applied(q))
    q={id="all",mode="8",hours=24,boot=true}
    save(q)
    cron=""
    assert(not applied(q))
    loop=true
    assert(applied(q) and row("one").update_interval_mode=="24" and not row("two").update_time_mode)
    q={id="one",mode="",boot=false}
    save(q)
    assert(applied(q) and not row("one").update_week_mode and not row("one").update_interval_mode)
    assert(row("two").update_week_mode=="8" and row("two").boot_update=="1")
    assert(row("one").url=="https://example.invalid/one" and row("settings").enabled=="1")
    local original=fs.readfile(file)
    for _,bad in ipairs({
        {id="all",mode="7",time="24:00",boot=false},
        {id="one",mode="0",time="00:60",boot=false},
        {id="two",mode="8",hours=0,boot=true},
        {id="all",mode="8",hours=25,boot=true},
        {id="one",mode="8",hours=1.5,boot=false},
        {id="all",mode="9",boot=false},
        {id="settings",mode="",boot=true},
        {id="unknown",mode="",boot=true},
        {id="one",mode="",boot="false"}
    }) do
        assert(not pcall(save,bad))
        assert(fs.readfile(file)==original)
    end
end)
fs.unlink(file)
fs.unlink(dir.."/delta/"..app)
fs.rmdir(dir.."/delta")
fs.rmdir(dir)
assert(ok,err)
print("Weekly, daily, loop, off, boot, group schedules, cron checks and rejected writes OK")
