#!/usr/bin/env python3
"""
ZLT X28 PRO (OpenWrt 23.05.5 / Linux 4.19.205) — Single-Command Provisioner
===========================================================================
Automates full setup of any freshly flashed ZLT X28 PRO running OpenWrt 23.05.5:
  - Interactive (or CLI) setup of root password, dedicated RSA SSH key, hostname,
    cellular APN, and Wi-Fi 6 SSIDs + strong random passwords (saved to credentials/)
  - 192 MiB LZ4 ZRAM swap + kernel TCP/UDP/conntrack/memory sysctl hardening
  - All 37 verified zero-kmod-conflict packages (Watchcat, AdBlock-Fast + GNU helpers,
    Dynamic DNS + Cloudflare, Statistics/collectd, ttyd, UPnP, WoL, iperf3, tc-tiny, irqbalance, nlbwmon, htop, jq, mtr, etc.)
  - Chocolate4U Iran GeoIP/GeoSite rules + PassWall 2 Iran Direct (incl. Shecan)
    + Zero-RAM Xray AdsBlock shunt rule (NO personal proxy subscription bundled)
  - All guards & healthchecks: dynamic PassWall 2 direct-fallback watchdog,
    Shecan anti-poisoning SNI rescue, hourly RAM/log hygiene, 4 AM safe reboot,
    Sunday auto-backup, and custom LuCI "Network -> Bandwidth Limits & QoS"
  - Standalone 2026 "NiliaCore" (Obsidian + Warm Gold) or "X28 Core" (Midnight Graphite + Cyan)
    LuCI theme with full parham.id.ir typography (DM Sans, Space Grotesk, IBM Plex Mono,
    Vazirmatn, Estedad) — zero Proton2025 dependency or external theme download required
"""

from __future__ import annotations

import argparse
import base64
import datetime
import getpass
import gzip
import os
import re
import secrets
import shutil
import string
import subprocess
import sys
import tarfile
import tempfile
import urllib.request
from pathlib import Path

PROJECT_DIR = Path(__file__).resolve().parent.parent
ASSETS_THEME_DIR = PROJECT_DIR / "assets" / "x28-core-theme"
ASSETS_NILIA_DIR = PROJECT_DIR / "assets" / "niliacore-theme"
ASSETS_STANDALONE_DIR = PROJECT_DIR / "assets" / "luci-theme-niliacore" / "root"
ASSETS_BWLIMIT_DIR = PROJECT_DIR / "assets" / "x28-bwlimit"
ASSETS_OFFLINE_DIR = PROJECT_DIR / "assets" / "offline-cache"
CREDENTIALS_DIR = PROJECT_DIR / "credentials"

OPENWRT_2305_FEEDS = [
    ("core", "https://downloads.openwrt.org/releases/23.05.5/targets/armsr/armv8/packages"),
    ("base", "https://downloads.openwrt.org/releases/23.05.5/packages/aarch64_generic/base"),
    ("luci", "https://downloads.openwrt.org/releases/23.05.5/packages/aarch64_generic/luci"),
    ("packages", "https://downloads.openwrt.org/releases/23.05.5/packages/aarch64_generic/packages"),
    ("routing", "https://downloads.openwrt.org/releases/23.05.5/packages/aarch64_generic/routing"),
    ("telephony", "https://downloads.openwrt.org/releases/23.05.5/packages/aarch64_generic/telephony"),
]

PROVISION_PACKAGES = [
    "irqbalance", "nlbwmon", "luci-app-nlbwmon", "htop",
    "luci-app-watchcat", "adblock-fast", "luci-app-adblock-fast",
    "gawk", "grep", "sed", "coreutils-sort",
    "luci-app-ttyd", "luci-app-statistics",
    "collectd-mod-cpu", "collectd-mod-memory", "collectd-mod-interface",
    "collectd-mod-load", "collectd-mod-ping", "collectd-mod-wireless",
    "iperf3", "tc-tiny", "luci-app-wol", "luci-app-upnp", "miniupnpd-iptables",
    "rpcd-mod-rrdns", "jq", "mtr-nojson", "tcpdump-mini", "bind-dig",
    "ethtool", "nano", "openssl-util", "luci-app-commands",
    "luci-app-ddns", "ddns-scripts", "ddns-scripts-services", "ddns-scripts-cloudflare",
]


def gen_password(length: int = 16, symbols: bool = True) -> str:
    alphabet = string.ascii_letters + string.digits
    if symbols:
        alphabet += "!@#%^&*-_+="
    # Guarantee complexity without shell-breaking quotes or backslashes
    while True:
        pw = "".join(secrets.choice(alphabet) for _ in range(length))
        has_u = any(c.isupper() for c in pw)
        has_l = any(c.islower() for c in pw)
        has_d = any(c.isdigit() for c in pw)
        has_s = (not symbols) or any(c in "!@#%^&*-_+=" for c in pw)
        if has_u and has_l and has_d and has_s:
            return pw


def prompt(label: str, default: str = "", secret: bool = False) -> str:
    suffix = f" [{default}]" if default else ""
    if secret:
        val = getpass.getpass(f"{label}{suffix}: ").strip()
    else:
        val = input(f"{label}{suffix}: ").strip()
    return val if val else default


def sh_quote(val: str) -> str:
    return "'" + val.replace("'", "'\"'\"'") + "'"


class RouterSSH:
    def __init__(self, host: str, user: str = "root", key_path: Path | None = None):
        self.host = host
        self.user = user
        self.key_path = key_path

    def _base_opts(self) -> list[str]:
        null_dev = "NUL" if os.name == "nt" else "/dev/null"
        opts = [
            "-o", "StrictHostKeyChecking=no",
            "-o", f"UserKnownHostsFile={null_dev}",
            "-o", "ConnectTimeout=10",
            "-o", "LogLevel=ERROR",
        ]
        if self.key_path and self.key_path.exists():
            opts += ["-i", str(self.key_path), "-o", "BatchMode=yes"]
        return opts

    def run(self, script: str, check: bool = True, stream: bool = False) -> subprocess.CompletedProcess:
        cmd = ["ssh", *self._base_opts(), f"{self.user}@{self.host}", "tr -d '\\r' | sh -s"]
        if stream:
            return subprocess.run(cmd, input=script, text=True, check=check)
        return subprocess.run(
            cmd, input=script, text=True, capture_output=True, check=check
        )

    def upload(self, local_path: Path, remote_path: str) -> None:
        cmd = ["scp", "-O", *self._base_opts(), str(local_path), f"{self.user}@{self.host}:{remote_path}"]
        subprocess.run(cmd, check=True)

    def download(self, remote_path: str, local_path: Path) -> None:
        cmd = ["scp", "-O", *self._base_opts(), f"{self.user}@{self.host}:{remote_path}", str(local_path)]
        subprocess.run(cmd, check=True)


def ensure_ssh_key(hostname: str) -> Path:
    ssh_dir = Path.home() / ".ssh"
    ssh_dir.mkdir(parents=True, exist_ok=True)
    safe_name = "".join(c if c.isalnum() or c in "-_" else "_" for c in hostname.lower())
    key_path = ssh_dir / f"x28_{safe_name}_rsa"
    if not key_path.exists():
        print(f"[*] Generating dedicated RSA SSH key: {key_path}")
        subprocess.run(
            ["ssh-keygen", "-t", "rsa", "-b", "3072", "-N", "", "-f", str(key_path), "-C", f"root@{hostname}"],
            check=True,
            stdout=subprocess.DEVNULL,
        )
    return key_path


def bootstrap_ssh_access(host: str, key_path: Path, existing_key: Path | None) -> RouterSSH:
    """Install our dedicated RSA pubkey on the router (handles fresh boot or password auth)."""
    pub_key = (key_path.with_suffix(".pub")).read_text(encoding="utf-8").strip()

    # 1. Try existing key, our generated key, or passwordless fresh-boot OpenWrt
    install_cmd = (
        f"mkdir -p /etc/dropbear && "
        f"(grep -qF {sh_quote(pub_key)} /etc/dropbear/authorized_keys 2>/dev/null "
        f"|| echo {sh_quote(pub_key)} >> /etc/dropbear/authorized_keys) && "
        f"chmod 600 /etc/dropbear/authorized_keys && echo KEY_INSTALLED"
    )
    for candidate in [existing_key, key_path]:
        if candidate and candidate.exists():
            client = RouterSSH(host, key_path=candidate)
            res = client.run("echo OK", check=False)
            if res.returncode == 0 and "OK" in res.stdout:
                print(f"[+] Connected cleanly via SSH: {candidate}")
                # Always ensure our dedicated public key is installed (fresh OpenWrt
                # accepts passwordless root login even when -i is passed!)
                client.run(install_cmd)
                return RouterSSH(host, key_path=key_path)

    null_dev = "NUL" if os.name == "nt" else "/dev/null"
    first_boot = subprocess.run(
        [
            "ssh", "-o", "StrictHostKeyChecking=no", "-o", f"UserKnownHostsFile={null_dev}",
            "-o", "BatchMode=yes", "-o", "ConnectTimeout=10", f"root@{host}", install_cmd,
        ],
        text=True, capture_output=True, check=False,
    )
    if first_boot.returncode == 0 and "KEY_INSTALLED" in first_boot.stdout:
        print(f"[+] Fresh OpenWrt passwordless login accepted; installed dedicated SSH key: {key_path}")
        return RouterSSH(host, key_path=key_path)

    # 2. Interactive password bootstrap
    print("\n[!] No authorized SSH key accepted yet on this router.")
    print("    Installing our SSH public key now (enter current router password if prompted):")
    subprocess.run(
        ["ssh", "-o", "StrictHostKeyChecking=no", "-o", f"UserKnownHostsFile={null_dev}", f"root@{host}", install_cmd],
        check=True,
    )
    client = RouterSSH(host, key_path=key_path)
    res = client.run("echo OK", check=True)
    if "OK" not in res.stdout:
        raise RuntimeError("SSH key bootstrap verification failed.")
    print(f"[+] Dedicated SSH key installed and verified: {key_path}")
    return client


def _normalize_tarinfo(ti: tarfile.TarInfo) -> tarfile.TarInfo:
    ti.uid = 0
    ti.gid = 0
    ti.uname = "root"
    ti.gname = "root"
    if ti.isdir():
        ti.mode = 0o755
    elif ti.name in {"etc/init.d/x28-bwlimit", "etc/hotplug.d/iface/96-x28-guestwifi", "usr/libexec/x28-procstat", "usr/bin/x28-adblock-update", "usr/bin/x28-pw2-adblock-sync", "usr/bin/x28-pw2-daily-update", "usr/bin/x28-pw2-bench", "usr/bin/x28-pw2-balancer-sync", "usr/bin/x28-backup-rotate", "usr/bin/x28-balance", "usr/bin/x28-diag", "usr/bin/x28-quota", "usr/bin/x28-rflog", "usr/bin/x28-tgbot", "usr/bin/x28-guestwifi", "usr/bin/x28-bootguard", "usr/bin/x28-ota", "usr/bin/x28-wol-sched", "usr/bin/x28-safemode", "usr/bin/x28-shecan-rescue", "usr/bin/x28-ledsched", "usr/bin/x28-iperfctl", "usr/bin/x28-wg-shunt", "www/cgi-bin/x28-lanspeed", "lib/netifd/proto/x28_mipc.sh", "sbin/x28-plmn-scan", "sbin/x28-modem-status", "sbin/x28-autotune"}:
        ti.mode = 0o755
    elif ti.name in {"etc/config/niliacore", "etc/config/x28_tgbot"}:
        ti.mode = 0o600
    else:
        ti.mode = 0o644
    return ti


def pack_assets(theme_preset: str = "cyan") -> Path:
    tmp_tar = Path(tempfile.gettempdir()) / "x28-core-bundle.tar.gz"
    if not ASSETS_STANDALONE_DIR.exists():
        raise FileNotFoundError(f"Missing standalone theme root: {ASSETS_STANDALONE_DIR}")

    cyan_overrides = {
        "www/luci-static/niliacore/css/niliacore.css": ASSETS_THEME_DIR / "x28core.css",
        "www/luci-static/niliacore/img/favicon.svg": ASSETS_THEME_DIR / "favicon.svg",
        "www/luci-static/niliacore/js/niliacore-fx.js": ASSETS_THEME_DIR / "x28core-fx.js",
        "www/luci-static/niliacore/js/login-particles.js": ASSETS_THEME_DIR / "login-particles.js",
        "www/luci-static/niliacore/js/custom-pages.js": ASSETS_THEME_DIR / "custom-pages.js",
        "usr/share/ucode/luci/template/themes/niliacore/footer.ut": ASSETS_THEME_DIR / "footer.ut",
        "usr/share/ucode/luci/template/themes/niliacore/sysauth.ut": ASSETS_THEME_DIR / "sysauth.ut",
    }

    with tarfile.open(tmp_tar, "w:gz") as tf:
        # 1. Full standalone NiliaCore/X28Core LuCI theme (templates ?v=28, static assets, 8 full
        #    parham.id.ir fonts, 12+ SVGs, menu-niliacore.js, router-niliacore.js, RPCD ucode/ACL
        #    helpers, commands.ut, cbi-select-input-add.htm, cascade-statistics.css, login-bg.css,
        #    x28_mipc6.js, and all patched LuCI views)
        for p in sorted(ASSETS_STANDALONE_DIR.rglob("*")):
            if not p.is_file():
                continue
            rel = p.relative_to(ASSETS_STANDALONE_DIR).as_posix()
            # Swap cyan X28 Core variant assets when deploying the cyan preset
            if theme_preset != "gold" and rel in cyan_overrides:
                override_src = cyan_overrides[rel]
                if not override_src.exists():
                    raise FileNotFoundError(f"Missing cyan theme asset: {override_src}")
                tf.add(override_src, arcname=rel, filter=_normalize_tarinfo)
            else:
                tf.add(p, arcname=rel, filter=_normalize_tarinfo)

        # 2. Bandwidth Limits & QoS native LuCI app + Process Telemetry Helper
        for rel in [
            "etc/config/x28_bwlimit",
            "etc/init.d/x28-bwlimit",
            "usr/libexec/x28-procstat",
            "usr/share/luci/menu.d/luci-app-x28-bwlimit.json",
            "usr/share/rpcd/acl.d/luci-app-x28-bwlimit.json",
            "www/luci-static/resources/view/x28_bwlimit/main.js",
        ]:
            src = ASSETS_BWLIMIT_DIR / rel
            if not src.exists():
                raise FileNotFoundError(f"Missing asset: {src}")
            tf.add(src, arcname=rel, filter=_normalize_tarinfo)

        # 3. Additional upgraded LuCI views & smart AdBlock updater not in ASSETS_STANDALONE_DIR
        extra_views = {
            "15_temperature.js": "www/luci-static/resources/view/status/include/15_temperature.js",
            "20_memory.js": "www/luci-static/resources/view/status/include/20_memory.js",
            "x28-adblock-update": "usr/bin/x28-adblock-update",
            "x28-pw2-adblock-sync": "usr/bin/x28-pw2-adblock-sync",
            "x28-pw2-daily-update": "usr/bin/x28-pw2-daily-update",
            "x28-backup-rotate": "usr/bin/x28-backup-rotate",
        }
        for src_name, dst_rel in extra_views.items():
            src = ASSETS_NILIA_DIR / src_name
            if not src.exists():
                raise FileNotFoundError(f"Missing shared LuCI asset: {src}")
            tf.add(src, arcname=dst_rel, filter=_normalize_tarinfo)
    return tmp_tar


def offline_cache_ready() -> bool:
    ipk_dir = ASSETS_OFFLINE_DIR / "ipks"
    return (
        (ipk_dir / "Packages.gz").exists()
        and any(ipk_dir.glob("*.ipk"))
        and (ASSETS_OFFLINE_DIR / "adblock-fast.dnsmasq.servers.gz").exists()
        and (ASSETS_OFFLINE_DIR / "geoip.dat").exists()
        and (ASSETS_OFFLINE_DIR / "geosite.dat").exists()
    )


def pack_offline_bundle() -> Path:
    if not offline_cache_ready():
        raise FileNotFoundError(
            f"Offline cache incomplete in {ASSETS_OFFLINE_DIR}. "
            "Run: python scripts/provision_x28.py --sync-offline-cache"
        )
    tmp_tar = Path(tempfile.gettempdir()) / "x28-offline-bundle.tar.gz"
    with tarfile.open(tmp_tar, "w:gz") as tf:
        for fname in ("adblock-fast.dnsmasq.servers.gz", "geoip.dat", "geosite.dat"):
            src = ASSETS_OFFLINE_DIR / fname
            tf.add(src, arcname=fname, filter=_normalize_tarinfo)
        ipk_dir = ASSETS_OFFLINE_DIR / "ipks"
        for p in sorted(ipk_dir.iterdir()):
            if p.is_file():
                tf.add(p, arcname=f"ipks/{p.name}", filter=_normalize_tarinfo)
    return tmp_tar


def sync_offline_cache(host: str | None = None, key_path: Path | None = None) -> int:
    """Refresh local PC offline cache (OpenWrt 23.05.5 IPKs + AdBlock cache + Iran GeoIP/GeoSite)."""
    ipk_dir = ASSETS_OFFLINE_DIR / "ipks"
    ipk_dir.mkdir(parents=True, exist_ok=True)
    print(f"[*] Refreshing offline cache in {ASSETS_OFFLINE_DIR}...")

    # 1. Refresh GeoIP & GeoSite (prefer live reference router if reachable, else GitHub directly)
    pulled_from_router = False
    if host:
        try:
            ssh = RouterSSH(host, key_path=key_path if (key_path and key_path.exists()) else None)
            if ssh.run("echo OK", check=False).returncode == 0:
                print(f"[*] Pulling fresh AdBlock cache & GeoIP/GeoSite from {host}...")
                ssh.download("/etc/adblock-fast.dnsmasq.servers.gz", ASSETS_OFFLINE_DIR / "adblock-fast.dnsmasq.servers.gz")
                ssh.download("/usr/share/v2ray/geoip.dat", ASSETS_OFFLINE_DIR / "geoip.dat")
                ssh.download("/usr/share/v2ray/geosite.dat", ASSETS_OFFLINE_DIR / "geosite.dat")
                pulled_from_router = True
        except Exception as exc:
            print(f"[!] Reference router {host} unavailable ({exc}); falling back to direct downloads...")

    if not pulled_from_router:
        for fname, url in [
            ("geoip.dat", "https://github.com/chocolate4u/Iran-v2ray-rules/releases/latest/download/geoip.dat"),
            ("geosite.dat", "https://github.com/chocolate4u/Iran-v2ray-rules/releases/latest/download/geosite.dat"),
        ]:
            print(f"[*] Downloading {fname} from GitHub...")
            (ASSETS_OFFLINE_DIR / fname).write_bytes(urllib.request.urlopen(url, timeout=120).read())
        if not (ASSETS_OFFLINE_DIR / "adblock-fast.dnsmasq.servers.gz").exists():
            print("[!] Note: connect a reference router with --host to refresh adblock-fast.dnsmasq.servers.gz.")

    # 2. Resolve & download OpenWrt 23.05.5 aarch64_generic IPKs + Packages.gz index
    skip_exact = {
        "libc", "libgcc1", "kernel", "busybox", "base-files", "uci", "ubus", "ubox",
        "procd", "rpcd", "luci-base", "libuci", "libubus", "libubox", "libblobmsg-json",
        "libjson-c", "ca-bundle", "ca-certificates", "libopenssl3", "libmbedtls12",
        "zlib", "libpthread", "librt", "libnl-tiny1", "libiwinfo", "dnsmasq", "dnsmasq-full",
        "firewall", "iptables", "ip6tables", "libip4tc2", "libip6tc2", "libxtables12",
        "curl", "libcurl4", "libnghttp2-14", "ucode", "miniupnpd-nftables", "uhttpd",
    }
    skip_prefixes = ("kmod-", "luci-mod-", "luci-lib-", "uclient-", "libuci", "libubus", "libubox", "libblobmsg", "libjson-c", "libiwinfo", "ucode-")

    catalog: dict[str, dict[str, str]] = {}
    provides: dict[str, str] = {}
    for _, base_url in OPENWRT_2305_FEEDS:
        txt = urllib.request.urlopen(f"{base_url}/Packages", timeout=30).read().decode("utf-8", "ignore")
        for block in txt.strip().split("\n\n"):
            rec: dict[str, str] = {}
            for line in block.splitlines():
                if ": " in line:
                    k, v = line.split(": ", 1)
                    rec[k.strip()] = v.strip()
            pkg = rec.get("Package")
            if not pkg or "Filename" not in rec:
                continue
            rec["_url"] = f"{base_url}/{rec['Filename']}"
            catalog[pkg] = rec
            for prov in rec.get("Provides", "").split(","):
                pv = prov.strip().split()[0] if prov.strip() else ""
                if pv and pv not in provides:
                    provides[pv] = pkg

    def is_skipped(name: str) -> bool:
        if name in PROVISION_PACKAGES:
            return False
        if name in skip_exact:
            return True
        return any(name.startswith(p) for p in skip_prefixes)

    resolved: dict[str, dict[str, str]] = {}
    queue = list(PROVISION_PACKAGES)
    while queue:
        name = queue.pop(0)
        if name in resolved:
            continue
        if name not in catalog and name in provides:
            name = provides[name]
        if name not in catalog or is_skipped(name):
            continue
        rec = catalog[name]
        resolved[name] = rec
        for d in rec.get("Depends", "").split(","):
            d = re.sub(r"\s*\(.*?\)", "", d).strip()
            if not d:
                continue
            alts = [a.strip() for a in d.split("|")]
            dep = "miniupnpd-iptables" if "miniupnpd-iptables" in alts else alts[0]
            if dep not in resolved and not is_skipped(dep):
                queue.append(dep)

    keep_files = {"Packages", "Packages.gz"}
    total_bytes = 0
    for pkg, rec in sorted(resolved.items()):
        keep_files.add(rec["Filename"])
        dest = ipk_dir / rec["Filename"]
        if not dest.exists():
            dest.write_bytes(urllib.request.urlopen(rec["_url"], timeout=30).read())
        total_bytes += dest.stat().st_size
    for old in ipk_dir.glob("*.ipk"):
        if old.name not in keep_files:
            old.unlink(missing_ok=True)

    idx_lines: list[str] = []
    for _, rec in sorted(resolved.items()):
        for k in ("Package", "Version", "Depends", "Provides", "Section", "Architecture", "Installed-Size", "Filename", "Size", "SHA256sum", "Description"):
            if k in rec:
                idx_lines.append(f"{k}: {rec[k]}")
        idx_lines.append("")
    idx_text = "\n".join(idx_lines)
    (ipk_dir / "Packages").write_text(idx_text, encoding="utf-8", newline="\n")
    (ipk_dir / "Packages.gz").write_bytes(gzip.compress(idx_text.encode("utf-8")))
    print(f"[+] Offline cache ready: {len(resolved)} IPKs ({total_bytes / 1024 / 1024:.2f} MiB) + AdBlock cache + GeoIP/GeoSite.")
    return 0


def build_remote_script(cfg: dict[str, object], svg_b64: str) -> str:
    q = sh_quote
    offline = bool(cfg.get("offline", False))
    reset_before = bool(cfg.get("reset_before", False))
    reset_pw_subs = bool(cfg.get("reset_passwall_subs", False))
    apn_block = ""
    if cfg["apn"]:
        apn_block = f"""
uci set network.wan.apn={q(str(cfg["apn"]))}
"""

    reset_block = ""
    if reset_before:
        pw_sub_reset = ""
        if reset_pw_subs:
            pw_sub_reset = """
while uci -q delete passwall2.@subscribe_list[0]; do :; done
for n in $(uci show passwall2 2>/dev/null | awk -F'[.=]' '/=nodes$/{print $2}'); do
  [ "$n" = "iran_shunt" ] || uci -q delete "passwall2.${n}" || true
done
"""
        reset_block = f"""
echo "[0/9] Resetting previous custom scripts, cron, AdBlock lists, commands & theme (preserving SIM/LAN/SSH & firmware x28-* services)..."
for p in $(pgrep -f 'adblock-fast' 2>/dev/null); do [ "$p" != "$$" ] && kill -9 "$p" 2>/dev/null || true; done
killall -9 curl 2>/dev/null || true
rm -rf /var/run/adblock-fast/* /dev/shm/adblock-fast.* /etc/adblock-fast.dnsmasq.servers.gz
/etc/init.d/x28-bwlimit stop >/dev/null 2>&1 || true
/etc/init.d/x28-bwlimit disable >/dev/null 2>&1 || true
# Remove ONLY our own custom scripts — NEVER touch upstream /rom/etc/init.d/x28-* hardware daemons!
rm -f /usr/bin/x28-pw2-watchdog /usr/bin/x28-pw2-adblock-sync /usr/bin/x28-pw2-daily-update /usr/bin/x28-adblock-update /usr/bin/x28-shecan-rescue /usr/bin/x28-swap-clean /usr/bin/x28-diag-status /usr/bin/x28-maint /usr/bin/x28-wan-recover /usr/bin/x28-backup-rotate
rm -f /etc/init.d/x28-bwlimit /etc/init.d/x28-sysinfo /etc/init.d/zram_x28 /etc/sysctl.d/99-x28-opt.conf /etc/hotplug.d/iface/15-x28-rps /etc/hotplug.d/iface/16-x28-wan-reset /etc/hotplug.d/iface/99-x28-shecan-rescue /usr/libexec/x28-procstat /etc/profile.d/99-x28-motd.sh /etc/x28-pw2-probe.json /tmp/x28-pw2-probe.json
# Self-heal any missing upstream /rom/etc/init.d/x28-* hardware init scripts
for f in /rom/etc/init.d/x28-*; do
  [ -f "$f" ] || continue
  b="$(basename "$f")"
  [ -f "/etc/init.d/$b" ] || cp -a "$f" "/etc/init.d/$b"
done
rm -rf /www/luci-static/proton2025 /usr/share/ucode/luci/template/themes/proton2025 /etc/config/proton2025 /usr/libexec/proton2025-locale
rm -rf /www/luci-static/niliacore /usr/share/ucode/luci/template/themes/niliacore /etc/config/niliacore
rm -rf /var/run/adblock-fast/* /etc/adblock-fast.dnsmasq.servers.gz /tmp/luci-indexcache* /tmp/luci-modulecache*
: > /etc/crontabs/root
[ -f /etc/firewall.user ] && sed -i '/x28-shecan-rescue/d' /etc/firewall.user 2>/dev/null || true
[ -f /usr/share/passwall2/iptables.sh ] && sed -i '/x28-shecan-rescue/d' /usr/share/passwall2/iptables.sh 2>/dev/null || true
while uci -q delete luci.@command[0]; do :; done
uci commit luci 2>/dev/null || true
while uci -q delete adblock-fast.@file_url[0]; do :; done
uci -q delete adblock-fast.config.allowed_domain || true
uci -q delete adblock-fast.config.blocked_domain || true
uci commit adblock-fast 2>/dev/null || true
uci -q delete passwall2.Iran || true
uci -q delete passwall2.AdsBlock || true
uci -q delete passwall2.iran_shunt || true{pw_sub_reset}
uci commit passwall2 2>/dev/null || true
"""

    pkg_list_str = " ".join(PROVISION_PACKAGES)
    if offline:
        pkg_block = f"""echo "[3/9] Installing verified packages 100% OFFLINE from local IPK repository (zero router internet needed)..."
mkdir -p /tmp/x28-offline
tar -xzf /tmp/x28-offline-bundle.tar.gz -C /tmp/x28-offline
cat << 'OEOF' > /tmp/opkg-offline.conf
dest root /
dest ram /tmp
lists_dir ext /tmp/opkg-offline-lists
option overlay_root /overlay
src/gz local_x28 file:///tmp/x28-offline/ipks
OEOF
mkdir -p /tmp/opkg-offline-lists
cp -f /tmp/x28-offline/ipks/Packages.gz /tmp/opkg-offline-lists/local_x28

# Pre-swap miniupnpd-nftables -> local miniupnpd-iptables if present
if opkg list-installed | grep -q '^miniupnpd-nftables '; then
  /etc/init.d/miniupnpd stop >/dev/null 2>&1 || true
  opkg remove --force-depends miniupnpd-nftables >/dev/null 2>&1 || true
fi

MISSING_PKGS=""
for pkg in {pkg_list_str}; do
  opkg list-installed | grep -q "^${{pkg}} " || MISSING_PKGS="$MISSING_PKGS $pkg"
done
if [ -n "$MISSING_PKGS" ]; then
  opkg -f /tmp/opkg-offline.conf install $MISSING_PKGS >/dev/null 2>&1 || {{
    for pkg in $MISSING_PKGS; do
      opkg list-installed | grep -q "^${{pkg}} " && continue
      opkg -f /tmp/opkg-offline.conf install "$pkg" >/dev/null 2>&1 || echo "  [!] Offline package skip: $pkg"
    done
  }}
fi
rm -rf /tmp/x28-offline/ipks /tmp/opkg-offline-lists /tmp/opkg-offline.conf"""
        geo_block = """echo "[4/9] Installing pre-cached Chocolate4U Iran GeoIP/GeoSite OFFLINE & PassWall 2 IR/Ads/Shecan rules..."
mkdir -p /usr/share/v2ray
cp -f /tmp/x28-offline/geoip.dat /usr/share/v2ray/geoip.dat
cp -f /tmp/x28-offline/geosite.dat /usr/share/v2ray/geosite.dat
chmod 644 /usr/share/v2ray/geoip.dat /usr/share/v2ray/geosite.dat"""
        adb_activate_block = """for p in $(pgrep -f 'adblock-fast' 2>/dev/null); do [ "$p" != "$$" ] && kill -9 "$p" 2>/dev/null || true; done
rm -rf /var/run/adblock-fast/* /dev/shm/adblock-fast.*
cp -f /tmp/x28-offline/adblock-fast.dnsmasq.servers.gz /etc/adblock-fast.dnsmasq.servers.gz
chmod 644 /etc/adblock-fast.dnsmasq.servers.gz
rm -rf /tmp/x28-offline /tmp/x28-offline-bundle.tar.gz
uci commit adblock-fast
/etc/init.d/adblock-fast enable
/etc/init.d/adblock-fast start on_boot >/dev/null 2>&1 || true"""
        wan_check_block = """echo "Iran Direct Test: (offline mode — skipped live WAN curl check)" """
    else:
        pkg_block = f"""echo "[3/9] Installing verified lightweight OpenWrt packages (zero kmod conflicts)..."
opkg update >/dev/null 2>&1
opkg install {pkg_list_str} >/dev/null 2>&1

# Swap miniupnpd-nftables -> miniupnpd-iptables (firmware uses fw3/iptables on Linux 4.19.205; zero kmod-* touched)
if opkg list-installed | grep -q '^miniupnpd-nftables '; then
  /etc/init.d/miniupnpd stop >/dev/null 2>&1 || true
  opkg remove --force-depends miniupnpd-nftables >/dev/null 2>&1 || true
  opkg install --nodeps miniupnpd-iptables >/dev/null 2>&1 || true
fi"""
        geo_block = """echo "[4/9] Updating Chocolate4U Iran GeoIP/GeoSite & PassWall 2 IR/Ads/Shecan rules (NO subscription)..."
mkdir -p /tmp/v2ray-new /usr/share/v2ray
curl -4 -fSL --retry 2 --max-time 120 -o /tmp/v2ray-new/geoip.dat \\
  "https://github.com/chocolate4u/Iran-v2ray-rules/releases/latest/download/geoip.dat"
curl -4 -fSL --retry 2 --max-time 120 -o /tmp/v2ray-new/geosite.dat \\
  "https://github.com/chocolate4u/Iran-v2ray-rules/releases/latest/download/geosite.dat"
mv /tmp/v2ray-new/geoip.dat /usr/share/v2ray/geoip.dat
mv /tmp/v2ray-new/geosite.dat /usr/share/v2ray/geosite.dat
rmdir /tmp/v2ray-new 2>/dev/null || true"""
        adb_activate_block = """uci commit adblock-fast
/etc/init.d/adblock-fast enable
/etc/init.d/adblock-fast dl >/dev/null 2>&1 || true"""
        wan_check_block = """echo "Iran Direct Test (aparat.com): HTTP $(curl -4 -sS --max-time 8 -o /dev/null -w '%{{http_code}}' https://www.aparat.com)" """

    pc_utc = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M:%S")
    return f"""#!/bin/sh
set -e

echo "============================================================"
echo "  X28 Core Automated Provisioning (OpenWrt 23.05.5 / 4.19)"
echo "  Mode: {"100% OFFLINE (Local PC Cache)" if offline else "ONLINE"} | Clean Reset: {"YES" if reset_before else "NO"}"
echo "============================================================"
{reset_block}
echo "[1/9] System identity, root password, timezone, WAN & Wi-Fi 6..."
uci set system.@system[0].hostname={q(cfg["hostname"])}
uci set system.@system[0].timezone='IRST-3:30'
uci set system.@system[0].zonename='Asia/Tehran'
uci set system.@system[0].conloglevel='4'
uci set system.@system[0].cronloglevel='9'
uci set system.@system[0].log_size='512'
uci set system.@system[0].zram_comp_algo='lz4'
uci commit system
date -u -s {q(pc_utc)} >/dev/null 2>&1 || true
echo "4 4 1 4" > /proc/sys/kernel/printk 2>/dev/null || true
/etc/init.d/system reload || true
/etc/init.d/log restart >/dev/null 2>&1 || true
echo {q(cfg["hostname"])} > /proc/sys/kernel/hostname

# Silence atcid & ql_ril_service procd stdout/stderr debug floods (prevents 11s logd wipe)
if [ -f /etc/init.d/atcid ]; then
  sed -i 's/procd_set_param stdout 1/procd_set_param stdout 0/g; s/procd_set_param stderr 1/procd_set_param stderr 0/g; s/core="unlimited"/core="0"/g' /etc/init.d/atcid
  /etc/init.d/atcid restart >/dev/null 2>&1 || true
fi
if [ -f /etc/init.d/ql_ril_service ]; then
  sed -i 's/procd_set_param stdout 1/procd_set_param stdout 0/g; s/procd_set_param stderr 1/procd_set_param stderr 0/g' /etc/init.d/ql_ril_service
fi

# Prevent netifd 100ms CPU/log storm when NO SIM card is inserted or SIM has no auto-APN (load 6.2 -> 0.02)
if [ -f /lib/netifd/proto/x28_mipc.sh ] && ! grep -q 'MIPC_SIM_STATUS_NOT_INSERT' /lib/netifd/proto/x28_mipc.sh; then
  awk '/SIM_NOT_READY; return 1 ;;/ && !done {{
    print "  MIPC_SIM_STATUS_NOT_INSERT)"
    printf "   proto_notify_error %c%cinterface%c NO_SIM_INSERTED\\n", 34, 36, 34
    print "   sleep 30; return 1 ;;"
    done=1
  }}
  /NO_SIM_APN; return 1 ;;/ {{
    sub(/NO_SIM_APN; return 1 ;;/, "NO_SIM_APN; sleep 30; return 1 ;;")
  }}
  {{ print }}' /lib/netifd/proto/x28_mipc.sh > /tmp/x28_mipc.sh.new \
    && mv -f /tmp/x28_mipc.sh.new /lib/netifd/proto/x28_mipc.sh \
    && chmod 755 /lib/netifd/proto/x28_mipc.sh
fi

# Modern ANSI Obsidian & Warm Gold OpenWrt SSH / ttyd Banner + Dynamic Hostname MOTD
cat << 'BGEN' > /tmp/gen-x28-banner.sh
#!/bin/sh
G="$(printf '\\033[38;5;221m')"
W="$(printf '\\033[1;37m')"
R="$(printf '\\033[0m')"
cat << EOF > /etc/banner

  ${{G}} ██████╗ ██████╗ ███████╗███╗   ██╗${{R}}${{W}}██╗    ██╗██████╗ ████████╗${{R}}
  ${{G}}██╔═══██╗██╔══██╗██╔════╝████╗  ██║${{R}}${{W}}██║    ██║██╔══██╗╚══██╔══╝${{R}}
  ${{G}}██║   ██║██████╔╝█████╗  ██╔██╗ ██║${{R}}${{W}}██║ █╗ ██║██████╔╝   ██║   ${{R}}
  ${{G}}██║   ██║██╔═══╝ ██╔══╝  ██║╚██╗██║${{R}}${{W}}██║███╗██║██╔══██╗   ██║   ${{R}}
  ${{G}}╚██████╔╝██║     ███████╗██║ ╚████║${{R}}${{W}}╚███╔███╔╝██║  ██║   ██║   ${{R}}
  ${{G}} ╚═════╝ ╚═╝     ╚══════╝╚═╝  ╚═══╝${{R}}${{W}} ╚══╝╚══╝ ╚═╝  ╚═╝   ╚═╝   ${{R}}
EOF
BGEN
sh /tmp/gen-x28-banner.sh
rm -f /tmp/gen-x28-banner.sh

mkdir -p /etc/profile.d
cat << 'MOTDEOF' > /etc/profile.d/99-x28-motd.sh
case "$-" in *i*)
  _host="$(uname -n 2>/dev/null || echo OpenWrt)"
  _model="$(cat /tmp/sysinfo/model 2>/dev/null || tr -d '\\0' < /proc/device-tree/model 2>/dev/null || echo 'OpenWrt Router')"
  _ver="$(. /etc/openwrt_release 2>/dev/null && echo "$DISTRIB_RELEASE" || echo 23.05.5)"
  _up="$(awk '{{d=int($1/86400); h=int(($1%86400)/3600); m=int(($1%3600)/60); if(d>0) printf "%dd %dh %dm", d, h, m; else if(h>0) printf "%dh %dm", h, m; else printf "%dm", m}}' /proc/uptime 2>/dev/null)"
  _mem="$(awk '/MemAvailable:/{{printf "%d MiB", $2/1024}}' /proc/meminfo 2>/dev/null)"
  _tmp="$(cat /sys/class/thermal/thermal_zone*/temp 2>/dev/null | awk 'BEGIN{{m=0}} {{if($1+0>m) m=$1+0}} END{{if(m>0) printf "%.1f°C", m/1000; else printf "n/a"}}')"
  printf '  \\033[38;5;244m──────────────────────────────────────────────────────────────\\033[0m\\n'
  printf '  \\033[38;5;221m◆\\033[0m \\033[1;37m%s\\033[0m  \\033[38;5;244m·\\033[0m  %s  \\033[38;5;244m·\\033[0m  OpenWrt %s\\n' "$_host" "$_model" "$_ver"
  printf '  \\033[38;5;179mParham Ghafouri\\033[0m  \\033[38;5;244m·\\033[0m  parham@live.com  \\033[38;5;244m·\\033[0m  parham.id.ir\\n'
  printf '  \\033[38;5;244m──────────────────────────────────────────────────────────────\\033[0m\\n'
  printf '  \\033[38;5;244mUptime:\\033[0m \\033[1;37m%s\\033[0m  \\033[38;5;244m|\\033[0m  \\033[38;5;244mRAM Free:\\033[0m \\033[1;37m%s\\033[0m  \\033[38;5;244m|\\033[0m  \\033[38;5;244mSoC Temp:\\033[0m \\033[38;5;221m%s\\033[0m\\n\\n' "$_up" "$_mem" "$_tmp"
  unset _host _model _ver _up _mem _tmp
;; esac
MOTDEOF
chmod 644 /etc/profile.d/99-x28-motd.sh
grep -qxF '/etc/banner' /etc/sysupgrade.conf 2>/dev/null || echo '/etc/banner' >> /etc/sysupgrade.conf
grep -qxF '/etc/profile.d/99-x28-motd.sh' /etc/sysupgrade.conf 2>/dev/null || echo '/etc/profile.d/99-x28-motd.sh' >> /etc/sysupgrade.conf
grep -qxF '/lib/netifd/proto/x28_mipc.sh' /etc/sysupgrade.conf 2>/dev/null || echo '/lib/netifd/proto/x28_mipc.sh' >> /etc/sysupgrade.conf

# LAN-scope SSH binding (defense-in-depth so Dropbear never listens on WAN)
uci set dropbear.@dropbear[0].Interface='lan'
uci commit dropbear
/etc/init.d/dropbear reload >/dev/null 2>&1 || true

# Dynamically detect exact hardware model (ZLT X28 PRO vs ZLT X28 via RTL8226 2.5G PHY, or preserve other boards)
cat << 'SYSEOF' > /etc/init.d/x28-sysinfo
#!/bin/sh /etc/rc.common
START=11
start() {{
  mkdir -p /tmp/sysinfo
  DT_MODEL="$(tr -d '\\0' < /proc/device-tree/model 2>/dev/null || true)"
  case "$DT_MODEL" in
    *evb6890*|*mt6890*|*MT6890*)
      if ls -d '/sys/bus/mdio_bus/drivers/RTL8226 2.5Gbps PHY'/mdio-bus:* >/dev/null 2>&1; then
        echo 'ZLT X28 PRO 5G CPE (MT6890 / T750)' > /tmp/sysinfo/model
      else
        echo 'ZLT X28 5G CPE (MT6890 / T750)' > /tmp/sysinfo/model
      fi
      ;;
    "")
      echo 'OpenWrt 5G Router' > /tmp/sysinfo/model
      ;;
    *)
      echo "$DT_MODEL" > /tmp/sysinfo/model
      ;;
  esac
}}
SYSEOF
chmod +x /etc/init.d/x28-sysinfo
/etc/init.d/x28-sysinfo enable
/etc/init.d/x28-sysinfo start

# Set root / LuCI / SSH password
printf '%s\\n%s\\n' {q(cfg["root_pass"])} {q(cfg["root_pass"])} | passwd root >/dev/null 2>&1

# Cellular WAN: IPv4 only (iptype=1 for x28_mipc) + Roaming OFF by default + optional APN + Multi-Core RPS Packet Steering
uci set network.wan.iptype='1'
uci set network.wan.roaming='0'
{apn_block}
uci set network.globals=globals
uci set network.globals.packet_steering='1'
uci commit network

mkdir -p /usr/libexec/platform /tmp/log
cat << 'RPSEOF' > /usr/libexec/platform/packet-steering.sh
#!/bin/sh
NPROCS="$(grep -c "^processor.*:" /proc/cpuinfo 2>/dev/null || echo 4)"
[ "$NPROCS" -gt 1 ] || exit 0
PROC_MASK="$(printf '%x' "$(( (1 << NPROCS) - 1 ))")"
echo 32768 > /proc/sys/net/core/rps_sock_flow_entries 2>/dev/null || true
for dev in eth0 eth1 br-lan ra0 rai0 apcli0 apclii0 ccmni0 ccmni1 ccmni2 ccmni3 ccmni4 ccmni5 ccmni6 ccmni7; do
  [ -d "/sys/class/net/$dev/queues" ] || continue
  for q in /sys/class/net/"$dev"/queues/rx-*; do
    [ -e "$q/rps_cpus" ] && echo "$PROC_MASK" > "$q/rps_cpus" 2>/dev/null || true
    [ -e "$q/rps_flow_cnt" ] && echo 4096 > "$q/rps_flow_cnt" 2>/dev/null || true
  done
  for q in /sys/class/net/"$dev"/queues/tx-*; do
    [ -e "$q/xps_cpus" ] && echo "$PROC_MASK" > "$q/xps_cpus" 2>/dev/null || true
  done
done
RPSEOF
chmod 755 /usr/libexec/platform/packet-steering.sh
cat << 'HPEOF' > /etc/hotplug.d/iface/15-x28-rps
#!/bin/sh
[ "$ACTION" = "ifup" ] || exit 0
/usr/libexec/platform/packet-steering.sh >/dev/null 2>&1 || true
HPEOF
chmod 755 /etc/hotplug.d/iface/15-x28-rps
/etc/init.d/packet_steering enable 2>/dev/null || true
/etc/init.d/packet_steering reload 2>/dev/null || /usr/libexec/platform/packet-steering.sh

# Wi-Fi 6 optimization: enable both radios, Country US (160 MHz), WPA2-PSK CCMP
uci set wireless.radio_2g.disabled='0'
uci set wireless.radio_2g.country='US'
uci set wireless.radio_2g.channel='11'
uci set wireless.radio_2g.txpower='100'
uci set wireless.radio_5g.disabled='0'
uci set wireless.radio_5g.country='US'
uci set wireless.radio_5g.channel='auto'
uci set wireless.radio_5g.htmode='HE160'
uci set wireless.radio_5g.txpower='100'

for iface in $(uci show wireless | sed -n "s/^wireless\\.\\([^.]*\\)=wifi-iface$/\\1/p"); do
  dev="$(uci -q get wireless.${{iface}}.device || true)"
  uci set "wireless.${{iface}}.disabled=0"
  uci set "wireless.${{iface}}.encryption=psk2+ccmp"
  uci set "wireless.${{iface}}.key="{q(cfg["wifi_pass"])}
  if [ "$dev" = "radio_2g" ]; then
    uci set "wireless.${{iface}}.ssid="{q(cfg["ssid_2g"])}
  elif [ "$dev" = "radio_5g" ]; then
    uci set "wireless.${{iface}}.ssid="{q(cfg["ssid_5g"])}
  fi
done
uci commit wireless

echo "[2/9] Enabling 192 MiB LZ4 ZRAM swap, kernel sysctls & instant IPv4 DNS..."
cat << 'ZEOF' > /etc/init.d/zram_x28
#!/bin/sh /etc/rc.common
START=15
start() {{
  [ -b /dev/zram0 ] || return 0
  grep -q zram0 /proc/swaps && return 0
  echo 1 > /sys/block/zram0/reset 2>/dev/null || true
  echo lz4 > /sys/block/zram0/comp_algorithm 2>/dev/null || true
  echo 201326592 > /sys/block/zram0/disksize
  mkswap /dev/zram0 >/dev/null 2>&1
  swapon -p 100 /dev/zram0
  sysctl -w vm.swappiness=20 >/dev/null 2>&1
}}
stop() {{
  swapoff /dev/zram0 2>/dev/null || true
}}
ZEOF
chmod +x /etc/init.d/zram_x28
/etc/init.d/zram_x28 enable
/etc/init.d/zram_x28 start

cat << 'SEOF' > /etc/sysctl.d/99-x28-opt.conf
# X28 Core Network & Memory Optimizations
net.core.rmem_max=4194304
net.core.wmem_max=4194304
net.core.rmem_default=262144
net.core.wmem_default=262144
net.ipv4.tcp_rmem=4096 131072 4194304
net.ipv4.tcp_wmem=4096 65536 4194304
net.ipv4.tcp_fastopen=3
net.ipv4.tcp_mtu_probing=1
net.netfilter.nf_conntrack_tcp_timeout_established=1800
net.netfilter.nf_conntrack_tcp_timeout_time_wait=30
net.netfilter.nf_conntrack_tcp_timeout_close_wait=30
net.netfilter.nf_conntrack_tcp_timeout_fin_wait=30
vm.vfs_cache_pressure=150
vm.swappiness=20
vm.min_free_kbytes=16384
SEOF
sysctl -p /etc/sysctl.d/99-x28-opt.conf >/dev/null

uci set dhcp.@dnsmasq[0].port='53'
uci set dhcp.@dnsmasq[0].filter_aaaa='1'
uci set dhcp.@dnsmasq[0].cachesize='8192'
uci commit dhcp
/etc/init.d/dnsmasq restart >/dev/null 2>&1

{pkg_block}

/etc/init.d/irqbalance enable && /etc/init.d/irqbalance restart >/dev/null 2>&1
/etc/init.d/nlbwmon enable && /etc/init.d/nlbwmon restart >/dev/null 2>&1
# Keep Dynamic DNS disabled by default (zero idle CPU/RAM until a user configures a DDNS entry)
if [ -x /etc/init.d/ddns ]; then
  /etc/init.d/ddns disable >/dev/null 2>&1 || true
  /etc/init.d/ddns stop >/dev/null 2>&1 || true
fi

{geo_block}

mkdir -p /usr/share/xray
ln -sf ../v2ray/geoip.dat /usr/share/xray/geoip.dat
ln -sf ../v2ray/geosite.dat /usr/share/xray/geosite.dat

uci set passwall2.@global_rules[0].geoip_url='https://github.com/chocolate4u/Iran-v2ray-rules/releases/latest/download/geoip.dat'
uci set passwall2.@global_rules[0].geosite_url='https://github.com/chocolate4u/Iran-v2ray-rules/releases/latest/download/geosite.dat'
uci set passwall2.@global_rules[0].auto_update='1'
uci set passwall2.@global_rules[0].week_update='7'
uci set passwall2.@global_rules[0].time_update='5'
uci set passwall2.@global_rules[0].geosite_update='1'
uci set passwall2.@global_rules[0].geoip_update='1'

uci set passwall2.@global[0].log_node='0'
uci set passwall2.@global[0].loglevel='error'
uci set passwall2.@global[0].dns_redirect='1'
uci set passwall2.@global_xray[0].sniffing_override_dest='1'
if [ -f /usr/share/passwall2/domains_excluded ] && ! grep -qx 'check.shecan.ir' /usr/share/passwall2/domains_excluded; then
  echo 'check.shecan.ir' >> /usr/share/passwall2/domains_excluded
fi

# Remove upstream CN/RU shunt rules and unused sample nodes so only IR rules exist by default
for _s in DirectFront ProxyFront DirectGame ProxyGame CN Russia_Block Russia examplenode rulenode; do
  uci -q delete "passwall2.${{_s}}" || true
done

# Iran Direct shunt rule (IR group, includes Shecan & Iranian Smart-DNS domains/IPs)
uci set passwall2.Iran='shunt_rules'
uci set passwall2.Iran.remarks='Iran & Shecan Direct'
uci set passwall2.Iran.group='IR'
uci set passwall2.Iran.network='tcp,udp'
uci set passwall2.Iran.domain_list='geosite:ir
geosite:category-ir
regexp:.*\\.ir$
domain:shecan.ir
domain:shecan.org
domain:403.online
domain:electro-team.ir
domain:radar.game
domain:begzar.ir'
uci set passwall2.Iran.ip_list='geoip:ir
geoip:private
178.22.122.100/32
178.22.122.101/32
185.51.200.2/32
185.51.200.1/32
10.202.10.202/32
10.202.10.102/32
10.202.10.10/32
10.202.10.11/32
78.157.42.100/32
78.157.42.101/32
185.55.226.26/32
185.55.225.25/32'

# Zero-RAM Xray Ads & Malware Blackhole shunt rule (IR group)
uci set passwall2.AdsBlock='shunt_rules'
uci set passwall2.AdsBlock.remarks='Ads & Malware Block'
uci set passwall2.AdsBlock.group='IR'
uci set passwall2.AdsBlock.network='tcp,udp'
uci set passwall2.AdsBlock.domain_list='geosite:category-ads-all
geosite:malware
geosite:phishing'
uci set passwall2.AdsBlock.ip_list='geoip:malware
geoip:phishing'

# Clean Iran Split-Tunnel Shunt node ready for user's own proxy node later
# (defaults to _direct so internet works out of the box with zero subscription configured)
uci set passwall2.iran_shunt='nodes'
uci set passwall2.iran_shunt.remarks='Iran Shunt (Ready for Proxy)'
uci set passwall2.iran_shunt.type='Xray'
uci set passwall2.iran_shunt.protocol='_shunt'
uci set passwall2.iran_shunt.shunt_group='IR'
uci set passwall2.iran_shunt.domainStrategy='IPIfNonMatch'
uci set passwall2.iran_shunt.domainMatcher='hybrid'
uci set passwall2.iran_shunt.Iran='_direct'
uci set passwall2.iran_shunt.AdsBlock='_blackhole'
uci set passwall2.iran_shunt.default_node='_direct'
uci set passwall2.iran_shunt.preproxy_enabled='0'

uci set passwall2.@global[0].node='iran_shunt'
uci set passwall2.@global[0].enabled='1'
uci commit passwall2

echo "[5/9] Configuring AdBlock-Fast (15 curated 100%-active HaGeZi Multi PRO, TIF, Popup, DoH, OEM, Malware & Iranian lists)..."
if ! grep -q 'strip-empty-allowed-domain' /etc/init.d/adblock-fast; then
  sed -i '/\\$(sed.*\\$A_TMP/a\\	allowed_domain="$(printf "%s" "$allowed_domain" | sed "/^[[:space:]]*\\$/d")" # strip-empty-allowed-domain' /etc/init.d/adblock-fast
fi

uci set adblock-fast.config.enabled='1'
uci set adblock-fast.config.config_update_enabled='0'
uci set adblock-fast.config.download_timeout='15'
uci set adblock-fast.config.force_dns='1'
uci set adblock-fast.config.canary_domains_mozilla='1'
uci set adblock-fast.config.canary_domains_icloud='0'
uci set adblock-fast.config.dns='dnsmasq.servers'
uci -q delete adblock-fast.config.dnsmasq_instance || true
uci add_list adblock-fast.config.dnsmasq_instance='*'
uci set adblock-fast.config.compressed_cache='1'
uci set adblock-fast.config.compressed_cache_dir='/etc'
uci set adblock-fast.config.procd_boot_delay='25'
uci set adblock-fast.config.parallel_downloads='0'
uci -q delete adblock-fast.config.allowed_domain || true
for d in cdn.jsdelivr.net raw.githubusercontent.com malware-filter.gitlab.io shecan.ir 403.online electro-team.ir radar.game; do
  uci add_list "adblock-fast.config.allowed_domain=${{d}}"
done
uci -q delete adblock-fast.config.blocked_domain || true
uci add_list adblock-fast.config.blocked_domain='ad.doubleclick.net'

# Remove all stock/disabled file_url entries and install ONLY the 15 verified active 2026 lists
while uci -q delete adblock-fast.@file_url[0]; do :; done

add_adb_list() {{
  local name="$1" url="$2" size="$3"
  local s=$(uci add adblock-fast file_url)
  uci set "adblock-fast.${{s}}.name=${{name}}"
  uci set "adblock-fast.${{s}}.url=${{url}}"
  uci set "adblock-fast.${{s}}.size=${{size}}"
  uci set "adblock-fast.${{s}}.action=block"
  uci set "adblock-fast.${{s}}.enabled=1"
}}
add_adb_list 'HaGeZi - Multi PRO (Ads, Trackers & Telemetry)' 'https://raw.githubusercontent.com/hagezi/dns-blocklists/main/wildcard/pro-onlydomains.txt' '4813429'
add_adb_list 'HaGeZi - Threat Intelligence Feeds (Mini)' 'https://raw.githubusercontent.com/hagezi/dns-blocklists/main/wildcard/tif.mini-onlydomains.txt' '2401756'
add_adb_list 'HaGeZi - Popup Ads & Malvertising' 'https://raw.githubusercontent.com/hagezi/dns-blocklists/main/wildcard/popupads-onlydomains.txt' '1348370'
add_adb_list 'DandelionSprout - Anti-Malware & Scam' 'https://raw.githubusercontent.com/DandelionSprout/adfilt/master/Alternate%20versions%20Anti-Malware%20List/AntiMalwareHosts.txt' '397408'
add_adb_list 'Malware-Filter - Phishing Domains' 'https://malware-filter.gitlab.io/malware-filter/phishing-filter-domains.txt' '386931'
add_adb_list 'HaGeZi - Fake & Scam Domains' 'https://raw.githubusercontent.com/hagezi/dns-blocklists/main/wildcard/fake-onlydomains.txt' '170763'
add_adb_list 'HaGeZi - Encrypted DNS / DoH Bypass Block' 'https://raw.githubusercontent.com/hagezi/dns-blocklists/main/wildcard/doh-onlydomains.txt' '64314'
add_adb_list 'URLHaus - Active Malware & Botnet' 'https://malware-filter.gitlab.io/malware-filter/urlhaus-filter-domains-online.txt' '41738'
add_adb_list 'HaGeZi - Badware Hoster' 'https://raw.githubusercontent.com/hagezi/dns-blocklists/main/wildcard/hoster-onlydomains.txt' '16655'
add_adb_list 'HaGeZi - Native Tracker (Oppo & Realme)' 'https://raw.githubusercontent.com/hagezi/dns-blocklists/main/wildcard/native.oppo-realme-onlydomains.txt' '15704'
add_adb_list 'HaGeZi - Native Tracker (Windows & Office)' 'https://raw.githubusercontent.com/hagezi/dns-blocklists/main/wildcard/native.winoffice-onlydomains.txt' '13067'
add_adb_list 'HaGeZi - Native Tracker (Amazon)' 'https://raw.githubusercontent.com/hagezi/dns-blocklists/main/wildcard/native.amazon-onlydomains.txt' '11493'
add_adb_list 'PersianBlocker (Iranian Ads & Trackers)' 'https://raw.githubusercontent.com/MasterKia/PersianBlocker/main/PersianBlockerHosts.txt' '11459'
add_adb_list 'HaGeZi - Native Tracker (Samsung)' 'https://raw.githubusercontent.com/hagezi/dns-blocklists/main/wildcard/native.samsung-onlydomains.txt' '6137'
add_adb_list 'HaGeZi - Native Tracker (Apple)' 'https://raw.githubusercontent.com/hagezi/dns-blocklists/main/wildcard/native.apple-onlydomains.txt' '3262'
{adb_activate_block}

echo "[6/9] Deploying custom guards, Bandwidth Limits & QoS UI, Watchcat, Statistics, ttyd & UPnP..."
tar -xzf /tmp/x28-core-bundle.tar.gz -C /
sed -i 's/\\r$//' /usr/libexec/x28-procstat /etc/init.d/x28-bwlimit /etc/hotplug.d/iface/96-x28-guestwifi /usr/bin/x28-adblock-update /usr/bin/x28-pw2-adblock-sync /usr/bin/x28-pw2-daily-update /usr/bin/x28-backup-rotate /usr/bin/x28-balance /usr/bin/x28-bootguard /usr/bin/x28-diag /usr/bin/x28-guestwifi /usr/bin/x28-ota /usr/bin/x28-pw2-balancer-sync /usr/bin/x28-pw2-bench /usr/bin/x28-quota /usr/bin/x28-rflog /usr/bin/x28-tgbot /usr/bin/x28-wol-sched /usr/bin/x28-safemode /usr/bin/x28-shecan-rescue /usr/bin/x28-ledsched /usr/bin/x28-iperfctl /usr/bin/x28-wg-shunt /www/cgi-bin/x28-lanspeed /lib/netifd/proto/x28_mipc.sh /sbin/x28-plmn-scan /sbin/x28-modem-status /sbin/x28-autotune 2>/dev/null || true
chmod 755 /etc/init.d/x28-bwlimit /usr/libexec/x28-procstat /usr/bin/x28-adblock-update /usr/bin/x28-pw2-adblock-sync /usr/bin/x28-pw2-daily-update /usr/bin/x28-backup-rotate /usr/bin/x28-balance /usr/bin/x28-bootguard /usr/bin/x28-diag /usr/bin/x28-guestwifi /usr/bin/x28-ota /usr/bin/x28-pw2-balancer-sync /usr/bin/x28-pw2-bench /usr/bin/x28-quota /usr/bin/x28-rflog /usr/bin/x28-tgbot /usr/bin/x28-wol-sched /usr/bin/x28-safemode /usr/bin/x28-shecan-rescue /usr/bin/x28-ledsched /usr/bin/x28-iperfctl /usr/bin/x28-wg-shunt /www/cgi-bin/x28-lanspeed /lib/netifd/proto/x28_mipc.sh /sbin/x28-plmn-scan /sbin/x28-autotune
[ -f /sbin/x28-modem-status ] && chmod 755 /sbin/x28-modem-status || true
[ -f /etc/hotplug.d/iface/96-x28-guestwifi ] && chmod 755 /etc/hotplug.d/iface/96-x28-guestwifi || true

# Grant Diagnostics LuCI ACL permission to execute /usr/sbin/mtr (mtr-nojson)
if [ -f /usr/share/rpcd/acl.d/luci-mod-network.json ] && ! grep -q '"/usr/sbin/mtr"' /usr/share/rpcd/acl.d/luci-mod-network.json; then
  jq '."luci-mod-network-diagnostics".read.file["/usr/sbin/mtr"] = ["exec", "list"]' \
    /usr/share/rpcd/acl.d/luci-mod-network.json > /tmp/luci-mod-network.json.tmp \
    && mv /tmp/luci-mod-network.json.tmp /usr/share/rpcd/acl.d/luci-mod-network.json \
    && chmod 644 /usr/share/rpcd/acl.d/luci-mod-network.json
fi
/etc/init.d/x28-bwlimit enable
/etc/init.d/x28-bwlimit start >/dev/null 2>&1 || true

# Shecan / Iranian Smart-DNS bypass + anti-poisoning SNI rescue
cat << 'SREOF' > /usr/bin/x28-shecan-rescue
#!/bin/sh
# 1. Bypass PassWall 2 PSW2_DNS, AdBlock-Fast force_dns, and VPN Kill Switch (x28_killswitch)
#    for Iranian Smart-DNS servers (Shecan Free/Pro, 403.online, Radar Game, Electro, Begzar).
SMART_DNS_IPS="
178.22.122.100/32
178.22.122.101/32
185.51.200.1/32
185.51.200.2/32
10.202.10.202/32
10.202.10.102/32
10.202.10.10/32
10.202.10.11/32
78.157.42.100/32
78.157.42.101/32
185.55.226.26/32
185.55.225.25/32
"
SHECAN_CHECK_IPS="
2.29.183.213
94.130.50.12
94.130.70.160
195.201.206.196
135.181.185.141
94.130.33.41
50.7.177.62
63.141.252.202
50.7.4.243
157.90.178.134
142.54.178.211
138.201.54.122
"
if command -v nslookup >/dev/null 2>&1; then
  for srv in 178.22.122.100 178.22.122.101; do
    dyn_ips="$(timeout 2 nslookup check.shecan.ir "$srv" 2>/dev/null | awk '/^Address/ && $2 !~ /:/ && $2 != "'"$srv"'" {{gsub(/#.*/, "", $2); print $2}}')"
    for dip in $dyn_ips; do
      case "$dip" in
        188.245.62.250|127.*|10.10.34.*) continue ;;
        [0-9]*.[0-9]*.[0-9]*.[0-9]*)
          case " $SHECAN_CHECK_IPS " in *" $dip "*) ;; *) SHECAN_CHECK_IPS="$SHECAN_CHECK_IPS $dip" ;; esac
          ;;
      esac
    done
  done
fi
if command -v iptables >/dev/null 2>&1; then
  iptables -t nat -N X28_SMARTDNS_BYPASS 2>/dev/null || iptables -t nat -F X28_SMARTDNS_BYPASS
  for ip in $SMART_DNS_IPS; do
    iptables -t nat -A X28_SMARTDNS_BYPASS -d "$ip" -p udp --dport 53 -j ACCEPT
    iptables -t nat -A X28_SMARTDNS_BYPASS -d "$ip" -p tcp --dport 53 -j ACCEPT
  done
  while iptables -t nat -D PREROUTING -j X28_SMARTDNS_BYPASS 2>/dev/null; do :; done
  iptables -t nat -I PREROUTING 1 -j X28_SMARTDNS_BYPASS

  if iptables -t filter -L forwarding_rule >/dev/null 2>&1; then
    iptables -t filter -N X28_SMARTDNS_FWD 2>/dev/null || iptables -t filter -F X28_SMARTDNS_FWD
    for ip in $SMART_DNS_IPS; do
      iptables -t filter -A X28_SMARTDNS_FWD -d "$ip" -p udp --dport 53 -j ACCEPT
      iptables -t filter -A X28_SMARTDNS_FWD -d "$ip" -p tcp --dport 53 -j ACCEPT
      iptables -t filter -A X28_SMARTDNS_FWD -d "$ip" -p tcp --dport 853 -j ACCEPT
      iptables -t filter -A X28_SMARTDNS_FWD -d "$ip" -p udp --dport 853 -j ACCEPT
    done
    for cip in $SHECAN_CHECK_IPS; do
      iptables -t filter -A X28_SMARTDNS_FWD -d "${{cip}}/32" -p tcp --dport 443 -j ACCEPT
    done
    while iptables -t filter -D forwarding_rule -j X28_SMARTDNS_FWD 2>/dev/null; do :; done
    iptables -t filter -I forwarding_rule 1 -j X28_SMARTDNS_FWD
  fi

  # 2. Bypass Xray TPROXY/SNI override for check.shecan.ir proxy IPs & keep 10.10.34.34-37 SNI rescue
  if iptables -t mangle -L PSW2 >/dev/null 2>&1; then
    for cidr in 10.10.34.34/31 10.10.34.36/31; do
      iptables -t mangle -C PREROUTING -d "$cidr" -j PSW2 2>/dev/null || \
        iptables -t mangle -I PREROUTING 1 -d "$cidr" -j PSW2
    done
    iptables -t mangle -N X28_SHECAN_DIRECT 2>/dev/null || iptables -t mangle -F X28_SHECAN_DIRECT
    for cip in $SHECAN_CHECK_IPS; do
      iptables -t mangle -A X28_SHECAN_DIRECT -d "${{cip}}/32" -p tcp --dport 443 -j ACCEPT
    done
    while iptables -t mangle -D PREROUTING -j X28_SHECAN_DIRECT 2>/dev/null; do :; done
    iptables -t mangle -I PREROUTING 1 -j X28_SHECAN_DIRECT
  fi
fi
SREOF
chmod +x /usr/bin/x28-shecan-rescue
grep -q 'x28-shecan-rescue' /etc/firewall.user 2>/dev/null || echo '/usr/bin/x28-shecan-rescue' >> /etc/firewall.user

# Hook Shecan rescue immediately into PassWall 2's iptables reload & generated firewall include
# (eliminates the <=60s gap between PassWall 2 mangle PREROUTING flush and the 1-min watchdog tick)
if [ -f /usr/share/passwall2/iptables.sh ] && ! grep -q 'x28-shecan-rescue' /usr/share/passwall2/iptables.sh; then
  awk '
  /^[[:space:]]*gen_include([[:space:]]*$|[[:space:]]+[^(])/ && !/\\(\\)/ {{
    print
    print "\\t[ -n \\"$FWI\\" ] && [ -f \\"$FWI\\" ] && ! grep -q x28-shecan-rescue \\"$FWI\\" 2>/dev/null && echo \\x27[ -x /usr/bin/x28-shecan-rescue ] && /usr/bin/x28-shecan-rescue >/dev/null 2>&1 || true\\x27 >> \\"$FWI\\""
    print "\\t[ -x /usr/bin/x28-shecan-rescue ] && /usr/bin/x28-shecan-rescue >/dev/null 2>&1 || true"
    hooked=1
    next
  }}
  {{ print }}
  END {{
    if (!hooked) {{
      print ""
      print "[ -x /usr/bin/x28-shecan-rescue ] && /usr/bin/x28-shecan-rescue >/dev/null 2>&1 || true"
    }}
  }}
  ' /usr/share/passwall2/iptables.sh > /tmp/pw2-iptables.sh.new \\
    && sh -n /tmp/pw2-iptables.sh.new 2>/dev/null \\
    && mv -f /tmp/pw2-iptables.sh.new /usr/share/passwall2/iptables.sh \\
    && chmod 755 /usr/share/passwall2/iptables.sh \\
    || rm -f /tmp/pw2-iptables.sh.new
fi

# Run Shecan rescue right after 98-passwall2 on WAN/interface hotplug reload
cat << 'SRHPEOF' > /etc/hotplug.d/iface/99-x28-shecan-rescue
#!/bin/sh
[ "$ACTION" = "ifup" ] || [ "$ACTION" = "ifupdate" ] || exit 0
[ -x /usr/bin/x28-shecan-rescue ] && /usr/bin/x28-shecan-rescue >/dev/null 2>&1 || true
SRHPEOF
chmod 755 /etc/hotplug.d/iface/99-x28-shecan-rescue

# Guard 98-passwall2 against restarting PassWall 2 mid-Auto-Tune
if [ -f /etc/hotplug.d/iface/98-passwall2 ] && ! grep -q 'x28-autotune.running' /etc/hotplug.d/iface/98-passwall2; then
  awk '
  /^\\[ -n "\\$DEVICE" \\] \\|\\| exit 0$/ && !done {{
    print
    print ""
    print "if [ -f /etc/x28-autotune.running ]; then"
    print "  if pgrep -f \\x27/tmp/etc/passwall2/bin/xray\\x27 >/dev/null 2>&1; then"
    print "    touch /tmp/x28-pw2-autotune.paused"
    print "    /etc/init.d/passwall2 stop >/dev/null 2>&1"
    print "    /etc/init.d/dnsmasq restart >/dev/null 2>&1"
    print "  fi"
    print "  exit 0"
    print "fi"
    done=1
    next
  }}
  {{ print }}
  ' /etc/hotplug.d/iface/98-passwall2 > /tmp/98-passwall2.new && mv /tmp/98-passwall2.new /etc/hotplug.d/iface/98-passwall2 && chmod 755 /etc/hotplug.d/iface/98-passwall2
fi

# Dynamic PassWall 2 Watchdog (works with ANY subscription/node configured later!)
rm -f /etc/x28-pw2-probe.json
cat << 'WEOF' > /usr/bin/x28-pw2-watchdog
#!/bin/sh
# PassWall 2 Watchdog: Fast Standby Failover + True Direct-Internet Fallback + Auto-Recovery
LOCK_FILE="/tmp/x28-pw2-watchdog.lock"
FALLBACK_MARK="/tmp/x28-pw2-watchdog.fallback"
AUTOTUNE_MARK="/tmp/x28-pw2-autotune.paused"
STATE_FILE="/tmp/x28-pw2-watchdog.state"
PROBE_JSON="/tmp/x28-pw2-probe.json"

exec 9>"$LOCK_FILE"
flock -n 9 || exit 0

log_evt() {{
  logger -t pw2-watchdog "$1"
  mkdir -p /tmp/log
  echo "$(date '+%F %T') [pw2-watchdog] $1" >> /tmp/log/x28-events.log
}}

pw2_cfg_hash() {{
  md5sum /etc/config/passwall2 2>/dev/null | awk '{{print $1}}'
}}

pw2_is_starting() {{
  pgrep -f '/usr/share/passwall2/app\.sh' >/dev/null 2>&1
}}

wait_for_port() {{
  local port="$1" max_sec="${{2:-12}}" i=0
  while [ "$i" -lt "$max_sec" ]; do
    if netstat -tln 2>/dev/null | grep -q ":${{port}} "; then
      return 0
    fi
    sleep 1
    i=$((i + 1))
  done
  return 1
}}

ensure_direct_dns_ready() {{
  if ! pgrep -x dnsmasq >/dev/null 2>&1; then
    /etc/init.d/dnsmasq restart >/dev/null 2>&1
  else
    killall -HUP dnsmasq >/dev/null 2>&1 || true
    sleep 1
    if ! nslookup digikala.com 127.0.0.1 >/dev/null 2>&1; then
      /etc/init.d/dnsmasq restart >/dev/null 2>&1
    fi
  fi
  if command -v conntrack >/dev/null 2>&1; then
    conntrack -F >/dev/null 2>&1 || true
  fi
}}

disable_stock_killswitch() {{
  if [ "$(uci -q get firewall.x28_killswitch)" = "include" ] && [ "$(uci -q get firewall.x28_killswitch.enabled)" != "0" ]; then
    uci -q set firewall.x28_killswitch.enabled='0'
    uci -q commit firewall
  fi
  for fam in iptables ip6tables; do
    if "$fam" -nL x28_killswitch >/dev/null 2>&1; then
      while "$fam" -D forwarding_rule -j x28_killswitch 2>/dev/null; do :; done
      "$fam" -F x28_killswitch 2>/dev/null || true
      "$fam" -X x28_killswitch 2>/dev/null || true
    fi
  done
}}

disable_stock_killswitch

if [ -f /etc/x28-autotune.running ]; then
  if pgrep -f '/tmp/etc/passwall2/bin/xray' >/dev/null 2>&1; then
    log_evt "Auto-Tune running; pausing PassWall 2 for pure direct carrier testing"
    touch "$AUTOTUNE_MARK"
    /etc/init.d/passwall2 stop >/dev/null 2>&1
    ensure_direct_dns_ready
  fi
  echo "AUTOTUNE_PAUSED ($(date '+%F %T'))" > "$STATE_FILE"
  exit 0
elif [ -f "$AUTOTUNE_MARK" ]; then
  rm -f "$AUTOTUNE_MARK"
  if [ "$(uci -q get passwall2.@global[0].enabled)" = "1" ]; then
    log_evt "Auto-Tune finished; resuming PassWall 2"
    /etc/init.d/passwall2 start >/dev/null 2>&1
    wait_for_port 1070 15 || true
    /usr/bin/x28-shecan-rescue >/dev/null 2>&1 || true
    /usr/bin/x28-pw2-adblock-sync >/dev/null 2>&1 || true
    echo "PROXY_OK (resumed after autotune $(date '+%F %T'))" > "$STATE_FILE"
  fi
  exit 0
fi

if [ "$(uci -q get passwall2.@global[0].enabled)" != "1" ]; then
  rm -f "$FALLBACK_MARK"
  exit 0
fi
ip route | grep -q '^default ' || exit 0
pw2_is_starting && exit 0

if [ -f "$FALLBACK_MARK" ]; then
  SAVED_HASH="$(awk '{{print $1}}' "$FALLBACK_MARK" 2>/dev/null || true)"
  CUR_HASH="$(pw2_cfg_hash)"
  if pgrep -f '/tmp/etc/passwall2/bin/xray' >/dev/null 2>&1; then
    rm -f "$FALLBACK_MARK"
  elif [ -n "$CUR_HASH" ] && [ -n "$SAVED_HASH" ] && [ "$CUR_HASH" != "$SAVED_HASH" ]; then
    log_evt "PassWall 2 config changed during fallback; clearing fallback and starting new config"
    rm -f "$FALLBACK_MARK" "$PROBE_JSON"
    /etc/init.d/passwall2 start >/dev/null 2>&1
    wait_for_port 1070 15 || true
    /usr/bin/x28-shecan-rescue >/dev/null 2>&1 || true
    /usr/bin/x28-pw2-adblock-sync >/dev/null 2>&1 || true
    echo "PROXY_STARTING (config updated $(date '+%F %T'))" > "$STATE_FILE"
    exit 0
  fi
fi

[ -f "$FALLBACK_MARK" ] || /usr/bin/x28-shecan-rescue >/dev/null 2>&1 || true
[ -f "$FALLBACK_MARK" ] || /usr/bin/x28-pw2-adblock-sync >/dev/null 2>&1 || true

CUR_DEF="$(uci -q get passwall2.iran_shunt.default_node || true)"
if [ "$CUR_DEF" = "_direct" ] || [ -z "$CUR_DEF" ]; then
  echo "DIRECT_MODE_NO_PROXY_SET ($(date '+%F %T'))" > "$STATE_FILE"
  exit 0
fi

probe_socks_port() {{
  local port="$1" code
  code=$(curl -4 -sS --connect-timeout 4 --max-time 6 -x "socks5h://127.0.0.1:${{port}}" \
    -o /dev/null -w '%{{http_code}}' https://www.google.com/generate_204 2>/dev/null || echo "000")
  [ "$code" = "204" ] || [ "$code" = "200" ] && return 0
  code=$(curl -4 -sS --connect-timeout 4 --max-time 6 -x "socks5h://127.0.0.1:${{port}}" \
    -o /dev/null -w '%{{http_code}}' https://cp.cloudflare.com/generate_204 2>/dev/null || echo "000")
  [ "$code" = "204" ] || [ "$code" = "200" ]
}}

probe_active_proxy() {{
  probe_socks_port 1070
}}

probe_raw_wan() {{
  ping -c 2 -W 2 185.147.179.11 >/dev/null 2>&1 || ping -c 2 -W 2 1.1.1.1 >/dev/null 2>&1
}}

save_probe_snapshot() {{
  [ -s /tmp/etc/passwall2/acl/acl_default.json ] || return 0
  (
    umask 077
    sed 's/"port": 1070/"port": 10799/' /tmp/etc/passwall2/acl/acl_default.json > "${{PROBE_JSON}}.tmp" 2>/dev/null || exit 1
    chmod 600 "${{PROBE_JSON}}.tmp"
    if [ -f "$PROBE_JSON" ] && cmp -s "${{PROBE_JSON}}.tmp" "$PROBE_JSON"; then
      rm -f "${{PROBE_JSON}}.tmp"
    else
      mv -f "${{PROBE_JSON}}.tmp" "$PROBE_JSON"
    fi
  ) || rm -f "${{PROBE_JSON}}.tmp"
}}

probe_standalone_proxy() {{
  local pid ok=1
  [ -s "$PROBE_JSON" ] || return 1
  /usr/bin/xray run -c "$PROBE_JSON" >/dev/null 2>&1 &
  pid=$!
  if wait_for_port 10799 12; then
    if probe_socks_port 10799; then
      ok=0
    fi
  fi
  kill "$pid" 2>/dev/null || true
  wait "$pid" 2>/dev/null || true
  return "$ok"
}}

if [ -f "$FALLBACK_MARK" ]; then
  probe_raw_wan || exit 0
  if probe_standalone_proxy; then
    log_evt "Proxy recovered; restarting PassWall 2"
    rm -f "$FALLBACK_MARK"
    /etc/init.d/passwall2 start >/dev/null 2>&1
    wait_for_port 1070 15 || true
    /usr/bin/x28-shecan-rescue >/dev/null 2>&1 || true
    /usr/bin/x28-pw2-adblock-sync >/dev/null 2>&1 || true
    echo "PROXY_OK (recovered $(date '+%F %T'))" > "$STATE_FILE"
  else
    echo "DIRECT_FALLBACK (waiting for proxy, last check $(date '+%F %T'))" > "$STATE_FILE"
  fi
  exit 0
fi

if probe_active_proxy; then
  save_probe_snapshot
  echo "PROXY_OK ($(date '+%F %T'))" > "$STATE_FILE"
  exit 0
fi

sleep 4
pw2_is_starting && exit 0
if probe_active_proxy; then
  save_probe_snapshot
  echo "PROXY_OK ($(date '+%F %T'))" > "$STATE_FILE"
  exit 0
fi

if ! probe_raw_wan; then
  echo "WAN_DOWN ($(date '+%F %T'))" > "$STATE_FILE"
  exit 0
fi

if [ -x /usr/bin/x28-pw2-balancer-sync ]; then
  tried=0
  while [ "$tried" -lt 2 ]; do
    NEXT_NODE="$(/usr/bin/x28-pw2-balancer-sync --failover-next 2>/dev/null || true)"
    [ -n "$NEXT_NODE" ] || break
    wait_for_port 1070 15 || true
    if probe_active_proxy; then
      save_probe_snapshot
      log_evt "Primary proxy failed; promoted standby backup ($NEXT_NODE) successfully"
      echo "PROXY_OK (failover -> $NEXT_NODE at $(date '+%F %T'))" > "$STATE_FILE"
      exit 0
    fi
    tried=$((tried + 1))
  done
fi

log_evt "All active/backup proxies down while WAN is up; pausing PassWall 2 for pure direct internet"
save_probe_snapshot
echo "$(pw2_cfg_hash) $(date '+%F %T')" > "$FALLBACK_MARK"
/etc/init.d/passwall2 stop >/dev/null 2>&1
ensure_direct_dns_ready
echo "DIRECT_FALLBACK (activated $(date '+%F %T'))" > "$STATE_FILE"
WEOF
chmod +x /usr/bin/x28-pw2-watchdog

# Safe stale-ZRAM swap cleanup + diagnostics summary + hourly hygiene
cat << 'SWEOF' > /usr/bin/x28-swap-clean
#!/bin/sh
avail_kb=$(awk '/^MemAvailable:/{{print $2}}' /proc/meminfo 2>/dev/null || echo 0)
swap_total=$(awk '/^SwapTotal:/{{print $2}}' /proc/meminfo 2>/dev/null || echo 0)
swap_free=$(awk '/^SwapFree:/{{print $2}}' /proc/meminfo 2>/dev/null || echo 0)
swap_used=$((swap_total - swap_free))
[ "$swap_used" -lt 0 ] && swap_used=0
if [ "$swap_used" -le 512 ]; then
  echo "ZRAM swap is already clean (${{swap_used}} KiB used, $((avail_kb / 1024)) MiB RAM available)."
  exit 0
fi
need_kb=$((swap_used + 98304))
if [ "$avail_kb" -gt "$need_kb" ]; then
  swapoff /dev/zram0 2>/dev/null && swapon -p 100 /dev/zram0 2>/dev/null
  mkdir -p /tmp/log
  echo "$(date '+%F %T') [x28-swap-clean] Flushed $((swap_used / 1024)) MiB stale ZRAM swap" >> /tmp/log/x28-events.log
  free -m
else
  echo "Skipped: MemAvailable ($((avail_kb / 1024)) MiB) below safe threshold ($((need_kb / 1024)) MiB)."
fi
SWEOF
chmod +x /usr/bin/x28-swap-clean

cat << 'DGEOF' > /usr/bin/x28-diag-status
#!/bin/sh
echo "=== SYSTEM & HARDWARE ==="
echo "Hostname : $(uname -n)"
echo "Model    : $(cat /tmp/sysinfo/model 2>/dev/null || echo 'ZLT X28 PRO')"
echo "Uptime   : $(uptime)"
echo "Kernel   : $(uname -r) | printk=$(cat /proc/sys/kernel/printk 2>/dev/null)"
echo ""
echo "=== CELLULAR WAN & MULTI-CORE RPS ==="
WAN_IF="$(ip route | awk '/^default /{{for(i=1;i<=NF;i++) if($i=="dev"){{print $(i+1); exit}}}}')"
echo "WAN Dev  : ${{WAN_IF:-none}}"
[ -n "$WAN_IF" ] && ip -4 addr show dev "$WAN_IF" | awk '/inet /{{print "WAN IPv4 : " $2}}'
for d in ccmni2 ra0 rai0 eth0 br-lan; do
  [ -e "/sys/class/net/$d/queues/rx-0/rps_cpus" ] && printf "RPS %-7s: 0x%s\\n" "$d" "$(cat /sys/class/net/$d/queues/rx-0/rps_cpus)"
done
echo ""
echo "=== MEMORY & ZRAM SWAP ==="
free -m
echo ""
echo "=== RECENT OPERATIONAL EVENTS (/tmp/log/x28-events.log) ==="
[ -s /tmp/log/x28-events.log ] && tail -n 15 /tmp/log/x28-events.log || echo "(No failover or maintenance events logged since boot)"
DGEOF
chmod +x /usr/bin/x28-diag-status

# Hourly RAM, swap & /tmp log rotation hygiene
cat << 'MEOF' > /usr/bin/x28-maint
#!/bin/sh
mkdir -p /tmp/log
for f in /tmp/log/*.log /tmp/adblock-fast.log /tmp/etc/passwall2/acl/*.log; do
  [ -f "$f" ] || continue
  sz=$(wc -c < "$f" 2>/dev/null || echo 0)
  if [ "$sz" -gt 262144 ]; then
    tail -n 400 "$f" > "${{f}}.tmp" 2>/dev/null && mv -f "${{f}}.tmp" "$f"
    logger -t x28-maint "Rotated oversized log $f (${{sz}} B -> 400 lines)"
  fi
done
rm -rf /tmp/opkg-lists/* /tmp/x28-core-bundle.tar.gz /tmp/*.ipk 2>/dev/null || true
avail_kb=$(awk '/^MemAvailable:/{{print $2}}' /proc/meminfo 2>/dev/null || echo 999999)
swap_total=$(awk '/^SwapTotal:/{{print $2}}' /proc/meminfo 2>/dev/null || echo 0)
swap_free=$(awk '/^SwapFree:/{{print $2}}' /proc/meminfo 2>/dev/null || echo 0)
swap_used=$((swap_total - swap_free))
if [ "$swap_used" -gt 4096 ] && [ "$avail_kb" -gt $((swap_used + 112640)) ]; then
  /usr/bin/x28-swap-clean >/dev/null 2>&1 || true
fi
if [ "$avail_kb" -lt 61440 ]; then
  sync
  echo 3 > /proc/sys/vm/drop_caches 2>/dev/null || true
  logger -t x28-maint "Low MemAvailable (${{avail_kb}} kB); reclaimed caches"
  echo "$(date '+%F %T') [x28-maint] Low MemAvailable (${{avail_kb}} kB); reclaimed caches" >> /tmp/log/x28-events.log
fi
MEOF
chmod +x /usr/bin/x28-maint

# Preconfigured 1-click System -> Custom Commands
while uci -q delete luci.@command[0]; do :; done
add_cmd() {{
  local s=$(uci add luci command)
  uci set "luci.${{s}}.name=$1"
  uci set "luci.${{s}}.command=$2"
  uci set "luci.${{s}}.param=0"
  uci set "luci.${{s}}.public=0"
}}
add_cmd "5G Modem, WAN & Thermal Summary" "/usr/bin/x28-diag-status"
add_cmd "PassWall 2 & Watchdog Health Check" "sh -c 'echo State: \\$(cat /tmp/x28-pw2-watchdog.state 2>/dev/null || echo unknown); echo Direct Iran (aparat.com): HTTP \\$(curl -4 -sS --max-time 6 -o /dev/null -w %{{http_code}} https://www.aparat.com); echo Proxy SOCKS5 (google.com): HTTP \\$(curl -4 -sS --max-time 6 -x socks5h://127.0.0.1:1070 -o /dev/null -w %{{http_code}} https://www.google.com/generate_204); tail -n 10 /tmp/log/x28-events.log 2>/dev/null || true'"
add_cmd "DNS & AdBlock-Fast Verification" "sh -c '/etc/init.d/adblock-fast status 2>/dev/null || true; dig +short @127.0.0.1 aparat.com; dig +noall +comments @127.0.0.1 ad.doubleclick.net'"
add_cmd "Reclaim Stale ZRAM Swap & Caches" "/usr/bin/x28-swap-clean"
add_cmd "Multi-Core RPS & QoS Queue Status" "sh -c 'for d in ccmni2 ra0 rai0 eth0 eth1 br-lan; do [ -e /sys/class/net/\\$d/queues/rx-0/rps_cpus ] && printf \\"RPS %-8s = 0x%s\\\\n\\" \\"\\$d\\" \\"\\$(cat /sys/class/net/\\$d/queues/rx-0/rps_cpus)\\"; done; tc qdisc show'"
uci commit luci

# Watchcat (smart cellular WAN recovery via run_script — NEVER reboots the router;
# skips automatically when no SIM / router-only mode / Auto-Tune / wan disabled,
# and caps retries at 3 per outage until WAN actually comes back up)
cat << 'WREOF' > /usr/bin/x28-wan-recover
#!/bin/sh
# Skip if Auto-Tune is running or WAN is administratively disabled
[ -f /etc/x28-autotune.running ] && exit 0
[ "$(uci -q get network.wan.disabled)" = "1" ] && exit 0
[ "$(uci -q get network.wan.auto)" = "0" ] && exit 0

COUNT_FILE="/tmp/x28-wan-recover.count"
CNT=$(cat "$COUNT_FILE" 2>/dev/null || echo 0)
SIM_READY=0

# Skip immediately if hardware baseband reports NO SIM card inserted or PIN/PUK locked
if command -v mipc_wan_cli >/dev/null 2>&1; then
  SIM_ST="$(mipc_wan_cli --show_sim_status 2>/dev/null || true)"
  case "$SIM_ST" in
    *NOT_INSERT*|*SIM_PIN*|*SIM_PUK*)
      logger -t x28-wan-recover "No ready SIM ($SIM_ST); skipping WAN cycle cleanly"
      exit 0 ;;
    *READY*)
      SIM_READY=1 ;;
  esac
fi

# Router-only / no-SIM safe mode: when SIM is NOT confirmed ready and WAN is down
# with no default route, allow at most 1 gentle retry. Genuine SIM-ready bearer
# drops (SIM_READY=1) bypass this guard to receive the full 3 recovery attempts.
WAN_JSON="$(ifstatus wan 2>/dev/null || true)"
WAN_UP="$(printf '%s' "$WAN_JSON" | jsonfilter -e '@.up' 2>/dev/null || echo false)"
if [ "$SIM_READY" -ne 1 ] && [ "$WAN_UP" != "true" ] && ! ip route | grep -q '^default '; then
  if [ "$CNT" -ge 1 ]; then
    logger -t x28-wan-recover "WAN down with no ready SIM/carrier (skipping cycle; router-only / no-SIM safe mode)"
    exit 0
  fi
fi

# Enforce max 3 recovery cycles per outage to prevent endless flapping when SIM has no data package
if [ "$CNT" -ge 3 ]; then
  logger -t x28-wan-recover "Paused WAN recovery after 3 attempts (no data plan or ISP outage); resets automatically on next WAN up"
  exit 0
fi
echo $((CNT + 1)) > "$COUNT_FILE"

logger -t x28-wan-recover "Watchcat detected 5m connectivity loss (attempt $((CNT + 1))/3); cycling cellular WAN (ifdown/ifup wan)"
ifdown wan >/dev/null 2>&1 || true
sleep 3
ifup wan >/dev/null 2>&1 || true
WREOF
chmod +x /usr/bin/x28-wan-recover

# Reset WAN recovery backoff counter automatically whenever WAN comes back online
cat << 'WHPEOF' > /etc/hotplug.d/iface/16-x28-wan-reset
#!/bin/sh
[ "$INTERFACE" = "wan" ] && [ "$ACTION" = "ifup" ] && rm -f /tmp/x28-wan-recover.count
WHPEOF
chmod 755 /etc/hotplug.d/iface/16-x28-wan-reset

# Allow per-rule Enable/Disable toggle in LuCI Watchcat without deleting rule settings
if [ -f /etc/init.d/watchcat ] && ! grep -q 'config_get_bool enabled "$1" enabled' /etc/init.d/watchcat; then
  sed -i '/^config_watchcat() {{/a\\tconfig_get_bool enabled "$1" enabled "1"\n\t[ "$enabled" = "1" ] || return 0' /etc/init.d/watchcat
fi

while uci -q delete watchcat.@watchcat[0]; do :; done
ws=$(uci add watchcat watchcat)
uci set "watchcat.${{ws}}.enabled=1"
uci set "watchcat.${{ws}}.mode=run_script"
uci set "watchcat.${{ws}}.period=5m"
uci set "watchcat.${{ws}}.pinghosts=185.147.179.11 1.1.1.1"
uci set "watchcat.${{ws}}.pingperiod=30s"
uci set "watchcat.${{ws}}.pingsize=standard"
uci set "watchcat.${{ws}}.addressfamily=ipv4"
uci set "watchcat.${{ws}}.script=/usr/bin/x28-wan-recover"
uci commit watchcat
/etc/init.d/watchcat enable && /etc/init.d/watchcat restart >/dev/null 2>&1

# Statistics / collectd (minimal plugins, /tmp/rrd zero flash wear)
uci set luci_statistics.collectd_rrdtool.DataDir='/tmp/rrd'
uci set luci_statistics.collectd_cpu.enable='1'
uci set luci_statistics.collectd_memory.enable='1'
uci set luci_statistics.collectd_load.enable='1'
uci set luci_statistics.collectd_interface.enable='1'
uci set luci_statistics.collectd_interface.Interfaces='br-lan ccmni0 ccmni1 ccmni2 ccmni3 ra0 rai0 eth1'
while uci -q delete luci_statistics.@collectd_iptables_match[0]; do :; done
uci set luci_statistics.collectd_iwinfo.enable='1'
uci set luci_statistics.collectd_ping.enable='1'
uci set luci_statistics.collectd_ping.Hosts='185.147.179.11 1.1.1.1'
uci set luci_statistics.collectd_ping.Interval='30'
uci commit luci_statistics
/etc/init.d/luci_statistics enable >/dev/null 2>&1 || true
/etc/init.d/luci_statistics restart >/dev/null 2>&1 || true
/etc/init.d/collectd enable && /etc/init.d/collectd restart >/dev/null 2>&1

# ttyd (LAN-only HTTPS web terminal using PEM copy of uhttpd cert to prevent mixed-content block) & UPnP (secure mode for NAT2 gaming)
if [ -s /etc/uhttpd.crt ] && [ -s /etc/uhttpd.key ]; then
  openssl x509 -inform DER -in /etc/uhttpd.crt -out /etc/ttyd.crt 2>/dev/null || cp /etc/uhttpd.crt /etc/ttyd.crt
  openssl pkey -inform DER -in /etc/uhttpd.key -out /etc/ttyd.key 2>/dev/null || cp /etc/uhttpd.key /etc/ttyd.key
  chmod 644 /etc/ttyd.crt
  chmod 600 /etc/ttyd.key
fi
uci set ttyd.@ttyd[0].interface='@lan'
if [ -s /etc/ttyd.crt ] && [ -s /etc/ttyd.key ]; then
  uci set ttyd.@ttyd[0].ssl='1'
  uci set ttyd.@ttyd[0].ssl_cert='/etc/ttyd.crt'
  uci set ttyd.@ttyd[0].ssl_key='/etc/ttyd.key'
fi
uci commit ttyd
/etc/init.d/ttyd enable && /etc/init.d/ttyd restart >/dev/null 2>&1

uci set upnpd.config.enabled='1'
uci set upnpd.config.secure_mode='1'
uci commit upnpd
/etc/init.d/miniupnpd enable && /etc/init.d/miniupnpd restart >/dev/null 2>&1

echo "[7/9] Writing complete documented Scheduled Tasks (/etc/crontabs/root)..."
mkdir -p /etc/crontabs
cat << 'CEOF' > /etc/crontabs/root
# PassWall 2 proxy health watchdog: if proxy drops while cellular WAN is online,
# pauses PassWall 2 for pure direct internet and auto-recovers once proxy returns
* * * * * /usr/bin/x28-pw2-watchdog

# Hourly RAM & /tmp log hygiene: caps runaway logs, clears stale opkg cache,
# and only reclaims kernel caches if MemAvailable ever drops below 60 MiB
30 * * * * /usr/bin/x28-maint

# Weekly Sunday 3:30 AM rotating router config backup (keeps last 3 in /root/backups/)
30 3 * * 0 /usr/bin/x28-backup-rotate >/dev/null 2>&1

# Daily 4:00 AM router health reboot (safe anti-loop pattern + 10-min uptime guard for RTC-less/offline routers)
0 4 * * * [ "$(awk '{{print int($1)}}' /proc/uptime)" -ge 600 ] && sleep 70 && touch /etc/banner && reboot

# Daily 5:00 AM PassWall 2 GeoIP/GeoSite + subscription refresh (immune to app.sh cron cleanup)
0 5 * * * /usr/bin/x28-pw2-daily-update >/dev/null 2>&1

# Twice-daily 5:15 AM & 5:15 PM smart AdBlock-Fast refresh (HaGeZi Multi PRO, TIF, Popup, DoH, Malware, PersianBlocker + PW2 SIGHUP)
15 5,17 * * * /usr/bin/x28-adblock-update >/dev/null 2>&1

# [Every 5 min] SIM Data Quota Sampling — flash-friendly monthly cellular quota delta sample
*/5 * * * * /usr/bin/x28-quota --sample >/dev/null 2>&1

# [Every 5 min] 5G/LTE RF Signal Logger — 24h RSRP/RSRQ/Band/PCI history logger
*/5 * * * * /usr/bin/x28-rflog --sample >/dev/null 2>&1

# [Every minute] Telegram Bot & Instant Alerts — command poll, SIM SMS OTP forwarder & alerts (no-op when disabled)
* * * * * /usr/bin/x28-tgbot --tick >/dev/null 2>&1

# [Daily 05:10] Proxy Stability Auto-Benchmark — tests PassWall 2 servers and promotes lowest-loss primary + backups
10 5 * * * /usr/bin/x28-pw2-bench --auto >/dev/null 2>&1
CEOF
/etc/init.d/cron enable && /etc/init.d/cron restart >/dev/null 2>&1

echo "[8/9] Configuring standalone NiliaCore theme ({cfg["theme"]} preset, zero Proton2025)..."
uci set luci.themes.NiliaCore='/luci-static/niliacore'
uci set luci.main.mediaurlbase='/luci-static/niliacore'
uci set luci.main.lang='en'
uci -q delete luci.themes.Proton2025 || true
uci commit luci

# Remove any pre-existing Proton2025 package cleanly, then ensure standalone bundle is intact
if opkg list-installed | grep -q '^luci-theme-proton2025 '; then
  opkg remove luci-theme-proton2025 >/dev/null 2>&1 || true
  tar -xzf /tmp/x28-core-bundle.tar.gz -C / 2>/dev/null || true
  sed -i 's/\\r$//' /usr/libexec/x28-procstat /etc/init.d/x28-bwlimit /etc/hotplug.d/iface/96-x28-guestwifi /usr/bin/x28-adblock-update /usr/bin/x28-pw2-adblock-sync /usr/bin/x28-pw2-daily-update /usr/bin/x28-backup-rotate /usr/bin/x28-balance /usr/bin/x28-bootguard /usr/bin/x28-diag /usr/bin/x28-guestwifi /usr/bin/x28-ota /usr/bin/x28-pw2-balancer-sync /usr/bin/x28-pw2-bench /usr/bin/x28-quota /usr/bin/x28-rflog /usr/bin/x28-tgbot /usr/bin/x28-wol-sched /usr/bin/x28-safemode /usr/bin/x28-shecan-rescue /usr/bin/x28-ledsched /usr/bin/x28-iperfctl /usr/bin/x28-wg-shunt /www/cgi-bin/x28-lanspeed /lib/netifd/proto/x28_mipc.sh /sbin/x28-plmn-scan /sbin/x28-modem-status /sbin/x28-autotune 2>/dev/null || true
  chmod 755 /etc/init.d/x28-bwlimit /etc/hotplug.d/iface/96-x28-guestwifi /usr/libexec/x28-procstat /usr/bin/x28-adblock-update /usr/bin/x28-pw2-adblock-sync /usr/bin/x28-pw2-daily-update /usr/bin/x28-backup-rotate /usr/bin/x28-balance /usr/bin/x28-bootguard /usr/bin/x28-diag /usr/bin/x28-guestwifi /usr/bin/x28-ota /usr/bin/x28-pw2-balancer-sync /usr/bin/x28-pw2-bench /usr/bin/x28-quota /usr/bin/x28-rflog /usr/bin/x28-tgbot /usr/bin/x28-wol-sched /usr/bin/x28-safemode /usr/bin/x28-shecan-rescue /usr/bin/x28-ledsched /usr/bin/x28-iperfctl /usr/bin/x28-wg-shunt /www/cgi-bin/x28-lanspeed /lib/netifd/proto/x28_mipc.sh /sbin/x28-plmn-scan /sbin/x28-modem-status /sbin/x28-autotune 2>/dev/null || true
fi
rm -rf /www/luci-static/proton2025 /usr/share/ucode/luci/template/themes/proton2025 /etc/config/proton2025 /usr/libexec/proton2025-locale
rm -f /tmp/x28-core-bundle.tar.gz

uci set niliacore.settings.mode='dark'
uci set niliacore.settings.tab_outline='0'
uci set niliacore.settings.accent='custom'
uci set niliacore.settings.accent_custom={q("#ffd16b" if cfg["theme"] == "gold" else "#22d3ee")}
uci set niliacore.settings.login_branding='1'
uci set niliacore.settings.login_logo_only='0'
uci set niliacore.settings.login_name={q(cfg["brand_name"])}
uci set niliacore.settings.login_logo={q(svg_b64)}
uci commit niliacore

# Enforce strict RPCD/ACL/UCI permissions (rpcd skips world-writable ucode scripts) + legacy UCI symlink
chmod 755 /usr/share/rpcd /usr/share/rpcd/ucode /usr/share/rpcd/acl.d /usr/share/luci /usr/share/luci/menu.d 2>/dev/null || true
chmod 644 /usr/share/rpcd/ucode/* /usr/share/rpcd/acl.d/*.json /usr/share/luci/menu.d/*.json 2>/dev/null || true
chmod 600 /etc/config/niliacore /etc/config/x28_tgbot 2>/dev/null || true
ln -sf /etc/config/niliacore /etc/config/proton2025

for p in \
  /www/luci-static/niliacore/ \
  /usr/share/ucode/luci/template/themes/niliacore/ \
  /usr/share/ucode/luci/template/commands.ut \
  /usr/lib/lua/luci/view/openvpn/cbi-select-input-add.htm \
  /etc/config/niliacore \
  /etc/config/proton2025 \
  /etc/config/x28_bwlimit \
  /etc/ttyd.crt \
  /etc/ttyd.key \
  /etc/sysctl.d/99-x28-opt.conf \
  /etc/init.d/x28-sysinfo \
  /etc/init.d/x28-bwlimit \
  /etc/init.d/zram_x28 \
  /etc/hotplug.d/iface/15-x28-rps \
  /etc/hotplug.d/iface/16-x28-wan-reset \
  /etc/hotplug.d/iface/96-x28-guestwifi \
  /etc/hotplug.d/iface/99-x28-shecan-rescue \
  /usr/libexec/x28-procstat \
  /usr/libexec/platform/packet-steering.sh \
  /usr/bin/x28-adblock-update \
  /usr/bin/x28-pw2-adblock-sync \
  /usr/bin/x28-pw2-daily-update \
  /usr/bin/x28-pw2-watchdog \
  /usr/bin/x28-backup-rotate \
  /usr/bin/x28-maint \
  /usr/bin/x28-wan-recover \
  /usr/bin/x28-shecan-rescue \
  /usr/bin/x28-swap-clean \
  /usr/bin/x28-diag \
  /usr/bin/x28-diag-status \
  /usr/share/luci/menu.d/luci-theme-niliacore.json \
  /usr/share/luci/menu.d/luci-app-x28-bwlimit.json \
  /usr/share/rpcd/acl.d/luci-theme-niliacore.json \
  /usr/share/rpcd/acl.d/luci-app-x28-bwlimit.json \
  /usr/share/rpcd/acl.d/luci-app-x28-diag.json \
  /usr/share/rpcd/acl.d/luci-mod-network.json \
  /usr/share/rpcd/ucode/luci.proton-packages \
  /usr/share/rpcd/ucode/luci.proton-search-cache \
  /usr/share/rpcd/ucode/luci.proton-settings \
  /usr/share/rpcd/ucode/luci.proton-system \
  /usr/share/rpcd/ucode/luci.proton-temp \
  /www/luci-static/resources/menu-niliacore.js \
  /www/luci-static/resources/menu-dropdowns.js \
  /www/luci-static/resources/menu-search-index.js \
  /www/luci-static/resources/menu-theme-settings.js \
  /www/luci-static/resources/router-niliacore.js \
  /www/luci-static/resources/adblock-fast/status.js \
  /www/luci-static/resources/protocol/x28_mipc.js \
  /www/luci-static/resources/protocol/x28_mipc6.js \
  /www/luci-static/resources/statistics/rrdtool.js \
  /www/luci-static/resources/view/adblock-fast/overview.js \
  /www/luci-static/resources/view/firewall/forwards.js \
  /www/luci-static/resources/view/network/diagnostics.js \
  /www/luci-static/resources/view/network/switch.js \
  /www/luci-static/resources/view/network/wireless.js \
  /www/luci-static/resources/view/nlbw/display.js \
  /www/luci-static/resources/view/statistics/graphs.js \
  /www/luci-static/resources/view/status/channel_analysis.js \
  /www/luci-static/resources/view/status/connections.js \
  /www/luci-static/resources/view/status/iptables.js \
  /www/luci-static/resources/view/status/niliacore-temperature.js \
  /www/luci-static/resources/view/status/processes.js \
  /www/luci-static/resources/view/status/include/15_temperature.js \
  /www/luci-static/resources/view/status/include/20_memory.js \
  /www/luci-static/resources/view/status/include/60_wifi.js \
  /www/luci-static/resources/view/upnp/upnp.js \
  /www/luci-static/resources/view/watchcat.js \
  /www/luci-static/resources/view/wireguard/status.js \
  /www/luci-static/resources/view/wol.js \
  /www/luci-static/resources/view/x28_bwlimit/ \
  /www/luci-static/resources/view/x28_pw2bench/ \
  /etc/config/x28_pw2bench \
  /etc/config/x28_quota \
  /etc/config/x28_rflog \
  /etc/config/x28_tgbot \
  /etc/config/x28_ota \
  /etc/x28-suite-version \
  /etc/x28-quota.json \
  /etc/x28-rf-advisor.json \
  /etc/x28-known-clients \
  /etc/x28-wol-schedules \
  /usr/bin/x28-pw2-bench \
  /usr/bin/x28-pw2-balancer-sync \
  /usr/bin/x28-balance \
  /usr/bin/x28-quota \
  /usr/bin/x28-rflog \
  /usr/bin/x28-tgbot \
  /usr/bin/x28-guestwifi \
  /usr/bin/x28-bootguard \
  /usr/bin/x28-ota \
  /usr/bin/x28-wol-sched \
  /usr/bin/x28-safemode \
  /usr/bin/x28-shecan-rescue \
  /usr/bin/x28-ledsched \
  /etc/config/x28_ledsched \
  /usr/share/ddns/custom/no-ip.com.json \
  /usr/share/luci/menu.d/luci-app-x28-pw2bench.json \
  /usr/share/luci/menu.d/luci-app-x28-suite.json \
  /usr/share/rpcd/acl.d/luci-app-x28-pw2bench.json \
  /usr/share/rpcd/acl.d/luci-app-x28-suite.json \
  /www/luci-static/resources/x28-qr.js \
  /www/luci-static/resources/view/status/include/21_x28celllock.js \
  /www/luci-static/resources/view/status/include/22_x28quota.js \
  /www/luci-static/resources/view/system/crontab.js \
  /www/luci-static/resources/view/system/leds.js \
  /www/luci-static/resources/view/x28_suite/ \
  /www/luci-static/resources/view/x28-telephony/api.js \
  /www/luci-static/resources/view/x28-telephony/contacts.js \
  /www/luci-static/resources/view/x28-telephony/messages.js \
  /lib/netifd/proto/x28_mipc.sh \
  /sbin/x28-plmn-scan \
  /sbin/x28-modem-status \
  /sbin/x28-autotune; do
  grep -qxF "$p" /etc/sysupgrade.conf 2>/dev/null || echo "$p" >> /etc/sysupgrade.conf
done

# Keep clean LuCI version string (strip any legacy -x28r* suffix)
if [ -f /usr/share/ucode/luci/version.uc ] && grep -q -- '-x28r' /usr/share/ucode/luci/version.uc; then
  sed -i 's/-x28r[0-9]*//g' /usr/share/ucode/luci/version.uc
fi

cat << MFEOF > /www/luci-static/niliacore/manifest.json
{{
  "name": "{cfg["brand_name"]}",
  "short_name": "{cfg["brand_name"]}",
  "start_url": "/cgi-bin/luci/",
  "display": "standalone",
  "background_color": "{"#0c0d0f" if cfg["theme"] == "gold" else "#090b10"}",
  "theme_color": "{"#ffd16b" if cfg["theme"] == "gold" else "#22d3ee"}",
  "icons": [
    {{ "src": "/luci-static/niliacore/img/icon-192.png", "sizes": "192x192", "type": "image/png" }},
    {{ "src": "/luci-static/niliacore/img/icon-512.png", "sizes": "512x512", "type": "image/png" }},
    {{ "src": "/luci-static/niliacore/img/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }}
  ]
}}
MFEOF

echo "[9/9] Applying services, saving config backup & running final health checks..."
rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache
/etc/init.d/passwall2 restart >/dev/null 2>&1 || true
sleep 3
/usr/bin/x28-shecan-rescue || true
/usr/bin/x28-pw2-adblock-sync || true
/usr/bin/x28-maint || true
/etc/init.d/rpcd restart >/dev/null 2>&1
/etc/init.d/uhttpd restart >/dev/null 2>&1
/usr/bin/x28-backup-rotate >/dev/null 2>&1 || true

echo ""
echo "=== POST-PROVISION VERIFICATION ==="
echo "Hostname: $(uname -n)"
echo "RAM & ZRAM:"
free -m
echo "WAN QoS (fq_codel):"
WAN_IF="$(ip route | awk '/^default /{{for(i=1;i<=NF;i++) if($i=="dev"){{print $(i+1); exit}}}}')"
tc qdisc show dev "$WAN_IF" 2>/dev/null | head -n 2 || true
echo "AdBlock-Fast:"
ubus call service list '{{"name":"adblock-fast"}}' | grep -E 'status|error|warning' || true
echo "Ad-Block Test (ad.doubleclick.net & browser.sentry-cdn.com):"
nslookup -port=2003 ad.doubleclick.net 127.0.0.1 2>&1 | grep -iE 'NXDOMAIN|Name:' | head -n 2 || true
nslookup -port=2003 browser.sentry-cdn.com 127.0.0.1 2>&1 | grep -iE 'NXDOMAIN|Name:' | head -n 2 || true
{wan_check_block}
echo "Applying Wi-Fi 6 settings last (may briefly reconnect Wi-Fi clients)..."
wifi reload >/dev/null 2>&1 &
echo "PROVISION_COMPLETE"
"""


def save_credentials_file(cfg: dict[str, str], key_path: Path, backup_local: Path | None) -> Path:
    CREDENTIALS_DIR.mkdir(parents=True, exist_ok=True)
    ts = datetime.datetime.now().strftime("%Y%m%d-%H%M%S")
    safe_host = "".join(c if c.isalnum() or c in "-_" else "_" for c in cfg["hostname"])
    out_file = CREDENTIALS_DIR / f"{safe_host}-{ts}.txt"
    content = f"""============================================================
  ZLT X28 PRO — Provisioning Credentials & Summary
  Generated: {datetime.datetime.now().isoformat(timespec='seconds')}
============================================================

[Router Access]
  Web UI (LuCI):   https://{cfg["host"]}/
  Hostname:        {cfg["hostname"]}
  Brand Name:      {cfg["brand_name"]}
  Theme:           {"NiliaCore 2026 (Obsidian + Warm Gold, standalone)" if cfg["theme"] == "gold" else "X28 Core 2026 (Midnight Graphite + Cyan, standalone)"}
  Username:        root
  Root Password:   {cfg["root_pass"]}
  SSH Key:         {key_path}
  SSH Command:     ssh -i "{key_path}" root@{cfg["host"]}

[Wi-Fi 6 Credentials (WPA2-PSK CCMP, Country US, 100% TX)]
  2.4 GHz SSID:    {cfg["ssid_2g"]} (Channel 11, 802.11ax)
  5 GHz SSID:      {cfg["ssid_5g"]} (Auto / 160 MHz, 802.11ax)
  Wi-Fi Password:  {cfg["wifi_pass"]}

[Cellular WAN]
  APN:             {cfg["apn"] or "(Automatic from SIM)"}
  IP Type:         IPv4 only
  WAN QoS:         fq_codel anti-lag enabled (Network -> Bandwidth Limits & QoS)

[PassWall 2 (Subscription NOT pre-configured)]
  Shunt Node:      Iran Shunt (Ready for Proxy)
  Rules Active:    Iran & Shecan Direct + Zero-RAM Xray Ads & Malware Block
  Geo Rules:       Chocolate4U Iran GeoIP & GeoSite (auto-updated daily 05:00)
  Next Step:       In LuCI -> Services -> PassWall 2 -> Node Subscribe, add your
                   own subscription, then set "Iran Shunt -> Default Node" to your node.

[Guards, Ad-Blocking & Healthchecks]
  AdBlock-Fast:    Active (15 curated lists: HaGeZi Multi PRO/TIF Mini/Popup/DoH/Fake/Hoster/5 OEM + DandelionSprout + Malware-Filter + URLHaus + PersianBlocker; twice-daily /usr/bin/x28-adblock-update)
  Watchdog:        /usr/bin/x28-pw2-watchdog (1-min direct fallback, auto-recovery & PW2 AdBlock sync)
  AdBlock Sync:    /usr/bin/x28-pw2-adblock-sync (auto-heals PassWall 2 port 2003 DNS after every reboot)
  PW2 Daily Sync:  /usr/bin/x28-pw2-daily-update (daily 05:00 AM GeoIP/GeoSite + subscriptions)
  Shecan Rescue:   /usr/bin/x28-shecan-rescue (10.10.34.34-37 SNI rescue + Shecan direct)
  RAM & Log Maint: /usr/bin/x28-maint (hourly log rotation >256 KiB + temp cleanup + 192 MiB LZ4 ZRAM swap)
  Watchcat:        Auto-restarts WAN if 185.147.179.11 unreachable for 5 min
  Health Reboot:   Daily 04:00 AM (safe anti-loop pattern, Asia/Tehran)
  Auto Backup:     Weekly Sunday 03:30 AM rotating last 3 backups (/usr/bin/x28-backup-rotate -> /root/backups/)
  Provision Mode:  {"100% OFFLINE (pre-cached IPKs + 353k AdBlock + GeoData)" if cfg.get("offline") else "ONLINE"} | Clean Reset: {"YES" if cfg.get("reset_before") else "NO"}
  Local Backup:    {backup_local or "(not downloaded)"}
"""
    out_file.write_text(content, encoding="utf-8")
    return out_file


def main() -> int:
    parser = argparse.ArgumentParser(description="Automated ZLT X28 PRO OpenWrt Provisioner")
    parser.add_argument("--host", default="192.168.70.1", help="Router IP (default: 192.168.70.1)")
    parser.add_argument("--hostname", default="", help="Router hostname (default: X28-Core)")
    parser.add_argument("--brand-name", default="", help="UI Brand name (default: X28 Core)")
    parser.add_argument("--root-pass", default="", help="Root/LuCI/SSH password (blank = random)")
    parser.add_argument("--ssid-2g", default="", help="2.4 GHz Wi-Fi SSID")
    parser.add_argument("--ssid-5g", default="", help="5 GHz Wi-Fi SSID")
    parser.add_argument("--wifi-pass", default="", help="Wi-Fi password (blank = random)")
    parser.add_argument("--apn", default="", help="Cellular APN (e.g. ZFDI-CGN; blank = SIM auto)")
    parser.add_argument("--theme", choices=["gold", "cyan"], default="gold", help="Theme preset: gold (NiliaCore Obsidian + Gold, default) or cyan (X28 Core)")
    parser.add_argument("--ssh-key", default="", help="Existing authorized SSH private key (optional)")
    parser.add_argument("--offline", action="store_true", help="Provision 100%% offline on router using assets/offline-cache (no modem internet needed)")
    parser.add_argument("--online", action="store_true", help="Force online opkg/GitHub downloads on router")
    parser.add_argument("--reset-before", action="store_true", help="Reset existing custom scripts, cron, AdBlock lists, commands & theme before applying")
    parser.add_argument("--reset-passwall-subs", action="store_true", help="With --reset-before, also remove existing PassWall 2 subscriptions/nodes")
    parser.add_argument("--sync-offline-cache", action="store_true", help="Refresh local PC assets/offline-cache (IPKs + AdBlock + GeoData) and exit")
    parser.add_argument("--non-interactive", action="store_true", help="Do not prompt; auto-generate missing passwords")
    args = parser.parse_args()

    if args.sync_offline_cache:
        default_key = Path(args.ssh_key) if args.ssh_key else (Path.home() / ".ssh" / "x28_rsa")
        return sync_offline_cache(host=args.host, key_path=default_key)

    print("\n=== ZLT X28 PRO — Automated OpenWrt Provisioner (X28 Core 2026) ===\n")

    has_offline_cache = offline_cache_ready()
    if args.non_interactive:
        host = args.host
        hostname = args.hostname or "X28-Core"
        brand_name = args.brand_name or "X28 Core"
        root_pass = args.root_pass or gen_password(16, symbols=True)
        ssid_2g = args.ssid_2g or f"{hostname}"
        ssid_5g = args.ssid_5g or f"{hostname}-5G"
        wifi_pass = args.wifi_pass or gen_password(14, symbols=False)
        apn = args.apn
        reset_before = args.reset_before
        reset_pw_subs = args.reset_passwall_subs
        offline_mode = True if args.offline else (False if args.online else None)
    else:
        host = prompt("Router IP", args.host)
        hostname = prompt("Router Hostname (no spaces)", args.hostname or "X28-Core")
        brand_name = prompt("Web UI Brand Title", args.brand_name or "X28 Core")
        apn = prompt("Cellular APN (e.g. ZFDI-CGN, or Enter for SIM Auto)", args.apn)

        raw_root = prompt("Root / LuCI / SSH Password (Enter to auto-generate strong random)", args.root_pass, secret=True)
        root_pass = raw_root if raw_root else gen_password(16, symbols=True)

        ssid_2g = prompt("Wi-Fi 2.4 GHz SSID", args.ssid_2g or hostname)
        ssid_5g = prompt("Wi-Fi 5 GHz SSID", args.ssid_5g or f"{hostname}-5G")
        raw_wifi = prompt("Wi-Fi 6 Password (Enter to auto-generate strong random)", args.wifi_pass, secret=True)
        wifi_pass = raw_wifi if raw_wifi else gen_password(14, symbols=False)

        if args.reset_before:
            reset_before = True
        else:
            reset_before = prompt("Reset existing custom scripts/cron/AdBlock/theme before applying? (y/N)", "N").lower().startswith("y")
        reset_pw_subs = args.reset_passwall_subs
        if reset_before and not reset_pw_subs:
            reset_pw_subs = prompt("Also clear existing PassWall 2 subscriptions/nodes? (y/N)", "N").lower().startswith("y")

        if args.offline:
            offline_mode = True
        elif args.online:
            offline_mode = False
        elif has_offline_cache:
            offline_mode = prompt("Use 100% OFFLINE local cache (works with no SIM / no router internet)? (Y/n)", "Y").lower() != "n"
        else:
            offline_mode = False

    key_path = ensure_ssh_key(hostname)
    existing_key = Path(args.ssh_key) if args.ssh_key else None
    ssh = bootstrap_ssh_access(host, key_path, existing_key)

    # Smart auto-detect when non-interactive & neither --offline nor --online was forced
    if offline_mode is None:
        wan_probe = ssh.run("curl -4 -sfI --max-time 4 https://downloads.openwrt.org >/dev/null 2>&1 && echo ONLINE || echo OFFLINE", check=False)
        router_online = "ONLINE" in (wan_probe.stdout or "")
        if not router_online and has_offline_cache:
            print("[*] Router has no WAN internet — automatically enabling 100% OFFLINE mode using local cache!")
            offline_mode = True
        else:
            offline_mode = False

    cfg: dict[str, object] = {
        "host": host,
        "hostname": hostname,
        "brand_name": brand_name,
        "root_pass": root_pass,
        "ssid_2g": ssid_2g,
        "ssid_5g": ssid_5g,
        "wifi_pass": wifi_pass,
        "apn": apn,
        "theme": args.theme,
        "offline": offline_mode,
        "reset_before": reset_before,
        "reset_passwall_subs": reset_pw_subs,
    }

    print(f"[*] Packing X28 Core 2026 ({args.theme}) theme, upgraded LuCI views, cron & Bandwidth Limits app...")
    bundle_tar = pack_assets(args.theme)
    ssh.upload(bundle_tar, "/tmp/x28-core-bundle.tar.gz")
    bundle_tar.unlink(missing_ok=True)

    if offline_mode:
        print("[*] Packing & uploading 100% OFFLINE bundle (OpenWrt 23.05.5 IPKs + 353k AdBlock cache + Iran GeoIP/GeoSite)...")
        offline_tar = pack_offline_bundle()
        ssh.upload(offline_tar, "/tmp/x28-offline-bundle.tar.gz")
        offline_tar.unlink(missing_ok=True)

    favicon_src = (
        ASSETS_STANDALONE_DIR / "www" / "luci-static" / "niliacore" / "img" / "favicon.svg"
        if args.theme == "gold"
        else ASSETS_THEME_DIR / "favicon.svg"
    )
    svg_bytes = favicon_src.read_bytes()
    svg_b64 = "data:image/svg+xml;base64," + base64.b64encode(svg_bytes).decode("ascii")

    print("[*] Running full automated provisioning on router (takes ~2-3 minutes)...\n")
    script = build_remote_script(cfg, svg_b64)
    ssh.run(script, check=True, stream=True)

    backup_local: Path | None = None
    try:
        CREDENTIALS_DIR.mkdir(parents=True, exist_ok=True)
        backup_local = CREDENTIALS_DIR / f"{hostname}-config-backup.tar.gz"
        ssh.download("/root/x28-config-backup.tar.gz", backup_local)
    except Exception as exc:
        print(f"[!] Note: could not pull config backup (Wi-Fi may be reloading): {exc}")
        backup_local = None

    cred_file = save_credentials_file(cfg, key_path, backup_local)
    print("\n============================================================")
    print(f"  DONE! All credentials & summary saved to:")
    print(f"  {cred_file}")
    print("============================================================")
    return 0


if __name__ == "__main__":
    sys.exit(main())
