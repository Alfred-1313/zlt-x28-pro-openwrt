<div dir="rtl" align="center" style="text-align: center;">
  <p><a href="README.md"><strong>English</strong></a> &nbsp;|&nbsp; <a href="README.fa.md"><strong>فارسی</strong></a></p>
  <p><img src="assets/luci-theme-niliacore/root/www/luci-static/niliacore/img/favicon.svg" alt="NiliaCore Logo" width="112"></p>
  <h1 align="center" style="text-align: center;">مجموعه اختصاصی OpenWrt نیلیاکور برای مودم‌های ZLT X28 و X28 PRO</h1>
  <p align="center" style="text-align: center;">
    <strong>تجربه حرفه‌ای OpenWrt 23.05.5 &bull; قفل دکل و باند 4G/5G &bull; بنچمارک هوشمند پروکسی با اینستاگرام و یوتیوب واقعی &bull; مدیریت حجم سیم‌کارت &bull; ربات تلگرام و پیامک OTP &bull; آپدیت آنلاین تک‌کلیکی از گیت‌هاب</strong>
  </p>
  <p align="center" style="text-align: center;">
    <a href="https://github.com/ParhamGhafouri/zlt-x28-pro-openwrt/releases/latest"><img alt="Latest Release" src="https://img.shields.io/github/v/release/ParhamGhafouri/zlt-x28-pro-openwrt?label=Release&color=D99B26&style=flat-square&logo=github&logoColor=white"></a>&nbsp;<a href="https://t.me/parhaam"><img alt="Telegram" src="https://img.shields.io/badge/Telegram-%40parhaam-26A5E4?style=flat-square&logo=telegram&logoColor=white"></a>&nbsp;<a href="https://www.linkedin.com/in/parhaam/"><img alt="LinkedIn" src="https://img.shields.io/badge/LinkedIn-parhaam-0A66C2?style=flat-square&logo=linkedin&logoColor=white"></a>&nbsp;<a href="mailto:parham@live.com"><img alt="Email" src="https://img.shields.io/badge/Email-parham%40live.com-EA4335?style=flat-square&logo=gmail&logoColor=white"></a>&nbsp;<a href="https://parham.id.ir"><img alt="Website" src="https://img.shields.io/badge/Web-parham.id.ir-D99B26?style=flat-square"></a>
  </p>
</div>

---

<div dir="rtl">

> [!IMPORTANT]
> ### نصب اولیه نیازمند هماهنگی و ارسال دستگاه است
>
> مودم‌های **ZLT X28** و **ZLT X28 PRO** با فریم‌ور قفل‌شده کارخانه عرضه می‌شوند و نصب اولیه OpenWrt از طریق پنل وب فابریک امکان‌پذیر نیست.
>
> **برای نصب اولیه این نسخه اختصاصی روی مودم خود، لازم است ابتدا با من تماس بگیرید و دستگاه را ارسال یا تحویل دهید** تا ابتدا از پارتیشن‌های حیاتی و کالیبراسیون کارخانه (`nvram`، `nvdata`، `nvcfg`، `proinfo` و `misc`) بکاپ کامل گرفته شود، سپس فریم‌ور دو‌اسلاته (A/B) OpenWrt 23.05.5 فلش شده و کل مجموعه NiliaCore Pro Suite روی دستگاه نصب و تنظیم شود.
>
> **پس از نصب اولیه**، تمامی آپدیت‌های بعدی تم، ابزارها و امکانات جدید **به‌صورت آنلاین و تنها با یک کلیک** از منوی **`System → Boot & OTA`** انجام می‌شود و دیگر هرگز نیازی به ارسال مجدد دستگاه نخواهد بود.
>
> **راه‌های ارتباط با پرهام غفوری برای هماهنگی نصب:**
> - **تلگرام:** [@parhaam](https://t.me/parhaam)
> - **لینکدین:** [linkedin.com/in/parhaam](https://www.linkedin.com/in/parhaam/)
> - **ایمیل:** [parham@live.com](mailto:parham@live.com)
> - **وب‌سایت:** [parham.id.ir](https://parham.id.ir)

---

## ✨ امکانات کلیدی نسخه اختصاصی NiliaCore

- **رابط کاربری اختصاصی NiliaCore (تاریک و روشن) و منوبندی هوشمند:** طراحی مدرن با فونت فارسی Vazirmatn و DM Sans، **چیدمان منوی Frequency-First** (`Status → Network → VPN → Services → Statistics → System`)، نمایشگر زنده نسخه مجموعه (`NiliaCore v1.0.0`) در فوتر و صفحه ورود، **اعلان شناور سمت راست برای آپدیت جدید هنگام ورود**، نمایشگر دمای پردازنده، نشان‌های `Wi-Fi 6 · 2.4 / 5 GHz` و پشتیبانی کامل از هر دو مدل **ZLT X28** و **ZLT X28 PRO**.
- **PassWall 2 و تست پایداری بلندمدت پروکسی (`Services → Proxy Stability`):** شانت آماده تفکیک ترافیک ایران به همراه تست موازی همه سرورهای سابسکریپشن دلخواه روی **ریلز عمومی اینستاگرام و یوتیوب واقعی** بدون قطع شدن اینترنت کاربران. مرتب‌سازی دقیق بر اساس کمترین پکت‌لاس، حالت **Sticky Primary + Failover-Only** (جلوگیری از تغییر مداوم کشور و قفل شدن اکانت گوگل/اینستاگرام)، اجرای خودکار ۵ صبح و کاملاً مستقل از آپدیت‌های PassWall 2.
- **مدیریت حجم ماهانه سیم‌کارت و پرمصرف‌ترین دستگاه‌ها (`Status → SIM Quota & Traffic`):** شمارش دقیق مصرف دانلود/آپلود ماهانه بدون فرسودگی حافظه فلش، نمایش در صفحه اول، هشدار ۸۰٪ و ۹۵٪ و لیست پرمصرف‌ترین دستگاه‌های شبکه.
- **تاریخچه سیگنال 4G/5G و مشاور انتخاب باند/دکل (`Status → Signal & RF Advisor`):** نمودار ۲۴ ساعته RSRP/RSRQ، لیست دکل‌های همسایه و اسنپ‌شات سرعت اینترنت مستقیم برای مقایسه واقعی باندها و PCIها (در کنار قفل چندگانه EARFCN + PCI و قفل باند).
- **وای‌فای مهمان ایزوله + کارت QR آفلاین و محدودیت پهنای باند (`Network → Guest Wi-Fi` و `Bandwidth Limits & QoS`):** ساخت شبکه مهمان کاملاً ایزوله روی ساب‌نت `192.168.79.0/24` (بدون دسترسی به شبکه خانه، پنل مودم و SSH) با تولید کد QR کاملاً آفلاین، در کنار **محدودیت سرعت هر دستگاه و QoS ضدلگ (`fq_codel`)**.
- **ربات تلگرام، دریافت پیامک‌های OTP سیم‌کارت و هشدار لحظه‌ای (`Services → Telegram & Alerts`):** کنترل از راه دور با دستورات `/status`، `/signal`، `/quota`، `/sms`، `/bench`، `/switch` و ارسال خودکار پیامک‌های کد تایید سیم‌کارت، هشدار حجم، دما، Failover و اتصال دستگاه جدید با امنیت کامل (محدود به Chat ID مجاز).
- **مجموعه کامل سرویس‌ها و VPN:** شامل **AdBlock Fast** (۱۵ لیست فیلتر تبلیغات و بدافزار هماهنگ با DNS پَس‌وال ۲)، **تلفنی (پیامک و دفترچه تلفن)**، **مانیتور مصرف شبکه (`nlbw`)**، **ترمینال وب امن (`ttyd`)**، **UPnP**، **Wake on LAN**، **Watchcat**، **WireGuard** و **OpenVPN**.
- **نگهبان بوت دو‌اسلاته (A/B) و آپدیت تک‌کلیکی از گیت‌هاب (`System → Boot & OTA`):** بررسی سلامت اسلات‌های A و B (فقط‌خواندنی و ایمن)، دکمه **`Download misc Backup`** برای دانلود مستقیم بکاپ پارتیشن `misc` روی کامپیوتر از طریق مرورگر (**بدون اشغال و فرسودگی حافظه فلش مودم**)، نمایش قالب‌بندی‌شده تغییرات نسخه (**Changelog**) و دریافت آپدیت‌های جدید با تایید `SHA-256` و قابلیت بازگشت (Rollback) بدون دست زدن به تنظیمات و سابسکریپشن‌های کاربر.
- **عیب‌یابی دوحالته (`Network → Diagnostics`):** امکان تست روی **اینترنت مستقیم سیم‌کارت (پیش‌فرض با دور زدن PassWall 2)** یا **از مسیر تونل PassWall 2** (تست تاخیر TCP/HTTPS، نمایش IP خروجی و مسیر تا سرور پروکسی).

---

## 📸 تصاویر واقعی محیط سیستم (`1440×900`)

<p align="center"><img src="docs/screenshots/overview-dark.png" alt="Status Overview" width="900"></p>
<p align="center"><img src="docs/screenshots/proxy-stability-dark.png" alt="Proxy Stability" width="900"></p>
<p align="center"><img src="docs/screenshots/sim-quota-dark.png" alt="SIM Quota" width="900"></p>
<p align="center"><img src="docs/screenshots/rf-advisor-dark.png" alt="RF Advisor" width="900"></p>
<p align="center"><img src="docs/screenshots/guest-wifi-dark.png" alt="Guest Wi-Fi QR" width="900"></p>
<p align="center"><img src="docs/screenshots/telegram-alerts-dark.png" alt="Telegram Bot" width="900"></p>
<p align="center"><img src="docs/screenshots/boot-ota-dark.png" alt="Boot Guard & OTA" width="900"></p>
<p align="center"><img src="docs/screenshots/diagnostics-dark.png" alt="Dual-Mode Diagnostics" width="900"></p>

</div>
