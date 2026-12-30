-- Run on a compatible X28 with the dashboard and its import guard installed.
-- lua tests/core-roundtrip.lua
-- Only the private temporary UCI package is written. No service is restarted.
local json,fs,uci=require("luci.jsonc"),require("nixio.fs"),require("uci")
local manager=require("x28_pw2")
local port=tonumber(os.getenv("X28_TEST_PORT")) or 32000
local key=os.getenv("X28_TEST_PUBLIC") or "CQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"
local dir="/tmp/x28-core-test-"..require("nixio").getpid()
assert(fs.mkdir(dir,"0700"))
local app="passwall2"
local function cursor() return uci.cursor(dir,dir.."/delta") end
local function checks()
    assert(fs.mkdir(dir.."/delta","0700"))
    assert(fs.writefile(dir.."/"..app,""))
    local c=cursor()
    local function section(t,name,options)
        assert(c:set(app,name,t))
        for k,v in pairs(options) do assert(c:set(app,name,k,v)) end
    end
    section("global_subscribe","defaults",{})
    section("subscribe_list","sub",{ss_type="sing-box",vless_type="xray"})
    section("global","main",{enabled="0",node="route"})
    section("nodes","route",{protocol="_shunt",type="sing-box",default_node="a1"})
    section("nodes","auto1",{protocol="_urltest",type="sing-box",urltest_node={"a1","a2"}})
    local expected={{"VLESS"},{"VMess"},{"VLESS","TLS"},{"VLESS","Reality"}}
    local function check_badges(n,i)
        local row=manager.describe(n)
        assert(row.protocol==expected[i][1] and row.security==expected[i][2])
        assert(not row.kind and not row.type and not row.core and not row.uuid and not row.encryption)
    end
    for i=1,4 do
        local n={protocol=i==2 and "vmess" or "vless",type=i%2==0 and "Xray" or "sing-box",
            address="127.0.0.1",port=tostring(port+i),transport=i%2==0 and "raw" or "tcp",
            uuid="48a115ae-0ac0-40b6-b48b-1681df65a9d"..i,tls=i>2 and "1" or "0"}
        if i==2 then n.security="auto" else n.encryption="none" end
        if i>2 then n.tls_serverName="node.example.org" end
        if i==4 then
            n.reality="1";n.reality_publicKey=key;n.reality_shortId="3201";n.fingerprint="chrome";n.utls="1"
        end
        section("nodes","a"..i,n)
        check_badges(n,i)
    end
    assert(c:commit(app))
    local function original(i) return cursor():get_all(app,"a"..i) end
    local before={original(1),original(2),original(3),original(4)}
    local export={}
    for _,core in ipairs({"Xray","sing-box","Xray"}) do
        manager.write(cursor(),{op="core",core=core},dir)
        local saved=cursor()
        local x=core=="Xray"
        local name=x and "xray" or "sing-box"
        assert(saved:get(app,"defaults","x28_core")==core)
        assert(saved:get(app,"defaults","vless_type")==name)
        assert(saved:get(app,"sub","ss_type")=="global" and saved:get(app,"sub","vless_type")=="global")
        assert(saved:get(app,"route","type")==core and saved:get(app,"route","default_node")=="a1")
        assert(saved:get(app,"auto1","protocol")==(x and "_balancing" or "_urltest"))
        local util=require("luci.passwall2.util_"..name)
        export[core]={}
        for i=1,4 do
            local n=original(i)
            assert(n.type==core and n.transport==(x and "raw" or "tcp"))
            for k,v in pairs(before[i]) do
                if k:sub(1,1)~="." and k~="type" and k~="transport" then assert(n[k]==v,k) end
            end
            check_badges(n,i)
            local out=util.gen_outbound("roundtrip",n,"node"..i)
            for field in pairs(out) do if field:sub(1,1)=="_" then out[field]=nil end end
            assert((out.protocol or out.type)==n.protocol and (out.protocol or out.type)~="socks")
            export[core][i]=out
        end
    end
    assert(manager.describe({protocol="vless",encryption="secret.value"}).security=="VLESS Encryption")
    assert(manager.describe({protocol="shadowsocks",ss_method="aes-256-gcm"}).security=="AES-256-GCM")
    assert(not manager.describe({protocol="vless",reality="1",tls="0",encryption="none"}).security)
    local bad=cursor()
    assert(bad:set(app,"a1","transport","xhttp"))
    assert(bad:commit(app))
    local prev=fs.readfile(dir.."/"..app)
    assert(not pcall(manager.write,cursor(),{op="core",core="sing-box"},dir))
    assert(fs.readfile(dir.."/"..app)==prev)
    local encrypted={type="sing-box",protocol="vless",transport="tcp",encryption="example"}
    assert(not manager.import_core(encrypted,"sing-box",false))
    assert(manager.import_core(encrypted,"sing-box",true))
    assert(encrypted.type=="Xray" and encrypted.transport=="raw" and encrypted.encryption=="example")
    assert(not manager.import_core({type="Xray",protocol="trojan"},"sing-box",true))
    -- An XHTTP worker needs explicit consent and must never replace the main core.
    local fixture=cursor()
    assert(fixture:set(app,"a1","tls","1"))
    assert(fixture:set(app,"a1","tls_serverName","node.example.org"))
    assert(fixture:set(app,"a1","xhttp_mode","auto"))
    assert(fixture:set(app,"a2","address","sample.example.org"))
    assert(fixture:commit(app))
    manager.write(cursor(),{op="core",core="sing-box",compat=true},dir)
    local mixed=cursor()
    assert(mixed:get(app,"route","type")=="sing-box" and mixed:get(app,"a1","type")=="Xray")
    assert(mixed:get(app,"a1","transport")=="xhttp" and mixed:get(app,"a1","tls")=="1")
    for i=2,4 do assert(mixed:get(app,"a"..i,"type")=="sing-box") end
    local status=manager.summary(mixed)
    assert(status.compat and not status.mixed and status.core=="sing-box")
    manager.write(cursor(),{op="core",core="Xray"},dir)
    assert(not cursor():get(app,"defaults","x28_compat"))
    -- Test explicit and automatic WireGuard choices against an isolated shunt.
    local test=cursor()
    assert(test:delete(app,"a1","transport"))
    assert(test:set(app,"a1","transport","raw"))
    local bin=require("nixio").bin
    local wg=("[Interface]\nAddress = 10.42.1.2/32\nPrivateKey = %s\n[Peer]\nPublicKey = %s\nEndpoint = 192.0.2.1:51820\nAllowedIPs = 0.0.0.0/0"):format(
        bin.b64encode(string.rep("a",32)),bin.b64encode(string.rep("b",32)))
    local id=manager.write(test,{op="vpn",kind="wireguard",name="VPN fixture",config=wg,core="sing-box"},dir)
    assert(test:set(app,"route","default_node",id))
    assert(test:commit(app))
    assert(not pcall(manager.wireguard,cursor(),{[id]="invalid"},dir,"Xray"))
    assert(not pcall(manager.wireguard,cursor(),{a2="sing-box"},dir,"Xray"))
    for _,pin in ipairs({"sing-box","Xray","auto"}) do
        local fresh=cursor()
        manager.wireguard(fresh,{[id]=pin},dir,"Xray")
        assert(fresh:commit(app))
        for _,main in ipairs({"sing-box","Xray"}) do
            manager.write(cursor(),{op="core",core=main},dir)
            local saved=cursor()
            local view=manager.describe(saved:get_all(app,id))
            assert(view.wgCore==pin and view.wgEngine==(pin=="auto" and main or pin))
            assert(saved:get(app,"route","type")==main and saved:get(app,"route","default_node")==id)
            assert(not manager.summary(saved).mixed)
        end
    end
    if os.getenv("X28_TEST_EXPORT")=="1" then print(json.stringify(export)) else print("Core round-trip OK") end
end
local ok,err=pcall(checks)
for _,f in ipairs({"verify.log","verify.json","delta/passwall2","passwall2"}) do fs.unlink(dir.."/"..f) end
fs.rmdir(dir.."/delta")
fs.rmdir(dir)
if not ok then error(type(err)=="table" and json.stringify(err) or err) end
