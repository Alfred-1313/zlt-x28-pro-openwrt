'use strict';
'require baseclass';
'require fs';
'require rpc';

/* Persian Xray routing view for NiliaCore. Drafts are kept in this tab only. */
var svg = {
  brand:'M12 2 3 6v6c0 5 4 8 9 10 5-2 9-5 9-10V6zM8 12l3 3 5-6',
  subscribe:'M3 12a9 9 0 0 1 9 9M3 5a16 16 0 0 1 16 16M4 19h1v1H4z',
  globe:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M3 12h18M12 3c-5 4-5 14 0 18 5-4 5-14 0-18',
  shield:'M12 2 3 6v6c0 5 4 8 9 10 5-2 9-5 9-10V6zM9 12h6',
  log:'M5 3h14v18H5zM8 8h8M8 12h8M8 16h5',
  power:'M12 2v10m-5-7a9 9 0 1 0 10 0',
  direct:'M4 12h16m-6-6 6 6-6 6',
  block:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M6 6l12 12',
  check:'M4 12l5 5L20 6',
  bolt:'M14 2 4 14h7l-1 8 10-12h-7z',
  vpn:'M14 10a5 5 0 1 0-4 4l3 3h3v3h4v-4zM7 7h.1',

  add:'M12 5v14M5 12h14', close:'m6 6 12 12M6 18 18 6',
  edit:'m4 16 11-11 4 4L8 20l-5 1zM14 6l4 4M16 4l1-1a2 2 0 0 1 3 0l1 1a2 2 0 0 1 0 3l-1 1',
  remove:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
  copy:'M8 8h12v13H8zM4 16H3V3h12v1', up:'m6 14 6-6 6 6',down:'m6 10 6 6 6-6',
  clock:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 6v6l4 2',
  restart:'M20 11a8 8 0 1 0-2 7M20 4v7h-7',save:'M4 3h13l4 4v14H3V3zM8 3v6h8V3M7 21v-8h10v8',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6', route:'M3 7h17l-4-4M21 17H4l4 4',
  servers:'M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6', test:'M14 2 4 14h7l-1 8 10-12h-7z', ping:'M3 12h4l2-6 4 12 2-6h6',
  sort:'M7 21V3L3 7m14-4v18l4-4', more:'M4 12h.2M12 12h.2M20 12h.2',
  settings:'M3 6h6m5 0h7M9 4v4M3 12h12m1 0h5m-6-2v4M3 18h4m3 0h11M9 16v4',
  back:'M4 12h15m-6-6 6 6-6 6'
};
function icon(k) {
  var ns='http://www.w3.org/2000/svg', a=document.createElementNS(ns,'svg'), p=document.createElementNS(ns,'path');
  a.setAttribute('viewBox','0 0 24 24');a.setAttribute('aria-hidden','true');p.setAttribute('d',svg[k]);a.appendChild(p);return a;
}
function el(tag,cl,children,attr) {
  var a=document.createElement(tag); if(cl)a.className=cl;
  Object.keys(attr||{}).forEach(function(k){a.setAttribute(k,attr[k])});
  [].concat(children||[]).forEach(function(v){if(v!=null&&v!==false)a.append(v)});
  return a;
}
function btn(label,fn,key,cls,only) {
  var b=el('button','rb-btn '+(cls||'')+(only?' rb-icon':''),[key?icon(key):null,only?null:label],{type:'button',title:label,'aria-label':label});
  b.onclick=fn;return b;
}
function select(opts,v,title) {
  var a=el('select','',null,{'aria-label':title});
  opts.forEach(function(o){a.append(el('option','',o[1],{value:o[0]}))});
  a.value=v;return a;
}
function field(title,control,note) {
  return el('label','rb-field',[el('span','',title),control,note?el('small','',note):null]);
}
function input(v,title,placeholder,area) {
  var a=el(area?'textarea':'input','',null,{placeholder:placeholder||'',dir:'ltr','aria-label':title,spellcheck:'false',autocomplete:'off'});
  a.value=v||'';return a;
}
function tag(s,cl){return el('bdi','rb-chip '+(cl||''),s)}
function list(v){return Array.isArray(v)?v:[]}
function lines(v){return String(v||'').split(/\r?\n/).map(function(s){return s.trim()}).filter(Boolean)}
function copy(v){return JSON.parse(JSON.stringify(v))}
function genId(){return 'rb_'+Array.from(crypto.getRandomValues(new Uint8Array(6)),function(b){return b.toString(16).padStart(2,'0')}).join('')}
function ipbytes(s){
  if(s.indexOf(':')<0){
    var a=s.split('.');
    return a.length===4&&a.every(function(t){return /^(0|[1-9]\d{0,2})$/.test(t)&&+t<256})?a.map(Number):null;
  }
  var t=s.split('::'),l=t[0]?t[0].split(':'):[],r=t[1]?t[1].split(':'):[];
  var n=8-l.length-r.length;
  if(t.length>2||(t.length===1?n!==0:n<1))return null;
  var h=l.concat(Array(n).fill('0'),r);
  if(h.some(function(w){return !/^[a-f0-9]{1,4}$/i.test(w)}))return null;
  var b=[];h.forEach(function(w){var x=parseInt(w,16);b.push(x>>8,x&255)});return b;
}
function cidr(v){
  var t=v.split('/'),a=ipbytes(t[0]);if(!a||t.length>2)return null;
  if(t.length===2&&(!/^\d{1,3}$/.test(t[1])||+t[1]>a.length*8))return null;
  return [a,t.length===1?a.length*8:+t[1]];
}
function inRange(a,range){
  var p=cidr(range);if(!p||a.length!==p[0].length)return false;
  return a.every(function(x,i){var n=Math.min(8,Math.max(p[1]-8*i,0));return (x>>(8-n))===(p[0][i]>>(8-n))});
}
function host(s){return s.length<=253&&!/^[\d.]+$/.test(s)&&s.split('.').every(function(v){return /^[a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9_])?$/i.test(v)})}
function cleanDest(v,ip,original) {
  var was=lines(original);
  return lines(v).map(function(s){
    if(s.startsWith('#')||was.includes(s))return s;
    s=s.toLowerCase();
    if(ip){
      if(!/^geoip:[\w!.-]+$/.test(s)&&!cidr(s))throw Error('آدرس IP یا محدوده معتبر نیست · '+s);
      return s;
    }
    if(/^geosite:[\w!@.-]+$/.test(s))return s;
    var h=s.replace(/^(full|domain):/,'');
    if(!host(h))throw Error('دامنه معتبر نیست. آدرس را بدون https و مسیر وارد کن · '+s);
    return h===s?'domain:'+s:s;
  }).join('\n');
}
function latinDigits(value){
  return value.replace(/[۰-۹٠-٩]/g,function(d){return String(d.charCodeAt(0)%16)});
}
// Extract only the host for matching and GeoView. Never send a pasted path,
// query string, fragment or credentials in a lookup request.
function previewTarget(raw){
  var value=raw.trim(),bad='یک دامنه، آدرس سایت یا IP معتبر وارد کن.';
  if(!value||value.length>8192||/[\x00-\x1f\\]/.test(value))throw Error(bad);
  if(ipbytes(value))return {host:value.toLowerCase()};
  var scheme=/^https?:\/\//i.test(value);
  if(!scheme&&/^[a-z][a-z0-9+.-]*:\/\//i.test(value))throw Error(bad);
  var authority=value.replace(/^https?:\/\//i,'').replace(/^\/\//,'').split(/[/?#]/)[0];
  if(!authority||/[\s@%]/.test(authority))throw Error(bad);
  var endpoint=authority.match(/^(\[[^\]]+\]|[^:]+)(?::([0-9۰-۹٠-٩]+))?$/);
  if(!endpoint)throw Error(bad);
  var h=endpoint[1].replace(/\.$/,'').toLowerCase();
  if(h[0]==='['){
    h=h.slice(1,-1);
    if(!ipbytes(h)||!h.includes(':'))throw Error(bad);
  }else if(!ipbytes(h)){
    if(/[^\x00-\x7f]/.test(h)){
      try{h=new URL('https://'+h).hostname.replace(/\.$/,'')}catch(_){throw Error(bad)}
    }
    if(!host(h))throw Error(bad);
  }
  var port=endpoint[2]?latinDigits(endpoint[2]):scheme?(/^http:/i.test(value)?'80':'443'):'';
  if(port&&(+port<1||+port>65535))throw Error('پورت باید بین ۱ و ۶۵۵۳۵ باشد.');
  return {host:h,port:port};
}
function testRoute(p,raw,network,port,geo){
  var s=raw.trim().toLowerCase(),a=ipbytes(s),uncertain=false;
  if(!a&&!host(s))throw Error('فقط نام دامنه یا IP را وارد کن.');
  if(!/^\d+$/.test(port)||+port<1||+port>65535)throw Error('پورت باید بین ۱ و ۶۵۵۳۵ باشد.');
  for(var r of p.rules){
    if(!r.out||!(r.network||'tcp,udp').split(',').includes(network))continue;
    if(r.port&&!r.port.split(',').some(function(v){var q=v.split('-');return +q[0]<=+port&&+port<=+(q[1]||q[0])}))continue;
    var unknown=false,matched=false,entries=lines(a?r.ip_list:r.domain_list);
    for(var l of entries){
      if(l.startsWith('#'))continue;
      l=l.toLowerCase();
      if(geo&&l===geo.kind+':ir'&&typeof geo.match==='boolean'){
        if(geo.match){matched=true;break}
        continue;
      }
      if(/^geo(ip|site):/.test(l)||/^(regexp|ext|rule-set|rs):/.test(l)){unknown=true;continue}
      if(a?inRange(a,l):l.startsWith('full:')?s===l.slice(5):l.startsWith('domain:')?(s===l.slice(7)||s.endsWith('.'+l.slice(7))):s.includes(l)){matched=true;break}
    }
    if(!r.domain_list&&!r.ip_list)matched=true;
    if(matched&&!r.source&&!r.protocol&&!r.inbound)return {rule:r,out:r.out==='_default'?p.fallback:r.out,uncertain:uncertain};
    if(matched||unknown||(!a&&r.ip_list))uncertain=true;
  }
  return {out:p.fallback,uncertain:uncertain};
}
/* A direct and a blocked rule must never describe the same destination. */
function routeConflict(rules){
  var direct={domain:new Set(),ip:new Set(),iranDomain:false,iranIp:false};
  var blocked={domain:new Set(),ip:new Set(),iranDomain:false,iranIp:false};
  function add(bucket,kind,value){
    lines(value).forEach(function(raw){
      var v=raw.toLowerCase();
      if(!v||v[0]==='#')return;
      if(kind==='domain'){
        var bare=v.replace(/^(domain|full):/,'');
        if(v==='geosite:ir'||bare==='ir'||bare==='xn--mgba3a4f16a')bucket.iranDomain=true;
        bucket.domain.add(v==='geosite:ir'?'geosite:ir':(v.startsWith('full:')?'full:':'domain:')+bare);
      }else{
        if(v==='geoip:ir')bucket.iranIp=true;
        bucket.ip.add(v);
      }
    });
  }
  (rules||[]).forEach(function(r){
    var bucket=r.out==='_direct'?direct:r.out==='_blackhole'?blocked:null;
    if(!bucket)return;
    add(bucket,'domain',r.domain_list);add(bucket,'ip',r.ip_list);
  });
  for(var k of direct.domain)if(blocked.domain.has(k))return true;
  for(var k of direct.ip)if(blocked.ip.has(k))return true;
  if((direct.iranDomain&& (blocked.iranDomain||Array.from(blocked.domain).some(function(k){return k.endsWith('.ir')})))||
     (blocked.iranDomain&&Array.from(direct.domain).some(function(k){return k.endsWith('.ir')})))return true;
  if(direct.iranIp&&blocked.iranIp)return true;
  return false;
}
var errors={
  vpn_config:'ساختار فایل یا آدرس سرور معتبر نیست. فایل اصلی سرویس‌دهنده را بررسی کن.',
  vpn_key:'کلید WireGuard معتبر نیست.',vpn_peer:'یک بخش Interface و یک Peer با Endpoint و AllowedIPs لازم است.',
  vpn_routes:'فقط پروفایل خروجی کامل با 0.0.0.0/0 پشتیبانی می‌شود. مسیر شبکهٔ خصوصی را جایگزین نمی‌کنیم.',
  vpn_inline:'گواهی CA و کلیدها را داخل فایل قرار بده. مسیر فایل جدا و کلید قفل‌شده قابل استفاده نیست.',
  vpn_auth:'نام کاربری و رمز سرویس OpenVPN را وارد کن.',vpn_missing:'اتصال OpenVPN در این نصب آماده نیست. سازگاری sing-box و افزونه را بررسی کن.',
  vpn_option:'این فایل گزینهٔ پشتیبانی‌نشده یا تکراری دارد. از پروفایل استاندارد تک‌سرور و بدون اسکریپت استفاده کن.',
  schedule:'ساعت یا فاصلهٔ به‌روزرسانی معتبر نیست.',
  version:'شمارهٔ نسخه باید مانند v1.14.11 یا v26.11.9 باشد.',same_version:'همین نسخه از قبل نصب است.',missing:'نسخهٔ فعلی هسته قابل تشخیص نیست.',
  no_release:'این نسخه در مخزن رسمی پیدا نشد.',no_asset:'فایل ARM64 سازگار با مودم برای این نسخه پیدا نشد.',
  no_digest:'این انتشار هش رسمی SHA-256 ندارد. نصب انجام نشد.',checksum:'فایل با هش رسمی مطابقت نداشت. نصب متوقف شد.',
  fetch:'دریافت از GitHub کامل نشد. اینترنت، زمان مودم و دسترسی به GitHub را بررسی کن.',
  space:'فضای ذخیره‌سازی کافی نیست یا حجم فایل بیش از حد مجاز است.',memory:'حافظهٔ آزاد مودم برای نصب کافی نیست.',
  backup:'ایجاد نسخهٔ بازگشت ممکن نشد. نصب متوقف شد.',extract:'استخراج فایل ناموفق بود. فضای مودم و ابزارهای tar و unzip را بررسی کن.',
  arch:'این نصب‌کننده مخصوص مودم ARM64 است.',wrong_version:'فایل اجرا نشد یا شمارهٔ نسخه با انتخابت مطابقت نداشت.',
  config:'نسخهٔ جدید با تنظیمات فعال تأیید نشد. نسخهٔ قبلی حفظ شد.',rolled_back:'هستهٔ جدید اجرا نشد. نسخهٔ قبلی برگشت و سرویس بررسی شد.',
  interrupted:'نصب ناتمام پیدا شد. پیش از تلاش مجدد، وضعیت هسته و فایل پشتیبان را بررسی کن.',
  recovery:'بازیابی خودکار تأیید نشد. وضعیت PassWall2 و نسخهٔ نصب‌شده را بررسی کن.',
  geo:'دادهٔ جغرافیایی بررسی نشد. نصب GeoView و فایل‌های GeoIP و GeoSite را بررسی کن.',
  running:'یک به‌روزرسانی در حال اجراست. بعد از پایان آن دوباره امتحان کن.',guard:'کنترل سازگاری وارد کردن کانفیگ نصب نیست. نسخهٔ افزونه را بررسی کن.',
  core:'این هسته روی مودم در دسترس نیست.',incompatible:'همهٔ کانفیگ‌ها با این هسته سازگار نیستند.',mixed:'خروجی‌ها از یک هسته استفاده نمی‌کنند.',
  compatibility:'بررسی کانفیگ توسط هسته موفق نبود. تغییری اعمال نشد.',duplicate:'این نام یا لینک قبلاً ثبت شده است.',
  url:'لینک اشتراک معتبر نیست.',name:'نام دیگری انتخاب کن.',link:'هر خط باید یک لینک کانفیگ معتبر باشد، مانند vless:// یا ss://.',
  uuid:'UUID معتبر وارد کن.',password:'رمز سرور معتبر نیست.',
  reverted:'تغییر ناموفق بود و تنظیمات قبلی برگشت.',
  locked:'یک ذخیرهٔ دیگر در جریان است. دوباره امتحان کن.', conflict:'تنظیمات در جای دیگری عوض شده. پیش از ویرایش صفحه را تازه کن.',
  pending:'تغییر ذخیره‌نشده در PassWall2 وجود دارد. ابتدا آن را اعمال یا لغو کن.', shared:'این گروه بین چند پروفایل مشترک است. ویرایش از PassWall2 انجام می‌شود.',
  size:'حجم قوانین برای یک درخواست بیش از حد است. از صفحهٔ اصلی PassWall2 استفاده کن.', empty:'حداقل یک دامنه یا IP لازم است.',
  chain:'این خروجی از زنجیرهٔ سرور استفاده می‌کند. آن را در PassWall2 ویرایش کن.', inactive:'این پروفایل در تنظیمات فعال نیست.',
  port:'پورت معتبر نیست.',domain_list:'دامنه معتبر نیست.',ip_list:'IP معتبر نیست.',source:'مبدأ معتبر نیست.',
  restart:'راه‌اندازی مجدد ناموفق بود. وضعیت PassWall2 را بررسی کن.', invalid:'مقادیر فرم معتبر نیستند.', route_conflict:'قانون مستقیم و مسدود با هم تداخل دارند. مقصدهای مشترک یا قانون‌های ایران را در دو خروجی متفاوت استفاده نکن.'
};
var sendPrivate=rpc.declare({object:'x28.passwall',method:'manage',params:['payload'],reject:true});
async function call(cmd,q){
  var args=[cmd];if(q)args.push(JSON.stringify(q));
  var r=await fs.exec('/usr/bin/x28-routing',args);
  if(!r||r.code!==0||!r.stdout)throw Error('دسترسی به ابزار روتینگ برقرار نشد.');
  var v=JSON.parse(r.stdout);
  if(v.error)throw Error(errors[v.error]||('درخواست انجام نشد · '+v.error));
  return v;
}

function href(sub) {
  var u=L.url('admin','services','passwall2');
  return sub&&sub[0]==='?' ? u+sub : (sub?u+'/'+sub:u);
}
function routeLink(title,sub,ico,active){
  var a=el('a','pw-link'+(active?' pw-active':''),[ico?icon(ico):null,el('span','',title)],{href:href(sub)});
  if(active)a.setAttribute('aria-current','page');
  return a;
}
function panelPage(url){
  var panel=url.searchParams.get('panel');
  return panel==='core'||panel==='vpn'?panel:'rules';
}
function shortcuts(current){
  var nav=el('nav','pw-nav',null,{'aria-label':'صفحات PassWall2'});
  [['روتینگ','','route'],['مدیریت نودها','node_list','servers'],['اشتراک‌ها','node_subscribe','subscribe'],['هسته','?panel=core','bolt'],
    ['Open - Wireguard','?panel=vpn','vpn'],['DNS','?classic=dns','globe'],['کنترل دسترسی','acl','shield'],['گزارش‌ها','?panel=log','log']].forEach(function(o){
      var link=routeLink(o[0],o[1],o[2],current===o[1]);
      if(o[2]==='vpn'){link.classList.add('pw-vpn-link');link.lastElementChild.dir='ltr'}
      nav.append(link);
  });
  var details=el('details','pw-more'),pop=el('div','pw-pop');
  var entries=[['سایر تنظیمات','other'],['قوانین و داده‌های جغرافیایی','rule'],['به‌روزرسانی','app_update'],['سمت سرور','server']];
  if(document.querySelector('#tabmenu a[href*="/geoview"]'))entries.push(['نمایش Geo','geoview']);
  if(document.querySelector('#tabmenu a[href*="/haproxy"]'))entries.push(['توزیع بار','haproxy']);
  entries.forEach(function(o){pop.append(routeLink(o[0],o[1],null,current===o[1]))});
  details.append(el('summary','pw-link',[icon('settings'),'بیشتر']),pop);
  details.onkeydown=function(e){if(e.key==='Escape'){details.open=false;details.firstChild.focus()}};
  details.addEventListener('focusout',function(){setTimeout(function(){if(!details.contains(document.activeElement))details.open=false},100)});
  nav.append(details);return nav;
}
function styleLink(){
  var revision=document.documentElement.dataset.x28PanelRevision||'stable-3';
  return el('link','',null,{rel:'stylesheet',href:'/luci-static/niliacore/css/x28-routing.css?v='+encodeURIComponent(revision)});
}
// Local vector marks work offline and scale with browser zoom and device DPI.
function logoGraphic(viewBox){
  var ns='http://www.w3.org/2000/svg',mark=document.createElementNS(ns,'svg');
  mark.setAttribute('viewBox',viewBox);
  mark.setAttribute('aria-hidden','true');
  mark.setAttribute('focusable','false');
  function shape(d,color,width){
    var path=document.createElementNS(ns,'path');
    path.setAttribute('d',d);
    path.setAttribute('fill',width?'none':color);
    if(width){path.setAttribute('stroke',color);path.setAttribute('stroke-width',width)}
    mark.appendChild(path);
  }
  return {mark:mark,shape:shape};
}
// Local paths from Simple Icons (icons/wireguard.svg and icons/openvpn.svg).
// The two parts of OpenVPN are filled separately to match the original colors.
function vpnLogo(kind){
  var wg=kind==='wireguard';
  var graphic=logoGraphic(wg?'0 0 24 24':'-3 -3 30 30');
  if(wg){
    graphic.shape(
      'M23.98 11.645S24.533 0 11.735 0C.418 0 .064 11.17.064 11.17S-1.6 24 11.997 24C25.04 24 23.98 11.645 23.98 11.645z'+
      'M8.155 7.576c2.4-1.47 5.469-.571 6.618 1.638.218.419.246 1.063.108 1.503-.477 1.516-1.601 2.366-3.145 2.728.455-.39.817-.832.933-1.442a2.112 2.112 0 0 0-.364-1.677 2.14 2.14 0 0 0-2.465-.75c-.95.36-1.47 1.228-1.377 2.294.087.99.839 1.632 2.245 1.876-.21.111-.372.193-.53.281a5.113 5.113 0 0 0-1.644 1.43c-.143.192-.24.208-.458.075-2.827-1.729-3.009-6.067.078-7.956z'+
      'M6.04 18.258c-.455.116-.895.286-1.359.438.227-1.532 2.021-2.943 3.539-2.782a3.91 3.91 0 0 0-.74 2.072c-.504.093-.98.155-1.44.272z'+
      'M15.703 3.3c.448.017.898.01 1.347.02a2.324 2.324 0 0 1 .334.047 3.249 3.249 0 0 1-.34.434c-.16.15-.341.296-.573.069-.055-.055-.187-.042-.283-.044-.447-.005-.894-.02-1.34-.003a8.323 8.323 0 0 0-1.154.118c-.072.013-.178.25-.146.338.078.207.191.435.359.567.619.49 1.277.928 1.9 1.413.604.472 1.167.99 1.51 1.7.446.928.46 1.9.267 2.877-.322 1.63-1.147 2.98-2.483 3.962-.538.395-1.205.62-1.821.903-.543.25-1.1.465-1.644.712-.98.446-1.53 1.51-1.369 2.615.149 1.015 1.04 1.862 2.059 2.037 1.223.21 2.486-.586 2.785-1.83.336-1.397-.423-2.646-1.845-3.024l-.256-.066c.38-.17.708-.291 1.012-.458q.793-.437 1.558-.925c.15-.096.231-.096.36.014.977.846 1.56 1.898 1.724 3.187.27 2.135-.74 4.096-2.646 5.101-2.948 1.555-6.557-.215-7.208-3.484-.558-2.8 1.418-5.34 3.797-5.83 1.023-.211 1.958-.637 2.685-1.425.47-.508.697-.944.775-1.141a3.165 3.165 0 0 0 .217-1.158 2.71 2.71 0 0 0-.237-.992c-.248-.566-1.2-1.466-1.435-1.656l-2.24-1.754c-.079-.065-.168-.06-.36-.047-.23.016-.815.048-1.067-.018.204-.155.76-.38 1-.56-.726-.49-1.554-.314-2.315-.46.176-.328 1.046-.831 1.541-.888a7.323 7.323 0 0 0-.135-.822c-.03-.111-.154-.22-.263-.283-.262-.154-.541-.281-.843-.434a1.755 1.755 0 0 1 .906-.28 3.385 3.385 0 0 1 .908.088c.54.123.97.042 1.399-.324-.338-.136-.676-.26-1.003-.407a9.843 9.843 0 0 1-.942-.493c.85.118 1.671.437 2.54.32l.022-.118-2.018-.47c1.203-.11 2.323-.128 3.384.388.299.146.61.266.897.432.14.08.233.24.348.365.09.098.164.23.276.29.424.225.89.234 1.366.223l.01-.16c.479.15 1.017.702 1.017 1.105-.776 0-1.55-.003-2.325.004-.083 0-.165.061-.247.094.078.046.155.128.235.131z'+
      'M14.703 2.153a.118.118 0 0 0-.016.19.179.179 0 0 0 .246.065c.075-.038.148-.078.238-.125-.072-.062-.13-.114-.19-.163-.106-.087-.193-.032-.278.033z','#88161a');
  }else{
    graphic.shape('M12 .357C5.385.357 0 5.69 0 12.254c0 4.36 2.358 8.153 5.896 10.204l.77-5.076a7.046 7.046 0 01-1.846-4.719c0-3.897 3.18-7.076 7.13-7.076 3.948 0 7.126 3.18 7.126 7.076 0 1.847-.717 3.488-1.846 4.77L18 22.51c3.59-2.05 6-5.899 6-10.258C24 5.69 18.615.357 12 .357z','#f47c17');
    graphic.shape('M11.95 8.514a3.786 3.786 0 00-3.796 3.795 3.738 3.738 0 002.461 3.54L9.13 23.643h5.64l-1.435-7.795c1.385-.564 2.41-1.898 2.41-3.54a3.786 3.786 0 00-3.795-3.794z','#193866');
  }
  return el('span','pw-vpn-logo',graphic.mark,{'data-vpn':kind,'aria-hidden':'true'});
}
// Xray uses the panel owner's monochrome reference. The box follows SagerNet's
// sing-box-for-android drawable/ic_launcher_foreground.xml (eef3f39).
function coreLogo(name,wrapper){
  var xray=name==='Xray',graphic=logoGraphic(xray?'0 0 512 512':'166 191 692 692');
  var shape=graphic.shape,mark=graphic.mark;
  if(xray){
    shape('M128 80H202L255 170 309 80H382L255 293Z M202 229H194C160 229 138 251 138 283V366C138 400 160 421 194 421H247V304H195V339H211V385H195Q175 385 175 366V282Q175 263 195 263H222Z M310 229H318C352 229 374 251 374 283V366C374 400 352 421 318 421H265V304H317V339H301V385H317Q337 385 337 366V282Q337 263 317 263H290Z','#060608');
  }else{
    shape('M512 262 754.5 402 512 542 269.5 402Z','#42555f');
    shape('M269.5 402 512 542 512 812 269.5 672Z','#232f37');
    shape('M512 542 754.5 402 754.5 672 512 812Z','#34444f');
    shape('M390.75 472 633.25 332','#141e24',4);
    shape('M512 262 754.5 402','#66808d',2.5);
    shape('M512 262 269.5 402','#5a737f',2.5);
    shape('M512 542V812','#445963',2);
    shape('M356.8 351.6 390.75 332 633.25 472 599.3 491.6Z','#99aab5');
    shape('M390.75 332 424.7 312.4 667.2 452.4 633.25 472Z','#e1e8ed');
    shape('M599.3 491.6 633.25 472 633.25 592 599.3 611.6Z','#8296a1');
    shape('M633.25 472 667.2 452.4 667.2 572.4 633.25 592Z','#ccd6dd');
  }
  return el('span',wrapper+' pw-core-logo',mark,{'aria-hidden':'true'});
}
// The selected profile and the running core can differ during a restart.
function runtimeStrip(scope){
  var strip=el('div','pw-runtime',null,{'aria-label':'هستهٔ مسیر اصلی',role:'group'});
  var names=['Xray','sing-box'],cards=names.map(function(name){
    var text=el('small','','در حال بررسی');
    var card=el('div','pw-engine',[coreLogo(name,'pw-engine-icon'),
      el('div','',[el('bdi','',name,{dir:'ltr'}),text])],{'data-engine':name});
    strip.append(card);return {item:card,text:text};
  });
  function paint(values){
    names.forEach(function(name,i){
      var state=values&&typeof values[name]==='boolean'?values[name]:null;
      cards[i].item.classList.toggle('pw-running',state===true);
      cards[i].text.textContent=state===null?'نامشخص':state?'در حال اجرا':'متوقف';
      scope.querySelectorAll('.pw-corecard[data-engine="'+name+'"]').forEach(function(b){
        b.classList.toggle('pw-running',state===true);
      });
    });
    scope.querySelectorAll('[data-vpn-status]').forEach(function(b){
      var used=values&&values[b.dataset.vpnStatus];
      b.textContent=typeof used!=='boolean'?'نامشخص':used?'در مسیریابی':'غیرفعال';
      b.classList.toggle('pw-in-route',used===true);
    });
  }
  var last,started=false,timer;
  async function check(){
    if(!strip.isConnected)return;
    if(!document.hidden){
      try{last=await call('runtime')}catch(e){last=null}
      paint(last);
    }
    if(strip.isConnected)timer=setTimeout(check,6000);
  }
  return {element:strip,refresh:function(){clearTimeout(timer);check()},sync:function(){
    if(!started){started=true;setTimeout(check,0)}
    if(last)paint(last);
  }};
}

// Keep the original controls, LuCI dependencies, validation and save actions.
// Hidden dependent fields can be removed and reinserted by cbi.js at any time.
function simplifyDNS(host,dedicated){
  var panel=host.querySelector('.cbi-tabcontainer:is([data-tab="DNS" i],[id$=".DNS" i])');
  if(!panel||panel.querySelector('.pw-dns-heading')||!panel.querySelector('[id$="-direct_dns_protocol"]')||
     !panel.querySelector('[id$="-remote_dns_protocol"]'))return;
  panel.classList.add('pw-dns');
  function heading(text,sub,key){
    return el('div','pw-dns-heading '+key,[el('strong','',text),el('small','',sub)]);
  }
  var more=el('button','pw-dns-more',null,{type:'button','aria-expanded':'false'});
  function expand(show){
    panel.classList.toggle('pw-compact',!show);
    more.setAttribute('aria-expanded',String(show));
    more.textContent=show?'بستن تنظیمات پیشرفته  −':'تنظیمات پیشرفته  ＋';
  }
  more.onclick=function(){expand(panel.classList.contains('pw-compact'))};
  panel.prepend(heading('DNS مستقیم','برای مقصدهایی که مستقیم باز می‌شوند.','local'),
    heading('DNS راه دور','برای درخواست‌های مسیر پروکسی.','remote'),more);
  var invalid='.cbi-section-error,.cbi-input-invalid,.cbi-value-error,.cbi-error,[aria-invalid="true"]';
  expand(!!panel.querySelector(invalid));
  panel.addEventListener('invalid',function(){expand(true)},true);
  new MutationObserver(function(){
    if(panel.classList.contains('pw-compact')&&panel.querySelector(invalid))expand(true);
  }).observe(panel,{subtree:true,childList:true,attributeFilter:['class','aria-invalid']});
  if(dedicated){
    var scope=panel.closest('.cbi-section'),tab=host.querySelector('.cbi-tabmenu li:is([data-tab="DNS" i],[id$=".DNS" i])');
    if(!scope||!tab)return;
    scope.classList.add('pw-dns-section');
    function focus(){
      host.classList.toggle('pw-dns-focus',tab.classList.contains('cbi-tab')&&!host.querySelector(invalid));
    }
    focus();
    new MutationObserver(focus).observe(host.querySelector('form')||scope,{subtree:true,childList:true,attributeFilter:['class','aria-invalid']});
  }
}
function activateDNS(){
  // LuCI can translate the label and replace its text with an icon.
  // Match the stable CBI identifier, including the older Lua renderer.
  var left=12;
  function tryOpen(){
    var tab=document.querySelector('.cbi-tabmenu li[data-tab="DNS" i] a,.cbi-tabmenu li[id$=".DNS" i] a,li[id$=".DNS" i] a');
    if(!tab)tab=Array.from(document.querySelectorAll('.cbi-tabmenu li a')).find(function(x){
      return /\bDNS\b/i.test([x.textContent,x.title,x.getAttribute('onclick')].join(' '));
    });
    if(tab&&tab.parentElement.classList.contains('cbi-tab'))return;
    if(tab)tab.click();
    if(tab&&tab.parentElement.classList.contains('cbi-tab'))return;
    if(--left>0)setTimeout(tryOpen,160);
  }
  tryOpen();
}
function legacyNav(host,id,classic){
  var head=el('section','rb-app pw-native',null,{dir:'rtl',lang:'fa'});
  var titles={settings:'تنظیمات اصلی',node_list:'مدیریت نودها',node_config:'پیکربندی نود',node_subscribe:'اشتراک‌ها',
    node_subscribe_config:'تنظیم اشتراک',rule:'قوانین و داده‌های جغرافیایی',shunt_rules:'جزئیات قانون',acl:'کنترل دسترسی',
    acl_config:'تنظیم دسترسی',log:'گزارش‌های اجرا',app_update:'به‌روزرسانی',other:'سایر تنظیمات',server:'سمت سرور',geoview:'نمایش Geo',haproxy:'توزیع بار'};
  var loc=id==='settings'?'?classic='+classic:id;
  head.append(el('div','rb-flex',[el('h2','pw-name',[icon('brand'),el('bdi','','PassWall2'),el('span','',titles[id]||'تنظیمات')]),routeLink('بازگشت به روتینگ','','back')]),shortcuts(loc));
  host.insertBefore(head,host.firstChild);host.classList.add('pw-native-on');
  var engines=runtimeStrip(head);
  head.querySelector('.rb-flex').append(engines.element);engines.sync();
  if(id!=='settings')return;
  if(classic==='dns')activateDNS();
  simplifyDNS(host,classic==='dns');
  // Hide only the replaced Shunt tab. Keep LuCI inputs intact for other form saves.
  // Leave the original editor available for errors and unsupported or shared profiles.
  if(host.querySelector('.cbi-section-error,.cbi-input-invalid,.cbi-value-error,.cbi-error'))return;
  call('list').then(function(cfg){
    if(!list(cfg.profiles).some(function(p){return p.id===cfg.selected&&!p.shared})||cfg.pending)return;
    host.classList.add('pw-has-routing');
    if(cfg.manager&&cfg.manager.logging)host.classList.add('pw-has-logs');
    function sync(){
      var shunt=host.querySelector('.cbi-tabmenu li[data-tab="Shunt" i],.cbi-tabmenu li[id$=".Shunt" i]');
      var oldLog=host.querySelector('.pw-has-logs .cbi-tabmenu li:is([data-tab="log" i],[id$=".log" i])');
      if(oldLog&&oldLog.classList.contains('cbi-tab'))shunt=oldLog;
      if(!shunt||!shunt.classList.contains('cbi-tab'))return;
      var main=shunt.parentElement.querySelector('li[data-tab="Main" i] a,li[id$=".Main" i] a');
      if(classic==='dns')activateDNS();else if(main)main.click();
    }
    sync();
    var watch=new MutationObserver(sync);
    watch.observe(host,{childList:true,subtree:true,attributeFilter:['class']});
    setTimeout(function(){watch.disconnect()},4500);
  }).catch(function(){ /* The original tabs remain accessible if the dashboard is unavailable. */ });
}
async function mount(){
  var host=document.getElementById('maincontent'),id=(document.body.dataset.page||'').replace(/^admin-services-passwall2-?/,'')||'settings';
  if(!host||host.querySelector('.rb-app')||!/^admin-services-passwall2(?:-|$)/.test(document.body.dataset.page||''))return;
  var url=new URL(location.href),classic=url.searchParams.get('classic');
  var css=styleLink();
  await new Promise(function(ok,fail){css.onload=ok;css.onerror=fail;document.head.append(css)});
  var manual=classic||url.searchParams.has('section')||document.querySelector('.cbi-section-error,.cbi-input-invalid,.cbi-value-error,.cbi-error');
  if(!['settings','node_list','node_subscribe','log'].includes(id)||manual){legacyNav(host,id,classic);return}
  var cfg=await call('list');
  if(!list(cfg.profiles).length){legacyNav(host,id,'1');return}
  if(host.contains(document.activeElement)&&/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName))return;
  var start=id==='log'||url.searchParams.get('panel')==='log'?'log':id==='node_list'?'nodes':id==='node_subscribe'?'subs':panelPage(url);
  var root=app(cfg,true,start);
  root.id='pw-rebecca';
  host.prepend(root);
  host.classList.add('pw-dashboard-on');
  document.title='PassWall2 · مدیریت روتینگ';
}

function app(cfg,integrated,initial) {
  var root=el('div','rb-app',null,{dir:'rtl',lang:'fa'}), active, draft, page=initial||'rules', search='', strict=false, exact=false, reverse=false, busy=false, pings=new Map();
  var container=el('div','rb-content'), live=el('div','rb-notice',null,{role:'status','aria-live':'polite'});
  if(!integrated)root.append(styleLink());
  root.append(live,container);
  var engines=runtimeStrip(root),stopJournal,logDraft,logSource='core';
  var powerBtn,applyBtn,filter='all',saveBtn,clearBtn,refreshBtn,modal,blocked,dirty=false;
  function message(t,bad){
    live.textContent=t;live.classList.toggle('bad',!!bad);
    if(t)live.scrollIntoView({block:'nearest'});
  }
  function pick(id){
    active=cfg.profiles.find(function(p){return p.id===id})||cfg.profiles[0];
    draft=copy(active);filter='all';search='';strict=false;exact=false;reverse=false;dirty=false;
    blocked=cfg.pending||active.shared;
  }


  function meta(){return cfg.manager||{cores:[],subs:[],core:'',job:'idle'}}
  var pageKeys={rules:'',nodes:'node_list',subs:'node_subscribe',core:'?panel=core',vpn:'?panel=vpn',log:'?panel=log'};
  function setPage(next,record){
    page=next;
    if(record&&integrated){
      var key=pageKeys[page];
      if(key!==undefined)history.pushState({x28:page},'',href(key));
    }
    render();
  }
  function navBar(){
    var nav=shortcuts(pageKeys[page]);
    var dest=['rules','nodes','subs','core','vpn',null,null,'log'];
    Array.from(nav.children).slice(0,dest.length).forEach(function(a,i){
      if(!dest[i])return;
      a.onclick=function(ev){if(ev.metaKey||ev.ctrlKey||ev.shiftKey||ev.altKey)return;ev.preventDefault();setPage(dest[i],true)};
    });
    return nav;
  }
  async function manage(q){
    var res=await sendPrivate(JSON.stringify(Object.assign({version:cfg.version},q)));
    if(res&&res.error==='compatibility'&&res.node){
      var failed=cfg.nodes.find(function(n){return n.id===res.node});
      if(failed&&res.reason==='plain_vless')throw Error('Xray برای «'+failed.name+'» با آدرس عمومی به TLS یا رمزنگاری VLESS نیاز دارد. تنظیمات قبلی حفظ شد.');
      if(failed)throw Error('هسته کانفیگ «'+failed.name+'» را نپذیرفت. آن را در مدیریت نودها بررسی کن. تنظیمات قبلی حفظ شد.');
    }
    if(q.op==='vpn'&&res&&res.error==='compatibility')throw Error('هسته این فایل را نپذیرفت. نوع پروتکل، گواهی و نسخهٔ هسته را بررسی کن.');
    if(!res||res.error)throw Error(errors[res&&res.error]||'ارتباط با ابزار مدیریت برقرار نشد.');
    return res;
  }
  // One short RPC per saved node. A slow or filtered host cannot hold the whole batch.
  var pingRun=null, pingInfo='', paintPing=null, nodeQuery='', pingMode='https';
  function resetPings(){
    pingRun=null;pingInfo='';pings=new Map();
  }
  async function pingServers(node){
    if(pingRun||busy||cfg.pending||meta().job==='running')return;
    var rows=node?[node]:cfg.nodes.slice();
    if(!rows.length)return;
    var run=pingRun={next:0,done:0,ok:0,total:rows.length,mode:pingMode,version:cfg.version};
    rows.forEach(function(n){pings.set(n.id,{state:'queued',label:'در صف'})});
    function paint(){
      if(paintPing)paintPing();
    }
    function progress(){
      pingInfo=run.done+' از '+run.total+(run.mode==='https'?' · اتصال موفق ':' · پاسخ ')+run.ok+' · ناموفق '+(run.done-run.ok);
      paint();
    }
    async function worker(){
      while(pingRun===run&&root.isConnected&&run.next<rows.length){
        var n=rows[run.next++],value;
        pings.set(n.id,{state:'working',label:'در حال تست…'});paint();
        try{
          var query={id:n.id,version:run.version,mode:run.mode};
          var res=await call('ping',query);
          for(var attempt=0;res.job&&attempt<18;attempt++){
            await new Promise(function(done){setTimeout(done,750)});
            if(pingRun!==run||!root.isConnected)return;
            query.job=res.job;res=await call('ping',query);
          }
          if(res.id!==n.id||typeof res.ok!=='boolean')throw Error();
          if(res.ok){
            if(!Number.isFinite(res.ms)||res.ms<0)throw Error();
            run.ok++;
            value={state:'ok',label:(res.ms<0.1?'<0.1':String(Math.round(res.ms*10)/10))+' ms'};
          }else{
            var note={invalid:'کانفیگ نامعتبر',tls:'خطای TLS',connect:'اتصال ناموفق',http:'پاسخ غیرمنتظره',unsupported:'نیاز به تست دستی',busy:'تست دیگری فعال است',expired:'تست منقضی شد',timeout:'بدون پاسخ',dns:'خطای DNS',unreachable:'خارج از دسترس',tool:'پینگ در دسترس نیست'}[res.reason];
            value={state:'bad',label:note||'بدون پاسخ'};
          }
        }catch(e){
          if(e.message===errors.conflict){
            if(pingRun===run){resetPings();pingInfo=errors.conflict;paint()}
            return;
          }
          value={state:'bad',label:'خطای بررسی'};
        }
        if(pingRun!==run)return;
        pings.set(n.id,value);run.done++;progress();
      }
    }
    progress();
    try{await Promise.all(Array.from({length:Math.min(run.mode==='https'?2:3,rows.length)},worker))}
    finally{if(pingRun===run){pingRun=null;progress()}}
  }
  function ready(){
    if(dirty){message('تغییرات روتینگ را ابتدا ذخیره یا لغو کن.',true);return false}
    if(cfg.pending||busy||meta().job==='running'){message(cfg.pending?errors.pending:errors.running,true);return false}
    return true;
  }
  var jobTimer;
  async function pollJob(){
    clearTimeout(jobTimer);
    if(!root.isConnected)return;
    try{
      var next=await call('list'),state=(next.manager||{}).job;
      if(state==='running'){jobTimer=setTimeout(pollJob,2500);return}
      if(!dirty){update(next);pick(draft.id);render()}
      var states={complete:'فهرست سرورها بدون راه‌اندازی مجدد به‌روز شد.',unchanged:'دانلود انجام شد. تغییری در فهرست نبود.',partial:'بعضی اشتراک‌ها به‌روز نشدند.',failed:'درخواست انجام نشد. اتصال، فرمت لینک و سازگاری با هسته را بررسی کن.',timeout:'پاسخی از به‌روزرسانی دریافت نشد.'};
      message(states[state]||'وضعیت را در گزارش‌ها بررسی کن.',!['complete','unchanged'].includes(state));
    }catch(e){message('بررسی نتیجه متوقف شد. وضعیت اتصال یا گزارش‌ها را بررسی کن.',true)}
  }
  async function action(q,okText,alsoRefresh){
    if(!ready())return;
    var err=modal&&modal.querySelector('.rb-error');
    if(err)err.textContent='';
    busy=true;container.inert=true;
    if(modal)modal.querySelectorAll('button').forEach(function(b){b.disabled=true});
    try{
      var res=await manage(q);
      if(!res.started){
        var prev=draft.id;update(res);pick(prev);
      }
      dismiss();
      if(alsoRefresh&&res.created){
        try{res=await manage({op:'refresh',id:res.created})}
        catch(e){message('اشتراک ذخیره شد. به‌روزرسانی را دوباره بزن.',true);return}
      }
      if(res.started){
        meta().job='running';message('درخواست در حال اجراست. نتیجه همین‌جا نمایش داده می‌شود.');
        clearTimeout(jobTimer);jobTimer=setTimeout(pollJob,1800);
      }else{
        var names=list(res.warnings).map(function(id){
          var n=cfg.nodes.find(function(item){return item.id===id});
          return n?n.name:id;
        });
        message((okText||'ذخیره شد.')+(names.length?' این نودهای غیرفعال بدون تغییر ماندند و به TLS یا رمزنگاری VLESS نیاز دارند. '+names.join('، '):''));
      }
    }catch(e){
      if(err&&err.isConnected)err.textContent=e.message;else message(e.message,true)
    }finally{
      busy=false;container.inert=false;if(modal)modal.querySelectorAll('button').forEach(function(b){b.disabled=false});
      if(!modal)render();
      if(q.op==='core'||q.op==='repair')engines.refresh();
    }
  }
  function subDialog(old){
    if(!ready())return;
    var name=input(old?old.name:'','نام اشتراک','مثلاً اشتراک اصلی');name.dir='auto';name.disabled=!!old;
    var url=input('','لینک اشتراک','https://…');url.type='password';url.autocomplete='new-password';
    var see=btn('نمایش لینک',function(){url.type=url.type==='password'?'text':'password';see.textContent=url.type==='password'?'نمایش لینک':'پنهان کردن'});
    var err=el('p','rb-error',null,{role:'alert'});
    function add(reload){
      if(!name.value.trim()){err.textContent='یک نام برای اشتراک بنویس.';return}
      try{var u=new URL(url.value.trim());if(!/^https?:$/.test(u.protocol)||u.username||u.password||/\s/.test(url.value.trim()))throw Error()}
      catch(_){err.textContent='آدرس معتبر HTTP یا HTTPS وارد کن.';return}
      action({op:'subscription',name:name.value.trim(),id:old?old.id:'',url:url.value.trim()},'اشتراک ذخیره شد.',reload);
    }
    dialog(old?'تغییر لینک اشتراک':'افزودن اشتراک',el('div','rb-form',[
      field('نام اشتراک',name),field('لینک اشتراک',url,old?'لینک جدید جایگزین لینک فعلی می‌شود.':'لینک ساب را در این کادر قرار بده.'),el('div','rb-actions',[see]),
      el('p','rb-copy','با «ذخیره و دریافت»، فهرست سرورها بدون راه‌اندازی مجدد PassWall2 دریافت می‌شود.'),err]),
      [btn('انصراف',dismiss),btn('فقط ذخیره',function(){add(false)}),btn('ذخیره و دریافت',function(){add(true)},'subscribe','rb-primary')]);
    (old?url:name).focus();
  }
  function refreshSub(id,label){
    if(!ready())return;
    confirmBox('به‌روزرسانی اشتراک','فهرست سرورهای «'+label+'» دوباره دریافت شود؟ اتصال فعلی با تنظیمات قبلی ادامه پیدا می‌کند.',
      function(){action({op:'refresh',id:id})},'به‌روزرسانی');
  }
  function quotaBytes(value){
    var units=['B','KiB','MiB','GiB','TiB','PiB'],i=0;
    while(value>=1024&&i<units.length-1){value/=1024;i++}
    return Number(value.toFixed(2))+' '+units[i];
  }
  function quotaExpiry(info,s){
    var now=Date.now(),until,stamp,whole=false;
    if(info.expire===0)return ['بدون تاریخ پایان',''];
    if(info.expire>0){
      until=new Date(info.expire*1000);
    }else if(!info.at&&s.expires){
      var m=/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(s.expires);
      if(!m||+m[1]<1970)return [/never expires/i.test(s.expires)?'اعلام نشده':s.expires,''];
      whole=true;until=new Date(+m[1],+m[2]-1,+m[3]);
      now=new Date().setHours(0,0,0,0);
    }else return ['اعلام نشده',''];
    if(!Number.isFinite(until.getTime()))return ['اعلام نشده',''];
    stamp='پایان · '+until.toLocaleDateString('fa-IR',{year:'numeric',month:'long',day:'numeric'});
    if(!whole)stamp+=' · '+until.toLocaleTimeString('fa-IR',{hour:'2-digit',minute:'2-digit',hour12:false});
    var delta=until.getTime()-now,days=Math.floor(delta/86400000),hours=Math.floor(delta/3600000)%24;
    if(whole&&delta===0)return ['امروز',stamp,'near'];
    if(whole)days=Math.round(delta/86400000);
    if(delta<=0)return ['منقضی شده',stamp,'expired'];
    var left=days?days+' روز':'';
    if(!whole&&hours)left+=(days?' و ':'')+hours+' ساعت';
    if(!left)left=Math.max(1,Math.ceil(delta/60000))+' دقیقه';
    return [left+' مانده',stamp,days<3?'near':''];
  }
  function planUsage(s){
    var body=el('div','pw-quota-body'),note=el('small','',null,{role:'status'});
    var refresh=btn('تازه‌سازی مصرف',function(){load(true)},'restart','pw-quota-refresh');
    var row=el('div','pw-quota',[body,el('div','pw-quota-foot',[note,refresh])]);
    var loading=false,last={},clock;
    function draw(v){
      var known=Number.isFinite(v.used),capped=v.total>0,exp=quotaExpiry(v,s);
      var remaining=known&&capped?quotaBytes(Math.max(v.total-v.used,0)):
        !v.at&&s.traffic&&!/^0+(?:\.0+)?\s*[a-z]*$/i.test(s.traffic)?s.traffic:'';
      function metric(title,text,kind,sub){
        return el('div','pw-quota-metric '+(kind||''),[el('small','',title),
          el('bdi','',text),sub?el('small','',sub):null]);
      }
      var metrics=el('div','pw-quota-metrics',[
        metric('مصرف‌شده',known?quotaBytes(v.used):'اعلام نشده',known?'used':''),
        metric('حجم کل',capped?quotaBytes(v.total):'اعلام نشده'),
        remaining?metric('باقی‌مانده',remaining,'pw-remaining'):null,
        metric('اعتبار اشتراک',exp[0],exp[2],exp[1])
      ]);
      body.replaceChildren(metrics);
      if(known&&capped){
        var pct=Math.min(100,100*v.used/v.total);
        var meter=el('progress',pct>=95?'expired':pct>=80?'near':'',null,{
          max:100,value:pct,'aria-label':'درصد مصرف '+s.name
        });
        var label=pct>0&&pct<0.1?'کمتر از ۰٫۱٪':pct<100&&pct>99.9?'بیش از ۹۹٫۹٪':Number(pct.toFixed(1))+'٪';
        body.append(el('div','pw-quota-bar',[meter,el('bdi','',label)]));
      }
      var text=v.at?'گزارش سرویس‌دهنده · '+new Date(v.at*1000).toLocaleString('fa-IR',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}):'';
      if(v.problem==='offline')text=(text?text+' · ':'')+'دریافت اطلاعات تازه ممکن نشد.';
      else if(!v.at)text=v.manual===false?'برای دریافت اطلاعات، اشتراک را به‌روزرسانی کن.':'سرویس‌دهنده اطلاعات مصرف را ارسال نکرد.';
      else if(v.total===0)text+=' · سقف حجم اعلام نشده است.';
      note.textContent=text;
      refresh.hidden=v.manual===false;
    }
    async function load(force){
      if(loading||!row.isConnected)return;
      clearTimeout(clock);
      loading=true;refresh.disabled=true;
      note.textContent='در حال دریافت اطلاعات اشتراک…';
      try{
        var v=await manage({op:'usage',id:s.id,force:force});
        for(var attempt=0;v.running&&attempt<22;attempt++){
          if(attempt===0&&v.at){draw(v);note.textContent='در حال دریافت اطلاعات تازه…'}
          await new Promise(function(done){setTimeout(done,1100)});
          if(!row.isConnected)return;
          v=await manage({op:'usage',id:s.id,poll:true});
        }
        if(!row.isConnected)return;
        if(v.running)throw Error('timeout');
        last=v;draw(v);
      }catch(_){draw(Object.assign({},last,{problem:'offline'}))}
      finally{
        loading=false;refresh.disabled=false;
        if(row.isConnected&&last.expire>0)clock=setTimeout(function tick(){
          if(!row.isConnected||loading)return;
          draw(last);clock=setTimeout(tick,60000);
        },60000);
      }
    }
    refresh.disabled=true;note.textContent='در صف دریافت اطلاعات…';
    return {row:row,load:load};
  }
  var scheduleDays=['یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه','شنبه'];
  function scheduleClock(s){
    var t=String(s.time||'0:00');
    return /^\d:\d\d$/.test(t)?'0'+t:t;
  }
  function scheduleLabel(s){
    if(s.auto==='8')return 'هر '+s.hours+' ساعت';
    if(!s.auto)return s.boot?'فقط هنگام روشن شدن':'دستی';
    return (s.auto==='7'?'روزانه':scheduleDays[+s.auto]+'‌ها')+' · '+scheduleClock(s);
  }
  function tehranClock(time,day){
    var offset=/^([+-])(\d\d)(\d\d)$/.exec(meta().routerOffset||'');
    if(!offset||!/^\d\d:\d\d$/.test(time))return '';
    var east=(offset[1]==='-'?-1:1)*(+offset[2]*60+ +offset[3]);
    var date=new Date();
    var instant=Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),date.getUTCDate(),+time.slice(0,2),+time.slice(3));
    if(day!=='')instant+=(+day-date.getUTCDay())*86400000;
    try{
      var parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Tehran',weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(instant-east*60000));
      function value(k){return parts.find(function(p){return p.type===k}).value}
      var weekday=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(value('weekday'));
      return (day!==''?scheduleDays[weekday]+'، ':'')+value('hour')+':'+value('minute')+' به وقت تهران';
    }catch(_){return ''}
  }
  function scheduleDialog(subs){
    if(!ready()||!subs.length)return;
    var opts=subs.map(function(s){return [s.id,s.name]});
    if(subs.length>1)opts.push(['all','همهٔ اشتراک‌ها']);
    var who=select(opts,subs[0].id,'اشتراک');
    var mode=select([['off','خاموش'],['daily','روزانه'],['weekly','هفتگی'],['loop','هر چند ساعت']],'off','تکرار');
    var day=select([6,0,1,2,3,4,5].map(function(i){return [String(i),scheduleDays[i]]}),'6','روز هفته');
    var hours=select(Array.from({length:24},function(_,i){return [String(i+1),'هر '+(i+1)+' ساعت']}),'2','فاصلهٔ به‌روزرسانی');
    var time=el('input','',null,{type:'time',dir:'ltr',step:60,'aria-label':'ساعت مودم'});
    var boot=el('input','',null,{type:'checkbox'});
    var fields=el('div','pw-schedule-fields'),preview=el('div','pw-schedule-preview',null,{'aria-live':'polite'});
    var err=el('p','rb-error',null,{role:'alert'});
    var submit=btn('ذخیره و اعمال',function(){
      var q=payload();
      if(['daily','weekly'].includes(mode.value)&&(!q.time||!time.checkValidity())){
        err.textContent=errors.schedule;time.focus();return;
      }
      action(q,cfg.enabled?'زمان‌بندی اشتراک ذخیره و اعمال شد.':'زمان‌بندی ذخیره شد و با روشن شدن PassWall2 اجرا می‌شود.');
    },'check','pw-blue pw-apply-schedule');
    function payload(){
      var kind=mode.value;
      var q={op:'schedule',id:who.value,mode:kind==='weekly'?day.value:kind==='loop'?'8':kind==='daily'?'7':'',boot:boot.checked};
      if(kind==='loop')q.hours=+hours.value;
      if(kind==='weekly'||kind==='daily')q.time=time.value;
      return q;
    }
    function previewSchedule(){
      var q=payload(),clock=mode.value==='weekly'||mode.value==='daily';
      var selected=subs.filter(function(s){return q.id==='all'||s.id===q.id});
      err.textContent='';
      preview.replaceChildren();
      if(clock){
        var local=tehranClock(time.value,mode.value==='weekly'?day.value:'');
        preview.append(el('strong','',local||'زمان بر اساس ساعت مودم است.'));
      }else if(mode.value==='loop'){
        preview.append(el('strong','','فاصله از زمان شروع سرویس محاسبه می‌شود.'));
      }else{
        preview.append(el('strong','',boot.checked?'فقط یک بار پس از روشن شدن مودم':'به‌روزرسانی فقط به‌صورت دستی انجام می‌شود.'));
      }
      if(q.id==='all')preview.append(el('span','','برنامهٔ انتخابی جایگزین زمان‌بندی هر '+selected.length+' اشتراک می‌شود.'));
      var same=selected.every(function(s){
        return (s.auto||'')===q.mode&&!!s.boot===q.boot&&(!clock||scheduleClock(s)===q.time)&&(mode.value!=='loop'||s.hours===q.hours);
      });
      submit.disabled=same||busy||clock&&!time.value;
    }
    function editFields(){
      fields.replaceChildren();
      if(mode.value==='weekly')fields.append(field('روز هفته',day));
      if(mode.value==='loop')fields.append(field('فاصلهٔ به‌روزرسانی',hours));
      if(mode.value==='daily'||mode.value==='weekly')fields.append(field('ساعت مودم'+(meta().routerZone?' ('+meta().routerZone+')':''),time));
      previewSchedule();
    }
    function loadTarget(){
      var s=subs.find(function(item){return item.id===who.value})||subs[0];
      mode.value=s.auto==='8'?'loop':s.auto==='7'?'daily':s.auto?'weekly':'off';
      day.value=mode.value==='weekly'?s.auto:'6';
      hours.value=String(s.hours||2);time.value=scheduleClock(s);boot.checked=!!s.boot;
      editFields();
    }
    who.onchange=loadTarget;mode.onchange=editFields;
    time.oninput=time.onchange=day.onchange=hours.onchange=boot.onchange=previewSchedule;
    var body=el('div','rb-form pw-schedule',[
      field('اشتراک',who),field('تکرار',mode),fields,
      el('label','pw-onboot',[boot,'هنگام روشن شدن مودم یک بار به‌روز شود']),
      preview,el('small','',cfg.enabled?'با ذخیره، PassWall2 دوباره راه‌اندازی می‌شود و ممکن است اتصال چند ثانیه قطع شود.':'PassWall2 خاموش است. زمان‌بندی پس از روشن شدن سرویس اجرا می‌شود.'),err
    ]);
    loadTarget();
    dialog('به‌روزرسانی خودکار اشتراک‌ها',body,[btn('انصراف',dismiss),submit]);
  }
  function subsPage(){
    var subs=list(meta().subs),queue=[];
    var all=btn('به‌روزرسانی همه',function(){refreshSub('all','تمام اشتراک‌ها')},'restart');
    var automatic=btn('به‌روزرسانی خودکار',function(){scheduleDialog(subs)},'clock','pw-blue pw-schedule-open');
    automatic.disabled=all.disabled=!subs.length||busy||meta().job==='running';
    var block=el('section','rb-panel rb-top pw-subscriptions',[
      el('div','rb-flex',[el('div','',[el('h3','','اشتراک‌ها'),el('small','','برای اضافه کردن سرورهای یک ارائه‌دهنده، لینک ساب را وارد کن.')]),
      el('div','rb-actions',[automatic,all,btn('افزودن ساب',function(){subDialog()},'add','rb-primary')])])
    ]);
    subs.forEach(function(s){
      var updateOne=btn('به‌روزرسانی',function(){refreshSub(s.id,s.name)},'restart');
      updateOne.disabled=meta().job==='running';
      var info=el('div','rb-pills',[tag(s.count+' سرور','blue'),tag(scheduleLabel(s),s.auto||s.boot?'green':''),s.auto&&s.boot?tag('هنگام روشن شدن'):null]);
      var editLink=btn('تغییر لینک',function(){subDialog(s)},'edit');
      var usage=planUsage(s);
      queue.push(usage);
      block.append(el('section','pw-subrow pw-plan',[
        el('div','rb-flex',[el('div','pw-subname',[el('bdi','',s.name),info]),
          el('div','rb-actions',[updateOne,editLink,routeLink('تنظیمات پیشرفته','node_subscribe_config/'+encodeURIComponent(s.id),'settings')])]),
        usage.row
      ]));
    });
    if(!subs.length)block.append(el('p','rb-empty','هنوز اشتراکی اضافه نشده است.'));
    container.append(block);
    async function next(){
      while(block.isConnected&&queue.length)await queue.shift().load(false);
    }
    // A direct subscription URL mounts after the initial render. Limit work on the router.
    if(queue.length)setTimeout(function(){next();next()},0);
  }
  function importLinks(){
    if(!ready())return;
    var box=input('','لینک کانفیگ','vless://…\nss://…',true);
    var err=el('p','rb-error',null,{role:'alert'});
    function add(){
      var rows=lines(box.value);
      if(!rows.length||rows.some(function(v){return !/^(vless|vmess|trojan|ss|hy2|hysteria2|tuic):\/\/.+/i.test(v)})){err.textContent=errors.link;return}
      if(rows.length>120||new TextEncoder().encode(rows.join('\n')).length>44000){err.textContent='در هر بار حداکثر ۱۲۰ لینک و ۴۴ کیلوبایت وارد کن.';return}
      action({op:'links',links:rows.map(function(v){return v.replace(/^[a-z0-9]+:/i,function(s){return s.toLowerCase()})}).join('\n')});
    }
    dialog('ورود کانفیگ با لینک',el('div','rb-form',[field('لینک کانفیگ',box,'هر لینک در یک خط. این بخش مخصوص کانفیگ تکی یا فهرست لینک‌هاست.'),err]),
      [btn('انصراف',dismiss),btn('وارد کردن',add,'add','rb-primary')]);box.focus();
  }
  function manualNode(){
    if(!ready())return;
    var name=input('','نام کانفیگ','نام سرور');name.dir='auto';
    var proto=select([['vless','VLESS'],['vmess','VMess'],['trojan','Trojan'],['shadowsocks','Shadowsocks']],'vless','پروتکل');
    var addr=input('','آدرس سرور','server.example'),port=input('','پورت','443');port.inputMode='numeric';
    var pass=input('','شناسه یا رمز','UUID');pass.type='password';pass.autocomplete='new-password';
    var method=select(['aes-128-gcm','aes-256-gcm','chacha20-ietf-poly1305'].map(function(v){return [v,v]}),'aes-128-gcm','روش رمزنگاری');
    var transport=select([['tcp','TCP'],['ws','WebSocket']],'tcp','انتقال');
    var tls=el('input','',null,{type:'checkbox'});tls.checked=true;
    var sni=input('','SNI','server.example'),path=input('/','مسیر وب‌سوکت','/'),host=input('','Host','server.example');
    var err=el('p','rb-error',null,{role:'alert'}),extra=el('div','rb-grid');
    var engine=meta().core||draft.core||'Xray';
    function adjust(){
      var ss=proto.value==='shadowsocks',uuid=['vless','vmess'].includes(proto.value);
      pass.placeholder=uuid?'UUID':'Password';
      extra.replaceChildren(field(uuid?'شناسهٔ UUID':'رمز سرور',pass),ss?field('روش رمزنگاری',method):field('انتقال',transport));
      if(!ss){
        if(transport.value==='ws')extra.append(field('مسیر وب‌سوکت',path),field('Host',host));
        extra.append(el('label','pw-first',[tls,'TLS']));
        if(tls.checked)extra.append(field('SNI',sni));
      }
    }
    proto.onchange=transport.onchange=tls.onchange=adjust;adjust();
    function add(){
      if(!name.value.trim()||!addr.value.trim()||!pass.value||!/^\d+$/.test(port.value)||+port.value<1||+port.value>65535){err.textContent='نام، آدرس، پورت و شناسه یا رمز را کامل کن.';return}
      action({op:'manual',name:name.value.trim(),protocol:proto.value,address:addr.value.trim(),port:port.value,
        secret:pass.value,method:method.value,tls:tls.checked,sni:sni.value.trim(),host:host.value.trim(),path:path.value,transport:transport.value,core:engine},
        'کانفیگ ذخیره شد. برای استفاده، سرور را انتخاب کن.');
    }
    dialog('کانفیگ خالی',el('div','rb-form',[
      el('div','rb-grid',[field('نام کانفیگ',name),field('پروتکل',proto),field('آدرس سرور',addr),field('پورت',port)]),extra,
      el('small','','برای Reality، XHTTP و گزینه‌های پیشرفته از لینک کانفیگ یا ویرایشگر کامل نودها استفاده کن.'),err]),
      [btn('انصراف',dismiss),btn('ثبت کانفیگ',add,'save','rb-primary')]);name.focus();
  }
  // Keep binary updates independent from selecting an engine for all nodes.
  function versionControls(panel){
    var rows={},notice=el('div','pw-install-note',null,{role:'status','aria-live':'polite'});
    var timer,watching=false;
    var steps={queued:'در صف',resolve:'بررسی نسخه در GitHub',download:'دریافت فایل',verify:'بررسی SHA-256 و استخراج فایل',
      validate:'آزمایش تنظیمات فعال',replace:'جایگزینی فایل',restart:'راه‌اندازی و بررسی PassWall2'};
    function paint(job){
      var error=job.failure;
      notice.className='pw-install-note '+(error?'rb-error':job.running?'pw-progress':'pw-success');
      notice.replaceChildren();
      if(!job.core)return;
      notice.append(el('bdi','',job.core+' '+job.target,{dir:'ltr'}),' · ',
        error?(errors[error]||'نصب کامل نشد. نسخهٔ نصب‌شده را بررسی کن.'):
        job.running?(steps[job.step]||'در حال نصب')+'… برق مودم را قطع نکن.':
        job.restarted?'نصب شد و PassWall2 دوباره اجرا شد.':'نصب شد.');
    }
    async function refresh(){
      clearTimeout(timer);
      if(!panel.isConnected)return;
      try{
        var state=await manage({op:'versions'}),job=state.job||{};
        if(!panel.isConnected)return;
        Object.keys(rows).forEach(function(name){
          var row=rows[name],v=state.versions[name];
          row.current=v;
          row.value.textContent=v||'نامشخص';
          row.button.disabled=!v||!!job.running;
          row.select.disabled=!!job.running;
        });
        paint(job);
        if(watching&&!job.running)engines.refresh();
        watching=!!job.running;
        if(watching)timer=setTimeout(refresh,2300);
      }catch(e){
        notice.className='pw-install-note rb-error';
        notice.replaceChildren('خواندن وضعیت نصب ممکن نشد. ',btn('تلاش مجدد',refresh,'restart'));
        if(watching)timer=setTimeout(refresh,5000);
      }
    }
    async function start(name,from,target){
      if(!ready())return;
      try{
        var job=await manage({op:'install_version',core:name,from:from,target:target,confirmed:true});
        watching=true;
        paint(job);
        refresh();
      }catch(e){message(e.message,true);refresh()}
    }
    function open(name){
      var from=rows[name].current,example=name==='Xray'?'v26.11.9':'v1.14.11';
      var versions=select([['','دریافت فهرست…']],'','نسخه‌های اخیر');
      var manual=input('','نسخهٔ دلخواه',example),hint=el('small','',null,{role:'status'});
      var error=el('div','rb-error',null,{role:'alert'}),touched=false;
      var retry=btn('تازه‌سازی فهرست',function(){loadVersions(true)},'restart','',true);
      var form=el('div','rb-form pw-version-form',[
        el('div','rb-flex',[el('span','','نسخهٔ نصب‌شده'),tag(from,'green')]),
        el('div','pw-release-line',[field('نسخه‌های اخیر',versions),retry]),
        field('نسخهٔ دلخواه',manual,'شمارهٔ نسخهٔ رسمی را با یا بدون v وارد کن. می‌توانی به نسخهٔ قدیمی‌تر هم برگردی.'),
        hint,error
      ]);
      var next=btn('ادامه',function(){
        if(!ready()){dismiss();return}
        var target=normalize();
        if(!target||target===from)return;
        confirmBox('نصب '+name+' '+target,'نسخهٔ '+from+' با '+target+' جایگزین می‌شود. اگر این هسته در حال استفاده باشد، PassWall2 دوباره راه‌اندازی می‌شود و اتصال ممکن است لحظه‌ای قطع شود. انتخاب هسته و تنظیمات نودها حفظ می‌شوند.',function(){
          start(name,from,target);
        },'تأیید و نصب');
      },'check','rb-primary');
      function normalize(){
        var v=manual.value.trim();
        return v.length<=48&&/^v?\d+\.\d+\.\d+(?:-[a-zA-Z0-9][a-zA-Z0-9.-]*)?$/.test(v)?'v'+v.replace(/^v/,''):'';
      }
      function sync(){
        var v=normalize();
        versions.value=Array.from(versions.options).some(function(o){return o.value===v})?v:'';
        next.disabled=!v||v===from;
        hint.textContent=v===from?'همین نسخه نصب است.':v?'نسخهٔ انتخابی برای نصب '+v:manual.value.trim()?errors.version:'';
      }
      manual.maxLength=48;
      manual.oninput=function(){touched=true;sync()};
      versions.onchange=function(){touched=true;manual.value=versions.value;sync()};
      next.disabled=true;
      dialog('مدیریت نسخهٔ '+name,form,[btn('انصراف',dismiss),next]);
      async function loadVersions(force){
        versions.disabled=retry.disabled=true;
        error.textContent='';
        try{
          var result=await manage({op:'releases',core:name,refresh:force});
          while(result.running&&form.isConnected){
            await new Promise(function(done){setTimeout(done,1350)});
            if(!form.isConnected)return;
            result=(await manage({op:'versions'})).catalog[name];
          }
          if(!form.isConnected)return;
          if(result.failure||!result.latest)throw Error('فهرست از GitHub دریافت نشد. دوباره تلاش کن یا شمارهٔ نسخه را وارد کن.');
          versions.replaceChildren(el('option','','انتخاب نسخه',{value:''}));
          list(result.tags).forEach(function(v){
            var label=v+(v===result.latest?' · آخرین نسخهٔ پایدار':'')+(v===from?' · نصب‌شده':'');
            versions.append(el('option','',label,{value:v}));
          });
          versions.disabled=false;
          if(!touched)manual.value=result.latest;
          sync();
        }catch(e){
          versions.replaceChildren(el('option','','فهرست در دسترس نیست',{value:''}));
          error.textContent=e.message;
        }finally{retry.disabled=false}
      }
      loadVersions(false);
    }
    return {
      row:function(name,b){
        var value=el('bdi','pw-version','…',{dir:'ltr'}),button=btn('مدیریت نسخه',function(){open(name)},'restart','pw-upgrade');
        button.setAttribute('aria-label','مدیریت نسخهٔ '+name);
        button.disabled=true;
        rows[name]={button:button,value:value,select:b};
        return el('div','pw-core-unit',[b,el('div','pw-version-row',[value,button])]);
      },
      attach:function(){
        panel.append(notice);
        // A direct ?panel=core visit builds the first render before host.prepend(root).
        timer=setTimeout(refresh,0);
      }
    };
  }
  function wgChoice(value,label,allowAuto){
    var opts=list(meta().cores).filter(function(c){return c.name==='Xray'||c.name==='sing-box'}).map(function(c){return [c.name,c.name]});
    if(allowAuto)opts.unshift(['auto','همراه هستهٔ اصلی ('+draft.core+')']);
    if(!opts.some(function(o){return o[0]===value})&&value&&allowAuto)opts.push([value,value+' (در دسترس نیست)']);
    return select(opts,opts.some(function(o){return o[0]===value})?value:opts.length?opts[0][0]:'',label);
  }
  function addVPN(kind){
    if(!ready())return;
    var ov=kind==='openvpn',title=ov?'OpenVPN':'WireGuard',ext=ov?'.ovpn':'.conf';
    var engine=ov?null:wgChoice(draft.core,'هستهٔ WireGuard',false);
    var name=input('','نام اتصال',title);name.dir='auto';name.maxLength=60;
    var file=el('input','pw-vpn-file',null,{type:'file',accept:ext+',.txt',dir:'ltr'});
    var paste=input('','متن کانفیگ',ov?'client\n…':'[Interface]\n…',true);
    var toggle=el('details','pw-vpn-text',[el('summary','','یا وارد کردن متن کانفیگ'),paste]);
    var user=input('','نام کاربری OpenVPN'),pass=input('','رمز OpenVPN');
    pass.type='password';pass.autocomplete='new-password';
    var err=el('p','rb-error',null,{role:'alert'});
    file.onchange=function(){
      if(file.files[0]&&!name.value.trim())name.value=file.files[0].name.replace(/\.(conf|ovpn|txt)$/i,'').slice(0,60);
    };
    var save=btn('بررسی و افزودن',async function(){
      var current=modal,selected=file.files[0],text=paste.value.trim();
      if(!name.value.trim()){err.textContent='نام اتصال را بنویس.';return}
      if(!!selected===!!text){err.textContent='یک فایل انتخاب کن یا متن کانفیگ را وارد کن.';return}
      save.disabled=true;
      try{
        if(selected&&selected.size>44000)throw Error('حداکثر حجم فایل ۴۴ کیلوبایت است.');
        if(selected)text=await selected.text();
        if(!current||current!==modal)return;
        var q={op:'vpn',kind:kind,name:name.value.trim(),config:text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')};
        if(ov){q.username=user.value;q.password=pass.value}
        else q.core=engine.value;
        if(new TextEncoder().encode(JSON.stringify(q)).length>53500)throw Error(errors.size);
        await action(q,'کانفیگ ثبت شد. برای استفاده، نود را انتخاب کن و «ذخیره و اجرا» را بزن.');
      }catch(e){err.textContent=e.message}finally{save.disabled=false}
    },'add','rb-primary');
    dialog('افزودن '+title,el('div','rb-form',[
      field('نام اتصال',name),field('فایل '+ext,file,ov?
        'فایل تک‌سرور TUN با گواهی CA و کلیدهای داخلی. فایل‌های دارای اسکریپت قابل استفاده نیستند.':
        'فایل تک‌سرور با یک Peer و مسیر کامل IPv4. تنظیمات DNS پنل حفظ می‌شوند.'),
      toggle,ov?el('div','rb-grid',[field('نام کاربری سرویس (اختیاری)',user),field('رمز سرویس (اختیاری)',pass)]):field('هستهٔ WireGuard',engine,'بعداً هم می‌توانی هستهٔ این اتصال را تغییر بدهی.'),
      el('small','',ov?'اتصال را sing-box برقرار می‌کند. در حالت Xray هم قوانین مسیر اجرا می‌شوند.':'کلیدها فقط برای ثبت اتصال به روتر فرستاده می‌شوند.'),err]),
      [btn('انصراف',dismiss),save],vpnLogo(kind));
  }
  function vpnPage(){
    var wrap=el('section','rb-panel rb-top pw-vpn-page');
    var boxes=el('div','pw-vpn-grid');
    wrap.append(el('div','rb-flex',[el('h3','','اتصال‌های VPN'),
      btn('مشاهدهٔ قوانین',function(){setPage('rules',true)},'route','rb-subtle')]),
      el('p','pw-vpn-note','قوانین مستقیم و مسدود حفظ می‌شوند. برای مقصدهای دیگر یک اتصال انتخاب کن و «ذخیره و اجرا» را بزن.'),boxes);
    ['wireguard','openvpn'].forEach(function(kind){
      var wg=kind==='wireguard',title=wg?'WireGuard':'OpenVPN';
      var rows=cfg.nodes.filter(function(n){return n.vpn===kind});
      var can=!!(meta().vpn||{})[kind];
      var add=btn('افزودن '+title,function(){addVPN(kind)},'add','pw-vpn-add');
      add.disabled=!can;
      var status=el('span','pw-vpn-status','در حال بررسی',{'data-vpn-status':title,
        title:'حضور در تنظیمات در حال اجرا را نشان می‌دهد. برای بررسی اتصال، پینگ HTTPS بگیر.'});
      var panel=el('section','pw-vpn-card',[
        el('div','rb-flex',[el('div','pw-vpn-title',[vpnLogo(kind),el('bdi','',title),status]),add]),
        el('small','',wg?'فایل ‎.conf یا متن کانفیگ • هستهٔ هر اتصال جدا انتخاب می‌شود.':'فایل ‎.ovpn یا متن کانفیگ • اجرا با sing-box')
      ],{'aria-label':title});
      if(!can)panel.append(el('p','rb-error','ابزار لازم برای این خروجی در دسترس نیست.'));
      else if(!rows.length)panel.append(el('p','pw-vpn-empty','هنوز اتصالی اضافه نشده است.'));
      rows.forEach(function(n){
        var chosen=draft.fallback===n.id;
        var use=btn(chosen?'انتخاب شده':'انتخاب',function(){
          draft.fallback=n.id;render();markChanged();
        },chosen?'check':'servers',chosen?'pw-chosen':'');
        use.disabled=blocked||draft.chained||chosen||!can;
        var item=el('article','pw-vpn-item'+(chosen?' pw-selected':''),[
          el('div','rb-flex',[el('bdi','pw-vpn-name',n.name),use])
        ]);
        if(wg){
          var choice=(draft.wgCores||{})[n.id]||n.wgCore||'auto';
          var engine=wgChoice(choice,'هستهٔ '+n.name,true);
          engine.disabled=blocked||!can;
          engine.onchange=function(){
            var changes=Object.assign(Object.create(null),draft.wgCores);
            if(engine.value===(n.wgCore||'auto'))delete changes[n.id];
            else changes[n.id]=engine.value;
            if(Object.keys(changes).length)draft.wgCores=changes;else delete draft.wgCores;
            render();markChanged();
          };
          item.append(field('هستهٔ اتصال',engine,choice!==(n.wgCore||'auto')?'تغییر ذخیره نشده است.':''));
        }else item.append(tag('sing-box','violet'));
        panel.append(item);
      });
      boxes.append(panel);
    });
    container.append(wrap);engines.sync();
  }
  function corePage(){
    var m=meta(),cores=list(m.cores),active=m.mixed?'':m.core;
    var panel=el('section','rb-panel rb-top pw-cores',[
      el('div','rb-flex',[el('h3','','انتخاب هسته'),tag(active&&m.compat?'مسیریابی sing-box با کمک Xray':active?'انتخاب سراسری · '+active:m.mixed?'تنظیمات ناهماهنگ':'انتخاب سراسری انجام نشده',active?'green':'amber')]),
      el('p','','هسته را انتخاب کن تا خروجی همهٔ نودها بررسی شود. اگر نودی به Xray نیاز داشته باشد، پیش از ثبت از تو تأیید می‌گیریم.')]);
    var updates=versionControls(panel),cards=el('div','pw-corecards'),review=el('div','pw-review');
    var reasons={xhttp:'XHTTP',splithttp:'SplitHTTP',encryption:'رمزنگاری VLESS',tls_options:'تنظیمات TLS',vmess_options:'گزینه‌های VMess',
      balancing:'گروه توازن بار',plugin:'افزونه یا چندگانه‌سازی',tcp_guise:'پوشش TCP'};
    function chooseCore(c){
      if(!ready())return;
      var failed=list(c.blocked);
      if(failed.length){
        var assist=c.assist===true&&m.guard;
        var items=el('div','rb-form',[el('p','',assist?
            'مسیریابی با sing-box انجام می‌شود. برای اتصال به '+failed.length+' نود زیر از Xray استفاده می‌شود. تنظیم جداگانهٔ WireGuard حفظ می‌شود. این انتخاب برای اشتراک‌های بعدی هم اعمال می‌شود.':
          'این موارد با '+c.name+' سازگار نیستند. هیچ تغییری ثبت نشد.')]);
        var details=el('details','pw-blocked',[el('summary','',failed.length+' نود · نمایش جزئیات')]);
        details.open=!assist;
        failed.forEach(function(v){details.append(el('div','pw-subrow',[el('bdi','',v.name),tag(reasons[v.reason]||v.reason,'amber')]))});
        items.append(details);
        var actions=[btn('انصراف',dismiss)];
        if(assist){
          items.append(el('small','','نودهای غیرفعال XHTTP بدون TLS و رمزنگاری که Xray نمی‌پذیرد، بدون تغییر می‌مانند و گزارش می‌شوند.'));
          if(cfg.enabled)items.append(el('small','','راه‌اندازی مجدد ممکن است اتصال را چند ثانیه قطع کند.'));
          items.append(el('p','rb-error',''));
          actions.push(btn('تأیید sing-box با کمک Xray',function(){
            action({op:'core',core:'sing-box',compat:true},'مسیریابی با sing-box فعال شد. نودهای مشخص‌شده با Xray اجرا می‌شوند.');
          },'check','rb-primary pw-assist'));
        }
        dialog(assist?'انتخاب sing-box با کمک Xray':'موارد ناسازگار با '+c.name,items,actions);
        return;
      }
      if(!m.guard){message(errors.guard,true);return}
      confirmBox('انتخاب سراسری '+c.name,'خروجی هر '+cfg.nodes.length+' نود ابتدا بررسی می‌شود. پروتکل و تنظیمات امنیتی حفظ می‌شوند.'+
        (cfg.enabled?' هنگام راه‌اندازی مجدد ممکن است اتصال چند ثانیه قطع شود.':' سرویس خاموش می‌ماند.'),function(){
        action({op:'core',core:c.name},'هستهٔ اصلی به '+c.name+' تغییر کرد. تنظیم جداگانهٔ اتصال‌های VPN حفظ شد.');
      },'تأیید و اجرا');
    }
    cores.forEach(function(c){
      var n=list(c.blocked).length;
      var b=btn(c.name,function(){chooseCore(c)},null,'pw-corecard');
      b.dataset.engine=c.name;
      b.setAttribute('aria-pressed',String(c.name===active));
      b.replaceChildren(coreLogo(c.name,'pw-emblem'),el('span','',[el('bdi','',c.name),
        el('small','',c.assist?n+' نود با کمک Xray':n?'بررسی '+n+' مورد ناسازگار':c.name===active?'انتخاب سراسری':'انتخاب برای همه')]),c.name===active?icon('check'):'');
      cards.append(updates.row(c.name,b));
    });
    if(!cores.length)review.append(el('p','','هستهٔ قابل انتخاب پیدا نشد.'));
    if(!m.guard)review.append(el('p','rb-error',errors.guard));
    if(m.mixed)review.append(el('p','rb-copy','تنظیمات بعضی نودها تغییر کرده است. هستهٔ سراسری را دوباره انتخاب کن.'));
    var repairs=list(m.repairs);
    if(!m.core&&repairs.length){
      var fix=btn('بررسی و اصلاح VLESS',function(){
        if(!ready())return;
        var body=el('div','rb-form',[el('p','','فقط موارد زیر با حفظ رمزنگاری به Xray منتقل می‌شوند. اگر حتی یک مورد تأیید نشود، تغییری ثبت نمی‌شود. در صورت روشن بودن سرویس، اتصال لحظه‌ای قطع می‌شود.')]);
        repairs.forEach(function(v){body.append(el('bdi','pw-repair-name',v.name))});
        dialog('اصلاح '+repairs.length+' کانفیگ VLESS',body,[btn('انصراف',dismiss),btn('تأیید اصلاح',function(){
          action({op:'repair',ids:repairs.map(function(n){return n.id})},'کانفیگ‌ها برای Xray اصلاح شدند. پینگ واقعی را دوباره اجرا کن.');
        },'check','rb-primary')]);
      },'edit','pw-repair-btn');
      fix.disabled=!cores.some(function(c){return c.name==='Xray'});
      review.append(el('div','rb-flex pw-repair',[el('div','',[el('strong','',repairs.length+' کانفیگ VLESS روی sing-box'),
        el('p','','این کانفیگ‌ها تنظیمات رمزنگاری دارند که خروجی فعلی sing-box استفاده نمی‌کند. تغییر فقط پس از تأیید انجام می‌شود.')]),fix]));
    }
    panel.append(cards,review);container.append(panel);engines.sync();updates.attach();
  }
  function selected(){return cfg.selected===draft.id}
  async function power(on){
    if(busy||dirty||cfg.pending)return;
    busy=true;container.inert=true;message('در حال تغییر وضعیت PassWall2…');
    try{
      var next=await call('switch',{id:draft.id,version:cfg.version,enabled:on});
      update(next);pick(draft.id);
      message(on?'پروفایل انتخاب شد و فرمان شروع ارسال شد.':'کلید اصلی PassWall2 خاموش شد. اتصال دستگاه‌های دارای قانون اختصاصی را جداگانه بررسی کن.');
    }catch(e){message(e.message,true)}
    finally{busy=false;container.inert=false;render()}
  }
  function choosePower(){
    var on=!isCurrent();
    confirmBox(on?'فعال‌سازی پروفایل':'خاموش کردن PassWall2',
      on?'پروفایل «'+draft.name+'» برای شبکه فعال شود؟ مسیر دستگاه‌ها ممکن است تغییر کند.':'با خاموش کردن کلید اصلی، ترافیک ممکن است مستقیم از اینترنت عبور کند. ادامه می‌دهی؟',
      function(){power(on)},on?'فعال‌سازی':'خاموش کردن');
  }
  function kind(o){return o==='_direct'?'direct':o==='_blackhole'?'block':o?'proxy':'off'}
  function statName(o){return ({direct:'مستقیم',block:'مسدود',proxy:'سرور یا پیش‌فرض',off:'غیرفعال'})[o]}
  function markChanged(){
    change();
    if(dirty)live.replaceChildren();
  }
  function journalPage(){
    var prefs=meta().logging;
    if(!prefs){container.append(el('p','rb-copy','تنظیمات گزارش روی این نسخه در دسترس نیست.'));return}
    if(!logDraft||logDraft.version!==cfg.version)logDraft={version:cfg.version,level:prefs.level,enabled:prefs.enabled};
    var levels=[['error','خطا','فقط خطاها'],['warn','هشدار','خطا و هشدار'],['info','اطلاعات','رویدادهای معمول و هشدارها'],['debug','اشکال‌زدایی','جزئیات بیشتر برای عیب‌یابی، با مصرف حافظهٔ بیشتر']];
    var setting=el('section','rb-panel rb-top pw-log-settings');
    var switches=el('div','pw-levels',null,{role:'group','aria-label':'سطح ثبت لاگ هسته'});
    var toggle=btn('ثبت لاگ هسته',function(){logDraft.enabled=!logDraft.enabled;sync()},null,'pw-log-toggle');
    toggle.setAttribute('role','switch');
    var hint=el('p','pw-level-hint','',{'aria-live':'polite'});
    var reset=btn('لغو',function(){logDraft.level=prefs.level;logDraft.enabled=prefs.enabled;sync()});
    var save=btn(cfg.enabled?'اعمال سطح لاگ':'ذخیرهٔ تنظیمات لاگ',function(){
      if(!ready())return;
      var request={op:'logging',level:logDraft.level,enabled:logDraft.enabled};
      confirmBox('ذخیرهٔ تنظیمات گزارش',cfg.enabled?'برای اعمال این تغییر، PassWall2 دوباره راه‌اندازی می‌شود و اتصال پروکسی چند لحظه قطع می‌شود. ادامه می‌دهی؟':'تنظیمات در اجرای بعدی PassWall2 استفاده می‌شود.',
        function(){action(request,'تنظیمات ثبت لاگ ذخیره شد.')},'تأیید و ذخیره');
    },'save','rb-primary');
    levels.forEach(function(row){
      var key=row[0],b=btn(row[1],function(){logDraft.level=key;sync()},null,'pw-level');
      b.append(el('bdi','',key,{dir:'ltr'}));b.dataset.level=key;switches.append(b);
    });
    function changed(){return logDraft.enabled!==prefs.enabled||logDraft.level!==prefs.level}
    function sync(){
      toggle.setAttribute('aria-checked',String(logDraft.enabled));
      Array.from(switches.children).forEach(function(b){
        b.setAttribute('aria-pressed',String(b.dataset.level===logDraft.level));
        b.disabled=!logDraft.enabled;
      });
      var choice=levels.find(function(row){return row[0]===logDraft.level});
      hint.textContent=logDraft.enabled?choice[2]+' · سطح انتخابی روی پیام‌های جدید هسته اعمال می‌شود.':'ثبت پیام‌های جدید هسته متوقف می‌شود. گزارش سرویس جداست.';
      reset.hidden=!changed();save.disabled=!changed()||busy||cfg.pending||meta().job==='running';
    }
    setting.append(el('div','rb-flex',[el('h3','','سطح لاگ هسته'),toggle]),switches,
      el('div','rb-flex',[hint,el('div','rb-actions',[reset,save])]));
    sync();

    var panel=el('section','rb-panel rb-top pw-journal'),timer,stopped=false,paused=false,serial=0,records='',missing=false;
    var viewer=el('pre','pw-lines','در حال خواندن…',{dir:'ltr',tabindex:'0','aria-label':'آخرین پیام‌های گزارش'});
    var summary=el('small','pw-log-state','',{role:'status'});
    var filter=input('','جست‌وجو در گزارش','جست‌وجو در گزارش');filter.dir='auto';
    var channels=el('div','pw-log-channels',null,{role:'group','aria-label':'منبع گزارش'});
    var pause=btn('توقف نمایش زنده',function(){
      paused=!paused;pause.textContent=paused?'ادامهٔ نمایش زنده':'توقف نمایش زنده';
      pause.setAttribute('aria-label',pause.textContent);pause.title=pause.textContent;
      if(paused){clearTimeout(timer);serial++;summary.textContent='نمایش زنده متوقف است'}else readLog();
    },null,'pw-log-pause');
    var refresh=btn('تازه‌سازی گزارش',readLog,'restart','',true);
    var clear=btn('پاک کردن گزارش سرویس',function(){
      confirmBox('پاک کردن گزارش سرویس','پیام‌های ثبت‌شدهٔ سرویس پاک می‌شوند. این کار قابل بازگشت نیست.',async function(){
        try{
          var response=await fetch(href('clear_log'),{cache:'no-store',credentials:'same-origin',redirect:'error'});
          if(!response.ok)throw Error();
          readLog();
        }catch(e){summary.textContent='پاک کردن گزارش انجام نشد.'}
      },'پاک کردن');
    },'remove','rb-danger',true);
    function draw(resetScroll){
      var text=records,query=filter.value.trim().toLowerCase();
      if(query)text=text.split('\n').filter(function(line){return line.toLowerCase().includes(query)}).join('\n');
      var next=text||(query?'نتیجه‌ای پیدا نشد.':logSource==='core'&&!prefs.enabled?'ثبت لاگ هسته خاموش است.':missing?'هنوز فایل گزارشی ساخته نشده است.':'گزارش خالی است.');
      if(viewer.textContent===next)return;
      var prev=viewer.scrollTop,end=resetScroll||prev+viewer.clientHeight>=viewer.scrollHeight-16;
      viewer.textContent=next;
      viewer.dir=text?'ltr':'rtl';viewer.scrollTop=end?viewer.scrollHeight:prev;
    }
    async function readLog(){
      clearTimeout(timer);
      var index=++serial;
      try{
        var value=await manage({op:'journal',source:logSource});
        if(stopped||serial!==index||!panel.isConnected)return;
        if(typeof value.data!=='string')throw Error();
        var bytes=Uint8Array.from(atob(value.data),function(c){return c.charCodeAt(0)});
        records=new TextDecoder().decode(bytes).replace(/\x1b\[[0-9;]*m/g,'').trimEnd().split('\n').slice(-160).join('\n');
        missing=value.missing;draw(false);
        summary.textContent=(paused?'نمایش متوقف · ':'تازه‌سازی · ')+new Date().toLocaleTimeString('fa-IR');
      }catch(e){
        if(!stopped&&index===serial)summary.textContent='دریافت گزارش ناموفق بود. دوباره تلاش کن.';
      }finally{
        if(!paused&&!stopped&&index===serial&&panel.isConnected)timer=setTimeout(readLog,4000);
      }
    }
    function switchSource(key){
      logSource=key;clear.hidden=key!=='service';records='';viewer.textContent='در حال خواندن…';
      Array.from(channels.children).forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.source===key))});
      readLog();
    }
    [['core','لاگ هسته'],['service','لاگ سرویس']].forEach(function(row){
      var b=btn(row[1],function(){switchSource(row[0])});b.dataset.source=row[0];channels.append(b);
    });
    filter.oninput=function(){draw(true)};
    panel.append(el('div','rb-flex',[channels,el('div','rb-actions',[pause,refresh,clear])]),filter,viewer,
      el('div','rb-flex',[el('small','','تا ۱۶۰ خط آخر · آدرس لینک‌ها پنهان شده‌اند'),summary]));
    container.append(setting,panel);
    stopJournal=function(){stopped=true;clearTimeout(timer)};
    switchSource(logSource);
  }
  function serverPage(){
    var body=el('section','rb-panel rb-top pw-servers');
    var mode=select([['https','پینگ واقعی · HTTPS'],['icmp','پینگ ساده · ICMP']],pingMode,'نوع پینگ');
    mode.className='pw-test-mode';
    mode.onchange=function(){pingMode=mode.value;resetPings();serverPageHint();paintPing()};
    var hint=el('p','pw-ping-hint');
    function serverPageHint(){
      hint.textContent=pingMode==='https'?'هر کانفیگ جداگانه از اینترنت مودم به www.gstatic.com/generate_204 وصل می‌شود. زمان دریافت پاسخ ۲۰۴ نمایش داده می‌شود. سرور فعال تغییر نمی‌کند.':'زمان پاسخ ICMP تا سرور. پاسخ به پینگ ساده، کار کردن کانفیگ را تأیید نمی‌کند.';
    }
    serverPageHint();
    var pingAll=btn('پینگ همهٔ سرورها',function(){pingServers()},'ping','rb-primary pw-ping-all');
    var count=el('span','pw-ping-count','',{role:'status','aria-live':'polite'});
    var bar=el('progress','pw-progress',null,{'aria-label':'پیشرفت بررسی سرورها'});
    body.append(el('div','rb-flex pw-node-add',[el('h3','','مدیریت نودها'),el('div','rb-actions',[
      btn('کانفیگ خالی',manualNode,'add'),mode,pingAll,btn('ورود با لینک',importLinks,'servers')
    ])]));
    var searchNode=input(nodeQuery,'جست‌وجوی سرور','نام، پروتکل یا رمزنگاری');searchNode.dir='auto';
    var grid=el('div','pw-node-grid'),visible=new Map();
    function choose(id){draft.fallback=id;render();markChanged()}
    body.append(el('div','rb-flex pw-node-tools',[el('div','pw-node-search',[icon('search'),searchNode]),
      el('div','pw-ping-status',[count,bar])]),
      hint,grid);
    paintPing=function(){
      var disabled=!!pingRun||busy||cfg.pending||meta().job==='running';
      mode.disabled=disabled;
      pingAll.disabled=!!disabled||!cfg.nodes.length;
      pingAll.setAttribute('aria-busy',String(!!pingRun));
      count.textContent=pingInfo||cfg.nodes.length+' سرور';
      bar.hidden=!pingRun;
      if(pingRun){bar.max=pingRun.total;bar.value=pingRun.done}
      visible.forEach(function(ui,id){
        var v=pings.get(id)||{state:'idle',label:'—'};
        ui.button.disabled=!!disabled;
        if(ui.result.textContent===v.label&&ui.result.dataset.state===v.state)return;
        ui.result.className='pw-ping-result '+v.state;
        ui.result.title=pingMode==='https'?'اتصال HTTPS از کانفیگ':'پاسخ ICMP سرور';
        ui.result.dataset.state=v.state;
        ui.result.dir=v.state==='ok'?'ltr':'rtl';
        ui.result.textContent=v.label;
      });
    };
    function drawServers(){
      grid.replaceChildren();visible.clear();
      cfg.nodes.filter(function(n){return (n.name+' '+n.protocol+' '+(n.security||'')).toLowerCase().includes(nodeQuery.trim().toLowerCase())}).forEach(function(n){
        var chosen=n.id===draft.fallback;
        var b=btn(chosen?'انتخاب شده':'انتخاب',function(){choose(n.id)},chosen?'check':'servers',chosen?'pw-chosen':'');
        b.disabled=blocked||draft.chained||chosen;
        var ping=btn('پینگ',function(){pingServers(n)},'ping','pw-ping');
        ping.title='پینگ '+n.name;
        var result=el('bdi','pw-ping-result','—',{'aria-label':'نتیجهٔ پینگ '+n.name});
        visible.set(n.id,{button:ping,result:result});
        var editNode=n.vpn==='openvpn'?btn('مدیریت OpenVPN',function(){setPage('vpn',true)},'settings','',true):routeLink('ویرایش','node_config/'+encodeURIComponent(n.id),'edit');
        editNode.title='ویرایش '+n.name;editNode.setAttribute('aria-label',editNode.title);
        if(n.vpn==='openvpn'){editNode.title='مدیریت OpenVPN';editNode.setAttribute('aria-label',editNode.title)}
        editNode.classList.add('pw-edit-node');
        grid.append(el('article','pw-node'+(chosen?' pw-selected':''),[
          el('div','pw-node-heading',[el('bdi','',n.name),editNode]),
          el('div','rb-pills',[el('span','pw-node-type',[tag(n.protocol,'violet'),n.security?tag(n.security,'violet'):null],
            {dir:'ltr','aria-label':'نوع'}),result]),
          el('div','pw-node-actions',[b,ping])
        ]));
      });
      if(!grid.children.length)grid.append(el('p','rb-empty','سروری پیدا نشد.'));
      paintPing();
    }
    searchNode.oninput=function(){nodeQuery=searchNode.value;drawServers()};drawServers();container.append(body);
  }
  function isCurrent(){return cfg.enabled&&cfg.selected===draft.id}
  function outLabel(o){
    var n=cfg.nodes.find(function(v){return o===v.id});
    return ({'_direct':'DIRECT','_blackhole':'BLOCK','_default':'پیش‌فرض','':'غیرفعال'})[o]||(n?n.name:o);
  }
  function options(value,allowDefault){
    var o=[['_direct','مستقیم · DIRECT'],['_blackhole','مسدود · BLOCK']];
    if(allowDefault)o.push(['_default','خروجی پیش‌فرض'],['','غیرفعال']);
    cfg.nodes.forEach(function(n){o.push([n.id,n.name+' · '+n.protocol])});
    if(!o.some(function(x){return x[0]===value}))o.push([value,outLabel(value)+' · فعلی']);
    return o;
  }
  function dismiss(){if(modal){modal.close();modal.remove();modal=null}}
  function dialog(title,body,actions,logo){
    dismiss();modal=el('dialog','rb-dialog',null,{'aria-label':title,dir:'rtl'});
    var heading=el('h3',logo?'pw-vpn-heading':'',logo?[logo,title]:title);
    modal.append(el('div','rb-flex rb-head',[heading,btn('بستن',dismiss,'close','',true)]),body,el('div','rb-actions rb-bottom',actions));
    root.append(modal);modal.oncancel=function(e){e.preventDefault();dismiss()};modal.showModal();
  }
  function confirmBox(title,question,action,text){
    dialog(title,el('p','rb-copy',question),[btn('انصراف',dismiss),btn(text||'تأیید',function(){dismiss();action()},null,'rb-primary')]);
  }
  function change(){
    dirty=JSON.stringify(draft)!==JSON.stringify(active);
    saveBtn.disabled=!dirty||busy||blocked;clearBtn.hidden=!dirty;refreshBtn.disabled=dirty||busy||cfg.pending||!isCurrent();
    applyBtn.disabled=!dirty||busy||blocked||!isCurrent();powerBtn.disabled=dirty||busy||cfg.pending;
    applyBtn.hidden=!isCurrent();refreshBtn.hidden=!isCurrent();
    if(dirty&&!live.classList.contains('bad'))live.textContent='';
  }
  function update(next){
    if(cfg.version!==next.version)resetPings();
    next.profiles=list(next.profiles);next.nodes=list(next.nodes);
    next.profiles.forEach(function(p){p.rules=list(p.rules)});
    cfg=next;
  }
  async function submit(restart,apply){
    if(!restart&&routeConflict(draft.rules)){message(errors.route_conflict,true);return}
    if(busy||blocked&&!restart)return;
    busy=true;container.inert=true;message(restart?'در حال راه‌اندازی مجدد PassWall2…':'در حال بررسی و ذخیرهٔ قوانین…');
    try{
      var q={version:cfg.version,id:draft.id};
      if(restart){
        await call('restart',q);
        if(meta().refreshPending)update(await call('list'));
        engines.refresh();
        message('دستور راه‌اندازی مجدد PassWall2 انجام شد. وضعیت اتصال را در پنل بررسی کن.');
      }else{
        q.rules=draft.rules;q.fallback=draft.fallback;
        if(draft.wgCores)q.wgCores=draft.wgCores;
        var next=await call('save',q);update(next);pick(q.id);
        if(apply){
          try{
            await call('restart',{id:q.id,version:cfg.version});
            if(meta().refreshPending)update(await call('list'));
            engines.refresh();
            message('تغییرات ذخیره شد و فرمان راه‌اندازی مجدد اجرا شد.');
          }
          catch(err){message('تغییرات ذخیره شد. وضعیت اجرای مجدد را بررسی کن. '+err.message,true)}
          return;
        }
        message(isCurrent()?'ذخیره شد. برای اجرای تنظیمات جدید، راه‌اندازی مجدد PassWall2 را بزن.':'ذخیره شد. برای استفاده، این پروفایل را در PassWall2 انتخاب کن.');
      }
    }catch(e){message(e.message,true)}
    finally{busy=false;container.inert=false;render()}
  }
  function edit(r,duplicate,preset,iran){
    var fresh=!r||duplicate;
    var v=r?copy(r):{id:genId(),remarks:'',out:'_direct',network:'tcp,udp',domain_list:'',ip_list:'',port:'',inbound:'',protocol:'',source:''};
    if(duplicate){v.id=genId();v.remarks+=' (کپی)';v.chained=false}
    if(preset)v.out=preset;
    var first=el('input','',null,{type:'checkbox'});first.checked=!!preset;
    var name=input(v.remarks,'نام قانون','مثلاً سایت‌های ایرانی');name.dir='auto';name.maxLength=80;
    var out=select(options(v.out,true),v.out,'خروجی');out.disabled=!!v.chained;
    var net=select([['tcp,udp','TCP + UDP'],['tcp','TCP'],['udp','UDP']],v.network,'شبکه');
    var port=input(v.port,'پورت مقصد','80,443,1000-2000');
    var domains=input(v.domain_list,'دامنه‌ها','example.org\ndomain:ir\ngeosite:ir',true);
    var ips=input(v.ip_list,'آی‌پی‌ها','192.0.2.1\n2001:db8::/32\ngeoip:ir',true);
    var src=input(v.source,'آی‌پی مبدأ','192.168.1.10');
    var err=el('p','rb-error',null,{role:'alert'});
    function checks(key,opts,title){
      var group=el('div','rb-checks',el('span','',title));
      opts.forEach(function(x){
        var a=el('input','',null,{type:'checkbox',value:x[0]});a.checked=v[key].split(' ').includes(x[0]);
        group.append(el('label','',[a,x[1]]));
      });
      return group;
    }
    var inbound=checks('inbound',[['tproxy','شفاف'],['socks','SOCKS']],'ورودی');
    var proto=checks('protocol',['http','tls','quic','bittorrent'].map(function(v){return [v,v.toUpperCase()]}),'پروتکل');
    var adv=el('details','rb-advanced',[el('summary','','گزینه‌های پیشرفته'),field('آی‌پی مبدأ',src,'برای چند مبدأ از فاصله استفاده کن.'),inbound,proto]);
    adv.open=!!(v.inbound||v.protocol||v.source);
    var quick=btn('دامنه و IP ایران',function(){
      function add(a,vals){a.value=Array.from(new Set(lines(a.value).concat(vals))).join('\n')}
      add(domains,['domain:ir','domain:xn--mgba3a4f16a','geosite:ir']);add(ips,['geoip:ir']);
      if(!name.value)name.value='ایران';
    },'add','rb-small');
    var shortcut=el('div','pw-options');
    function modeOptions(){
      shortcut.replaceChildren();
      [['_direct','مستقیم','direct'],['_blackhole','مسدود','block'],['_default','پیش‌فرض','servers'],['','غیرفعال','power']].forEach(function(o){
        var b=btn(o[1],function(){out.value=o[0];modeOptions()},o[2],'pw-option '+kind(o[0]));
        b.setAttribute('aria-pressed',String(out.value===o[0]));b.disabled=out.disabled;shortcut.append(b);
      });
    }
    out.onchange=modeOptions;modeOptions();
    var body=el('div','rb-form',[
      shortcut,
      el('div','rb-grid',[field('نام قانون',name),field('خروجی',out),field('شبکه',net),field('پورت مقصد',port)]),
      el('div','rb-flex',[el('strong','','مقصدها'),quick]),
      el('div','rb-grid',[field('دامنه‌ها',domains,'هر خط یک دامنه، بدون https یا مسیر. برای تطبیق دقیق از full: استفاده کن.'),field('آی‌پی‌ها',ips,'هر خط یک IP، محدودهٔ CIDR یا شناسهٔ GeoIP.')]),
      fresh?el('label','pw-first',[first,'این قانون بالاتر از بقیه قرار بگیرد']):null,adv,err
    ]);
    function accept(){
      try{
        v.remarks=name.value.trim();v.network=net.value;v.out=out.value;v.port=port.value.trim().replace(/\s/g,'');v.source=src.value.trim();
        if(!v.remarks||/[<>]/.test(v.remarks)||new TextEncoder().encode(v.remarks).length>160)throw Error('نام کوتاه و معتبر بنویس.');
        if(v.port&&!v.port.split(',').every(function(x){var t=x.split('-');return /^\d+(-\d+)?$/.test(x)&&+t[0]>0&&+(t[1]||t[0])<=65535&&+t[0]<=+(t[1]||t[0])}))throw Error(errors.port);
        if(v.source&&!v.source.split(/\s+/).every(function(x){return cidr(x)||/^geoip:[\w.!-]+$/.test(x)}))throw Error(errors.source);
        v.domain_list=cleanDest(domains.value,false,r&&r.domain_list);
        v.ip_list=cleanDest(ips.value,true,r&&r.ip_list);
        if(!lines(v.domain_list+'\n'+v.ip_list).some(function(x){return !x.startsWith('#')}))throw Error(errors.empty);
        function val(group){return Array.from(group.querySelectorAll('input:checked'),function(a){return a.value}).join(' ')}
        v.protocol=val(proto);v.inbound=val(inbound);
        var candidate=draft.rules.slice();
        if(fresh){if(first.checked)candidate.unshift(v);else candidate.push(v)}else candidate[draft.rules.indexOf(r)]=v;
        if(routeConflict(candidate))throw Error(errors.route_conflict);
        if(fresh){if(first.checked)draft.rules.unshift(v);else draft.rules.push(v)}else draft.rules[draft.rules.indexOf(r)]=v;
        dismiss();search='';filter='all';reverse=false;render();markChanged();
      }catch(e){err.textContent=e.message;err.scrollIntoView({block:'nearest'})}
    }
    dialog(fresh?(preset?'افزودن قانون · '+statName(kind(preset)):'افزودن قانون'):'ویرایش قانون',body,[btn('انصراف',dismiss),btn(fresh?'افزودن':'ثبت ویرایش',accept,fresh?'add':'edit','rb-primary')]);
    if(iran)quick.click();
    name.focus();
  }
  function preview(r){
    var example=r&&lines(r.domain_list).find(function(x){return /^(domain:|full:)/.test(x)});
    var address=r&&lines(r.ip_list).find(function(x){return cidr(x)});
    var dest=input(example?example.slice(example.indexOf(':')+1):address?address.split('/')[0]:'','مقصد آزمایش','example.org');
    var network=select([['tcp','TCP'],['udp','UDP']],r&&r.network==='udp'?'udp':'tcp','شبکه');
    var defaultPort=r&&r.port?r.port.split(/[,-]/)[0]:'443';
    var port=input(defaultPort,'پورت','443'),serial=0,autoPort=false;
    var result=el('div','rb-result pw-path-result',null,{role:'status','aria-live':'polite','aria-atomic':'true'});
    function clear(){
      serial++;
      result.replaceChildren();
      result.removeAttribute('data-state');
    }
    function present(state,children){
      result.dataset.state=state;
      result.replaceChildren(el('div','pw-path-body',children));
      function fit(){
        if(!result.isConnected||!result.firstChild)return;
        var box=result.closest('dialog'),bounds=box.getBoundingClientRect(),area=result.getBoundingClientRect();
        var foot=box.querySelector('.rb-bottom');
        var limit=Math.min(bounds.bottom,foot.getBoundingClientRect().top);
        if(area.bottom>limit)box.scrollTop+=area.bottom-limit+12;
        else if(area.top<bounds.top)box.scrollTop+=area.top-bounds.top-12;
      }
      requestAnimationFrame(fit);
      setTimeout(fit,0);
      window.addEventListener('resize',fit);
    }
    async function run(){
      var step=++serial;
      try{
        var target=previewTarget(dest.value),value=target.host,net=network.value,num=latinDigits(port.value.trim());
        var ip=!!ipbytes(value),key=ip?'geoip:ir':'geosite:ir';
        var m=testRoute(draft,value,net,num);
        var needGeo=draft.rules.some(function(x){
          return x.out&&lines(ip?x.ip_list:x.domain_list).some(function(line){return line.toLowerCase()===key});
        });
        var label=el('bdi','pw-path-address',(value.includes(':')?'['+value+']':value)+':'+num+' · '+net.toUpperCase(),{dir:'ltr'});
        function paint(lookup,waiting){
          var state=kind(m.out),index=m.rule?draft.rules.indexOf(m.rule)+1:0;
          var title=state==='block'?'مسدود · BLOCK':state==='direct'?'مستقیم · DIRECT':'پروکسی · PROXY';
          var reason=index?'قانون '+index+' · '+m.rule.remarks:'مسیر پیش‌فرض';
          var geoText=waiting?'در حال بررسی فهرست ایران روی مودم…':
            lookup&&typeof lookup.match==='boolean'?(ip?'GeoIP':'GeoSite')+' ایران · '+(lookup.match?'عضو فهرست':'در فهرست نیست'):'';
          present(state,[
            el('div','rb-flex',[el('strong','pw-path-verdict',title),label]),
            el('div','pw-path-rule',[reason,state==='proxy'?el('bdi','',outLabel(m.out)):null]),
            r&&r!==m.rule?el('small','',r.out?'این مقصد به قانون انتخابی نرسید. ترتیب و شرایط را بررسی کن.':'قانون انتخابی غیرفعال است.'):null,
            geoText?el('small',waiting?'pw-path-loading':'pw-geo-match',geoText):null,
            needGeo&&!waiting&&!geoText?el('small','pw-path-warning','فهرست ایران در دسترس نیست. نتیجه فقط از قوانین محلی است.'):null,
            m.uncertain?el('small','pw-path-warning','نتیجه قطعی نیست. DNS، فهرست‌های جغرافیایی یا شرط‌های پیشرفته می‌توانند مسیر را تغییر دهند.'):null
          ]);
        }
        if(!needGeo){paint(null,false);return}
        if(!m.uncertain&&m.rule)paint(null,true);
        else present('loading',[label,el('span','pw-path-loading','در حال بررسی فهرست ایران روی مودم…')]);
        var timer,geo;
        try{
          geo=await Promise.race([call('iran',{value:value}),new Promise(function(done){timer=setTimeout(function(){done(null)},10000)})]);
        }catch(_){geo=null}finally{clearTimeout(timer)}
        if(step!==serial||!result.isConnected)return;
        m=testRoute(draft,value,net,num,geo);
        paint(geo,false);
      }catch(e){if(step===serial)present('error',[e.message])}
    }
    dest.oninput=function(){
      clear();
      var t;
      try{t=previewTarget(dest.value)}catch(_){}
      if(t&&t.port){port.value=t.port;autoPort=true}
      else if(autoPort){port.value=defaultPort;autoPort=false}
    };
    port.oninput=function(){autoPort=false;clear()};
    network.onchange=clear;
    dest.onkeydown=port.onkeydown=function(e){if(e.key==='Enter'&&!e.isComposing){e.preventDefault();run()}};
    dialog('پیش‌نمایش مسیر',el('div','rb-form pw-path-form',[field('دامنه، لینک سایت یا IP',dest),
      el('div','rb-grid',[field('شبکه',network),field('پورت',port)]),result,
      el('small','pw-path-hint',[(dirty?'پیش‌نویس ذخیره‌نشده':isCurrent()?'پروفایل فعال':'پروفایل غیرفعال')+' · مقصد طبق ترتیب قوانین بررسی می‌شود. این آزمایش به سایت وصل نمی‌شود و برای دامنه، IP را از DNS نمی‌گیرد.'])]),
      [btn('بستن',dismiss),btn('بررسی مسیر',run,'test','rb-primary')]);
    dest.focus();
  }
  function render(){
    paintPing=null;
    if(stopJournal){stopJournal();stopJournal=null}
    container.replaceChildren();
    saveBtn=btn('ذخیره',function(){submit(false)},'save','rb-subtle');
    clearBtn=btn('لغو تغییرات',function(){confirmBox('لغو تغییرات','ویرایش‌های ذخیره‌نشده کنار گذاشته شوند؟',function(){pick(active.id);message('');render()})});
    refreshBtn=btn('راه‌اندازی مجدد PassWall2',function(){confirmBox('اجرای قوانین ذخیره‌شده','اتصال پراکسی برای لحظاتی قطع می‌شود. سرویس PassWall2 دوباره راه‌اندازی شود؟',function(){submit(true)},'راه‌اندازی مجدد')},'restart','rb-soft',true);
    applyBtn=btn('ذخیره و اجرا',function(){
      confirmBox('ذخیره و اجرای تغییرات','تغییرات ثبت و PassWall2 دوباره راه‌اندازی می‌شود. اتصال پراکسی برای لحظاتی قطع می‌شود.',function(){submit(false,true)},'ذخیره و اجرا');
    },'check','rb-primary');
    powerBtn=btn(isCurrent()?'خاموش کردن':'فعال‌سازی پروفایل',choosePower,'power','pw-power');
    var status=engines.element;
    var fallbackTop=select(options(draft.fallback,false),draft.fallback,'مسیر سایر سایت‌ها');
    fallbackTop.disabled=blocked||draft.chained;
    fallbackTop.onchange=function(){draft.fallback=fallbackTop.value;render();markChanged()};
    var title=el('div','pw-name',[icon('brand'),el('h2','','PassWall2',{dir:'ltr'}),status]);
    var caption=el('small','pw-subtitle',isCurrent()?'پروفایل انتخاب‌شده در تنظیمات شبکه':(cfg.enabled?'این پروفایل برای شبکه انتخاب نشده':'ویرایش آفلاین پروفایل'));
    var info=el('div','pw-id',[title,page==='log'?null:caption]);
    var cmds=el('div','rb-actions pw-commands',[clearBtn,powerBtn,refreshBtn,saveBtn,applyBtn]);
    var titlebox=el('section','rb-panel rb-top',[
      el('div','rb-flex',[info,page==='log'&&!dirty?null:cmds]),
      page==='log'&&!dirty?null:el('div','pw-choices',[field('مسیر سایر سایت‌ها',fallbackTop)])
    ]);
    container.append(titlebox);
    engines.sync();
    if(integrated)container.append(navBar());
    if(meta().job==='running')container.append(el('p','rb-copy','به‌روزرسانی در حال اجراست…'));
    if(meta().refreshPending&&isCurrent())container.append(el('p','rb-copy pw-refresh-pending',
      'اشتراک یکی از نودهای مورد استفاده تغییر کرده است. اتصال فعلی با تنظیمات قبلی ادامه دارد. برای اجرای تنظیمات جدید، نود انتخاب‌شده را بررسی کن و هر وقت آماده بودی «راه‌اندازی مجدد PassWall2» را بزن.',{role:'status'}));
    if(page==='log'){change();journalPage();return}
    if(page==='nodes'||page==='subs'||page==='core'||page==='vpn'){
      change();
      if(page==='nodes')serverPage();else if(page==='subs')subsPage();else if(page==='vpn')vpnPage();else corePage();
      return;
    }
    var nav=el('div','rb-tabs');
    nav.append(el('h3','','قوانین روتینگ'),btn('آزمایش مسیر',function(){preview()},'test'));
    container.append(nav);
    if(blocked)container.append(el('p','rb-copy',errors[cfg.pending?'pending':'shared']));
    change();
    var total=draft.rules.length, count=el('strong'),percent=el('small'),searchBox=input(search,'جست‌وجوی قوانین','جست‌وجو');
    searchBox.dir='auto';
    var toggleCase=btn('حساس به حروف',function(){strict=!strict;draw()},null,'rb-mini');toggleCase.textContent='Aa';
    var toggleExact=btn('تطبیق کامل',function(){exact=!exact;draw()},null,'rb-mini');toggleExact.replaceChildren(el('u','','ab'));
    var sort=btn('برعکس کردن ترتیب نمایش',function(){reverse=!reverse;draw()},'sort','rb-sort',true);
    var add=btn('افزودن قانون',function(){edit()},'add','rb-primary');add.disabled=blocked;
    var header=el('div','rb-table-head',['قانون روتینگ','شبکه','مقصد','ورودی','خروجی',''].map(function(s){return el('span','',s)}));
    var rows=el('div','rb-rows');
    var summary=el('div','pw-stats',null,{'aria-label':'فیلتر قوانین'});
    var direct=btn('مستقیم',function(){edit(null,false,'_direct')},'direct','pw-direct');
    var block=btn('مسدود',function(){edit(null,false,'_blackhole')},'block','pw-block');
    direct.disabled=block.disabled=blocked;
    var iran=btn('ایران مستقیم',function(){
      var current=draft.rules.find(function(r){return r.out==='_direct'&&lines(r.domain_list).includes('geosite:ir')&&lines(r.ip_list).includes('geoip:ir')});
      if(current){edit(current);return}
      edit(null,false,'_direct',true);
    },'globe','pw-iran');
    iran.disabled=blocked;
    var actions=el('div','rb-actions pw-quick',[direct,block,iran,add]);
    var shown=el('div','pw-shown',[count,' از '+total+' قانون',percent]);
    container.append(el('section','rb-panel rb-tools',[
      summary,
      el('div','rb-toolbar',[el('div','rb-search',[icon('search'),searchBox,toggleCase,toggleExact]),sort,actions])
    ]),el('div','pw-list-info',[shown,el('small','','اولین قانون منطبق اجرا می‌شود.')]),header,rows);
    function stats(){
      summary.replaceChildren();
      [['all','همهٔ قوانین','route'],['direct','مستقیم','direct'],['block','مسدود','block'],['proxy','سرور یا پیش‌فرض','servers'],['off','غیرفعال','power']].forEach(function(s){
        var n=s[0]==='all'?total:draft.rules.filter(function(r){return kind(r.out)===s[0]}).length;
        var b=btn('فیلتر '+s[1],function(){filter=s[0];draw()},null,'pw-stat '+s[0]);
        b.replaceChildren(el('span','pw-glyph',icon(s[2])),el('span','',[el('small','',s[1]),el('strong','',String(n))]));
        b.setAttribute('aria-pressed',String(filter===s[0]));summary.append(b);
      });
    }
    function inline(r) {
      var a=select(options(r.out,true),r.out,'مسیر '+r.remarks);
      a.className='pw-dest '+kind(r.out);
      a.disabled=blocked||r.chained;
      a.onchange=function(){r.out=a.value;draw();markChanged()};
      return el('div','pw-output',[a,el('small','',r.out==='_default'?outLabel(draft.fallback):r.out==='_direct'?'DIRECT':r.out==='_blackhole'?'BLOCK':r.out?'PROXY':'OFF')]);
    }
    function draw(){
      rows.replaceChildren();stats();
      [toggleCase,toggleExact,sort].forEach(function(b,i){b.setAttribute('aria-pressed',String([strict,exact,reverse][i]))});
      var norm=function(s){return strict?s:s.toLowerCase()};
      var q=norm(search.trim());
      var filtered=draft.rules.filter(function(r){
        if(filter!=='all'&&kind(r.out)!==filter)return false;
        return !q||[r.remarks,r.network,r.port,r.protocol,r.source,r.inbound,outLabel(r.out)].concat(lines(r.domain_list),lines(r.ip_list)).some(function(v){
          return exact?norm(v)===q:norm(v).includes(q);
        });
      });
      if(reverse)filtered.reverse();
      count.textContent=filtered.length;percent.textContent=(total?Math.round(100*filtered.length/total):0)+'٪';
      if(!filtered.length)rows.append(el('p','rb-empty',(q||filter!=='all')?'قانونی با این فیلتر پیدا نشد.':'هنوز قانونی ثبت نشده. با «افزودن قانون» شروع کن.'));
      filtered.forEach(function(r){
        var i=draft.rules.indexOf(r),des=lines(r.domain_list).concat(lines(r.ip_list)).filter(function(v){return !v.startsWith('#')});
        function move(dx){
          draft.rules.splice(i,1);draft.rules.splice(i+dx,0,r);draw();change();
        }
        function menu(){
          var c=btn('کپی قانون',function(){edit(r,true)},'copy');
          var del=btn('حذف قانون',function(){
            confirmBox('حذف قانون','قانون «'+r.remarks+'» از پیش‌نویس برداشته شود؟',function(){draft.rules.splice(i,1);draw();change()},'حذف');
          },'remove','rb-danger');
          del.disabled=r.chained;
          dialog(r.remarks,el('div','rb-actions rb-form',[c,del]),[btn('انصراف',dismiss)]);
        }
        var up=btn('اولویت بالاتر',function(){move(-1)},'up','',true),down=btn('اولویت پایین‌تر',function(){move(1)},'down','',true);
        var pencil=btn('ویرایش '+r.remarks,function(){edit(r)},'edit','',true),more=btn('عملیات بیشتر',menu,'more','',true);
        up.disabled=blocked||!i||reverse||!!q||filter!=='all';down.disabled=blocked||i===total-1||reverse||!!q||filter!=='all';
        pencil.disabled=more.disabled=blocked;
        var out=outLabel(r.out),names=el('div','rb-pills',des.slice(0,2).map(function(t){return tag(t,'blue')}));
        if(!des.length)names.append('همهٔ مقصدها');
        if(des.length>2)names.append(btn('+'+(des.length-2),function(){
          dialog('مقصدهای '+r.remarks,el('div','rb-form rb-pills',des.map(function(s){return tag(s,'blue')})),[btn('بستن',dismiss)]);
        },null,'rb-more'));
        var net=r.network.split(',').map(function(n){return tag(n,'violet')});
        if(r.port)net.push(tag(r.port));
        if(r.protocol)net.push(tag(r.protocol));
        rows.append(el('div','rb-row',[
          el('div','rb-rule',[el('div','rb-actions',[tag('#'+(i+1),r.out?'green':''),el('bdi','pw-rule-name',r.remarks)]),
            el('small','',[el('bdi','',r.source||'هر مبدأ'),' ← ',el('bdi','',out)])]),
          el('div','rb-pills',net,{'data-label':'شبکه'}),names,
          el('div','rb-pills',r.inbound?tag(r.inbound,'cyan'):'همه',{'data-label':'ورودی'}),
          inline(r),
          el('div','rb-actions rb-row-actions',[pencil,btn('آزمایش قانون',function(){preview(r)},'test','',true),up,down,more])
        ]));
      });
    }
    searchBox.oninput=function(){search=searchBox.value;draw()};draw();
    container.append(el('div','rb-foot',[el('span','','برای تغییر اولویت، نمایش همهٔ قوانین را انتخاب کن و جست‌وجو را پاک کن.'),el('bdi','','پیش‌فرض · '+outLabel(draft.fallback))]));
  }
  update(cfg);
  if(!cfg.profiles.length){container.append(el('p','rb-copy','پروفایل Shunt سازگار پیدا نشد. ابتدا در PassWall2 یک پروفایل بساز.'),el('a','rb-link','باز کردن PassWall2',{href:href('?classic=1')}));return root}
  pick(cfg.selected);render();
  if(meta().job==='running')jobTimer=setTimeout(pollJob,1900);
  if(integrated)window.addEventListener('popstate',function(e){
    if(root.isConnected){
      var u=new URL(location.href);
      setPage((e.state&&e.state.x28)||(u.pathname.endsWith('/log')||u.searchParams.get('panel')==='log'?'log':u.pathname.endsWith('/node_list')?'nodes':u.pathname.endsWith('/node_subscribe')?'subs':panelPage(u)),false);
    }
  });
  function protect(e){
    if(!root.isConnected){window.removeEventListener('beforeunload',protect);return}
    if(dirty||(logDraft&&logDraft.version===cfg.version&&meta().logging&&(logDraft.level!==meta().logging.level||logDraft.enabled!==meta().logging.enabled))){e.preventDefault();e.returnValue=''}
  }
  window.addEventListener('beforeunload',protect);
  return root;
}
return baseclass.extend({
  mount:mount,
  load:function(){return call('list').catch(function(e){return {loadError:e.message}})},
  render:function(cfg){return cfg.loadError?el('p','alert-message',cfg.loadError):app(cfg,false)}
});
