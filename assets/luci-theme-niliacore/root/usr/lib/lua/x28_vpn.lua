-- X28 VPN client import. Configuration is data only. No shell, hooks or external files.
local V={}
local fs=require "nixio.fs"
local json=require "luci.jsonc"
local bin=require("nixio").bin
local function check(v,err) if not v then error(err or "vpn_config",0) end return v end
local function trim(s) return s:match("^%s*(.-)%s*$") end
local function number(s,min,max)
    check(s:match("^%d+$") and tonumber(s)>=min and tonumber(s)<=max)
    return tonumber(s)
end
local function host(s)
    check(s and #s<=253 and s:match("^[%w:][%w%.:%-]*$") and not s:find("..",1,true))
    if s:find(":",1,true) then check(require("luci.ip").IPv6(s))
    elseif s:match("^[%d.]+$") then check(require("luci.ip").IPv4(s))
    else
        for part in s:gmatch("[^.]+") do check(#part<=63 and not part:match("^%-") and not part:match("%-$")) end
    end
    return s
end
local function key(s)
    local raw=s and #s==44 and s:match("^[A-Za-z0-9+/]+=$") and bin.b64decode(s)
    check(raw and #raw==32 and bin.b64encode(raw)==s and not s:match("^A+=$"),"vpn_key")
    return s
end
local function wg(text,core)
    local sections={interface={},peer={}}
    local valid={interface={privatekey=true,address=true,mtu=true,dns=true},
        peer={publickey=true,presharedkey=true,endpoint=true,persistentkeepalive=true,allowedips=true}}
    local seen,current={}
    for line in text:gmatch("[^\r\n]+") do
        line=trim((line:gsub("#.*$","")))
        if line:sub(1,1)=="[" then
            current=line:lower():match("^%[(%w+)%]$")
            check(sections[current] and not seen[current],"vpn_peer")
            seen[current]=true
        elseif line~="" then
            local k,v=line:match("^(%w+)%s*=%s*(.+)$")
            k=k and k:lower()
            check(current and k and valid[current][k],"vpn_option")
            check(not sections[current][k])
            sections[current][k]=v
        end
    end
    local a,p=sections.interface,sections.peer
    check(a.address and p.endpoint and p.allowedips,"vpn_peer")
    local full=false
    for item in p.allowedips:gmatch("[^,%s]+") do
        check(item=="0.0.0.0/0" or item=="::/0","vpn_routes")
        if item=="0.0.0.0/0" then full=true end
    end
    check(full,"vpn_routes")
    local addresses={}
    for item in a.address:gmatch("[^,%s]+") do
        local addr,bits=item:match("^([%x:.]+)/(%d+)$")
        check(addr)
        local v6=addr:find(":",1,true)
        number(bits,0,v6 and 128 or 32)
        check((v6 and require("luci.ip").IPv6 or require("luci.ip").IPv4)(addr))
        addresses[#addresses+1]=item
    end
    check(#addresses>0 and #addresses<=8)
    local h,port=p.endpoint:match("^%[([%x:%.]+)%]:(%d+)$")
    if not h then h,port=p.endpoint:match("^([^:]+):(%d+)$") end
    check(h and port)
    return {protocol="wireguard",type=core,address=host(h),port=tostring(number(port,1,65535)),
        wireguard_secret_key=key(a.privatekey),wireguard_public_key=key(p.publickey),
        wireguard_preSharedKey=p.presharedkey and key(p.presharedkey),wireguard_local_address=addresses,
        wireguard_mtu=tostring(number(a.mtu or "1408",576,9000)),wireguard_system_interface="0",
        wireguard_keepAlive=p.persistentkeepalive and tostring(number(p.persistentkeepalive,0,65535))}
end

local ignored={nobind=true,["persist-key"]=true,["persist-tun"]=true,
    verb=true,mute=true,["mute-replay-warnings"]=true,["resolv-retry"]=true,["connect-retry"]=true,
    ["connect-retry-max"]=true,["auth-nocache"]=true,["explicit-exit-notify"]=true,pull=true,
    ["register-dns"]=true,["block-outside-dns"]=true,["remote-random"]=true,["fast-io"]=true,
    ["redirect-gateway"]=true,["dhcp-option"]=true,["setenv"]=true,["ignore-unknown-option"]=true}
local function openvpn(text,user,password)
    local labels={ca=true,cert=true,key=true,["tls-auth"]=true,["tls-crypt"]=true,["tls-crypt-v2"]=true}
    local sections,flags,block={},{},nil
    local ep={type="openvpn-client",mode="tls",system=false,tls={remote_certificate_tls="server"}}
    local tls=ep.tls
    for line in text:gmatch("[^\r\n]+") do
        line=trim(line)
        if block then
            if line=="</"..block..">" then
                sections[block]=table.concat(sections[block],"\n").."\n"
                block=nil
            else table.insert(sections[block],line) end
        elseif line:sub(1,1)=="<" then
            block=line:match("^<([%w%-]+)>$")
            check(labels[block] and not sections[block],"vpn_inline")
            sections[block]={}
        elseif line~="" and not line:match("^[#;]") then
            local k,v=line:match("^(%S+)%s*(.-)$")
            v=trim((v:gsub("%s+[#;].*$","")))
            if not ignored[k] then
                check(flags[k]==nil,"vpn_option")
                flags[k]=v
                if k=="client" or k=="tls-client" then check(v=="","vpn_option")
                elseif k=="dev" then check(v:match("^tun%d*$"),"vpn_option")
                elseif k=="dev-type" then check(v=="tun","vpn_option")
                elseif k=="proto" or k=="port" or k=="rport" or k=="key-direction" then
                    -- These directives can occur after remote and inline blocks.
                elseif k=="remote" then
                    local h,p,net=v:match("^(%S+)%s*(%d*)%s*([%w%-]*)$")
                    ep.server=host(h)
                    if p~="" then ep.server_port=number(p,1,65535) end
                    if net~="" then ep.network=net end
                elseif k=="remote-cert-tls" then check(v=="server","vpn_option")
                elseif k=="verify-x509-name" then
                    local n,t=v:match('^"?([^"]-)"?%s+(name[%w%-]*)$')
                    check(n and (t=="name" or t=="name-prefix"),"vpn_option")
                    tls.server_name=n;tls.server_name_type=t
                elseif k=="tls-version-min" or k=="tls-version-max" then
                    check(v=="1.2" or v=="1.3","vpn_option")
                    tls[k=="tls-version-min" and "version_min" or "version_max"]=v
                elseif k=="auth-user-pass" then check(v=="","vpn_inline")
                elseif k=="auth" then ep.auth=v
                elseif k=="cipher" then ep.cipher=v
                elseif k=="data-ciphers" or k=="ncp-ciphers" then
                    ep.data_ciphers={}
                    for cipher in v:gmatch("[^:]+") do table.insert(ep.data_ciphers,cipher) end
                elseif k=="data-ciphers-fallback" then ep.data_ciphers_fallback=v
                elseif k=="tun-mtu" then ep.mtu=number(v,576,9000)
                elseif k=="reneg-sec" then
                    if v=="0" then ep.renegotiate_disabled=true
                    else ep.renegotiate_interval=number(v,1,86400).."s" end
                elseif k=="mssfix" then
                    if v=="0" then ep.mss_fix_disabled=true
                    elseif v~="" then ep.mss_fix=number(v,1,9000) end
                elseif labels[k] then check(v=="[inline]","vpn_inline")
                else error("vpn_option",0) end
            end
        end
    end
    check(not block and ep.server and (flags.client or flags["tls-client"]))
    ep.server_port=ep.server_port or number(flags.rport or flags.port or "1194",1,65535)
    ep.network=(ep.network or flags.proto or "udp"):gsub("%-client$","")
    check(ep.network:match("^udp[46]?$") or ep.network:match("^tcp[46]?$"),"vpn_option")
    for k in pairs(labels) do if flags[k] then check(sections[k],"vpn_inline") end end
    check(sections.ca and sections.ca:find("-----BEGIN CERTIFICATE-----",1,true),"vpn_inline")
    tls.certificate=sections.ca
    if sections.key or sections.cert then
        check(sections.key and sections.cert and not sections.key:find("ENCRYPTED",1,true),"vpn_inline")
        tls.client_key=sections.key;tls.client_certificate=sections.cert
    end
    if flags["auth-user-pass"] or user~="" or password~="" then
        check(user~="" and password~="","vpn_auth")
        ep.username=user;ep.password=password
    end
    for _,name in ipairs({"tls-auth","tls-crypt","tls-crypt-v2"}) do
        if sections[name] then
            check(not tls.control_wrap,"vpn_option")
            tls.control_wrap={type=(name:gsub("-","_")),key=sections[name]}
            if name=="tls-auth" and flags["key-direction"] then
                check(flags["key-direction"]=="1" or flags["key-direction"]=="0","vpn_option")
                tls.control_wrap.direction=flags["key-direction"]=="1" and "client" or "server"
            end
        end
    end
    return ep
end
local generator="/usr/lib/lua/luci/passwall2/util_sing-box.lua"
local marker="-- X28_OPENVPN_CLIENT_1"
function V.enabled()
    return fs.access("/usr/bin/sing-box","x") and (fs.readfile(generator) or ""):find(marker,1,true)~=nil or false
end
function V.parse(q,core)
    check(type(q.config)=="string" and #q.config<=44000 and not q.config:find("%z"))
    if q.kind=="wireguard" then return wg(q.config,core) end
    check(q.kind=="openvpn")
    local user,pass=q.username or "",q.password or ""
    for _,s in ipairs({user,pass}) do check(type(s)=="string" and #s<=512 and not s:find("%c"),"vpn_auth") end
    local ep=openvpn(q.config,user,pass)
    return {type="sing-box",protocol="openvpn",address=ep.server,port=tostring(ep.server_port),
        x28_openvpn=bin.b64encode(json.stringify({text=q.config,user=user,pass=pass}))}
end
function V.options(node)
    local data=check(json.parse(bin.b64decode(check(node.x28_openvpn))))
    local ep=openvpn(data.text,data.user,data.pass)
    check(ep.server==node.address and ep.server_port==tonumber(node.port))
    return ep
end
-- Mirror the endpoint conversion done at the end of the installed PassWall2 generator.
function V.endpoint(o)
    if o.type=="openvpn-client" then return o end
    return {type="wireguard",tag=o.tag,system=o.system_interface,name=o.interface_name,mtu=o.mtu,
        address=o.local_address,private_key=o.private_key,domain_resolver=o.domain_resolver,
        peers={{address=o.server,port=o.server_port,public_key=o.peer_public_key,pre_shared_key=o.pre_shared_key,
            reserved=o.reserved,allowed_ips={"0.0.0.0/0","::/0"},persistent_keepalive_interval=o.persistent_keepalive_interval}}}
end
function V.patch(text)
    if text:find(marker,1,true) then return text end
    local function inject(needle,new)
        local i,j=text:find(needle,1,true)
        check(i and not text:find(needle,j+1,true),"vpn_layout")
        text=text:sub(1,i-1)..new..text:sub(j+1)
    end
    inject('\n\t\tif protocol_table then','\n\t\t'..marker.."\n"..[[
        if node.protocol == "openvpn" then
            protocol_table = require("x28_vpn").options(node)
        end
        if protocol_table then]])
    inject('elseif value.type == "masque-client" then','elseif value.type == "masque-client" or value.type == "openvpn-client" then')
    check(loadstring(text),"vpn_layout")
    return text
end
function V.install()
    local old=check(fs.readfile(generator),"vpn_layout")
    local changed=V.patch(old)
    if old==changed then return end
    local tmp=generator..".x28-new"
    local backup=generator..".x28-original"
    check(not fs.lstat(tmp),"vpn_backup")
    if not fs.lstat(backup) then check(fs.writefile(backup,old),"vpn_backup") end
    check(fs.readfile(backup)==old,"vpn_backup")
    check(fs.writefile(tmp,changed) and fs.chmod(tmp,"0644") and loadfile(tmp),"vpn_layout")
    check(os.rename(tmp,generator),"vpn_layout")
end
return V
