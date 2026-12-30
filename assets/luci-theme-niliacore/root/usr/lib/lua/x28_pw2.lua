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
local function hasguard(marker)
    local f=io.open(script,"r")
    if not f then return false end
    local tagged=f:read("*a"):find(marker or "X28_SINGLE_CORE_1",1,true)
    f:close()
    return tagged~=nil
end
-- UI metadata is deliberately lossy. A VLESS encryption string may carry key
-- material, so never send it (or arbitrary configuration values) to the browser.
local protocols={vless="VLESS",vmess="VMess",trojan="Trojan",shadowsocks="Shadowsocks",
    shadowsocksr="ShadowsocksR",socks="SOCKS",http="HTTP",wireguard="WireGuard",
    hysteria="Hysteria",hysteria2="Hysteria2",tuic="TUIC",naive="Naive",masque="MASQUE",
    shadowtls="ShadowTLS",anytls="AnyTLS",ssh="SSH"}
protocols.openvpn="OpenVPN"
local shared={vless=true,vmess=true,trojan=true,shadowsocks=true,socks=true,http=true,wireguard=true}
local implicit_tls={hysteria=true,hysteria2=true,tuic=true,naive=true,masque=true,anytls=true}
local function protected_vless(n)
    return n.protocol=="vless" and n.encryption and n.encryption~="" and n.encryption~="none"
end
local function channel(n)
    if n.tls=="1" or implicit_tls[n.protocol] then
        return n.reality=="1" and "Reality" or "TLS"
    end
end
local function security(n)
    if n.protocol=="openvpn" and n.x28_openvpn then return "TLS" end
    local layer=channel(n)
    if layer then return layer end
    if n.shadowtls=="1" or n.protocol=="shadowtls" then return "ShadowTLS" end
    if protected_vless(n) then
        if n.encryption:match("^mlkem768x25519plus[.]") then return "ML-KEM + X25519" end
        return "VLESS Encryption"
    end
    local cipher
    if n.protocol=="shadowsocks" or n.protocol=="shadowsocksr" then cipher=n.ss_method or n.method
    elseif n.protocol=="vmess" then cipher=n.security end
    if not cipher or cipher=="" or cipher=="none" or cipher=="auto" or cipher=="zero" or cipher=="plain" then return end
    if #cipher<=48 and cipher:match("^[%w_%-]+$") then return cipher:upper() end
end
function M.describe(n)
    return {id=n[".name"],name=n.remarks or n[".name"],protocol=protocols[n.protocol] or n.protocol,
        wgCore=n.protocol=="wireguard" and (names[n.x28_wg_core] and n.x28_wg_core or "auto") or nil,
        wgEngine=n.protocol=="wireguard" and names[n.type] and n.type or nil,
        security=security(n),vpn=n.x28_openvpn and "openvpn" or n.protocol=="wireguard" and "wireguard" or nil}
end
local function repairable(n)
    return n and n[".type"]=="nodes" and n.type=="sing-box" and n.protocol=="vless"
        and (n.transport=="tcp" or n.transport=="raw") and n.tls~="1"
        and protected_vless(n)
        and not n.to_node and not n.preproxy_node
end
local function unsupported(n,core)
    local proto=n.protocol or ""
    if proto=="openvpn" then
        if n.x28_openvpn and available("sing-box") and require("x28_vpn").enabled() then return end
        return "openvpn"
    end
    if proto=="_urltest" and core=="Xray" then return end
    if proto=="_balancing" and core=="sing-box" then
        if n.x28_urltest=="1" and n.balancingStrategy=="leastPing" then return end
        return "balancing"
    end
    if proto=="_shunt" then
        if core=="Xray" and n.invert=="1" then return "invert" end
        return
    end
    if proto:sub(1,1)=="_" then return end
    local t=n.transport or "tcp"
    if core=="sing-box" and (t=="xhttp" or t=="splithttp" or t=="mkcp" or t=="kcp") then return t end
    if core=="sing-box" and protected_vless(n) then return "encryption" end
    if n.type==core then return end
    if n.tls=="1" then
        if core=="sing-box" and (n.use_mldsa65Verify=="1" or (n.tls_CertByName or "")~="" or
            (n.tls_pinSHA256 or "")~="" or n.cipherSuites or (n.reality_spiderX or "/")~="/") then return "tls_options" end
        if core=="Xray" and (n.tls_certificate=="1" or n.tls_allowInsecure=="1" or n.tls_disable_sni=="1") then return "tls_options" end
    end
    if proto=="vmess" and core=="Xray" and (tonumber(n.alter_id or 0)~=0 or n.global_padding=="1" or n.authenticated_length=="1") then return "vmess_options" end
    if not names[n.type] then return n.type or "type" end
    if not shared[proto] then return proto end
    if proto=="socks" and (n.uot=="1" or n.tls=="1") then return "socks_options" end
    if t~="tcp" and t~="raw" and t~="ws" and t~="grpc" then return t end
    if (n.plugin and n.plugin~="" and n.plugin~="none") or n.shadowtls=="1" or n.mux=="1" or n.singbox_mux=="1" then return "plugin" end
    if core=="sing-box" and n.tcp_guise and n.tcp_guise~="none" and n.tcp_guise~="" then return "tcp_guise" end
end
-- Only the native PassWall2 helper for Xray transports is allowed here.
-- Never turn an arbitrary validation failure into an automatic fallback.
local function needs_xray(n)
    return n.transport=="xhttp" or n.transport=="splithttp" or protected_vless(n)
end
local function target(n,core,compat)
    if n.protocol=="wireguard" and names[n.x28_wg_core] then return n.x28_wg_core end
    -- PassWall2 runs a sing-box helper for this endpoint when the shunt is Xray.
    if n.protocol=="openvpn" and n.x28_openvpn then return "sing-box" end
    if compat and core=="sing-box" and needs_xray(n) and (n.protocol or ""):sub(1,1)~="_" then return "Xray" end
    return core
end
local function transport(n,core)
    if n.protocol=="wireguard" or n.protocol=="openvpn" then return end
    local t=n.transport or "tcp"
    if core=="Xray" and t=="splithttp" then return "xhttp" end
    if shared[n.protocol] and (t=="tcp" or t=="raw") then return core=="Xray" and "raw" or "tcp" end
end
-- Also called by the versioned subscription guard before any UCI update.
function M.import_core(n,desired,compat)
    if not names[desired] then return true end
    local engine=target(n,desired,compat)
    if engine~=desired then
        if not available(engine) or unsupported(n,engine) then return false end
        n.transport=transport(n,engine) or n.transport
        n.type=engine
    end
    return n.type==engine and (engine~="sing-box" or not needs_xray(n))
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
        local engine=target(n,core,false)
        local reason=unsupported(n,engine)
        if engine~=core and not available(engine) then reason=engine end
        if reason then
            local helper=core=="sing-box" and needs_xray(n) and target(n,core,true)=="Xray"
                and not unsupported(n,"Xray") and not n.to_node and not n.preproxy_node
            blocked[#blocked+1]={name=n.remarks or n[".name"],reason=reason,helper=helper or nil}
        end
        if (n.protocol or ""):sub(1,1)=="_" and n.protocol~="_shunt" and n.type~=core and
           not (core=="Xray" and n.protocol=="_urltest") and
           not (core=="sing-box" and n.protocol=="_balancing") then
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
local function can_assist(core,blocked)
    if core~="sing-box" or #blocked==0 or not available("Xray") or not hasguard("X28_COMPAT_2") then return false end
    for _,item in ipairs(blocked) do if not item.helper then return false end end
    return true
end
local function task()
    local v=fs.readfile(jobs.."/state")
    if v and v:match("^%w+$") then
        if v=="running" and os.time()-(fs.stat(jobs.."/state","mtime") or 0)>900 then return "timeout" end
        return v
    end
    return "idle"
end
-- Keep IDs for equal, fully normalized subscription nodes. Match after the
-- parser has applied core, DNS and chain settings, not just by name or URL.
local function nodeKey(n)
    local fields={}
    for k,v in pairs(n) do
        if k:sub(1,1)~="." then fields[#fields+1]=k end
    end
    table.sort(fields)
    local key={}
    for _,k in ipairs(fields) do
        key[#key+1]={k,n[k]}
    end
    -- Private, in-memory index only. It includes credentials.
    return json.stringify(key)
end
function M.refreshIndex(groups,each,refs)
    local available,old,used={},{},{}
    local changed,batch=false,false
    local function referenced(row)
        local n=row.currentNode
        if n and n[".name"] then used[n[".name"]]=true end
    end
    for _,r in pairs(refs) do
        referenced(r)
        for _,child in pairs(r.currentNodes or {}) do referenced(child) end
    end
    each("nodes",function(n)
        if n.node_add_mode=="batch" then batch=true end
        if n.add_mode=="2" and n.group and groups[n.group:lower()] then
            local k=nodeKey(n)
            local bucket=available[k] or {}
            available[k]=bucket
            -- If duplicates shrink, retain an explicitly referenced ID first.
            if used[n[".name"]] then table.insert(bucket,n[".name"])
            else table.insert(bucket,1,n[".name"]) end
            old[n[".name"]]=true
        end
    end)
    return {
        keep=function(n)
            local bucket=available[nodeKey(n)]
            local key=bucket and table.remove(bucket)
            if not key then changed=true;return false end
            old[key]=nil
            return true
        end,
        finish=function(remove)
            local affected=false
            for key in pairs(old) do
                if used[key] then affected=true end
                remove(key)
                changed=true
            end
            return changed,affected or (changed and batch),affected
        end
    }
end
-- A restart (including one from outside the dashboard) consumes a deferred
-- update. Tie the notice to the actual main process, never to a subscription URL.
local function processStamp(pid)
    local stat=fs.readfile("/proc/"..pid.."/stat") or ""
    local fields=stat:match("^%d+ %(.+%) (.+)$") or ""
    local index=0
    for field in fields:gmatch("%S+") do
        index=index+1
        if index==20 and field:match("^%d+$") then return pid..":"..field end
    end
end
local function refreshPending()
    local saved=fs.readfile(jobs.."/pending") or ""
    local pid=saved:match("^(%d+):%d+$")
    return pid~=nil and saved==processStamp(pid)
end
function M.deferRefresh()
    local p=io.popen("/bin/busybox pidof xray sing-box 2>/dev/null")
    if not p then return end
    local ids=p:read("*a") or ""
    p:close()
    for pid in ids:gmatch("%d+") do
        local args=fs.readfile("/proc/"..pid.."/cmdline") or ""
        if args:find("\0/tmp/etc/passwall2/acl/acl_default.json\0",1,true) then
            local stamp=processStamp(pid)
            if stamp then fs.writefile(jobs.."/pending",stamp) end
            return
        end
    end
end
-- Inspect only the process serving the default PassWall2 ACL. A test process,
-- a SOCKS listener, or a different application using Xray is not this route.
function M.runtime()
    local live={Xray=false,["sing-box"]=false,WireGuard=false,OpenVPN=false}
    local helpers,ports={},{}
    local p=need(io.popen("/bin/busybox pidof xray sing-box 2>/dev/null"),"io")
    local ids=p:read("*a") or ""
    p:close()
    for pid in ids:gmatch("%d+") do
        local args=fs.readfile("/proc/"..pid.."/cmdline") or ""
        local main=args:find("\0/tmp/etc/passwall2/acl/acl_default.json\0",1,true)
        local helper=args:match("%z(/tmp/etc/passwall2/nodesocks_[%w_%-]+%.json)%z")
        if main then
            for name,bin in pairs(names) do
                if args:find("/tmp/etc/passwall2/bin/"..bin.."\0",1,true)==1 then live[name]=true end
            end
        end
        if main or helper then
            local file=helper or "/tmp/etc/passwall2/acl/acl_default.json"
            local ok,cfg=pcall(json.parse,fs.readfile(file) or "")
            if ok and type(cfg)=="table" then
                local function found(name)
                    if main then live[name]=true;return end
                    for _,i in ipairs(cfg.inbounds or {}) do
                        local port=tonumber(i.listen_port or i.port)
                        if i.listen=="127.0.0.1" and port then helpers[port]=name end
                    end
                end
                for _,out in ipairs(cfg.outbounds or {}) do
                    if out.protocol=="wireguard" then found("WireGuard") end
                    if main and (out.protocol=="socks" or out.type=="socks") then
                        local s=out.settings or out
                        local port=tonumber(s.port or s.server_port)
                        if (s.address or s.server)=="127.0.0.1" and port then ports[port]=true end
                    end
                end
                for _,ep in ipairs(cfg.endpoints or {}) do
                    if ep.type=="wireguard" then found("WireGuard") end
                    if ep.type=="openvpn-client" then found("OpenVPN") end
                end
            end
        end
    end
    for port in pairs(ports) do if helpers[port] then live[helpers[port]]=true end end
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
    local x={cores={},subs={},repairs={},core="",job=task(),guard=hasguard()}
    x.refreshPending=refreshPending()
    x.vpn={wireguard=available("Xray") or available("sing-box"),
        openvpn=available("sing-box") and require("x28_vpn").enabled()}
    c:foreach(app,"global",function(g)
        x.logging=x.logging or {level=levels[g.loglevel] and g.loglevel or "warn",enabled=g.log_node=="1"}
    end)
    c:foreach(app,"global_subscribe",function(g)
        x.core=g.x28_core or ""
        x.compat=x.core=="sing-box" and g.x28_compat=="1"
    end)
    for _,k in ipairs({"Xray","sing-box"}) do
        if available(k) then
            local blocked=issues(c,k)
            x.cores[#x.cores+1]={name=k,blocked=blocked,assist=can_assist(k,blocked)}
        end
    end
    x.routerOffset=os.date("%z")
    x.routerZone=os.date("%Z")
    local groups={}
    c:foreach(app,"nodes",function(n)
        if x.core~="" and n.type~=target(n,x.core,x.compat) and ((n.protocol or ""):sub(1,1)~="_" or n.protocol=="_shunt") then x.mixed=true end
        if repairable(n) then x.repairs[#x.repairs+1]={id=n[".name"],name=n.remarks or n[".name"]} end
        if n.group and n.add_mode=="2" then groups[n.group]=(groups[n.group] or 0)+1 end
    end)
    c:foreach(app,"subscribe_list",function(s)
        if id(s[".name"]) then
            local name=s.remark or s[".name"]
            x.subs[#x.subs+1]={id=s[".name"],name=name,count=groups[name] or 0,
              auto=s.update_week_mode or "", time=s.update_time_mode or "0:00",
              hours=tonumber(s.update_interval_mode) or 2, boot=s.boot_update=="1", expires=s.expired_date or "", traffic=s.rem_traffic or ""}
        end
    end)
    return x
end
local function coreNow(c)
    local k
    c:foreach(app,"global_subscribe",function(g) k=g.x28_core end)
    return k
end
-- Each probe runs a saved node behind a temporary loopback SOCKS listener.
-- The browser can supply neither a destination URL nor a binary or network port.
local probe_root="/tmp/x28-node-probes"
local function ticket()
    local f=need(io.open("/dev/urandom","rb"),"io")
    local bytes=f:read(8)
    f:close()
    return (bytes:gsub(".",function(b)return string.format("%02x",b:byte()) end))
end
local function generate(core,node,port)
    local saved=arg
    arg={}
    local ok,data=pcall(function()
        local m=require("luci.passwall2.util_"..names[core])
        local result=m.gen_config({flag="x28test"..port,node=node,no_run=true,
            local_socks_address="127.0.0.1",local_socks_port=port})
        return type(result)=="string" and json.parse(result) or result
    end)
    arg=saved
    need(ok and type(data)=="table" and type(data.outbounds)=="table","compatibility")
    return data
end

local function make_probe(n,slot,token)
    local sock=need(nixio.socket("inet","stream"),"io")
    local bound=sock:bind("127.0.0.1",0)
    local _,port=sock:getsockname()
    sock:close()
    need(bound and type(port)=="number" and port>1024,"port")
    local config=generate(n.type,n[".name"],port)
    local inbound=config.inbounds and config.inbounds[1]
    local out=config.outbounds[1]
    if n.type=="sing-box" and (n.protocol=="wireguard" or n.protocol=="openvpn") then
        out=(config.endpoints or {})[1]
        need(out and config.route and config.route.final==out.tag,"compatibility")
    end
    need(inbound and #config.inbounds==1 and inbound.listen=="127.0.0.1" and
        tonumber(inbound.port or inbound.listen_port)==port and out and
        (out.protocol or out.type)==(n.protocol=="openvpn" and "openvpn-client" or n.protocol),"compatibility")
    local path=slot.."/task"
    need(fs.writefile(path.."/config.json",json.stringify(config)),"io")
    local bin="/usr/bin/"..names[n.type]
    -- Only validated components, generated identifiers and constants enter the shell.
    local command=string.format([[
(cd %s/task || exit 1
umask 077
child=""
cleanup() {
    if [ -n "$child" ]; then kill "$child" 2>/dev/null; wait "$child" 2>/dev/null; fi
    rm -f config.json
}
trap 'cleanup; exit 1' INT TERM HUP
%s run -c config.json >/dev/null 2>&1 & child=$!
result=invalid
sleep 1
if kill -0 "$child" 2>/dev/null; then
    value=$(/usr/bin/curl -q --noproxy '' --proxy socks5h://127.0.0.1:%d --proto '=https' --connect-timeout 5 --max-time 8 -s -o /dev/null -w '%%{http_code} %%{time_total}' https://www.gstatic.com/generate_204)
    rc=$?
    case "$rc:$value" in
      "0:204 "*) result="ok $value" ;;
      0:*) result=http ;;
      28:*) result=timeout ;;
      35:*|60:*) result=tls ;;
      *) result=connect ;;
    esac
fi
cleanup
printf '%%s %%s\n' '%s' "$result" >next
mv next ../result
cd ..
rmdir task
) </dev/null >/dev/null 2>&1 &]],slot,bin,port,token)
    need(os.execute(command)==0,"tool")
end

function M.probe(n,q)
    if q.job~=nil then
        need(type(q.job)=="string" and #q.job==17 and q.job:match("^[12]%x+$"),"id")
        local slot=probe_root.."/"..q.job:sub(1,1)
        local token=q.job:sub(2).."-"..q.id
        local result=fs.readfile(slot.."/result") or ""
        local who,reason,rest=result:match("^(%S+) (%w+)%s*(.-)%s*$")
        if token~=who then
            if fs.access(slot.."/task") then return {id=q.id,job=q.job} end
            return {id=q.id,ok=false,reason="expired"}
        end
        local elapsed=tonumber(rest:match("^204 ([%d.]+)$"))
        if reason=="ok" and elapsed then return {id=q.id,ok=true,ms=math.floor(elapsed*1000+0.5)} end
        return {id=q.id,ok=false,reason=reason}
    end
    if not available(n.type) or not fs.access("/usr/bin/curl","x") then return {id=q.id,ok=false,reason="tool"} end
    if n.chain_proxy=="1" or n.chain_proxy=="2" or (n.outbound_node and n.outbound_node~="") or n.plugin=="1" then
        return {id=q.id,ok=false,reason="unsupported"}
    end
    if not fs.lstat(probe_root) then fs.mkdir(probe_root,"0700") end
    local st=fs.lstat(probe_root)
    need(st and st.uid==0 and st.type=="dir","io")
    for i=1,2 do
        local slot=probe_root.."/"..i
        fs.mkdir(slot,"0700")
        local path=slot.."/task"
        local started=fs.stat(path,"mtime")
        if started and os.time()-started>90 then
            fs.unlink(path.."/config.json");fs.unlink(path.."/next");fs.rmdir(path)
        end
        if fs.mkdir(path,"0700") then
            local key=ticket()
            local ok=pcall(make_probe,n,slot,key.."-"..q.id)
            if ok then return {id=q.id,job=i..key} end
            fs.unlink(path.."/config.json")
            fs.rmdir(path)
            return {id=q.id,ok=false,reason="invalid"}
        end
    end
    return {id=q.id,ok=false,reason="busy"}
end

-- Check the native outbound itself. A SOCKS bridge or a generator silently
-- dropping a security field cannot satisfy a global engine selection.
local function check_output(n,core,out)
    local function same(ok)
        if not ok then error({error="compatibility",node=n[".name"]},0) end
    end
    local x=core=="Xray"
    local proto=n.protocol
    if proto=="openvpn" then
        same(not x and out and out.type=="openvpn-client" and out.tls and out.tls.certificate)
        return
    elseif proto=="wireguard" then
        local params=x and out.settings or out
        same(params and (out.protocol or out.type)=="wireguard" and
            (params.secretKey or params.private_key)==n.wireguard_secret_key and
            (x and params.peers[1].publicKey or params.peer_public_key)==n.wireguard_public_key)
        return
    end
    same(type(out)=="table" and (x and out.protocol or out.type)==
        (x and proto=="hysteria2" and "hysteria" or proto))
    if not shared[proto] then return end
    local settings=x and out.settings or out
    same(type(settings)=="table")
    local stream=out.streamSettings or {}
    local tls=out.tls or {}
    local reality=tls.reality or {}
    local level=x and (stream.security or "none") or
        (tls.enabled and (reality.enabled and "reality" or "tls") or "none")
    same(level==(channel(n) or "none"):lower())
    if level~="none" then
        local conf=x and (level=="reality" and stream.realitySettings or stream.tlsSettings) or tls
        same(conf and (conf.serverName or conf.server_name or "")==(n.tls_serverName or ""))
        if level=="reality" then
            same((conf.publicKey or reality.public_key)==n.reality_publicKey)
            same((conf.shortId or reality.short_id or "")==(n.reality_shortId or ""))
        end
    end
    if proto=="socks" or proto=="http" then
        same((settings.user or settings.username or "")==(n.username or ""))
        same((settings.pass or settings.password or "")==(n.password or ""))
    end
    if proto=="trojan" or proto=="shadowsocks" then same(settings.password==n.password) end
    if proto=="vless" or proto=="vmess" then same((settings.id or settings.uuid)==n.uuid) end
    if protected_vless(n) then same(settings.encryption==n.encryption) end
    if proto=="vless" and (n.tls=="1" or protected_vless(n)) then same((settings.flow or "")==(n.flow or "")) end
    if proto=="vmess" then same((settings.security or "auto")==(n.security or "auto")) end
    if proto=="shadowsocks" then
        local method=n.ss_method or ""
        same(settings.method==method or (x and settings.method==method:gsub("chacha20%-ietf%-","chacha20-")))
    end
end
local function runcheck(c,core,dir,only,group,skip)
    local saved=arg
    local rejected
    local old_no_run=NO_RUN
    NO_RUN=true
    arg={}
    local ok,code=pcall(function()
        local util=require("luci.passwall2.util_"..names[core])
        local obs,ids,endpoints={},{},{}
        c:foreach(app,"nodes",function(n)
            if (not only or n[".name"]==only or (type(only)=="table" and only[n[".name"]])) and (not group or n.type==core)
                and not (skip and skip[n[".name"]]) and (n.protocol or ""):sub(1,1)~="_" then
                need(n.type==core,"mixed")
                -- The native generators normalize their argument in place.
                local copy={}
                for k,v in pairs(n) do copy[k]=v end
                local built,out=pcall(util.gen_outbound,"pw2check",copy,"node"..tostring(#obs+#endpoints+1))
                if not built then error({error="compatibility",node=n[".name"]},0) end
                check_output(n,core,out)
                for k in pairs(out) do if k:sub(1,1)=="_" then out[k]=nil end end
                if core=="sing-box" and (n.protocol=="wireguard" or n.protocol=="openvpn") then
                    endpoints[#endpoints+1]=require("x28_vpn").endpoint(out)
                else
                    obs[#obs+1]=out
                    ids[#obs]=n[".name"]
                end
            end
        end)
        if #obs==0 and #endpoints==0 then return true end
        local path=dir.."/verify.json"
        local f=assert(io.open(path,"wb"))
        -- PassWall2 emits domain_resolver.server="local" for hostnames. Its
        -- generated service config declares this tag, so the dry run must too.
        local check={outbounds=#obs>0 and obs or nil,endpoints=#endpoints>0 and endpoints or nil}
        if core=="sing-box" then check.dns={servers={{type="local",tag="local"}}} end
        f:write(json.stringify(check));f:close()
        local cmd=core=="Xray" and "/usr/bin/xray run -test -config " or "/usr/bin/sing-box check -c "
        -- Keep native diagnostics private. Return only the saved node ID, if identified.
        local rc=os.execute("timeout 9 "..cmd..path.." >"..dir.."/verify.log 2>&1")
        if rc~=0 then
            local diagnostic=fs.readfile(dir.."/verify.log") or ""
            local index=diagnostic:match("failed to build outbound config with tag[^%w]*node(%d+)")
            local slot=diagnostic:match("outbounds?%[(%d+)%]")
            if index then rejected=ids[tonumber(index)] elseif slot then rejected=ids[tonumber(slot)+1] end
            if rejected and diagnostic:find("vless without TLS",1,true) then
                rejected={error="compatibility",node=rejected,reason="plain_vless"}
            end
        end
        fs.unlink(path)
        return rc==0
    end)
    arg=saved
    NO_RUN=old_no_run
    fs.unlink(dir.."/verify.log")
    fs.unlink(dir.."/verify.json")
    if not ok and type(code)=="table" and code.error=="compatibility" then error(code,0) end
    if type(rejected)=="table" then error(rejected,0) end
    if rejected then error({error="compatibility",node=rejected},0) end
    need(ok and code,"compatibility")
end
local function repair_nodes(c,q,dir)
    need(available("Xray") and (coreNow(c) or "")=="","core")
    need(type(q.ids)=="table" and #q.ids>=1 and #q.ids<=64,"invalid")
    for _,key in ipairs(q.ids) do
        need(id(key) and repairable(c:get_all(app,key)),"invalid")
        need(c:set(app,key,"type","Xray") and c:set(app,key,"transport","raw"),"write")
        runcheck(c,"Xray",dir,key)
    end
end

-- A dormant XHTTP profile already rejected by Xray must not prevent the
-- other servers from switching. Never exempt a changed or referenced node.
local function check_xray(c,dir,rows,group)
    local skip,warnings={},{}
    while true do
        local ok,e=pcall(runcheck,c,"Xray",dir,nil,group,skip)
        if ok then return warnings end
        if type(e)~="table" or e.reason~="plain_vless" or skip[e.node] or #warnings>=8 then error(e,0) end
        local old
        local used={}
        for _,n in ipairs(rows) do
            if n[".name"]==e.node then old=n end
            for k,v in pairs(n) do
                if k:sub(1,1)~="." then
                    if type(v)=="string" then used[v]=true
                    elseif type(v)=="table" then for _,id in ipairs(v) do used[id]=true end end
                end
            end
        end
        if not old or old.type~="Xray" or old.protocol~="vless" or old.transport~="xhttp" or
            old.tls=="1" or protected_vless(old) or used[e.node] then error(e,0) end
        for _,n in ipairs(rows) do
            if n.node_add_mode=="batch" and used[n[".name"]] then error(e,0) end
        end
        skip[e.node]=true
        warnings[#warnings+1]=e.node
    end
end
local function migrate(c,q,dir)
    local core=q.core
    need(available(core),"core")
    need(hasguard(),"guard")
    local blocked=issues(c,core)
    local compat=q.compat==true
    if compat then
        need(can_assist(core,blocked),"incompatible")
        local selected
        c:foreach(app,"global",function(g) selected=selected or g.node end)
        need(selected and c:get(app,selected,"protocol")=="_shunt","profile")
    else
        need(#blocked==0,"incompatible")
    end
    local found=false
    local rows={}
    c:foreach(app,nil,function(n) rows[#rows+1]=n end)
    for _,n in ipairs(rows) do
        local i=n[".name"]
        if n[".type"]=="global_subscribe" then
            found=true
            need(c:set(app,i,"x28_core",core),"write")
            if compat then need(c:set(app,i,"x28_compat","1"),"write")
            elseif n.x28_compat then need(c:delete(app,i,"x28_compat"),"write") end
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
                need(c:set(app,i,"x28_urltest","1"),"write")
                need(c:set(app,i,"protocol","_balancing"),"write")
                need(c:set(app,i,"type",core),"write")
            elseif core=="sing-box" and n.protocol=="_balancing" and n.x28_urltest=="1" then
                if n.node_add_mode~="batch" then need(c:set(app,i,"urltest_node",n.balancing_node),"write") end
                if n.probeInterval then need(c:set(app,i,"urltest_interval",n.probeInterval),"write") end
                if n.useCustomProbeUrl=="1" and n.probeUrl then need(c:set(app,i,"urltest_url",n.probeUrl),"write") end
                need(c:set(app,i,"protocol","_urltest"),"write")
                need(c:set(app,i,"type",core),"write")
            elseif (n.protocol or ""):sub(1,1)~="_" then
                local engine=target(n,core,compat)
                local t=transport(n,engine)
                if t then need(c:set(app,i,"transport",t),"write") end
                need(c:set(app,i,"type",engine),"write")
            end
        end
    end
    need(found,"config")
    -- Validate the actual transport and encryption with the installed core.
    -- Validate both groups, including pinned WireGuard and OpenVPN helpers.
    local used={}
    c:foreach(app,"nodes",function(n)
        if names[n.type] and (n.protocol or ""):sub(1,1)~="_" then used[n.type]=true end
    end)
    if used["sing-box"] then runcheck(c,"sing-box",dir,nil,true) end
    if used.Xray then return check_xray(c,dir,rows,true) end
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
-- Only WireGuard may override the shunt's engine. The shunt and its rules
-- stay in charge of which requests reach this particular output.
function M.wireguard(c,changes,dir,main)
    need(type(changes)=="table","invalid")
    local affected={}
    for key,value in pairs(changes) do
        need(id(key),"id")
        local n=c:get_all(app,key)
        need(n and n[".type"]=="nodes" and n.protocol=="wireguard","id")
        local engine=value=="auto" and main or value
        need(available(engine),"core")
        need(not unsupported(n,engine),"incompatible")
        if value=="auto" then
            if n.x28_wg_core then need(c:delete(app,key,"x28_wg_core"),"write") end
        else need(c:set(app,key,"x28_wg_core",engine),"write") end
        need(c:set(app,key,"type",engine),"write")
        affected[engine]=true
    end
    for engine in pairs(affected) do runcheck(c,engine,dir,changes,true) end
end
local function vpn_node(c,q,dir)
    local vpn=require("x28_vpn")
    local engine=coreNow(c)
    if not available(engine) then
        c:foreach(app,"global",function(g) engine=g.node and c:get(app,g.node,"type") end)
    end
    if q.kind=="wireguard" and q.core~=nil then engine=q.core end
    if q.kind=="openvpn" then
        need(q.core==nil,"invalid")
        engine="sing-box"
    end
    need(available(engine),"core")
    need(safe(q.name,110),"invalid")
    if q.kind=="openvpn" then need(available("sing-box") and vpn.enabled(),"vpn_missing") end
    local node=vpn.parse(q,engine)
    if q.kind=="wireguard" and q.core then node.x28_wg_core=engine end
    node.remarks=q.name
    node.add_mode="1"
    node.timeout="60"
    local key=create(c,"nodes",node)
    runcheck(c,node.type,dir,key)
    return key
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
        c:delete(app,q.id,"expired_date")
        c:delete(app,q.id,"rem_traffic")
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
-- Use PassWall2's own scheduler. 0..6 are cron weekdays (Sunday first),
-- 7 is daily, 8 is the task loop, and an absent option disables recurrence.
local function schedule(c,q)
    local mode=q.mode
    need(type(mode)=="string" and (mode=="" or mode:match("^[0-8]$")),"schedule")
    need(type(q.boot)=="boolean" and id(q.id),"schedule")
    local clock,hours
    if mode=="8" then
        need(type(q.hours)=="number" and q.hours%1==0 and q.hours>=1 and q.hours<=24,"schedule")
        hours=tostring(q.hours)
    elseif mode~="" then
        need(type(q.time)=="string" and q.time:match("^%d%d:[0-5]%d$") and tonumber(q.time:sub(1,2))<24,"schedule")
        clock=tonumber(q.time:sub(1,2))..q.time:sub(3)
    end
    local keys={}
    c:foreach(app,"subscribe_list",function(s)
        if q.id=="all" or s[".name"]==q.id then
            need(id(s[".name"]),"id")
            keys[#keys+1]=s[".name"]
        end
    end)
    need(#keys>0,"id")
    for _,key in ipairs(keys) do
        local function set(option,value)
            if value and value~="" then need(c:set(app,key,option,value),"write")
            elseif c:get(app,key,option)~=nil then need(c:delete(app,key,option),"write") end
        end
        set("update_week_mode",mode)
        set("update_time_mode",clock)
        set("update_interval_mode",hours)
        set("boot_update",q.boot and "1" or "0")
    end
end

function M.scheduleApplied(c,q)
    local cron=fs.readfile("/etc/crontabs/root")
    if not cron then return false end
    local matches={}
    for line in cron:gmatch("[^\n]+") do
        local minute,hour,day,ids=line:match("^%s*(%d+)%s+(%d+)%s+%*%s+%*%s+([%d%*]+)%s+.-lua%s+/usr/share/passwall2/subscribe%.lua%s+start%s+([%w_,]+)%s+cron")
        if ids then
            for key in ids:gmatch("[%w_]+") do
                local when=string.format("%02d:%02d",tonumber(hour),tonumber(minute))
                matches[key]=matches[key] and "duplicate" or day.."/"..when
            end
        end
    end
    local count,ok=0,true
    c:foreach(app,"subscribe_list",function(s)
        local key=s[".name"]
        if q.id=="all" or q.id==key then
            count=count+1
            local expected
            if q.mode~="" and q.mode~="8" then expected=(q.mode=="7" and "*" or q.mode).."/"..q.time end
            if matches[key]~=expected then ok=false end
        end
    end)
    if count==0 or not ok then return false end
    if q.mode=="8" then
        for pid in fs.dir("/proc") do
            if pid:match("^%d+$") then
                local args=fs.readfile("/proc/"..pid.."/cmdline") or ""
                if args:find("/usr/share/passwall2/tasks.sh\0",1,true) then return true end
            end
        end
        return false
    end
    return q.mode=="" or os.execute("/bin/busybox pidof crond >/dev/null 2>&1")==0
end

function M.write(c,q,dir)
    need(task()~="running","running")
    local k,warnings
    if q.op=="core" or q.op=="precheck" then warnings=migrate(c,q,dir)
    elseif q.op=="repair" then repair_nodes(c,q,dir)
    elseif q.op=="logging" then logging(c,q)
    elseif q.op=="schedule" then schedule(c,q)
    elseif q.op=="subscription" then k=sub(c,q)
    elseif q.op=="manual" then k=manual(c,q,dir)
    elseif q.op=="vpn" then k=vpn_node(c,q,dir)
    else error("invalid",0) end
    need(c:commit(app),"commit")
    return k,warnings
end
function M.job(c,q)
    need(hasguard(),"guard")
    need(task()~="running","running")
    local a
    if q.op=="refresh" then
        need(hasguard("X28_REFRESH_1"),"guard")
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
-- Account-wide byte counters come from the subscription provider. Keep these
-- snapshots in RAM, separate from UCI and never send account URLs to the UI.
local usageDir="/tmp/x28-sub-usage"
local usageWorker="/usr/lib/lua/x28_pw2.lua"
local function usagePath(s)
    need(id(s[".name"]) and type(s.url)=="string","id")
    if not fs.lstat(usageDir) then fs.mkdir(usageDir,"0700") end
    local st=fs.lstat(usageDir)
    need(st and st.type=="dir" and st.uid==0 and fs.chmod(usageDir,"0700"),"io")
    -- Separate snapshots even when a subscription's URL is replaced in place.
    return usageDir.."/"..s[".name"].."."..nixio.bin.crc32(s.url)
end
function M.usageCounters(headers)
    local raw
    for line in (headers or ""):gmatch("[^\r\n]+") do
        line=line:lower()
        if line:match("^http/%S+%s+%d+") then raw=nil end
        raw=line:match("^subscription%-userinfo%s*:%s*(.+)$") or raw
    end
    if not raw then return nil end
    local details={}
    for field in raw:gmatch("[^;]+") do
        local k,v=field:match("^%s*(%a+)%s*=%s*(.-)%s*$")
        if k=="upload" or k=="download" or k=="total" or k=="expire" then
            if not v:match("^%d+$") or #v>16 or tonumber(v)>9007199254740991 then return nil end
            details[k]=tonumber(v)
        end
    end
    if details.expire and details.expire>=1000000000000 then details.expire=math.floor(details.expire/1000) end
    if details.expire and details.expire>253402300799 then details.expire=nil end
    if not details.upload and not details.download and not details.total and not details.expire then return nil end
    local used
    if details.upload and details.download then
        used=details.upload+details.download
        if used>9007199254740991 then return nil end
    end
    return {used=used,total=details.total,expire=details.expire}
end
local function snapshot(path)
    local raw=fs.readfile(path)
    return raw and json.parse(raw) or {}
end
function M.recordUsage(s,headers)
    local path=usagePath(s)
    local v=headers and M.usageCounters(headers)
    if not v then
        v=headers and {} or snapshot(path)
        v.error=headers and "missing" or "offline"
    else v.at=os.time() end
    v.checked=os.time()
    local tmp=path..".new-"..nixio.getpid()
    need(fs.writefile(tmp,json.stringify(v)) and fs.rename(tmp,path),"io")
end
local function canQuery(s)
    local ua=s.user_agent or ""
    return s.url:match("^https://[%w%.%-%[]") and #s.url<=4000 and not s.url:find('[%s%c"\\]')
        and not s.url:match("^https://[^/]*@") and #ua<=512 and not ua:find('[%c"\\]')
        and s.hwid~="1" and (not s.access_mode or s.access_mode=="auto" or s.access_mode=="")
end
local function queryUsage(s,path)
    -- curl reads the URL and user-agent via stdin, not the process list.
    -- Only the final response's status and quota header are collected.
    local out=path..".reply-"..nixio.getpid()
    local cmd="curl -q -gsfL --max-redirs 4 --connect-timeout 6 --max-time 18 --max-filesize 8388608 "..
        "--proto '=https' --proto-redir '=https' -K - -o /dev/null "..
        "-w '%{response_code}\\n%header{subscription-userinfo}' >"..out.." 2>/dev/null"
    local p=need(io.popen(cmd,"w"),"io")
    p:write('url = "',s.url,'"\n')
    if s.user_agent and s.user_agent~="" and s.user_agent~="curl" then
        p:write('user-agent = "',s.user_agent,'"\n')
    end
    p:close()
    local reply=fs.readfile(out) or ""
    fs.unlink(out)
    local value=reply:match("^2%d%d\n([^\r\n]*)")
    M.recordUsage(s,value and "Subscription-Userinfo: "..value or nil)
end
local function subById(k)
    need(id(k),"id")
    local s=require("uci").cursor():get_all(app,k)
    need(s and s[".type"]=="subscribe_list" and s[".name"]==k,"id")
    return s
end
function M.usage(q)
    local s=subById(q.id)
    local path=usagePath(s)
    local lock=path..".busy"
    local data=snapshot(path)
    local age=os.time()-(data.checked or 0)
    local pending=fs.lstat(lock,"mtime")
    if pending and os.time()-pending>45 then fs.rmdir(lock);pending=nil end
    local allowed=canQuery(s)
    if allowed and not pending and not q.poll and
        (age<0 or age>=(q.force==true and 3 or data.error and 60 or 300)) and fs.mkdir(lock,"0700") then
        pending=true
        local cmd="umask 077; /usr/bin/lua "..usageWorker.." quota "..q.id.." </dev/null >/dev/null 2>&1 &"
        if os.execute(cmd)~=0 then fs.rmdir(lock);error("io",0) end
    end
    return {used=data.used,total=data.total,expire=data.expire,at=data.at,problem=data.error,running=not not pending,
        manual=not not allowed}
end
if arg and arg[0]==usageWorker and arg[1]=="quota" then
    local s=subById(arg[2])
    local path=usagePath(s)
    if fs.lstat(path..".busy","type")=="dir" then
        if canQuery(s) then
            local ok=pcall(queryUsage,s,path)
            if not ok then pcall(M.recordUsage,s,nil) end
        end
        fs.rmdir(path..".busy")
    end
end

function M.busy() return task()=="running" end
return M
