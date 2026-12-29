-- Private writes arrive through rpcd stdin. Never return imported credentials or URLs.
local M={}
local fs, nixio, json=require("nixio.fs"),require("nixio"),require("luci.jsonc")
local app="passwall2"
local script="/usr/share/passwall2/subscribe.lua"
local jobs="/tmp/x28-pw2-job"
local types={"ss_type","vmess_type","vless_type","hysteria2_type","trojan_type","other_type"}
local names={Xray="xray",["sing-box"]="sing-box"}
local function need(v,msg) if not v then error(msg or "invalid",0) end return v end
local function safe(v,n)
    return type(v)=="string" and #v<=n and v:match("%S") and not v:find("[%c<>]")
end
local function id(v) return type(v)=="string" and v:match("^[A-Za-z0-9_]+$") and #v<=64 end
local function available(core)
    return names[core] and fs.access("/usr/bin/"..names[core],"x") and true or false
end
local function hasguard()
    local f=io.open(script,"r")
    if not f then return false end
    local tagged=f:read("*a"):find("X28_SINGLE_CORE_1",1,true)
    f:close()
    return tagged~=nil
end
local function unsupported(n,core)
    local proto=n.protocol or ""
    if proto=="_urltest" and core=="Xray" then return end
    if proto=="_balancing" and core=="sing-box" then return "balancing" end
    if proto=="_shunt" then
        if core=="Xray" and n.invert=="1" then return "invert" end
        return
    end
    if proto:sub(1,1)=="_" then return end
    local t=n.transport or "tcp"
    if core=="sing-box" and (t=="xhttp" or t=="splithttp" or t=="mkcp" or t=="kcp") then return t end
    if n.type==core then return end
    if not names[n.type] then return n.type or "type" end
    if not ({vless=true,vmess=true,trojan=true,shadowsocks=true})[proto] then return proto end
    if t~="tcp" and t~="raw" and t~="ws" and t~="grpc" then return t end
    if (n.plugin and n.plugin~="" and n.plugin~="none") or n.shadowtls=="1" or n.mux=="1" or n.singbox_mux=="1" then return "plugin" end
    if core=="sing-box" and n.tcp_guise and n.tcp_guise~="none" and n.tcp_guise~="" then return "tcp_guise" end
    if core=="sing-box" and n.protocol=="vless" and n.encryption and n.encryption~="" and n.encryption~="none" then return "encryption" end
end
local function issues(c,core)
    local blocked,virtual,used={},{},{}
    local function has_active(s,needle)
        for line in tostring(s or ""):gmatch("[^\r\n]+") do
            if not line:match("^%s*#") and line:find(needle,1,true) then return true end
        end
        return false
    end
    c:foreach(app,"nodes",function(n)
        local reason=unsupported(n,core)
        if reason then blocked[#blocked+1]={name=n.remarks or n[".name"],reason=reason} end
        if (n.protocol or ""):sub(1,1)=="_" and n.protocol~="_shunt" and n.type~=core and
           not (core=="Xray" and n.protocol=="_urltest") then
            virtual[n[".name"]]=n
        end
    end)
    c:foreach(app,nil,function(n)
        for key,v in pairs(n) do
            if key:sub(1,1)~="." then
                if type(v)=="string" then used[v]=true
                elseif type(v)=="table" then for _,s in ipairs(v) do used[s]=true end end
            end
        end
        if n[".type"]=="shunt_rules" and core=="Xray" and
           (n.invert=="1" or has_active(n.domain_list,"rule-set:") or has_active(n.ip_list,"rule-set:")) then
            blocked[#blocked+1]={name=n.remarks or n[".name"],reason="rule-set"}
        end
    end)
    for k,n in pairs(virtual) do
        if used[k] then blocked[#blocked+1]={name=n.remarks or k,reason=n.protocol} end
    end
    return blocked
end
local function task()
    local v=fs.readfile(jobs.."/state")
    if v and v:match("^%w+$") then
        if v=="running" and os.time()-(fs.stat(jobs.."/state","mtime") or 0)>900 then return "timeout" end
        return v
    end
    return "idle"
end
-- Inspect only the process serving the default PassWall2 ACL. A test process,
-- a SOCKS listener, or a different application using Xray is not this route.
function M.runtime()
    local live={Xray=false,["sing-box"]=false}
    local p=need(io.popen("/bin/busybox pidof xray sing-box 2>/dev/null"),"io")
    local ids=p:read("*a") or ""
    p:close()
    for pid in ids:gmatch("%d+") do
        local args=fs.readfile("/proc/"..pid.."/cmdline") or ""
        if args:find("\0/tmp/etc/passwall2/acl/acl_default.json\0",1,true) then
            for name,bin in pairs(names) do
                if args:find("/tmp/etc/passwall2/bin/"..bin.."\0",1,true)==1 then live[name]=true end
            end
        end
    end
    return live
end

-- Fixed paths only. Cut incomplete first lines and encode bytes before JSON:
-- a log can contain a truncated UTF-8 sequence or non-text data.
function M.journal(q)
    local paths={core="/tmp/etc/passwall2/acl/acl_default.log",service="/tmp/log/passwall2.log"}
    local path=need(paths[q.source],"invalid")
    local st=fs.lstat(path)
    if not st then return {data="",missing=true} end
    need(st.type=="reg","io")
    local file=need(io.open(path,"rb"),"io")
    local size=file:seek("end") or 0
    local start=math.max(0,size-16384)
    file:seek("set",start)
    local text=file:read(16384) or ""
    file:close()
    if start>0 then text=text:gsub("^[^\n]*\n","",1) end
    -- Keep credentials embedded in share links and subscription URLs out of the viewer.
    text=text:gsub("[%w+%.%-]+://[^%s]+","[URL]")
    return {data=nixio.bin.b64encode(text),missing=false}
end

local levels={debug=true,info=true,warn=true,error=true}
local function logging(c,q)
    need(levels[q.level] and type(q.enabled)=="boolean","invalid")
    local section
    c:foreach(app,"global",function(g) section=section or g[".name"] end)
    need(section,"config")
    need(c:set(app,section,"loglevel",q.level),"write")
    need(c:set(app,section,"log_node",q.enabled and "1" or "0"),"write")
end

function M.summary(c)
    local x={cores={},subs={},core="",job=task(),guard=hasguard()}
    c:foreach(app,"global",function(g)
        x.logging=x.logging or {level=levels[g.loglevel] and g.loglevel or "warn",enabled=g.log_node=="1"}
    end)
    c:foreach(app,"global_subscribe",function(g) x.core=g.x28_core or "" end)
    for _,k in ipairs({"Xray","sing-box"}) do
        if available(k) then x.cores[#x.cores+1]={name=k,blocked=issues(c,k)} end
    end
    local groups={}
    c:foreach(app,"nodes",function(n)
        if n.group and n.add_mode=="2" then groups[n.group]=(groups[n.group] or 0)+1 end
    end)
    c:foreach(app,"subscribe_list",function(s)
        if id(s[".name"]) then
            local name=s.remark or s[".name"]
            x.subs[#x.subs+1]={id=s[".name"],name=name,count=groups[name] or 0,
              auto=s.update_week_mode or "", expires=s.expired_date or "", traffic=s.rem_traffic or ""}
        end
    end)
    return x
end
local function coreNow(c)
    local k
    c:foreach(app,"global_subscribe",function(g) k=g.x28_core end)
    return k
end
local function runcheck(c,core,dir,only)
    local saved=arg
    local rejected
    local old_no_run=NO_RUN
    NO_RUN=true
    arg={}
    local ok,code=pcall(function()
        local util=require("luci.passwall2.util_"..names[core])
        local obs,ids={},{}
        c:foreach(app,"nodes",function(n)
            if (not only or n[".name"]==only) and (n.protocol or ""):sub(1,1)~="_" then
                need(n.type==core,"mixed")
                local out=util.gen_outbound("pw2check",n,"node"..tostring(#obs+1))
                need(type(out)=="table","compatibility")
                for k in pairs(out) do if k:sub(1,1)=="_" then out[k]=nil end end
                obs[#obs+1]=out
                ids[#obs]=n[".name"]
            end
        end)
        if #obs==0 then return true end
        local path=dir.."/verify.json"
        local f=assert(io.open(path,"wb"))
        f:write(json.stringify({outbounds=obs}));f:close()
        local cmd=core=="Xray" and "/usr/bin/xray run -test -config " or "/usr/bin/sing-box check -c "
        -- Keep native diagnostics private. Return only the saved node ID, if identified.
        local rc=os.execute("timeout 9 "..cmd..path.." >"..dir.."/verify.log 2>&1")
        if rc~=0 then
            local diagnostic=fs.readfile(dir.."/verify.log") or ""
            local index=diagnostic:match("failed to build outbound config with tag[^%w]*node(%d+)")
            if index then rejected=ids[tonumber(index)] end
        end
        fs.unlink(path)
        return rc==0
    end)
    arg=saved
    NO_RUN=old_no_run
    fs.unlink(dir.."/verify.log")
    fs.unlink(dir.."/verify.json")
    if rejected then error({error="compatibility",node=rejected},0) end
    need(ok and code,"compatibility")
end
local function migrate(c,q,dir)
    local core=q.core
    need(available(core),"core")
    need(hasguard(),"guard")
    need(#issues(c,core)==0,"incompatible")
    local found=false
    local rows={}
    c:foreach(app,nil,function(n) rows[#rows+1]=n end)
    for _,n in ipairs(rows) do
        local i=n[".name"]
        if n[".type"]=="global_subscribe" then
            found=true
            need(c:set(app,i,"x28_core",core),"write")
            for _,k in ipairs(types) do need(c:set(app,i,k,names[core]),"write") end
        elseif n[".type"]=="subscribe_list" then
            for _,k in ipairs(types) do need(c:set(app,i,k,"global"),"write") end
        elseif n[".type"]=="nodes" then
            if n.protocol=="_shunt" then
                need(c:set(app,i,"type",core),"write")
            elseif core=="Xray" and n.protocol=="_urltest" then
                -- Keep automatic selection latency-based, including explicit members.
                if n.node_add_mode~="batch" then
                    need(type(n.urltest_node)=="table" and #n.urltest_node>0,"incompatible")
                    need(c:set(app,i,"balancing_node",n.urltest_node),"write")
                end
                need(c:set(app,i,"balancingStrategy","leastPing"),"write")
                if n.urltest_interval then need(c:set(app,i,"probeInterval",n.urltest_interval),"write") end
                if n.urltest_url and n.urltest_url~="" then
                    need(c:set(app,i,"useCustomProbeUrl","1"),"write")
                    need(c:set(app,i,"probeUrl",n.urltest_url),"write")
                end
                need(c:set(app,i,"protocol","_balancing"),"write")
                need(c:set(app,i,"type",core),"write")
            elseif (n.protocol or ""):sub(1,1)~="_" and n.type~=core then
                local t=n.transport or "tcp"
                if t=="tcp" or t=="raw" then need(c:set(app,i,"transport",core=="Xray" and "raw" or "tcp"),"write") end
                need(c:set(app,i,"type",core),"write")
            end
        end
    end
    need(found,"config")
    -- Validate the actual transport and encryption with the installed core.
    runcheck(c,core,dir)
end
local function uid(c)
    local f=assert(io.open("/dev/urandom","rb"))
    local s=f:read(6);f:close()
    local k="pw"..s:gsub(".",function(ch)return string.format("%02x",ch:byte())end)
    need(not c:get(app,k),"id")
    return k
end
local function create(c,kind,values)
    local k=uid(c)
    need(c:set(app,k,kind),"write")
    for field,v in pairs(values) do
        if v and v~="" then need(c:set(app,k,field,v),"write") end
    end
    return k
end
local function sub(c,q)
    need(safe(q.name,110) and not q.name:find("[\"'\\;|&$]"),"name")
    need(safe(q.url,4000) and q.url:match("^https?://[%w%.%-_]+") and not q.url:find("[%s\"'\\|;$`]"),"url")
    local duplicate=false
    c:foreach(app,"subscribe_list",function(s)
        if s[".name"]~=q.id and ((s.remark or ""):lower()==q.name:lower() or s.url==q.url) then duplicate=true end
    end)
    if q.id and q.id~="" then
        need(id(q.id) and c:get(app,q.id)=="subscribe_list","id")
        need(c:get(app,q.id,"remark")==q.name,"name")
        need(not duplicate,"duplicate")
        need(c:set(app,q.id,"url",q.url),"write")
        c:delete(app,q.id,"md5")
        return q.id
    end
    c:foreach(app,"nodes",function(n) if (n.group or ""):lower()==q.name:lower() then duplicate=true end end)
    need(not duplicate,"duplicate")
    local data={url=q.url,remark=q.name,allowInsecure="0",filter_keyword_mode="5",boot_update="0",hwid="0",user_agent="v2rayN/9.99"}
    for _,k in ipairs(types) do data[k]="global" end
    return create(c,"subscribe_list",data)
end
local function manual(c,q,dir)
    local k=coreNow(c) or q.core
    need(available(k),"core")
    need(safe(q.name,110) and safe(q.address,253) and q.address:match("^[%w%.:%-]+$"),"invalid")
    need(type(q.port)=="string" and q.port:match("^%d+$") and tonumber(q.port)>0 and tonumber(q.port)<65536,"port")
    need(({vmess=true,vless=true,trojan=true,shadowsocks=true})[q.protocol],"protocol")
    local node={type=k,remarks=q.name,protocol=q.protocol,address=q.address,port=q.port,
        add_mode="1",timeout="60",transport=k=="Xray" and "raw" or "tcp",tls="0"}
    if q.protocol=="vless" or q.protocol=="vmess" then
        need(safe(q.secret,36) and #q.secret==36 and q.secret:match("^%x%x%x%x%x%x%x%x%-%x%x%x%x%-%x%x%x%x%-%x%x%x%x%-%x%x%x%x%x%x%x%x%x%x%x%x$"),"uuid")
        node.uuid=q.secret
        if q.protocol=="vless" then node.encryption="none" else node.security="auto" end
    else
        need(safe(q.secret,512),"password")
        node.password=q.secret
        if q.protocol=="shadowsocks" then
            need(({["aes-128-gcm"]=1,["aes-256-gcm"]=1,["chacha20-ietf-poly1305"]=1})[q.method],"method")
            node.ss_method=q.method
        end
    end
    if q.protocol~="shadowsocks" then
        if q.tls==true then
            node.tls="1";node.tls_allowInsecure="0"
            if q.sni~="" then need(safe(q.sni,253) and q.sni:match("^[%w%.%-]+$"),"sni");node.tls_serverName=q.sni end
        end
        if q.transport=="ws" then
            need(safe(q.path,512) and q.path:sub(1,1)=="/","path")
            node.transport="ws";node.ws_path=q.path
            if q.host~="" then need(safe(q.host,255) and q.host:match("^[%w%.:%-]+$"),"host");node.ws_host=q.host end
        else need(q.transport=="tcp","transport") end
    end
    local key=create(c,"nodes",node)
    runcheck(c,k,dir,key)
    return key
end
function M.write(c,q,dir)
    need(task()~="running","running")
    local k
    if q.op=="core" or q.op=="precheck" then migrate(c,q,dir)
    elseif q.op=="logging" then logging(c,q)
    elseif q.op=="subscription" then k=sub(c,q)
    elseif q.op=="manual" then k=manual(c,q,dir)
    else error("invalid",0) end
    need(c:commit(app),"commit")
    return k
end
function M.job(c,q)
    need(hasguard(),"guard")
    need(task()~="running","running")
    local a
    if q.op=="refresh" then
        if q.id=="all" then
            local count=0
            c:foreach(app,"subscribe_list",function(n) count=count+1 end)
            need(count>0,"empty")
        else
            need(id(q.id) and c:get(app,q.id)=="subscribe_list","id")
        end
        a="start "..q.id.." manual"
    elseif q.op=="links" then
        need(type(q.links)=="string" and #q.links<45000,"size")
        local total=0
        for row in q.links:gmatch("[^\r\n]+") do
            local proto=row:match("^([%w+-]+)://.+")
            need(proto and ({vless=true,vmess=true,trojan=true,ss=true,hy2=true,hysteria2=true,tuic=true})[proto],"link")
            total=total+1
        end
        need(total>0 and total<=120,"size")
        a="add default "..tostring(total)
    else error("invalid",0) end
    if not fs.lstat(jobs) then need(fs.mkdir(jobs,"0700"),"io") end
    local st=fs.lstat(jobs)
    need(st and st.type=="dir" and st.uid==0,"io")
    need(fs.chmod(jobs,"0700"),"io")
    fs.unlink(jobs.."/done")
    fs.unlink(jobs.."/links")
    if q.op=="links" then need(fs.writefile(jobs.."/links",q.links),"io") end
    need(fs.writefile(jobs.."/state","running"),"io")
    -- Arguments are fixed words, existing UCI identifiers or a bounded count.
    local cmd="(umask 077; cd "..jobs.." || exit 1; X28_DASH_JOB=1 timeout 720 /usr/bin/lua "..script.." "..a.."; rc=$?; rm -f links; if [ $rc -eq 0 ] && [ -s done ]; then cat done >state.next; else printf failed >state.next; fi; mv state.next state) </dev/null >/dev/null 2>&1 &"
    need(os.execute(cmd)==0,"io")
    return {started=true}
end
function M.busy() return task()=="running" end
return M
