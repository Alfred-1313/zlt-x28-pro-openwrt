# Changelog

All notable changes to **NiliaCore X28 Pro Suite** for **ZLT X28** & **ZLT X28 PRO** (OpenWrt 23.05.5) are documented in this file.

## [v1.0.0] - 2026-12-28

### Theme, Navigation & UX
- **NiliaCore Light & Dark UI**: Bespoke design system with unified typography, crisp Wi-Fi 6 `2.4 GHz` / `5 GHz` band badges, custom SSH ASCII banner & MOTD, and live suite version indicator in both the login screen and footer.
- **Frequency-First Menu Ordering**: Non-invasive LuCI navigation order (`Status → Network → VPN → Services → Statistics → System`) with daily tools surfaced at the top of every dropdown.
- **Login Update Notifications**: Automatic right-side floating notification on login whenever a newer verified GitHub release is available.

### Proxy, VPN & Services Stack
- **PassWall 2 & Smart Shunt**: Pre-tuned Xray/Sing-box transparent proxy with Iran direct/proxy shunting, automated daily subscription updates, and Sticky Primary + Failover balancer integration.
- **Proxy Stability & Media Benchmark** (`Services → Proxy Stability`): Per-subscription parallel Instagram Reels & YouTube real-media test with 5:00 AM scheduled auto-switch and zero connection interruption.
- **AdBlock Fast**: Automated ad & tracker blocking synced with PassWall 2 DNS routing.
- **Telegram Bot & Remote SMS OTP** (`Services → Telegram & Alerts`): Instant SMS/OTP forwarding, system alerts, and remote router commands via Telegram.
- **Full Service Suite**: Integrated **Telephony (SMS/Phone book)**, **Bandwidth Monitor (`nlbw`)**, **Web Terminal (`ttyd`)**, **UPnP**, **Wake on LAN**, **Watchcat**, **WireGuard**, and **OpenVPN**.

### 5G/LTE Cellular, Networking & QoS
- **Multi-Entry EARFCN/PCI Cell Lock & Band Lock**: Custom `x28_mipc` modem protocol with multi-row EARFCN + PCI locking, LTE/5G band locking, and live PLMN scanning.
- **Signal & RF Advisor** (`Status → Signal & RF Advisor`): Real-time 5G/LTE RSRP/RSRQ/SINR history charts and band/PCI optimization hints.
- **SIM Quota & Top Talkers** (`Status → SIM Quota & Traffic`): Monthly cellular data quota tracking with per-device traffic breakdown and Overview dashboard widget.
- **Guest Wi-Fi & Bandwidth Limits**: One-click isolated Guest Wi-Fi (`192.168.79.0/24`, LAN/LuCI/SSH blocked) with offline SVG QR code (`Network → Guest Wi-Fi`), plus per-device Bandwidth Limits & QoS (`Network → Bandwidth Limits & QoS`).
- **Dual-Mode Diagnostics** (`Network → Diagnostics`): Auto-detecting Ping, Traceroute, and Nslookup over **Direct WAN** (bypassing PassWall 2 by default) or **Via PassWall 2**.

### Resilience, Boot Guard & OTA
- **Dual-Slot A/B Boot Guard** (`System → Boot & OTA`): Read-only MT6890 Slot A/B boot integrity monitor (`x28-bootok`) with 1-click PC-side browser **`Download misc Backup`** (zero router flash wear) and rotating system backups.
- **1-Click GitHub OTA & Rollback**: SHA-256 verified suite updates directly from GitHub Releases with a formatted OTA changelog renderer, automatic rollback snapshots, and strict preservation of `/etc/config/*` user credentials.
