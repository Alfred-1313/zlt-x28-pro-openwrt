**[دانلود بستهٔ پنل این فورک](https://github.com/Alfred-1313/zlt-x28-pro-openwrt/releases/latest)** · [راهنمای فارسی](docs/routing-fa.md) · این بسته برای تغییر رابط است. آن را به‌عنوان فریمور فلش نکنید.

<div dir="rtl" align="center" style="text-align: center;">
  <p><a href="README.md"><strong>English</strong></a> &nbsp;|&nbsp; <a href="README.fa.md"><strong>فارسی</strong></a></p>
  <p><img src="assets/luci-theme-niliacore/root/www/luci-static/niliacore/img/favicon.svg" alt="NiliaCore Logo" width="112"></p>
  <h1 align="center" style="text-align: center;">مجموعه اختصاصی OpenWrt نیلیاکور برای مودم‌های ZLT X28 و X28 PRO</h1>
  <p align="center" style="text-align: center;">
    <strong>فریم‌ور حرفه‌ای 5G CPE &bull; رابط کاربری دوزبانه EN/فا (راست‌به‌چپ) &bull; قفل چندگانه دکل و باند 4G/5G &bull; بنچمارک هوشمند پروکسی با اینستاگرام و یوتیوب واقعی &bull; مدیریت حجم و استعلام باقیمانده سیم‌کارت &bull; ربات تلگرام و پیامک OTP &bull; آپدیت آنلاین تک‌کلیکی از گیت‌هاب</strong><br>
    <em>تجربه پایدار و حرفه‌ای OpenWrt 23.05.5 مهندسی‌شده اختصاصی برای خانواده مودم‌های 5G مدل ZLT X28 و ZLT X28 PRO.</em>
  </p>
  <p align="center" style="text-align: center;">
    <a href="https://github.com/Alfred-1313/zlt-x28-pro-openwrt/releases/latest"><img alt="Panel stable" src="https://img.shields.io/badge/Panel-stable-D99B26?label=Release&color=D99B26&style=flat-square&logo=github&logoColor=white"></a>&nbsp;<a href="#hardware-compatibility"><img alt="OpenWrt 23.05.5" src="https://img.shields.io/badge/OpenWrt-23.05.5%20%2F%20ARMv8-00B5E2?style=flat-square&logo=openwrt&logoColor=white"></a>&nbsp;<a href="#hardware-compatibility"><img alt="ZLT X28 / X28 PRO" src="https://img.shields.io/badge/Supported-ZLT%20X28%20%26%20X28%20PRO-1F2937?style=flat-square"></a>&nbsp;<a href="#bilingual-ui"><img alt="Bilingual EN / FA" src="https://img.shields.io/badge/UI-Bilingual%20EN%20%2F%20%D9%81%D8%A7-8B5CF6?style=flat-square"></a>&nbsp;<a href="#boot-ota"><img alt="SHA-256 Verified OTA" src="https://img.shields.io/badge/OTA-SHA--256%20Verified-16A34A?style=flat-square"></a><br>
    <a href="https://t.me/parhaam"><img alt="Telegram" src="https://img.shields.io/badge/Telegram-%40parhaam-26A5E4?style=flat-square&logo=telegram&logoColor=white"></a>&nbsp;<a href="https://www.linkedin.com/in/parhaam/"><img alt="LinkedIn" src="https://img.shields.io/badge/LinkedIn-parhaam-0A66C2?style=flat-square&logo=linkedin&logoColor=white"></a>&nbsp;<a href="mailto:parham@live.com"><img alt="Email" src="https://img.shields.io/badge/Email-parham%40live.com-EA4335?style=flat-square&logo=gmail&logoColor=white"></a>&nbsp;<a href="https://parham.id.ir"><img alt="Website" src="https://img.shields.io/badge/Web-parham.id.ir-D99B26?style=flat-square"></a>
  </p>
  <p align="center" style="text-align: center;">
    <sub><strong>نسخه رسمی v1.0.0</strong> &bull; بدون دستکاری پکیج اصلی PassWall 2 &bull; ایمن برای بوت دو‌اسلاته A/B &bull; آماده نصب آفلاین &bull; اسنپ‌شات بازگشت خودکار (Rollback)</sub>
  </p>
</div>

---

<div dir="rtl">

> [!IMPORTANT]
> ### نصب اولیه — نیازمند فلش سخت‌افزاری است (ابتدا هماهنگ کنید)
>
> مودم‌های **ZLT X28** و **ZLT X28 PRO** با فریم‌ور قفل‌شده کارخانه و ساختار بوت MediaTek MT6890 عرضه می‌شوند و نصب اولیه OpenWrt از طریق پنل وب فابریک امکان‌پذیر نیست.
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

## ⚡ چرا فریم‌ور فابریک ZLT X28 را جایگزین کنیم؟

مودم‌های **ZLT X28** و **ZLT X28 PRO** از سخت‌افزار پرچمدار 5G بهره می‌برند — مودم MediaTek **MT6890 / T750** با پشتیبانی از `5G ENDC (n78)`، وای‌فای ۶ (**MT7915**) و پورت **2.5GbE** — اما فریم‌ور قفل‌شده و محدود کارخانه بخش بزرگی از توان این دستگاه را هدر می‌دهد. **مجموعه OpenWrt نیلیاکور** تمام محدودیت‌های فریم‌ور فابریک را برطرف کرده و همه تنظیمات و امکانات را در برابر ریبوت و آپدیت‌های بعدی حفظ می‌کند.

| قابلیت | محدودیت‌های فریم‌ور فابریک ZLT X28 / X28 PRO | مجموعه اختصاصی NiliaCore X28 Pro OpenWrt (`v1.0.0`) |
| :--- | :--- | :--- |
| **پروکسی شفاف و تفکیک ترافیک** | ❌ سیستم‌عامل قفل‌شده بدون `PassWall 2`، `Xray` یا `Sing-box`؛ هر گوشی/تلویزیون/کنسول نیاز به VPN جداگانه دارد | ✅ **PassWall 2 (`Xray` / `Sing-box`)** آماده با شانت تفکیک ترافیک ایران، بنچمارک واقعی اینستاگرام/یوتیوب (**Proxy Stability**)، حالت Sticky Primary + Failover و نگهبان بازگشت خودکار به اینترنت مستقیم |
| **مسدودسازی تبلیغات در سطح روتر** | ❌ ندارد — تبلیغات، ردیاب‌ها و لینک‌های مخرب روی تمام دستگاه‌ها لود می‌شوند | ✅ **AdBlock Fast** با ۱۵ لیست معتبر (HaGeZi Multi PRO، TIF، بدافزار و PersianBlocker) کاملاً هماهنگ با DNS پَس‌وال ۲ |
| **پروتکل‌های VPN (WireGuard / OpenVPN)** | ❌ پشتیبانی نمی‌شود یا بسیار محدود و ناکارآمد است | ✅ پشتیبانی کامل از **WireGuard** و **OpenVPN** به‌صورت یکپارچه در پنل LuCI (`Network → OpenVPN` و `Status → WireGuard`) |
| **محدودیت پهنای باند و QoS هر دستگاه** | ❌ امکان محدود کردن سرعت کاربران یا کاهش لگ شبکه وجود ندارد | ✅ صفحه اختصاصی **`Network → Bandwidth Limits & QoS`** با الگوریتم ضدلگ `fq_codel` و محدودیت دقیق دانلود/آپلود برای هر دستگاه |
| **ربات تلگرام و هاب پیامک و سیم‌کارت** | ❌ برای خواندن پیامک‌های کد تایید سیم‌کارت باید به شبکه خانه وصل شوید و وارد صفحه قدیمی و محدود پیامک شوید (بدون کپی کد OTP، وب‌هوک یا فوروارد) | ✅ **`Services → SMS & SIM Hub`** (اینباکس و ارسال پیامک 5G، کپی تک‌کلیکی کد OTP، دفترچه تلفن و API/Webhook) در کنار **`Services → Telegram & Alerts`** برای فوروارد لحظه‌ای پیامک‌های OTP و کنترل از راه دور (`/status`، `/signal`، `/sms`، `/switch`) |
| **DNS پویا (DDNS) و روشن کردن زمان‌بندی‌شده (WoL)** | ❌ محدود به چند سرویس قدیمی DDNS (بدون کلودفلر)؛ بدون زمان‌بندی خودکار Wake on LAN | ✅ **`Services → Dynamic DNS`** (پشتیبانی از Cloudflare و +۹۰ سرویس‌دهنده، غیرفعال در حالت پیش‌فرض برای مصرف صفر) و **`Services → Wake on LAN`** (روشن کردن فوری + زمان‌بندی تکرارشونده با `cron`/`etherwake` و الگوهای شنبه–چهارشنبه و دوشنبه–جمعه بدون مصرف رم پس‌زمینه) |
| **وای‌فای مهمان ایزوله و کد QR** | ❌ شبکه مهمان ناامن یا بدون کد QR آفلاین | ✅ **وای‌فای مهمان ایزوله تک‌کلیکی** (`192.168.79.0/24`، مسدودسازی کامل LAN/LuCI/SSH) به همراه تولید **کد QR کاملاً آفلاین SVG** |
| **تاریخچه سیگنال 4G/5G و مشاور دکل** | ❌ فقط اعداد لحظه‌ای — بدون نمودار ۲۴ ساعته یا مقایسه واقعی باندها و دکل‌ها | ✅ **`Status → Signal & RF Advisor`** با نمودار ۲۴ ساعته `5G ENDC (n78)` / LTE (RSRP/RSRQ/SINR)، لیست دکل‌های همسایه و اسنپ‌شات سرعت اینترنت مستقیم |
| **قفل دکل و باند (Cell & Band Lock)** | ❌ قفل تک‌دکل ناپایدار یا بدون بازیابی خودکار | ✅ **قفل چندگانه `EARFCN + PCI`** (با اولویت‌بندی، Failover و بازیابی `CFUN=0/1`)، قفل کامل باندهای 4G/5G و اسکنر زنده PLMN |
| **استعلام باقیمانده بسته و اعتبار سیم‌کارت** | ❌ نیاز به خارج کردن سیم‌کارت یا دستورات پیچیده AT | ✅ یکپارچه در **`Status → SIM Quota & Traffic`**: تشخیص خودکار اپراتور (**ایرانسل، همراه اول، رایتل، شاتل موبایل**)، خواندن رایگان پیامک‌های باقیمانده از اینباکس، استعلام تک‌کلیکی پیامکی (`8080 همراه اول` و سرشماره دلخواه) و کنسول زنده **USSD** |
| **عیب‌یابی شبکه (Diagnostics)** | ❌ ابزار پینگ ساده بدون تفکیک مسیر مستقیم و پروکسی | ✅ **عیب‌یابی دوحالته**: **اینترنت مستقیم سیم‌کارت (پیش‌فرض با دور زدن PassWall 2 و DNS محلی)** و **از مسیر PassWall 2** (تاخیر تونل، IP/کشور خروجی و مسیر سرور) |
| **سلامت بوت، بکاپ و آپدیت آنلاین** | ❌ بدون نمایش وضعیت اسلات A/B، بدون بکاپ امن `misc` و بدون آپدیت‌های مستمر | ✅ **نگهبان بوت دو‌اسلاته A/B**، دکمه **`Download misc Backup` مستقیم روی کامپیوتر (بدون فرسودگی فلش مودم)**، بکاپ چرخشی و **آپدیت تک‌کلیکی از گیت‌هاب با تایید SHA-256 و Rollback** |
| **رابط کاربری، منوبندی و زبان** | ❌ رابط قدیمی، شلوغ و تک‌زبانه | ✅ **تم تاریک و روشن NiliaCore** با تغییر زبان تک‌کلیکی **دوزبانه `EN / فا` (راست‌به‌چپ با فونت `Vazirmatn`)** در صفحه ورود و نوار بالا، **منوبندی Frequency-First** و اعلان آپدیت هنگام ورود |

<p align="center">
  <strong>دسترسی سریع:</strong>&nbsp;
  <a href="#services-stack">سرویس‌ها و VPN</a> &bull;
  <a href="#overview-ui">نمای کلی</a> &bull;
  <a href="#bilingual-ui">رابط دوزبانه EN / فا</a> &bull;
  <a href="#proxy-stability">پایداری پروکسی</a> &bull;
  <a href="#sim-quota">حجم و استعلام سیم‌کارت</a> &bull;
  <a href="#rf-advisor">سیگنال 5G و مشاور دکل</a> &bull;
  <a href="#guest-wifi">وای‌فای مهمان QR</a> &bull;
  <a href="#sms-hub">هاب پیامک و سیم‌کارت</a> &bull;
  <a href="#telegram-bot">ربات تلگرام</a> &bull;
  <a href="#boot-ota">نگهبان بوت و OTA</a> &bull;
  <a href="#diagnostics">عیب‌یابی دوحالته</a> &bull;
  <a href="#hardware-compatibility">سخت‌افزار</a>
</p>

---

<h2 id="services-stack">🧩 مجموعه کامل سرویس‌ها و VPN</h2>

تمام سرویس‌های کلیدی شبکه به‌صورت پیش‌فرض تنظیم، از نظر رم بهینه‌سازی (`192 MiB LZ4 ZRAM` + توزیع چند‌هسته‌ای RPS) و با **چیدمان هوشمند Frequency-First** (`Status → Network → Services → Statistics → System` با `OpenVPN` زیر منوی `Network`) مرتب شده‌اند:

| دسته‌بندی | ماژول‌ها و امکانات یکپارچه‌شده |
| :--- | :--- |
| **پروکسی و مسیریابی هوشمند** | **PassWall 2** (شانت آماده `Xray` / `Sing-box` برای تفکیک ایران و تبلیغات، آپدیت خودکار روزانه ۵ صبح GeoIP/GeoSite و سابسکریپشن، نجات SNI شکن، نگهبان بازگشت به اینترنت مستقیم) &bull; **Proxy Stability** (بنچمارک موازی اینستاگرام و یوتیوب واقعی + Sticky Primary) |
| **پروتکل‌های VPN** | **WireGuard** (سریع در سطح کرنل + مانیتور وضعیت) &bull; **OpenVPN** (کلاینت و سرور کامل در پنل LuCI) |
| **امنیت، فیلترینگ و QoS** | **AdBlock Fast** (۱۵ لیست معتبر هماهنگ با DNS پَس‌وال ۲) &bull; **Bandwidth Limits & QoS** (`fq_codel` ضدلگ + محدودیت سرعت هر دستگاه) &bull; **وای‌فای مهمان ایزوله** (`192.168.79.0/24` + کد QR آفلاین) |
| **سلولار، پیامک و استعلام بسته** | **هاب پیامک و سیم‌کارت (`SMS & SIM Hub`)** (جایگزین بخش `Telephony`: اینباکس و ارسال پیامک 5G، کپی تک‌کلیکی OTP، دفترچه تلفن و HTTP API/Webhooks) &bull; **مدیریت حجم سیم‌کارت و پرمصرف‌ها** &bull; **استعلام باقیمانده بسته و اعتبار** (تشخیص خودکار ایرانسل/همراه اول/رایتل/شاتل، پارس پیامک اینباکس، ارسال تک‌کلیکی `8080` و کنسول USSD) &bull; **سیگنال `5G ENDC (n78)` و مشاور RF** &bull; **قفل چندگانه EARFCN+PCI و قفل باند** |
| **اتوماسیون، مانیتورینگ و ابزارها** | **ربات تلگرام و هشدارها** (رم بیکار صفر + فوروارد لحظه‌ای پیامک OTP) &bull; **DNS پویا (DDNS)** (`Services → Dynamic DNS`، کلودفلر و +۹۰ سرویس‌دهنده، غیرفعال پیش‌فرض برای بار صفر) &bull; **روشن کردن زمان‌بندی‌شده (Scheduled WoL)** (`Services → Wake on LAN` مبتنی بر `cron`/`etherwake` با الگوهای شنبه–چهارشنبه و دوشنبه–جمعه و رم پس‌زمینه صفر) &bull; **مانیتور مصرف شبکه (`nlbw`)** &bull; **ترمینال وب امن (`ttyd` روی HTTPS)** &bull; **UPnP** (حالت امن برای گیمینگ NAT2) &bull; **Watchcat** (بازیابی هوشمند WAN بدون ریبوت لوپ) &bull; **نگهبان بوت A/B و آپدیت تک‌کلیکی OTA** |

---

## 🔍 تور تصویری امکانات (`1440×900`)

<h3 id="overview-ui">۱. رابط کاربری NiliaCore و تله‌متری سیستم</h3>

تجربه یکپارچه تاریک و روشن با **منوبندی Frequency-First** (`Status → Network → Services → Statistics → System` همراه با `OpenVPN` زیر `Network`)، نمایش زنده نسخه مجموعه (`NiliaCore v1.0.0`) در صفحه ورود و فوتر، **اعلان شناور سمت راست برای آپدیت جدید هنگام ورود**، تشخیص خودکار مدل دقیق سخت‌افزار (**ZLT X28** و **ZLT X28 PRO**)، نمایش دمای پردازنده، نشان‌های خوانای `Wi-Fi 6 · 2.4 / 5 GHz` و نوار مصرف حجم سیم‌کارت در صفحه `Status → Overview`.

<p align="center">
  <img src="docs/screenshots/overview-dark.png" alt="نمای کلی سیستم و تله‌متری سخت‌افزار در تم تاریک نیلیاکور" width="940">
  <br>
  <em>صفحه Status Overview با نمایش زنده وضعیت سخت‌افزار، دمای پردازنده و کارت‌های وای‌فای ۶ در حالت تاریک NiliaCore.</em>
</p>

---

<h3 id="bilingual-ui">۲. رابط کاربری کامل دوزبانه فارسی (RTL) و انگلیسی (LTR)</h3>

تغییر لحظه‌ای زبان کل پنل بین **انگلیسی (LTR)** و **فارسی (راست‌به‌چپ با فونت استاندارد `Vazirmatn`)** تنها با یک کلیک روی دکمه **`EN / فا`** هم در **صفحه ورود (Login)** و هم در **نوار منوی بالا** — بدون دستکاری پکیج‌های هسته OpenWrt.

<p align="center">
  <img src="docs/screenshots/overview-fa-dark.png" alt="رابط کاربری فارسی راست‌به‌چپ نیلیاکور" width="940">
  <br>
  <em>رابط کاربری کامل فارسی (RTL) با فونت <code>Vazirmatn</code>، منوهای راست‌چین و کلید تغییر زبان تک‌کلیکی <code>EN / فا</code>.</em>
</p>

---

<h3 id="proxy-stability">۳. تست پایداری بلندمدت پروکسی با رسانه واقعی (Proxy Stability)</h3>

پینگ تک‌بسته معمولاً پکت‌لاس سنگین روی ترافیک استریم واقعی را پنهان می‌کند. ابزار **Proxy Stability** تا ۳۲ سرور را به‌صورت موازی در بازه‌های ۳۰، ۶۰ یا ۱۲۰ ثانیه روی **ریلز عمومی اینستاگرام و یوتیوب واقعی** بدون قطع شدن ارتباط کاربران شبکه تست می‌کند.

<p align="center">
  <img src="docs/screenshots/proxy-stability-dark.png" alt="تست پایداری و بنچمارک پروکسی روی اینستاگرام و یوتیوب" width="940">
  <br>
  <em>بنچمارک موازی سرورهای هر سابسکریپشن با مرتب‌سازی دقیق بر اساس کمترین پکت‌لاس و حالت Sticky Primary + Failover.</em>
</p>

* **موتور Xray ایزوله (`sockopt.mark=255`):** روی پورت‌های جداگانه (`21101+`) اجرا می‌شود تا اتصال کاربران خانه یا دفتر هیچ اختلالی نبیند.
* **فیلتر بر اساس سابسکریپشن:** انتخاب هر سابسکریپشن دلخواه (یا همه سابسکریپشن‌ها) با رد کردن خودکار نودهای اطلاع‌رسانی حجم/انقضا.
* **Sticky Primary + Failover-Only:** جلوگیری از تغییر مداوم کشور و حساسیت امنیتی اکانت‌های گوگل و اینستاگرام؛ سوییچ خودکار ۵ صبح فقط در صورت افت یا پکت‌لاس بالای ۱۰٪ انجام می‌شود.
* **مقاوم در برابر آپدیت PassWall 2:** هیچ فایل فابریکی از پکیج PassWall 2 تغییر داده نمی‌شود.

---

<h3 id="sim-quota">۴. مدیریت حجم سیم‌کارت، پرمصرف‌ها و استعلام باقیمانده بسته (SMS / USSD)</h3>

مصرف ماهانه بسته اینترنت سیم‌کارت را رصد کنید، دستگاه‌های پرمصرف شبکه را لحظه‌ای ببینید و بدون خارج کردن سیم‌کارت از باقیمانده رسمی بسته و اعتبار اپراتور مطلع شوید.

<p align="center">
  <img src="docs/screenshots/sim-quota-dark.png" alt="مدیریت حجم سیم‌کارت، پرمصرف‌ها و استعلام باقیمانده بسته" width="940">
  <br>
  <em>شمارشگر حجم ماهانه سیم‌کارت، تفکیک مصرف هر دستگاه با <code>nlbwmon</code> و بخش یکپارچه استعلام باقیمانده (SMS و USSD).</em>
</p>

* **استعلام هوشمند باقیمانده بسته (`x28-balance`):** تشخیص خودکار اپراتور 4G/5G (**ایرانسل، همراه اول، رایتل، شاتل موبایل**).
* **خواندن رایگان پیامک اینباکس + استعلام تک‌کلیکی + کنسول USSD:** استخراج رایگان باقیمانده بسته از پیامک‌های دریافتی مودم، ارسال تک‌کلیکی پیامک استعلام (`8080 همراه اول` یا سرشماره دلخواه) و کنسول زنده اجرای کدهای USSD.
* **محافظت از حافظه فلش و هشدار خودکار:** تجمیع مصرف در رم و ذخیره حداکثر هر ۳۰ دقیقه یا ۵۰ مگابایت روی `/etc/x28-quota.json` همراه با هشدار ۸۰٪ و ۹۵٪ در تلگرام.

---

<h3 id="rf-advisor">۵. سیگنال 5G ENDC (`n78`) و مشاور انتخاب باند و دکل (RF Advisor)</h3>

به‌جای حدس زدن، باندهای `5G ENDC (n78)` و LTE و دکل‌های اطراف را با نمودار و تست سرعت مستقیم مقایسه کنید.

<p align="center">
  <img src="docs/screenshots/rf-advisor-dark.png" alt="تاریخچه سیگنال 5G ENDC n78 و مشاور انتخاب باند و دکل" width="940">
  <br>
  <em>تله‌متری زنده <code>5G ENDC (n78)</code> و LTE، نمودار ۲۴ ساعته RSRP/RSRQ/SINR، مقایسه سرعت باندها و لیست دکل‌های همسایه.</em>
</p>

* **پایش زنده `5G ENDC (n78)` و LTE:** نمایش دقیق نوع شبکه، باند، EARFCN/NR-ARFCN، PCI و شاخص‌های RSRP، RSRQ و SINR.
* **بافر ۲۴ ساعته سیگنال:** ثبت وضعیت دکل هر ۵ دقیقه و رسم نمودار سبک SVG بدون وابستگی خارجی.
* **اسنپ‌شات تک‌کلیکی سیگنال + سرعت اینترنت مستقیم:** ثبت همزمان قدرت سیگنال با پینگ و سرعت دانلود مستقیم اپراتور برای رتبه‌بندی دقیق قفل باند و PCI.

---

<h3 id="guest-wifi">۶. وای‌فای مهمان ایزوله و کارت کد QR آفلاین</h3>

تنها با یک کلیک شبکه مهمان مجزا بسازید بدون آنکه مهمان‌ها به دستگاه‌های خانه، NAS، پنل مودم یا SSH دسترسی داشته باشند.

<p align="center">
  <img src="docs/screenshots/guest-wifi-dark.png" alt="وای‌فای مهمان ایزوله و کد QR آفلاین" width="940">
  <br>
  <em>وای‌فای مهمان ایزوله روی ساب‌نت <code>192.168.79.0/24</code> با ایزولاسیون کلاینت‌ها، محدودیت سرعت اختیاری و کد QR کاملاً آفلاین SVG.</em>
</p>

* **ایزولاسیون کامل فایروال:** پل مجزای `br-guest` و زون `guest` با دسترسی صرفاً به DHCP، DNS و اینترنت (`guest → wan`).
* **تولید ۱۰۰٪ آفلاین QR:** ساخت استاندارد `WIFI:T:WPA;...` به‌صورت SVG در مرورگر بدون هیچ درخواست به سرور خارجی.

---

<h3 id="sms-hub">۷. هاب پیامک و سیم‌کارت (SMS &amp; SIM Hub: پیامک، کپی OTP، دفترچه تلفن و API)</h3>

جایگزین مدرن و اختصاصی بخش قدیمی `Telephony` در منوی **`Services → SMS & SIM Hub`** برای مدیریت حرفه‌ای پیامک‌های سیم‌کارت 5G، کدهای تایید، مخاطبین و وب‌هوک‌های HTTP.

<p align="center">
  <img src="docs/screenshots/sms-hub-dark.png" alt="هاب پیامک و سیم‌کارت نیلیاکور با ارسال پیامک، کپی تک‌کلیکی OTP و دفترچه تلفن" width="940">
  <br>
  <em>هاب پیامک و سیم‌کارت با شمارشگرهای زنده، ارسال پیامک 5G با شمارشگر کاراکتر فارسی UCS-2/GSM-7 و دکمه کپی تک‌کلیکی کد OTP.</em>
</p>

* **ارسال پیامک 5G با تکمیل خودکار:** انتخاب سریع گیرنده از دفترچه تلفن، شمارشگر زنده کاراکتر و تعداد پارت پیامک (GSM-7 و فارسی UCS-2) و اعلان شناور سمت راست.
* **اینباکس هوشمند و کپی تک‌کلیکی کد OTP:** جستجوی زنده و فیلتر (`همه / دریافتی / ارسالی`)، نمایش نام فرستنده از دفترچه تلفن، تشخیص خودکار کدهای تایید ۴ تا ۸ رقمی (فارسی و انگلیسی) با دکمه **`Copy OTP`** و پاسخ سریع (**`Reply`**).
* **دفترچه تلفن و HTTP API / Webhooks:** مدیریت و جستجوی مخاطبین در کنار تنظیم آدرس Webhook، تولید کلید API با دکمه **`Copy Key`** و **`Revoke`** و نمونه آماده `curl`.

---

<h3 id="telegram-bot">۸. ربات تلگرام، پیامک‌های OTP از راه دور و هشدار لحظه‌ای</h3>

مودم خود را از هر کجا مدیریت کنید و پیامک‌های کد تایید سیم‌کارت را بلافاصله در تلگرام تحویل بگیرید.

<p align="center">
  <img src="docs/screenshots/telegram-alerts-dark.png" alt="ربات تلگرام، دریافت پیامک OTP و هشدارهای لحظه‌ای" width="940">
  <br>
  <em>ربات تلگرام با مصرف رم بیکار صفر، محدودیت سخت‌گیرانه Chat ID، فوروارد پیامک‌های OTP و هشدارهای خودکار.</em>
</p>

* **دستورات از راه دور:** `/status`، `/signal`، `/quota`، `/sms`، `/bench`، `/bench_run`، `/switch` و ریبوت دومرحله‌ای `/reboot_confirm`.
* **هشدارهای خودکار:** ارسال فوری پیامک‌های OTP، هشدار ۸۰٪ و ۹۵٪ حجم سیم‌کارت، Failover پَس‌وال ۲، دمای پردازنده و اتصال دستگاه جدید به وای‌فای.

---

<h3 id="boot-ota">۹. نگهبان بوت دو‌اسلاته (A/B) و آپدیت تک‌کلیکی از گیت‌هاب</h3>

سلامت بوت دو‌اسلاته MT6890 را بررسی کنید و نسخه‌های جدید مجموعه را با یک کلیک از گیت‌هاب نصب نمایید.

<p align="center">
  <img src="docs/screenshots/boot-ota-dark.png" alt="نگهبان بوت دو‌اسلاته A/B و آپدیت آنلاین تک‌کلیکی از گیت‌هاب" width="940">
  <br>
  <em>بررسی فقط‌خواندنی پارتیشن <code>misc</code> اسلات‌های A/B در کنار آپدیت آنلاین تک‌کلیکی با تایید SHA-256 از گیت‌هاب.</em>
</p>

* **بررسی ایمن اسلات بوت و دانلود مستقیم `Download misc Backup` روی کامپیوتر:** تایید سلامت هر ۴ رکورد بوت در `/dev/mtd3` (`misc`)، وضعیت `x28-bootok` و دانلود مستقیم بکاپ بایت‌به‌بایت پارتیشن `misc` روی کامپیوتر از طریق مرورگر (**بدون کوچک‌ترین نوشتن و فرسودگی روی حافظه فلش مودم**).
* **نمایش قالب‌بندی‌شده Changelog و بازگشت خودکار (Rollback):** نمایش خوانای تغییرات نسخه جدید در `System → Boot & OTA`، بررسی چک‌سام `SHA-256` قبل از نصب، ساخت خودکار اسنپ‌شات بازگشت `/overlay/x28-ota-rollback.tar.gz` و **حفظ کامل تنظیمات، رمزها و سابسکریپشن‌های کاربر در `/etc/config/*`**.

---

<h3 id="diagnostics">۱۰. عیب‌یابی دوحالته شبکه (Direct WAN و PassWall 2)</h3>

ارتباط مستقیم سیم‌کارت یا تونل فعال PassWall 2 را با دقت کامل از یک کنسول عیب‌یابی کنید.

<p align="center">
  <img src="docs/screenshots/diagnostics-dark.png" alt="عیب‌یابی دوحالته شبکه مستقیم و از مسیر PassWall 2" width="940">
  <br>
  <em>عیب‌یابی دوحالته: مسیر مستقیم سیم‌کارت (پیش‌فرض با دور زدن PassWall 2 و DNS محلی) و حالت تشخیص خودکار از مسیر PassWall 2.</em>
</p>

* **حالت Direct WAN (پیش‌فرض):** استعلام DNS مستقیم از اپراتور و ارسال پینگ / `mtr -M 255` مستقیماً از روی اینترفیس سیم‌کارت.
* **حالت Via PassWall 2:** تشخیص خودکار فعال یا متوقف بودن PassWall 2، تست ۵‌مرحله‌ای تاخیر TCP/HTTPS از درون تونل، نمایش IP و کشور خروجی و ردیابی مسیر مستقیم تا سرور پروکسی.

---

<h2 id="hardware-compatibility">💻 سخت‌افزار پشتیبانی‌شده و مشخصات فنی بیلد</h2>

| مشخصات | جزئیات |
| :--- | :--- |
| **مدل‌های پشتیبانی‌شده** | **ZLT X28 5G CPE** و **ZLT X28 PRO 5G CPE** (پلتفرم MediaTek MT6890 / T750) |
| **فضای کاربری OpenWrt** | OpenWrt `23.05.5` (`armsr/armv8`، معماری AArch64) |
| **کرنل لینوکس** | نسخه اختصاصی `4.19.205` (حفظ کامل درایورهای بومی مودم 5G `ccci`/`mipc`، شتاب‌دهنده وای‌فای `mt_wifi` + WED، پورت 2.5GbE و سخت‌افزار پیامک/USSD) |
| **ایمنی حافظه فلش** | دو‌اسلاته A/B (`rootfs_a` / `rootfs_b`) همراه با تایید بوت `x28-bootok` و ثبت کامل مسیرها در `/etc/sysupgrade.conf` |
| **راه‌اندازی (Provisioning)** | پشتیبانی از نصب **آنلاین** و **۱۰۰٪ آفلاین** (برای مودم‌های تازه فلش‌شده بدون سیم‌کارت و اینترنت) |

---

<h2 id="security">🛡️ حریم خصوصی، امنیت و معماری</h2>

* **صفر اطلاعات محرمانه در مخزن:** هیچ رمز عبور، توکن ربات تلگرام، کلید SSH، دامپ MTD یا سابسکریپشن VPN در این ریپازیتوری ذخیره نشده است.
* **دسترسی‌های سخت‌گیرانه فایل‌ها:** فایل‌های `/etc/config/x28_tgbot` و `/etc/config/niliacore` دارای سطح دسترسی `0600` هستند و ربات تلگرام فقط به `Chat ID` مجاز پاسخ می‌دهد.
* **نگهبان سخت‌افزاری فقط‌خواندنی:** اسکریپت `x28-bootguard` هرگز روی پارتیشن‌های MTD حافظه فلش نمی‌نویسد.
* **پاکسازی کامل ورودی‌ها:** تمام اسکریپت‌های سیستمی (`x28-balance`، `x28-wol-sched`، `x28-diag`، `x28-ota`، `x28-guestwifi`) پیش از اجرا تمام ورودی‌ها را با لیست مجاز سخت‌گیرانه اعتبارسنجی می‌کنند.

---

<div align="center" style="text-align: center;">
  <h2 align="center" style="text-align: center;">🌟 حمایت و ارتباط</h2>

  <p align="center" style="text-align: center;">
    برای هماهنگی نصب این مجموعه اختصاصی OpenWrt روی مودم <strong>ZLT X28</strong> یا <strong>ZLT X28 PRO</strong> خود یا حمایت از پروژه، به ریپازیتوری ستاره بدهید و مستقیم در ارتباط باشید!
  </p>

  <p align="center">
    <a href="https://github.com/ParhamGhafouri/zlt-x28-pro-openwrt">
      <img src="https://img.shields.io/github/stars/ParhamGhafouri/zlt-x28-pro-openwrt?style=for-the-badge&label=Star%20on%20GitHub&color=D99B26&logo=github" alt="Star on GitHub">
    </a>
  </p>

  <hr>

  <p align="center" style="text-align: center;">
    <strong>طراحی و توسعه توسط پرهام غفوری</strong><br>
    <a href="https://github.com/ParhamGhafouri"><img alt="GitHub: ParhamGhafouri" src="https://img.shields.io/badge/GitHub-ParhamGhafouri-24292e?style=flat-square&logo=github"></a>&nbsp;<a href="https://t.me/parhaam"><img alt="Telegram: parhaam" src="https://img.shields.io/badge/Telegram-%40parhaam-26A5E4?style=flat-square&logo=telegram&logoColor=white"></a>&nbsp;<a href="https://www.linkedin.com/in/parhaam/"><img alt="LinkedIn: parhaam" src="https://img.shields.io/badge/LinkedIn-parhaam-0A66C2?style=flat-square&logo=linkedin&logoColor=white"></a>&nbsp;<a href="https://parham.id.ir"><img alt="Web: parham.id.ir" src="https://img.shields.io/badge/Web-parham.id.ir-D99B26?style=flat-square"></a>
  </p>
</div>

</div>
