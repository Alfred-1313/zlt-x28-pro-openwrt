# Changelog

All notable changes to **NiliaCore X28 Pro Suite** for **ZLT X28** & **ZLT X28 PRO** (OpenWrt 23.05.5) are documented in this file.

## Panel stable

- Accept HTTP and HTTPS links in route preview. Show the matched rule, destination and port, distinguish blocked, direct and proxied traffic, and clear stale results when the input changes.

- Set daily, weekly, hourly and boot-time subscription updates from the subscriptions tab. Use native PassWall2 scheduling and show Tehran time alongside the router clock.

- Show provider-reported usage, total, remaining bytes and expiration per subscription. Refresh standard HTTPS account statistics independently and capture reports during regular scheduled updates.

- Manage installed Xray and sing-box versions independently of global routing. Select recent official releases or enter a tag, verify ARM64 downloads and active configurations, then check service recovery after an update.

- Offer explicit sing-box routing with Xray handling XHTTP and encrypted VLESS nodes. Keep strict single-engine checks for all other selections and retain this choice on subscription refresh.
- Supply the local DNS resolver when checking sing-box hostname outbounds. Report unchanged, inactive plaintext XHTTP nodes rejected by Xray without blocking unrelated changes.

- Test saved nodes through a temporary loopback proxy using a verified HTTPS 204 request. Retain ICMP as a separate check.
- Look up Iran list membership locally and add a Direct preset for the IR domain suffixes, GeoSite and GeoIP.
- Apply one engine to all saved nodes, routing profiles and imports. Validate native outbounds and preserve security settings. Reject incompatible changes together.
- Show matching protocol and optional security badges on node cards. Keep live engine status in the header.
- Combine the dashboard, optional login template and HTTPS helper in one rolling panel package.

## [v1.2.4] - 2026-12-30

### Panel sign-in
- Identify the native LuCI sign-in form and restore the password field type when submitting a revealed password. Leave password saving to the browser.
- Provide a per-device HTTPS certificate helper for a single LAN IP, offline tests and a Persian guide. The download contains no device certificates or private keys.

## [v1.2.3] - 2026-12-30

### PassWall2 dashboard
- Show Xray and sing-box with a live highlight for the process serving the default ACL. Retire the legacy connection checks.
- Expose the core log switch and four log levels in the viewer, with confirmed apply and rollback on restart failure. Separate core and service logs, bound the read size and support search, pause and refresh.
- Group direct and remote DNS settings and collapse advanced fields without replacing the native LuCI controls or validation.

## [v1.2.2] - 2026-12-30

### PassWall2 dashboard
- Run short ICMP checks for saved nodes with at most three outstanding requests. Show per-node results and overall progress while preserving the search and route draft.
- Keep a single node management page, one default route selector and the node edit action. Hide the redundant Shunt tab when the dashboard can edit the current profile.
- Preserve VLESS encryption, validate generated outbounds with the installed core before committing and identify the rejected node when Xray reports its tag. Map URLTest to least-ping selection.
- Include the RPC helper, Lua manager, dashboard CSS and subscription guard in the standalone add-on.

## [v1.2.1] - 2026-12-30

### PassWall2 node management
- Added individual node ping and combined ping for all normal proxy nodes.
- Ping results show reachability and round-trip time without exposing server addresses in the UI response.
- Removed dashboard links to duplicate legacy node and subscription editors. The classic pages remain available through their direct LuCI routes for advanced settings.

## [v1.2.0] - 2026-12-30

### PassWall2 dashboard
- Added subscription management with add, edit, refresh-one, refresh-all and bounded link import.
- Added manual VLESS, VMess, Trojan and Shadowsocks node creation with validation.
- Added a global Xray or sing-box core selector. Existing nodes are migrated with compatible transport fields, the initial conversion reset VLESS encryption (fixed in 1.2.2), and sing-box URL-test groups become Xray balancers.
- Added a protected rpcd endpoint for dashboard actions and a guarded subscription importer that prevents mixed-core imports.
- Fixed dashboard tab navigation so internal tabs keep one live view instead of showing stale native forms. Classic PassWall2 pages remain available.

## [v1.0.0] - 2026-12-28

### Theme, Navigation & UX
- **NiliaCore Light & Dark UI**: Bespoke design system with unified typography, crisp Wi-Fi 6 `2.4 GHz` / `5 GHz` band badges, custom SSH ASCII banner & MOTD, and live suite version indicator in both the login screen and footer.
- **Full Bilingual Panel (`EN / فا`)**: 1-click English (LTR) ↔ Persian (RTL with `Vazirmatn`) language switcher in both the Login screen and Top Navigation bar.
- **Frequency-First Menu Ordering**: Non-invasive LuCI navigation order (`Status → Network → Services → Statistics → System`, with `OpenVPN` folded cleanly under `Network → OpenVPN`) and daily tools surfaced at the top of every dropdown.
- **Login Update Notifications**: Automatic right-side floating notification on login whenever a newer verified GitHub release is available.

### Proxy, VPN & Services Stack
- **PassWall 2 & Smart Shunt**: Pre-tuned Xray/Sing-box transparent proxy with Iran direct/proxy shunting, automated daily subscription updates, and Sticky Primary + Failover balancer integration.
- **Proxy Stability & Media Benchmark** (`Services → Proxy Stability`): Per-subscription parallel Instagram Reels & YouTube real-media test with 5:00 AM scheduled auto-switch, zero connection interruption, detached zero-timeout `Pin #1 + 2 Failover` / `Use` background reload (instant `<1s` UI response with zero XHR timeouts), and right-side floating toast notifications.
- **SMS & SIM Hub** (`Services → SMS & SIM Hub`, replacing stock `Telephony`): Redesigned Messages inbox & 5G SMS composer (Phone Book autocomplete, live GSM-7/Persian UCS-2 multipart counter, automatic 4–8 digit OTP extraction with 1-click `Copy OTP`), searchable Phone Book, and HTTP API & Webhooks management with 1-click key copy and `curl` snippet.
- **AdBlock Fast**: Automated ad & tracker blocking synced with PassWall 2 DNS routing.
- **Telegram Bot & Remote SMS OTP** (`Services → Telegram & Alerts`): Instant SMS/OTP forwarding, system alerts, and remote router commands via Telegram.
- **Dynamic DNS (`Services → Dynamic DNS`)**: Pre-installed lightweight DDNS (`luci-app-ddns`, Cloudflare + 90+ providers), disabled by default for zero idle CPU/RAM overhead until configured.
- **Scheduled Wake on LAN (`Services → Wake on LAN`)**: Cron-backed `etherwake` recurring schedules (`x28-wol-sched`, zero background RAM overhead) with day/time presets (`Every day`, `Workweek (Sat–Wed)`, `Weekdays (Mon–Fri)`, `Weekends (Thu–Fri)`, custom days), instant `Wake Now`, and atomic OTA rollback coverage.
- **Full Service Suite**: Integrated **Bandwidth Monitor (`nlbw`)**, **Web Terminal (`ttyd`)**, **UPnP**, **Watchcat**, **WireGuard**, and **OpenVPN**.

### 5G/LTE Cellular, Networking & QoS
- **Multi-Entry EARFCN/PCI Cell Lock & Band Lock**: Custom `x28_mipc` modem protocol with multi-row EARFCN + PCI locking, LTE/5G band locking, and live PLMN scanning.
- **Signal & RF Advisor** (`Status → Signal & RF Advisor`): Real-time 5G/LTE RSRP/RSRQ/SINR history charts and band/PCI optimization hints.
- **SIM Quota & Top Talkers** (`Status → SIM Quota & Traffic`): Monthly cellular data quota tracking (disabled by default, `0 = Unlimited` cap) with per-device traffic breakdown and optional Overview dashboard widget.
- **Carrier Balance Check (SMS & USSD)** (`Status → SIM Quota & Traffic`): Auto-detects 5G/LTE carrier (`Irancell`, `MCI`, `Rightel`, `Shatel`, `Zitel`, `MobinNet`, `HiWEB`), supports zero-cost Inbox SMS balance parsing, 1-click SMS balance inquiry (`MCI 8080`, custom shortcodes), and live USSD console.
- **Guest Wi-Fi & Bandwidth Limits**: One-click isolated Guest Wi-Fi (`192.168.79.0/24`, LAN/LuCI/SSH blocked) with offline SVG QR code (`Network → Guest Wi-Fi`), plus per-device Bandwidth Limits & QoS (`Network → Bandwidth Limits & QoS`).
- **Dual-Mode Diagnostics** (`Network → Diagnostics`): Auto-detecting Ping, Traceroute, and Nslookup over **Direct WAN** (bypassing PassWall 2 by default) or **Via PassWall 2**.

### Resilience, Safe Mode, Boot Guard & OTA
- **MikroTik-Style Dead-Man's-Switch Safe Mode (`x28-safemode`) & Lockout Shield**: Topbar 1-click **Safe Mode** (`حالت امن`) snapshots `/etc/config/*` + `/etc/rc.d` and starts a zero-idle-RAM heartbeat countdown (`180s`); if a bad Firewall, Interface, Route, Wireless, or Startup change locks you out of the panel, the router automatically restores your last working configuration and brings LuCI/Wi-Fi/SSH back online. Includes a **Critical Service Lockout Shield** on `System → Startup` (`uhttpd`, `rpcd`, `ubusd`, `network`, `dnsmasq`, `firewall`, `dropbear`, `x28-bootok`) and inline Safe Mode quick-arm prompts on high-risk pages.
- **Dual-Slot A/B Boot Guard** (`System → Boot & OTA`): Read-only MT6890 Slot A/B boot integrity monitor (`x28-bootok`) with 1-click PC-side browser **`Download misc Backup`** (zero router flash wear) and rotating system backups.
- **1-Click GitHub OTA & Rollback**: SHA-256 verified suite updates directly from GitHub Releases with a formatted OTA changelog renderer, automatic rollback snapshots, and strict preservation of `/etc/config/*` user credentials.
