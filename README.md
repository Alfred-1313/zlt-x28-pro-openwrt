<div align="center" style="text-align: center;">
  <p><a href="README.md"><strong>English</strong></a> &nbsp;|&nbsp; <a href="README.fa.md"><strong>فارسی</strong></a></p>
  <p><img src="assets/luci-theme-niliacore/root/www/luci-static/niliacore/img/favicon.svg" alt="NiliaCore Logo" width="112"></p>
  <h1 align="center" style="text-align: center;">NiliaCore OpenWrt Suite for ZLT X28 &amp; X28 PRO</h1>
  <p align="center" style="text-align: center;">
    <strong>Custom 5G CPE Firmware Suite &bull; Multi-Entry Cell &amp; Band Lock &bull; Real-Media Proxy Benchmarker &bull; SIM Quota &bull; Telegram OTP Bot &bull; 1-Click GitHub OTA</strong><br>
    <em>Production-grade OpenWrt 23.05.5 firmware experience engineered for the ZLT X28 and ZLT X28 PRO 5G CPE family.</em>
  </p>
  <p align="center" style="text-align: center;">
    <a href="https://github.com/ParhamGhafouri/zlt-x28-pro-openwrt/releases/latest"><img alt="Latest Release" src="https://img.shields.io/github/v/release/ParhamGhafouri/zlt-x28-pro-openwrt?label=Release&color=D99B26&style=flat-square&logo=github&logoColor=white"></a>&nbsp;<a href="#hardware-compatibility"><img alt="OpenWrt 23.05.5" src="https://img.shields.io/badge/OpenWrt-23.05.5%20%2F%20ARMv8-00B5E2?style=flat-square&logo=openwrt&logoColor=white"></a>&nbsp;<a href="#hardware-compatibility"><img alt="ZLT X28 / X28 PRO" src="https://img.shields.io/badge/Supported-ZLT%20X28%20%26%20X28%20PRO-1F2937?style=flat-square"></a>&nbsp;<a href="#7-dual-slot-ab-boot-guard--1-click-github-ota"><img alt="SHA-256 Verified OTA" src="https://img.shields.io/badge/OTA-SHA--256%20Verified-16A34A?style=flat-square"></a><br>
    <a href="https://t.me/parhaam"><img alt="Telegram" src="https://img.shields.io/badge/Telegram-%40parhaam-26A5E4?style=flat-square&logo=telegram&logoColor=white"></a>&nbsp;<a href="https://www.linkedin.com/in/parhaam/"><img alt="LinkedIn" src="https://img.shields.io/badge/LinkedIn-parhaam-0A66C2?style=flat-square&logo=linkedin&logoColor=white"></a>&nbsp;<a href="mailto:parham@live.com"><img alt="Email" src="https://img.shields.io/badge/Email-parham%40live.com-EA4335?style=flat-square&logo=gmail&logoColor=white"></a>&nbsp;<a href="https://parham.id.ir"><img alt="Website" src="https://img.shields.io/badge/Web-parham.id.ir-D99B26?style=flat-square"></a>
  </p>
  <p align="center" style="text-align: center;">
    <sub><strong>Zero PassWall 2 Package Edits</strong> &bull; Dual-Slot A/B Safe &bull; Offline Provisioner Ready &bull; Automatic Rollback Snapshots</sub>
  </p>
</div>

---

> [!IMPORTANT]
> ### First-Time Installation — Hardware Flash Required (Contact Me First)
>
> Stock **ZLT X28** and **ZLT X28 PRO** units ship with locked vendor firmware and a MediaTek MT6890 BROM/preloader layout that **cannot be installed from the stock web interface**.
>
> **To install this custom OpenWrt build on your modem for the first time, please contact me first.** Initial flashing requires physical access to the device (sending or handing over your modem) so I can safely back up your unique factory calibration partitions (`nvram`, `nvdata`, `nvcfg`, `proinfo`, `misc`), flash the dual-slot A/B OpenWrt 23.05.5 image, and provision the complete NiliaCore Suite.
>
> **After initial installation**, every future theme, feature, and security update is installed **over-the-air in 1 click** right inside **`System → Boot & OTA`** — you will never need to send the device again.
>
> **Get in touch with Parham Ghafouri:**
> - **Telegram:** [@parhaam](https://t.me/parhaam)
> - **LinkedIn:** [linkedin.com/in/parhaam](https://www.linkedin.com/in/parhaam/)
> - **Email:** [parham@live.com](mailto:parham@live.com)
> - **Website:** [parham.id.ir](https://parham.id.ir)

---

## 🚀 Overview

The **ZLT X28** and **ZLT X28 PRO** pack flagship 5G CPE hardware — MediaTek **MT6890 / T750** 5G modem, **Wi-Fi 6 (MT7915)**, and **2.5GbE** — held back by locked, sluggish stock firmware.

**NiliaCore OpenWrt Suite** replaces the stock limitations with a **clean, self-healing OpenWrt 23.05.5 gateway** tailored for real-world cellular & multi-device home/office networks: transparent proxy stability testing against real Instagram/YouTube media, ISP-aware dual-mode diagnostics, multi-entry 4G/5G cell & band locking, flash-friendly SIM quota tracking, remote Telegram control with SIM SMS OTP forwarding, isolated Guest Wi-Fi with offline QR codes, and SHA-256 verified GitHub OTA updates.

<p align="center">
  <strong>Explore:</strong>&nbsp;
  <a href="#1-niliacore-interface--system-telemetry">Overview</a> &bull;
  <a href="#2-proxy-stability--long-term-media-test">Proxy Stability</a> &bull;
  <a href="#3-sim-monthly-data-quota--live-top-talkers">SIM Quota</a> &bull;
  <a href="#4-5g--lte-signal-history--bandpci-advisor">RF Advisor</a> &bull;
  <a href="#5-isolated-guest-wi-fi--offline-qr-code-card">Guest Wi-Fi QR</a> &bull;
  <a href="#6-telegram-bot-remote-sms-otp--instant-alerts">Telegram Bot</a> &bull;
  <a href="#7-dual-slot-ab-boot-guard--1-click-github-ota">Boot Guard &amp; OTA</a> &bull;
  <a href="#8-dual-mode-network-diagnostics">Diagnostics</a> &bull;
  <a href="#hardware-compatibility">Hardware</a> &bull;
  <a href="#security">Security</a>
</p>

---

## ✨ Key Capabilities

| Feature | LuCI Location | What It Provides |
| :--- | :--- | :--- |
| **NiliaCore Design System & Navigation** | Global UI + Login | Warm-obsidian Dark & Cream Light themes, DM Sans + Vazirmatn Persian typography, **Frequency-First menu ordering** (`Status → Network → VPN → Services → Statistics → System`), live suite version indicator (`NiliaCore v1.0.0`) in both footer and login screen, automatic right-side floating **login update notification**, and crisp `Wi-Fi 6 · 2.4 / 5 GHz` badges. |
| **PassWall 2 & Proxy Stability** | `Services → PassWall 2` & `Proxy Stability` | Pre-tuned Xray/Sing-box Iran split-tunnel shunt plus parallel isolated Xray benchmarker (`sockopt.mark=255`) testing real public Instagram Reels & YouTube endpoints per subscription group. Ranks strictly by lowest packet loss first, uses **Sticky Primary + Failover-Only** (zero country-hopping), and survives PassWall 2 updates. |
| **SIM Monthly Quota & Top Talkers** | `Status → SIM Quota & Traffic` + `Overview` | Flash-friendly monthly cellular quota tracker with billing-cycle reset, 80%/95% warnings, live rate, and per-device `nlbwmon` bandwidth ranking. |
| **5G / LTE Signal & RF Advisor** | `Status → Signal & RF Advisor` | 24-hour serving-cell RSRP/RSRQ SVG trend chart, live neighbor cells, and 1-click RF + Direct WAN speed snapshots to objectively rank Band/PCI locks. |
| **Multi-Entry Cell & Band Lock** | `Network → Interfaces → wan` | Single or multiple priority-ordered `EARFCN + PCI` locks with automatic failover & `CFUN=0/1` recovery, plus full 4G/5G Band Lock. |
| **Isolated Guest Wi-Fi & Bandwidth Limits** | `Network → Guest Wi-Fi` & `Bandwidth Limits & QoS` | 1-click isolated `192.168.79.0/24` guest network (LAN/LuCI/SSH blocked) with 100% offline SVG QR code, plus per-device **Bandwidth Limits & QoS** (`fq_codel` anti-lag + per-host shaping). |
| **Telegram Bot & Remote SMS OTP** | `Services → Telegram & Alerts` | Lightweight 1-min cron bot (zero idle RAM, strict Chat ID allowlist) with `/status`, `/signal`, `/quota`, `/sms`, `/bench`, `/switch`, `/reboot_confirm` + push alerts. |
| **Dual-Slot Boot Guard & OTA** | `System → Boot & OTA` | Read-only MT6890 `misc` A/B slot health inspector, 1-click **PC-side browser `Download misc Backup` (zero router flash)**, formatted OTA changelog renderer, and **SHA-256 verified 1-click GitHub OTA updates + rollback**. |
| **Dual-Mode Diagnostics** | `Network → Diagnostics` | **Direct WAN** (default — bypasses PassWall 2 & local DNS cache via ISP WAN + ISP DNS) and auto-detected **Via PassWall 2** (TCP/HTTPS tunnel latency, exit IP/country & path to proxy server). |
| **Full Services, VPN & Self-Healing Stack** | `Services` + `VPN` + Cron | **AdBlock Fast** (15 curated lists synced with PassWall 2 DNS), **Telephony (SMS/Phone book)**, **Bandwidth Monitor (`nlbw`)**, **Web Terminal (`ttyd`)**, **UPnP**, **Wake on LAN**, **Watchcat**, **WireGuard**, **OpenVPN**, PassWall 2 direct-fallback watchdog, Shecan rescue, ZRAM hygiene, and rotating backups. |

---

## 🔍 Feature Tour (`1440×900` Live Screenshots)

### 1. NiliaCore Interface & System Telemetry

A unified Dark & Light LuCI experience with **Frequency-First menu ordering** (`Status → Network → VPN → Services → Statistics → System`), live suite version indicator (`NiliaCore v1.0.0`) in both the login screen and footer, automatic right-side floating update alerts on login when a newer release is available, dynamic hardware model detection (**ZLT X28** & **ZLT X28 PRO**), filtered SoC thermal telemetry, crisp `Wi-Fi 6 · 2.4 / 5 GHz` cards, and an embedded SIM Data Quota bar on `Status → Overview`.

<p align="center">
  <img src="docs/screenshots/overview-dark.png" alt="NiliaCore Status Overview and System Telemetry" width="940">
  <br>
  <em>Status Overview showing live hardware telemetry, load averages, and thermal sensors in NiliaCore Dark Mode.</em>
</p>

---

### 2. Proxy Stability & Long-Term Media Test

Standard single-packet pings often hide heavy packet loss on real streaming traffic. Proxy Stability benchmarks up to 32 servers in parallel over 30s / 60s / 120s against real public Instagram Reels and YouTube endpoints without interrupting active LAN sessions.

<p align="center">
  <img src="docs/screenshots/proxy-stability-dark.png" alt="Proxy Stability and Long-Term Media Test" width="940">
  <br>
  <em>Per-subscription parallel media benchmark ranked strictly by lowest packet loss first, with Sticky Primary + silent failover backups.</em>
</p>

* **Isolated Xray Engine (`sockopt.mark=255`):** Runs on dedicated local ports (`21101+`), keeping active home/office connections completely untouched.
* **Per-Subscription Filtering:** Select any PassWall 2 subscription group (or `All Subscriptions`), automatically skipping dummy expiry/traffic banners.
* **Sticky Primary + Failover-Only:** Pins your traffic to a single country/IP so Google and Instagram never trigger security alerts from country-hopping; switches to standby backups only if the primary goes down or exceeds 10% packet loss during the 5:00 AM daily check.
* **PassWall 2 Update-Proof:** Zero upstream PassWall 2 package files are altered.

---

### 3. SIM Monthly Data Quota & Live Top Talkers

Monitor your cellular SIM bundle and spot heavy LAN/Wi-Fi consumers in real time.

<p align="center">
  <img src="docs/screenshots/sim-quota-dark.png" alt="SIM Monthly Data Quota and Top Talkers" width="940">
  <br>
  <em>Monthly cellular download/upload tracker with billing-cycle countdown and live per-device traffic share via <code>nlbwmon</code>.</em>
</p>

* **NAND Flash Protection:** Accumulates WAN `rx_bytes`/`tx_bytes` deltas in RAM and flushes `/etc/x28-quota.json` at most every 30 minutes or 50 MiB.
* **Proactive Alerts:** Configurable monthly GB cap, billing reset day (1–28), and Warning/Critical thresholds hooked into Telegram push alerts.

---

### 4. 5G / LTE Signal History & Band/PCI Advisor

Compare 4G/5G bands and tower PCIs objectively instead of guessing.

<p align="center">
  <img src="docs/screenshots/rf-advisor-dark.png" alt="5G and LTE Signal History and Band/PCI Advisor" width="940">
  <br>
  <em>24-hour serving-cell RSRP SVG trend chart, Band &amp; PCI comparison ranking with direct WAN speed snapshots, and live neighbor cells.</em>
</p>

* **24-Hour Signal Ring Buffer:** Logs serving RAT, Band, EARFCN, PCI, RSRP, and RSRQ every 5 minutes into a zero-dependency SVG chart.
* **1-Click RF + Speed Snapshot:** Pairs live serving-cell RSRP/RSRQ with direct ISP ping and download throughput so every tested Band/PCI is ranked side by side.

---

### 5. Isolated Guest Wi-Fi & Offline QR Code Card

Create a segregated guest hotspot in 1 click without exposing your home devices, NAS, LuCI, or SSH.

<p align="center">
  <img src="docs/screenshots/guest-wifi-dark.png" alt="Isolated Guest Wi-Fi and Offline QR Code Card" width="940">
  <br>
  <em>Isolated <code>192.168.79.0/24</code> Guest Wi-Fi with AP client isolation, optional speed cap, and 100% offline SVG QR code.</em>
</p>

* **Strict Firewall Isolation:** Dedicated `br-guest` bridge + `guest` zone allowing only DHCP, DNS, and `guest → wan` internet access.
* **100% Offline QR Engine:** Generates standards-compliant ISO/IEC 18004 `WIFI:T:WPA;...` QR codes natively in browser SVG with zero external requests.

---

### 6. Telegram Bot, Remote SMS OTP & Instant Alerts

Monitor your modem and read incoming SIM verification SMS codes remotely from Telegram.

<p align="center">
  <img src="docs/screenshots/telegram-alerts-dark.png" alt="Telegram Bot, Remote SMS OTP, and Instant Alerts" width="940">
  <br>
  <em>Zero-idle-RAM Telegram bot with strict Chat ID allowlist, remote commands, SIM SMS/OTP forwarding, and instant push alerts.</em>
</p>

* **Remote Commands:** `/status`, `/signal`, `/quota`, `/sms`, `/bench`, `/bench_run`, `/switch`, and two-step `/reboot_confirm`.
* **Automatic Push Alerts:** Incoming SIM SMS OTP forwarding, SIM quota 80%/95%, PassWall 2 failover/recovery, SoC thermal threshold, and unknown Wi-Fi device alerts with anti-spam cooldowns.

---

### 7. Dual-Slot A/B Boot Guard & 1-Click GitHub OTA

Inspect MT6890 dual-slot boot integrity and install future updates directly from GitHub in one click.

<p align="center">
  <img src="docs/screenshots/boot-ota-dark.png" alt="Dual-Slot A/B Boot Health Guard and GitHub OTA Updater" width="940">
  <br>
  <em>Read-only MT6890 <code>misc</code> A/B slot health inspector paired with SHA-256 verified 1-click GitHub Releases OTA updater.</em>
</p>

* **Read-Only Boot Slot Audit & PC-Side `Download misc Backup`:** Verifies all 4 redundant boot-control records in `/dev/mtd3` (`misc`), Slot A/B priority & confirmed tries (`0`), `x28-bootok` status, and streams a byte-verified **`Download misc Backup`** straight to your browser on PC (**zero router flash wear**).
* **Formatted OTA Changelog & SHA-256 Verified Rollback:** Renders structured release notes right inside `System → Boot & OTA`, downloads `x28-niliacore-suite-<ver>.tar.gz` + `.sha256`, verifies checksum before writing, archives `/overlay/x28-ota-rollback.tar.gz`, and extracts cleanly while **never overwriting `/etc/config/*` user secrets or subscriptions**.

---

### 8. Dual-Mode Network Diagnostics

Diagnose either your direct ISP cellular link or your live PassWall 2 proxy tunnel from one console.

<p align="center">
  <img src="docs/screenshots/diagnostics-dark.png" alt="Dual-Mode Network Diagnostics" width="940">
  <br>
  <em>Dual-mode Diagnostics: Direct WAN (default — bypasses PassWall 2 &amp; local DNS) and auto-detected Via PassWall 2 tunnel mode.</em>
</p>

* **Direct WAN Mode (Default):** Resolves hostnames directly against upstream ISP DNS and sends ICMP / `mtr -M 255` straight out the cellular WAN interface.
* **Via PassWall 2 Mode:** Automatically detects whether PassWall 2 is running or paused; runs 5× TCP/HTTPS latency probes through the tunnel, shows live exit IP/country, and traces the direct ISP path to the proxy server.

---

<h2 id="hardware-compatibility">💻 Supported Hardware &amp; Custom Build Specifications</h2>

| Specification | Details |
| :--- | :--- |
| **Supported Models** | **ZLT X28 5G CPE** &amp; **ZLT X28 PRO 5G CPE** (MediaTek MT6890 / T750 platform) |
| **OpenWrt Userspace** | OpenWrt `23.05.5` (`armsr/armv8`, AArch64) |
| **Kernel** | Vendor `4.19.205` (retains native MT6890 `ccci`/`mipc` 5G baseband, `mt_wifi` + WED offload, 2.5GbE PHY, and telephony/SMS hardware) |
| **Flash Safety** | Dual-Slot A/B (`rootfs_a` / `rootfs_b`) with `x28-bootok` confirmation and `/etc/sysupgrade.conf` persistence |
| **Provisioning** | Supports both **Online** and **100% Offline** provisioning (for fresh modems without a SIM card or internet) |

---

<h2 id="security">🛡️ Privacy, Security &amp; Architecture</h2>

* **Zero Hardcoded Secrets:** No passwords, Telegram bot tokens, SSH keys, MTD dumps, or VPN subscriptions are stored in this repository (enforced by `.gitignore` and automated audits).
* **Hardened Router Permissions:** `/etc/config/x28_tgbot` and `/etc/config/niliacore` enforce `0600` permissions; Telegram bot enforces a strict single-Chat-ID allowlist.
* **Read-Only Hardware Guard:** `x28-bootguard` never writes to flash MTD partitions.
* **Input Sanitization:** All shell wrappers (`x28-diag`, `x28-ota`, `x28-guestwifi`) validate inputs against strict character allowlists before execution.

---

<div align="center" style="text-align: center;">
  <h2 align="center" style="text-align: center;">🌟 Support &amp; Contact</h2>

  <p align="center" style="text-align: center;">
    Want this custom OpenWrt suite installed on your <strong>ZLT X28</strong> or <strong>ZLT X28 PRO</strong>, or want to support the project? Star the repo and reach out directly!
  </p>

  <p align="center">
    <a href="https://github.com/ParhamGhafouri/zlt-x28-pro-openwrt">
      <img src="https://img.shields.io/github/stars/ParhamGhafouri/zlt-x28-pro-openwrt?style=for-the-badge&label=Star%20on%20GitHub&color=D99B26&logo=github" alt="Star on GitHub">
    </a>
  </p>

  <hr>

  <p align="center" style="text-align: center;">
    <strong>Architected &amp; Developed by Parham Ghafouri</strong><br>
    <a href="https://github.com/ParhamGhafouri"><img alt="GitHub: ParhamGhafouri" src="https://img.shields.io/badge/GitHub-ParhamGhafouri-24292e?style=flat-square&logo=github"></a>&nbsp;<a href="https://t.me/parhaam"><img alt="Telegram: parhaam" src="https://img.shields.io/badge/Telegram-%40parhaam-26A5E4?style=flat-square&logo=telegram&logoColor=white"></a>&nbsp;<a href="https://www.linkedin.com/in/parhaam/"><img alt="LinkedIn: parhaam" src="https://img.shields.io/badge/LinkedIn-parhaam-0A66C2?style=flat-square&logo=linkedin"></a>&nbsp;<a href="https://parham.id.ir"><img alt="Web: parham.id.ir" src="https://img.shields.io/badge/Web-parham.id.ir-D99B26?style=flat-square"></a>
  </p>
</div>
