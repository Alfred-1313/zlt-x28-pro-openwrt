# ZLT X28 PRO 5G CPE — NiliaCore OpenWrt Pro Suite

> **Production-grade OpenWrt 23.05.5 suite, custom NiliaCore LuCI theme, 5G/LTE RF Cell & Band Lock tools, Proxy Stability & Real Media Benchmarker, SIM Quota Tracker, Telegram Bot + Remote SMS OTP Reader, Isolated Guest Wi-Fi QR, Dual-Slot Boot Guard, and 1-Click GitHub OTA Updater for the ZLT X28 PRO 5G CPE (MediaTek MT6890 / T750).**

Engineered by **[Parham Ghafouri](https://github.com/ParhamGhafouri)**.

---

## Highlights & Feature Suite

| Module | Location in LuCI | What It Does |
|---|---|---|
| **NiliaCore Theme (Dark & Light)** | Global UI + Login | Warm-obsidian Dark & refined Cream Light palettes, DM Sans + Vazirmatn Persian typography, modern `base-select` dropdowns, zero-blink modals/buttons, `Wi-Fi 6 · 2.4 / 5 GHz` badges & icon pills. |
| **Proxy Stability & Media Test** | `Services → Proxy Stability` | Parallel isolated Xray benchmarker (`sockopt.mark=255`) testing real public Instagram Reels & YouTube endpoints per subscription group. Ranks by lowest packet loss first, supports **Sticky Primary + Failover-Only** (zero country-hopping!) and 5:00 AM daily auto-run. 100% standalone — survives PassWall 2 updates. |
| **Dual-Mode Diagnostics** | `Network → Diagnostics` | **Direct WAN** (default — bypasses PassWall 2 & local DNS cache via ISP WAN interface + ISP DNS + ICMP mark `0xff`) and **Via PassWall 2** (auto-detected live TCP/HTTPS tunnel latency, proxy exit IP/country & direct path to proxy server). |
| **SIM Monthly Data Quota & Top Talkers** | `Status → SIM Quota & Traffic` + `Overview` | Flash-friendly monthly cellular quota tracker with billing cycle reset, 80%/95% alerts, live rate, and per-device bandwidth ranking via `nlbwmon`. |
| **5G/LTE Signal History & Band/PCI Advisor** | `Status → Signal & RF Advisor` | 24-hour serving-cell RSRP/RSRQ SVG trend logger (5-min ring buffer), live neighbor cells, and 1-click RF + Direct WAN speed snapshots to objectively rank Band + PCI locks. |
| **Multi-Entry EARFCN & PCI Cell Lock** | `Network → Interfaces → wan` | Supports single or multiple priority-ordered `EARFCN + PCI` locks with automatic failover & `CFUN=0/1` recovery, plus full 4G/5G Band Lock. |
| **Telegram Bot, Remote SMS OTP & Alerts** | `Services → Telegram & Alerts` | Lightweight 1-min cron bot (zero permanent RAM footprint, strict Chat ID allowlist). Remote `/status`, `/signal`, `/quota`, `/sms` (reads SIM OTPs via `x28-sms`), `/bench`, `/switch`, `/reboot_confirm` + instant push alerts for incoming SMS, quota thresholds, failover, high SoC temp, and new Wi-Fi devices. |
| **1-Click Isolated Guest Wi-Fi + Offline QR** | `Network → Guest Wi-Fi` | Dedicated isolated `192.168.79.0/24` subnet, AP client isolation, firewall blocking LAN/LuCI/SSH, optional Mbps speed cap, and 100% offline SVG Wi-Fi QR code card. |
| **Dual-Slot A/B Boot Guard & GitHub OTA** | `System → Boot & OTA` | Read-only MT6890 `misc` A/B slot health inspector (priority, boot tries, `x28-bootok`), verified `misc` partition backup snapshots, and **SHA-256 verified 1-click OTA updates + rollback** directly from GitHub Releases. |
| **Curated AdBlock-Fast + PassWall 2 Watchdog** | Background / Cron | 15 curated lists (HaGeZi Multi PRO, TIF, Popup, DoH, Malware, PersianBlocker), Shecan rescue, PassWall 2 health watchdog with direct fallback, ZRAM + hourly RAM hygiene, and rotating config backups. |

---

## Live Screenshots (`1440×900`)

### Status Overview & System Telemetry (Dark Mode)
![Overview Dark](docs/screenshots/overview-dark.png)

### Proxy Stability & Long-Term Media Test (Per-Subscription Parallel Benchmark)
![Proxy Stability Dark](docs/screenshots/proxy-stability-dark.png)

### SIM Monthly Data Quota & Live Top Talkers
![SIM Quota Dark](docs/screenshots/sim-quota-dark.png)

### 5G / LTE Signal History & Band/PCI Advisor
![RF Advisor Dark](docs/screenshots/rf-advisor-dark.png)

### Isolated Guest Wi-Fi & Offline QR Code Card
![Guest Wi-Fi Dark](docs/screenshots/guest-wifi-dark.png)

### Telegram Bot, Remote SMS OTP & Instant Alerts
![Telegram Bot Dark](docs/screenshots/telegram-alerts-dark.png)

### Dual-Slot A/B Boot Guard & 1-Click GitHub OTA Updater
![Boot Guard & OTA Dark](docs/screenshots/boot-ota-dark.png)

### Dual-Mode Network Diagnostics (Direct WAN / Via PassWall 2 — Light Mode)
![Diagnostics Light](docs/screenshots/diagnostics-light.png)

---

## Hardware & Firmware Compatibility

- **Device**: ZLT X28 PRO 5G CPE (MediaTek MT6890 / T750, dual-band MT7915 Wi-Fi 6, RTL8226 2.5GbE)
- **OS Base**: OpenWrt `23.05.5` (`armsr/armv8`) on vendor kernel `4.19.205` (required for proprietary MT6890 `ccci`/`mipc` 5G baseband & `mt_wifi` drivers)
- **Non-Invasive Design**: Zero PassWall 2 package files are modified; all `x28-*` modules are standalone and persisted via `/etc/sysupgrade.conf`.

---

## Quick Start — 1-Click Provisioner

### Online Provisioning (Router has Internet)
```bash
python scripts/provision_x28.py --host 192.168.70.1 --user root --key ~/.ssh/x28_rsa
```

### Offline Provisioning (Router has NO SIM / NO Internet)
Bundles all assets, theme, scripts, AdBlock rules, and configurations from your PC over Ethernet:
```bash
python scripts/provision_x28.py --host 192.168.70.1 --user root --key ~/.ssh/x28_rsa --offline --reset-before
```

---

## In-UI 1-Click OTA Updates

1. Push a version tag (e.g. `git tag v1.0.0 && git push origin v1.0.0`).
2. GitHub Actions (`.github/workflows/release.yml`) automatically validates all JS/shell/Python syntax and publishes:
   - `x28-niliacore-suite-<version>.tar.gz`
   - `x28-niliacore-suite-<version>.tar.gz.sha256`
3. On any provisioned router, open **System → Boot & OTA** and click **Check GitHub Releases → Install Update**.
   - Verifies SHA-256 checksum before touching disk.
   - Automatically snapshots the previous suite to `/overlay/x28-ota-rollback.tar.gz`.
   - Never overwrites `/etc/config/*` user credentials, tokens, or PassWall 2 subscriptions.

---

## Repository Layout

```text
├── .github/workflows/release.yml        # Automated SHA-256 OTA release publisher
├── assets/luci-theme-niliacore/root/    # Complete OpenWrt rootfs overlay (theme + x28 suite)
│   ├── etc/config/                      # Default UCI configs (zero secrets)
│   ├── lib/netifd/proto/                # Multi-entry EARFCN/PCI cell lock & band lock
│   ├── sbin/                            # x28-modem-status, x28-plmn-scan
│   ├── usr/bin/                         # x28-pw2-bench, x28-diag, x28-quota, x28-rflog,
│   │                                    # x28-tgbot, x28-guestwifi, x28-bootguard, x28-ota
│   ├── usr/share/luci/menu.d/           # LuCI menu registrations
│   ├── usr/share/rpcd/acl.d/            # Scoped RPCD ACL definitions
│   └── www/luci-static/                 # NiliaCore CSS/JS + LuCI views
├── docs/screenshots/                    # Real 1440x900 Light & Dark screenshots (privacy-blurred)
└── scripts/
    ├── provision_x28.py                 # 1-click online & offline modem provisioner
    └── build_ota_release.py             # Local OTA tarball + SHA-256 builder
```

---

## Security & Privacy

- All secrets (`bot_token`, Wi-Fi keys, PassWall 2 subscriptions, SSH keys, MTD dumps) are excluded via `.gitignore` and never stored in this repository.
- `/etc/config/x28_tgbot` and `/etc/config/niliacore` enforce `0600` permissions on the router.
- `x28-bootguard` is strictly read-only on flash MTD partitions.
- All user inputs passed from LuCI to shell wrappers (`x28-diag`, `x28-ota`, `x28-guestwifi`) undergo strict allowlist validation.
