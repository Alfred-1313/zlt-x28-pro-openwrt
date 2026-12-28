/* NiliaCore X28 Pro Suite — Bilingual Engine (English LTR <-> Persian RTL)
 * Copyright 2025-2026 Parham Ghafouri (parham.id.ir)
 * Zero-flash language bootstrap, LuCI/Proton translation hooks, safe DOM observer,
 * and 1-click EN / فا switcher for Topbar & Login card.
 */
(function () {
	'use strict';

	var STORAGE_KEY = 'nilia-lang';
	var SUPPORTED = { en: true, fa: true };

	function readStoredLang() {
		try {
			var v = localStorage.getItem(STORAGE_KEY);
			if (v && SUPPORTED[v]) return v;
		} catch (e) {}
		return 'en';
	}

	function applyRootLang(lang) {
		var resolved = SUPPORTED[lang] ? lang : 'en';
		var root = document.documentElement;
		if (!root) return resolved;
		root.lang = resolved;
		root.dir = resolved === 'fa' ? 'rtl' : 'ltr';
		root.setAttribute('data-nilia-lang', resolved);
		return resolved;
	}

	var currentLang = applyRootLang(readStoredLang());

	/* Comprehensive fluent Persian (fa) dictionary (~280+ exact phrases) */
	var FA_DICT = {
		/* Login screen */
		'Authorization Required': 'احراز هویت الزامی است',
		'Username': 'نام کاربری',
		'Password': 'رمز عبور',
		'Log in': 'ورود',
		'Signing in…': 'در حال ورود…',
		'Signing in...': 'در حال ورود…',
		'Show password': 'نمایش رمز عبور',
		'Hide password': 'پنهان کردن رمز عبور',
		'Caps Lock is on': 'کلید Caps Lock روشن است',
		'Invalid username and/or password! Please try again.': 'نام کاربری یا رمز عبور نادرست است! لطفاً دوباره تلاش کنید.',
		'Powered by': 'قدرت‌گرفته از',
		'Engineered by': 'طراحی و مهندسی توسط',
		'Switch theme': 'تغییر پوسته',
		'Switch to dark mode': 'تغییر به حالت تاریک',
		'Switch to light mode': 'تغییر به حالت روشن',
		'No password set!': 'رمز عبور تنظیم نشده است!',
		'There is no password set on this router. Please configure a root password to protect the web interface.': 'رمز عبوری برای این روتر تنظیم نشده است. لطفاً برای محافظت از پنل وب یک رمز عبور تعیین کنید.',
		'Go to password configuration...': 'رفتن به تنظیمات رمز عبور…',
		'System running in recovery (initramfs) mode.': 'سیستم در حالت بازیابی (initramfs) اجرا می‌شود.',
		'No changes to settings will be stored and are lost after rebooting. This mode should only be used to install a firmware upgrade': 'هیچ تغییری ذخیره نمی‌شود و پس از راه‌اندازی مجدد از بین می‌رود. این حالت فقط برای نصب ارتقای سیستم‌عامل است.',
		'Go to firmware upgrade...': 'رفتن به ارتقای سیستم‌عامل…',
		'LuCI core scripts failed to load': 'اسکریپت‌های هسته LuCI بارگذاری نشدند',

		/* Top Navigation & ALL Dropdowns */
		'Navigation': 'ناوبری',
		'Skip to navigation': 'پرش به ناوبری',
		'Skip to content': 'پرش به محتوا',
		'Status': 'وضعیت',
		'Network': 'شبکه',
		'VPN': 'وی‌پی‌ان',
		'Services': 'سرویس‌ها',
		'Statistics': 'آمار',
		'System': 'سیستم',
		'Log out': 'خروج',
		'Logout': 'خروج',
		'Overview': 'نمای کلی',
		'SIM Quota & Traffic': 'حجم سیم‌کارت و ترافیک',
		'Signal & RF Advisor': 'سیگنال و مشاور آنتن',
		'Realtime Graphs': 'نمودارهای زنده',
		'Channel Analysis': 'تحلیل کانال‌ها',
		'WireGuard': 'وایرگارد',
		'Routing': 'مسیریابی',
		'Routes': 'مسیرها',
		'Firewall': 'فایروال',
		'Processes': 'پردازش‌ها',
		'System Log': 'گزارش سیستم',
		'Kernel Log': 'گزارش کرنل',
		'Interfaces': 'رابط‌ها',
		'Wireless': 'وایرلس',
		'Guest Wi-Fi': 'وای‌فای مهمان',
		'Switch': 'سوئیچ',
		'DHCP and DNS': 'DHCP و DNS',
		'Bandwidth Limits & QoS': 'محدودیت پهنای باند و QoS',
		'Diagnostics': 'عیب‌یابی',
		'PassWall 2': 'پس‌وال ۲',
		'Proxy Stability': 'پایداری پروکسی',
		'AdBlock Fast': 'مسدودساز تبلیغات',
		'Telegram & Alerts': 'تلگرام و هشدارها',
		'Telephony': 'تلفن و پیامک',
		'Bandwidth Monitor': 'پایش پهنای باند',
		'Terminal': 'ترمینال',
		'UPnP': 'پورت خودکار (UPnP)',
		'Wake on LAN': 'بیدارباش شبکه (WoL)',
		'Watchcat': 'نگهبان اتصال',
		'Administration': 'مدیریت و دسترسی',
		'Software': 'نرم‌افزارها',
		'Boot & OTA': 'بوت و بروزرسانی OTA',
		'Backup / Flash Firmware': 'پشتیبان‌گیری / فریم‌ور',
		'Startup': 'راه‌اندازی',
		'Scheduled Tasks': 'وظایف زمان‌بندی‌شده',
		'Mount Points': 'نقاط اتصال حافظه',
		'LED Configuration': 'تنظیمات چراغ‌های LED',
		'Custom Commands': 'دستورات سفارشی',
		'Reboot': 'راه‌اندازی مجدد',
		'OpenVPN': 'اوپن‌وی‌پی‌ان',
		'Graphs': 'نمودارها',
		'Setup': 'پیکربندی',
		'Menu': 'منو',
		'Close menu': 'بستن منو',
		'Expand menu': 'باز کردن منو',
		'Collapse menu': 'جمع کردن منو',
		'Quick navigation': 'دسترسی سریع',
		'Breadcrumb': 'مسیر صفحه',
		'Unsaved changes': 'تغییرات ذخیره‌نشده',

		/* Overview & Core LuCI Status */
		'Hostname': 'نام میزبان',
		'Model': 'مدل دستگاه',
		'Architecture': 'معماری پردازنده',
		'Target Platform': 'پلتفرم هدف',
		'Firmware Version': 'نسخه سیستم‌عامل',
		'Kernel Version': 'نسخه کرنل',
		'Local Time': 'زمان محلی',
		'Uptime': 'مدت روشن بودن',
		'Load Average': 'میانگین بار پردازنده',
		'Thermal Sensors': 'حسگرهای دما',
		'Temperature': 'دما',
		'Memory': 'حافظه رم',
		'Total Available': 'کل حافظه در دسترس',
		'Free': 'آزاد',
		'Buffered': 'بافرشده',
		'Cached': 'کش‌شده',
		'Used': 'مصرف‌شده',
		'free': 'آزاد',
		'used': 'مصرف‌شده',
		'SIM Data Quota': 'حجم مصرفی سیم‌کارت',
		'Storage': 'فضای ذخیره‌سازی',
		'Disk space': 'فضای دیسک',
		'Active DHCP Leases': 'اجاره‌های فعال DHCP',
		'Active DHCPv6 Leases': 'اجاره‌های فعال DHCPv6',
		'Associated Stations': 'دستگاه‌های متصل بی‌سیم',
		'Active UPnP Redirects': 'هدایت‌های فعال UPnP',
		'Search...': 'جستجو…',
		'No results found': 'نتیجه‌ای یافت نشد',
		'Search Page Index': 'فهرست جستجوی صفحات',
		'Index Pages Now': 'فهرست‌سازی صفحات',
		'Page Width': 'عرض صفحه',
		'Full width': 'تمام‌عرض',
		'Fixed width': 'عرض ثابت',
		'Theme Mode': 'حالت پوسته',
		'Auto': 'خودکار',
		'Light': 'روشن',
		'Dark': 'تاریک',
		'Refreshing': 'در حال بروزرسانی',
		'Paused': 'متوقف',
		'Auto-refresh active — click to pause': 'بروزرسانی خودکار فعال است — برای توقف کلیک کنید',
		'Auto-refresh paused — click to resume': 'بروزرسانی خودکار متوقف است — برای ادامه کلیک کنید',
		'Loading view…': 'در حال بارگذاری…',
		'Collecting data...': 'در حال جمع‌آوری داده‌ها…',
		'Temp space': 'فضای موقت (/tmp)',
		'SWAP': 'حافظه سواپ (SWAP)',
		'IPv4 Upstream': 'اتصال اصلی IPv4',
		'IPv6 Upstream': 'اتصال اصلی IPv6',
		'X28 5G modem (MIPC)': 'مودم 5G ZLT X28 (MIPC)',
		'Tunnel Interface': 'رابط تونل',
		'Static Lease': 'اجاره ثابت (Static)',
		'Set Static': 'تنظیم IP ثابت',
		'There are no active leases': 'هیچ اجاره فعالی وجود ندارد',
		'There are no active leases.': 'هیچ اجاره فعالی وجود ندارد.',
		'There are no active redirects': 'هیچ هدایت فعالی وجود ندارد',
		'There are no active redirects.': 'هیچ هدایت فعالی وجود ندارد.',
		'Channel': 'کانال',
		'Bitrate': 'نرخ انتقال',
		'Mode': 'حالت',
		'Encryption': 'رمزنگاری',
		'Associations': 'اتصالات بی‌سیم',
		'Signal / Noise': 'سیگنال / نویز',
		'RX Rate / TX Rate': 'سرعت دریافت / ارسال',
		'AdBlock-Fast': 'مسدودساز تبلیغات',
		'DNS Service': 'سرویس DNS',
		'Blocked Domains': 'دامنه‌های مسدودشده',
		'Cache': 'حافظه کش',
		'Compressed cache': 'کش فشرده',
		'Force DNS Ports': 'اجبار پورت‌های DNS',
		'Version': 'نسخه',
		'Empty': 'خالی',
		'SoC Peak': 'اوج دمای تراشه',
		'CPU Cluster': 'پردازنده مرکزی',
		'5G NR Baseband': 'مودم 5G NR',
		'4G LTE Baseband': 'مودم 4G LTE',
		'5G / LTE RF Power Amp': 'تقویت‌کننده رادیویی',
		'PMIC & Memory': 'مدیریت توان و حافظه',
		'1 MIN': '۱ دقیقه',
		'5 MIN': '۵ دقیقه',
		'15 MIN': '۱۵ دقیقه',
		'1 min': '۱ دقیقه',
		'5 min': '۵ دقیقه',
		'15 min': '۱۵ دقیقه',
		'Active Connections': 'اتصالات فعال',
		'Active network connections': 'اتصالات فعال شبکه',
		'Scrollable data table': 'جدول داده قابل پیمایش',
		'Protected (5G NVRAM)': 'محافظت‌شده (NVRAM مودم 5G)',
		'Critical MT6890 modem RF/IMEI calibration partition': 'پارتیشن حیاتی کالیبراسیون رادیویی و IMEI مودم MT6890',

		/* Common Controls & Table Headers */
		'Save & Apply': 'ذخیره و اعمال',
		'Save': 'ذخیره',
		'Reset': 'بازنشانی',
		'Dismiss': 'بستن',
		'Cancel': 'انصراف',
		'Apply': 'اعمال',
		'Edit': 'ویرایش',
		'Delete': 'حذف',
		'Remove': 'حذف',
		'Add': 'افزودن',
		'Restart': 'راه‌اندازی مجدد',
		'Stop': 'توقف',
		'Start': 'شروع',
		'Enable': 'فعال‌سازی',
		'Disable': 'غیرفعال‌سازی',
		'Enabled': 'فعال',
		'Disabled': 'غیرفعال',
		'Actions': 'عملیات',
		'Action': 'عملیات',
		'Protocol': 'پروتکل',
		'Address': 'نشانی',
		'IP Address': 'نشانی IP',
		'IPv4 address': 'نشانی IPv4',
		'IPv6 address': 'نشانی IPv6',
		'MAC Address': 'نشانی MAC',
		'MAC address': 'نشانی MAC',
		'Lease time remaining': 'زمان باقی‌مانده اجاره',
		'Signal': 'سیگنال',
		'Noise': 'نویز',
		'RX Rate': 'سرعت دریافت',
		'TX Rate': 'سرعت ارسال',
		'Type': 'نوع',
		'Device': 'دستگاه',
		'Download': 'دانلود',
		'Upload': 'آپلود',
		'Total': 'مجموع',
		'Share': 'سهم',
		'Refresh': 'بروزرسانی',
		'Clear': 'پاک کردن',
		'Close': 'بستن',
		'Name': 'نام',
		'Description': 'توضیحات',
		'Host': 'میزبان',
		'Port': 'پورت',
		'Interface': 'رابط',
		'Gateway': 'دروازه',
		'DNS': 'DNS',
		'Connected': 'متصل',
		'Disconnected': 'قطع',
		'Online': 'آنلاین',
		'Offline': 'آفلاین',
		'Yes': 'بله',
		'No': 'خیر',
		'All': 'همه',
		'None': 'هیچ‌کدام',
		'Default': 'پیش‌فرض',
		'Custom': 'سفارشی',

		/* SIM Quota & Traffic + Carrier Balance Check (SMS & USSD) */
		'SIM Monthly Data Quota & Top Talkers': 'حجم ماهانه سیم‌کارت و پرمصرف‌ترین دستگاه‌ها',
		'Tracks cellular WAN monthly data usage with flash-friendly persistence and live per-device bandwidth ranking via nlbwmon.': 'پایش مصرف ماهانه اینترنت سیم‌کارت با ذخیره‌سازی ایمن روی حافظه و رتبه‌بندی زنده مصرف هر دستگاه از طریق nlbwmon.',
		'Daily Average': 'میانگین روزانه',
		'Next Cycle Reset': 'شروع دوره بعدی',
		'Package Cap (GB)': 'سقف بسته (گیگابایت)',
		'Reset Day (1–28)': 'روز ریست دوره (۱ تا ۲۸)',
		'Warn %': 'هشدار ٪',
		'Critical %': 'بحرانی ٪',
		'Track Quota': 'پایش حجم مصرفی',
		'Show on Overview': 'نمایش در نمای کلی',
		'Save Settings': 'ذخیره تنظیمات',
		'Reset Cycle': 'ریست دوره فعلی',
		'Top Devices:': 'پرمصرف‌ترین دستگاه‌ها:',
		'No LAN client traffic recorded yet by nlbwmon.': 'هنوز ترافیکی از دستگاه‌های شبکه توسط nlbwmon ثبت نشده است.',
		'SIM monthly quota settings saved.': 'تنظیمات حجم ماهانه سیم‌کارت ذخیره شد.',
		'Current billing-cycle counters reset to 0 GB.': 'شمارنده دوره فعلی به ۰ گیگابایت بازنشانی شد.',
		'Carrier Balance Check (SMS & USSD)': 'استعلام مانده بسته و اعتبار اپراتور (پیامک و USSD)',
		'Carrier Balance Check': 'استعلام مانده اپراتور',
		'Check Carrier Balance': 'استعلام مانده اپراتور',
		'Scan Inbox SMS (Free)': 'اسکن پیامک‌های دریافتی (رایگان)',
		'Scan Inbox SMS': 'اسکن پیامک‌های دریافتی',
		'Save Preset': 'ذخیره تنظیمات اپراتور',
		'Send SMS Inquiry': 'ارسال پیامک استعلام',
		'Send USSD': 'ارسال کد USSD',
		'Run USSD': 'اجرای کد USSD',
		'Detected Carrier': 'اپراتور شناسایی‌شده',
		'Carrier': 'اپراتور',
		'Carrier Preset': 'تنظیم اپراتور',
		'Remaining Data': 'حجم باقی‌مانده',
		'Account Balance': 'اعتبار ریالی',
		'Balance': 'مانده اعتبار',
		'Expiry': 'تاریخ انقضا',
		'Last Checked': 'آخرین استعلام',
		'Method': 'روش استعلام',
		'SMS Number': 'شماره پیامک',
		'SMS Body': 'متن پیامک',
		'USSD Code': 'کد USSD',
		'SMS Inquiry': 'استعلام پیامکی',
		'USSD Inquiry': 'استعلام USSD',
		'Inbox Only': 'فقط صندوق ورودی',
		'Checking…': 'در حال استعلام…',
		'Scanning…': 'در حال اسکن…',
		'Raw Response': 'پاسخ خام اپراتور',
		'Latest Balance Message': 'آخرین پیام استعلام مانده',

		/* Signal & RF Advisor */
		'5G / LTE Signal History & Band/PCI Advisor': 'تاریخچه سیگنال 5G / LTE و مشاور باند و PCI',
		'Logs 24-hour serving cell RSRP/RSRQ every 5 minutes and ranks every Band + PCI you test with direct WAN latency and throughput.': 'ثبت ۲۴ ساعته RSRP/RSRQ دکل متصل هر ۵ دقیقه و رتبه‌بندی هر باند و PCI بر اساس پینگ و سرعت مستقیم.',
		'Serving Band': 'باند فعال',
		'Cell Lock': 'قفل دکل',
		'Capture RF & Speed Snapshot': 'ثبت نمونه سیگنال و سرعت',
		'Measuring RF + WAN…': 'در حال اندازه‌گیری سیگنال و سرعت…',
		'Clear History': 'پاک کردن تاریخچه',
		'Band & PCI Comparison Ranking': 'رتبه‌بندی مقایسه باند و PCI',
		'Live Neighbor Cells (Candidate Lock Targets)': 'دکل‌های همسایه زنده (اهداف پیشنهادی قفل دکل)',
		'RAT & Band': 'نسل شبکه و باند',
		'Avg RSRP': 'میانگین RSRP',
		'Avg RSRQ': 'میانگین RSRQ',
		'Direct Ping': 'پینگ مستقیم',
		'Direct DL': 'دانلود مستقیم',
		'Samples': 'نمونه‌ها',
		'Neighbor Band': 'باند همسایه',
		'Active': 'فعال',
		'Collecting RF signal samples every 5 minutes…': 'جمع‌آوری نمونه‌های سیگنال هر ۵ دقیقه…',
		'No Band/PCI history recorded yet. Click Capture Snapshot above.': 'هنوز تاریخچه‌ای ثبت نشده است. روی دکمه ثبت نمونه در بالا کلیک کنید.',
		'No neighbor cells reported right now.': 'در حال حاضر دکل همسایه‌ای گزارش نشده است.',
		'Captured live RF + direct WAN speed snapshot for current Band/PCI.': 'نمونه زنده سیگنال و سرعت مستقیم برای باند و PCI فعلی ثبت شد.',
		'RF history cleared.': 'تاریخچه سیگنال پاک شد.',

		/* Guest Wi-Fi & QR Code */
		'Guest Wi-Fi & QR Code': 'وای‌فای مهمان و کد QR',
		'Isolated Guest Wi-Fi & QR Code': 'وای‌فای مهمان ایزوله و کد QR',
		'One-click isolated guest network on 192.168.79.0/24 with AP client isolation and firewall blocking access to your home LAN, LuCI, and SSH. QR code renders 100% offline.': 'شبکه مهمان ایزوله روی رنج 192.168.79.0/24 با ایزوله‌سازی دستگاه‌ها و مسدودسازی دسترسی به شبکه خانگی، پنل و SSH. کد QR کاملاً آفلاین تولید می‌شود.',
		'Enable Isolated Guest Wi-Fi': 'فعال‌سازی وای‌فای مهمان ایزوله',
		'Guest Network Name (SSID)': 'نام شبکه مهمان (SSID)',
		'WPA2 Password (8–63 chars)': 'رمز عبور WPA2 (۸ تا ۶۳ کاراکتر)',
		'Radio Band': 'باند رادیویی',
		'2.4 GHz (Best compatibility)': '۲.۴ گیگاهرتز (بیشترین سازگاری)',
		'5 GHz (Faster)': '۵ گیگاهرتز (سرعت بیشتر)',
		'Both 2.4 GHz + 5 GHz': 'هر دو باند ۲.۴ و ۵ گیگاهرتز',
		'Speed Cap (Mbps, 0 = Unlimited)': 'سقف سرعت (مگابیت، ۰ = نامحدود)',
		'Save & Apply Guest Wi-Fi': 'ذخیره و اعمال وای‌فای مهمان',
		'Applying…': 'در حال اعمال…',
		'Generate Password': 'تولید رمز تصادفی',
		'Copy Password': 'کپی رمز عبور',
		'Scan to Join Guest Wi-Fi': 'برای اتصال به وای‌فای مهمان اسکن کنید',
		'Isolated Subnet · 192.168.79.0/24 · LAN Blocked': 'زیرشبکه ایزوله · 192.168.79.0/24 · دسترسی به LAN مسدود',
		'Connected Guest Devices': 'دستگاه‌های متصل به شبکه مهمان',
		'No guest devices connected right now.': 'در حال حاضر دستگاه مهمانی متصل نیست.',
		'Guest Wi-Fi password copied.': 'رمز عبور وای‌فای مهمان کپی شد.',
		'Guest Wi-Fi disabled.': 'وای‌فای مهمان غیرفعال شد.',
		'WPA2 password must be at least 8 characters.': 'رمز عبور WPA2 باید حداقل ۸ کاراکتر باشد.',
		'Guest Wi-Fi QR Code': 'کد QR وای‌فای مهمان',

		/* Bandwidth Limits & QoS */
		'Bandwidth Limits': 'محدودیت پهنای باند',
		'Download Limit': 'محدودیت دانلود',
		'Upload Limit': 'محدودیت آپلود',
		'Download Speed': 'سرعت دانلود',
		'Upload Speed': 'سرعت آپلود',
		'Per-Device Limits': 'محدودیت هر دستگاه',
		'Unlimited': 'نامحدود',
		'Global QoS': 'تنظیمات کلی QoS',
		'Client': 'دستگاه',
		'Clients': 'دستگاه‌ها',

		/* Diagnostics */
		'Run network diagnostics over direct ISP WAN (default, bypassing PassWall 2) or through the active PassWall 2 proxy tunnel.': 'اجرای عیب‌یابی شبکه از مسیر مستقیم اپراتور (پیش‌فرض، بدون PassWall 2) یا از طریق تونل فعال PassWall 2.',
		'Test Path': 'مسیر تست',
		'Diagnostic routing path': 'مسیر مسیریابی عیب‌یابی',
		'Direct WAN': 'مسیر مستقیم WAN',
		'Via PassWall 2': 'از طریق PassWall 2',
		'Via PassWall 2 (Paused)': 'از طریق PassWall 2 (متوقف)',
		'bypasses PassWall 2': 'دور زدن PassWall 2',
		'PassWall 2 is paused · shows fallback status & direct path to proxy server': 'PassWall 2 متوقف است · نمایش وضعیت جایگزین و مسیر مستقیم به سرور پروکسی',
		'PassWall 2 is currently paused': 'PassWall 2 در حال حاضر متوقف است',
		'Ping': 'پینگ',
		'Traceroute': 'ردیابی مسیر',
		'Nslookup': 'استعلام DNS',
		'Arp-scan': 'اسکن ARP',
		'IPv4 Ping': 'پینگ IPv4',
		'IPv6 Ping': 'پینگ IPv6',
		'IPv4 Traceroute': 'ردیابی مسیر IPv4',
		'IPv6 Traceroute': 'ردیابی مسیر IPv6',
		'Ready — choose Direct WAN or Via PassWall 2 and run a test above.': 'آماده — مسیر مستقیم WAN یا PassWall 2 را انتخاب کرده و تست را اجرا کنید.',
		'(no output)': '(بدون خروجی)',

		/* Proxy Stability & Long-Term Media Test */
		'Proxy Stability & Long-Term Media Test': 'تست پایداری پروکسی و رسانه طولانی‌مدت',
		'Runs a parallel long-term stability benchmark against real public Instagram Reels and YouTube endpoints through an isolated Xray instance without interrupting active connections. Results are sorted strictly by lowest packet loss first. Uses Sticky Primary + Failover-Only mode (stays pinned on 1 IP/country so Google and Instagram never flag country-hopping; only switches to a backup if your primary goes down). Standalone module — preserved across PassWall 2 updates.': 'اجرای بنچمارک هم‌زمان پایداری طولانی‌مدت روی سرورهای واقعی اینستاگرام و یوتیوب از طریق هسته ایزوله Xray بدون قطع اتصالات فعال. نتایج بر اساس کمترین اتلاف بسته رتبه‌بندی می‌شوند و در حالت سرور اصلی ثابت + پشتیبان خودکار بدون تغییر کشور IP عمل می‌کند.',
		'Active Default Proxy': 'پروکسی پیش‌فرض فعال',
		'Direct (No Proxy)': 'مستقیم (بدون پروکسی)',
		'All Subscriptions': 'همه اشتراک‌ها',
		'Subscription group': 'گروه اشتراک',
		'Test duration': 'مدت تست',
		'Test target': 'هدف تست',
		'Manual': 'دستی',
		'30 seconds (Quick)': '۳۰ ثانیه (سریع)',
		'60 seconds (Standard)': '۶۰ ثانیه (استاندارد)',
		'120 seconds (Deep · 2 min)': '۱۲۰ ثانیه (عمیق · ۲ دقیقه)',
		'Instagram Reels + YouTube (Real Media)': 'ریلز اینستاگرام + یوتیوب (رسانه واقعی)',
		'Instagram Reels Only (Real Media)': 'فقط ریلز اینستاگرام (رسانه واقعی)',
		'YouTube Public Media Only': 'فقط رسانه عمومی یوتیوب',
		'Light Ping (Low Data)': 'پینگ سبک (کم‌مصرف)',
		'Start Test': 'شروع تست',
		'Stop Test': 'توقف تست',
		'Pin #1 + 2 Failover': 'پین نفر اول + ۲ پشتیبان',
		'Daily Auto-Benchmark & Auto-Switch (5:00 AM)': 'تست و انتخاب خودکار روزانه (۵ صبح)',
		'Auto Best pool size': 'تعداد سرورهای استخر خودکار',
		'Top 1 server': '۱ سرور برتر',
		'Top 3 servers': '۳ سرور برتر',
		'Top 5 servers': '۵ سرور برتر',
		'Disabled (manual tests only — saves cellular data on metered SIMs)': 'غیرفعال (فقط تست دستی — صرفه‌جویی در حجم سیم‌کارت)',
		'Server': 'سرور',
		'Packet Loss': 'اتلاف بسته',
		'Instagram': 'اینستاگرام',
		'YouTube': 'یوتیوب',
		'Avg RTT': 'میانگین پینگ',
		'Jitter': 'جیتر',
		'Speed': 'سرعت',
		'Primary': 'اصلی',
		'Selected': 'انتخاب‌شده',
		'Use': 'انتخاب',
		'Waiting…': 'در انتظار…',
		'No benchmark results yet. Pick a subscription, duration, and target above, then click Start Test.': 'هنوز نتیجه‌ای ثبت نشده است. اشتراک، مدت و هدف تست را انتخاب کرده و روی «شروع تست» کلیک کنید.',
		'Starting isolated Xray probe instance and collecting first samples…': 'در حال راه‌اندازی هسته تست Xray و جمع‌آوری اولین نمونه‌ها…',
		'Daily auto-benchmark disabled (manual mode).': 'تست خودکار روزانه غیرفعال شد (حالت دستی).',

		/* Telegram & Alerts */
		'Telegram Bot, Remote SMS OTP & Alerts': 'ربات تلگرام، ارسال کد پیامکی و هشدارها',
		'Control your modem remotely via Telegram, forward incoming SIM OTP SMS messages automatically, and receive instant alerts on quota, failover, temperature, or new Wi-Fi devices. Strict Chat ID allowlist enforced.': 'کنترل مودم از راه دور با تلگرام، ارسال خودکار پیامک‌ها و کدهای تایید سیم‌کارت، و دریافت هشدار آنی برای حجم، تغییر سرور، دما یا دستگاه جدید وای‌فای.',
		'Enable Telegram Bot & Instant Alerts (1-min cron tick)': 'فعال‌سازی ربات تلگرام و هشدارهای آنی (چک هر ۱ دقیقه)',
		'Bot Token (@BotFather)': 'توکن ربات (@BotFather)',
		'Allowed Chat ID': 'شناسه چت مجاز (Chat ID)',
		'Telegram API Base (optional Worker/Mirror)': 'نشانی پایه API تلگرام (ورکر یا آینه اختیاری)',
		'Thermal Alert Threshold (°C)': 'آستانه هشدار دما (درجه سانتی‌گراد)',
		'Forward SIM SMS / OTP': 'ارسال خودکار پیامک / کد تایید',
		'SIM Quota 80% / 95%': 'هشدار حجم ۸۰٪ و ۹۵٪',
		'PassWall 2 Failover': 'تغییر خودکار سرور PassWall 2',
		'High Temperature': 'دمای بالا',
		'New Unknown Device': 'دستگاه جدید ناشناس',
		'WAN Status': 'وضعیت اتصال WAN',
		'Send Test Alert': 'ارسال هشدار آزمایشی',
		'Send Test Message': 'ارسال پیام آزمایشی',
		'Sending…': 'در حال ارسال…',
		'Supported Bot Commands': 'دستورات پشتیبانی‌شده ربات',
		'Command': 'دستور',
		'Saved (leave blank to keep current token)': 'ذخیره‌شده (برای حفظ توکن فعلی خالی بگذارید)',
		'Numeric Chat ID (strict allowlist)': 'شناسه عددی چت (فهرست مجاز سخت‌گیرانه)',
		'Test message delivered to your Telegram chat!': 'پیام آزمایشی به چت تلگرام شما ارسال شد!',
		'Telegram Bot & Alert settings saved (config protected 0600).': 'تنظیمات ربات تلگرام و هشدارها با موفقیت ذخیره شد.',
		'Uptime, RAM, SoC temperature, WAN IP & PassWall 2 status': 'زمان فعالیت، رم، دمای چیپ، IP و وضعیت PassWall 2',
		'Live 5G/LTE RAT, Band, EARFCN, PCI, RSRP & RSRQ': 'اطلاعات زنده 5G/LTE شامل باند، EARFCN، PCI، RSRP و RSRQ',
		'SIM monthly data usage, days left & top 3 LAN talkers': 'مصرف ماهانه سیم‌کارت، روزهای باقی‌مانده و ۳ دستگاه پرمصرف',
		'Read latest 5 incoming SIM SMS & OTP verification codes': 'خواندن ۵ پیامک و کد تایید اخیر سیم‌کارت',
		'Show latest Proxy Stability server ranking': 'نمایش آخرین رتبه‌بندی پایداری سرورهای پروکسی',
		'Start a 30s parallel Instagram/YouTube proxy benchmark': 'شروع تست ۳۰ ثانیه‌ای هم‌زمان اینستاگرام و یوتیوب',
		'Promote #1 lowest-loss server as Sticky Primary': 'انتخاب سرور اول با کمترین اتلاف بسته به عنوان اصلی ثابت',
		'Safely reboot the modem remotely': 'راه‌اندازی مجدد ایمن مودم از راه دور',

		/* Boot Slot Health & GitHub OTA Updater */
		'Boot Slot Health & GitHub OTA Updater': 'سلامت اسلات بوت و بروزرسانی OTA از گیت‌هاب',
		'Inspects MT6890 dual-slot A/B boot health (read-only), saves verified misc partition snapshots, and delivers SHA-256 verified 1-click NiliaCore Suite updates from GitHub.': 'بررسی سلامت بوت دوگانه A/B مودم MT6890 (فقط خواندنی)، تهیه پشتیبان تاییدشده از پارتیشن misc، و نصب تک‌کلیکی بروزرسانی‌های NiliaCore Suite با تایید SHA-256 از گیت‌هاب.',
		'Dual-Slot A/B Boot Guard': 'محافظ بوت دوگانه A/B',
		'Boot Integrity Status': 'وضعیت سلامت بوت',
		'Check Boot Tries / Guard': 'بررسی تلاش‌های بوت / محافظ',
		'Slot A': 'اسلات A',
		'Slot B': 'اسلات B',
		'Active Running': 'فعال (در حال اجرا)',
		'Standby Slot': 'اسلات آماده به کار',
		'MTD Partition:': 'پارتیشن MTD:',
		'Boot Priority:': 'اولویت بوت:',
		'Boot Tries:': 'تلاش‌های بوت:',
		'0 (Confirmed)': '۰ (تاییدشده)',
		'Success Flag:': 'پرچم موفقیت:',
		'Download misc Backup': 'دانلود پشتیبان misc',
		'Reading & Verifying…': 'در حال خواندن و تایید…',
		'NiliaCore X28 Pro Suite — GitHub OTA': 'مجموعه NiliaCore X28 Pro — بروزرسانی گیت‌هاب',
		'Installed Suite Version': 'نسخه نصب‌شده مجموعه',
		'Check GitHub Releases': 'بررسی نسخه‌های گیت‌هاب',
		'Checking GitHub…': 'در حال بررسی گیت‌هاب…',
		'Install Update': 'نصب بروزرسانی',
		'Installing & Verifying SHA-256…': 'در حال نصب و تایید SHA-256…',
		'Up to Date': 'بروز است',
		'Update Available': 'بروزرسانی موجود است',
		'Not Checked / No Release': 'بررسی نشده / نسخه‌ای یافت نشد',
		'Click Check Now': 'برای بررسی کلیک کنید',
		'Rollback Previous': 'بازگشت به نسخه قبل',
		'Rolling back…': 'در حال بازگشت…',
		'GitHub Repo': 'مخزن گیت‌هاب',
		'Release Notes': 'تغییرات نسخه',
		'View on GitHub': 'مشاهده در گیت‌هاب',
		'Open Boot & OTA': 'باز کردن بوت و OTA',
		'Release Check': 'بررسی نسخه',
		'Check Failed': 'خطا در بررسی',
		'OTA Installed': 'بروزرسانی نصب شد',
		'OTA Update Failed': 'خطا در نصب بروزرسانی',
		'Rollback Restored': 'نسخه قبلی بازیابی شد',
		'Rollback Failed': 'خطا در بازگشت نسخه',
		'Download Failed': 'خطا در دانلود',
		'misc Backup Downloaded': 'پشتیبان misc دانلود شد',

		/* Theme Settings & Telephony */
		'Login page': 'صفحه ورود',
		'Tabs and effects': 'تب‌ها و جلوه‌ها',
		'Tab Style': 'سبک تب‌ها',
		'Tab style': 'سبک تب‌ها',
		'Modern tabs': 'تب‌های مدرن',
		'Classic LuCI tabs': 'تب‌های کلاسیک',
		'Classic tabs': 'تب‌های کلاسیک',
		'Theme Preset': 'پریست پوسته',
		'Select preset…': 'انتخاب پریست…',
		'Blur Strength': 'شدت مات‌شدگی',
		'UI Density': 'تراکم رابط کاربری',
		'Comfortable': 'راحت',
		'Compact': 'فشرده',
		'Custom CSS': 'کد CSS سفارشی',
		'Apply CSS': 'اعمال CSS',
		'Mobile Bottom Bar': 'نوار پایین موبایل',
		'Open Theme Settings': 'تنظیمات پوسته',
		'Rebuild Search Index': 'بازسازی فهرست جستجو',
		'Reboot Router': 'راه‌اندازی مجدد روتر',
		'Perform reboot': 'انجام راه‌اندازی مجدد',
		'Messages': 'پیام‌ها',
		'Conversations': 'گفتگوها',
		'New Message': 'پیام جدید',
		'Send': 'ارسال',
		'Inbox': 'صندوق ورودی',
		'Contacts': 'مخاطبین',
		'Show older': 'نمایش قدیمی‌ترها',
		'Phone book': 'دفترچه تلفن',
		'API': 'رابط API',
		'Devices': 'دستگاه‌ها',
		'Global network options': 'تنظیمات عمومی شبکه',
		'Add new interface...': 'افزودن رابط جدید...',
		'Add new interface…': 'افزودن رابط جدید…',
		'Static address': 'آدرس ایستا',
		'DHCP client': 'کلاینت DHCP',
		'Alias Interface': 'رابط مستعار',
		'Error': 'خطا',
		'The network sent no IPv6 prefix': 'شبکه پیشوند IPv6 ارسال نکرد',
		'RX': 'دریافت',
		'TX': 'ارسال',
		'Pkts.': 'بسته',
		'Scan': 'اسکن',
		'General Settings': 'تنظیمات عمومی',
		'Advanced Settings': 'تنظیمات پیشرفته',
		'Firewall Settings': 'تنظیمات فایروال',
		'DHCP Server': 'سرور DHCP',
		'Port Forwards': 'هدایت پورت',
		'Traffic Rules': 'قوانین ترافیک',
		'NAT Rules': 'قوانین NAT',
		'Custom Rules': 'قوانین سفارشی',
		'SMS & SIM Hub': 'پیامک و سیم‌کارت',
		'SMS & SIM Hub — Messages': 'مرکز پیامک و سیم‌کارت — پیامک‌ها',
		'SMS & SIM Hub — Phone Book': 'مرکز پیامک و سیم‌کارت — دفترچه تلفن',
		'SMS & SIM Hub — HTTP API & Webhooks': 'مرکز پیامک و سیم‌کارت — API و وب‌هوک',
		'Total Messages': 'کل پیامک‌ها',
		'Incoming': 'دریافتی',
		'Received': 'دریافتی',
		'Sent': 'ارسالی',
		'Carrier Balance & Quota': 'مانده اپراتور و حجم',
		'Telegram OTP Forward': 'ارسال کد تلگرام',
		'Check SIM Inbox': 'بررسی صندوق سیم‌کارت',
		'Compose & Send SMS': 'ارسال پیامک جدید',
		'Send SMS': 'ارسال پیامک',
		'Copy OTP': 'کپی کد تایید',
		'Reply': 'پاسخ',
		'Phone Book': 'دفترچه تلفن',
		'Phone Number': 'شماره تلفن',
		'Save Contact': 'ذخیره مخاطب',
		'Copy Key': 'کپی کلید',
		'Revoke': 'لغو کلید',
		'Webhook URL': 'نشانی وب‌هوک',
		'API Key': 'کلید API',
		'API Keys': 'کلیدهای API',
		'No information available': 'اطلاعاتی موجود نیست',
		'Not connected': 'متصل نیست',
		'Proxy Pinned — PassWall 2 is applying the new route in the background.': 'پروکسی پین شد — PassWall 2 در حال اعمال مسیر جدید در پس‌زمینه است.',

		/* 100% Suite Views Coverage — Quota & Carrier Balance */
		'Modem Detecting…': 'در حال شناسایی مودم…',
		'Check live carrier balance via SMS, USSD, or zero-cost inbox scan.': 'استعلام زنده مانده بسته اپراتور از طریق پیامک، کد USSD یا اسکن رایگان پیامک‌های ورودی.',
		'Verified': 'تاییدشده',
		'Attention Needed': 'نیاز به بررسی',
		'Not Checked': 'بررسی نشده',
		'Carrier Reply': 'پاسخ اپراتور',
		'Checking Carrier…': 'در حال استعلام از اپراتور…',
		'Scanning Inbox…': 'در حال اسکن صندوق ورودی…',
		'Save Preset Failed': 'خطا در ذخیره تنظیمات اپراتور',
		'Invalid carrier balance settings.': 'تنظیمات استعلام اپراتور نامعتبر است.',
		'Preset Saved': 'تنظیمات اپراتور ذخیره شد',
		'Carrier balance inquiry preset saved.': 'تنظیمات استعلام مانده اپراتور ذخیره شد.',
		'Found %s GB remaining in carrier SMS.': '%s گیگابایت حجم باقی‌مانده در پیامک اپراتور یافت شد.',
		'Found carrier balance SMS in inbox.': 'پیامک مانده بسته اپراتور در صندوق ورودی یافت شد.',
		'Inbox Balance Found': 'مانده بسته از پیامک یافت شد',
		'Inbox Scan Complete': 'اسکن صندوق ورودی تکمیل شد',
		'No carrier balance SMS found in inbox yet.': 'هنوز پیامکی از مانده بسته اپراتور در صندوق ورودی یافت نشد.',
		'Inbox Scan Failed': 'خطا در اسکن صندوق ورودی',
		'USSD Code Required': 'کد USSD الزامی است',
		'Enter a valid USSD code such as *555*1*4*1#.': 'یک کد USSD معتبر مانند *555*1*4*1# وارد کنید.',
		'SMS Details Required': 'اطلاعات پیامک الزامی است',
		'Enter both the carrier Shortcode and Message Text.': 'شماره پیامک اپراتور و متن پیام را هر دو وارد کنید.',
		'Remaining carrier volume: %s GB': 'حجم باقی‌مانده نزد اپراتور: %s گیگابایت',
		'Carrier reply received.': 'پاسخ اپراتور دریافت شد.',
		'Carrier Balance Updated': 'مانده اپراتور بروزرسانی شد',
		'USSD Unavailable (SMS-Only)': 'کد USSD در دسترس نیست (فقط پیامک)',
		'Modem is registered in SMS-only mode.': 'مودم در حالت فقط پیامک (SMS-only) ثبت شده است.',
		'No balance reply received.': 'پاسخی برای استعلام مانده دریافت نشد.',
		'Carrier Check Failed': 'خطا در استعلام اپراتور',
		'Quota Settings Saved': 'تنظیمات حجم ذخیره شد',
		'Save Failed': 'خطا در ذخیره‌سازی',
		'Save failed: %s': 'خطا در ذخیره‌سازی: %s',
		'Cycle Reset': 'دوره بازنشانی شد',
		'Reset Failed': 'خطا در بازنشانی',
		'Reset failed: %s': 'خطا در بازنشانی: %s',
		'MCI / Hamrah-e-Aval (SMS 0 -> 8080)': 'همراه اول (پیامک ۰ به ۸۰۸۰)',
		'Irancell (USSD *555*1*4*1#)': 'ایرانسل (کد USSD *555*1*4*1#)',
		'Rightel (USSD *200*5*2#)': 'رایتل (کد USSD *200*5*2#)',
		'Custom SMS / USSD': 'پیامک / USSD سفارشی',
		'Shortcode': 'شماره کوتاه پیامک',
		'Message Text': 'متن پیامک',
		'Detected Carrier & Network': 'اپراتور و شبکه شناسایی‌شده',
		'Remaining Carrier Volume': 'حجم باقی‌مانده نزد اپراتور',
		'Inquiry Mode': 'روش استعلام',
		'DL %s GB · UL %s GB · Resets %s (%d d left)': 'دانلود %s گیگابایت · آپلود %s گیگابایت · شروع دوره %s (%d روز مانده)',

		/* RF Advisor, Guest Wi-Fi, Telegram, Boot & OTA */
		'24-hour RSRP signal strength chart': 'نمودار ۲۴ ساعته قدرت سیگنال RSRP',
		'Snapshot failed: %s': 'ثبت نمونه ناموفق بود: %s',
		'EARFCN / PCI': 'کانال EARFCN / PCI',
		'EARFCN : PCI': 'کانال EARFCN : PCI',
		'RSRP': 'قدرت سیگنال (RSRP)',
		'RSRQ': 'کیفیت سیگنال (RSRQ)',
		'QR payload too long': 'محتوای کد QR بیش از حد طولانی است',
		'(set password to generate valid WPA2 QR)': '(برای ساخت کد QR معتبر WPA2 رمز عبور تعیین کنید)',
		'Could not access clipboard automatically. Please select and copy the password manually.': 'دسترسی خودکار به کلیپ‌بورد ممکن نشد. لطفاً رمز را به صورت دستی کپی کنید.',
		'Failed to apply Guest Wi-Fi.': 'اعمال تنظیمات وای‌فای مهمان ناموفق بود.',
		'Isolated Guest Wi-Fi "%s" enabled (192.168.79.0/24 · LAN blocked).': 'وای‌فای مهمان ایزوله «%s» فعال شد (192.168.79.0/24 · دسترسی LAN مسدود).',
		'Apply failed: %s': 'خطا در اعمال تنظیمات: %s',
		'Failed to send Telegram message.': 'ارسال پیام تلگرام ناموفق بود.',
		'Test failed: %s': 'تست ناموفق بود: %s',
		'NiliaCore Suite v%s is ready to install.': 'نسخه v%s مجموعه NiliaCore آماده نصب است.',
		'You are running the latest NiliaCore Suite v%s.': 'شما آخرین نسخه مجموعه NiliaCore v%s را اجرا می‌کنید.',
		'Updated to v%s! Reloading LuCI…': 'به نسخه v%s بروزرسانی شد! در حال بارگذاری مجدد پنل…',
		'Update failed.': 'بروزرسانی ناموفق بود.',
		'Previous suite snapshot restored. Reloading LuCI…': 'نسخه قبلی مجموعه بازیابی شد. در حال بارگذاری مجدد پنل…',
		'No rollback snapshot available.': 'هیچ نسخه پشتیبان قبلی برای بازگشت موجود نیست.',
		'Failed to read misc partition.': 'خواندن پارتیشن misc ناموفق بود.',
		'Saved %s (%d KB, SHA-256: %s…) to your device. Zero router flash used.': 'فایل %s (%d کیلوبایت، SHA-256: %s…) روی دستگاه شما ذخیره شد (بدون اشغال حافظه مودم).',
		'OS Image: %s · x28-bootok: %s · misc: %s (read-only)': 'سیستم‌عامل: %s · x28-bootok: %s · پارتیشن misc: %s (فقط خواندنی)',
		'Healthy · Slot %s Confirmed': 'سالم · اسلات %s تاییدشده',

		/* Proxy Stability & Benchmark */
		'OK (%d/%d)': 'سالم (%d/%d)',
		'%d/%d': '%d از %d',
		'Fail (0/%d)': 'ناموفق (۰/%d)',
		'All Subscriptions (%d)': 'همه اشتراک‌ها (%d)',
		'%s (%d)': '%s (%d مورد)',
		'%d servers in "%s" (%d total)': '%d سرور در «%s» (مجموع %d)',
		'%d proxy servers detected': '%d سرور پروکسی شناسایی شد',
		'Sticky Primary (%d failover backups)': 'اصلی ثابت (%d پشتیبان خودکار)',
		'Pin #1 + %d Failover': 'پین نفر اول + %d پشتیبان',
		'Scope: %s · Sticky mode (keeps IP unless >10%% loss or offline) · Last auto-run: %s': 'محدوده: %s · حالت ثابت (حفظ IP مگر افت بیش از ۱۰%% یا قطعی) · آخرین اجرای خودکار: %s',
		'Scope: %s · Sticky mode: stays on 1 IP (no Google/IG country-hopping); only switches if >10%% loss or offline': 'محدوده: %s · حالت ثابت: ماندن روی یک IP (بدون تغییر کشور)؛ جابجایی فقط در صورت افت بیش از ۱۰%% یا قطعی',
		'Live: Testing %d servers%s in parallel · %ds / %ds · %d samples · Ranking live by lowest packet loss…': 'زنده: تست هم‌زمان %d سرور%s · %d از %d ثانیه · %d نمونه · رتبه‌بندی بر اساس کمترین اتلاف بسته…',
		'Starting isolated Xray benchmark%s (%ds)…': 'در حال شروع تست ایزوله Xray%s (%d ثانیه)…',
		'Completed %ds test (%s%s) · %d/%d servers reachable · Last updated %s': 'تست %d ثانیه‌ای تکمیل شد (%s%s) · %d از %d سرور در دسترس · آخرین بروزرسانی %s',
		'Backup #%d': 'پشتیبان #%d',
		'Action failed': 'عملیات ناموفق بود',
		'Stability benchmark stopped.': 'تست پایداری متوقف شد.',
		'Stability benchmark started.': 'تست پایداری شروع شد.',
		'Proxy stability action failed: %s': 'خطا در عملیات پایداری پروکسی: %s',
		'Switch failed': 'تغییر سرور ناموفق بود',
		'Proxy Pinned': 'پروکسی پین شد',
		'Failed to switch proxy: %s': 'خطا در تغییر پروکسی: %s',
		'Failover update failed': 'بروزرسانی پشتیبان خودکار ناموفق بود',
		'Failed to activate Auto Best Proxy: %s': 'فعال‌سازی بهترین پروکسی خودکار ناموفق بود: %s',
		'Save failed': 'ذخیره‌سازی ناموفق بود',
		'Auto-Benchmark Schedule': 'زمان‌بندی تست خودکار',
		'Daily auto-benchmark enabled (%s · Top %s · %ss %s after 5:00 AM subscription update).': 'تست خودکار روزانه فعال شد (%s · %s سرور برتر · %s ثانیه %s پس از بروزرسانی ساعت ۵ صبح).',
		'Failed to save schedule: %s': 'خطا در ذخیره زمان‌بندی: %s',
		'Pin the #1 lowest-loss server as your Sticky Primary and queue the rest as silent failover backups (only switches if primary dies)': 'سرور اول با کمترین اتلاف بسته را به عنوان اصلی ثابت پین کرده و بقیه را به عنوان پشتیبان خاموش آماده نگه می‌دارد (فقط در صورت قطعی سرور اصلی جابجا می‌شود)',

		/* Bandwidth Limits & QoS (x28_bwlimit) */
		'Per-IP download & upload Mbps speed limits (kernel HTB + IFB) and anti-lag fq_codel QoS on the cellular WAN. Unlimited LAN devices remain at full Wi-Fi 6 speed.': 'محدودیت سرعت دانلود و آپلود بر اساس IP (هسته HTB + IFB) و صف ضدلگ fq_codel روی اینترنت سیم‌کارت. دستگاه‌های بدون محدودیت با حداکثر سرعت Wi-Fi 6 کار می‌کنند.',
		'Global QoS Settings': 'تنظیمات کلی QoS',
		'Enable Bandwidth Limits & QoS': 'فعال‌سازی محدودیت پهنای باند و QoS',
		'Anti-Lag QoS (fq_codel on WAN)': 'QoS ضدلگ (fq_codel روی WAN)',
		'Reduces bufferbloat and lag spikes during gaming or calls when another device downloads at full speed.': 'کاهش بافربلوت و نوسان پینگ هنگام بازی یا تماس در زمان دانلود با حداکثر سرعت توسط دستگاه‌های دیگر.',
		'LAN Bridge Interface': 'رابط بریج شبکه محلی (LAN)',
		'Per-IP Speed Limits': 'محدودیت سرعت برای هر IP',
		'Add a device IP (Tip: assign a Static Lease under Network -> DHCP and DNS first so the IP stays fixed). Set 0 to leave download or upload unlimited.': 'آدرس IP دستگاه را وارد کنید (نکته: ابتدا در بخش شبکه ← DHCP و DNS یک IP ثابت تعیین کنید). مقدار ۰ به معنای نامحدود است.',
		'Device / Remark': 'دستگاه / توضیح',
		'IPv4 Address': 'نشانی IPv4',
		'Download (Mbps)': 'دانلود (مگابیت/ثانیه)',
		'Upload (Mbps)': 'آپلود (مگابیت/ثانیه)',

		/* Diagnostics */
		'PassWall 2 active (%s) · TCP/HTTPS latency, DNS & exit check': 'PassWall 2 فعال است (%s) · بررسی پینگ TCP/HTTPS، DNS و IP خروجی',
		'Completed in %ss': 'تکمیل شد در %s ثانیه',
		'Finished with exit code %d in %ss': 'با کد خروج %d در %s ثانیه پایان یافت',
		'Failed in %ss: %s': 'ناموفق در %s ثانیه: %s',
		'IPv4': 'آی‌پی ۴',
		'IPv6': 'آی‌پی ۶',
		'PassWall 2 running: %s': 'PassWall 2 در حال اجرا: %s',

		/* SMS & SIM Hub — Messages, Phone Book & HTTP API */
		'The command failed': 'اجرای دستور ناموفق بود',
		'Copy Failed': 'کپی ناموفق بود',
		'Clipboard is unavailable in this browser context.': 'کلیپ‌بورد در این محیط مرورگر در دسترس نیست.',
		'Choose from Phone Book…': 'انتخاب از دفترچه تلفن…',
		'Phone Book is empty': 'دفترچه تلفن خالی است',
		'0 / %d chars': '۰ از %d کاراکتر',
		'%d / %d chars · %d parts (max %d)': '%d از %d کاراکتر · %d بخش (حداکثر %d)',
		'%d / %d chars · %d %s': '%d از %d کاراکتر · %d %s',
		'SMS': 'پیامک',
		'parts': 'بخش',
		'Message Deleted': 'پیامک حذف شد',
		'The selected SMS message has been removed.': 'پیامک انتخاب‌شده حذف شد.',
		'Delete Failed': 'حذف ناموفق بود',
		'No messages match your current search or filter.': 'هیچ پیامکی با جستجو یا فیلتر فعلی مطابقت ندارد.',
		'No SMS messages yet. Click Check SIM Inbox to fetch new messages from the SIM card.': 'هنوز پیامکی وجود ندارد. برای دریافت پیامک‌های جدید از سیم‌کارت روی «بررسی صندوق سیم‌کارت» کلیک کنید.',
		'Failed': 'ناموفق',
		'Unknown': 'ناشناس',
		'Partial': 'ناقص',
		'OTP Copied': 'کد تایید کپی شد',
		'Verification code %s copied to clipboard.': 'کد تایید %s در کلیپ‌بورد کپی شد.',
		'SIM Inbox Updated': 'صندوق سیم‌کارت بروزرسانی شد',
		'%d new SMS message(s) imported from SIM.': '%d پیامک جدید از سیم‌کارت دریافت شد.',
		'SIM Inbox Up to Date': 'صندوق سیم‌کارت بروز است',
		'No new unread messages waiting on the SIM card.': 'هیچ پیامک خوانده‌نشده جدیدی روی سیم‌کارت وجود ندارد.',
		'SIM Check Failed': 'بررسی سیم‌کارت ناموفق بود',
		'Invalid Recipient': 'گیرنده نامعتبر است',
		'Enter a valid phone number (e.g. +989121234567 or 09121234567).': 'یک شماره تلفن معتبر وارد کنید (مثلاً 09121234567 یا +989121234567).',
		'Empty Message': 'متن پیام خالی است',
		'Type a message before sending.': 'پیش از ارسال، متن پیام را وارد کنید.',
		'Message Too Long': 'متن پیام بیش از حد طولانی است',
		'Maximum length is %d SMS parts.': 'حداکثر طول مجاز %d بخش پیامکی است.',
		'SMS Sent': 'پیامک ارسال شد',
		'Message delivered to modem for %s.': 'پیامک برای ارسال به %s تحویل مودم داده شد.',
		'Send Failed': 'ارسال ناموفق بود',
		'Hourly Limit': 'محدودیت ساعتی',
		'Message': 'متن پیام',
		'Type an SMS message… (Ctrl+Enter to send)': 'متن پیامک را بنویسید… (Ctrl+Enter برای ارسال)',
		'Send SMS (Ctrl+Enter)': 'ارسال پیامک (Ctrl+Enter)',
		'Search messages': 'جستجو در پیامک‌ها',
		'Search sender, number, or message text…': 'جستجوی فرستنده، شماره یا متن پیامک…',
		'Read incoming SIM messages, copy 4–8 digit OTP verification codes with one click, and send SMS through the cellular modem. Messages are moved off the SIM so storage never fills up.': 'خواندن پیامک‌های ورودی سیم‌کارت، کپی تک‌کلیکی کدهای تایید ۴ تا ۸ رقمی و ارسال پیامک از طریق مودم. پیامک‌ها از حافظه سیم‌کارت منتقل می‌شوند تا هرگز پر نشود.',
		'Sent (Last Hour)': 'ارسالی (ساعت اخیر)',
		'Inbox & Sent Conversations': 'گفتگوهای دریافتی و ارسالی',
		'Edit Contact': 'ویرایش مخاطب',
		'Add Contact': 'افزودن مخاطب',
		'No contacts match your search.': 'هیچ مخاطبی با جستجوی شما مطابقت ندارد.',
		'The phone book is empty. Add a contact above to resolve sender names in Messages.': 'دفترچه تلفن خالی است. برای نمایش نام فرستنده‌ها در پیام‌ها، یک مخاطب در بالا اضافه کنید.',
		'Invalid Name': 'نام نامعتبر است',
		'Enter a contact name (1 to 80 characters).': 'نام مخاطب را وارد کنید (۱ تا ۸۰ کاراکتر).',
		'Invalid Phone Number': 'شماره تلفن نامعتبر است',
		'Contact Saved': 'مخاطب ذخیره شد',
		'%s (%s) saved to the Phone Book.': '%s (%s) در دفترچه تلفن ذخیره شد.',
		'Contact Deleted': 'مخاطب حذف شد',
		'%s removed from the Phone Book.': '%s از دفترچه تلفن حذف شد.',
		'Contact name (e.g. Home, Office)': 'نام مخاطب (مثلاً خانه، محل کار)',
		'Saving an existing number updates its name automatically.': 'ذخیره شماره تکراری، نام آن را به صورت خودکار بروزرسانی می‌کند.',
		'Search contacts': 'جستجو در مخاطبین',
		'Search contacts by name or phone number…': 'جستجوی مخاطب با نام یا شماره تلفن…',
		'Store friendly names for phone numbers on the router (not on the SIM). Saved contacts resolve sender names and autocomplete recipients in Messages.': 'ذخیره نام‌های دلخواه برای شماره‌های تلفن روی حافظه روتر (نه سیم‌کارت). مخاطبین ذخیره‌شده نام فرستنده را نمایش داده و هنگام ارسال پیامک تکمیل خودکار می‌شوند.',
		'Saved Contacts': 'مخاطبین ذخیره‌شده',
		'Stored securely on router flash (/etc/x28-telephony).': 'ذخیره‌سازی ایمن روی حافظه روتر (/etc/x28-telephony).',
		'No API keys created yet. Generate a key above to enable HTTP API access.': 'هنوز کلید API ساخته نشده است. برای فعال‌سازی دسترسی HTTP API یک کلید در بالا بسازید.',
		'New API Key': 'کلید API جدید',
		'Shown Once': 'فقط یک‌بار نمایش',
		'API Key Copied': 'کلید API کپی شد',
		'Keep this key secret. It cannot be viewed again after dismissal.': 'این کلید را محرمانه نگه دارید. پس از بستن دیگر قابل مشاهده نیست.',
		'Copy this API key now. Only its SHA-256 hash is stored on the router, so it cannot be recovered later.': 'هم‌اکنون این کلید API را کپی کنید. فقط هش SHA-256 آن روی روتر ذخیره می‌شود و بعداً قابل بازیابی نیست.',
		'Invalid Key Label': 'نام کلید نامعتبر است',
		'Enter a name for this API key (1 to 40 characters).': 'یک نام برای این کلید API وارد کنید (۱ تا ۴۰ کاراکتر).',
		'API Key Created': 'کلید API ساخته شد',
		'Copy your new API key for "%s" now — it is shown only once.': 'کلید API جدید برای «%s» را هم‌اکنون کپی کنید — فقط یک‌بار نمایش داده می‌شود.',
		'Key Creation Failed': 'ساخت کلید ناموفق بود',
		'API Key Revoked': 'کلید API لغو شد',
		'Key "%s" has been revoked immediately.': 'کلید «%s» بلافاصله لغو شد.',
		'Revoke Failed': 'لغو کلید ناموفق بود',
		'Invalid Webhook URL': 'نشانی وب‌هوک نامعتبر است',
		'The webhook URL must start with http:// or https://': 'نشانی وب‌هوک باید با http:// یا https:// شروع شود',
		'Webhook Saved': 'وب‌هوک ذخیره شد',
		'Webhook Disabled': 'وب‌هوک غیرفعال شد',
		'Incoming SMS messages will be POSTed as JSON to your webhook URL.': 'پیامک‌های ورودی به صورت JSON به نشانی وب‌هوک شما ارسال (POST) می‌شوند.',
		'Incoming SMS webhook forwarding has been turned off.': 'ارسال پیامک‌های ورودی به وب‌هوک غیرفعال شد.',
		'API Key Name': 'نام کلید API',
		'Used by (e.g. Home Assistant, n8n)': 'مورد استفاده توسط (مثلاً Home Assistant یا n8n)',
		'Generate API Key': 'تولید کلید API',
		'Allow trusted devices on your LAN (Home Assistant, n8n, scripts) to read and send SIM SMS via Bearer token authentication. Maximum 30 outgoing SMS per hour.': 'اجازه خواندن و ارسال پیامک سیم‌کارت به دستگاه‌های مورد اعتماد شبکه (Home Assistant، n8n، اسکریپت‌ها) با احراز هویت Bearer Token. حداکثر ۳۰ پیامک ارسالی در ساعت.',
		'API Endpoint': 'نشانی نقطه پایانی API',
		'Rate limit: 30 outgoing messages per hour (shared with LuCI).': 'محدودیت نرخ ارسال: ۳۰ پیامک در ساعت (مشترک با پنل وب).',
		'Endpoint Copied': 'نشانی API کپی شد',
		'API endpoint URL copied to clipboard.': 'نشانی نقطه پایانی API در کلیپ‌بورد کپی شد.',
		'Copy URL': 'کپی نشانی',
		'Each received SMS is posted as JSON (HTTP POST) to this address once all parts arrive. Leave empty to turn off.': 'هر پیامک دریافتی پس از تکمیل بخش‌ها به صورت JSON (درخواست HTTP POST) به این نشانی ارسال می‌شود. برای غیرفعال‌سازی خالی بگذارید.',
		'Generate a dedicated Bearer token for each integration. Keys are stored as SHA-256 hashes.': 'برای هر سرویس یک توکن اختصاصی بسازید. کلیدها به صورت هش SHA-256 ذخیره می‌شوند.',
		'Key ID': 'شناسه کلید',
		'Created': 'زمان ساخت',
		'API Usage Examples': 'نمونه استفاده از API',
		'curl Quick Reference': 'راهنمای سریع curl',
		'Snippet Copied': 'کد نمونه کپی شد',
		'curl API usage snippet copied to clipboard.': 'کد نمونه curl در کلیپ‌بورد کپی شد.',
		'Copy': 'کپی',
		'The router HTTPS certificate is self-signed, so include -k when testing with curl.': 'گواهی HTTPS روتر خودامضاست؛ هنگام تست با curl گزینه -k را اضافه کنید.',

		/* Statistics / Graphs */
		'Timespan': 'بازه زمانی',
		'Interval': 'فاصله بروزرسانی',
		'Refresh now': 'بروزرسانی الان',
		'Manual refresh': 'بروزرسانی دستی',
		'Processor': 'پردازنده',
		'Load': 'بار پردازنده',
		'Thermal': 'دما',
		'2hour': '۲ ساعت',
		'1day': '۱ روز',
		'1week': '۱ هفته',
		'1month': '۱ ماه',
		'1year': '۱ سال',
		'10second': '۱۰ ثانیه',
		'30second': '۳۰ ثانیه',
		'1minute': '۱ دقیقه',
		'5minute': '۵ دقیقه',

		/* Core LuCI UI, Forms, Modals & Navigation */
		'Dashboard': 'داشبورد',
		'Configure': 'پیکربندی',
		'Display': 'نمایش',
		'Config': 'تنظیمات',
		'Configuration': 'پیکربندی',
		'Settings': 'تنظیمات',
		'Session expired': 'نشست کاربری منقضی شد',
		'A new login is required since the authentication session expired.': 'نشست احراز هویت منقضی شده است؛ لطفاً دوباره وارد شوید.',
		'Log in…': 'ورود…',
		'Runtime error': 'خطای زمان اجرا',
		'Save error': 'خطا در ذخیره‌سازی',
		'An error occurred while saving the form:': 'هنگام ذخیره فرم خطایی رخ داد:',
		'Option "%s" contains an invalid input value.': 'گزینه «%s» دارای مقدار نامعتبر است.',
		'Option "%s" must not be empty.': 'گزینه «%s» نمی‌تواند خالی باشد.',
		'Expecting: %s': 'مقدار مورد انتظار: %s',
		'non-empty value': 'مقدار غیرخالی',
		'This section contains no values yet': 'این بخش هنوز هیچ مقداری ندارد',
		'No entries available': 'موردی موجود نیست',
		'No data': 'داده‌ای موجود نیست',
		'No Data': 'داده‌ای موجود نیست',
		'More…': 'بیشتر…',
		'Go to relevant configuration page': 'رفتن به صفحه پیکربندی مرتبط',
		'Drag to reorder': 'برای تغییر ترتیب بکشید',
		'Back': 'بازگشت',
		'Continue': 'ادامه',
		'Submit': 'ارسال',
		'OK': 'تایید',
		'Run': 'اجرا',
		'Link': 'پیوند',
		'Loading': 'در حال بارگذاری',
		'Loading data…': 'در حال بارگذاری داده‌ها…',
		'Loading configuration data…': 'در حال بارگذاری پیکربندی…',
		'Saving configuration data…': 'در حال ذخیره پیکربندی…',
		'Reveal/hide password': 'نمایش یا پنهان کردن رمز عبور',
		'-- Please choose --': '— لطفاً انتخاب کنید —',
		'-- custom --': '— سفارشی —',
		'Select file…': 'انتخاب فایل…',
		'Upload file…': 'بارگذاری فایل…',
		'Upload file': 'بارگذاری فایل',
		'Browse…': 'مرور…',
		'Deselect': 'لغو انتخاب',
		'File': 'فایل',
		'Directory': 'پوشه',
		'Symbolic link': 'پیوند نمادین',
		'Filename': 'نام فایل',
		'Size': 'حجم',
		'File not accessible': 'فایل قابل دسترسی نیست',
		'No entries in this directory': 'موردی در این پوشه وجود ندارد',
		'Loading directory contents…': 'در حال بارگذاری محتوای پوشه…',
		'Uploading file…': 'در حال بارگذاری فایل…',
		'Please select the file to upload.': 'لطفاً فایلی برای بارگذاری انتخاب کنید.',
		'Upload has been cancelled': 'بارگذاری لغو شد',
		'Unsaved Changes': 'تغییرات ذخیره‌نشده',
		'Changes': 'تغییرات',
		'Legend:': 'راهنما:',
		'Section added': 'بخش افزوده‌شده',
		'Section removed': 'بخش حذف‌شده',
		'Option changed': 'گزینه تغییریافته',
		'Option removed': 'گزینه حذف‌شده',
		'Apply unchecked': 'اعمال بدون بررسی',
		'Revert': 'بازگردانی',
		'Revert changes': 'بازگردانی تغییرات',
		'Reverting configuration…': 'در حال بازگردانی پیکربندی…',
		'Changes have been reverted.': 'تغییرات بازگردانی شد.',
		'Configuration changes applied.': 'تغییرات پیکربندی اعمال شد.',
		'Configuration changes have been rolled back!': 'تغییرات پیکربندی به حالت قبل بازگشت!',
		'Starting configuration apply…': 'در حال شروع اعمال پیکربندی…',
		'Applying configuration changes… %ds': 'در حال اعمال تغییرات پیکربندی… %d ثانیه',
		'Failed to confirm apply within %ds, waiting for rollback…': 'تایید اعمال در %d ثانیه ناموفق بود، در انتظار بازگشت…',
		'There are no changes to apply': 'تغییری برای اعمال وجود ندارد',
		'Device unreachable!': 'دستگاه در دسترس نیست!',
		'Connectivity change': 'تغییر اتصال شبکه',
		'Apply with revert after connectivity loss': 'اعمال با بازگشت خودکار در صورت قطع اتصال',
		'Apply and keep settings': 'اعمال و حفظ تنظیمات',
		'%d invalid field(s)': '%d فیلد نامعتبر',
		'Any zone': 'هر ناحیه‌ای',
		'any zone': 'هر ناحیه‌ای',
		'this device': 'این دستگاه',
		'Output zone': 'ناحیه خروجی',
		'Destination zone': 'ناحیه مقصد',
		'Source zone': 'ناحیه مبدأ',
		'Outbound zone': 'ناحیه خروجی',
		'Internal zone': 'ناحیه داخلی',
		'Absent Interface': 'رابط غایب',
		'Custom Interface': 'رابط سفارشی',
		'(no interfaces attached)': '(بدون رابط متصل)',
		'(empty)': '(خالی)',
		'unspecified': 'تعیین‌نشده',
		'create': 'ساختن',
		'yes': 'بله',
		'no': 'خیر',
		'none': 'هیچ‌کدام',
		'all': 'همه',
		'any': 'هرکدام',
		'auto': 'خودکار',
		'off': 'خاموش',
		'other': 'سایر',
		'unknown': 'نامشخص',
		'disabled': 'غیرفعال',
		'unlimited': 'نامحدود',
		'expired': 'منقضی‌شده',
		'input': 'ورودی',
		'output': 'خروجی',
		'forward': 'عبوری',
		'accept': 'پذیرش',
		'reject': 'رد کردن',
		'drop': 'مسدود (Drop)',

		/* System -> System, Password, Dropbear, SSH Keys, uHTTPd */
		'System Properties': 'ویژگی‌های سیستم',
		'Here you can configure the basic aspects of your device like its hostname or the timezone.': 'در اینجا می‌توانید تنظیمات پایه دستگاه مانند نام میزبان یا منطقه زمانی را پیکربندی کنید.',
		'Logging': 'ثبت گزارش‌ها',
		'Time Synchronization': 'همگام‌سازی زمان',
		'Language and Style': 'زبان و ظاهر',
		'ZRam Settings': 'تنظیمات ZRam',
		'Sync with browser': 'همگام‌سازی با مرورگر',
		'Sync with NTP-Server': 'همگام‌سازی با سرور NTP',
		'Notes': 'یادداشت‌ها',
		'Timezone': 'منطقه زمانی',
		'An optional, short description for this device': 'توضیح کوتاه اختیاری برای این دستگاه',
		'Optional, free-form notes about this device': 'یادداشت‌های اختیاری درباره این دستگاه',
		'System log buffer size': 'اندازه بافر گزارش سیستم',
		'External system log server': 'سرور خارجی گزارش سیستم',
		'External system log server port': 'پورت سرور خارجی گزارش سیستم',
		'External system log server protocol': 'پروتکل سرور خارجی گزارش سیستم',
		'Write system log to file': 'ذخیره گزارش سیستم در فایل',
		'Log output level': 'سطح خروجی گزارش',
		'Only affects dmesg kernel log': 'فقط بر گزارش کرنل (dmesg) اثر می‌گذارد',
		'Cron Log Level': 'سطح گزارش Cron',
		'Debug': 'اشکال‌زدایی (Debug)',
		'Info': 'اطلاعات (Info)',
		'Notice': 'اعلان (Notice)',
		'Warning': 'هشدار',
		'Critical': 'بحرانی',
		'Alert': 'اخطار فوری',
		'Emergency': 'اضطراری',
		'Normal': 'عادی',
		'ZRam Size': 'حجم ZRam',
		'Size of the ZRam device in megabytes': 'حجم حافظه ZRam به مگابایت',
		'ZRam Compression Algorithm': 'الگوریتم فشرده‌سازی ZRam',
		'Language': 'زبان',
		'Design': 'پوسته (طراحی)',
		'Enable NTP client': 'فعال‌سازی کلاینت NTP',
		'Provide NTP server': 'ارائه سرویس سرور NTP',
		'Bind NTP server': 'رابط شنود سرور NTP',
		'Provide the NTP server to the selected interface or, if unspecified, to all interfaces': 'ارائه سرور NTP روی رابط انتخابی یا در صورت خالی بودن روی همه رابط‌ها',
		'Use DHCP advertised servers': 'استفاده از سرورهای معرفی‌شده توسط DHCP',
		'NTP server candidates': 'سرورهای پیشنهادی NTP',
		'Router Password': 'رمز عبور روتر',
		'Changes the administrator password for accessing the device': 'تغییر رمز عبور مدیر برای دسترسی به دستگاه',
		'Confirmation': 'تکرار رمز عبور',
		'Password strength': 'قدرت رمز عبور',
		'More Characters': 'کاراکترهای بیشتر وارد کنید',
		'Strong': 'قوی',
		'Medium': 'متوسط',
		'Weak': 'ضعیف',
		'Given password confirmation did not match, password not changed!': 'تکرار رمز عبور مطابقت ندارد، رمز عبور تغییر نکرد!',
		'The system password has been successfully changed.': 'رمز عبور سیستم با موفقیت تغییر یافت.',
		'Failed to change the system password.': 'تغییر رمز عبور سیستم ناموفق بود.',
		'SSH Access': 'دسترسی SSH',
		'Dropbear offers <abbr title="Secure Shell">SSH</abbr> network shell access and an integrated <abbr title="Secure Copy">SCP</abbr> server': 'سرویس Dropbear دسترسی ترمینال شبکه SSH و سرور داخلی SCP را فراهم می‌کند',
		'Dropbear offers SSH network shell access and an integrated SCP server': 'سرویس Dropbear دسترسی ترمینال شبکه SSH و سرور داخلی SCP را فراهم می‌کند',
		'Dropbear Instance': 'نمونه Dropbear',
		'Add instance': 'افزودن نمونه',
		'Listen only on the given interface or, if unspecified, on all': 'شنود فقط روی رابط مشخص‌شده (در صورت خالی بودن روی همه رابط‌ها)',
		'Password authentication': 'احراز هویت با رمز عبور',
		'Allow <abbr title="Secure Shell">SSH</abbr> password authentication': 'اجازه ورود به SSH با رمز عبور',
		'Allow SSH password authentication': 'اجازه ورود به SSH با رمز عبور',
		'Allow root logins with password': 'اجازه ورود کاربر root با رمز عبور',
		'Allow the <em>root</em> user to log in with password': 'اجازه ورود کاربر <em>root</em> با رمز عبور',
		'Gateway Ports': 'پورت‌های دروازه (Gateway Ports)',
		'Allow remote hosts to connect to local SSH forwarded ports': 'اجازه اتصال میزبان‌های راه دور به پورت‌های فورواردشده SSH',
		'SSH-Keys': 'کلیدهای SSH',
		'Unnamed key': 'کلید بدون نام',
		'No public keys present yet.': 'هنوز کلید عمومی ثبت نشده است.',
		'Add key': 'افزودن کلید',
		'Delete key': 'حذف کلید',
		'Do you really want to delete the following SSH key?': 'آیا مطمئن هستید که می‌خواهید این کلید SSH را حذف کنید؟',
		'Paste or drag SSH key file…': 'فایل کلید SSH را بکشید یا جای‌گذاری کنید…',
		'The given SSH public key has already been added.': 'این کلید عمومی SSH قبلاً اضافه شده است.',
		'The given SSH public key is invalid. Please supply proper public RSA, ED25519 or ECDSA keys.': 'کلید عمومی SSH نامعتبر است. لطفاً کلید معتبر RSA، ED25519 یا ECDSA وارد کنید.',
		'HTTP(S) Access': 'دسترسی HTTP(S)',
		'uHTTPd offers <abbr title="Hypertext Transfer Protocol">HTTP</abbr> or <abbr title="Hypertext Transfer Protocol Secure">HTTPS</abbr> network access.': 'وب‌سرور uHTTPd دسترسی شبکه HTTP و HTTPS را فراهم می‌کند.',
		'uHTTPd offers HTTP or HTTPS network access.': 'وب‌سرور uHTTPd دسترسی شبکه HTTP و HTTPS را فراهم می‌کند.',
		'Redirect to HTTPS': 'هدایت خودکار به HTTPS',
		'Enable automatic redirection of <abbr title="Hypertext Transfer Protocol">HTTP</abbr> requests to <abbr title="Hypertext Transfer Protocol Secure">HTTPS</abbr> port.': 'فعال‌سازی هدایت خودکار درخواست‌های HTTP به پورت امن HTTPS.',

		/* System -> Flash, Startup, Crontab, Mounts, LEDs, Reboot, Software, Commands */
		'Flash operations': 'عملیات فریم‌ور و پشتیبان‌گیری',
		'Backup': 'پشتیبان‌گیری',
		'Restore': 'بازیابی',
		'Download backup': 'دانلود پشتیبان',
		'Generate archive': 'ساخت فایل پشتیبان',
		'Click "Generate archive" to download a tar archive of the current configuration files.': 'برای دانلود فایل پشتیبان تنظیمات فعلی روی «ساخت فایل پشتیبان» کلیک کنید.',
		'Reset to defaults': 'بازگشت به تنظیمات کارخانه',
		'Perform reset': 'بازنشانی به کارخانه',
		'To restore configuration files, you can upload a previously generated backup archive here. To reset the firmware to its initial state, click "Perform reset" (only possible with squashfs images).': 'برای بازیابی تنظیمات، فایل پشتیبان قبلی را اینجا بارگذاری کنید. برای بازنشانی به حالت اولیه کارخانه روی «بازنشانی به کارخانه» کلیک کنید.',
		'Restore backup': 'بازیابی پشتیبان',
		'Upload archive': 'بارگذاری فایل پشتیبان',
		'Upload archive...': 'بارگذاری فایل پشتیبان…',
		'Upload archive…': 'بارگذاری فایل پشتیبان…',
		'Custom files (certificates, scripts) may remain on the system. To prevent this, perform a factory-reset first.': 'فایل‌های سفارشی (گواهی‌ها و اسکریپت‌ها) ممکن است باقی بمانند. برای پاک‌سازی کامل ابتدا بازنشانی به کارخانه انجام دهید.',
		'Save mtdblock contents': 'ذخیره محتوای mtdblock',
		'Click "Save mtdblock" to download specified mtdblock file. (NOTE: THIS FEATURE IS FOR PROFESSIONALS! )': 'برای دانلود فایل mtdblock انتخابی روی «ذخیره mtdblock» کلیک کنید. (توجه: ویژه کاربران حرفه‌ای!)',
		'Choose mtdblock': 'انتخاب پارتیشن mtdblock',
		'Download mtdblock': 'دانلود mtdblock',
		'Save mtdblock': 'ذخیره mtdblock',
		'Flash new firmware image': 'نصب تصویر سیستم‌عامل جدید',
		'Upload a sysupgrade-compatible image here to replace the running firmware.': 'تصویر سازگار با sysupgrade را برای جایگزینی سیستم‌عامل فعلی بارگذاری کنید.',
		'Image': 'فایل تصویر',
		'Flash image...': 'نصب فریم‌ور…',
		'Flash image?': 'نصب فریم‌ور؟',
		'Flashing…': 'در حال نصب فریم‌ور…',
		'Checking image…': 'در حال بررسی فایل تصویر…',
		'Checking archive…': 'در حال بررسی فایل پشتیبان…',
		'Verifying the uploaded image file.': 'در حال تایید سلامت فایل تصویر بارگذاری‌شده.',
		'Keep settings and retain the current configuration': 'حفظ تنظیمات و پیکربندی فعلی',
		'Force upgrade': 'نصب اجباری (Force upgrade)',
		'Image check failed:': 'بررسی فایل تصویر ناموفق بود:',
		'Apply backup?': 'اعمال فایل پشتیبان؟',
		'Backup file list': 'فهرست فایل‌های پشتیبان',
		'Show current backup file list': 'نمایش فهرست فایل‌های پشتیبان فعلی',
		'Open list...': 'باز کردن فهرست…',
		'This is a list of shell glob patterns for matching files and directories to include during sysupgrade. Modified files in /etc/config/ and certain other configurations are automatically preserved.': 'فهرست الگوهای فایل‌ها و پوشه‌هایی که هنگام ارتقای سیستم‌عامل حفظ می‌شوند. فایل‌های تغییریافته در /etc/config/ به صورت خودکار حفظ می‌شوند.',
		'Skip from backup files that are equal to those in /rom': 'رد کردن فایل‌های یکسان با /rom در پشتیبان‌گیری',
		'Include in backup a list of current installed packages at /etc/backup/installed_packages.txt': 'درج فهرست بسته‌های نصب‌شده در فایل پشتیبان',
		'Do you really want to erase all settings?': 'آیا مطمئن هستید که می‌خواهید همه تنظیمات را پاک کنید؟',
		'Erasing...': 'در حال پاک‌سازی…',
		'Rebooting…': 'در حال راه‌اندازی مجدد…',
		'Waiting for device...': 'در انتظار اتصال مجدد دستگاه…',
		'Device unreachable! Still waiting for device...': 'دستگاه در دسترس نیست! همچنان در انتظار اتصال…',
		'Contents have been saved.': 'محتوا با موفقیت ذخیره شد.',
		'Initscripts': 'اسکریپت‌های راه‌اندازی',
		'Initscript': 'اسکریپت راه‌اندازی',
		'Start priority': 'اولویت شروع',
		'Local Startup': 'راه‌اندازی محلی',
		'This is the content of /etc/rc.local. Insert your own commands here (in front of \'exit 0\') to execute them at the end of the boot process.': 'این محتوای فایل /etc/rc.local است. دستورات دلخواه خود را پیش از «exit 0» وارد کنید تا در پایان بوت اجرا شوند.',
		'Command failed': 'اجرای دستور ناموفق بود',
		'This is the system crontab in which scheduled tasks can be defined.': 'در این بخش جدول زمان‌بندی سیستم (crontab) برای تعریف وظایف خودکار قابل ویرایش است.',
		'Global Settings': 'تنظیمات عمومی',
		'Generate Config': 'تولید پیکربندی خودکار',
		'Find all currently attached filesystems and swap and replace configuration with defaults based on what was detected': 'شناسایی همه حافظه‌ها و سواپ‌های متصل و جایگزینی پیکربندی با مقادیر پیش‌فرض',
		'Mount attached devices': 'اتصال حافظه‌های متصل‌شده',
		'Attempt to enable configured mount points for attached devices': 'تلاش برای فعال‌سازی نقاط اتصال پیکربندی‌شده',
		'Anonymous Swap': 'سواپ ناشناس',
		'Mount swap not specifically configured': 'اتصال خودکار فضاهای سواپ پیکربندی‌نشده',
		'Anonymous Mount': 'اتصال حافظه ناشناس',
		'Mount filesystems not specifically configured': 'اتصال خودکار فایل‌سیستم‌های پیکربندی‌نشده',
		'Automount Swap': 'اتصال خودکار سواپ',
		'Automatically mount swap on hotplug': 'اتصال خودکار سواپ هنگام اتصال حافظه',
		'Automount Filesystem': 'اتصال خودکار فایل‌سیستم',
		'Automatically mount filesystems on hotplug': 'اتصال خودکار فایل‌سیستم هنگام اتصال حافظه',
		'Check filesystems before mount': 'بررسی فایل‌سیستم پیش از اتصال',
		'Automatically check filesystem for errors before mounting': 'بررسی خودکار خطاهای فایل‌سیستم پیش از اتصال',
		'Mounted file systems': 'فایل‌سیستم‌های متصل‌شده',
		'Filesystem': 'فایل‌سیستم',
		'Mount Point': 'نقطه اتصال',
		'Mount point': 'نقطه اتصال',
		'Available': 'در دسترس',
		'Unmount': 'جدا کردن (Unmount)',
		'Mount Points define at which point a memory device will be attached to the filesystem': 'نقاط اتصال مشخص می‌کنند هر حافظه در کدام مسیر فایل‌سیستم متصل شود',
		'Mount Points - Mount Entry': 'نقاط اتصال — ورودی حافظه',
		'Mount Points - Swap Entry': 'نقاط اتصال — ورودی سواپ',
		'Mount options': 'گزینه‌های اتصال',
		'Label': 'برچسب',
		'not present': 'موجود نیست',
		'Not present': 'موجود نیست',
		'<abbr title="Light Emitting Diode">LED</abbr> Configuration': 'تنظیمات چراغ‌های LED',
		'Customizes the behaviour of the device <abbr title="Light Emitting Diode">LED</abbr>s if possible.': 'شخصی‌سازی رفتار چراغ‌های LED دستگاه در صورت پشتیبانی.',
		'Customizes the behaviour of the device LEDs if possible.': 'شخصی‌سازی رفتار چراغ‌های LED دستگاه در صورت پشتیبانی.',
		'Add LED action': 'افزودن عملکرد LED',
		'<abbr title="Light Emitting Diode">LED</abbr> Name': 'نام چراغ LED',
		'LED Name': 'نام چراغ LED',
		'Trigger': 'محرک (Trigger)',
		'Reboots the operating system of your device': 'سیستم‌عامل دستگاه شما را مجدداً راه‌اندازی می‌کند',
		'Warning: There are unsaved changes that will get lost on reboot!': 'هشدار: تغییرات ذخیره‌نشده وجود دارد که با راه‌اندازی مجدد از بین می‌روند!',
		'Free space': 'فضای آزاد',
		'Update lists': 'بروزرسانی فهرست‌ها',
		'Update lists…': 'بروزرسانی فهرست‌ها…',
		'Upload Package…': 'بارگذاری بسته…',
		'Configure opkg…': 'تنظیمات opkg…',
		'OPKG Configuration': 'پیکربندی OPKG',
		'Filter': 'فیلتر',
		'Type to filter…': 'برای فیلتر کردن تایپ کنید…',
		'Download and install package': 'دانلود و نصب بسته',
		'Package name or URL…': 'نام بسته یا نشانی URL…',
		'Installed': 'نصب‌شده',
		'Updates': 'بروزرسانی‌ها',
		'Install': 'نصب',
		'Install…': 'نصب…',
		'Remove…': 'حذف…',
		'Upgrade…': 'ارتقا…',
		'No packages': 'بسته‌ای یافت نشد',
		'Needs upgrade': 'نیاز به ارتقا',
		'Not installed': 'نصب‌نشده',
		'Not available': 'در دسترس نیست',
		'Version incompatible': 'نسخه ناسازگار',
		'Dependencies': 'وابستگی‌ها',
		'Suggested translations': 'ترجمه‌های پیشنهادی',
		'Package name': 'نام بسته',
		'Size (.ipk)': 'حجم (.ipk)',
		'Previous page': 'صفحه قبل',
		'Next page': 'صفحه بعد',
		'Display LuCI translation packages': 'نمایش بسته‌های ترجمه LuCI',
		'filtered': 'فیلترشده',
		'Executing package manager': 'در حال اجرای مدیر بسته‌ها',
		'Loading package information…': 'در حال بارگذاری اطلاعات بسته‌ها…',
		'Manually install package': 'نصب دستی بسته',
		'Errors': 'خطاها',
		'This page allows you to configure custom shell commands which can be easily invoked from the web interface.': 'این صفحه امکان تعریف دستورات سفارشی پوسته را برای اجرا از طریق پنل وب فراهم می‌کند.',
		'A short textual description of the configured command': 'توضیح کوتاه برای دستور تعریف‌شده',
		'Command line to execute': 'خط دستور برای اجرا',
		'Custom arguments': 'آرگومان‌های سفارشی',
		'Allow the user to provide additional command line arguments': 'اجازه وارد کردن آرگومان‌های اضافی به کاربر',
		'Public access': 'دسترسی عمومی',
		'Allow executing the command and downloading its output without prior authentication': 'اجازه اجرای دستور و دریافت خروجی بدون نیاز به احراز هویت',
		'Waiting for command to complete...': 'در انتظار اتمام اجرای دستور…',
		'Command successful': 'دستور با موفقیت اجرا شد',
		'Failed to execute command!': 'اجرای دستور ناموفق بود!',
		'Download execution result': 'دانلود نتیجه اجرا',
		'Or display result': 'یا نمایش نتیجه',
		'Arguments': 'آرگومان‌ها',
		'Code': 'کد',

		/* Network -> Interfaces, Wireless, DHCP & DNS, Switch, Routes */
		'General Setup': 'تنظیمات عمومی',
		'Physical Settings': 'تنظیمات فیزیکی',
		'IPv6 Settings': 'تنظیمات IPv6',
		'IPv6 RA Settings': 'تنظیمات IPv6 RA',
		'Bridge port specific options': 'تنظیمات اختصاصی پورت بریج',
		'Bridge VLAN filtering': 'فیلترینگ VLAN روی بریج',
		'Reconnect this interface': 'اتصال مجدد این رابط',
		'Shutdown this interface': 'قطع این رابط',
		'Disable this interface': 'غیرفعال‌سازی این رابط',
		'Bring up on boot': 'فعال‌سازی هنگام بوت',
		'Switch protocol': 'تغییر پروتکل',
		'Create / Assign firewall-zone': 'ایجاد / تخصیص ناحیه فایروال',
		'No zone assigned': 'ناحیه‌ای تخصیص نیافته',
		'No DHCP Server configured for this interface': 'سرور DHCP برای این رابط پیکربندی نشده است',
		'Set up DHCP Server': 'راه‌اندازی سرور DHCP',
		'Ignore interface': 'نادیده گرفتن رابط',
		'Disable <abbr title="Dynamic Host Configuration Protocol">DHCP</abbr> for this interface.': 'غیرفعال‌سازی DHCP برای این رابط.',
		'Limit': 'محدودیت تعداد',
		'Maximum number of leased addresses.': 'حداکثر تعداد آدرس‌های اجاره‌داده‌شده.',
		'Lease time': 'مدت اجاره (Lease)',
		'Dynamic <abbr title="Dynamic Host Configuration Protocol">DHCP</abbr>': 'DHCP پویا',
		'Force': 'اجبار',
		'DHCP-Options': 'گزینه‌های DHCP',
		'Use default gateway': 'استفاده از دروازه پیش‌فرض',
		'Use DNS servers advertised by peer': 'استفاده از DNS دریافتی از همتا',
		'Use custom DNS servers': 'استفاده از سرورهای DNS سفارشی',
		'DNS search domains': 'دامنه‌های جستجوی DNS',
		'Use gateway metric': 'متریک دروازه (Metric)',
		'Delegate IPv6 prefixes': 'واگذاری پیشوندهای IPv6',
		'IPv6 assignment length': 'طول تخصیص IPv6',
		'IPv6 assignment hint': 'راهنمای تخصیص IPv6',
		'IPv6 suffix': 'پسوند IPv6',
		'IPv6 preference': 'اولویت IPv6',
		'IPv6 ULA-Prefix': 'پیشوند محلی IPv6 (ULA)',
		'Packet Steering': 'توزیع بسته‌ها روی هسته‌ها (Packet Steering)',
		'Enable packet steering across all CPUs. May help or hinder network speed.': 'توزیع پردازش بسته‌های شبکه بین همه هسته‌های پردازنده.',
		'Add device configuration…': 'افزودن پیکربندی دستگاه…',
		'Add device configuration': 'افزودن پیکربندی دستگاه',
		'Configure…': 'پیکربندی…',
		'Unconfigure': 'حذف پیکربندی',
		'Create interface': 'ایجاد رابط',
		'New interface name…': 'نام رابط جدید…',
		'Disconnect': 'قطع اتصال',
		'Confirm disconnect': 'تایید قطع اتصال',
		'Information': 'اطلاعات',
		'Not started on boot': 'هنگام بوت شروع نمی‌شود',
		'Virtual dynamic interface': 'رابط پویای مجازی',
		'Device not present': 'دستگاه موجود نیست',
		'Bridge device': 'دستگاه بریج',
		'Tunnel device': 'دستگاه تونل',
		'Network device': 'دستگاه شبکه',
		'Wireless Overview': 'نمای کلی وایرلس',
		'Interface Configuration': 'پیکربندی رابط',
		'Device Configuration': 'پیکربندی رادیو',
		'Wireless Security': 'امنیت وایرلس',
		'MAC-Filter': 'فیلتر MAC',
		'WLAN roaming': 'رومینگ بی‌سیم (WLAN)',
		'Edit wireless network': 'ویرایش شبکه بی‌سیم',
		'Restart radio interface': 'راه‌اندازی مجدد رادیو',
		'Find and join network': 'جستجو و اتصال به شبکه',
		'Provide new network': 'ایجاد شبکه جدید',
		'Enable this network': 'فعال‌سازی این شبکه',
		'Disable this network': 'غیرفعال‌سازی این شبکه',
		'Edit this network': 'ویرایش این شبکه',
		'Delete this network': 'حذف این شبکه',
		'Wireless network is disabled': 'شبکه بی‌سیم غیرفعال است',
		'Wireless network is enabled': 'شبکه بی‌سیم فعال است',
		'Wireless is disabled': 'وایرلس غیرفعال است',
		'Wireless is not associated': 'وایرلس متصل نیست',
		'Device is not active': 'رادیو فعال نیست',
		'Device is restarting…': 'رادیو در حال راه‌اندازی مجدد است…',
		'Interface is disabled': 'رابط غیرفعال است',
		'No client associated': 'هیچ دستگاهی متصل نیست',
		'Not associated': 'متصل نیست',
		'No RX signal': 'سیگنال دریافتی وجود ندارد',
		'Operating frequency': 'فرکانس کاری',
		'Band': 'باند',
		'Width': 'پهنای کانال',
		'Transmit power': 'توان ارسال',
		'Tx-Power': 'توان ارسال',
		'Current power': 'توان فعلی',
		'Country': 'کشور',
		'Country Code': 'کد کشور',
		'Beacon Interval': 'فاصله بیکن',
		'Maximum transmit power': 'حداکثر توان ارسال',
		'Distance Optimization': 'بهینه‌سازی فاصله',
		'Coverage cell density': 'تراکم سلول پوشش',
		'High': 'زیاد',
		'Very High': 'بسیار زیاد',
		'Access Point': 'اکسس پوینت (AP)',
		'Ad-Hoc': 'شبکه Ad-Hoc',
		'Monitor': 'پایش (Monitor)',
		'<abbr title="Extended Service Set Identifier">ESSID</abbr>': 'نام شبکه (ESSID)',
		'<abbr title="Basic Service Set Identifier">BSSID</abbr>': 'شناسه BSSID',
		'Hide <abbr title="Extended Service Set Identifier">ESSID</abbr>': 'مخفی کردن نام شبکه (ESSID)',
		'Hide ESSID': 'مخفی کردن نام شبکه (ESSID)',
		'WMM Mode': 'حالت WMM (اولویت رسانه)',
		'Isolate Clients': 'ایزوله‌سازی دستگاه‌ها',
		'Prevents client-to-client communication': 'جلوگیری از ارتباط مستقیم دستگاه‌های متصل با یکدیگر',
		'MAC Address Filter': 'فیلتر نشانی MAC',
		'disable': 'غیرفعال',
		'Allow listed only': 'فقط مجازهای فهرست',
		'Allow all except listed': 'همه به‌جز فهرست‌شده‌ها',
		'MAC-List': 'فهرست MAC',
		'Cipher': 'الگوریتم رمزنگاری',
		'Force CCMP (AES)': 'اجبار CCMP (AES)',
		'Force TKIP': 'اجبار TKIP',
		'Force TKIP and CCMP (AES)': 'اجبار TKIP و CCMP (AES)',
		'No Encryption': 'بدون رمزنگاری',
		'strong security': 'امنیت قوی',
		'medium security': 'امنیت متوسط',
		'weak security': 'امنیت ضعیف',
		'open network': 'شبکه باز',
		'Key': 'کلید / رمز عبور',
		'driver default': 'پیش‌فرض درایور',
		'Driver default': 'پیش‌فرض درایور',
		'Optional': 'اختیاری',
		'Required': 'الزامی',
		'Enable WPS push button': 'فعال‌سازی دکمه WPS',
		'802.11w Management Frame Protection': 'محافظت فریم مدیریت 802.11w',
		'802.11r Fast Transition': 'انتقال سریع 802.11r',
		'Join Network': 'اتصال به شبکه',
		'Join Network: Wireless Scan': 'اتصال به شبکه: اسکن بی‌سیم',
		'Scanning wireless networks…': 'در حال اسکن شبکه‌های بی‌سیم…',
		'No wireless networks found': 'شبکه بی‌سیمی یافت نشد',
		'Stop refresh': 'توقف بروزرسانی',
		'Start refresh': 'شروع بروزرسانی',
		'Network SSID': 'نام شبکه (SSID)',
		'WPA passphrase': 'رمز عبور WPA',
		'Replace wireless configuration': 'جایگزینی پیکربندی بی‌سیم',
		'Name of the new network': 'نام شبکه جدید',
		'Lock to BSSID': 'قفل روی BSSID',
		'hidden': 'مخفی',
		'General': 'عمومی',
		'Devices & Ports': 'دستگاه‌ها و پورت‌ها',
		'Devices &amp; Ports': 'دستگاه‌ها و پورت‌ها',
		'Forwards': 'فورواردها',
		'Limits': 'محدودیت‌ها',
		'Log': 'گزارش',
		'Resolv and Hosts Files': 'فایل‌های Resolv و Hosts',
		'Resolv & Hosts Files': 'فایل‌های Resolv و Hosts',
		'Resolv &amp; Hosts Files': 'فایل‌های Resolv و Hosts',
		'Static Leases': 'اجاره‌های ثابت (IP ثابت)',
		'Hostnames': 'نام میزبان‌ها',
		'IP Sets': 'مجموعه‌های IP',
		'IP sets': 'مجموعه‌های IP',
		'TFTP Settings': 'تنظیمات TFTP',
		'Relay': 'رله (Relay)',
		'Domain': 'دامنه',
		'Local': 'محلی',
		'Dnsmasq is a lightweight <abbr title="Dynamic Host Configuration Protocol">DHCP</abbr> server and <abbr title="Domain Name System">DNS</abbr> forwarder.': 'سرویس Dnsmasq یک سرور سبک DHCP و فورواردکننده DNS است.',
		'Dnsmasq is a lightweight DHCP server and DNS forwarder.': 'سرویس Dnsmasq یک سرور سبک DHCP و فورواردکننده DNS است.',
		'Domain required': 'الزام نام دامنه',
		'Never forward DNS queries which lack dots or domain parts.': 'عدم ارسال درخواست‌های DNS بدون نام دامنه به خارج.',
		'Authoritative': 'سرور مرجع (Authoritative)',
		'This is the only DHCP server in the local network.': 'این تنها سرور DHCP در شبکه محلی است.',
		'Resolve these locally': 'تفکیک محلی این دامنه‌ها',
		'Local domain': 'دامنه محلی',
		'Local domain suffix appended to DHCP names and hosts file entries.': 'پسوند دامنه محلی برای نام دستگاه‌های DHCP و فایل hosts.',
		'Expand hosts': 'تکمیل خودکار نام میزبان‌ها',
		'Log queries': 'ثبت درخواست‌های DNS',
		'Write received DNS queries to syslog.': 'ثبت درخواست‌های DNS دریافتی در گزارش سیستم.',
		'DNS Forwards': 'فورواردهای DNS',
		'Forward specific domain queries to specific upstream servers.': 'ارسال درخواست دامنه‌های مشخص به سرورهای DNS خاص.',
		'Addresses': 'نشانی‌ها',
		'Rebind protection': 'محافظت در برابر Rebind',
		'Allow localhost': 'اجازه به localhost',
		'Domain whitelist': 'فهرست سفید دامنه‌ها',
		'Local service only': 'فقط سرویس محلی',
		'Non-wildcard': 'شنود غیراختصاصی (Non-wildcard)',
		'Listen interfaces': 'رابط‌های شنود',
		'Exclude interfaces': 'رابط‌های مستثنی',
		'Lease file': 'فایل اجاره‌ها (Leases)',
		'Ignore resolv file': 'نادیده گرفتن فایل resolv',
		'Resolv file': 'فایل Resolv',
		'Strict order': 'ترتیب اکید',
		'Additional hosts files': 'فایل‌های hosts اضافی',
		'Suppress logging': 'کاهش ثبت گزارش‌ها',
		'Allocate IPs sequentially': 'تخصیص ترتیبی IPها',
		'Filter private': 'فیلتر آدرس‌های خصوصی',
		'Filter IPv6 AAAA records': 'فیلتر رکوردهای IPv6 (AAAA)',
		'Filter IPv4 A records': 'فیلتر رکوردهای IPv4 (A)',
		'No negative cache': 'بدون کش منفی',
		'All servers': 'همه سرورها',
		'DNS server port': 'پورت سرور DNS',
		'DNS query port': 'پورت استعلام DNS',
		'Max. DHCP leases': 'حداکثر اجاره‌های DHCP',
		'Max. EDNS0 packet size': 'حداکثر اندازه بسته EDNS0',
		'Max. concurrent queries': 'حداکثر درخواست‌های هم‌زمان',
		'Size of DNS query cache': 'اندازه کش استعلام DNS',
		'Enable TFTP server': 'فعال‌سازی سرور TFTP',
		'TFTP server root': 'پوشه ریشه سرور TFTP',
		'Network boot image': 'تصویر بوت شبکه',
		'IP address': 'نشانی IP',
		'Static leases are used to assign fixed IP addresses and symbolic hostnames to DHCP clients. They are also required for non-dynamic interface configurations where only hosts with a corresponding lease are served.': 'اجاره‌های ثابت برای اختصاص IP ثابت و نام میزبان به دستگاه‌های شبکه کاربرد دارند.',
		'Hostnames are used to bind a domain name to an IP address. This setting is redundant for hostnames already configured with static leases, but it can be useful to rebind an FQDN.': 'نام میزبان‌ها برای نگاشت یک دامنه به آدرس IP استفاده می‌شوند.',
		'Edit static lease': 'ویرایش اجاره ثابت',
		'MAC address(es)': 'نشانی(های) MAC',
		'Ignore': 'نادیده گرفتن',
		'Tag': 'برچسب (Tag)',
		'Match Tag': 'تطبیق برچسب',
		'Broadcast': 'پخش سراسری (Broadcast)',
		'Forward/reverse DNS': 'DNS مستقیم و معکوس',
		'VLANs': 'شبکه‌های VLAN',
		'Add VLAN': 'افزودن VLAN',
		'Enable VLAN functionality': 'فعال‌سازی قابلیت VLAN',
		'Enable learning and aging': 'فعال‌سازی یادگیری MAC',
		'Enable Jumbo Frame passthrough': 'فعال‌سازی عبور فریم‌های Jumbo',
		'Port status': 'وضعیت پورت‌ها',
		'no link': 'بدون اتصال',
		'full-duplex': 'دوطرفه کامل',
		'half-duplex': 'دوطرفه نیمی',
		'untagged': 'بدون تگ',
		'tagged': 'تگ‌دار',
		'Routing defines over which interface and gateway a certain host or network can be reached.': 'مسیریابی مشخص می‌کند هر میزبان یا شبکه از طریق کدام رابط و دروازه در دسترس باشد.',
		'Static IPv4 Routes': 'مسیرهای ایستا IPv4',
		'Static IPv6 Routes': 'مسیرهای ایستا IPv6',
		'IPv4 Rules': 'قوانین IPv4',
		'IPv6 Rules': 'قوانین IPv6',
		'Route type': 'نوع مسیر',
		'Rule type': 'نوع قانون',
		'Target': 'هدف',
		'Network address': 'نشانی شبکه',
		'Metric': 'متریک',
		'Table': 'جدول',
		'Source': 'مبدأ',
		'Destination': 'مقصد',
		'On-link': 'روی لینک (On-link)',
		'Priority': 'اولویت',
		'Incoming interface': 'رابط ورودی',
		'Outgoing interface': 'رابط خروجی',
		'Firewall mark': 'نشانگر فایروال',
		'Firewall Mark': 'نشانگر فایروال',
		'Invert match': 'معکوس کردن تطبیق',

		/* Network -> Firewall */
		'Firewall - Zone Settings': 'فایروال — تنظیمات ناحیه‌ها',
		'The firewall creates zones over your network interfaces to control network traffic flow.': 'فایروال با ایجاد ناحیه‌ها روی رابط‌های شبکه، جریان ترافیک را کنترل می‌کند.',
		'Enable SYN-flood protection': 'فعال‌سازی محافظت در برابر SYN-flood',
		'Drop invalid packets': 'مسدود کردن بسته‌های نامعتبر',
		'Input': 'ورودی',
		'Output': 'خروجی',
		'Forward': 'عبوری (Forward)',
		'Routing/NAT Offloading': 'شتاب‌دهی مسیریابی و NAT (Offloading)',
		'Experimental feature. Not fully compatible with QoS/SQM.': 'ویژگی آزمایشی؛ ممکن است با QoS/SQM کاملاً سازگار نباشد.',
		'Software flow offloading': 'شتاب‌دهی نرم‌افزاری جریان',
		'Software based offloading for routing/NAT': 'شتاب‌دهی نرم‌افزاری برای مسیریابی و NAT',
		'Hardware flow offloading': 'شتاب‌دهی سخت‌افزاری جریان',
		'Requires hardware NAT support.': 'نیازمند پشتیبانی سخت‌افزاری NAT.',
		'Zones': 'ناحیه‌ها',
		'Zone ⇒ Forwardings': 'ناحیه ⇐ هدایت‌ها',
		'Masquerading': 'ماسک‌کردن (NAT)',
		'MSS clamping': 'تنظیم خودکار MSS',
		'Conntrack Settings': 'تنظیمات Conntrack',
		'Extra iptables arguments': 'آرگومان‌های اضافی iptables',
		'Covered networks': 'شبکه‌های تحت پوشش',
		'Covered devices': 'دستگاه‌های تحت پوشش',
		'Covered subnets': 'زیرشبکه‌های تحت پوشش',
		'IPv6 Masquerading': 'ماسک‌کردن IPv6',
		'Restrict to address family': 'محدود به خانواده آدرس',
		'IPv4 and IPv6': 'IPv4 و IPv6',
		'IPv4 only': 'فقط IPv4',
		'IPv6 only': 'فقط IPv6',
		'Enable logging on this zone': 'فعال‌سازی ثبت گزارش برای این ناحیه',
		'Limit log messages': 'محدودیت پیام‌های گزارش',
		'Unnamed zone': 'ناحیه بدون نام',
		'Firewall - Port Forwards': 'فایروال — هدایت پورت‌ها',
		'Port forwarding allows remote computers on the Internet to connect to a specific computer or service within the private LAN.': 'هدایت پورت به رایانه‌های خارج از شبکه اجازه می‌دهد به یک دستگاه یا سرویس خاص در شبکه داخلی متصل شوند.',
		'Unnamed forward': 'هدایت بدون نام',
		'Match': 'تطبیق',
		'Source MAC address': 'نشانی MAC مبدأ',
		'Source IP address': 'نشانی IP مبدأ',
		'Source port': 'پورت مبدأ',
		'External IP address': 'نشانی IP خارجی',
		'External port': 'پورت خارجی',
		'External Port': 'پورت خارجی',
		'Internal IP address': 'نشانی IP داخلی',
		'Internal port': 'پورت داخلی',
		'Enable NAT Loopback': 'فعال‌سازی NAT Loopback',
		'Extra arguments': 'آرگومان‌های اضافی',
		'Firewall - Traffic Rules': 'فایروال — قوانین ترافیک',
		'Traffic rules define policies for packets traveling between different zones, for example to reject traffic between certain hosts or to open WAN ports on the router.': 'قوانین ترافیک سیاست عبور بسته‌ها بین ناحیه‌های مختلف را مشخص می‌کنند (مثلاً باز کردن پورت یا مسدودسازی میزبان‌ها).',
		'Unnamed rule': 'قانون بدون نام',
		'Time Restrictions': 'محدودیت‌های زمانی',
		'Source address': 'نشانی مبدأ',
		'Destination address': 'نشانی مقصد',
		'Destination port': 'پورت مقصد',
		'Match device': 'تطبیق دستگاه',
		'Inbound device': 'دستگاه ورودی',
		'Outbound device': 'دستگاه خروجی',
		'Device name': 'نام دستگاه',
		'Match ICMP type': 'تطبیق نوع ICMP',
		'any/all': 'همه',
		'Week Days': 'روزهای هفته',
		'Any day': 'هر روز',
		'Sunday': 'یکشنبه',
		'Monday': 'دوشنبه',
		'Tuesday': 'سه‌شنبه',
		'Wednesday': 'چهارشنبه',
		'Thursday': 'پنجشنبه',
		'Friday': 'جمعه',
		'Saturday': 'شنبه',
		'Month Days': 'روزهای ماه',
		'Start Time (hh:mm:ss)': 'زمان شروع (hh:mm:ss)',
		'Stop Time (hh:mm:ss)': 'زمان پایان (hh:mm:ss)',
		'Start Date (yyyy-mm-dd)': 'تاریخ شروع (yyyy-mm-dd)',
		'Stop Date (yyyy-mm-dd)': 'تاریخ پایان (yyyy-mm-dd)',
		'Time in UTC': 'زمان به وقت UTC',
		'Firewall - NAT Rules': 'فایروال — قوانین NAT',
		'NAT rules allow fine grained control over the source IP to use for outbound or forwarded traffic.': 'قوانین NAT کنترل دقیق روی نشانی IP مبدأ برای ترافیک خروجی یا عبوری فراهم می‌کنند.',
		'Unnamed NAT': 'قانون NAT بدون نام',
		'Rewrite IP address': 'بازنویسی نشانی IP',
		'Rewrite port': 'بازنویسی پورت',
		'Firewall - IP sets': 'فایروال — مجموعه‌های IP',
		'Firewall - Custom Rules': 'فایروال — قوانین سفارشی',
		'Unnamed set': 'مجموعه بدون نام',
		'Comment': 'توضیح',
		'Family': 'خانواده',
		'Max Entries': 'حداکثر ورودی‌ها',
		'Timeout': 'مهلت زمانی',
		'Counters': 'شمارنده‌ها',
		'Your device runs firewall4.': 'دستگاه شما از firewall4 استفاده می‌کند.',
		'Your device does not run firewall4.': 'دستگاه شما از firewall4 استفاده نمی‌کند.',

		/* Status -> Routes, Firewall/nftables, Processes, Logs, Realtime, Temperature, Channel Analysis, WireGuard */
		'Realtime Load': 'بار پردازنده زنده',
		'Realtime Traffic': 'ترافیک زنده',
		'Realtime Wireless': 'وایرلس زنده',
		'Realtime Connections': 'اتصالات زنده',
		'Traffic': 'ترافیک',
		'Connections': 'اتصالات',
		'1 Minute Load': 'بار ۱ دقیقه',
		'5 Minute Load': 'بار ۵ دقیقه',
		'15 Minute Load': 'بار ۱۵ دقیقه',
		'Inbound': 'ورودی (دانلود)',
		'Outbound': 'خروجی (آپلود)',
		'Phy Rate': 'نرخ فیزیکی',
		'Average': 'میانگین',
		'Minimum': 'کمینه',
		'Peak': 'بیشینه',
		'Current': 'فعلی',
		'Transfer': 'حجم انتقالی',
		'Disable DNS lookups': 'غیرفعال‌سازی استعلام DNS',
		'Enable DNS lookups': 'فعال‌سازی استعلام DNS',
		'Other': 'سایر',
		'Active IPv4-Routes': 'مسیرهای فعال IPv4',
		'Active IPv6-Routes': 'مسیرهای فعال IPv6',
		'Active IPv4 Routes': 'مسیرهای فعال IPv4',
		'Active IPv6 Routes': 'مسیرهای فعال IPv6',
		'Active IPv4 Rules': 'قوانین فعال IPv4',
		'Active IPv6 Rules': 'قوانین فعال IPv6',
		'IPv4 Routing': 'مسیریابی IPv4',
		'IPv6 Routing': 'مسیریابی IPv6',
		'IPv4 Neighbours': 'همسایه‌های IPv4 (ARP)',
		'IPv6 Neighbours': 'همسایه‌های IPv6 (NDP)',
		'ARP': 'جدول ARP',
		'Rule': 'قانون',
		'The following rules are currently active on this system.': 'قوانین زیر هم‌اکنون روی سیستم فعال هستند.',
		'Firewall Status': 'وضعیت فایروال',
		'IPv4 Firewall': 'فایروال IPv4',
		'IPv6 Firewall': 'فایروال IPv6',
		'Reset Counters': 'صفر کردن شمارنده‌ها',
		'Restart Firewall': 'راه‌اندازی مجدد فایروال',
		'Human-readable counters': 'شمارنده‌های خوانا',
		'Show raw counters': 'نمایش شمارنده‌های خام',
		'Show empty chains': 'نمایش زنجیره‌های خالی',
		'Hide empty chains': 'پنهان کردن زنجیره‌های خالی',
		'Chain': 'زنجیره',
		'Policy': 'سیاست',
		'Packets': 'بسته‌ها',
		'References': 'ارجاعات',
		'Prot.': 'پروتکل',
		'Options': 'گزینه‌ها',
		'No rules in this chain.': 'قانونی در این زنجیره وجود ندارد.',
		'No rules in this chain': 'قانونی در این زنجیره وجود ندارد',
		'Rule matches': 'شرایط تطبیق',
		'Rule actions': 'عملیات قانون',
		'Any packet': 'هر بسته',
		'Accept packet': 'پذیرش بسته',
		'Drop packet': 'مسدود کردن بسته',
		'Do not track': 'بدون رهگیری',
		'Legacy rules detected': 'قوانین قدیمی iptables شناسایی شد',
		'Open iptables rules overview…': 'مشاهده نمای کلی iptables…',
		'No nftables ruleset loaded.': 'هیچ مجموعه قانونی در nftables بارگذاری نشده است.',
		'Live CPU utilization and physical RAM (RSS) per running process. Click any column header to sort.': 'مصرف زنده پردازنده و رم فیزیکی (RSS) برای هر پردازش در حال اجرا. برای مرتب‌سازی روی عنوان ستون کلیک کنید.',
		'Filter by PID, owner, or command...': 'فیلتر بر اساس PID، مالک یا دستور…',
		'Process type filter': 'فیلتر نوع پردازش',
		'User': 'کاربر',
		'Kernel': 'کرنل',
		'kernel': 'کرنل',
		'Owner': 'مالک',
		'Memory (RSS)': 'حافظه (RSS)',
		'Hang Up': 'بازخوانی (HUP)',
		'Terminate': 'خاتمه (TERM)',
		'Kill': 'بستن اجباری (KILL)',
		'No matching processes.': 'هیچ پردازش مطابقی یافت نشد.',
		'Scroll to tail': 'رفتن به انتها',
		'Scroll to head': 'رفتن به ابتدا',
		'Unable to load log data:': 'بارگذاری گزارش ناموفق بود:',
		'Refresh Channels': 'بروزرسانی کانال‌ها',
		'Channel Width': 'پهنای کانال',
		'Detected wireless networks': 'شبکه‌های بی‌سیم شناسایی‌شده',
		'Scanning wireless spectrum…': 'در حال اسکن طیف بی‌سیم…',
		'Probing wireless radios & scanning RF spectrum…': 'در حال بررسی رادیوها و اسکن طیف فرکانسی…',
		'Reading 2.4 GHz (ra0) and 5 GHz (rai0) channel maps and neighboring access points.': 'خواندن نقشه کانال‌های ۲.۴ گیگاهرتز (ra0) و ۵ گیگاهرتز (rai0) و اکسس‌پوینت‌های همسایه.',
		'No neighboring access points detected on this band.': 'هیچ اکسس‌پوینت همسایه‌ای در این باند شناسایی نشد.',
		'Listening for neighboring access points — click Refresh Channels to re-scan': 'در حال شنود اکسس‌پوینت‌های همسایه — برای اسکن مجدد روی «بروزرسانی کانال‌ها» کلیک کنید',
		'No active wireless radios reported a channel list.': 'هیچ رادیوی بی‌سیم فعالی فهرست کانال گزارش نکرد.',
		'WireGuard Status': 'وضعیت WireGuard',
		'No WireGuard interfaces configured.': 'هیچ رابط WireGuard پیکربندی نشده است.',
		'Instance Details': 'جزئیات نمونه',
		'Public Key': 'کلید عمومی',
		'Listen Port': 'پورت شنود',
		'Peer Details': 'جزئیات همتا (Peer)',
		'Peer': 'همتا (Peer)',
		'Endpoint': 'نقطه پایانی (Endpoint)',
		'Allowed IPs': 'IPهای مجاز',
		'Received Data': 'داده دریافتی',
		'Transmitted Data': 'داده ارسالی',
		'Data Received': 'داده دریافتی',
		'Data Transmitted': 'داده ارسالی',
		'Latest Handshake': 'آخرین اتصال (Handshake)',
		'Keep-Alive': 'حفظ اتصال',
		'Never': 'هرگز',
		'over a day ago': 'بیش از یک روز پیش',
		'No peers connected': 'همتایی متصل نیست',
		'Untitled peer': 'همتای بدون نام',
		'Temperature Realtime': 'دمای زنده حسگرها',
		'Select a sensor to view a clean temperature history. The chart keeps a rolling local buffer, while peak values come from the current rpcd session on the router.': 'یک حسگر را برای مشاهده تاریخچه دما انتخاب کنید. نمودار بافر محلی را نگه می‌دارد و بیشینه دما از نشست فعلی روتر خوانده می‌شود.',
		'Temperature history': 'تاریخچه دما',
		'Temperature history chart': 'نمودار تاریخچه دما',
		'Temperature thresholds': 'آستانه‌های هشدار دما',
		'Controls when sensor readings change status. Values must satisfy Warm < Hot < Critical.': 'آستانه تغییر وضعیت دما را تعیین می‌کند. مقادیر باید شرط گرم < داغ < بحرانی را رعایت کنند.',
		'Sensor statistics': 'آمار حسگرها',
		'Sensor': 'حسگر',
		'All sensors': 'همه حسگرها',
		'Sensors online': 'حسگرهای فعال',
		'Current maximum': 'بیشینه فعلی',
		'Average now': 'میانگین فعلی',
		'Sensors above warm': 'حسگرهای بالاتر از گرم',
		'Current reading': 'دمای فعلی',
		'Window average': 'میانگین بازه',
		'Window minimum': 'کمینه بازه',
		'Router peak': 'بیشینه روتر',
		'Window': 'بازه',
		'Warm': 'گرم',
		'Hot': 'داغ',
		'Now': 'اکنون',
		'No temperature sensors found': 'حسگر دمایی یافت نشد',
		'Temperature thresholds saved.': 'آستانه‌های دما ذخیره شد.',
		'Saving temperature thresholds…': 'در حال ذخیره آستانه‌های دما…',
		'Defaults restored. Click Save to apply.': 'مقادیر پیش‌فرض بازنشانی شد. برای اعمال روی «ذخیره» کلیک کنید.',
		'Received bytes': 'بایت‌های دریافتی',
		'Received packets': 'بسته‌های دریافتی',
		'Received multicast': 'چندپخشی دریافتی',
		'Receive errors': 'خطاهای دریافت',
		'Receive dropped': 'بسته‌های افتاده دریافت',
		'Transmitted bytes': 'بایت‌های ارسالی',
		'Transmitted packets': 'بسته‌های ارسالی',
		'Transmit errors': 'خطاهای ارسال',
		'Transmit dropped': 'بسته‌های افتاده ارسال',
		'Collisions seen': 'برخوردهای مشاهده‌شده',
		'Port is not part of any network': 'پورت عضو هیچ شبکه‌ای نیست',
		'Prefix Delegated': 'پیشوند واگذارشده',
		'Expires': 'انقضا',
		'Quality': 'کیفیت',
		'WPS status': 'وضعیت WPS',
		'Start WPS': 'شروع WPS',
		'Stop WPS': 'توقف WPS',
		'Add to Whitelist': 'افزودن به فهرست سفید',
		'Add to Blacklist': 'افزودن به فهرست سیاه',
		'Client Address': 'نشانی دستگاه',
		'Client Port': 'پورت دستگاه',
		'Stopped': 'متوقف',
		'Starting': 'در حال شروع',
		'Processing lists': 'در حال پردازش فهرست‌ها',
		'Restarting': 'در حال راه‌اندازی مجدد',
		'Force Reloading': 'بارگذاری اجباری مجدد',
		'Downloading lists': 'در حال دانلود فهرست‌ها',
		'Fail': 'ناموفق',
		'Cache file': 'فایل کش',

		/* Services & Statistics -> AdBlock Fast, nlbwmon, UPnP, WoL, Watchcat, ttyd, OpenVPN, Statistics */
		'AdBlock-Fast - Configuration': 'مسدودساز تبلیغات — پیکربندی',
		'Basic Configuration': 'پیکربندی پایه',
		'Advanced Configuration': 'پیکربندی پیشرفته',
		'Force Router DNS': 'اجبار استفاده از DNS روتر',
		'Forces Router DNS use on local devices, also known as DNS Hijacking.': 'دستگاه‌های شبکه محلی را ملزم به استفاده از DNS روتر می‌کند.',
		'Let local devices use their own DNS servers if set': 'اجازه استفاده دستگاه‌ها از DNS دلخواه خود',
		'Force Router DNS server to all local devices': 'اعمال اجباری DNS روتر روی همه دستگاه‌ها',
		'Output Verbosity Setting': 'سطح جزئیات گزارش خروجی',
		'Suppress output': 'خروجی حداقلی',
		'Some output': 'خروجی معمولی',
		'Verbose output': 'خروجی کامل',
		'IPv6 Support': 'پشتیبانی IPv6',
		'Add IPv6 entries to block-list.': 'افزودن ورودی‌های IPv6 به فهرست مسدودسازی.',
		'Do not add IPv6 entries': 'عدم افزودن ورودی‌های IPv6',
		'Add IPv6 entries': 'افزودن ورودی‌های IPv6',
		'Download time-out (in seconds)': 'مهلت زمانی دانلود (ثانیه)',
		'Simultaneous processing': 'پردازش هم‌زمان',
		'Store compressed cache file on router': 'ذخیره فایل کش فشرده روی روتر',
		'Enable Debugging': 'فعال‌سازی اشکال‌زدایی',
		'Disable Debugging': 'غیرفعال‌سازی اشکال‌زدایی',
		'AdBlock-Fast - Allowed and Blocked Domains': 'مسدودساز تبلیغات — دامنه‌های مجاز و مسدود',
		'Allowed Domains': 'دامنه‌های مجاز',
		'Individual domains to be allowed.': 'دامنه‌هایی که همیشه مجاز هستند.',
		'Individual domains to be blocked.': 'دامنه‌هایی که همیشه مسدود می‌شوند.',
		'AdBlock-Fast - Allowed and Blocked Lists URLs': 'مسدودساز تبلیغات — نشانی فهرست‌های مجاز و مسدود',
		'Allow': 'مجاز',
		'Block': 'مسدود',
		'Name/URL': 'نام / نشانی',
		'Netlink Bandwidth Monitor': 'پایشگر پهنای باند Netlink',
		'Netlink Bandwidth Monitor - Configuration': 'پایشگر پهنای باند — پیکربندی',
		'Netlink Bandwidth Monitor - Backup / Restore': 'پایشگر پهنای باند — پشتیبان و بازیابی',
		'The Netlink Bandwidth Monitor (nlbwmon) is a lightweight, efficient traffic accounting program keeping track of bandwidth usage per host and protocol.': 'پایشگر پهنای باند Netlink (nlbwmon) یک ابزار سبک و دقیق برای ثبت مصرف ترافیک هر دستگاه و پروتکل است.',
		'Traffic Distribution': 'توزیع ترافیک',
		'Traffic / Host': 'ترافیک بر اساس دستگاه',
		'Connections / Host': 'اتصالات بر اساس دستگاه',
		'Select accounting period': 'انتخاب دوره محاسبه',
		'No data recorded yet.': 'هنوز داده‌ای ثبت نشده است.',
		'no traffic': 'بدون ترافیک',
		'Download (Bytes)': 'دانلود (بایت)',
		'Download (Packets)': 'دانلود (بسته)',
		'Upload (Bytes)': 'آپلود (بایت)',
		'Upload (Packets)': 'آپلود (بسته)',
		'Down. (Bytes)': 'دانلود (بایت)',
		'Down. (Pkts.)': 'دانلود (بسته)',
		'Up. (Bytes)': 'آپلود (بایت)',
		'Up. (Pkts.)': 'آپلود (بسته)',
		'Conn.': 'اتصالات',
		'Force reload…': 'بارگذاری مجدد…',
		'Application Protocols': 'پروتکل‌های کاربردی',
		'Download / Application': 'دانلود بر اساس برنامه',
		'Upload / Application': 'آپلود بر اساس برنامه',
		'Application': 'برنامه',
		'IPv4 vs. IPv6': 'مقایسه IPv4 و IPv6',
		'Dualstack enabled hosts': 'دستگاه‌های دوپشته (IPv4+IPv6)',
		'Export': 'خروجی گرفتن',
		'Grouped by MAC (CSV)': 'گروه‌بندی با MAC (CSV)',
		'Grouped by IP (CSV)': 'گروه‌بندی با IP (CSV)',
		'Grouped by protocol (CSV)': 'گروه‌بندی با پروتکل (CSV)',
		'Dump (JSON)': 'خروجی کامل (JSON)',
		'Protocol Mapping': 'نگاشت پروتکل‌ها',
		'Accounting period': 'دوره محاسبه',
		'Day of month': 'روز ماه',
		'Fixed interval': 'بازه ثابت',
		'Due date': 'روز شروع دوره',
		'Start date': 'تاریخ شروع',
		'Local interfaces': 'رابط‌های محلی',
		'Local subnets': 'زیرشبکه‌های محلی',
		'Maximum entries': 'حداکثر ورودی‌ها',
		'Preallocate database': 'تخصیص اولیه پایگاه داده',
		'Compress database': 'فشرده‌سازی پایگاه داده',
		'Stored periods': 'دوره‌های ذخیره‌شده',
		'Commit interval': 'فاصله ثبت روی حافظه',
		'Refresh interval': 'فاصله بروزرسانی',
		'Database directory': 'پوشه پایگاه داده',
		'Restore Database Backup': 'بازیابی پشتیبان پایگاه داده',
		'Download Database Backup': 'دانلود پشتیبان پایگاه داده',
		'Generate Backup': 'ساخت پشتیبان',
		'Restore complete': 'بازیابی کامل شد',
		'Universal Plug & Play': 'اتصال خودکار پورت (UPnP)',
		'UPnP allows clients in the local network to automatically configure the router.': 'سرویس UPnP به دستگاه‌های شبکه محلی اجازه می‌دهد به صورت خودکار پورت‌های روتر را باز کنند.',
		'MiniUPnP settings': 'تنظیمات MiniUPnP',
		'Start UPnP and NAT-PMP service': 'شروع سرویس UPnP و NAT-PMP',
		'Enable UPnP functionality': 'فعال‌سازی قابلیت UPnP',
		'Enable NAT-PMP functionality': 'فعال‌سازی قابلیت NAT-PMP',
		'Enable secure mode': 'فعال‌سازی حالت امن',
		'Allow adding forwards only to requesting ip addresses': 'اجازه افزودن هدایت پورت فقط برای آدرس IP درخواست‌کننده',
		'Enable IGDv1 mode': 'فعال‌سازی حالت IGDv1',
		'Enable additional logging': 'فعال‌سازی ثبت گزارش اضافی',
		'Downlink': 'سرعت دانلود',
		'Uplink': 'سرعت آپلود',
		'Report system instead of daemon uptime': 'گزارش مدت فعالیت سیستم به‌جای سرویس',
		'Device UUID': 'شناسه UUID دستگاه',
		'Announced serial number': 'شماره سریال اعلامی',
		'Announced model number': 'شماره مدل اعلامی',
		'Notify interval': 'فاصله اطلاع‌رسانی',
		'Clean rules threshold': 'آستانه پاک‌سازی قوانین',
		'Clean rules interval': 'فاصله پاک‌سازی قوانین',
		'Presentation URL': 'نشانی معرفی',
		'UPnP lease file': 'فایل اجاره‌های UPnP',
		'Use STUN': 'استفاده از STUN',
		'STUN Host': 'میزبان STUN',
		'STUN Port': 'پورت STUN',
		'MiniUPnP ACLs': 'فهرست دسترسی MiniUPnP (ACL)',
		'ACLs specify which external ports may be redirected to which internal addresses and ports': 'فهرست دسترسی مشخص می‌کند کدام پورت‌های خارجی به کدام آدرس‌ها و پورت‌های داخلی هدایت شوند',
		'External ports': 'پورت‌های خارجی',
		'Internal addresses': 'نشانی‌های داخلی',
		'Internal ports': 'پورت‌های داخلی',
		'Deny': 'مسدود کردن',
		'Wake on LAN is a mechanism to remotely boot computers in the local network.': 'بیدارباش شبکه (WoL) امکان روشن کردن رایانه‌های شبکه محلی را از راه دور فراهم می‌کند.',
		'WoL program': 'برنامه WoL',
		'Network interface': 'رابط شبکه',
		'Network interface to use': 'رابط شبکه مورد استفاده',
		'Specifies the interface the WoL packet is sent on': 'رابطی که بسته بیدارباش از آن ارسال می‌شود',
		'Host to wake up': 'دستگاه هدف برای بیدارباش',
		'Choose the host to wake up or enter a custom MAC address to use': 'دستگاه مورد نظر را انتخاب کنید یا نشانی MAC دلخواه وارد نمایید',
		'Send to broadcast address': 'ارسال به نشانی پخش سراسری',
		'Wake up host': 'بیدار کردن دستگاه',
		'Waking host': 'در حال بیدار کردن دستگاه',
		'Starting WoL utility…': 'در حال اجرای ابزار WoL…',
		'Waking host failed:': 'بیدار کردن دستگاه ناموفق بود:',
		'No target host specified!': 'دستگاه هدفی انتخاب نشده است!',
		'These rules will govern how this device reacts to network events.': 'این قوانین واکنش دستگاه در برابر قطعی یا رویدادهای شبکه را مشخص می‌کنند.',
		'Ping Reboot': 'راه‌اندازی مجدد با پینگ',
		'Periodic Reboot': 'راه‌اندازی مجدد دوره‌ای',
		'Restart Interface': 'راه‌اندازی مجدد رابط',
		'Run Script': 'اجرای اسکریپت',
		'Script to run': 'اسکریپت اجرایی',
		'Period': 'دوره زمانی',
		'Host To Check': 'میزبان جهت بررسی',
		'Address family for pinging the host': 'خانواده آدرس برای پینگ میزبان',
		'Check Interval': 'فاصله بررسی',
		'Ping Packet Size': 'اندازه بسته پینگ',
		'Force Reboot Delay': 'تاخیر راه‌اندازی مجدد اجباری',
		'Unlock Modem Bands': 'آزادسازی باندهای مودم',
		'ttyd Instance': 'نمونه ترمینال ttyd',
		'UNIX socket': 'سوکت یونیکس',
		'UNIX socket path': 'مسیر سوکت یونیکس',
		'Credential': 'اطلاعات ورود',
		'User ID': 'شناسه کاربر',
		'Group ID': 'شناسه گروه',
		'Allow URL args': 'اجازه آرگومان در URL',
		'Read-only': 'فقط خواندنی',
		'Client option': 'گزینه کلاینت',
		'Terminal type': 'نوع ترمینال',
		'Check origin': 'بررسی مبدأ (Origin)',
		'Max clients': 'حداکثر کاربران هم‌زمان',
		'Once': 'یک‌بار اجرا',
		'Index': 'صفحه اصلی',
		'Enable IPv6 support': 'فعال‌سازی پشتیبانی IPv6',
		'Enable SSL': 'فعال‌سازی SSL',
		'SSL cert': 'گواهی SSL',
		'SSL key': 'کلید SSL',
		'SSL ca': 'مرجع گواهی SSL',
		'URL override': 'بازنویسی نشانی URL',
		'OpenVPN instances': 'نمونه‌های OpenVPN',
		'Below is a list of configured OpenVPN instances and their current state': 'فهرست نمونه‌های پیکربندی‌شده OpenVPN و وضعیت فعلی آن‌ها',
		'Started': 'در حال اجرا',
		'Start/Stop': 'شروع / توقف',
		'Please edit this file directly in a terminal session.': 'لطفاً این فایل را مستقیماً در محیط ترمینال ویرایش کنید.',
		'Collectd Settings': 'تنظیمات Collectd',
		'Base Directory': 'پوشه پایه',
		'Directory for sub-configurations': 'پوشه زیرپیکربندی‌ها',
		'Directory for collectd plugins': 'پوشه افزونه‌های collectd',
		'Used PID file': 'فایل PID',
		'Datasets definition file': 'فایل تعریف مجموعه‌داده‌ها',
		'Data collection interval': 'فاصله جمع‌آوری داده',
		'Seconds': 'ثانیه',
		'Number of threads for data collection': 'تعداد رشته‌های جمع‌آوری داده',
		'Try to look up fully qualified hostname': 'تلاش برای استعلام نام کامل میزبان',
		'General plugins': 'افزونه‌های عمومی',
		'Network plugins': 'افزونه‌های شبکه',
		'Output plugins': 'افزونه‌های خروجی',
		'Plugin is disabled': 'افزونه غیرفعال است',
		'No RRD data found': 'داده RRD یافت نشد',
		'There is no RRD data available yet to render graphs.': 'هنوز داده RRD برای ترسیم نمودار ثبت نشده است.',
		'Set up collectd': 'پیکربندی collectd',
		'Auto-refresh': 'بروزرسانی خودکار',
		'Every 5 seconds': 'هر ۵ ثانیه',
		'Every 30 seconds': 'هر ۳۰ ثانیه',
		'Every minute': 'هر ۱ دقیقه',

		/* PassWall 2 — Tabs, Status Cards, Basic Settings, Shunt, DNS, Log, Socks, Backup & FAQ */
		'Basic Settings': 'تنظیمات پایه',
		'Node List': 'فهرست سرورها',
		'Node Subscribe': 'اشتراک سرورها',
		'Other Settings': 'سایر تنظیمات',
		'Load Balancing': 'توزیع بار',
		'App Update': 'بروزرسانی هسته‌ها',
		'Rule Manage': 'مدیریت قوانین',
		'Geo View': 'بررسی GeoIP/Geosite',
		'Access control': 'کنترل دسترسی',
		'Runtime Logs': 'گزارش‌های اجرا',
		'Server-Side': 'بخش سرور',
		'Core': 'هسته',
		'RUNNING': 'در حال اجرا',
		'NOT RUNNING': 'متوقف',
		'Google Connection': 'اتصال گوگل',
		'GitHub Connection': 'اتصال گیت‌هاب',
		'Baidu Connection': 'اتصال بایدو',
		'Touch Check': 'بررسی اتصال',
		'Check...': 'در حال بررسی…',
		'Working...': 'در حال کار…',
		'Problem detected!': 'خطا شناسایی شد!',
		'Main': 'اصلی',
		'Shunt Rule': 'قوانین تفکیک (Shunt)',
		'FAQ': 'سوالات متداول',
		'Maintain': 'نگهداری و پشتیبان',
		'Main switch': 'کلید اصلی',
		'Node': 'سرور (Node)',
		'Localhost Proxy': 'پروکسی خود روتر (Localhost)',
		'When selected, localhost can transparent proxy.': 'با فعال‌سازی، ترافیک خود روتر نیز از پروکسی شفاف عبور می‌کند.',
		'Client Proxy': 'پروکسی دستگاه‌های شبکه (LAN)',
		'When selected, devices in LAN can transparent proxy. Otherwise, it will not be proxy. But you can still use access control to allow the designated device to proxy.': 'با فعال‌سازی، دستگاه‌های شبکه محلی (LAN) از پروکسی شفاف استفاده می‌کنند. در غیر این صورت می‌توانید از بخش کنترل دسترسی، دستگاه‌های مشخص را تعیین کنید.',
		'Missing components, transparent proxy is unavailable.': 'اجزای مورد نیاز نصب نیستند؛ پروکسی شفاف در دسترس نیست.',
		'Node Socks Listen Port': 'پورت شنود Socks سرور',
		'Node Socks Bind Local': 'محدودیت محلی Socks سرور',
		'Bind Local': 'محدودیت دسترسی محلی',
		'When selected, it can only be accessed localhost.': 'با فعال‌سازی، فقط از خود دستگاه (localhost) قابل دسترسی است.',
		'There are no available nodes, please add or subscribe nodes first.': 'هیچ سروری موجود نیست؛ لطفاً ابتدا سرور اضافه کنید یا اشتراک وارد نمایید.',
		'Direct DNS': 'DNS مستقیم',
		'Direct DNS Protocol': 'پروتکل DNS مستقیم',
		'Remote DNS': 'DNS راه دور',
		'Remote DNS Protocol': 'پروتکل DNS راه دور',
		'Remote DNS DoH': 'DNS راه دور (DoH)',
		'Remote DNS TTL': 'زمان کش DNS راه دور (TTL)',
		'Remote DNS EDNS Client Subnet': 'زیرشبکه کلاینت EDNS برای DNS راه دور',
		'Remote DNS Outbound': 'مسیر خروجی DNS راه دور',
		'DNS Redirect': 'هدایت DNS',
		'Force special DNS server to need proxy devices.': 'اجبار دستگاه‌های نیازمند پروکسی به استفاده از سرور DNS اختصاصی.',
		'Direct Query Strategy': 'استراتژی استعلام مستقیم',
		'Remote Query Strategy': 'استراتژی استعلام راه دور',
		'Domain Override': 'بازنویسی دامنه',
		'Write Log': 'ثبت گزارش',
		'Enable Node Log': 'فعال‌سازی گزارش سرور',
		'Enable Log': 'فعال‌سازی گزارش',
		'Log Level': 'سطح گزارش',
		'Log File': 'فایل گزارش',
		'View Log': 'مشاهده گزارش',
		'Not enabled log': 'ثبت گزارش فعال نیست',
		'Clear logs': 'پاک کردن گزارش‌ها',
		'Logs': 'گزارش‌ها',
		'Socks Config': 'تنظیمات Socks',
		'Socks Node': 'سرور Socks',
		'Current Node': 'سرور فعلی',
		'Port Status': 'وضعیت پورت',
		'Not Set': 'تنظیم نشده',
		'( Not Set )': '( تنظیم نشده )',
		'Search nodes...': 'جستجوی سرورها…',
		'🔍 Search nodes...': 'جستجوی سرورها…',
		'Select all': 'انتخاب همه',
		'DeSelect all': 'لغو انتخاب همه',
		'Back to Overview': 'بازگشت به نمای کلی',
		'Skip': 'رد کردن',
		'Close(Not use)': 'خاموش (عدم استفاده)',
		'Close (Not use)': 'خاموش (عدم استفاده)',
		'Use default node': 'استفاده از سرور پیش‌فرض',
		'Direct Connection': 'اتصال مستقیم',
		'Direct': 'مستقیم',
		'Remote': 'راه دور',
		'Blackhole': 'مسدود (Blackhole)',
		'Blackhole (Block)': 'مسدود (Blackhole)',
		'Proxy': 'پروکسی',
		'No Proxy': 'بدون پروکسی',
		'Use global config': 'استفاده از تنظیمات سراسری',
		'Proxy Use global config': 'پروکسی (تنظیمات سراسری)',
		'Preproxy': 'پیش‌پروکسی',
		'Domain Strategy': 'استراتژی دامنه',
		'Domain matcher': 'تطبیق‌دهنده دامنه',
		'Direct DNS result write to IPSet': 'ثبت نتایج DNS مستقیم در IPSet',
		'Enable GeoIP Data Parsing': 'فعال‌سازی تحلیل داده GeoIP',
		'Shunt Rule Group': 'گروه قوانین تفکیک',
		'Backup and Restore': 'پشتیبان‌گیری و بازیابی',
		'Backup or Restore Client and Server Configurations.': 'پشتیبان‌گیری یا بازیابی تنظیمات کلاینت و سرور.',
		'Note: Restoring configurations across different versions may cause compatibility issues.': 'توجه: بازیابی تنظیمات بین نسخه‌های متفاوت ممکن است باعث ناسازگاری شود.',
		'Create Backup File': 'ساخت فایل پشتیبان',
		'DL Backup': 'دانلود پشتیبان',
		'Restore Backup File': 'بازیابی فایل پشتیبان',
		'RST Backup': 'بازیابی پشتیبان',
		'Restore to default configuration': 'بازگشت به تنظیمات پیش‌فرض',
		'Do Reset': 'بازنشانی پیش‌فرض',
		'UL Restore': 'بارگذاری و بازیابی',
		'CLOSE WIN': 'بستن پنجره',
		'Backup failed!': 'پشتیبان‌گیری ناموفق بود!',
		'DNS related issues:': 'مشکلات مرتبط با DNS:',
		'Hide in main menu:': 'مخفی کردن در منوی اصلی:',
		'Show in main menu:': 'نمایش در منوی اصلی:',
		'Browser access:': 'دسترسی از مرورگر:',

		/* PassWall 2 — Node List, Node Config, Subscribe, Other Settings, Rules, Geo View, ACL, HAProxy, App Update, Server */
		'Node Config': 'پیکربندی سرور',
		'Node Remarks': 'نام / توضیح سرور',
		'Remarks': 'نام / توضیح',
		'Group Name': 'نام گروه',
		'Tcping': 'تست TCP',
		'URL Test': 'تست URL',
		'Test': 'تست',
		'Automatic detection delay': 'سنجش خودکار پینگ',
		'Show server address and port': 'نمایش نشانی و پورت سرور',
		'URL Test Address': 'نشانی تست URL',
		'Add the node via the link': 'افزودن سرور با لینک',
		'Clear all nodes': 'حذف همه سرورها',
		'Delete select nodes': 'حذف سرورهای انتخابی',
		'Reassign Group': 'تغییر گروه',
		'Reassign Node Group': 'تغییر گروه سرورها',
		'To Top': 'انتقال به بالا',
		'Word in remarks': 'جستجو در نام سرور',
		'search...': 'جستجو…',
		'Show all rows': 'نمایش همه ردیف‌ها',
		'Restore the saved order': 'بازگردانی ترتیب ذخیره‌شده',
		'From Share URL': 'وارد کردن از لینک اشتراک',
		'Build Share URL': 'ساخت لینک اشتراک',
		'Generate QRCode': 'تولید کد QR',
		'Export Config File': 'خروجی فایل پیکربندی',
		'Subscribe List': 'فهرست اشتراک‌ها',
		'Subscribe Info': 'اطلاعات اشتراک',
		'Subscribe URL': 'نشانی اشتراک',
		'Subscribe Remark': 'نام اشتراک',
		'Auto Update': 'بروزرسانی خودکار',
		'Auto Update Mode': 'حالت بروزرسانی خودکار',
		'Update Once on Boot': 'بروزرسانی یک‌باره هنگام بوت',
		'Manual Update': 'بروزرسانی دستی',
		'Update All Subscribe': 'بروزرسانی همه اشتراک‌ها',
		'Manual subscription All': 'بروزرسانی دستی همه اشتراک‌ها',
		'Manual subscription': 'بروزرسانی دستی اشتراک',
		'Delete All Subscribe Node': 'حذف همه سرورهای اشتراکی',
		'Delete the subscribed node': 'حذف سرورهای اشتراکی',
		'Filter keyword Mode': 'حالت فیلتر کلیدواژه',
		'Discard List': 'فهرست حذف (نادیده گرفتن)',
		'Keep List': 'فهرست نگهداری',
		'Discard List,But Keep List First': 'حذف فهرست، اولویت با نگهداری',
		'Keep List,But Discard List First': 'نگهداری فهرست، اولویت با حذف',
		'The configured type also applies to the core specified when manually importing nodes.': 'هسته انتخابی برای سرورهایی که به صورت دستی وارد می‌شوند نیز اعمال می‌شود.',
		'When adding a new subscription, please save and apply before manually subscribing. If you only change the subscription URL, you can subscribe manually, and the system will save it automatically.': 'هنگام افزودن اشتراک جدید، ابتدا «ذخیره و اعمال» را بزنید و سپس بروزرسانی دستی انجام دهید.',
		'Node num': 'تعداد سرور',
		'Domain DNS Resolve': 'تفکیک DNS دامنه',
		'IPv4 Only': 'فقط IPv4',
		'IPv6 Only': 'فقط IPv6',
		'Loop Mode': 'حالت دوره‌ای',
		'Every day': 'هر روز',
		'Every Monday': 'هر دوشنبه',
		'Every Tuesday': 'هر سه‌شنبه',
		'Every Wednesday': 'هر چهارشنبه',
		'Every Thursday': 'هر پنجشنبه',
		'Every Friday': 'هر جمعه',
		'Every Saturday': 'هر شنبه',
		'Every Sunday': 'هر یکشنبه',
		'Update Time': 'ساعت بروزرسانی',
		'Update Interval(hour)': 'فاصله بروزرسانی (ساعت)',
		'Subscribe URL Access Method': 'روش دریافت لینک اشتراک',
		'Chain Proxy': 'پروکسی زنجیره‌ای',
		'Preproxy Node': 'سرور پیش‌پروکسی',
		'Landing Node': 'سرور خروجی (Landing)',
		'Outbound Interface': 'رابط خروجی',
		'Send HWID': 'ارسال شناسه سخت‌افزاری (HWID)',
		'Delay Settings': 'تنظیمات تاخیر',
		'Open and close Daemon': 'مدیریت سرویس پس‌زمینه',
		'Delay Start': 'تاخیر در شروع',
		'Forwarding Settings': 'تنظیمات هدایت ترافیک',
		'Only Web': 'فقط پورت‌های وب',
		'Prefer firewall tools': 'ابزار فایروال ترجیحی',
		'TCP Proxy Way': 'روش پروکسی TCP',
		'IPv6 TProxy': 'پروکسی شفاف IPv6',
		'Hijacking ICMP (PING)': 'عبور ICMP (پینگ) از پروکسی',
		'Hijacking ICMPv6 (IPv6 PING)': 'عبور ICMPv6 از پروکسی',
		'Direct IP List': 'فهرست IPهای مستقیم',
		'Fragment': 'تکه‌تکه‌سازی (Fragment)',
		'Fragment Packets': 'بسته‌های Fragment',
		'Fragment Length': 'طول تکه (بایت)',
		'Fragment Delay': 'تاخیر تکه (میلی‌ثانیه)',
		'Max Split': 'حداکثر تقسیم',
		'Sniffing Route Only': 'فقط مسیریابی با Sniffing',
		'Excluded Domains': 'دامنه‌های مستثنی',
		'Buffer Size': 'اندازه بافر',
		'Xray Noise Packets': 'بسته‌های نویز Xray',
		'TCP No Redir Ports': 'پورت‌های TCP بدون هدایت',
		'UDP No Redir Ports': 'پورت‌های UDP بدون هدایت',
		'TCP Redir Ports': 'پورت‌های هدایت TCP',
		'UDP Redir Ports': 'پورت‌های هدایت UDP',
		'Common Use': 'پورت‌های پرکاربرد',
		'No patterns are used': 'بدون الگو',
		'Rule status': 'وضعیت قوانین',
		'GeoIP Update URL': 'نشانی بروزرسانی GeoIP',
		'Geosite Update URL': 'نشانی بروزرسانی Geosite',
		'Location of Geo rule files': 'مسیر فایل‌های قوانین Geo',
		'Update Options': 'گزینه‌های بروزرسانی',
		'Manually update': 'بروزرسانی دستی',
		'Rollback': 'بازگشت نسخه',
		'Rollbacking...': 'در حال بازگشت نسخه…',
		'Success': 'موفق',
		'Inbound Tag': 'برچسب ورودی',
		'Transparent proxy': 'پروکسی شفاف',
		'Domain/IP Query': 'استعلام دامنه / IP',
		'GeoIP/Geosite Query': 'استعلام GeoIP / Geosite',
		'Query': 'جستجو',
		'Querying': 'در حال جستجو…',
		'Tips': 'نکات راهنما',
		'By entering a domain or IP, you can query the Geo rule list they belong to.': 'با وارد کردن دامنه یا IP می‌توانید بررسی کنید در کدام فهرست قوانین Geo قرار دارد.',
		'By entering a GeoIP or Geosite, you can extract the domains/IPs they contain.': 'با وارد کردن نام GeoIP یا Geosite می‌توانید فهرست دامنه‌ها و IPهای آن را استخراج کنید.',
		'Use the GeoIP/Geosite query function to verify if the entered Geo rules are correct.': 'از این بخش برای اطمینان از صحت قوانین Geo واردشده استفاده کنید.',
		'ACLs': 'فهرست‌های کنترل دسترسی (ACL)',
		'ACLs is a tools which used to designate specific IP proxy mode.': 'ابزار کنترل دسترسی برای تعیین حالت پروکسی اختصاصی هر IP یا دستگاه.',
		'Source Interface': 'رابط مبدأ',
		'Enable Load Balancing': 'فعال‌سازی توزیع بار',
		'Console Login Auth': 'احراز هویت کنسول',
		'Console Username': 'نام کاربری کنسول',
		'Console Password': 'رمز عبور کنسول',
		'Console Port': 'پورت کنسول',
		'Haproxy Port': 'پورت HAProxy',
		'Balancing Strategy': 'استراتژی توزیع بار',
		'Health Check Type': 'نوع بررسی سلامت',
		'Probe URL': 'نشانی بررسی سلامت',
		'Health Check Inter': 'فاصله بررسی سلامت',
		'Node Address': 'نشانی سرور',
		'Node Weight': 'وزن سرور',
		'Export Of Multi WAN': 'خروجی چند WAN',
		'Standby': 'پشتیبان (Standby)',
		'Enter interface': 'ورود به پنل',
		'GitHub Proxy': 'پروکسی گیت‌هاب',
		'Use GitHub instead of proxy nodes for component updates.': 'استفاده از گیت‌هاب به‌جای سرور پروکسی برای بروزرسانی اجزا.',
		'Check update': 'بررسی بروزرسانی',
		'Force update': 'بروزرسانی اجباری',
		'Retry': 'تلاش مجدد',
		'It is the latest version': 'آخرین نسخه نصب است',
		'Update successful': 'بروزرسانی با موفقیت انجام شد',
		'Click to update': 'برای بروزرسانی کلیک کنید',
		'Updating...': 'در حال بروزرسانی…',
		'Downloading...': 'در حال دانلود…',
		'Unpacking...': 'در حال استخراج…',
		'Moving...': 'در حال انتقال…',
		'Installing...': 'در حال نصب…',
		'Update failed': 'بروزرسانی ناموفق بود',
		'Unknown error': 'خطای ناشناخته',
		'Unexpected error': 'خطای غیرمنتظره',
		'Do not refresh or switch pages during installation.': 'هنگام نصب صفحه را بازخوانی یا جابجا نکنید.',
		'Servers Manager': 'مدیریت سرورها',
		'Server Config': 'پیکربندی سرور',
		'Users Manager': 'مدیریت کاربران',
		'User Config': 'پیکربندی کاربر',
		'Custom Config': 'پیکربندی سفارشی',
		'Use Custom Config': 'استفاده از پیکربندی سفارشی',
		'Firewall Allow': 'اجازه در فایروال',
		'Accept LAN Access': 'پذیرش دسترسی از LAN',
		'Auto Switch': 'جابجایی خودکار',
		'Restore Switch': 'بازگشت خودکار به سرور اصلی',
		'List of backup nodes': 'فهرست سرورهای پشتیبان',
		'Select Group': 'انتخاب گروه',
		'How often to test': 'بازه زمانی تست',
		'Timeout seconds': 'مهلت زمانی (ثانیه)',
		'Timeout retry num': 'تعداد تلاش مجدد',
		'Generate key': 'تولید کلید',
		'Address (Support Domain Name)': 'نشانی (پشتیبانی از نام دامنه)',
		'Transport': 'پروتکل انتقال',
		'Encrypt Method': 'روش رمزنگاری',
		'Fallback Node': 'سرور پشتیبان',
		'Private Key': 'کلید خصوصی',
		'Local Address': 'نشانی محلی',
		'Connection Timeout': 'مهلت زمانی اتصال',
		'Fast Open': 'اتصال سریع (TCP Fast Open)',
		'Enable Happy Eyeballs': 'فعال‌سازی Happy Eyeballs',
		'Prefer IPv4': 'اولویت IPv4',
		'Prefer IPv6': 'اولویت IPv6',
		'default': 'پیش‌فرض',
		'custom': 'سفارشی',
		'start': 'شروع',
		'stop': 'توقف',

		/* Remaining Plugin Polish — AdBlock Fast, nlbwmon, UPnP, Watchcat, ttyd, OpenVPN, Statistics */
		'AdBlock on all instances': 'مسدودساز روی همه نمونه‌ها',
		'AdBlock on select instances': 'مسدودساز روی نمونه‌های انتخابی',
		'No AdBlock on dnsmasq': 'غیرفعال روی dnsmasq',
		'No AdBlock on SmartDNS': 'غیرفعال روی SmartDNS',
		'Use AdBlocking on the dnsmasq instance(s)': 'فعال‌سازی مسدودساز تبلیغات روی نمونه‌های dnsmasq',
		'Use AdBlocking on the SmartDNS instance(s)': 'فعال‌سازی مسدودساز تبلیغات روی نمونه‌های SmartDNS',
		'Pick the dnsmasq instance(s) for AdBlocking': 'انتخاب نمونه‌های dnsmasq برای مسدودسازی تبلیغات',
		'Pick the SmartDNS instance(s) for AdBlocking': 'انتخاب نمونه‌های SmartDNS برای مسدودسازی تبلیغات',
		'Controls system log and console output verbosity.': 'سطح جزئیات گزارش سیستم و خروجی کنسول را تنظیم می‌کند.',
		'LED to indicate status': 'چراغ LED نمایشگر وضعیت',
		'Stop the download if it is stalled for set number of seconds.': 'توقف دانلود در صورت توقف بیش از مدت تعیین‌شده (ثانیه).',
		'Curl maximum file size (in bytes)': 'حداکثر حجم فایل Curl (بایت)',
		'Curl download retry': 'تعداد تلاش مجدد دانلود Curl',
		'Do not use simultaneous processing': 'عدم استفاده از پردازش هم‌زمان',
		'Use simultaneous processing': 'استفاده از پردازش هم‌زمان',
		'Do not store compressed cache': 'عدم ذخیره کش فشرده',
		'Store compressed cache': 'ذخیره کش فشرده',
		'Directory for compressed cache file': 'پوشه ذخیره فایل کش فشرده',
		'Dnsmasq Config File URL': 'نشانی فایل پیکربندی Dnsmasq',
		'URLs to file(s) containing lists to be allowed or blocked.': 'نشانی فایل‌های حاوی فهرست دامنه‌های مجاز یا مسدود.',
		'Source IP': 'نشانی IP مبدأ',
		'hosts': 'دستگاه',
		'download': 'دانلود',
		'upload': 'آپلود',
		'connections': 'اتصال',
		'different application protocols': 'پروتکل کاربردی مختلف',
		'cause the most download': 'بیشترین حجم دانلود',
		'cause the most upload': 'بیشترین حجم آپلود',
		'cause the most connections': 'بیشترین تعداد اتصال',
		'IPv6 support rate among hosts': 'نرخ پشتیبانی IPv6 بین دستگاه‌ها',
		'of the total traffic is IPv6': 'از کل ترافیک روی IPv6 است',
		'total IPv6 download': 'مجموع دانلود IPv6',
		'total IPv6 upload': 'مجموع آپلود IPv6',
		'1 - Restart every 1st of month': '۱ — شروع مجدد روز اول هر ماه',
		'-1 - Restart every last day of month': '۱- — شروع مجدد روز آخر هر ماه',
		'-7 - Restart a week before end of month': '۷- — شروع مجدد یک هفته پیش از پایان ماه',
		'24h - least flash wear at the expense of data loss risk': '۲۴ ساعت — کمترین فرسایش حافظه (ریسک از دست رفتن داده بیشتر)',
		'12h - compromise between risk of data loss and flash wear': '۱۲ ساعت — تعادل بین حفظ داده و عمر حافظه',
		'10m - frequent commits at the expense of flash wear': '۱۰ دقیقه — ثبت مکرر (مصرف بیشتر حافظه فلش)',
		'60s - commit minutely, useful for non-flash storage': '۶۰ ثانیه — ثبت دقیقه‌ای (مناسب حافظه خارجی)',
		'30s - refresh twice per minute for reasonably current stats': '۳۰ ثانیه — دو بار بروزرسانی در دقیقه',
		'5m - rarely refresh to avoid frequently clearing conntrack counters': '۵ دقیقه — بروزرسانی با فاصله بیشتر',
		'The following database files have been restored:': 'فایل‌های پایگاه داده زیر بازیابی شدند:',
		'Advertise as IGDv1 device instead of IGDv2': 'معرفی دستگاه به صورت IGDv1 به‌جای IGDv2',
		'Puts extra debugging information into the system log': 'ثبت اطلاعات عیب‌یابی بیشتر در گزارش سیستم',
		'Value in KByte/s, informational only': 'مقدار به کیلوبایت بر ثانیه (صرفاً نمایشی)',
		'Small: 1 byte': 'کوچک: ۱ بایت',
		'Windows: 32 bytes': 'ویندوز: ۳۲ بایت',
		'Standard: 56 bytes': 'استاندارد: ۵۶ بایت',
		'Big: 248 bytes': 'بزرگ: ۲۴۸ بایت',
		'Huge: 1492 bytes': 'خیلی بزرگ: ۱۴۹۲ بایت',
		'Jumbo: 9000 bytes': 'جامبو: ۹۰۰۰ بایت',
		'Name of ModemManager Interface': 'نام رابط ModemManager',
		'Bind to UNIX domain socket instead of IP port': 'اتصال به سوکت یونیکس به‌جای پورت IP',
		'Credential for Basic Authentication': 'نام کاربری و رمز برای احراز هویت پایه',
		'Do not allow clients to write to the TTY': 'جلوگیری از نوشتن کاربران در ترمینال (فقط خواندنی)',
		'Do not allow websocket connection from different origin': 'جلوگیری از اتصال WebSocket از مبدأ متفاوت',
		'Accept only one client and exit on disconnection': 'پذیرش تنها یک کاربر و خروج پس از قطع اتصال',
		'SSL certificate file path': 'مسیر فایل گواهی SSL',
		'SSL key file path': 'مسیر فایل کلید SSL',
		'SSL CA file path for client certificate verification': 'مسیر فایل CA برای تایید گواهی کلاینت',
		'Override URL in Terminal tab. For use with reverse proxy.': 'بازنویسی نشانی در تب ترمینال (برای استفاده با ریورس پروکسی).',
		'Set output verbosity': 'تنظیم سطح جزئیات گزارش',
		'Change process priority': 'تغییر اولویت پردازش',
		'TCP/UDP port # for both local and remote': 'پورت TCP/UDP برای محلی و راه دور',
		'Type of used device': 'نوع رابط مجازی (tun/tap)',
		'Set tun/tap adapter parameters': 'تنظیم پارامترهای آداپتور tun/tap',
		'Configure server mode': 'پیکربندی حالت سرور',
		'Configure server bridge': 'پیکربندی بریج سرور',
		'Configure client mode': 'پیکربندی حالت کلاینت',
		'Allow client-to-client traffic': 'اجازه ترافیک بین کلاینت‌ها',
		'Remote host name or IP address': 'نام میزبان یا نشانی IP سرور راه دور',
		'Enable Static Key encryption mode (non-TLS)': 'فعال‌سازی رمزنگاری با کلید ایستا (بدون TLS)',
		'Certificate authority': 'مرجع گواهی (CA)',
		'Diffie-Hellman parameters': 'پارامترهای Diffie-Hellman',
		'Local certificate': 'گواهی محلی',
		'Local private key': 'کلید خصوصی محلی',
		'Use protocol': 'پروتکل مورد استفاده',
		'Service': 'سرویس',
		'Networking': 'شبکه‌بندی',
		'Cryptography': 'رمزنگاری',
		'You need to configure <em>collectd</em> to gather data into <em>.rrd</em> files.': 'برای ذخیره داده‌ها در فایل‌های <em>.rrd</em> باید سرویس <em>collectd</em> را پیکربندی کنید.',

		/* Dynamic DNS (luci-app-ddns) */
		'Dynamic DNS': 'DNS پویا (DDNS)',
		'Dynamic DNS Version': 'نسخه DNS پویا',
		'Hints': 'نکات و وضعیت سیستم',
		'Process ID': 'شناسه پردازش (PID)',
		'Error Retry Counter': 'شمارنده تلاش مجدد خطا',
		'Not running': 'متوقف',
		'Not Running': 'متوقف',
		'Running': 'در حال اجرا',
		'Verify': 'تایید',
		'Run once': 'اجرای یک‌باره',
		'Stop DDNS': 'توقف DDNS',
		'Start DDNS': 'شروع DDNS',
		'DDNS Autostart enabled': 'اجرای خودکار DDNS فعال است',
		'DDNS Autostart disabled': 'اجرای خودکار DDNS غیرفعال است',
		'Currently DDNS updates are not started at boot or on interface events.': 'در حال حاضر بروزرسانی DDNS هنگام بوت یا رویدادهای شبکه به صورت خودکار اجرا نمی‌شود.',
		'This is the default if you run DDNS scripts by yourself (i.e. via cron with force_interval set to \'0\')': 'این حالت پیش‌فرض برای زمانی است که اسکریپت‌های DDNS را دستی یا از طریق cron اجرا می‌کنید.',
		'Configuration Error': 'خطای پیکربندی',
		'State': 'وضعیت اجرا',
		'Restart DDns': 'راه‌اندازی مجدد DDNS',
		'Services list last update': 'آخرین بروزرسانی فهرست سرویس‌ها',
		'Update DDns Services List': 'بروزرسانی فهرست سرویس‌های DDNS',
		'IPv6 not supported': 'IPv6 پشتیبانی نمی‌شود',
		'IPv6 is currently not (fully) supported by this system': 'در حال حاضر IPv6 به صورت کامل روی این سیستم پشتیبانی نمی‌شود',
		'Please follow the instructions on OpenWrt\'s homepage to enable IPv6 support': 'برای فعال‌سازی پشتیبانی IPv6 دستورالعمل وب‌سایت OpenWrt را دنبال کنید',
		'or update your system to the latest OpenWrt Release': 'یا سیستم را به آخرین نسخه OpenWrt ارتقا دهید',
		'HTTPS not supported': 'HTTPS پشتیبانی نمی‌شود',
		'Neither GNU Wget with SSL nor cURL installed to support secure updates via HTTPS protocol.': 'نه GNU Wget با SSL و نه cURL برای پشتیبانی از بروزرسانی امن HTTPS نصب نیست.',
		'You should install \'wget\' or \'curl\' or \'uclient-fetch\' with \'libustream-*ssl\' package.': 'باید بسته wget یا curl یا uclient-fetch را همراه با libustream-*ssl نصب کنید.',
		'In some versions cURL/libcurl in OpenWrt is compiled without proxy support.': 'در برخی نسخه‌های OpenWrt، بسته cURL/libcurl بدون پشتیبانی از پروکسی کامپایل شده است.',
		'Binding to a specific network not supported': 'اتصال به شبکه مشخص پشتیبانی نمی‌شود',
		'Neither GNU Wget with SSL nor cURL installed to select a network to use for communication.': 'نه GNU Wget با SSL و نه cURL برای انتخاب شبکه ارتباطی نصب نیست.',
		'You should install \'wget\' or \'curl\' package.': 'باید بسته wget یا curl را نصب کنید.',
		'GNU Wget will use the IP of given network, cURL will use the physical interface.': 'GNU Wget از IP شبکه انتخابی و cURL از رابط فیزیکی استفاده می‌کند.',
		'cURL without Proxy Support': 'cURL بدون پشتیبانی پروکسی',
		'cURL is installed, but libcurl was compiled without proxy support.': 'cURL نصب است اما libcurl بدون پشتیبانی از پروکسی کامپایل شده است.',
		'You should install \'wget\' or \'uclient-fetch\' package or replace libcurl.': 'بسته wget یا uclient-fetch را نصب کرده یا libcurl را جایگزین کنید.',
		'Force IP Version not supported': 'اجبار نسخه IP پشتیبانی نمی‌شود',
		'You should install \'wget\' or \'curl\' or \'uclient-fetch\' package.': 'باید بسته wget یا curl یا uclient-fetch را نصب کنید.',
		'DNS requests via TCP not supported': 'درخواست‌های DNS روی TCP پشتیبانی نمی‌شود',
		'You should install \'bind-host\' or \'knot-host\' or \'drill\' package for DNS requests.': 'برای درخواست‌های DNS روی TCP بسته bind-host، knot-host یا drill را نصب کنید.',
		'Using specific DNS Server not supported': 'استفاده از سرور DNS اختصاصی پشتیبانی نمی‌شود',
		'No certificates found': 'گواهی امنیتی یافت نشد',
		'If using secure communication you should verify server certificates!': 'در صورت استفاده از ارتباط امن، تایید گواهی سرور توصیه می‌شود!',
		'Allow non-public IP\'s': 'مجاز کردن IPهای غیرعمومی',
		'Non-public and by default blocked IP\'s': 'IPهای غیرعمومی و به صورت پیش‌فرض مسدودشده',
		'Date format': 'قالب تاریخ',
		'For supported codes look here': 'برای کدهای پشتیبانی‌شده اینجا را ببینید',
		'Current setting': 'تنظیم فعلی',
		'Status directory': 'پوشه وضعیت',
		'Directory contains PID and other status information for each running section.': 'پوشه‌ای شامل شناسه پردازش (PID) و اطلاعات وضعیت هر سرویس در حال اجرا.',
		'Log directory': 'پوشه گزارش‌ها',
		'Directory contains Log files for each running section.': 'پوشه‌ای شامل فایل‌های گزارش (Log) برای هر سرویس در حال اجرا.',
		'"../" not allowed in path for Security Reason.': 'استفاده از "../" در مسیر به دلایل امنیتی مجاز نیست.',
		'Log length': 'طول گزارش',
		'Number of last lines stored in log files': 'تعداد خطوط اخیر ذخیره‌شده در فایل‌های گزارش',
		'Use cURL': 'استفاده از cURL',
		'If Wget and cURL package are installed, Wget is used for communication by default.': 'اگر هر دو بسته Wget و cURL نصب باشند، به صورت پیش‌فرض از Wget استفاده می‌شود.',
		'Ca Certs path': 'مسیر گواهی‌های CA',
		'Ca Certs path that will be used to download services data. Set IGNORE to skip certificate validation.': 'مسیر گواهی‌های CA برای دانلود اطلاعات سرویس‌ها. مقدار IGNORE بررسی گواهی را رد می‌کند.',
		'Services URL Download': 'نشانی دانلود فهرست سرویس‌ها',
		'Url used to download services file. By default is the master openwrt ddns package repo.': 'نشانی مورد استفاده برای دانلود فایل سرویس‌ها (به صورت پیش‌فرض مخزن رسمی OpenWrt).',
		'Add new services...': 'افزودن سرویس جدید…',
		'New DDns Service…': 'سرویس DDNS جدید…',
		'The service name is already used': 'این نام سرویس قبلاً استفاده شده است',
		'IP address version': 'نسخه نشانی IP',
		'Defines which IP address \'IPv4/IPv6\' is send to the DDNS provider': 'مشخص می‌کند کدام نسخه IP (IPv4 یا IPv6) برای سرویس‌دهنده DDNS ارسال شود',
		'IPv4-Address': 'نشانی IPv4',
		'IPv6-Address': 'نشانی IPv6',
		'DDNS Service provider': 'سرویس‌دهنده DDNS',
		'Select a service': 'انتخاب سرویس‌دهنده',
		'Checking the service support...': 'در حال بررسی پشتیبانی سرویس…',
		'Service doesn\'t support this ip type': 'این سرویس از این نوع IP پشتیبانی نمی‌کند',
		'Create service': 'ایجاد سرویس',
		'Reload this service': 'بارگذاری مجدد این سرویس',
		'Stop this service': 'توقف این سرویس',
		'Reload': 'بارگذاری مجدد',
		'DDns Service': 'سرویس DDNS',
		'Timer Settings': 'تنظیمات زمان‌بندی',
		'Log File Viewer': 'مشاهده فایل گزارش',
		'If this service section is disabled it could not be started.': 'اگر این سرویس غیرفعال باشد، امکان شروع آن وجود نخواهد داشت.',
		'Neither from LuCI interface nor from console.': 'نه از پنل وب و نه از خط فرمان.',
		'Lookup Hostname': 'نام دامنه بررسی',
		'Hostname/FQDN to validate, if IP update happen or necessary': 'نام دامنه (FQDN) برای بررسی نیاز به بروزرسانی IP',
		'Service not installed': 'سرویس نصب نشده است',
		'Install Service': 'نصب سرویس',
		'Really switch service?': 'آیا از تغییر سرویس مطمئن هستید؟',
		'Switch service': 'تغییر سرویس',
		'Custom update-URL': 'نشانی بروزرسانی سفارشی (URL)',
		'Update URL to be used for updating your DDNS Provider.': 'نشانی URL مورد استفاده برای بروزرسانی سرویس‌دهنده DDNS.',
		'Follow instructions you will find on their WEB page.': 'دستورالعمل‌های صفحه وب سرویس‌دهنده خود را دنبال کنید.',
		'Insert a Update Script OR a Update URL': 'یک اسکریپت بروزرسانی یا یک نشانی URL وارد کنید',
		'Custom update-script': 'اسکریپت بروزرسانی سفارشی',
		'Custom update script to be used for updating your DDNS Provider.': 'اسکریپت سفارشی مورد استفاده برای بروزرسانی سرویس‌دهنده DDNS.',
		'Replaces [DOMAIN] in Update-URL (URL-encoded)': 'جایگزین [DOMAIN] در نشانی بروزرسانی (کدگذاری URL)',
		'Replaces [USERNAME] in Update-URL (URL-encoded)': 'جایگزین [USERNAME] در نشانی بروزرسانی (کدگذاری URL)',
		'Replaces [PASSWORD] in Update-URL (URL-encoded)': 'جایگزین [PASSWORD] در نشانی بروزرسانی (کدگذاری URL)',
		'Optional Encoded Parameter': 'پارامتر اختیاری کدگذاری‌شده',
		'Optional: Replaces [PARAMENC] in Update-URL (URL-encoded)': 'اختیاری: جایگزین [PARAMENC] در نشانی بروزرسانی (کدگذاری URL)',
		'Optional Parameter': 'پارامتر اختیاری',
		'Optional: Replaces [PARAMOPT] in Update-URL (NOT URL-encoded)': 'اختیاری: جایگزین [PARAMOPT] در نشانی بروزرسانی (بدون کدگذاری URL)',
		'Use HTTP Secure': 'استفاده از اتصال امن HTTPS',
		'Enable secure communication with DDNS provider': 'فعال‌سازی ارتباط امن با سرویس‌دهنده DDNS',
		'Path to CA-Certificate': 'مسیر گواهی CA',
		'directory or path/file': 'پوشه یا مسیر فایل',
		'or': 'یا',
		'to run HTTPS without verification of server certificates (insecure)': 'برای اجرای HTTPS بدون تایید گواهی سرور (ناامن)',
		'IP address source': 'منبع تشخیص نشانی IP',
		'Defines the source to read systems IP-Address from, that will be send to the DDNS provider': 'منبع خواندن نشانی IP سیستم برای ارسال به سرویس‌دهنده DDNS را تعیین می‌کند',
		'URL': 'نشانی وب (URL)',
		'Script': 'اسکریپت',
		'Defines the network to read systems IP-Address from': 'شبکه‌ای که IP سیستم از آن خوانده می‌شود را تعیین می‌کند',
		'URL to detect': 'نشانی وب برای تشخیص IP',
		'Defines the Web page to read systems IP-Address from.': 'صفحه وبی که نشانی IP سیستم از آن خوانده می‌شود را تعیین می‌کند.',
		'Example for IPv4': 'نمونه برای IPv4',
		'Example for IPv6': 'نمونه برای IPv6',
		'Defines the interface to read systems IP-Address from': 'رابطی که نشانی IP سیستم از آن خوانده می‌شود را تعیین می‌کند',
		'User defined script to read systems IP-Address': 'اسکریپت تعریف‌شده توسط کاربر برای خواندن نشانی IP سیستم',
		'Event Network': 'شبکه رویداد',
		'Network on which the ddns-updater scripts will be started': 'شبکه‌ای که با تغییر وضعیت آن، اسکریپت‌های DDNS اجرا می‌شوند',
		'This will be autoset to the selected interface': 'به صورت خودکار روی رابط انتخابی تنظیم می‌شود',
		'Bind Network': 'محدود به شبکه',
		'OPTIONAL: Network to use for communication': 'اختیاری: شبکه مورد استفاده برای ارسال درخواست‌ها',
		'Force IP Version': 'اجبار نسخه IP',
		'OPTIONAL: Force the usage of pure IPv4/IPv6 only communication.': 'اختیاری: اجبار استفاده انحصاری از IPv4 یا IPv6.',
		'DNS-Server': 'سرور DNS',
		'OPTIONAL: Use non-default DNS-Server to detect \'Registered IP\'.': 'اختیاری: استفاده از سرور DNS غیرپیش‌فرض برای تشخیص IP ثبت‌شده.',
		'Format: IP or FQDN': 'قالب: نشانی IP یا نام دامنه (FQDN)',
		'Force TCP on DNS': 'اجبار TCP برای DNS',
		'OPTIONAL: Force the use of TCP instead of default UDP on DNS requests.': 'اختیاری: اجبار استفاده از TCP به جای UDP در درخواست‌های DNS.',
		'PROXY-Server': 'سرور پروکسی',
		'OPTIONAL: Proxy-Server for detection and updates.': 'اختیاری: سرور پروکسی برای تشخیص IP و ارسال بروزرسانی.',
		'Format': 'قالب',
		'IPv6 address must be given in square brackets': 'نشانی IPv6 باید داخل براکت [] نوشته شود',
		'Log to syslog': 'ثبت در گزارش سیستم (Syslog)',
		'Writes log messages to syslog. Critical Errors will always be written to syslog.': 'پیام‌های گزارش را در syslog ثبت می‌کند. خطاهای بحرانی همیشه ثبت می‌شوند.',
		'No logging': 'بدون ثبت گزارش',
		'Log to file': 'ذخیره گزارش در فایل',
		'Writes detailed messages to log file. File will be truncated automatically.': 'پیام‌های دقیق را در فایل گزارش ذخیره می‌کند (حجم فایل خودکار مدیریت می‌شود).',
		'Values below 5 minutes == 300 seconds are not supported': 'مقادیر کمتر از ۵ دقیقه (۳۰۰ ثانیه) پشتیبانی نمی‌شوند',
		'Check Unit': 'واحد زمان بررسی',
		'Interval unit to check for changed IP': 'واحد زمانی برای بررسی تغییر نشانی IP',
		'seconds': 'ثانیه',
		'minutes': 'دقیقه',
		'hours': 'ساعت',
		'days': 'روز',
		'Force Interval': 'بازه بروزرسانی اجباری',
		'Interval to force updates send to DDNS Provider': 'بازه زمانی برای ارسال اجباری بروزرسانی به سرویس‌دهنده DDNS',
		'Setting this parameter to 0 will force the script to only run once': 'تنظیم این مقدار روی ۰ باعث می‌شود اسکریپت فقط یک‌بار اجرا شود',
		'Values lower \'Check Interval\' except \'0\' are not supported': 'مقادیر کمتر از بازه بررسی (به‌جز ۰) پشتیبانی نمی‌شوند',
		'Force Unit': 'واحد زمان اجباری',
		'Interval unit to force updates sent to DDNS Provider.': 'واحد زمانی برای ارسال اجباری بروزرسانی به سرویس‌دهنده DDNS.',
		'Error Max Retry Counter': 'حداکثر تلاش مجدد هنگام خطا',
		'On Error the script will stop execution after the given number of retries.': 'در صورت بروز خطا، اسکریپت پس از این تعداد تلاش متوقف می‌شود.',
		'The default setting of \'0\' will retry infinitely.': 'مقدار پیش‌فرض ۰ به معنای تلاش مجدد نامحدود است.',
		'Error Retry Interval': 'فاصله تلاش مجدد خطا',
		'The interval between which each successive retry commences.': 'فاصله زمانی بین هر تلاش مجدد پیاپی.',
		'Retry Unit': 'واحد زمان تلاش مجدد',
		'Which time units to use for retry counters.': 'واحد زمانی مورد استفاده برای شمارنده تلاش مجدد.',
		'Read / Reread log file': 'خواندن / بازخوانی فایل گزارش',
		'This is the current content of the log file in %h for this service.': 'این محتوای فعلی فایل گزارش در مسیر %h برای این سرویس است.',
		'Please press [Read] button': 'لطفاً دکمه خواندن گزارش را بزنید',
		'Registered IP': 'IP ثبت‌شده',
		'Last Update': 'آخرین بروزرسانی',
		'Next Update': 'بروزرسانی بعدی',

		/* Scheduled Wake on LAN (WoL) */
		'Scheduled Wake on LAN': 'بیدارباش زمان‌بندی‌شده شبکه (WoL)',
		'Automatically wake LAN computers on a recurring schedule using cron and etherwake (zero background RAM overhead).': 'روشن کردن خودکار رایانه‌های شبکه محلی طبق برنامه زمانی تکرارشونده با cron و etherwake (بدون مصرف رم در پس‌زمینه).',
		'Add Wake Schedule': 'افزودن زمان‌بندی بیدارباش',
		'Device Label': 'نام دستگاه',
		'e.g. Studio PC': 'مثلاً رایانه استودیو',
		'Target Device / MAC': 'دستگاه هدف / نشانی MAC',
		'Select a known device or enter MAC': 'انتخاب دستگاه شناخته‌شده یا ورود MAC',
		'Custom MAC Address': 'نشانی MAC دلخواه',
		'Wake Time': 'زمان بیدارباش',
		'Repeat Days': 'روزهای تکرار',
		'Weekdays (Mon–Fri)': 'روزهای کاری بین‌المللی (دوشنبه تا جمعه)',
		'Workweek (Sat–Wed)': 'روزهای کاری ایران (شنبه تا چهارشنبه)',
		'Weekends (Thu–Fri)': 'آخر هفته (پنج‌شنبه و جمعه)',
		'Sun': 'یک‌شنبه',
		'Mon': 'دوشنبه',
		'Tue': 'سه‌شنبه',
		'Wed': 'چهارشنبه',
		'Thu': 'پنج‌شنبه',
		'Fri': 'جمعه',
		'Sat': 'شنبه',
		'Send broadcast': 'ارسال همه‌پخشی (Broadcast)',
		'Add Schedule': 'افزودن زمان‌بندی',
		'Active Schedules': 'زمان‌بندی‌های فعال',
		'No scheduled wake tasks yet. Add one above to automatically power on a LAN device.': 'هنوز زمان‌بندی بیدارباشی ثبت نشده است. از بالا یک مورد اضافه کنید تا دستگاه شبکه به صورت خودکار روشن شود.',
		'Schedule': 'زمان‌بندی',
		'Wake Now': 'بیدار کن',
		'Schedule added': 'زمان‌بندی اضافه شد',
		'Schedule updated': 'زمان‌بندی بروزرسانی شد',
		'Schedule deleted': 'زمان‌بندی حذف شد',
		'Magic packet sent': 'بسته بیدارباش (Magic Packet) ارسال شد',
		'Invalid MAC address (expected AA:BB:CC:DD:EE:FF)': 'نشانی MAC نامعتبر است (قالب صحیح: AA:BB:CC:DD:EE:FF)',
		'Please select at least one day': 'لطفاً حداقل یک روز را انتخاب کنید',
		'Delete this wake schedule?': 'آیا این زمان‌بندی بیدارباش حذف شود؟',

		/* Watchcat (full & HTML-split text fragments) */
		'Here you can set up several checks and actions to take in the event that a host becomes unreachable. Click the': 'در این بخش می‌توانید چند بررسی و اقدام خودکار برای زمانی که یک میزبان از دسترس خارج می‌شود تعریف کنید. برای افزودن بیش از یک قانون، روی دکمه',
		'button at the bottom to set up more than one action.': 'در پایین صفحه کلیک کنید.',
		'Ping Reboot: Reboot this device if a ping to a specified host fails for a specified duration of time.': 'راه‌اندازی مجدد با پینگ (Ping Reboot): اگر پینگ میزبان مشخص‌شده برای مدت معین ناموفق باشد، دستگاه راه‌اندازی مجدد می‌شود.',
		'Periodic Reboot: Reboot this device after a specified interval of time.': 'راه‌اندازی مجدد دوره‌ای (Periodic Reboot): دستگاه پس از گذشت بازه زمانی معین به صورت خودکار راه‌اندازی مجدد می‌شود.',
		'Restart Interface: Restart a network interface if a ping to a specified host fails for a specified duration of time.': 'راه‌اندازی مجدد رابط (Restart Interface): اگر پینگ میزبان مشخص‌شده برای مدت معین ناموفق باشد، رابط شبکه ریستارت می‌شود.',
		'Run Script: Run a script if a ping to a specified host fails for a specified duration of time.': 'اجرای اسکریپت (Run Script): اگر پینگ میزبان مشخص‌شده برای مدت معین ناموفق باشد، اسکریپت تعیین‌شده اجرا می‌شود.',
		'Script to run when the host has not responded for the specified duration of time. The script is passed the interface name as $1': 'اسکریپتی که در صورت پاسخ ندادن میزبان در مدت تعیین‌شده اجرا می‌شود. نام رابط شبکه به عنوان آرگومان $1 به اسکریپت ارسال می‌گردد.',
		'IP address or hostname to ping.': 'نشانی IP یا نام میزبان برای ارسال پینگ.',
		'In Periodic Reboot mode, it defines how often to reboot.': 'در حالت راه‌اندازی مجدد دوره‌ای، فاصله زمانی بین هر راه‌اندازی مجدد را تعیین می‌کند.',
		'In Ping Reboot mode, it defines the longest period of time without a reply from the Host To Check before a reboot is engaged.': 'در حالت راه‌اندازی مجدد با پینگ، حداکثر زمان بدون پاسخ از میزبان پیش از راه‌اندازی مجدد دستگاه را تعیین می‌کند.',
		'In Network Restart or Run Script mode, it defines the longest period of time without a reply from the Host to Check before the interface is restarted or the script is run.': 'در حالت ریستارت رابط یا اجرای اسکریپت، حداکثر زمان بدون پاسخ از میزبان پیش از ریستارت رابط یا اجرای اسکریپت را تعیین می‌کند.',
		'How often to ping the host specified above.': 'فاصله زمانی بین هر بار ارسال پینگ به میزبان بالا.',
		'The default unit is seconds, without a suffix, but you can use the suffix': 'واحد پیش‌فرض بدون پسوند بر حسب ثانیه است، اما می‌توانید از پسوندهای',
		'for minutes,': 'برای دقیقه،',
		'for hours or': 'برای ساعت و',
		'for days.': 'برای روز استفاده کنید.',
		'Examples:': 'مثال‌ها:',
		'10 seconds would be:': '۱۰ ثانیه به صورت:',
		'5 minutes would be:': '۵ دقیقه به صورت:',
		'1 hour would be:': '۱ ساعت به صورت:',
		'1 week would be:': '۱ هفته به صورت:',
		'Applies to Ping Reboot and Periodic Reboot modes': 'قابل اعمال در حالت‌های راه‌اندازی مجدد با پینگ و راه‌اندازی مجدد دوره‌ای',
		'When rebooting the router, the service will trigger a soft reboot. Entering a non-zero value here will trigger a delayed hard reboot if the soft reboot were to fail. Enter the number of seconds to wait for the soft reboot to fail or use 0 to disable the forced reboot delay.': 'هنگام راه‌اندازی مجدد روتر، ابتدا ریستارت نرم انجام می‌شود. وارد کردن مقدار غیرصفر در اینجا باعث می‌شود در صورت ناموفق بودن ریستارت نرم، پس از این تاخیر ریستارت سخت انجام شود. برای غیرفعال‌سازی عدد ۰ وارد کنید.',
		'Interface to monitor and/or restart.': 'رابط شبکه جهت پایش یا راه‌اندازی مجدد.',
		'Applies to Ping Reboot, Restart Interface, and Run Script modes': 'قابل اعمال در حالت‌های راه‌اندازی مجدد با پینگ، ریستارت رابط و اجرای اسکریپت',
		'Specify the interface to monitor and react if a ping over it fails.': 'رابطی که باید پایش شود و در صورت خطای پینگ روی آن واکنش نشان داده شود را انتخاب کنید.',
		'Interface to monitor and/or restart. <i>Applies to Ping Reboot, Restart Interface, and Run Script modes</i> <br /> Specify the interface to monitor and react if a ping over it fails.': 'رابط شبکه جهت پایش یا راه‌اندازی مجدد. <i>قابل اعمال در حالت‌های پینگ، ریستارت رابط و اجرای اسکریپت</i> <br /> رابطی که در صورت خطای پینگ واکنش نشان داده می‌شود را انتخاب کنید.',
		'If using ModemManager, then before restarting the interface, set the modem to be allowed to use any band.': 'در صورت استفاده از ModemManager، پیش از ریستارت رابط، اجازه استفاده از تمام باندها را به مودم می‌دهد.',

		/* AdBlock-Fast (status, overview, errors, warnings & HTML-split fragments) */
		'AdBlock-Fast - Status': 'مسدودساز تبلیغات — وضعیت',
		'Service Status': 'وضعیت سرویس',
		'Service Control': 'کنترل سرویس',
		'Service Warnings': 'هشدارهای سرویس',
		'Service Errors': 'خطاهای سرویس',
		'Redownload': 'دانلود مجدد',
		'Pause': 'توقف موقت',
		'README': 'راهنما (README)',
		'more information': 'اطلاعات بیشتر',
		'System LED Configuration': 'تنظیمات چراغ‌های LED سیستم',
		'DNS resolution option, see the': 'گزینه روش مسدودسازی DNS؛',
		'URL to the external dnsmasq config file, see the': 'نشانی فایل پیکربندی خارجی dnsmasq؛',
		'for details.': 'را برای جزئیات ببینید.',
		'Please note that': 'توجه داشته باشید که',
		'is not supported on this system.': 'روی این سیستم پشتیبانی نمی‌شود.',
		'You can limit the AdBlocking to the specific dnsmasq instance(s) (': 'می‌توانید مسدودسازی تبلیغات را به نمونه‌های خاصی از dnsmasq محدود کنید (',
		'You can limit the AdBlocking to the specific SmartDNS instance(s) (': 'می‌توانید مسدودسازی تبلیغات را به نمونه‌های خاصی از SmartDNS محدود کنید (',
		'Pick the LED not already used in': 'چراغ LED انتخاب کنید که قبلاً استفاده نشده باشد در',
		'DNS resolution option, see the %sREADME%s for details.': 'گزینه روش مسدودسازی DNS؛ برای جزئیات بیشتر %sراهنما (README)%s را ببینید.',
		'Please note that %s is not supported on this system.': 'توجه داشته باشید که %s روی این سیستم پشتیبانی نمی‌شود.',
		'dnsmasq additional hosts': 'فایل میزبان‌های اضافی dnsmasq',
		'dnsmasq config': 'فایل پیکربندی dnsmasq',
		'dnsmasq ipset': 'مجموعه ipset در dnsmasq',
		'dnsmasq nft set': 'مجموعه nft set در dnsmasq',
		'dnsmasq servers file': 'فایل سرورهای dnsmasq',
		'smartdns domain set': 'مجموعه دامنه‌های SmartDNS',
		'smartdns ipset': 'مجموعه ipset در SmartDNS',
		'smartdns nft set': 'مجموعه nft set در SmartDNS',
		'unbound adblock list': 'فهرست مسدودسازی Unbound',
		'URL to the external dnsmasq config file, see the %sREADME%s for details.': 'نشانی فایل پیکربندی خارجی dnsmasq؛ برای جزئیات %sراهنما (README)%s را ببینید.',
		'You can limit the AdBlocking to the specific dnsmasq instance(s) (%smore information%s).': 'می‌توانید مسدودسازی تبلیغات را به نمونه‌های مشخصی از dnsmasq محدود کنید (%sاطلاعات بیشتر%s).',
		'You can limit the AdBlocking to the specific SmartDNS instance(s) (%smore information%s).': 'می‌توانید مسدودسازی تبلیغات را به نمونه‌های مشخصی از SmartDNS محدود کنید (%sاطلاعات بیشتر%s).',
		'Pick the LED not already used in %sSystem LED Configuration%s.': 'چراغ LED انتخاب کنید که قبلاً در %sتنظیمات چراغ‌های LED سیستم%s استفاده نشده باشد.',
		'If curl is installed and detected, it would not download files bigger than this.': 'در صورت نصب بودن curl، فایل‌های بزرگ‌تر از این مقدار دانلود نخواهند شد.',
		'If curl is installed and detected, it would retry download this many times on timeout/fail.': 'در صورت نصب بودن curl، هنگام خطا یا وقفه به این تعداد بار دانلود را تکرار می‌کند.',
		'Launch all lists downloads and processing simultaneously, reducing service start time.': 'دانلود و پردازش هم‌زمان تمام فهرست‌ها برای کاهش زمان راه‌اندازی سرویس.',
		'Attempt to create a compressed cache of block-list in the persistent memory.': 'تلاش برای ساخت کش فشرده از فهرست مسدودسازی در حافظه دائمی.',
		'Directory for compressed cache file of block-list in the persistent memory.': 'پوشه ذخیره فایل کش فشرده فهرست مسدودسازی در حافظه دائمی.',
		'Enables debug output to /tmp/adblock-fast.log.': 'فعال‌سازی خروجی اشکال‌زدایی در فایل /tmp/adblock-fast.log.',
		'Size: %s': 'حجم: %s',
		'Service action failed: %s': 'عملیات سرویس ناموفق بود: %s',
		'%s is not installed or not found': '%s نصب نشده یا یافت نشد',
		'Failed to start': 'راه‌اندازی ناموفق بود',
		'Version %s': 'نسخه %s',
		'Blocking %s domains (with %s).': 'مسدودسازی %s دامنه (با %s).',
		'Compressed cache file created.': 'فایل کش فشرده ایجاد شده است.',
		'Force DNS ports:': 'پورت‌های DNS اجباری:',
		'Cache file found.': 'فایل کش یافت شد.',
		'Compressed cache file found.': 'فایل کش فشرده یافت شد.',
		'Not installed or not found': 'نصب نشده یا یافت نشد',
		'Use of external dnsmasq config file detected, please set \'%s\' option to \'%s\'': 'استفاده از فایل پیکربندی خارجی dnsmasq شناسایی شد؛ لطفاً گزینه «%s» را روی «%s» تنظیم کنید',
		'Missing recommended package: \'%s\'': 'بسته پیشنهادی نصب نیست: «%s»',
		'The WebUI application (luci-app-adblock-fast) is outdated, please update it': 'رابط کاربری وب (luci-app-adblock-fast) قدیمی است؛ لطفاً آن را بروزرسانی کنید',
		'The principal package (adblock-fast) is outdated, please update it': 'بسته اصلی (adblock-fast) قدیمی است؛ لطفاً آن را بروزرسانی کنید',
		'Invalid compressed cache directory \'%s\'': 'پوشه کش فشرده نامعتبر است: «%s»',
		'Can\'t detect free RAM': 'تشخیص میزان رم آزاد ممکن نشد',
		'Unknown warning': 'هشدار ناشناخته',
		'Config (%s) validation failure!': 'خطا در اعتبارسنجی پیکربندی (%s)!',
		'%s is currently disabled': '%s در حال حاضر غیرفعال است',
		'The dnsmasq ipset support is enabled, but dnsmasq is either not installed or installed dnsmasq does not support ipset': 'پشتیبانی ipset در dnsmasq فعال است اما dnsmasq نصب نیست یا از ipset پشتیبانی نمی‌کند',
		'The dnsmasq ipset support is enabled, but ipset is either not installed or installed ipset does not support \'%s\' type': 'پشتیبانی ipset فعال است اما ipset نصب نیست یا از نوع «%s» پشتیبانی نمی‌کند',
		'The dnsmasq nft set support is enabled, but dnsmasq is either not installed or installed dnsmasq does not support nft set': 'پشتیبانی nft set در dnsmasq فعال است اما dnsmasq نصب نیست یا از nft set پشتیبانی نمی‌کند',
		'The dnsmasq nft sets support is enabled, but nft is not installed': 'پشتیبانی nft set در dnsmasq فعال است اما nft نصب نیست',
		'The %s failed to discover WAN gateway': 'سرویس %s در شناسایی دروازه WAN ناموفق بود',
		'Failed to create directory for %s file': 'ایجاد پوشه برای فایل %s ناموفق بود',
		'Failed to create \'%s\' file': 'ایجاد فایل «%s» ناموفق بود',
		'Failed to restart/reload DNS resolver': 'بارگذاری مجدد سرویس DNS ناموفق بود',
		'Failed to access shared memory': 'دسترسی به حافظه اشتراکی ناموفق بود',
		'Failed to sort data file': 'مرتب‌سازی فایل داده ناموفق بود',
		'Failed to optimize data file': 'بهینه‌سازی فایل داده ناموفق بود',
		'Failed to process allow-list': 'پردازش فهرست مجاز ناموفق بود',
		'Failed to format data file': 'قالب‌بندی فایل داده ناموفق بود',
		'Failed to move temporary data file to \'%s\'': 'انتقال فایل موقت به «%s» ناموفق بود',
		'Failed to create compressed cache': 'ایجاد کش فشرده ناموفق بود',
		'Failed to remove temporary files': 'حذف فایل‌های موقت ناموفق بود',
		'Failed to unpack compressed cache': 'استخراج کش فشرده ناموفق بود',
		'Failed to move \'%s\' to \'%s\'': 'انتقال «%s» به «%s» ناموفق بود',
		'Failed to create block-list or restart DNS resolver': 'ساخت فهرست مسدودسازی یا ریستارت DNS ناموفق بود',
		'Failed to stop %s': 'توقف %s ناموفق بود',
		'Failed to reload/restart DNS resolver': 'بارگذاری مجدد سرویس DNS ناموفق بود',
		'Failed to download Config Update file': 'دانلود فایل بروزرسانی پیکربندی ناموفق بود',
		'Failed to download %s': 'دانلود %s ناموفق بود',
		'Failed to parse Config Update file': 'تجزیه فایل بروزرسانی پیکربندی ناموفق بود',
		'Failed to parse %s': 'تجزیه %s ناموفق بود',
		'No HTTPS/SSL support on device': 'پشتیبانی HTTPS/SSL روی دستگاه وجود ندارد',
		'Failed to create output/cache/gzip file directory': 'ایجاد پوشه خروجی یا کش ناموفق بود',
		'Failed to detect format %s': 'تشخیص قالب %s ناموفق بود',
		'No blocked list URLs nor blocked-domains enabled': 'هیچ نشانی فهرست مسدودسازی یا دامنه مسدودی فعال نشده است',
		'Free ram (%s) is not enough to process all enabled block-lists': 'حافظه رم آزاد (%s) برای پردازش تمام فهرست‌های فعال کافی نیست',
		'failed to create backup file %s': 'ایجاد فایل پشتیبان %s ناموفق بود',
		'failed to delete data file %s': 'حذف فایل داده %s ناموفق بود',
		'failed to restore backup file %s': 'بازیابی فایل پشتیبان %s ناموفق بود',
		'failed to create final block-list %s': 'ایجاد فهرست نهایی مسدودسازی %s ناموفق بود',
		'Errors encountered, please check the %sREADME%s': 'خطاهایی رخ داده است؛ لطفاً %sراهنما (README)%s را بررسی کنید',
		'Starting %s service': 'در حال راه‌اندازی سرویس %s',
		'Force redownloading %s block lists': 'در حال دانلود مجدد فهرست‌های %s',
		'Pausing %s': 'در حال توقف موقت %s',
		'Stopping %s service': 'در حال توقف سرویس %s',
		'Enabling %s service': 'در حال فعال‌سازی سرویس %s',
		'Disabling %s service': 'در حال غیرفعال‌سازی سرویس %s'
	};

	var FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
	function toFaDigits(str) {
		return String(str).replace(/[0-9]/g, function (d) { return FA_DIGITS[d.charCodeAt(0) - 48]; });
	}

	function trimZeroDec(numStr) {
		return String(numStr).replace(/\.00$/, '');
	}

	var UNIT_FA = {
		TB: 'ترابایت', TiB: 'ترابایت',
		GB: 'گیگابایت', GiB: 'گیگابایت',
		MB: 'مگابایت', MiB: 'مگابایت',
		KB: 'کیلوبایت', KiB: 'کیلوبایت',
		B: 'بایت'
	};

	var THERMAL_FA = {
		cool: 'خنک',
		warm: 'گرم',
		hot: 'داغ',
		critical: 'بحرانی',
		normal: 'عادی'
	};

	var MONTH_NUM = {
		Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06',
		Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12'
	};

	var jalaliFmt = null;
	try {
		if (typeof Intl !== 'undefined' && typeof Intl.DateTimeFormat === 'function') {
			jalaliFmt = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
				year: 'numeric',
				month: '2-digit',
				day: '2-digit',
				timeZone: 'UTC'
			});
		}
	} catch (e) {}

	function toJalali(yyyy, mm, dd, timeStr) {
		var y = parseInt(yyyy, 10), m = parseInt(mm, 10), d = parseInt(dd, 10);
		if (isNaN(y) || isNaN(m) || isNaN(d) || y < 1970 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) {
			return yyyy + '-' + mm + '-' + dd + (timeStr ? ' ' + timeStr : '');
		}
		var jDate = toFaDigits(yyyy + '/' + String(m).padStart(2, '0') + '/' + String(d).padStart(2, '0'));
		if (jalaliFmt) {
			try {
				jDate = jalaliFmt.format(new Date(Date.UTC(y, m - 1, d, 12, 0, 0))).replace(/[\u200e\u200f]/g, '');
			} catch (e) {}
		}
		return timeStr ? (jDate + ' ' + toFaDigits(timeStr)) : jDate;
	}

	var TEST_MODE_FA = {
		media: 'رسانه',
		quick: 'سریع',
		full: 'کامل',
		ig: 'اینستاگرام',
		yt: 'یوتیوب',
		ping: 'پینگ'
	};

	function translateTestMode(modeStr) {
		if (typeof modeStr !== 'string') return modeStr;
		return modeStr.replace(/\b(media|quick|full|ig|yt|ping)\b/gi, function (m) {
			return TEST_MODE_FA[m.toLowerCase()] || m;
		});
	}

	var INLINE_ISO_DATE_RE = /(^|[\s:(«،·\-—])((?:19|20)\d{2})-(\d{2})-(\d{2})(?:[T\s]+(\d{2}:\d{2}(?::\d{2})?))?(?:\s*(?:UTC|GMT))?(?=$|[\s.,;)»،·\-—])/g;
	function replaceInlineDates(str) {
		if (typeof str !== 'string' || !/\d{4}-\d{2}-\d{2}/.test(str)) return str;
		return str.replace(INLINE_ISO_DATE_RE, function (_, pre, y, m, d, tm) {
			return pre + toJalali(y, m, d, tm);
		});
	}

	/* Dynamic parameterized patterns (Jalali dates, Persian units, thermal/memory bars, uptime) */
	var FA_PATTERNS = [
		/* Thermal progressbar: 70.5 °C (Peak 71.0 °C · Warm) */
		{
			re: /^(-?\d+(?:\.\d+)?)\s*°C\s*\(Peak\s+(-?\d+(?:\.\d+)?)\s*°C\s*[·•|-]\s*(Cool|Warm|Hot|Critical|Normal)\)$/i,
			fn: function (_, cur, peak, st) {
				var stFa = THERMAL_FA[st.toLowerCase()] || st;
				return toFaDigits(cur) + ' درجه (بیشینه ' + toFaDigits(peak) + ' · ' + stFa + ')';
			}
		},
		{
			re: /^(-?\d+(?:\.\d+)?)\s*°C\s*\((Cool|Warm|Hot|Critical|Normal)\)$/i,
			fn: function (_, cur, st) {
				var stFa = THERMAL_FA[st.toLowerCase()] || st;
				return toFaDigits(cur) + ' درجه (' + stFa + ')';
			}
		},
		{
			re: /^(-?\d+(?:\.\d+)?)\s*°C$/,
			fn: function (_, cur) { return toFaDigits(cur) + ' درجه'; }
		},

		/* Memory / Storage progressbar: [Empty — ] 162.96 MiB / 628.48 MiB (25%) */
		{
			re: /^(?:(Empty)\s*[—-]\s*)?(\d+(?:\.\d+)?)\s*(TiB|GiB|MiB|KiB|TB|GB|MB|KB|B)\s*\/\s*(\d+(?:\.\d+)?)\s*(TiB|GiB|MiB|KiB|TB|GB|MB|KB|B)(?:\s*\((\d+(?:\.\d+)?)%\))?$/,
			fn: function (_, prefix, a, ua, b, ub, pct) {
				var pre = prefix ? 'خالی — ' : '';
				var uaFa = UNIT_FA[ua] || ua;
				var ubFa = UNIT_FA[ub] || ub;
				var body = (uaFa === ubFa)
					? (toFaDigits(trimZeroDec(a)) + ' از ' + toFaDigits(trimZeroDec(b)) + ' ' + uaFa)
					: (toFaDigits(trimZeroDec(a)) + ' ' + uaFa + ' از ' + toFaDigits(trimZeroDec(b)) + ' ' + ubFa);
				return pre + body + (pct != null ? (' (' + toFaDigits(pct) + '٪)') : '');
			}
		},

		/* Active Connections progressbar: 299 / 20480 (1%) */
		{
			re: /^(\d+)\s*\/\s*(\d+)\s*\((\d+(?:\.\d+)?)%\)$/,
			fn: function (_, a, b, pct) {
				return toFaDigits(a) + ' از ' + toFaDigits(b) + ' (' + toFaDigits(pct) + '٪)';
			}
		},

		/* Quota ratio: 0.10 / 100 GB */
		{
			re: /^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)\s*(TB|GB|MB|KB|B)$/,
			fn: function (_, a, b, u) {
				return toFaDigits(a) + ' از ' + toFaDigits(b) + ' ' + (UNIT_FA[u] || u);
			}
		},

		/* Daily average: 0.01 GB/day */
		{
			re: /^(\d+(?:\.\d+)?)\s*(TB|GB|MB|KB|B)\s*\/\s*day$/i,
			fn: function (_, v, u) {
				return toFaDigits(v) + ' ' + (UNIT_FA[u] || u) + '/روز';
			}
		},

		/* Interface traffic counter: 123.45 MB (12345 Pkts.) */
		{
			re: /^(\d+(?:\.\d+)?)\s*(TiB|GiB|MiB|KiB|TB|GB|MB|KB|B)\s*\((\d+)\s*Pkts\.?\)$/,
			fn: function (_, v, u, pkts) {
				return toFaDigits(v) + ' ' + (UNIT_FA[u] || u) + ' (' + toFaDigits(pkts) + ' بسته)';
			}
		},

		/* Data size: 0.16 GB, 44.7 MB, 679 KB */
		{
			re: /^(\d+(?:\.\d+)?)\s*(TiB|GiB|MiB|KiB|TB|GB|MB|KB|B)$/,
			fn: function (_, v, u) {
				return toFaDigits(v) + ' ' + (UNIT_FA[u] || u);
			}
		},

		/* Load average labels: 1 MIN / 5 MIN / 15 MIN */
		{
			re: /^(\d+)\s*MIN$/i,
			fn: function (_, n) { return toFaDigits(n) + ' دقیقه'; }
		},

		/* Overview SIM Quota meta line: DL 0.10 GB · UL 0.06 GB · Resets 2027-01-01 (4 d left) */
		{
			re: /^DL\s+(\d+(?:\.\d+)?)\s*GB\s*·\s*UL\s+(\d+(?:\.\d+)?)\s*GB\s*·\s*Resets\s+(\d{4})-(\d{2})-(\d{2})\s*\((\d+)\s*d\s*left\)$/,
			fn: function (_, dl, ul, y, m, d, days) {
				return 'دانلود ' + toFaDigits(dl) + ' گیگابایت · آپلود ' + toFaDigits(ul) + ' گیگابایت · شروع دوره ' + toJalali(y, m, d) + ' (' + toFaDigits(days) + ' روز مانده)';
			}
		},
		{
			re: /^Resets\s+(\d{4})-(\d{2})-(\d{2})\s*\((\d+)\s*d\s*left\)$/,
			fn: function (_, y, m, d, days) {
				return 'شروع دوره ' + toJalali(y, m, d) + ' (' + toFaDigits(days) + ' روز مانده)';
			}
		},

		/* Next Reset & Jalali Dates */
		{
			re: /^(\d{4})-(\d{2})-(\d{2})\s*\((\d+)\s*d(?:\s*left)?\)$/,
			fn: function (_, y, m, d, days) {
				return toJalali(y, m, d) + ' (' + toFaDigits(days) + ' روز)';
			}
		},
		{
			re: /^(\d{4})-(\d{2})-(\d{2})(?:[T\s]+(\d{2}:\d{2}(?::\d{2})?))?(?:\s*(?:UTC|GMT))?$/,
			fn: function (_, y, m, d, tm) {
				return toJalali(y, m, d, tm);
			}
		},
		{
			re: /^(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun),?\s+(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+(\d{4})\s+(\d{2}:\d{2}(?::\d{2})?)(?:\s+\S+)?$/,
			fn: function (_, d, mon, y, tm) {
				return toJalali(y, MONTH_NUM[mon] || '01', d, tm);
			}
		},
		{
			re: /^(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+(\d{1,2})\s+(\d{2}:\d{2}(?::\d{2})?)\s+(\d{4})$/,
			fn: function (_, mon, d, tm, y) {
				return toJalali(y, MONTH_NUM[mon] || '01', d, tm);
			}
		},

		/* Uptime & Lease remaining: 2d 4h 10m 5s, 1h 9m 12s, 45m 20s */
		{
			re: /^(?:(\d+)d\s*)?(?:(\d+)h\s*)?(?:(\d+)m\s*)?(?:(\d+)s)?$/,
			fn: function (full, d, h, m, s) {
				if (!d && !h && !m && !s) return full;
				var parts = [];
				if (d != null) parts.push(toFaDigits(d) + ' روز');
				if (h != null) parts.push(toFaDigits(h) + ' ساعت');
				if (m != null) parts.push(toFaDigits(m) + ' دقیقه');
				if (s != null) parts.push(toFaDigits(s) + ' ثانیه');
				return parts.join(' ');
			}
		},

		/* Proxy Stability already-formatted DOM strings (English & L.tr-formatted Persian) */
		{
			re: /^(.+?)\s*·\s*Sticky Primary \((\d+) failover backups?\)$/,
			fn: function (_, name, n) { return name + ' · اصلی ثابت (' + toFaDigits(n) + ' پشتیبان خودکار)'; }
		},
		{
			re: /^Sticky Primary \((\d+) failover backups?\)$/,
			fn: function (_, n) { return 'اصلی ثابت (' + toFaDigits(n) + ' پشتیبان خودکار)'; }
		},
		{
			re: /^(\d+) servers in "([^"]+)" \((\d+) total\)$/,
			fn: function (_, cnt, grp, tot) { return toFaDigits(cnt) + ' سرور در «' + grp + '» (مجموع ' + toFaDigits(tot) + ')'; }
		},
		{
			re: /^Scope:\s*(.+?)\s*·\s*Sticky mode \(keeps IP unless >10% loss or offline\)\s*·\s*Last auto-run:\s*(.+)$/,
			fn: function (_, grp, ts) { return 'محدوده: ' + translateRaw(grp) + ' · حالت ثابت (حفظ IP مگر افت بیش از ۱۰٪ یا قطعی) · آخرین اجرای خودکار: ' + replaceInlineDates(translateRaw(ts)); }
		},
		{
			re: /^محدوده:\s*(.+?)\s*·\s*حالت ثابت \(حفظ IP مگر افت بیش از ۱۰[%٪] یا قطعی\)\s*·\s*آخرین اجرای خودکار:\s*(.+)$/,
			fn: function (_, grp, ts) { return 'محدوده: ' + translateRaw(grp) + ' · حالت ثابت (حفظ IP مگر افت بیش از ۱۰٪ یا قطعی) · آخرین اجرای خودکار: ' + replaceInlineDates(translateRaw(ts)); }
		},
		{
			re: /^Scope:\s*(.+?)\s*·\s*Sticky mode: stays on 1 IP \(no Google\/IG country-hopping\); only switches if >10% loss or offline$/,
			fn: function (_, grp) { return 'محدوده: ' + translateRaw(grp) + ' · حالت ثابت: ماندن روی یک IP (بدون تغییر کشور)؛ جابجایی فقط در صورت افت بیش از ۱۰٪ یا قطعی'; }
		},
		{
			re: /^Completed (\d+)s test \(([^)]+)\)\s*·\s*(\d+)\/(\d+) servers reachable\s*·\s*Last updated\s*(.+)$/,
			fn: function (_, dur, mode, ok, tot, ts) {
				return 'تست ' + toFaDigits(dur) + ' ثانیه‌ای تکمیل شد (' + translateTestMode(mode) + ') · ' + toFaDigits(ok) + ' از ' + toFaDigits(tot) + ' سرور در دسترس · آخرین بروزرسانی ' + replaceInlineDates(translateRaw(ts));
			}
		},
		{
			re: /^تست ([0-9۰-۹]+) ثانیه‌ای تکمیل شد \(([^)]+)\)\s*·\s*([0-9۰-۹]+) از ([0-9۰-۹]+) سرور در دسترس\s*·\s*آخرین بروزرسانی\s*(.+)$/,
			fn: function (_, dur, mode, ok, tot, ts) {
				return 'تست ' + toFaDigits(dur) + ' ثانیه‌ای تکمیل شد (' + translateTestMode(mode) + ') · ' + toFaDigits(ok) + ' از ' + toFaDigits(tot) + ' سرور در دسترس · آخرین بروزرسانی ' + replaceInlineDates(translateRaw(ts));
			}
		},
		{
			re: /^Live: Testing (\d+) servers(.*?) in parallel\s*·\s*(\d+)s \/ (\d+)s\s*·\s*(\d+) samples\s*·\s*Ranking live by lowest packet loss…$/,
			fn: function (_, n, tag, elap, dur, samp) {
				return 'زنده: تست هم‌زمان ' + toFaDigits(n) + ' سرور' + tag + ' · ' + toFaDigits(elap) + ' از ' + toFaDigits(dur) + ' ثانیه · ' + toFaDigits(samp) + ' نمونه · رتبه‌بندی بر اساس کمترین اتلاف بسته…';
			}
		},
		{
			re: /^Starting isolated Xray benchmark(.*?) \((\d+)s\)…$/,
			fn: function (_, tag, dur) { return 'در حال شروع تست ایزوله Xray' + tag + ' (' + toFaDigits(dur) + ' ثانیه)…'; }
		},
		{
			re: /^OK \((\d+)\/(\d+)\)$/,
			fn: function (_, a, b) { return 'سالم (' + toFaDigits(a) + '/' + toFaDigits(b) + ')'; }
		},
		{
			re: /^Fail \(0\/(\d+)\)$/,
			fn: function (_, b) { return 'ناموفق (۰/' + toFaDigits(b) + ')'; }
		},
		{
			re: /^↓\s*(\d+(?:\.\d+)?)\s*(Gbps|Mbps|Kbps|bps)\s*·\s*↑\s*(\d+(?:\.\d+)?)\s*(Gbps|Mbps|Kbps|bps)$/,
			fn: function (_, dv, du, uv, uu) {
				var map = { Gbps: 'گیگابیت', Mbps: 'مگابیت', Kbps: 'کیلوبیت', bps: 'بیت' };
				return 'دانلود ' + toFaDigits(dv) + ' ' + (map[du] || du) + ' · آپلود ' + toFaDigits(uv) + ' ' + (map[uu] || uu);
			}
		},
		{
			re: /^(\d+(?:\.\d+)?)%\s*\((\d+)\/(\d+)\)$/,
			fn: function (_, pct, ok, tot) {
				return toFaDigits(pct) + '٪ (' + toFaDigits(ok) + '/' + toFaDigits(tot) + ')';
			}
		},
		{
			re: /^(\d+(?:\.\d+)?)%$/,
			fn: function (_, pct) { return toFaDigits(pct) + '٪'; }
		},
		{
			re: /^(\d+(?:\.\d+)?)\s*ms$/,
			fn: function (_, v) { return toFaDigits(v) + ' میلی‌ثانیه'; }
		},
		{
			re: /^(\d+(?:\.\d+)?)\s*(Gbps|Mbps|Kbps)$/,
			fn: function (_, v, u) {
				var map = { Gbps: 'گیگابیت/ثانیه', Mbps: 'مگابیت/ثانیه', Kbps: 'کیلوبیت/ثانیه' };
				return toFaDigits(v) + ' ' + (map[u] || u);
			}
		},

		/* Parameterized Suite Strings */
		{ re: /^Release Notes\s+[—-]\s+v(.+)$/, fn: function (_, v) { return 'تغییرات نسخه — v' + v; } },
		{ re: /^Pin #1 \+ (\d+) Failover$/, fn: function (_, n) { return 'پین نفر اول + ' + toFaDigits(n) + ' پشتیبان'; } },
		{ re: /^Install v(.+)$/, fn: function (_, v) { return 'نصب نسخه v' + v; } },
		{ re: /^Healthy\s*·\s*Slot ([A-Z0-9?]+) Confirmed$/, fn: function (_, s) { return 'سالم · اسلات ' + s + ' تاییدشده'; } },
		{
			re: /^Last checked:\s*(\d{4})-(\d{2})-(\d{2})(?:[T\s]+(\d{2}:\d{2}(?::\d{2})?))?(.*)$/,
			fn: function (_, y, m, d, tm) { return 'آخرین بررسی: ' + toJalali(y, m, d, tm); }
		},
		{ re: /^Last checked:\s*(.+)$/, fn: function (_, t) { return 'آخرین بررسی: ' + t; } },
		{
			re: /^Expire:\s*(\d{4})-(\d{2})-(\d{2})(?:[T\s]+(\d{2}:\d{2}(?::\d{2})?))?$/,
			fn: function (_, y, m, d, tm) { return 'انقضا: ' + toJalali(y, m, d, tm); }
		},
		{ re: /^GitHub repository:\s*(.+)$/, fn: function (_, r) { return 'مخزن گیت‌هاب: ' + r; } },
		{ re: /^NiliaCore Suite v(.+) Available$/, fn: function (_, v) { return 'نسخه جدید NiliaCore Suite v' + v + ' آماده است'; } },
		{ re: /^All Subscriptions \((\d+)\)$/, fn: function (_, n) { return 'همه اشتراک‌ها (' + toFaDigits(n) + ')'; } },
		{ re: /^(\d+) proxy servers detected$/, fn: function (_, n) { return toFaDigits(n) + ' سرور پروکسی شناسایی شد'; } },
		{ re: /^Backup #(\d+)$/, fn: function (_, n) { return 'پشتیبان #' + toFaDigits(n); } },
		{ re: /^Page Width:\s*(.+)$/, fn: function (_, v) { return 'عرض صفحه: ' + translateRaw(v); } },
		{ re: /^Theme Mode:\s*(.+)$/, fn: function (_, v) { return 'حالت پوسته: ' + translateRaw(v); } },
		{ re: /^Running (.+)…$/, fn: function (_, v) { return 'در حال اجرای ' + v + '…'; } },
		{ re: /^Completed in ([0-9.]+)s$/, fn: function (_, s) { return 'تکمیل شد در ' + toFaDigits(s) + ' ثانیه'; } },

		/* Parameterized Core OpenWrt Strings */
		{
			re: /^(\d+(?:\.\d+)?)%\s+used\s+\((\d+(?:\.\d+)?)\s*(TiB|GiB|MiB|KiB|TB|GB|MB|KB|B)\s+used\s+of\s+(\d+(?:\.\d+)?)\s*(TiB|GiB|MiB|KiB|TB|GB|MB|KB|B),\s*(\d+(?:\.\d+)?)\s*(TiB|GiB|MiB|KiB|TB|GB|MB|KB|B)\s+free\)$/,
			fn: function (_, pct, used, uu, tot, ut, free, uf) {
				return toFaDigits(pct) + '٪ مصرف‌شده (' + toFaDigits(trimZeroDec(used)) + ' ' + (UNIT_FA[uu] || uu) + ' از ' + toFaDigits(trimZeroDec(tot)) + ' ' + (UNIT_FA[ut] || ut) + '، ' + toFaDigits(trimZeroDec(free)) + ' ' + (UNIT_FA[uf] || uf) + ' آزاد)';
			}
		},
		{ re: /^Displaying (\d+)-(\d+) of (\d+)$/, fn: function (_, a, b, c) { return 'نمایش ' + toFaDigits(a) + ' تا ' + toFaDigits(b) + ' از ' + toFaDigits(c); } },
		{ re: /^Showing (\d+) processes$/, fn: function (_, n) { return 'نمایش ' + toFaDigits(n) + ' پردازش'; } },
		{ re: /^User \((\d+)\)$/, fn: function (_, n) { return 'کاربر (' + toFaDigits(n) + ')'; } },
		{ re: /^Kernel \((\d+)\)$/, fn: function (_, n) { return 'کرنل (' + toFaDigits(n) + ')'; } },
		{ re: /^All \((\d+)\)$/, fn: function (_, n) { return 'همه (' + toFaDigits(n) + ')'; } },
		{ re: /^\((\d+) minute window, (\d+) second interval\)$/, fn: function (_, m, s) { return '(بازه ' + toFaDigits(m) + ' دقیقه، فاصله ' + toFaDigits(s) + ' ثانیه)'; } },
		{ re: /^(\d+)s ago$/, fn: function (_, n) { return toFaDigits(n) + ' ثانیه پیش'; } },
		{ re: /^(\d+)m ago$/, fn: function (_, n) { return toFaDigits(n) + ' دقیقه پیش'; } },
		{ re: /^(\d+)h ago$/, fn: function (_, n) { return toFaDigits(n) + ' ساعت پیش'; } },
		{ re: /^every (\d+)s$/, fn: function (_, n) { return 'هر ' + toFaDigits(n) + ' ثانیه'; } },
		{ re: /^Port (\d+)$/, fn: function (_, n) { return 'پورت ' + toFaDigits(n); } },
		{ re: /^(\d+) Bit$/, fn: function (_, n) { return toFaDigits(n) + ' بیت'; } },
		{ re: /^(\d+) IPv4-only hosts$/, fn: function (_, n) { return toFaDigits(n) + ' میزبان فقط IPv4'; } },
		{ re: /^(\d+) IPv6-only hosts$/, fn: function (_, n) { return toFaDigits(n) + ' میزبان فقط IPv6'; } },
		{ re: /^(\d+) dual-stack hosts$/, fn: function (_, n) { return toFaDigits(n) + ' میزبان دوپشته'; } },
		{ re: /^Applying configuration changes… (\d+)s$/, fn: function (_, n) { return 'در حال اعمال تغییرات پیکربندی… ' + toFaDigits(n) + ' ثانیه'; } },
		{ re: /^Failed to confirm apply within (\d+)s, waiting for rollback…$/, fn: function (_, n) { return 'تایید اعمال در ' + toFaDigits(n) + ' ثانیه ناموفق بود، در انتظار بازگشت…'; } },
		{ re: /^Interface has (\d+) pending changes$/, fn: function (_, n) { return 'رابط دارای ' + toFaDigits(n) + ' تغییر در انتظار است'; } },
		{ re: /^(\d+) invalid field\(s\)$/, fn: function (_, n) { return toFaDigits(n) + ' فیلد نامعتبر'; } },
		{ re: /^Instance "([^"]+)"$/, fn: function (_, name) { return 'نمونه «' + name + '»'; } },
		{ re: /^Part of zone "([^"]+)"$/, fn: function (_, z) { return 'عضو ناحیه «' + z + '»'; } },
		{ re: /^Alias of "([^"]+)"$/, fn: function (_, a) { return 'مستعار از «' + a + '»'; } },
		{ re: /^Switch "([^"]+)"$/, fn: function (_, s) { return 'سوئیچ «' + s + '»'; } },
		{ re: /^VLANs on "([^"]+)"$/, fn: function (_, s) { return 'شبکه‌های VLAN روی «' + s + '»'; } },
		{ re: /^Size:\s*(\d+(?:\.\d+)?)\s*(TiB|GiB|MiB|KiB|TB|GB|MB|KB|B)$/, fn: function (_, v, u) { return 'حجم: ' + toFaDigits(v) + ' ' + (UNIT_FA[u] || u); } },
		{ re: /^Scanning surrounding (.+) spectrum…$/, fn: function (_, b) { return 'در حال اسکن طیف ' + b + ' اطراف…'; } },

		/* Parameterized PassWall 2 & OpenVPN Plugin Strings */
		{ re: /^(.+?) Node Use Type$/, fn: function (_, p) { return 'هسته مورد استفاده برای ' + translateRaw(p); } },
		{ re: /^(.+?) App Path$/, fn: function (_, p) { return 'مسیر برنامه ' + p; } },
		{ re: /^Node num:\s*(\d+)$/, fn: function (_, n) { return 'تعداد سرور: ' + toFaDigits(n); } },
		{ re: /^Shown (\d+) of (\d+)$/, fn: function (_, a, b) { return 'نمایش ' + toFaDigits(a) + ' از ' + toFaDigits(b); } },
		{ re: /^Current node:\s*(.+)$/, fn: function (_, n) { return 'سرور فعلی: ' + n; } },
		{ re: /^Proxy Use global config\((.+)\)$/, fn: function (_, n) { return 'پروکسی با تنظیمات سراسری (' + n + ')'; } },
		{ re: /^Socks Config \[(\d+)\s*Port\]$/, fn: function (_, p) { return 'تنظیمات Socks [پورت ' + toFaDigits(p) + ']'; } },
		{ re: /^HTTP Listen Port 0 is not use$/, fn: function () { return 'پورت شنود HTTP (۰ = غیرفعال)'; } },
		{ re: /^Haproxy Port Bind Local$/, fn: function () { return 'محدودیت محلی پورت HAProxy'; } },
		{ re: /^yes \((\d+)\)$/, fn: function (_, pid) { return 'بله (' + toFaDigits(pid) + ')'; } },

		/* AdBlock-Fast formatted status lines */
		{
			re: /^Version\s+([^\s]+)\s*[-—]\s*(Active|Stopped|Paused|Starting|Failed|Error|فعال|متوقف|متوقف‌شده)\.?$/i,
			fn: function (_, ver, st) {
				var map = { active: 'فعال', stopped: 'متوقف', paused: 'متوقف موقت', starting: 'در حال شروع', failed: 'ناموفق', error: 'خطا' };
				var stFa = map[st.toLowerCase()] || st;
				return 'نسخه ' + ver + ' — ' + stFa + '.';
			}
		},
		{
			re: /^Version\s+([^\s]+)\.?$/i,
			fn: function (_, ver) { return 'نسخه ' + ver; }
		},
		{
			re: /^Blocking\s+([\d,]+)\s+domains\s*\(with\s+([^)]+)\)\.?$/i,
			fn: function (_, count, dns) { return 'مسدودسازی ' + toFaDigits(count) + ' دامنه (با ' + dns + ').'; }
		},
		{
			re: /^Force DNS ports:\s*(.+?)\.?$/i,
			fn: function (_, ports) { return 'پورت‌های DNS اجباری: ' + toFaDigits(ports) + '.'; }
		}
	];

	/* Strictly skip technical / identifier strings (IPs, MACs, URLs, RF dBm/MHz, versions, bare numbers) */
	var SKIP_VALUE_RE = /^(?:https?:\/\/\S+|v\d+(?:\.\d+)+(?:-[\w.]+)?|(?:[0-9a-f]{2}:){5}[0-9a-f]{2}|(?:\d{1,3}\.){3}\d{1,3}(?:\/\d{1,2})?|[0-9a-f]{0,4}:[0-9a-f:]{3,}|-?\d+(?:\.\d+)?\s*(?:dBm|dBi|dB|kHz|MHz|GHz|Mbit\/s|Gbit\/s|Kbit\/s|bps)|-?\d+(?:[.,]\d+)?)$/i;

	var SKIP_ANCESTOR_SELECTOR = 'code, pre, script, style, noscript, svg, textarea, kbd, samp, var, .nilia-cl-mono, .mono, .nilia-lang-btn, .proton-log-viewer, #command-output, .nilia-diag-pre, .nilia-qr-pass, .nilia-qr-ssid, .nilia-brand-text, .login-brand-name, .nilia-pw2b-title, [data-nilia-no-i18n], [contenteditable="true"]';

	var TRANSLATED_ATTRS = ['placeholder', 'title', 'data-nilia-tip', 'aria-label'];

	function translateRaw(str) {
		if (typeof str !== 'string') return str;
		if (currentLang !== 'fa') return str;
		var trimmed = str.trim();
		if (!trimmed || trimmed.length > 1200) return str;
		if (SKIP_VALUE_RE.test(trimmed)) return str;

		var hit = FA_DICT[trimmed];
		if (!hit) {
			var collapsed = trimmed.replace(/\s+/g, ' ');
			if (collapsed !== trimmed && FA_DICT[collapsed]) {
				hit = FA_DICT[collapsed];
			} else if (trimmed.charAt(trimmed.length - 1) === ':') {
				var base = trimmed.slice(0, -1).trim();
				if (FA_DICT[base]) hit = FA_DICT[base] + ':';
			}
		}
		if (!hit) {
			for (var i = 0; i < FA_PATTERNS.length; i++) {
				var m = trimmed.match(FA_PATTERNS[i].re);
				if (m) {
					hit = FA_PATTERNS[i].fn.apply(null, m);
					break;
				}
			}
		}
		if (!hit) {
			var inlineConverted = replaceInlineDates(trimmed);
			if (inlineConverted !== trimmed) hit = inlineConverted;
		}
		if (!hit) return str;

		hit = replaceInlineDates(hit);

		/* Preserve original leading & trailing whitespace */
		var lead = str.match(/^\s*/)[0];
		var trail = str.match(/\s*$/)[0];
		return lead + hit + trail;
	}

	function t(key) {
		if (typeof key !== 'string') return key;
		return translateRaw(key);
	}

	function isProtectedElement(el) {
		if (!el || el.nodeType !== 1) return false;
		var tag = el.tagName;
		if (tag === 'CODE' || tag === 'PRE' || tag === 'SCRIPT' || tag === 'STYLE' ||
			tag === 'NOSCRIPT' || tag === 'SVG' || tag === 'TEXTAREA' || tag === 'INPUT' ||
			tag === 'KBD' || tag === 'SAMP' || tag === 'VAR') {
			return true;
		}
		if (typeof el.closest === 'function' && el.closest(SKIP_ANCESTOR_SELECTOR)) {
			return true;
		}
		return false;
	}

	var ISO_DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}(?:[T\s]+\d{2}:\d{2}(?::\d{2})?)?(?:\s*(?:UTC|GMT))?$/;
	var LTR_INPUT_VAL_RE = /^(?:\/[\w./~:@+-]*|https?:\/\/\S+|(?:\d{1,3}\.){3}\d{1,3}(?:\/\d{1,2})?|(?:[0-9a-f]{2}:){5}[0-9a-f]{2})$/i;
	var FA_LETTER_RE = /[\u0600-\u06FF]/;

	function patchReadonlyDateInput(el) {
		if (!el || el.tagName !== 'INPUT' || !el.readOnly || currentLang !== 'fa') return;
		var desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
		if (!desc || !desc.get || !desc.set) return;
		var cur = desc.get.call(el);
		var isLocalTime = (el.id === 'localtime');
		if (!isLocalTime && (!cur || !ISO_DATE_ONLY_RE.test(cur.trim()))) return;
		if (cur && ISO_DATE_ONLY_RE.test(cur.trim())) {
			var fa = translateRaw(cur);
			if (fa !== cur) {
				desc.set.call(el, fa);
				el.setAttribute('dir', 'ltr');
			}
		}
		if (el.__niliaDateInputPatched) return;
		el.__niliaDateInputPatched = true;
		Object.defineProperty(el, 'value', {
			configurable: true,
			get: function () { return desc.get.call(this); },
			set: function (v) {
				var str = v == null ? '' : String(v);
				var next = (currentLang === 'fa' && ISO_DATE_ONLY_RE.test(str.trim())) ? translateRaw(str) : str;
				if (next !== str) this.setAttribute('dir', 'ltr');
				desc.set.call(this, next);
			}
		});
	}

	function patchSectionHeading(el) {
		if (!el || currentLang !== 'fa') return;
		if (el.tagName !== 'H1' && el.tagName !== 'H2') return;
		if (!el.parentElement || el.parentElement.id !== 'maincontent') return;
		var desc = Object.getOwnPropertyDescriptor(Node.prototype, 'textContent');
		if (!desc || !desc.get || !desc.set) return;
		if (!el.__niliaHeadingPatched) {
			el.__niliaHeadingPatched = true;
			Object.defineProperty(el, 'textContent', {
				configurable: true,
				get: function () { return desc.get.call(this); },
				set: function (v) {
					var next = (currentLang === 'fa' && typeof v === 'string') ? translateRaw(v) : v;
					if (desc.get.call(this) === next) return;
					desc.set.call(this, next);
				}
			});
		}
		var cur = desc.get.call(el);
		if (typeof cur === 'string' && cur.trim()) {
			var fa = translateRaw(cur);
			if (fa !== cur) desc.set.call(el, fa);
		}
	}

	function translateElementAttrs(el) {
		if (!el || el.nodeType !== 1) return;
		if (el.hasAttribute('data-nilia-no-i18n')) return;
		var tag = el.tagName;
		if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'CODE' || tag === 'PRE') return;

		if (tag === 'INPUT') {
			if (el.readOnly) {
				patchReadonlyDateInput(el);
			} else {
				var itype = (el.type || '').toLowerCase();
				if (itype === 'button' || itype === 'reset' || itype === 'submit') {
					var btnVal = el.value;
					if (btnVal) {
						var btnNext = translateRaw(btnVal);
						if (btnNext !== btnVal) el.value = btnNext;
					}
				} else if (currentLang === 'fa' && (!itype || itype === 'text' || itype === 'url' || itype === 'search') && !el.hasAttribute('dir')) {
					var rawInVal = (el.value || el.getAttribute('value') || '').trim();
					if (rawInVal && LTR_INPUT_VAL_RE.test(rawInVal)) {
						el.setAttribute('dir', 'ltr');
						el.style.textAlign = 'right';
					}
				}
			}
		} else if ((tag === 'H1' || tag === 'H2') && el.parentElement && el.parentElement.id === 'maincontent') {
			patchSectionHeading(el);
		} else if (el.classList && el.classList.contains('node-actions') && currentLang === 'fa') {
			el.style.gap = '10px';
			el.style.marginInlineStart = '8px';
			el.style.marginLeft = '';
		}

		for (var i = 0; i < TRANSLATED_ATTRS.length; i++) {
			var attr = TRANSLATED_ATTRS[i];
			if (!el.hasAttribute(attr)) continue;
			var val = el.getAttribute(attr);
			if (!val) continue;
			var next = translateRaw(val);
			if (next !== val) {
				el.setAttribute(attr, next);
			}
		}
	}

	function translateTextNode(node) {
		if (!node || node.nodeType !== 3) return;
		var parent = node.parentElement;
		if (!parent || isProtectedElement(parent)) return;
		var val = node.nodeValue;
		if (!val || !val.trim()) return;
		var trimmed = val.trim();
		if (parent.tagName === 'A' && parent.parentElement && parent.parentElement.classList && parent.parentElement.classList.contains('node-actions')) {
			var onclick = parent.getAttribute('onclick') || '';
			if (trimmed === 'Edit' && onclick.indexOf('to_edit_node') !== -1) {
				node.nodeValue = 'ویرایش سرور';
				return;
			}
			if (trimmed === 'Log' && (onclick.indexOf('get_redir_log') !== -1 || onclick.indexOf('get_socks_log') !== -1)) {
				node.nodeValue = 'مشاهده گزارش';
				return;
			}
		}
		var isPureDateTime = ISO_DATE_ONLY_RE.test(trimmed) && /\d{2}:\d{2}/.test(trimmed);
		var next = translateRaw(val);
		if (next !== val) {
			node.nodeValue = next;
			if (isPureDateTime) {
				parent.setAttribute('dir', 'ltr');
			} else if (FA_LETTER_RE.test(next) && parent.closest && parent.closest('.nilia-pw2b-num')) {
				var numCell = parent.closest('.nilia-pw2b-num');
				if (numCell) numCell.style.direction = 'rtl';
			}
		}
	}

	function translateNode(root) {
		if (currentLang !== 'fa' || !root) return;
		if (root.nodeType === 3) {
			translateTextNode(root);
			return;
		}
		if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;

		if (root.nodeType === 1) {
			translateElementAttrs(root);
			if (isProtectedElement(root)) return;
		}

		var doc = root.ownerDocument || document;
		var walker = doc.createTreeWalker(
			root,
			NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
			{
				acceptNode: function (n) {
					if (n.nodeType === 1) {
						translateElementAttrs(n);
						if (isProtectedElement(n)) return NodeFilter.FILTER_REJECT;
						return NodeFilter.FILTER_SKIP;
					}
					return NodeFilter.FILTER_ACCEPT;
				}
			}
		);
		var cur;
		while ((cur = walker.nextNode())) {
			translateTextNode(cur);
		}
	}

	/* Hook window.protonT, window.L.tr, and window._ cleanly */
	function hookTranslators() {
		if (typeof window.protonT === 'function' && !window.protonT.__niliaI18nWrapped) {
			var origProtonT = window.protonT;
			var wrappedProtonT = function (key) {
				if (currentLang === 'fa' && typeof key === 'string') {
					var fa = translateRaw(key);
					if (fa !== key) return fa;
				}
				return origProtonT.apply(this, arguments);
			};
			wrappedProtonT.__niliaI18nWrapped = true;
			window.protonT = wrappedProtonT;
		}

		if (window.L && typeof window.L.tr === 'function' && !window.L.tr.__niliaI18nWrapped) {
			var origTr = window.L.tr;
			var wrappedTr = function (key) {
				if (currentLang === 'fa' && typeof key === 'string') {
					var fa = translateRaw(key);
					if (fa !== key) return fa;
				}
				return origTr.apply(this, arguments);
			};
			wrappedTr.__niliaI18nWrapped = true;
			window.L.tr = wrappedTr;
		}

		if (typeof window._ === 'function' && !window._.__niliaI18nWrapped) {
			var origUnder = window._;
			var wrappedUnder = function (key) {
				if (currentLang === 'fa' && typeof key === 'string') {
					var fa = translateRaw(key);
					if (fa !== key) return fa;
				}
				return origUnder.apply(this, arguments);
			};
			wrappedUnder.__niliaI18nWrapped = true;
			window._ = wrappedUnder;
		}
	}

	/* 1-click EN / فا language pill button */
	function syncLangButton(btn) {
		if (!btn) return;
		var isFa = currentLang === 'fa';
		btn.textContent = isFa ? 'EN' : 'فا';
		var tip = isFa ? 'Switch language to English (LTR)' : 'تغییر زبان به فارسی (RTL)';
		btn.setAttribute('aria-label', tip);
		btn.setAttribute('data-nilia-tip', tip);
		btn.setAttribute('data-lang-target', isFa ? 'en' : 'fa');
		btn.removeAttribute('title');
	}

	function createLangButton(extraClass) {
		var btn = document.createElement('button');
		btn.type = 'button';
		btn.className = extraClass ? ('nilia-lang-btn ' + extraClass) : 'nilia-lang-btn';
		btn.setAttribute('data-nilia-no-i18n', '1');
		syncLangButton(btn);
		btn.addEventListener('click', function (ev) {
			ev.preventDefault();
			ev.stopPropagation();
			toggleLang();
		});
		return btn;
	}

	function injectLangButtons() {
		/* 1. Top Navigation Bar (#menubar-inner, right next to .nilia-theme-btn) */
		var menubarInner = document.getElementById('menubar-inner');
		if (menubarInner) {
			var topBtn = menubarInner.querySelector('.nilia-lang-btn');
			var themeBtn = menubarInner.querySelector('.nilia-theme-btn') || document.getElementById('proton-mode-toggle');
			if (!topBtn) {
				topBtn = createLangButton('nilia-topbar-lang-btn');
				if (themeBtn && themeBtn.parentNode === menubarInner) {
					themeBtn.insertAdjacentElement('afterend', topBtn);
				} else {
					var widthBtn = document.getElementById('proton-width-toggle');
					var indicators = document.getElementById('indicators');
					var anchor = widthBtn || indicators;
					if (anchor && anchor.parentNode === menubarInner) {
						menubarInner.insertBefore(topBtn, anchor);
					} else {
						menubarInner.appendChild(topBtn);
					}
				}
			} else if (themeBtn && themeBtn.parentNode === menubarInner && themeBtn.nextElementSibling !== topBtn) {
				themeBtn.insertAdjacentElement('afterend', topBtn);
			}
			syncLangButton(topBtn);
		}

		/* 2. Login Card Top Bar (.login-topbar, right next to .login-theme-toggle) */
		var loginTopbar = document.querySelector('.login-topbar');
		if (loginTopbar) {
			var loginBtn = loginTopbar.querySelector('.nilia-lang-btn');
			var actionsWrap = loginTopbar.querySelector('.login-topbar-actions');
			var loginThemeBtn = loginTopbar.querySelector('.login-theme-toggle');
			if (!loginBtn) {
				loginBtn = createLangButton('nilia-login-lang-btn');
				if (actionsWrap) {
					if (loginThemeBtn && loginThemeBtn.parentNode === actionsWrap) {
						actionsWrap.insertBefore(loginBtn, loginThemeBtn);
					} else {
						actionsWrap.appendChild(loginBtn);
					}
				} else if (loginThemeBtn && loginThemeBtn.parentNode === loginTopbar) {
					loginTopbar.insertBefore(loginBtn, loginThemeBtn);
				} else {
					loginTopbar.appendChild(loginBtn);
				}
			}
			syncLangButton(loginBtn);
		}
	}

	function setLang(next, opts) {
		var resolved = SUPPORTED[next] ? next : 'en';
		try {
			localStorage.setItem(STORAGE_KEY, resolved);
		} catch (e) {}
		currentLang = applyRootLang(resolved);
		var btns = document.querySelectorAll('.nilia-lang-btn');
		for (var i = 0; i < btns.length; i++) syncLangButton(btns[i]);
		if (!opts || opts.reload !== false) {
			window.location.reload();
		} else if (currentLang === 'fa' && document.body) {
			translateNode(document.body);
		}
		return currentLang;
	}

	function getLang() {
		return currentLang;
	}

	function toggleLang() {
		return setLang(currentLang === 'fa' ? 'en' : 'fa');
	}

	/* Batched MutationObserver for dynamic LuCI views when lang === 'fa' */
	var observerStarted = false;
	var dirtyNodes = [];
	var rafId = 0;

	function flushDirty() {
		rafId = 0;
		hookTranslators();
		injectLangButtons();
		if (currentLang !== 'fa') {
			dirtyNodes.length = 0;
			return;
		}
		var batch = dirtyNodes.splice(0, dirtyNodes.length);
		for (var i = 0; i < batch.length; i++) {
			translateNode(batch[i]);
		}
	}

	function scheduleNode(node) {
		if (!node) return;
		dirtyNodes.push(node);
		if (!rafId) {
			rafId = requestAnimationFrame(flushDirty);
		}
	}

	function startObserver() {
		if (observerStarted || !document.body) return;
		observerStarted = true;
		var mo = new MutationObserver(function (mutations) {
			var needButtons = false;
			for (var i = 0; i < mutations.length; i++) {
				var m = mutations[i];
				if (m.type === 'childList') {
					for (var j = 0; j < m.addedNodes.length; j++) {
						var n = m.addedNodes[j];
						if (n.nodeType === 1) {
							if (n.classList && (n.classList.contains('nilia-theme-btn') || n.id === 'proton-mode-toggle')) {
								needButtons = true;
							}
							if (currentLang === 'fa') scheduleNode(n);
						} else if (n.nodeType === 3 && currentLang === 'fa') {
							scheduleNode(n);
						}
					}
				} else if (m.type === 'characterData' && currentLang === 'fa') {
					scheduleNode(m.target);
				} else if (m.type === 'attributes' && currentLang === 'fa') {
					if (m.target && m.target.nodeType === 1 && !m.target.hasAttribute('data-nilia-no-i18n')) {
						translateElementAttrs(m.target);
					}
				}
			}
			if (needButtons) {
				injectLangButtons();
			}
		});

		var moOpts = {
			childList: true,
			subtree: true
		};
		if (currentLang === 'fa') {
			moOpts.characterData = true;
			moOpts.attributes = true;
			moOpts.attributeFilter = TRANSLATED_ATTRS;
		}
		mo.observe(document.body, moOpts);

		window.addEventListener('pagehide', function () {
			if (rafId) {
				cancelAnimationFrame(rafId);
				rafId = 0;
			}
			mo.disconnect();
		}, { once: true });
	}

	function boot() {
		hookTranslators();
		injectLangButtons();
		if (currentLang === 'fa') {
			if (document.title) {
				var parts = document.title.split(' | ');
				for (var i = 0; i < parts.length; i++) {
					parts[i] = translateRaw(parts[i]);
				}
				document.title = parts.join(' | ');
			}
			if (document.body) translateNode(document.body);
		}
		startObserver();

		var onSpa = function () {
			hookTranslators();
			injectLangButtons();
			if (currentLang === 'fa' && document.body) {
				translateNode(document.body);
				setTimeout(function () { translateNode(document.body); }, 120);
			}
		};
		window.addEventListener('proton-core-ready', onSpa);
		window.addEventListener('proton-spa-navigated', onSpa);
		window.addEventListener('niliacore-spa-navigated', onSpa);

		/* Catch late-mounted theme toggle in #menubar-inner */
		var tries = 0;
		var timer = setInterval(function () {
			tries++;
			hookTranslators();
			injectLangButtons();
			if (currentLang === 'fa' && document.body && tries <= 4) {
				translateNode(document.body);
			}
			var hasTheme = !!document.querySelector('#menubar-inner .nilia-theme-btn, .login-theme-toggle');
			if ((hasTheme && document.querySelector('.nilia-lang-btn')) || tries > 25) {
				clearInterval(timer);
			}
		}, 160);
	}

	/* Expose public API */
	window.NiliaI18n = {
		getLang: getLang,
		setLang: setLang,
		toggleLang: toggleLang,
		t: t,
		toJalali: toJalali,
		toFaDigits: toFaDigits,
		translateNode: translateNode
	};

	hookTranslators();

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', boot, { once: true });
	} else {
		boot();
	}
})();
