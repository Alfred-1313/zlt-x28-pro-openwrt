**[Download the panel add-on for this fork](https://github.com/Alfred-1313/zlt-x28-pro-openwrt/releases/latest)** · [Persian guide](docs/routing-fa.md) · This archive updates the panel. Do not flash it as firmware.

<div align="center" style="text-align: center;">
  <p><a href="README.md"><strong>English</strong></a> &nbsp;|&nbsp; <a href="README.fa.md"><strong>فارسی</strong></a></p>
  <p><img src="assets/luci-theme-niliacore/root/www/luci-static/niliacore/img/favicon.svg" alt="NiliaCore Logo" width="112"></p>
  <h1 align="center" style="text-align: center;">NiliaCore OpenWrt Suite for ZLT X28 &amp; X28 PRO</h1>
  <p align="center" style="text-align: center;">
    <strong>Custom 5G CPE Firmware Suite &bull; Bilingual EN/فا RTL UI &bull; Multi-Entry Cell &amp; Band Lock &bull; Real-Media Proxy Benchmarker &bull; SIM Quota &amp; Balance &bull; Telegram OTP Bot &bull; 1-Click GitHub OTA</strong><br>
    <em>Production-grade OpenWrt 23.05.5 firmware experience engineered for the ZLT X28 and ZLT X28 PRO 5G CPE family.</em>
  </p>
  <p align="center" style="text-align: center;">
    <a href="https://github.com/Alfred-1313/zlt-x28-pro-openwrt/releases/latest"><img alt="Panel stable" src="https://img.shields.io/badge/Panel-stable-D99B26?label=Release&color=D99B26&style=flat-square&logo=github&logoColor=white"></a>&nbsp;<a href="#hardware-compatibility"><img alt="OpenWrt 23.05.5" src="https://img.shields.io/badge/OpenWrt-23.05.5%20%2F%20ARMv8-00B5E2?style=flat-square&logo=openwrt&logoColor=white"></a>&nbsp;<a href="#hardware-compatibility"><img alt="ZLT X28 / X28 PRO" src="https://img.shields.io/badge/Supported-ZLT%20X28%20%26%20X28%20PRO-1F2937?style=flat-square"></a>&nbsp;<a href="#2-bilingual-english--persian-rtl-interface"><img alt="Bilingual EN / FA" src="https://img.shields.io/badge/UI-Bilingual%20EN%20%2F%20%D9%81%D8%A7-8B5CF6?style=flat-square"></a>&nbsp;<a href="#9-dual-slot-ab-boot-guard--1-click-github-ota"><img alt="SHA-256 Verified OTA" src="https://img.shields.io/badge/OTA-SHA--256%20Verified-16A34A?style=flat-square"></a><br>
    <a href="https://t.me/parhaam"><img alt="Telegram" src="https://img.shields.io/badge/Telegram-%40parhaam-26A5E4?style=flat-square&logo=telegram&logoColor=white"></a>&nbsp;<a href="https://www.linkedin.com/in/parhaam/"><img alt="LinkedIn" src="https://img.shields.io/badge/LinkedIn-parhaam-0A66C2?style=flat-square&logo=linkedin&logoColor=white"></a>&nbsp;<a href="mailto:parham@live.com"><img alt="Email" src="https://img.shields.io/badge/Email-parham%40live.com-EA4335?style=flat-square&logo=gmail&logoColor=white"></a>&nbsp;<a href="https://parham.id.ir"><img alt="Website" src="https://img.shields.io/badge/Web-parham.id.ir-D99B26?style=flat-square"></a>
  </p>
  <p align="center" style="text-align: center;">
    <sub><strong>v1.0.0 Flagship Release</strong> &bull; Zero PassWall 2 Package Edits &bull; Dual-Slot A/B Safe &bull; Offline Provisioner Ready &bull; Automatic Rollback Snapshots</sub>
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

## ⚡ Why Replace Stock ZLT X28 Firmware?

The **ZLT X28** and **ZLT X28 PRO** pack flagship 5G CPE hardware — MediaTek **MT6890 / T750** 5G modem (`n78` ENDC), **Wi-Fi 6 (MT7915)**, and **2.5GbE** — severely held back by a locked, barebones vendor firmware. **NiliaCore X28 Pro OpenWrt Suite** unlocks the full potential of the hardware while keeping every upgrade preserved across reboots and OTA releases.

| Capability | Stock ZLT X28 / X28 PRO Firmware | NiliaCore X28 Pro OpenWrt Suite (`v1.0.0`) |
| :--- | :--- | :--- |
| **Transparent Proxy & Split-Tunneling** | ❌ Locked vendor OS — no `PassWall 2`, `Xray`, or `Sing-box`; every phone/TV/console needs a separate VPN app | ✅ Built-in **PassWall 2 (`Xray` / `Sing-box`)** with Iran Direct/Proxy shunt, **Proxy Stability** real Instagram/YouTube benchmarker, Sticky Primary + Failover, and direct-fallback watchdog |
| **Router-Wide Ad & Tracker Blocking** | ❌ None — ads, telemetry, and phishing domains hit every device on Wi-Fi/LAN | ✅ **AdBlock Fast** with 15 curated blocklists (HaGeZi Multi PRO, TIF, Malware, PersianBlocker) synced with PassWall 2 DNS |
| **VPN Protocols (WireGuard / OpenVPN)** | ❌ Not supported (or stripped down / unusable) | ✅ Full **WireGuard** & **OpenVPN** client/server support right inside LuCI (`Network → OpenVPN` & `Status → WireGuard`) |
| **Per-Device QoS & Bandwidth Limits** | ❌ No per-device speed caps or anti-bufferbloat queuing | ✅ Native **`Network → Bandwidth Limits & QoS`** with `fq_codel` anti-lag + per-host download/upload shaping |
| **Telegram Bot, SMS & SIM Hub** | ❌ Must be on home LAN & open a dated, cramped stock SMS page with no OTP copy, webhooks, or remote forwarding | ✅ **`Services → SMS & SIM Hub`** (5G SMS inbox/composer, 1-click OTP copy, Phone Book, HTTP API/Webhooks) paired with **`Services → Telegram & Alerts`** for instant remote SMS OTP forwarding & router commands (`/status`, `/signal`, `/sms`, `/switch`) |
| **Dynamic DNS & Scheduled Wake on LAN** | ❌ Locked to a handful of legacy DDNS sites (no Cloudflare); zero scheduled WoL automation | ✅ **`Services → Dynamic DNS`** (Cloudflare + 90+ providers, disabled by default for zero idle load) & **`Services → Wake on LAN`** (instant + cron-backed recurring schedules with Sat–Wed & Mon–Fri presets and zero background RAM) |
| **Guest Wi-Fi & QR Code** | ❌ Basic or non-isolated Wi-Fi with no offline QR sharing | ✅ 1-click **Isolated Guest Wi-Fi** (`192.168.79.0/24`, LAN/LuCI/SSH blocked) + 100% offline SVG QR code card |
| **5G/LTE Signal History & RF Advisor** | ❌ Snapshot numbers only — zero historical charts or objective Band/PCI comparison | ✅ **`Status → Signal & RF Advisor`** with 24h 5G ENDC (`n78`) / LTE RSRP/RSRQ/SINR SVG charts, live neighbor cells, and 1-click RF + Direct WAN speed ranking |
| **Cell & Band Locking** | ❌ Single lock or broken vendor page with no failover | ✅ **Multi-Entry `EARFCN + PCI` Lock** (priority-ordered failover + `CFUN=0/1` recovery), full 4G/5G Band Lock, and live PLMN scanner |
| **Carrier Balance Check (SMS & USSD)** | ❌ Manual SIM removal or cryptic AT commands to check remaining bundle/credit | ✅ Built right into **`Status → SIM Quota & Traffic`**: auto-detects **Irancell / MCI / Rightel / Shatel**, zero-cost Inbox SMS balance parsing, 1-click SMS inquiry (`MCI 8080` & custom shortcodes), and live USSD console |
| **Network Diagnostics** | ❌ Minimal ping tool with no proxy awareness | ✅ **Dual-Mode Diagnostics**: auto-detects **Direct WAN** (default — bypasses PassWall 2 & local DNS) and **Via PassWall 2** (tunnel latency, exit IP/country & path trace) |
| **Boot Integrity, Backups & OTA Updates** | ❌ No dual-slot health visibility, no safe `misc` backup, abandoned vendor updates | ✅ **Dual-Slot A/B Boot Guard**, 1-click **PC-side browser `Download misc Backup` (zero router flash wear)**, rotating backups, and **SHA-256 verified 1-click GitHub OTA updates + rollback** |
| **Interface, Navigation & Language** | ❌ Dated, cluttered single-language vendor UI | ✅ **NiliaCore Light & Dark UI** with 1-click **`EN / فا` Bilingual LTR ↔ RTL** toggle (`Vazirmatn` + `DM Sans`) on Login & Top Nav, **Frequency-First navigation**, and live update notifications |

<p align="center">
  <strong>Explore:</strong>&nbsp;
  <a href="#complete-services--vpn-stack">Services &amp; VPN Stack</a> &bull;
  <a href="#1-niliacore-interface--system-telemetry">Overview</a> &bull;
  <a href="#2-bilingual-english--persian-rtl-interface">Bilingual EN / فا</a> &bull;
  <a href="#3-proxy-stability--long-term-media-test">Proxy Stability</a> &bull;
  <a href="#4-sim-quota-top-talkers--carrier-balance-sms--ussd">SIM Quota &amp; Balance</a> &bull;
  <a href="#5-5g-endc-n78-signal--rf-advisor">5G RF Advisor</a> &bull;
  <a href="#6-isolated-guest-wi-fi--offline-qr-code-card">Guest Wi-Fi QR</a> &bull;
  <a href="#7-sms--sim-hub-messages-1-click-otp-phone-book--api">SMS &amp; SIM Hub</a> &bull;
  <a href="#8-telegram-bot-remote-sms-otp--instant-alerts">Telegram Bot</a> &bull;
  <a href="#9-dual-slot-ab-boot-guard--1-click-github-ota">Boot Guard &amp; OTA</a> &bull;
  <a href="#10-dual-mode-network-diagnostics">Diagnostics</a> &bull;
  <a href="#hardware-compatibility">Hardware</a>
</p>

---

<h2 id="complete-services--vpn-stack">🧩 Complete Services &amp; VPN Stack</h2>

Every essential gateway service is pre-integrated, memory-tuned (`192 MiB LZ4 ZRAM` + multi-core RPS packet steering), and surfaced via **Frequency-First Navigation** (`Status → Network → Services → Statistics → System`, with `OpenVPN` neatly under `Network`):

| Category | Included Modules & Capabilities |
| :--- | :--- |
| **Proxy & Smart Routing** | **PassWall 2** (`Xray` / `Sing-box` Iran Direct & AdsBlock shunt, daily 05:00 GeoIP/GeoSite + subscription refresh, Shecan anti-poisoning SNI rescue, direct-fallback watchdog) &bull; **Proxy Stability** (`Services → Proxy Stability` real Instagram/YouTube parallel benchmarker + Sticky Primary failover) |
| **VPN Protocols** | **WireGuard** (kernel-fast modern VPN + status monitor) &bull; **OpenVPN** (full client/server LuCI integration) |
| **Security, Filtering & QoS** | **AdBlock Fast** (15 curated lists synced with PassWall 2 DNS) &bull; **Bandwidth Limits & QoS** (`Network → Bandwidth Limits & QoS`, `fq_codel` + per-host shaping) &bull; **Isolated Guest Wi-Fi** (`192.168.79.0/24` + offline SVG QR) |
| **Cellular, SMS & Balance** | **SMS & SIM Hub** (`Services → SMS & SIM Hub`, replacing stock `Telephony`: 5G SMS inbox & composer, 1-click OTP copy, Phone Book, HTTP API/Webhooks) &bull; **SIM Quota & Top Talkers** (`Status → SIM Quota & Traffic`) &bull; **Carrier Balance Check** (auto-detect `Irancell` / `MCI` / `Rightel` / `Shatel`, Inbox SMS parser, 1-click SMS `8080`, live USSD) &bull; **5G ENDC (`n78`) Signal & RF Advisor** &bull; **Multi-Entry EARFCN+PCI & Band Lock** |
| **Automation, Telemetry & Utilities** | **Telegram & Alerts** (zero-idle-RAM bot + instant SMS OTP forwarding) &bull; **Dynamic DNS (DDNS)** (`Services → Dynamic DNS`, Cloudflare + 90+ providers, disabled by default for zero idle load) &bull; **Scheduled Wake on LAN** (`Services → Wake on LAN`, cron-backed `etherwake` with Sat–Wed / Mon–Fri presets & zero background RAM) &bull; **Bandwidth Monitor (`nlbw`)** &bull; **Web Terminal (`ttyd` over HTTPS)** &bull; **UPnP** (NAT2 gaming, secure mode) &bull; **Watchcat** (smart cellular WAN recovery without reboot loops) &bull; **Dual-Slot Boot Guard & 1-Click GitHub OTA** |

---

## 🔍 Feature Tour (`1440×900` Live Screenshots)

### 1. NiliaCore Interface & System Telemetry

A unified Dark & Light LuCI experience with **Frequency-First menu ordering** (`Status → Network → Services → Statistics → System`, with `OpenVPN` under `Network`), live suite version indicator (`NiliaCore v1.0.0`) in both the login screen and footer, automatic right-side floating update alerts on login when a newer release is available, dynamic hardware model detection (**ZLT X28** & **ZLT X28 PRO**), filtered SoC thermal telemetry, crisp `Wi-Fi 6 · 2.4 / 5 GHz` cards, and an embedded SIM Data Quota bar on `Status → Overview`.

<p align="center">
  <img src="docs/screenshots/overview-dark.png" alt="NiliaCore Status Overview and System Telemetry" width="940">
  <br>
  <em>Status Overview showing live hardware telemetry, load averages, Wi-Fi 6 band badges, and thermal sensors in NiliaCore Dark Mode.</em>
</p>

---

### 2. Bilingual English / Persian (RTL) Interface

Switch effortlessly between **English (LTR)** and **Persian / فارسی (RTL with `Vazirmatn` typography)** in 1 click directly from either the **Login screen** or the **Top Navigation bar** (`EN / فا`). Preferences persist seamlessly across LuCI views without modifying upstream packages.

<p align="center">
  <img src="docs/screenshots/overview-fa-dark.png" alt="NiliaCore Persian RTL Interface" width="940">
  <br>
  <em>Full Persian (RTL) interface with native <code>Vazirmatn</code> typography, mirrored navigation, and instant <code>EN / فا</code> toggle.</em>
</p>

---

### 3. Proxy Stability & Long-Term Media Test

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

### 4. SIM Quota, Top Talkers & Carrier Balance (SMS / USSD)

Monitor your monthly cellular SIM bundle, identify heavy LAN/Wi-Fi consumers in real time, and check official carrier remaining data & credit without ever removing the SIM card.

<p align="center">
  <img src="docs/screenshots/sim-quota-dark.png" alt="SIM Quota, Top Talkers and Carrier Balance SMS USSD" width="940">
  <br>
  <em>Monthly cellular quota tracker, live per-device traffic share via <code>nlbwmon</code>, and built-in Carrier Balance Check (SMS &amp; USSD).</em>
</p>

* **Auto-Detected Carrier Balance (`x28-balance`):** Automatically detects your active 5G/LTE operator (**Irancell**, **MCI / Hamrah-e Aval**, **Rightel**, **Shatel Mobile**).
* **Zero-Cost Inbox SMS Parsing + 1-Click Inquiry + Live USSD:** Reads existing carrier balance SMS right from the modem inbox at zero cost, sends 1-click SMS balance inquiries (`MCI 8080` or custom shortcodes), and provides an interactive live USSD console.
* **NAND Flash Protection & Proactive Alerts:** Accumulates WAN `rx_bytes`/`tx_bytes` deltas in RAM and flushes `/etc/x28-quota.json` at most every 30 minutes or 50 MiB, with configurable 80%/95% Telegram push warnings.

---

### 5. 5G ENDC (`n78`) Signal & RF Advisor

Compare 5G ENDC (`n78`) + LTE anchor bands and tower PCIs objectively instead of guessing.

<p align="center">
  <img src="docs/screenshots/rf-advisor-dark.png" alt="5G ENDC n78 Signal History and Band/PCI Advisor" width="940">
  <br>
  <em>Live 5G ENDC (<code>n78</code>) + LTE telemetry, 24-hour serving-cell RSRP/RSRQ/SINR SVG trend chart, Band &amp; PCI speed ranking, and neighbor cells.</em>
</p>

* **5G ENDC (`n78`) & LTE Anchor Telemetry:** Displays real-time 5G NR + LTE serving RAT, Band, EARFCN/NR-ARFCN, PCI, RSRP, RSRQ, and SINR.
* **24-Hour Signal Ring Buffer:** Logs serving-cell metrics every 5 minutes into a zero-dependency SVG chart.
* **1-Click RF + Direct WAN Speed Snapshot:** Pairs live serving-cell signal metrics with direct ISP ping and download throughput so every tested Band/PCI lock is ranked side by side.

---

### 6. Isolated Guest Wi-Fi & Offline QR Code Card

Create a segregated guest hotspot in 1 click without exposing your home devices, NAS, LuCI, or SSH.

<p align="center">
  <img src="docs/screenshots/guest-wifi-dark.png" alt="Isolated Guest Wi-Fi and Offline QR Code Card" width="940">
  <br>
  <em>Isolated <code>192.168.79.0/24</code> Guest Wi-Fi with AP client isolation, optional speed cap, and 100% offline SVG QR code.</em>
</p>

* **Strict Firewall Isolation:** Dedicated `br-guest` bridge + `guest` zone allowing only DHCP, DNS, and `guest → wan` internet access.
* **100% Offline QR Engine:** Generates standards-compliant ISO/IEC 18004 `WIFI:T:WPA;...` QR codes natively in browser SVG with zero external requests.

---

### 7. SMS & SIM Hub (Messages, 1-Click OTP, Phone Book & API)

Replaces stock `Telephony` with a modern NiliaCore **SMS & SIM Hub** (`Services → SMS & SIM Hub`) for managing 5G SIM messages, verification codes, contacts, and automated webhooks.

<p align="center">
  <img src="docs/screenshots/sms-hub-dark.png" alt="SMS and SIM Hub Messages, Compose, 1-Click OTP Copy and Phone Book" width="940">
  <br>
  <em>SMS &amp; SIM Hub featuring live KPI counters, 5G SMS composer with GSM-7/Persian UCS-2 multipart detection, and 1-click OTP copy.</em>
</p>

* **Compose & Send 5G SMS:** Recipient autocomplete backed by your Phone Book, live 3GPP GSM-7 / Persian UCS-2 character & multipart counter, and instant right-side floating toast confirmation.
* **Smart Inbox & 1-Click OTP Copy:** Live search and `All / Received / Sent` filter, automatic Phone Book sender resolution, built-in EN/FA 4–8 digit verification code extractor with 1-click **`Copy OTP`**, and quick **`Reply`** fill.
* **Phone Book & HTTP API / Webhooks:** Dedicated searchable contacts manager plus Webhook URL configuration, API key generator with 1-click **`Copy Key`** & **`Revoke`**, and ready-to-paste `curl` snippets.

---

### 8. Telegram Bot, Remote SMS OTP & Instant Alerts

Monitor your modem and read incoming SIM verification SMS codes remotely from Telegram.

<p align="center">
  <img src="docs/screenshots/telegram-alerts-dark.png" alt="Telegram Bot, Remote SMS OTP, and Instant Alerts" width="940">
  <br>
  <em>Zero-idle-RAM Telegram bot with strict Chat ID allowlist, remote commands, SIM SMS/OTP forwarding, and instant push alerts.</em>
</p>

* **Remote Commands:** `/status`, `/signal`, `/quota`, `/sms`, `/bench`, `/bench_run`, `/switch`, and two-step `/reboot_confirm`.
* **Automatic Push Alerts:** Incoming SIM SMS OTP forwarding, SIM quota 80%/95%, PassWall 2 failover/recovery, SoC thermal threshold, and unknown Wi-Fi device alerts with anti-spam cooldowns.

---

### 9. Dual-Slot A/B Boot Guard & 1-Click GitHub OTA

Inspect MT6890 dual-slot boot integrity and install future updates directly from GitHub in one click.

<p align="center">
  <img src="docs/screenshots/boot-ota-dark.png" alt="Dual-Slot A/B Boot Health Guard and GitHub OTA Updater" width="940">
  <br>
  <em>Read-only MT6890 <code>misc</code> A/B slot health inspector paired with SHA-256 verified 1-click GitHub Releases OTA updater.</em>
</p>

* **Read-Only Boot Slot Audit & PC-Side `Download misc Backup`:** Verifies all 4 redundant boot-control records in `/dev/mtd3` (`misc`), Slot A/B priority & confirmed tries (`0`), `x28-bootok` status, and streams a byte-verified **`Download misc Backup`** straight to your browser on PC (**zero router flash wear**).
* **Formatted OTA Changelog & SHA-256 Verified Rollback:** Renders structured release notes right inside `System → Boot & OTA`, downloads `x28-niliacore-suite-<ver>.tar.gz` + `.sha256`, verifies checksum before writing, archives `/overlay/x28-ota-rollback.tar.gz`, and extracts cleanly while **never overwriting `/etc/config/*` user secrets or subscriptions**.

---

### 10. Dual-Mode Network Diagnostics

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
| **Kernel** | Vendor `4.19.205` (retains native MT6890 `ccci`/`mipc` 5G baseband, `mt_wifi` + WED offload, 2.5GbE PHY, and telephony/SMS/USSD hardware) |
| **Flash Safety** | Dual-Slot A/B (`rootfs_a` / `rootfs_b`) with `x28-bootok` confirmation and `/etc/sysupgrade.conf` persistence |
| **Provisioning** | Supports both **Online** and **100% Offline** provisioning (for fresh modems without a SIM card or internet) |

---

<h2 id="security">🛡️ Privacy, Security &amp; Architecture</h2>

* **Zero Hardcoded Secrets:** No passwords, Telegram bot tokens, SSH keys, MTD dumps, or VPN subscriptions are stored in this repository (enforced by `.gitignore` and automated audits).
* **Hardened Router Permissions:** `/etc/config/x28_tgbot` and `/etc/config/niliacore` enforce `0600` permissions; Telegram bot enforces a strict single-Chat-ID allowlist.
* **Read-Only Hardware Guard:** `x28-bootguard` never writes to flash MTD partitions.
* **Input Sanitization:** All shell wrappers (`x28-balance`, `x28-wol-sched`, `x28-diag`, `x28-ota`, `x28-guestwifi`) validate inputs against strict character allowlists before execution.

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
    <a href="https://github.com/ParhamGhafouri"><img alt="GitHub: ParhamGhafouri" src="https://img.shields.io/badge/GitHub-ParhamGhafouri-24292e?style=flat-square&logo=github"></a>&nbsp;<a href="https://t.me/parhaam"><img alt="Telegram: parhaam" src="https://img.shields.io/badge/Telegram-%40parhaam-26A5E4?style=flat-square&logo=telegram&logoColor=white"></a>&nbsp;<a href="https://www.linkedin.com/in/parhaam/"><img alt="LinkedIn: parhaam" src="https://img.shields.io/badge/LinkedIn-parhaam-0A66C2?style=flat-square&logo=linkedin&logoColor=white"></a>&nbsp;<a href="https://parham.id.ir"><img alt="Web: parham.id.ir" src="https://img.shields.io/badge/Web-parham.id.ir-D99B26?style=flat-square"></a>
  </p>
</div>
