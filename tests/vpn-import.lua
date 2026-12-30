-- Run on OpenWrt with the panel installed. Synthetic inputs, no network or UCI writes.
local v,m=require("x28_vpn"),require("x28_pw2")
local bin=require("nixio").bin
local function reject(kind,text,expected)
    local ok,err=pcall(v.parse,{kind=kind,config=text},"Xray")
    assert(not ok and err==expected,expected)
end
local wg=([[
[Interface]
PrivateKey = %s
Address = 10.24.33.2/32
DNS = 192.0.2.53
[Peer]
Endpoint = vpn.example.org:51820
PublicKey = %s
AllowedIPs = 0.0.0.0/0, ::/0
PersistentKeepalive = 25
]]):format(bin.b64encode(string.rep("a",32)),bin.b64encode(string.rep("b",32)))
for _,core in ipairs({"Xray","sing-box"}) do
    local n=v.parse({kind="wireguard",config=wg},core)
    assert(n.port=="51820" and n.wireguard_keepAlive=="25" and n.type==core and not n.dns)
    local d=m.describe(n)
    assert(d.protocol=="WireGuard" and not d.wireguard_secret_key and not d.type)
end
reject("wireguard",wg.."[Peer]\n","vpn_peer")
reject("wireguard",wg:gsub("0%.0%.0%.0/0","10.0.0.0/8"),"vpn_routes")
reject("wireguard",wg.."PostUp = command\n","vpn_option")
reject("wireguard",wg:gsub("PrivateKey = %S+","PrivateKey = bad"),"vpn_key")
local ov=[[
client
dev tun
proto tcp-client
remote vpn.example.org 443
remote-cert-tls server
reneg-sec 0
mssfix 0
<ca>
-----BEGIN CERTIFICATE-----
synthetic
-----END CERTIFICATE-----
</ca>
]]
local n=v.parse({kind="openvpn",config=ov.."auth-user-pass\n",username="test",password="example"},"Xray")
local ep=v.options(n)
assert(n.type=="sing-box" and ep.network=="tcp" and ep.server_port==443)
assert(ep.username=="test" and ep.tls.remote_certificate_tls=="server" and not ep.system)
assert(ep.renegotiate_disabled and ep.mss_fix_disabled)
local d=m.describe(n)
assert(d.protocol=="OpenVPN" and d.security=="TLS" and not d.x28_openvpn and not d.password)
reject("openvpn",ov.."auth-user-pass\n","vpn_auth")
reject("openvpn",ov.."up test\n","vpn_option")
reject("openvpn",ov.."remote second.example.net\n","vpn_option")
reject("openvpn",ov.."key path.key\n","vpn_inline")
reject("openvpn",ov:gsub("dev tun","dev tap"),"vpn_option")
reject("openvpn",ov.."\0","vpn_config")
-- A helper only counts when the live main process uses its local port.
local fs,json=require("nixio.fs"),require("luci.jsonc")
local read,popen=fs.readfile,io.popen
local prefix="/tmp/etc/passwall2/"
local acl=prefix.."acl/acl_default.json"
local sidecar=prefix.."nodesocks_example_3250.json"
local files={
    ["/proc/555/cmdline"]=prefix.."bin/xray\0run\0-c\0"..acl.."\0",
    ["/proc/556/cmdline"]=prefix.."bin/sing-box\0run\0-c\0"..sidecar.."\0",
    [acl]=json.stringify({outbounds={{protocol="wireguard"},{protocol="socks",settings={address="127.0.0.1",port=3250}}}}),
    [sidecar]=json.stringify({inbounds={{listen="127.0.0.1",listen_port=3250}},endpoints={{type="openvpn-client"}}})
}
fs.readfile=function(f) return files[f] end
io.popen=function() return {read=function() return "555 556" end,close=function() end} end
local live=m.runtime()
assert(live.Xray and not live["sing-box"] and live.WireGuard and live.OpenVPN)
files[acl]="{}"
live=m.runtime()
assert(live.Xray and not live.OpenVPN and not live.WireGuard)
files[acl]=json.stringify({outbounds={{protocol="socks",settings={address="127.0.0.1",port=3250}}}})
files[sidecar]=json.stringify({inbounds={{listen="127.0.0.1",listen_port=3250}},endpoints={{type="wireguard"}}})
live=m.runtime()
assert(live.Xray and live.WireGuard and not live.OpenVPN)
files["/proc/555/cmdline"]=prefix.."bin/sing-box\0run\0-c\0"..acl.."\0"
files["/proc/556/cmdline"]=prefix.."bin/xray\0run\0-c\0"..sidecar.."\0"
files[acl]=json.stringify({outbounds={{type="socks",server="127.0.0.1",server_port=3250}}})
files[sidecar]=json.stringify({inbounds={{listen="127.0.0.1",port=3250}},outbounds={{protocol="wireguard"}}})
live=m.runtime()
assert(live["sing-box"] and not live.Xray and live.WireGuard and not live.OpenVPN)
fs.readfile,io.popen=read,popen
print("VPN import, rejection, redaction and runtime attribution OK")
