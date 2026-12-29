'use strict';
'require view';
'require fs';

/* Persian Xray routing view for NiliaCore. Drafts are kept in this tab only. */
var svg = {
  add:'M12 5v14M5 12h14', close:'m6 6 12 12M6 18 18 6',
  edit:'m4 16 11-11 4 4L8 20l-5 1zM14 6l4 4M16 4l1-1a2 2 0 0 1 3 0l1 1a2 2 0 0 1 0 3l-1 1',
  remove:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
  copy:'M8 8h12v13H8zM4 16H3V3h12v1', up:'m6 14 6-6 6 6',down:'m6 10 6 6 6-6',
  restart:'M20 11a8 8 0 1 0-2 7M20 4v7h-7',save:'M4 3h13l4 4v14H3V3zM8 3v6h8V3M7 21v-8h10v8',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6', route:'M3 7h17l-4-4M21 17H4l4 4',
  servers:'M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6', test:'M14 2 4 14h7l-1 8 10-12h-7z',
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
function testRoute(p,raw,network,port){
  var s=raw.trim().toLowerCase(),a=ipbytes(s),uncertain=false;
  if(!a&&!host(s))throw Error('فقط نام دامنه یا IP را وارد کن.');
  if(!/^\d+$/.test(port)||+port<1||+port>65535)throw Error('پورت باید بین ۱ و ۶۵۵۳۵ باشد.');
  for(var r of p.rules){
    if(!r.out||!r.network.split(',').includes(network))continue;
    if(r.port&&!r.port.split(',').some(function(v){var q=v.split('-');return +q[0]<=+port&&+port<=+(q[1]||q[0])}))continue;
    var unknown=false,matched=false,entries=lines(a?r.ip_list:r.domain_list);
    for(var l of entries){
      if(l.startsWith('#'))continue;
      if(/^geo(ip|site):/.test(l)||/^(regexp|ext|rule-set|rs):/.test(l)){unknown=true;continue}
      l=l.toLowerCase();
      if(a?inRange(a,l):l.startsWith('full:')?s===l.slice(5):l.startsWith('domain:')?(s===l.slice(7)||s.endsWith('.'+l.slice(7))):s.includes(l)){matched=true;break}
    }
    if(!r.domain_list&&!r.ip_list)matched=true;
    if(matched&&!r.source&&!r.protocol&&!r.inbound)return {rule:r,out:r.out==='_default'?p.fallback:r.out,uncertain:uncertain};
    if(matched||unknown||(!a&&r.ip_list))uncertain=true;
  }
  return {out:p.fallback,uncertain:uncertain};
}
var errors={
  locked:'یک ذخیرهٔ دیگر در جریان است. دوباره امتحان کن.', conflict:'تنظیمات در جای دیگری عوض شده. پیش از ویرایش صفحه را تازه کن.',
  pending:'تغییر ذخیره‌نشده در PassWall2 وجود دارد. ابتدا آن را اعمال یا لغو کن.', shared:'این گروه بین چند پروفایل مشترک است. ویرایش از PassWall2 انجام می‌شود.',
  size:'حجم قوانین برای یک درخواست بیش از حد است. از صفحهٔ اصلی PassWall2 استفاده کن.', empty:'حداقل یک دامنه یا IP لازم است.',
  chain:'این خروجی از زنجیرهٔ سرور استفاده می‌کند. آن را در PassWall2 ویرایش کن.', inactive:'این پروفایل در تنظیمات فعال نیست.',
  port:'پورت معتبر نیست.',domain_list:'دامنه معتبر نیست.',ip_list:'IP معتبر نیست.',source:'مبدأ معتبر نیست.',
  restart:'راه‌اندازی مجدد ناموفق بود. وضعیت PassWall2 را بررسی کن.', invalid:'مقادیر فرم معتبر نیستند.'
};
async function call(cmd,q){
  var args=[cmd];if(q)args.push(JSON.stringify(q));
  var r=await fs.exec('/usr/bin/x28-routing',args);
  if(!r||r.code!==0||!r.stdout)throw Error('دسترسی به ابزار روتینگ برقرار نشد.');
  var v=JSON.parse(r.stdout);
  if(v.error)throw Error(errors[v.error]||('درخواست انجام نشد · '+v.error));
  return v;
}
function app(cfg) {
  var root=el('div','rb-app',null,{dir:'rtl',lang:'fa'}), active, draft, page='rules', search='', strict=false, exact=false, reverse=false, busy=false;
  var container=el('div','rb-content'), live=el('div','rb-notice',null,{role:'status','aria-live':'polite'});
  var css=el('link','',null,{rel:'stylesheet',href:'/luci-static/niliacore/css/x28-routing.css?v=1'});
  root.append(css,live,container);
  var saveBtn,clearBtn,refreshBtn,modal,blocked,dirty=false;
  function message(t,bad){
    live.textContent=t;live.classList.toggle('bad',!!bad);
    if(t)live.scrollIntoView({block:'nearest'});
  }
  function pick(id){
    active=cfg.profiles.find(function(p){return p.id===id})||cfg.profiles[0];
    draft=copy(active);search='';strict=false;exact=false;reverse=false;dirty=false;
    blocked=cfg.pending||active.shared;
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
  function dialog(title,body,actions){
    dismiss();modal=el('dialog','rb-dialog',null,{'aria-label':title,dir:'rtl'});
    modal.append(el('div','rb-flex rb-head',[el('h3','',title),btn('بستن',dismiss,'close','',true)]),body,el('div','rb-actions rb-bottom',actions));
    root.append(modal);modal.oncancel=function(e){e.preventDefault();dismiss()};modal.showModal();
  }
  function confirmBox(title,question,action,text){
    dialog(title,el('p','rb-copy',question),[btn('انصراف',dismiss),btn(text||'تأیید',function(){dismiss();action()},null,'rb-primary')]);
  }
  function change(){
    dirty=JSON.stringify(draft)!==JSON.stringify(active);
    saveBtn.disabled=!dirty||busy||blocked;clearBtn.hidden=!dirty;refreshBtn.disabled=dirty||busy||!isCurrent();
    if(dirty&&!live.classList.contains('bad'))live.textContent='';
  }
  function update(next){
    next.profiles=list(next.profiles);next.nodes=list(next.nodes);
    next.profiles.forEach(function(p){p.rules=list(p.rules)});
    cfg=next;
  }
  async function submit(restart){
    if(busy||blocked&&!restart)return;
    busy=true;container.inert=true;message(restart?'در حال راه‌اندازی مجدد PassWall2…':'در حال بررسی و ذخیرهٔ قوانین…');
    try{
      var q={version:cfg.version,id:draft.id};
      if(restart){
        await call('restart',q);
        message('دستور راه‌اندازی مجدد PassWall2 انجام شد. وضعیت اتصال را در پنل بررسی کن.');
      }else{
        q.rules=draft.rules;q.fallback=draft.fallback;
        var next=await call('save',q);update(next);pick(q.id);
        message(isCurrent()?'ذخیره شد. برای اجرای تنظیمات جدید، راه‌اندازی مجدد PassWall2 را بزن.':'ذخیره شد. برای استفاده، این پروفایل را در PassWall2 انتخاب کن.');
      }
    }catch(e){message(e.message,true)}
    finally{busy=false;container.inert=false;render()}
  }
  function edit(r,duplicate){
    var fresh=!r||duplicate;
    var v=r?copy(r):{id:genId(),remarks:'',out:'_direct',network:'tcp,udp',domain_list:'',ip_list:'',port:'',inbound:'',protocol:'',source:''};
    if(duplicate){v.id=genId();v.remarks+=' (کپی)';v.chained=false}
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
      add(domains,['domain:ir','geosite:ir']);add(ips,['geoip:ir']);
      if(!name.value)name.value='ایران';
    },'add','rb-small');
    var body=el('div','rb-form',[
      el('div','rb-grid',[field('نام قانون',name),field('خروجی',out),field('شبکه',net),field('پورت مقصد',port)]),
      el('div','rb-flex',[el('strong','','مقصدها'),quick]),
      el('div','rb-grid',[field('دامنه‌ها',domains,'هر خط یک دامنه، بدون https یا مسیر. برای تطبیق دقیق از full: استفاده کن.'),field('آی‌پی‌ها',ips,'هر خط یک IP، محدودهٔ CIDR یا شناسهٔ GeoIP.')]),
      adv,err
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
        if(fresh)draft.rules.push(v);else draft.rules[draft.rules.indexOf(r)]=v;
        dismiss();search='';render();change();
      }catch(e){err.textContent=e.message;err.scrollIntoView({block:'nearest'})}
    }
    dialog(fresh?'افزودن قانون':'ویرایش قانون',body,[btn('انصراف',dismiss),btn(fresh?'افزودن':'ثبت ویرایش',accept,fresh?'add':'edit','rb-primary')]);
    name.focus();
  }
  function preview(r){
    var example=r&&lines(r.domain_list).find(function(x){return /^(domain:|full:)/.test(x)});
    var dest=input(example?example.split(':')[1]:'','مقصد آزمایش','example.org');
    var network=select([['tcp','TCP'],['udp','UDP']],r&&r.network==='udp'?'udp':'tcp','شبکه');
    var port=input('443','پورت','443'),result=el('div','rb-result',null,{role:'status'});
    function run(){
      try{
        var m=testRoute(draft,dest.value,network.value,port.value);
        result.replaceChildren(el('strong','',m.uncertain?'نتیجه قطعی نیست':'اولین تطبیق در پیش‌نویس'),
          el('div','rb-actions',[m.rule?m.rule.remarks:'مسیر پیش‌فرض',icon('back'),tag(outLabel(m.out),'blue')]),
          m.uncertain?'ممکن است قانون قبلی با داده‌های جغرافیایی، DNS یا شرایط پیشرفته تطبیق پیدا کند. خروجی بالا فقط بر اساس مقادیر قابل بررسی است.':'');
      }catch(e){result.textContent=e.message}
    }
    dest.onkeydown=function(e){if(e.key==='Enter'){e.preventDefault();run()}};
    dialog('پیش‌نمایش مسیر',el('div','rb-form',[field('دامنه یا IP',dest),
      el('div','rb-grid',[field('شبکه',network),field('پورت',port)]),
      el('p','rb-copy','بررسی محلی با ترتیب فعلی قوانین انجام می‌شود. این آزمایش به مقصد وصل نمی‌شود و شامل جست‌وجوی GeoIP یا GeoSite نیست.'),result]),
      [btn('بستن',dismiss),btn('بررسی مسیر',run,'test','rb-primary')]);
    dest.focus();
  }
  function render(){
    container.replaceChildren();
    var profiles=select(cfg.profiles.map(function(p){return [p.id,p.name+(p.group?' · '+p.group:'')]}),draft.id,'پروفایل روتینگ');
    profiles.onchange=function(){
      var id=profiles.value;profiles.value=draft.id;
      function next(){pick(id);message('');render()}
      if(dirty)confirmBox('تغییر پروفایل','تغییرات ذخیره‌نشده کنار گذاشته شوند؟',next);else next();
    };
    saveBtn=btn('ذخیره',function(){submit(false)},'save','rb-primary');
    clearBtn=btn('لغو تغییرات',function(){confirmBox('لغو تغییرات','همهٔ ویرایش‌های ذخیره‌نشده کنار گذاشته شوند؟',function(){pick(active.id);render()})});
    refreshBtn=btn('راه‌اندازی مجدد PassWall2',function(){confirmBox('اجرای قوانین ذخیره‌شده','اتصال پراکسی برای لحظاتی قطع می‌شود. سرویس PassWall2 دوباره راه‌اندازی شود؟',function(){submit(true)},'راه‌اندازی مجدد')},'restart');
    var link=el('a','rb-link','تنظیمات PassWall2',{href:L.url('admin','services','passwall2')});
    var status=isCurrent()?'در تنظیمات انتخاب شده':(cfg.enabled?'پروفایل دیگری انتخاب شده':'PassWall2 خاموش است');
    container.append(el('section','rb-panel rb-top',[
      el('div','rb-flex',[el('div','',[el('h2','','مدیریت روتینگ'),el('p','','مسیر دامنه‌ها، آی‌پی‌ها و اتصال‌های شبکه را با قوانین Xray تعیین کن.')]),
        el('div','rb-actions',[saveBtn,refreshBtn,clearBtn])]),
      el('div','rb-flex rb-target',[field('پروفایل روتینگ',profiles),tag(status,isCurrent()?'green':'amber'),link])
    ]));
    var nav=el('div','rb-tabs');
    [['rules','قوانین روتینگ','route'],['out','خروجی‌ها','servers']].forEach(function(o){
      var b=btn(o[1],function(){page=o[0];render()},o[2],page===o[0]?'is-tab':'');b.setAttribute('aria-pressed',String(page===o[0]));nav.append(b);
    });
    nav.append(btn('آزمایش مسیر',function(){preview()},'test'));container.append(nav);
    if(blocked)container.append(el('p','rb-copy',errors[cfg.pending?'pending':'shared']));
    change();
    if(page==='out'){
      var fallback=select(options(draft.fallback,false),draft.fallback,'خروجی پیش‌فرض');
      fallback.disabled=blocked||draft.chained;
      fallback.onchange=function(){draft.fallback=fallback.value;change()};
      var body=el('section','rb-panel rb-top',[field('خروجی پیش‌فرض',fallback,'اگر هیچ‌کدام از قوانین تطبیق پیدا نکند، ترافیک از این مسیر می‌گذرد.'),el('h3','','سرورهای قابل انتخاب')]);
      cfg.nodes.forEach(function(n){body.append(el('div','rb-node',[el('bdi','',n.name),tag(n.kind,'blue'),tag(n.protocol,'violet')]))});
      container.append(body);return;
    }
    var total=draft.rules.length, count=el('strong'),percent=el('small'),searchBox=input(search,'جست‌وجوی قوانین','جست‌وجو');
    searchBox.dir='auto';
    var toggleCase=btn('حساس به حروف',function(){strict=!strict;draw()},null,'rb-mini');toggleCase.textContent='Aa';
    var toggleExact=btn('تطبیق کامل',function(){exact=!exact;draw()},null,'rb-mini');toggleExact.replaceChildren(el('u','','ab'));
    var sort=btn('برعکس کردن ترتیب نمایش',function(){reverse=!reverse;draw()},'sort','rb-sort',true);
    var add=btn('افزودن قانون',function(){edit()},'add','rb-primary');add.disabled=blocked;
    var header=el('div','rb-table-head',['قانون روتینگ','شبکه','مقصد','ورودی','خروجی',''].map(function(s){return el('span','',s)}));
    var rows=el('div','rb-rows');
    container.append(el('section','rb-panel rb-tools',[
      el('div','rb-summary',[el('div','',[el('small','','تعداد قوانین'),el('strong','',String(total))]),
        el('div','',[el('small','rb-dot','در حال نمایش'),el('div','rb-actions',[count,percent])])]),
      el('div','rb-toolbar',[el('div','rb-search',[icon('search'),searchBox,toggleCase,toggleExact]),sort,add])
    ]),header,rows);
    function draw(){
      rows.replaceChildren();
      [toggleCase,toggleExact,sort].forEach(function(b,i){b.setAttribute('aria-pressed',String([strict,exact,reverse][i]))});
      var norm=function(s){return strict?s:s.toLowerCase()};
      var q=norm(search.trim());
      var filtered=draft.rules.filter(function(r){
        return !q||[r.remarks,r.network,r.port,r.protocol,r.source,r.inbound,outLabel(r.out)].concat(lines(r.domain_list),lines(r.ip_list)).some(function(v){
          return exact?norm(v)===q:norm(v).includes(q);
        });
      });
      if(reverse)filtered.reverse();
      count.textContent=filtered.length;percent.textContent=(total?Math.round(100*filtered.length/total):0)+'٪';
      if(!filtered.length)rows.append(el('p','rb-empty',q?'قانونی با این عبارت پیدا نشد.':'هنوز قانونی ثبت نشده. با «افزودن قانون» شروع کن.'));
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
        up.disabled=blocked||!i||reverse||!!q;down.disabled=blocked||i===total-1||reverse||!!q;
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
          el('div','rb-rule',[el('div','rb-actions',[tag('#'+(i+1),r.out?'green':''),el('strong','',r.remarks)]),
            el('small','',[el('bdi','',r.source||'هر مبدأ'),' ← ',el('bdi','',out)])]),
          el('div','rb-pills',net,{'data-label':'شبکه'}),names,
          el('div','rb-pills',r.inbound?tag(r.inbound,'cyan'):'همه',{'data-label':'ورودی'}),
          el('bdi','rb-out '+(r.out==='_blackhole'?'rb-block':''),out),
          el('div','rb-actions rb-row-actions',[pencil,btn('آزمایش قانون',function(){preview(r)},'test','',true),up,down,more])
        ]));
      });
    }
    searchBox.oninput=function(){search=searchBox.value;draw()};draw();
    container.append(el('div','rb-foot',[el('span','','ترتیب از بالا به پایین است. اولین قانون منطبق اجرا می‌شود.'),el('bdi','','پیش‌فرض · '+outLabel(draft.fallback))]));
  }
  update(cfg);
  if(!cfg.profiles.length){container.append(el('p','rb-copy','پروفایل Xray Shunt پیدا نشد. ابتدا در PassWall2 یک پروفایل بساز.'),el('a','rb-link','باز کردن PassWall2',{href:L.url('admin','services','passwall2')}));return root}
  pick(cfg.selected);render();
  function protect(e){
    if(!root.isConnected){window.removeEventListener('beforeunload',protect);return}
    if(dirty){e.preventDefault();e.returnValue=''}
  }
  window.addEventListener('beforeunload',protect);
  return root;
}
return view.extend({
  load:function(){return call('list').catch(function(e){return {loadError:e.message}})},
  render:function(cfg){return cfg.loadError?el('p','alert-message',cfg.loadError):app(cfg)},
  handleSaveApply:null,handleSave:null,handleReset:null
});
