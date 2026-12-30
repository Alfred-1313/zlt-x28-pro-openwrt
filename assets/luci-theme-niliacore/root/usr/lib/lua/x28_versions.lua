-- Official X28 ARM64 releases only. RPC callers never supply a URL, file or command.
local fs,nixio,json=require("nixio.fs"),require("nixio"),require("luci.jsonc")
local M={}
local engines={
    Xray={bin="xray",repo="XTLS/Xray-core",limit=64},
    ["sing-box"]={bin="sing-box",repo="SagerNet/sing-box",limit=112}
}
local root="/tmp/x28-core-versions"
local bin="/usr/bin/"
local worker="/usr/lib/lua/x28_versions.lua"
local stage=bin..".x28-core-update"
local archive,candidate,previous=stage.."/package",stage.."/candidate",stage.."/previous"
local function must(v,code) if not v then error(code or "invalid",0) end return v end
local function command(s) return os.execute(s.." >/dev/null 2>&1")==0 end
local function capture(s)
    local p=must(io.popen(s.." 2>/dev/null"),"io")
    local out=p:read("*a") or ""
    p:close()
    return out
end
local function tag(v)
    if type(v)~="string" or #v>48 then return nil end
    local base,suffix=v:match("^v?(%d+%.%d+%.%d+)(.*)$")
    if base and (suffix=="" or suffix:match("^%-[a-zA-Z0-9][a-zA-Z0-9%.%-]*$")) then
        return "v"..base..suffix
    end
end
local function installed(e,path)
    path=path or bin..e.bin
    if fs.lstat(path,"type")~="reg" or not fs.access(path,"x") then return nil end
    local line=capture("timeout 6 "..path.." version")
    return tag(line:match(e.bin=="xray" and "^Xray%s+(%S+)" or "^sing%-box version%s+(%S+)"))
end
local function prepare()
    if not fs.lstat(root) then fs.mkdir(root,"0700") end
    local st=fs.lstat(root)
    must(st and st.type=="dir" and st.uid==0 and fs.chmod(root,"0700"),"io")
end
local function path(key) return root.."/"..key..".json" end
local function save(key,item)
    local file=path(key)
    item.at=os.time()
    must(fs.writefile(file..".next",json.stringify(item)),"io")
    must(fs.rename(file..".next",file),"io")
end
local function get(key)
    local raw=fs.readfile(path(key))
    local s=raw and json.parse(raw) or {}
    if s.running and os.time()-(s.at or 0)>600 then
        s.running=false
        s.failure="interrupted"
    end
    return s
end
function M.busy()
    return fs.lstat(root,"type")=="dir" and fs.lstat(root,"uid")==0 and get("install").running
end
function M.status()
    prepare()
    local res={job=get("install"),versions={},catalog={}}
    for k,e in pairs(engines) do
        res.versions[k]=installed(e) or false
        res.catalog[k]=get(e.bin)
    end
    return res
end

local function download(url,file,limit,seconds)
    local code=capture("curl -q -fsL --proto '=https' --proto-redir '=https' --max-redirs 5"..
        " --connect-timeout 10 --max-time "..seconds.." --max-filesize "..limit..
        " -o "..file.." -w '%{response_code}' '"..url.."' || echo failed")
    must(code=="200",code:match("^404") and "no_release" or "fetch")
end
local function api(e,endpoint)
    local file=root.."/"..nixio.getpid()..".data"
    local ok,reason=pcall(download,"https://api.github.com/repos/"..e.repo..endpoint,file,2097152,25)
    local text=ok and fs.readfile(file)
    fs.unlink(file)
    must(ok,reason)
    local data=text and json.parse(text)
    must(type(data)=="table","fetch")
    return data
end
local function releases(e,s)
    local latest=api(e,"/releases/latest")
    local v=must(tag(latest.tag_name),"no_release")
    must(not latest.draft and not latest.prerelease,"no_release")
    s.latest=v
    s.tags={v}
    local ok,refs=pcall(api,e,"/tags?per_page=100")
    if not ok then return end
    for _,ref in ipairs(refs) do
        local t=tag(ref.name)
        if t and t~=v and not t:find("-",1,true) then
            table.insert(s.tags,t)
            if #s.tags>=10 then break end
        end
    end
end
local function resolve(e,v)
    local data=api(e,"/releases/tags/"..v)
    must(data.tag_name==v and not data.draft and type(data.assets)=="table","no_release")
    local stem="sing-box-"..v:sub(2).."-linux-arm64"
    local names=e.bin=="xray" and {"Xray-linux-arm64-v8a.zip"} or {stem.."-musl.tar.gz",stem..".tar.gz"}
    for _,name in ipairs(names) do
        for _,asset in ipairs(data.assets) do
            if asset.name==name then
                local hash=tostring(asset.digest):match("^sha256:(%x+)$")
                must(hash and #hash==64,"no_digest")
                local url="https://github.com/"..e.repo.."/releases/download/"..v.."/"..name
                must(asset.browser_download_url==url and asset.state=="uploaded","no_release")
                must(type(asset.size)=="number" and asset.size>0 and asset.size<=64*1048576,"space")
                return url,hash:lower(),asset.size,name
            end
        end
    end
    error("no_asset",0)
end

-- Only inspect PassWall2 processes. Never return their arguments to the client.
local function running(checkBinary)
    local map={}
    for pid in capture("/bin/busybox pidof xray sing-box"):gmatch("%d+") do
        local argv=fs.readfile("/proc/"..pid.."/cmdline") or ""
        local name=argv:match("^/tmp/etc/passwall2/bin/([%w%-]+)%z")
        if name=="xray" or name=="sing-box" then
            local cfg=argv:match("%z(/tmp/etc/passwall2/[%w%._/%-]+%.json)%z")
            must(cfg and not cfg:find("..",1,true),"config")
            if checkBinary then
                -- A stale process with the old executable can still have the same argv.
                local live,file=fs.stat("/proc/"..pid.."/exe"),fs.stat(bin..name)
                must(live and file and live.dev==file.dev and live.ino==file.ino,"restart")
            end
            map[cfg]=name
        end
    end
    return map
end
local function validate(e)
    local before=running()
    local active=false
    for cfg,name in pairs(before) do
        if name==e.bin then
            must(fs.stat(cfg,"type")=="reg","config")
            local test=name=="xray" and " run -test -config " or " check -c "
            must(command("timeout 25 "..candidate..test..cfg),"config")
            active=true
        end
    end
    return active,before
end
local function restart(before)
    if not command("timeout 90 /etc/init.d/passwall2 restart") then return false end
    local stable=0
    for _=1,35 do
        nixio.nanosleep(1)
        local healthy,current=pcall(running,true)
        if healthy then
            for cfg,name in pairs(before) do
                if current[cfg]~=name then healthy=false end
            end
        end
        stable=healthy and stable+1 or 0
        if stable>=4 then return true end
    end
    return false
end
local function space(e,size)
    local mem=tonumber((fs.readfile("/proc/meminfo") or ""):match("MemAvailable:%s*(%d+)"))
    must(mem and mem>98304,"memory")
    local disk=must(fs.statvfs(bin),"space")
    must(disk.bavail*disk.frsize>size+(e.limit+16)*1048576,"space")
end

local function install(e,s)
    local target=bin..e.bin
    must(nixio.uname().machine=="aarch64","arch")
    must(installed(e)==s.from and s.target~=s.from,"conflict")
    local url,hash,size,name=resolve(e,s.target)
    space(e,size)
    must(fs.mkdir(stage,"0700"),"interrupted")
    local swapped,active,before=false,false,nil
    local function step(value)
        s.step=value
        save("install",s)
    end
    local ok,err=pcall(function()
        -- A same-filesystem link keeps the old executable alive through atomic rename.
        must(fs.link(target,previous),"backup")
        space(e,size)
        step("download")
        download(url,archive,size,240)
        step("verify")
        must(fs.stat(archive,"size")==size and capture("sha256sum "..archive):match("^%x+")==hash,"checksum")
        local unpack=e.bin=="xray" and ("unzip -p "..archive.." xray")
            or ("tar -xzOf "..archive.." "..name:sub(1,-8).."/sing-box")
        -- Keep both large files off the RAM-backed /tmp partition.
        must(os.execute("timeout 90 "..unpack.." >"..candidate.." 2>/dev/null")==0,"extract")
        fs.unlink(archive)
        must(fs.stat(candidate,"size")<=e.limit*1048576 and fs.chmod(candidate,"0755"),"extract")
        must(installed(e,candidate)==s.target,"wrong_version")
        step("validate")
        active,before=validate(e)
        must(installed(e)==s.from and fs.stat(previous,"ino")==fs.stat(target,"ino"),"conflict")
        step("replace")
        must(fs.rename(candidate,target),"io")
        swapped=true
        must(installed(e)==s.target,"wrong_version")
        if active then
            step("restart")
            must(restart(before),"restart")
        end
    end)
    if not ok and swapped then
        local restored=fs.rename(previous,target)
        if not restored then error("recovery",0) end
        local pass,healthy=pcall(function()
            return installed(e)==s.from and (not active or restart(before))
        end)
        err=pass and healthy and "rolled_back" or "recovery"
    end
    fs.unlink(previous)
    fs.unlink(candidate)
    fs.unlink(archive)
    fs.rmdir(stage)
    must(ok,err)
    s.restarted=active
end

local function work(key)
    local state=get(key)
    local e=must(engines[state.core])
    must(state.running and state.step=="queued" and (key=="install" or key==e.bin))
    state.step="resolve"
    save(key,state)
    local ok,err=pcall(function()
        if key=="install" then
            must(tag(state.target)==state.target and tag(state.from)==state.from)
            install(e,state)
        else releases(e,state) end
    end)
    state.running=false
    state.step=ok and "done" or "failed"
    if not ok then state.failure=tostring(err):match("^[a-z_]+$") or "internal" end
    save(key,state)
end
function M.start(q)
    prepare()
    local e=must(engines[q.core])
    local s={running=true,step="queued",core=q.core}
    local key=e.bin
    if q.op=="install_version" then
        key="install"
        must(q.confirmed==true)
        s.target=must(tag(q.target),"version")
        s.from=must(installed(e),"missing")
        must(q.from==s.from,"conflict")
        must(s.target~=s.from,"same_version")
    else
        must(q.op=="releases")
        local cache=get(key)
        if cache.running or (cache.latest and os.time()-cache.at<300 and not q.refresh) then return cache end
    end
    must(not get(key).running,"running")
    save(key,s)
    -- Only fixed internal words reach the shell, never the requested version.
    if os.execute("umask 077; /usr/bin/lua "..worker.." "..key.." </dev/null >/dev/null 2>&1 &")~=0 then
        s.running=false
        s.failure="io"
        save(key,s)
        error("io",0)
    end
    return s
end
if arg and arg[0]==worker then
    local key=arg[1]
    must(key=="install" or key=="sing-box" or key=="xray")
    work(key)
end
return M
