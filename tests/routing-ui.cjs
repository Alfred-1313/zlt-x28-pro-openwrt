// Local UI integration. Synthetic profiles only. Blocks outbound HTTP.
const { chromium } = require('playwright-core');
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const base=path.resolve(__dirname,'../assets/luci-theme-niliacore/root/www');
const js=fs.readFileSync(base+'/luci-static/resources/x28/passwall.js','utf8');
const footer=fs.readFileSync(base+'/../usr/share/ucode/luci/template/themes/niliacore/footer.ut','utf8');
const stamp='x28-1001-55-4321-1001-56-1234';
const attach=footer.split('<script>').pop().split('</script>')[0].replace('{{ __pwRevision }}',stamp);
const css=fs.readFileSync(base+'/luci-static/niliacore/css/x28-routing.css','utf8');
const font=fs.readFileSync(base+'/luci-static/niliacore/fonts/vazirmatn-fa.woff2');
const rule={network:'tcp,udp',out:'_direct',port:'',inbound:'',protocol:'',source:'',domain_list:'',ip_list:''};
const data={manager:{repairs:[{id:'n1',name:'نمونه'}],logging:{level:'debug',enabled:true},core:'',job:'idle',guard:true,cores:[{name:'Xray',blocked:[]},{name:'sing-box',assist:true,blocked:[{name:'نمونه',reason:'xhttp'}]}],routerZone:'UTC',routerOffset:'+0000',subs:[{id:'s1',name:'اشتراک اصلی',count:14,auto:'7',time:'0:00',boot:false,hours:2}]},enabled:true,selected:'profile',version:'version',nodes:[{id:'n1',name:'برلین',kind:'Xray',protocol:'VLESS'}],profiles:[
 {id:'profile',core:'Xray',name:'قوانین ایران',group:'IR',fallback:'n1',rules:[
   {...rule,id:'Example',remarks:'سایت‌های داخلی',domain_list:'domain:example.org\nfull:bank.example',ip_list:'192.0.2.0/24'},
   {...rule,id:'Block',remarks:'تبلیغات',out:'_blackhole',domain_list:'domain:ads.example',network:'tcp',port:'443'},
   {...rule,id:'Proxy',remarks:'کار و آموزش',out:'n1',domain_list:'domain:work.example',inbound:'tproxy'},
   {...rule,id:'Iran',remarks:'ایران',domain_list:'domain:ir\ngeosite:ir',ip_list:'geoip:ir'}
 ]},
 {id:'empty',name:'خالی',group:'LAB',rules:[],fallback:'_direct'}
]};
const logic=new Function('view','var rpc={declare:()=>{}};return (function(){'+js.slice(0,js.indexOf('return baseclass.extend'))+'return {testRoute,cleanDest,cidr,previewTarget,latinDigits,routeConflict}})()')({});
const p=data.profiles[0];
assert.deepEqual(logic.previewTarget(' HTTPS://STORE.Example.IR.:8443/a?q=b#user '),{host:'store.example.ir',port:'8443'});
assert.deepEqual(logic.previewTarget('http://[2001:db8::5]:8080/docs'),{host:'2001:db8::5',port:'8080'});
assert.deepEqual(logic.previewTarget('site.example/test'),{host:'site.example',port:''});
assert.deepEqual(logic.previewTarget('site.example:۸۰'),{host:'site.example',port:'80'});
assert.equal(logic.previewTarget('ایران.ir').host,new URL('https://ایران.ir').hostname);
assert.equal(logic.latinDigits('۴۴۳'),'443');
for(const [key,a,b] of [
  ['domain_list','geosite:ir','geosite:ir'],['domain_list','domain:ir','full:blocked.ir'],
  ['domain_list','domain:EXAMPLE.org','example.org'],['ip_list','geoip:ir','geoip:ir'],
  ['ip_list','192.0.2.1','192.0.2.1'],['ip_list','2001:db8::/32','2001:db8::/32']
]){
  for(const [x,y] of [[a,b],[b,a]]){
    const direct={out:'_direct',[key]:x},block={out:'_blackhole',[key]:y};
    assert(logic.routeConflict([direct,block]));
    assert(logic.routeConflict([block,direct]));
    assert(!logic.routeConflict([direct,{...block,out:''}]));
  }
}
assert(!logic.routeConflict([]));
assert.equal(logic.routeConflict([{out:'_direct',domain_list:'example.org',ip_list:'192.0.2.1'},{out:'_blackhole',domain_list:'blocked.org',ip_list:'192.0.2.2'}]),false);
for(const raw of ['','script:alert(1)','https://u:p@example.com','bad host','site.test:65536','https://.','file:///x','127.0.1'])
  assert.throws(()=>logic.previewTarget(raw));
assert.equal(logic.testRoute({...p,rules:[{...rule,out:'_blackhole',domain_list:'domain:example.ir'},...p.rules]},'cdn.example.ir','tcp','443',{kind:'geosite',match:true}).out,'_blackhole');
assert.equal(logic.testRoute({...p,rules:[...p.rules,{...rule,out:'_blackhole',domain_list:'domain:example.ir'}]},'cdn.example.ir','tcp','443',{kind:'geosite',match:true}).out,'_direct');
assert.equal(logic.testRoute(p,'a.example.org','tcp','443').rule.id,'Example');
assert.equal(logic.testRoute(p,'badexample.org','tcp','443').rule,undefined);
assert.equal(logic.testRoute(p,'bank.example','tcp','80').rule.id,'Example');
assert.equal(logic.testRoute(p,'www.bank.example','tcp','80').rule,undefined);
assert.equal(logic.testRoute(p,'192.0.2.250','udp','53').rule.id,'Example');
assert.equal(logic.testRoute(p,'198.51.100.7','udp','53').uncertain,true);
assert.equal(logic.testRoute(p,'ads.example','tcp','443').out,'_blackhole');
assert.equal(logic.testRoute(p,'ads.example','udp','443').rule,undefined);
assert.equal(logic.testRoute(p,'ads.example','tcp','80').rule,undefined);
assert.equal(logic.testRoute(p,'example.ir','tcp','443').rule.id,'Iran');
assert.equal(logic.testRoute({...p,rules:[{...rule,ip_list:'2001:db8::/32',id:'v6'}]},'2001:db8:1::1','tcp','443').rule.id,'v6');
for(const bad of ['10.0.0.300','::1/129','10.0.0.1/33','::2::','1/2','192.168.0.999'])assert.equal(logic.cidr(bad),null);
assert.throws(()=>logic.cleanDest('https://wrong.example/path',false));
assert.equal(logic.cleanDest(' site.example \nfull:a.example',false),'domain:site.example\nfull:a.example');
console.log('Domain, exact, IPv4, IPv6, Geo uncertainty, CIDR, port and network checks passed');
(async()=>{
 const browser=await chromium.launch({headless:true});
 try {
  const page=await browser.newPage({viewport:{width:1190,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(3800);
  await page.route('**/*',r=>{
    let u=new URL(r.request().url());
    if(u.hostname!=='fixture.test')return r.abort();
    if(u.pathname.endsWith('/index_status'))return r.fulfill({json:{global_status:true}});
    if(u.pathname.endsWith('.css'))return r.fulfill({contentType:'text/css',body:u.pathname.endsWith('/x28-routing.css')?css:fs.readFileSync(base+u.pathname)});
    if(u.pathname.endsWith('.woff2'))return r.fulfill({contentType:'font/woff2',body:font});
    return r.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><html lang="fa" dir="rtl"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/luci-static/niliacore/css/cascade.css"><link rel="stylesheet" href="/luci-static/niliacore/css/niliacore.css"><body data-page="admin-services-passwall2-settings" style="background:#111;margin:0;box-sizing:border-box"><main id="maincontent" style="display:block;margin:0;padding:0;width:100%"><form id="native"><input value="keep"></form></main></body></html>'});
  });
  await page.goto('https://fixture.test/');
  await page.evaluate(async({js,data,attach,stamp})=>{
    window.calls=[];window.pingCalls=[];window.db=data;window.rejectSave=false;
    data.manager.vpn={wireguard:true,openvpn:true};
    window.ops=[];window.maxPings=0;window.pendingPings=0;
    ['لندن','فرانکفورت','استانبول','پاریس'].forEach((name,i)=>data.nodes.push({
      id:'n'+(i+2),name,kind:i===1?'Xray':'sing-box',protocol:['VMess','VLESS','VLESS','Shadowsocks'][i],
      security:[undefined,'TLS','Reality','AES-256-GCM'][i]
    }));
    var v=new Function('fs','baseclass','L','rpc',js)({exec:async (file,args)=>{
      if(file!='/usr/bin/x28-routing')throw Error('unexpected command');
      let [cmd,param]=args;
      if(cmd==='iran'){
        const v=JSON.parse(param).value;
        window.lastLookup=v;
        if(v==='unavailable.example')throw Error('GeoView failed');
        if(v==='slow.example')await new Promise(r=>setTimeout(r,550));
        return {code:0,stdout:JSON.stringify({kind:v.includes(':')?'geoip':'geosite',match:['ir','tabdeal.org','test.ir'].includes(v)})};
      }
      if(cmd==='runtime')return {code:0,stdout:JSON.stringify({WireGuard:false,OpenVPN:false,...(window.engineState||{Xray:true,'sing-box':false})})};
      if(cmd==='ping'){
        const q=JSON.parse(param);
        if(q.version!==data.version||!['https','icmp'].includes(q.mode))throw Error('request');
        if(q.mode==='https'){
          if(!q.job)return {code:0,stdout:JSON.stringify({id:q.id,job:'mock'})};
          return {code:0,stdout:JSON.stringify({id:q.id,ok:q.id!=='n2',ms:300,reason:'tls'})};
        }
        window.pingCalls.push(q.id);
        window.maxPings=Math.max(++window.pendingPings,window.maxPings);
        await new Promise(resolve=>setTimeout(resolve,100));
        window.pendingPings--;
        if(q.id==='n5')throw Error('rpc');
        const result={id:q.id,ok:q.id!=='n2'&&q.id!=='n3',ms:q.id==='n1'?42.1:0,reason:q.id==='n2'?'timeout':'dns'};
        return {code:0,stdout:JSON.stringify(result)};
      }
      window.calls.push(cmd);
      if(cmd==='restart')data.manager.refreshPending=false;
      if(cmd==='switch'){let q=JSON.parse(param);data.enabled=q.enabled;data.selected=q.id;}
      if(cmd==='save'){
        if(window.rejectSave)return {code:0,stdout:'{"error":"conflict"}'};
        let q=JSON.parse(param);
        for(const [id,core] of Object.entries(q.wgCores||{})){
          const n=data.nodes.find(n=>n.id===id&&n.vpn==='wireguard');
          if(!n)throw Error('wrong VPN type');
          n.wgCore=core;
        }
        delete q.wgCores;Object.assign(data.profiles.find(p=>p.id===q.id),q);
      }
      return {code:0,stdout:JSON.stringify(cmd==='restart'?{restarted:true}:data)};
    }},{extend:o=>o},{url:(...a)=>'/'+a.join('/')},{declare:()=>async payload=>{
      const q=JSON.parse(payload);
      if(q.op==='usage'){
        const at=Math.floor(Date.now()/1000);
        window.usageReads=(window.usageReads||[]).concat(q.id);
        if(q.id==='s1')return {used:(q.force?25:24)*2**30,total:80*2**30,at,expire:at+14*86400+7200,manual:true};
        if(q.id==='new')return {used:2**30,total:0,at,expire:0,manual:true};
        if(q.id==='over')return {used:10*2**30,total:9*2**30,at,expire:at-100,manual:true};
        return {problem:'missing',manual:false};
      }
      if(q.op==='journal'){
        window.journalReads=(window.journalReads||0)+1;
        return {data:btoa(q.source==='core'?'00:05 [Info] Ready\\n00:06 [Warning] Retry\\n00:07 [Debug] <img src=x onerror=alert()>'.replaceAll('\\n','\n'):'Service messages')};
      }
      window.coreVersions=window.coreVersions||{Xray:'v26.11.9','sing-box':'v1.14.12'};
      if(q.op==='versions')return {versions:window.coreVersions,job:window.vJob||{}};
      if(q.op==='releases'){
        const tags=q.core==='Xray'?['v26.12.22','v26.11.9']:['v1.14.12','v1.14.11'];
        return window.noReleases?{failure:'fetch'}:{latest:tags[0],tags};
      }
      if(q.op==='install_version'){
        window.installPayload=q;
        window.coreVersions[q.core]=q.target;
        window.vJob={core:q.core,target:q.target,step:'done'};
        return {running:true,core:q.core,target:q.target,step:'queued'};
      }
      if(q.op==='vpn'){
        if(q.config==='invalid')return {error:'vpn_option'};
        window.vpnKind=q.kind;
        if((q.kind==='openvpn')!==(!('core' in q)))throw Error('unexpected VPN core');
        data.nodes.push({id:'lab'+q.kind,name:q.name,vpn:q.kind,wgCore:q.core,protocol:q.kind==='wireguard'?'WireGuard':'OpenVPN'});
        return structuredClone(data);
      }
      window.ops.push(q.op);
      if(q.op==='refresh'&&window.testBackground){
        window.lastRefresh=q.id;
        data.manager.job='running';
        setTimeout(()=>{
          data.manager.job='complete';
          data.manager.refreshPending=q.id!=='all';
          data.version='refreshed-'+q.id;
        },125);
        return {started:true};
      }
      if(q.op==='schedule'){
        window.savedCalendar=q;
        for(const s of data.manager.subs)if(s.id===q.id||q.id==='all')Object.assign(s,{auto:q.mode,boot:q.boot,hours:q.hours,time:q.time});
        data.version='schedule-v2';
      }
      if(q.op==='logging'){data.manager.logging={level:q.level,enabled:q.enabled};data.version='logging-v2'}
      if(q.op==='subscription')data.manager.subs.push({name:q.name,count:0,id:'new'});
      if(q.op==='core'){
        data.manager.core=q.core;
        data.manager.compat=q.compat===true;
        window.lastCompat=data.manager.compat;
        data.profiles.forEach(p=>p.core=q.core);
        window.engineState={Xray:q.core==='Xray','sing-box':q.core==='sing-box'};
        data.version='core-'+q.core;
      }
      return structuredClone(data);
    }});
    history.replaceState(null,'','/?panel=core');
    window.panel=v;
    window.L={env:{resource_version:'old-luci-build'},require(name){
      if(name!=='x28.passwall'||this.env.resource_version!==stamp)throw Error('Stale panel module');
      return Promise.resolve(v);
    }};
    new Function(attach)();
    document.dispatchEvent(new Event('luci-loaded'));
  },{js,data,attach,stamp});
  const $=s=>page.locator(s), button=(name)=>page.getByRole('button',{name,exact:true}).first();
  const click=async name=>button(name).click();
  async function shot(name){
    await page.evaluate(async()=>{await document.fonts.ready;await new Promise(done=>setTimeout(done,180))});
    if(process.env.RB_SHOTS)await page.screenshot({path:path.join(process.env.RB_SHOTS,name+'.png'),fullPage:true});
  }
  async function fits(){assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));}
  await page.waitForFunction(()=>document.querySelectorAll('.pw-upgrade:enabled').length===2);
  assert.equal(await page.evaluate(()=>window.L.env.resource_version),'old-luci-build');
  assert.equal(await page.locator('link[href*="x28-routing.css"]').getAttribute('href'),'/luci-static/niliacore/css/x28-routing.css?v='+stamp);
  assert.deepEqual(await $('.pw-version').allTextContents(),['v26.11.9','v1.14.12']);
  async function checkCoreMarks(){
    const marks=await $('.pw-core-logo').evaluateAll(rows=>rows.map(box=>{
      const svg=box.querySelector('svg'),rect=svg.getBoundingClientRect(),host=box.getBoundingClientRect();
      return {name:box.parentElement.dataset.engine,paths:svg.querySelectorAll('path').length,
        size:rect.width,hidden:box.getAttribute('aria-hidden'),label:box.textContent,
        aligned:rect.width===rect.height&&Math.abs(rect.width-host.width)<1&&Math.abs(rect.x-host.x)<1};
    }));
    assert.equal(marks.length,4);
    for(const [name,paths] of [['Xray',1],['sing-box',11]]){
      const matches=marks.filter(v=>v.name===name);
      assert.equal(matches.length,2);
      assert(matches.every(m=>m.paths===paths&&m.hidden==='true'&&!m.label&&m.aligned&&m.size>=23));
      assert.equal(matches[1].size,44);
    }
  }
  for(const width of [320,390,1190]){
    await page.setViewportSize({width,height:900});
    await checkCoreMarks();await fits();await shot('core-marks-'+width);
  }
  console.log('Core vector logos, both locations, 320/390/1190 px OK');
  await page.getByRole('link',{name:'روتینگ',exact:true}).first().click();
  await $('.rb-row').first().waitFor();
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('.rb-row')).display==='grid');
  await fits();await shot('pw2-desktop');
  const tab=async name=>page.getByRole('link',{name,exact:true}).first().click();
  assert.equal(await button('خروجی‌ها').count(),0);
  await tab('مدیریت نودها');
  async function checkNodeLabels(){
    const rows=await $('.pw-node').evaluateAll(cards=>cards.map(card=>{
      const badges=Array.from(card.querySelectorAll('.rb-chip'));
      const [first,second]=badges.map(b=>b.getBoundingClientRect());
      const style=badges.map(b=>{
        const s=getComputedStyle(b);
        return [b.className,s.backgroundColor,s.color,s.borderRadius,s.padding,s.fontFamily,s.fontSize,s.fontWeight,s.lineHeight,b.offsetHeight].join('|');
      });
      return {labels:badges.map(b=>b.textContent),styles:[...new Set(style)],
        aligned:!second||(Math.abs(first.y-second.y)<1&&first.right<second.left),
        engine:/Xray|sing-box/i.test(card.textContent)};
    }));
    assert.deepEqual(rows.map(r=>r.labels),[['VLESS'],['VMess'],['VLESS','TLS'],['VLESS','Reality'],['Shadowsocks','AES-256-GCM']]);
    assert(rows.every(r=>r.styles.length===1&&r.styles[0].startsWith('rb-chip violet|')&&r.aligned&&!r.engine));
    assert.equal(new Set(rows.map(r=>r.styles[0])).size,1);
    assert.equal(await $('.pw-engine').count(),2);
  }
  await checkNodeLabels();
  assert.equal(await $('.pw-node .pw-ping').count(),5);
  assert.equal(await $('.pw-edit-node').count(),5);
  assert.equal(await $('.pw-servers select').count(),1);
  assert.equal(await $('.pw-test-mode').inputValue(),'https');
  await click('پینگ همهٔ سرورها');
  assert(await $('.pw-test-mode').isDisabled());
  await page.waitForFunction(()=>!document.querySelector('.pw-ping-all').disabled);
  assert.equal(await $('.pw-ping-result.ok').count(),4);
  assert.equal(await $('.pw-ping-result.bad').textContent(),'خطای TLS');
  await $('.pw-test-mode').selectOption('icmp');
  assert.equal(await $('.pw-ping-result.ok').count(),0);
  await click('پینگ');await $('.pw-ping-result.ok').waitFor();
  assert.equal(await $('.pw-ping-result.ok').textContent(),'42.1 ms');
  await $('.pw-node-search input').fill('لندن');
  await click('پینگ همهٔ سرورها');
  assert(await $('.pw-ping-all').isDisabled());
  await tab('اشتراک‌ها');await tab('مدیریت نودها');
  await page.waitForFunction(()=>!document.querySelector('.pw-ping-all').disabled);
  assert.equal(await $('.pw-node-search input').inputValue(),'لندن');
  assert.equal(await $('.pw-ping-result').textContent(),'بدون پاسخ');
  await $('.pw-node-search input').fill('');
  assert.equal(await $('.pw-ping-result.ok').count(),2);
  assert.equal(await $('.pw-ping-result.bad').count(),3);
  assert.equal(await $('.pw-ping-result').nth(2).textContent(),'خطای DNS');
  assert.equal(await $('.pw-ping-result').nth(3).textContent(),'<0.1 ms');
  assert.deepEqual(await page.evaluate(()=>pingCalls),['n1','n1','n2','n3','n4','n5']);
  assert.equal(await page.evaluate(()=>maxPings),3);
  assert.equal(await $('.pw-choices select').last().inputValue(),'n1');
  assert(await button('ذخیره').isDisabled());
  await tab('روتینگ');
  for(const width of [1190,390]){
    await page.setViewportSize({width,height:900});
    await tab('اشتراک‌ها');await fits();
    assert.equal(await $('.pw-subrow').count(),1);
    await $('.pw-quota progress').waitFor();
    assert.equal(await $('.pw-quota progress').getAttribute('value'),'30');
    assert.deepEqual((await $('.pw-quota-metric bdi').allTextContents()).slice(0,3),['24 GiB','80 GiB','56 GiB']);
    assert.match(await $('.pw-quota-metric:last-child').textContent(),/14 روز/);
    await click('تازه‌سازی مصرف');
    assert.equal(await $('.pw-quota .used bdi').textContent(),'25 GiB');
    await shot('subs-'+width);
    assert.equal(await $('.pw-schedule-open').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(25, 101, 213)');
    await click('به‌روزرسانی خودکار');
    assert.equal(await page.getByLabel('ساعت مودم',{exact:true}).inputValue(),'00:00');
    assert.match(await $('.pw-schedule-preview').textContent(),/03:30/);
    assert(await $('.pw-apply-schedule').isDisabled());
    await page.getByLabel('تکرار',{exact:true}).selectOption('weekly');
    await page.getByLabel('روز هفته',{exact:true}).selectOption('6');
    await page.getByLabel('ساعت مودم',{exact:true}).fill('23:40');
    assert.match(await $('.pw-schedule-preview').textContent(),/یکشنبه.*03:10/);
    await fits();await shot('schedule-'+width);
    await page.getByLabel('تکرار',{exact:true}).selectOption('loop');
    assert.equal(await $('.pw-schedule input[type=time]').count(),0);
    assert.equal(await $('.pw-schedule-fields option').count(),24);
    await page.getByLabel('تکرار',{exact:true}).selectOption('off');
    assert.equal(await $('.pw-schedule-fields select').count(),0);
    await $('.pw-onboot input').check();await click('انصراف');
    assert(!await page.evaluate(()=>window.savedCalendar));
    await click('افزودن ساب');await click('فقط ذخیره');
    assert(await $('dialog .rb-error').isVisible());await click('انصراف');
    await click('به‌روزرسانی همه');await click('انصراف');
    await tab('هسته');await fits();await shot('engines-'+width);
    assert.deepEqual(await $('.pw-version').allTextContents(),['v26.11.9','v1.14.12']);
    await click('مدیریت نسخهٔ sing-box');await fits();await shot('versions-'+width);
    assert(await button('ادامه').isDisabled());
    await $('dialog select').selectOption('v1.14.11');
    assert.equal(await $('dialog input').inputValue(),'v1.14.11');
    await $('dialog input').fill('v1.2.3; ls');
    assert(await button('ادامه').isDisabled());
    await $('dialog input').fill('1.14.9');await click('ادامه');
    assert((await $('dialog').textContent()).includes('v1.14.9'));
    await click('انصراف');
    assert(!await page.evaluate(()=>window.installPayload));
    await click('sing-box');await fits();await shot('core-'+width);
    assert.equal(await $('.pw-profile-core').count(),0);
    assert.equal(await $('dialog .rb-chip').textContent(),'XHTTP');
    assert(await $('dialog .pw-assist').isVisible());
    await $('dialog details summary').click();await fits();
    assert(await $('dialog .rb-chip').isVisible());
    await page.keyboard.press('Escape');
    await $('.pw-repair-btn').click();await click('انصراف');
    await click('Xray');await click('انصراف');
    assert.equal(await $('.pw-corecard[aria-pressed=true]').count(),0);
    await tab('مدیریت نودها');await fits();await shot('ping-'+width);await checkNodeLabels();
    await click('کانفیگ خالی');await click('ثبت کانفیگ');
    assert(await $('dialog .rb-error').isVisible());
    await click('انصراف');await click('ورود با لینک');await click('وارد کردن');
    assert(await $('dialog .rb-error').isVisible());await click('انصراف');
    assert(!await $('#native').isVisible());await tab('روتینگ');assert(!await $('#native').isVisible());
  }
  await page.setViewportSize({width:1190,height:900});
  await tab('هسته');await page.evaluate(()=>window.noReleases=true);
  await click('مدیریت نسخهٔ Xray');await $('dialog .rb-error').waitFor();
  await page.evaluate(()=>window.noReleases=false);await click('تازه‌سازی فهرست');
  assert.equal(await $('dialog input').inputValue(),'v26.12.22');
  await click('ادامه');await click('تأیید و نصب');await $('.pw-install-note.pw-success').waitFor();
  const payload=await page.evaluate(()=>window.installPayload);
  assert(payload.confirmed&&payload.from==='v26.11.9'&&payload.target==='v26.12.22'&&payload.core==='Xray');
  assert.deepEqual(await $('.pw-version').allTextContents(),['v26.12.22','v1.14.12']);
  assert.equal(await $('.pw-corecard[aria-pressed=true]').count(),0);
  await tab('اشتراک‌ها');await click('افزودن ساب');
  await page.getByLabel('نام اشتراک',{exact:true}).fill('تست');
  await page.getByLabel('لینک اشتراک',{exact:true}).fill('https://example.org/sub');
  await click('فقط ذخیره');assert.equal(await $('.pw-subrow').count(),2);
  await $('.pw-subrow').last().locator('.used').waitFor();
  assert.equal(await $('.pw-subrow').last().locator('progress').count(),0);
  assert.match(await $('.pw-subrow').last().textContent(),/بدون تاریخ پایان/);
  assert.match(await $('.pw-subrow').last().textContent(),/1 GiB/);
  await page.evaluate(()=>db.manager.subs.push({name:'اشتراک سوم',id:'over',count:3},{name:'بدون گزارش',id:'missing',count:1}));
  await tab('روتینگ');await tab('اشتراک‌ها');
  // The UI data is copied on reads. Load the extra fixtures via the normal refresh below.
  await click('به‌روزرسانی خودکار');
  await page.getByLabel('اشتراک',{exact:true}).selectOption('all');
  await page.getByLabel('تکرار',{exact:true}).selectOption('loop');
  await page.getByLabel('فاصلهٔ به‌روزرسانی',{exact:true}).selectOption('6');
  await $('.pw-onboot input').check();
  await $('.pw-apply-schedule').click();
  await page.waitForFunction(()=>window.savedCalendar?.mode==='8');
  assert.deepEqual(await page.evaluate(()=>[savedCalendar.id,savedCalendar.hours,savedCalendar.boot]),['all',6,true]);
  await click('به‌روزرسانی خودکار');
  await page.getByLabel('اشتراک',{exact:true}).selectOption('new');
  assert.equal(await page.getByLabel('تکرار',{exact:true}).inputValue(),'loop');
  await page.getByLabel('تکرار',{exact:true}).selectOption('weekly');
  await page.getByLabel('روز هفته',{exact:true}).selectOption('0');
  await page.getByLabel('ساعت مودم',{exact:true}).fill('11:05');
  await $('.pw-apply-schedule').click();
  await page.waitForFunction(()=>window.savedCalendar?.mode==='0');
  assert.deepEqual(await page.evaluate(()=>[savedCalendar.id,savedCalendar.time,db.manager.subs[0].auto]),['new','11:05','8']);
  console.log('Auto-update controls, Tehran day rollover, cancel, one and all saves passed');
  await click('به‌روزرسانی همه');await $('dialog .rb-primary').click();
  await tab('مدیریت نودها');await click('ورود با لینک');
  await $('dialog textarea').fill('vless://example.invalid');await click('وارد کردن');
  await click('کانفیگ خالی');
  for(const [label,v] of [['نام کانفیگ','Test'],['آدرس سرور','example.org'],['پورت','443'],['شناسه یا رمز','eeeeeeee-aaaa-bbbb-cccc-dddddddddddd']]){
    await page.getByLabel(label,{exact:true}).fill(v);
  }
  await click('ثبت کانفیگ');
  await tab('اشتراک‌ها');await $('.pw-quota .expired').first().waitFor();
  assert.equal(await $('.pw-quota progress.expired').getAttribute('value'),'100');
  assert.match(await $('.pw-plan').nth(2).textContent(),/منقضی شده/);
  assert.equal(await $('.pw-plan').nth(2).locator('.pw-remaining bdi').textContent(),'0 B');
  assert.equal(await $('.pw-plan').nth(3).locator('progress').count(),0);
  assert.equal(await $('.pw-plan').nth(3).locator('.pw-quota-refresh').isVisible(),false);
  assert.deepEqual(await page.evaluate(()=>[...new Set(usageReads)].sort()),['missing','new','over','s1']);
  console.log('Per-subscription usage, total, expiry, new link, refresh, over-limit and missing metadata OK');
  await tab('هسته');await click('sing-box');await $('.pw-assist').click();
  await page.waitForFunction(()=>window.lastCompat===true);
  assert(await $('.pw-cores').getByText('مسیریابی sing-box با کمک Xray',{exact:true}).isVisible());
  await page.evaluate(()=>{db.manager.cores[1].blocked=[];db.manager.cores[1].assist=false;db.manager.repairs=[]});
  await tab('اشتراک‌ها');await click('به‌روزرسانی همه');await $('dialog .rb-primary').click();
  for(const core of ['Xray','sing-box','Xray']){
    await tab('هسته');await click(core);await click('تأیید و اجرا');
    await $('.pw-corecard[aria-pressed=true][data-engine="'+core+'"]').waitFor();
    await checkCoreMarks();
    await $('.pw-corecard.pw-running[data-engine="'+core+'"] .pw-core-logo').waitFor({timeout:2500});
    assert.equal(await page.evaluate(()=>window.lastCompat),false);
    await tab('مدیریت نودها');await checkNodeLabels();
    await $('.pw-engine.pw-running[data-engine="'+core+'"]').waitFor({timeout:2500});
  }
  await $('.pw-node-search input').fill('Reality');assert.equal(await $('.pw-node').count(),1);
  await $('.pw-node-search input').fill('sing-box');assert.equal(await $('.pw-node').count(),0);
  await $('.pw-node-search input').fill('');
  assert.deepEqual(await page.evaluate(()=>ops),['subscription','schedule','schedule','refresh','links','manual','core','refresh','core','core','core']);
  console.log('Repeated global selection, runtime strip, independent protocol and security chips OK');
  await tab('اشتراک‌ها');
  const beforeRefresh=await page.evaluate(()=>{
    window.savedCalls=window.calls.slice();
    window.testBackground=true;
    return [db.selected,db.enabled,db.profiles,calls.filter(c=>c!=='list')];
  });
  for(const id of ['all','s1']){
    if(id==='all')await click('به‌روزرسانی همه');
    else await $('.pw-plan').first().getByRole('button',{name:'به‌روزرسانی',exact:true}).click();
    assert.match(await $('dialog').textContent(),/اتصال فعلی/);
    await $('dialog .rb-primary').click();
    await page.waitForFunction(id=>window.lastRefresh===id,id);
    await page.getByText('فهرست سرورها بدون راه‌اندازی مجدد به‌روز شد.',{exact:true}).first().waitFor({timeout:5500});
    assert.equal(await $('.pw-refresh-pending').count(),id==='all'?0:1);
    assert.deepEqual(await page.evaluate(()=>[db.selected,db.enabled,db.profiles,calls.filter(c=>c!=='list')]),beforeRefresh);
  }
  await click('راه‌اندازی مجدد PassWall2');await click('راه‌اندازی مجدد');
  await $('.pw-refresh-pending').waitFor({state:'detached',timeout:3000});
  assert.deepEqual(await page.evaluate(()=>calls.filter(c=>c!=='list')),['restart']);
  await page.evaluate(()=>{window.testBackground=false;window.calls=window.savedCalls});
  console.log('Background one/all refresh, stable route and explicit deferred restart OK');
  await tab('روتینگ');
  assert(!await $('#native').isVisible());assert.equal(await $('#native input').inputValue(),'keep');
  await $('.pw-engine.pw-running').waitFor();
  assert.equal(await $('.pw-engine').count(),2);
  assert.equal(await $('.pw-engine.pw-running bdi').textContent(),'Xray');
  assert.equal(await $('.pw-engine[data-engine="sing-box"] small').textContent(),'متوقف');
  assert.equal(await $('.pw-engine[data-engine="WireGuard"]').count(),0);
  await tab('گزارش‌ها');
  await $('.pw-lines').getByText(/Ready/).waitFor();
  assert.equal(await $('.pw-lines img').count(),0);
  assert.equal(await $('.pw-level[aria-pressed=true]').getAttribute('data-level'),'debug');
  assert.equal(await $('.pw-level').count(),4);
  assert(await button('اعمال سطح لاگ').isDisabled());
  for(const width of [1190,390]){
    await page.setViewportSize({width,height:900});await fits();await shot('logs-'+width);
  }
  await click('توقف نمایش زنده');
  await $('.pw-journal input').fill('retry');
  assert.equal(await $('.pw-lines').textContent(),'00:06 [Warning] Retry');
  await $('.pw-journal input').fill('');
  await click('لاگ سرویس');await $('.pw-lines').getByText('Service messages').waitFor();
  await click('لاگ هسته');await click('ادامهٔ نمایش زنده');
  await $('.pw-log-toggle').click();assert(await $('.pw-level').first().isDisabled());
  await $('.pw-log-toggle').click();await click('هشدار');await click('اعمال سطح لاگ');await click('انصراف');
  assert.equal(await page.evaluate(()=>db.manager.logging.level),'debug');
  await click('اعمال سطح لاگ');await click('تأیید و ذخیره');
  await page.waitForFunction(()=>db.manager.logging.level==='warn');
  assert.equal(await $('.pw-level[aria-pressed=true]').getAttribute('data-level'),'warn');
  await page.setViewportSize({width:1190,height:900});
  await tab('روتینگ');
  console.log('Runtime status, log levels, filtering, pause, sources, escaped text, cancel and save passed');
  await click('فیلتر مستقیم');assert.equal(await $('.rb-row').count(),2);
  await click('فیلتر مسدود');assert.equal(await $('.rb-row').count(),1);
  await click('فیلتر همهٔ قوانین');
  await click('ایران مستقیم');
  assert((await $('dialog textarea').first().inputValue()).includes('geosite:ir'));await click('انصراف');
  await click('آزمایش مسیر');
  const dest=$('dialog input').first(),portField=$('dialog input').last(),verdict=$('.pw-path-result');
  await dest.fill('ir');await click('بررسی مسیر');
  await $('.pw-geo-match').waitFor();assert.equal(await verdict.getAttribute('data-state'),'direct');
  await dest.fill('https://ads.example/a?token=private');await dest.press('Enter');
  await $('.pw-geo-match').waitFor();
  assert.equal(await verdict.getAttribute('data-state'),'block');
  assert(!(await verdict.textContent()).includes('private'));
  assert.equal(await page.evaluate(()=>lastLookup),'ads.example');
  await dest.fill('http://ads.example/');assert.equal(await portField.inputValue(),'80');await click('بررسی مسیر');
  await $('.pw-geo-match').waitFor();assert.equal(await verdict.getAttribute('data-state'),'proxy');
  await dest.fill('bad host');await click('بررسی مسیر');
  assert.equal(await verdict.getAttribute('data-state'),'error');
  await dest.fill('slow.example');await click('بررسی مسیر');await dest.fill('unavailable.example');await click('بررسی مسیر');
  await $('.pw-path-warning').first().waitFor();
  await page.waitForTimeout(600);assert.match(await verdict.textContent(),/unavailable\.example/);
  await dest.fill('https://tabdeal.org/about?token=test');await click('بررسی مسیر');
  await $('.pw-geo-match').waitFor();assert((await $('.pw-geo-match').textContent()).includes('عضو فهرست'));await click('بستن');
  await click('مستقیم');await click('انصراف');await click('مسدود');
  await $('dialog input').first().fill('استثنا');
  await $('dialog textarea').first().fill('exception.example');
  await click('افزودن');assert.equal(await $('.pw-dest').first().inputValue(),'_blackhole');
  await click('آزمایش مسیر');await dest.fill('https://sub.exception.example/news');
  await click('بررسی مسیر');await $('.pw-geo-match').waitFor();
  assert.equal(await verdict.getAttribute('data-state'),'block');
  assert.match(await verdict.textContent(),/استثنا/);
  await page.setViewportSize({width:390,height:570});await fits();await shot('preview-block');
  assert(await verdict.evaluate(r=>r.getBoundingClientRect().bottom<=document.querySelector('dialog .rb-bottom').getBoundingClientRect().top+1));
  await page.keyboard.press('Escape');await page.setViewportSize({width:1190,height:900});
  await $('.pw-dest').first().selectOption('_direct');
  assert.equal(await $('.pw-dest').first().inputValue(),'_direct');
  await click('لغو تغییرات');await click('تأیید');
  assert.equal(await $('.rb-row').count(),4);
  await $('.rb-search input').fill('ads.example');
  assert.equal(await $('.rb-row').count(),1);
  await $('.rb-search input').fill('');
  await click('افزودن قانون');await click('دامنه و IP ایران');
  assert((await $('dialog textarea').first().inputValue()).includes('domain:xn--mgba3a4f16a'));
  assert.match(await $('textarea').first().inputValue(),/geosite:ir/);
  await shot('pw2-form');
  assert(await $('dialog textarea').first().evaluate(a=>a.clientHeight>=115));
  await $('dialog input').first().fill('تعارض');
  await $('dialog select').first().selectOption('_blackhole');
  for(const [domain,ip] of [['domain:ir\ngeosite:ir','geoip:ir'],['','geoip:ir'],['blocked.ir','']]){
    await $('textarea').first().fill(domain);await $('textarea').last().fill(ip);
    await click('افزودن');
    assert.match(await $('dialog .rb-error').textContent(),/تداخل/);
    assert.equal(await $('.rb-row').count(),4);
    assert.deepEqual(await page.evaluate(()=>calls),['list']);
  }
  await $('dialog input').first().fill('آزمایشی');
  await $('textarea').first().fill('https://invalid.example/');await click('افزودن');
  assert(await $('.rb-error').isVisible());
  await $('textarea').first().fill('news.example');
  await $('textarea').last().fill('192.0.2.999');await click('افزودن');
  assert(await $('.rb-error').isVisible());
  await $('textarea').last().fill('2001:db8::/32');
  await $('dialog select').first().selectOption('_blackhole');await click('افزودن');
  assert.equal(await $('.rb-row').count(),5);
  assert(await button('راه‌اندازی مجدد PassWall2').isDisabled());
  await $('.rb-row').last().getByRole('button',{name:'اولویت بالاتر'}).click();
  await click('ویرایش آزمایشی');
  await $('dialog input').first().fill('خبر');await click('ثبت ویرایش');
  assert.match(await $('.rb-row').nth(3).textContent(),/خبر/);
  await click('عملیات بیشتر');await click('کپی قانون');await click('افزودن');
  assert.equal(await $('.rb-row').count(),6);
  await $('.rb-row').last().getByRole('button',{name:'عملیات بیشتر'}).click();
  await click('حذف قانون');await click('حذف');assert.equal(await $('.rb-row').count(),5);
  await page.getByLabel('مسیر سایر سایت‌ها',{exact:true}).selectOption('_direct');
  await click('آزمایش مسیر');await $('dialog input').first().fill('news.example');await click('بررسی مسیر');
  assert.match(await $('.rb-result').textContent(),/BLOCK/);await page.keyboard.press('Escape');
  assert.deepEqual(await page.evaluate(()=>calls),['list']);
  await page.evaluate(()=>window.rejectSave=true);await click('ذخیره');
  assert.match(await $('.rb-notice').textContent(),/جای دیگری/);
  assert.equal(await $('.rb-row').count(),5);
  await page.evaluate(()=>window.rejectSave=false);await click('ذخیره');
  assert.equal(await page.evaluate(()=>db.profiles[0].rules[3].domain_list),'domain:news.example');
  assert.equal(await page.evaluate(()=>db.profiles[0].fallback),'_direct');
  assert(await button('ذخیره').isDisabled());
  await click('راه‌اندازی مجدد PassWall2');await click('انصراف');
  assert.deepEqual(await page.evaluate(()=>calls),['list','save','save']);
  await click('راه‌اندازی مجدد PassWall2');await click('راه‌اندازی مجدد');
  assert.deepEqual(await page.evaluate(()=>calls),['list','save','save','restart']);
  await page.setViewportSize({width:390,height:844});await fits();await shot('pw2-mobile');
  await click('ویرایش خبر');await fits();
  assert(await page.evaluate(()=>document.querySelector('dialog').scrollWidth<=document.querySelector('dialog').clientWidth+2));
  await click('انصراف');
  assert.equal(await $('.pw-choices select').count(),1);
  assert.equal(await $('.pw-global-routing').count(),0);
  assert.doesNotMatch(await $('.rb-top').textContent(),/سراسری|قوانین این صفحه به‌صورت خودکار/);
  assert.equal(await $('.pw-choices select').inputValue(),'_direct');
  // An inline change skips the edit dialog. Save and apply must still reject it.
  await click('عملیات بیشتر');await click('کپی قانون');await click('افزودن');
  await $('.pw-dest').last().selectOption('_blackhole');
  const callsBefore=await page.evaluate(()=>calls);
  await click('ذخیره');assert.match(await $('.rb-notice').textContent(),/تداخل/);
  await click('ذخیره و اجرا');await $('dialog .rb-primary').click();
  assert.match(await $('.rb-notice').textContent(),/تداخل/);
  assert.deepEqual(await page.evaluate(()=>calls),callsBefore);
  await click('لغو تغییرات');await click('تأیید');
  const untouched=await page.evaluate(()=>db.profiles[1]);
  async function useNode(index){
    const before=await page.evaluate(()=>db.profiles[0].rules);
    await tab('مدیریت نودها');
    await $('.pw-node').nth(index).getByRole('button',{name:'انتخاب',exact:true}).click();
    await $('button.rb-primary').filter({hasText:'ذخیره و اجرا'}).first().click();
    await $('dialog .rb-primary').click();
    await page.waitForFunction(i=>db.profiles[0].fallback===db.nodes[i].id&&calls.at(-1)==='restart',index);
    await tab('روتینگ');
    const [active,other,selected]=await page.evaluate(()=>[db.profiles[0],db.profiles[1],db.selected]);
    assert.equal(selected,active.id);
    assert.deepEqual(other,untouched);
    assert.deepEqual(active.rules,before);
    return active;
  }
  async function keepRules(count){
    while(await $('.rb-row').count()>count){
      await $('.rb-row').last().getByRole('button',{name:'عملیات بیشتر'}).click();
      await click('حذف قانون');await click('حذف');
    }
    await click('ذخیره');
    await page.waitForFunction(n=>db.profiles[0].rules.length===n,count);
  }
  await keepRules(2);
  for(const index of [1,2]){
    const active=await useNode(index);
    assert.equal(logic.testRoute(active,'example.org','tcp','443').out,'_direct');
    assert.equal(logic.testRoute(active,'ads.example','tcp','443').out,'_blackhole');
    assert.equal(logic.testRoute(active,'other.test','tcp','443').out,active.fallback);
  }
  const rulesBeforeVPN=await page.evaluate(()=>db.profiles[0].rules);
  await tab('هسته');
  assert.equal(await $('.pw-corecard').count(),2);
  assert.equal(await $('.pw-vpn-card,.pw-vpn-add').count(),0);
  await tab('Open - Wireguard');await fits();
  assert.equal(await $('.pw-vpn-link').getAttribute('aria-current'),'page');
  assert.equal(new URL(page.url()).search,'?panel=vpn');
  await page.goBack();await $('.pw-cores').waitFor();
  await page.goForward();await $('.pw-vpn-page').waitFor();
  assert.equal(await $('.pw-vpn-card').count(),2);
  async function checkVpnLogo(scope,kind,size){
    const mark=scope.locator('.pw-vpn-logo[data-vpn="'+kind+'"]');
    assert.equal(await mark.count(),1);
    assert.equal(await mark.getAttribute('aria-hidden'),'true');
    assert.deepEqual(await mark.locator('svg').evaluate(svg=>{
      const r=svg.getBoundingClientRect();
      return [r.width,r.height,getComputedStyle(svg).stroke,Array.from(svg.children,n=>n.getAttribute('fill'))];
    }),[size,size,'none',kind==='wireguard'?['#88161a']:['#f47c17','#193866']]);
  }
  for(const width of [320,390,1190]){
    await page.setViewportSize({width,height:844});
    await fits();
    await checkVpnLogo($('.pw-vpn-card[aria-label="WireGuard"]'),'wireguard',44);
    await checkVpnLogo($('.pw-vpn-card[aria-label="OpenVPN"]'),'openvpn',44);
    await shot('vpn-logos-'+width);
  }
  await page.setViewportSize({width:390,height:844});
  for(const [title,kind,ext] of [['WireGuard','wireguard','conf'],['OpenVPN','openvpn','ovpn']]){
    const wg=kind==='wireguard',card=$('.pw-vpn-card[aria-label="'+title+'"]');
    await click('افزودن '+title);
    await checkVpnLogo($('dialog .rb-head'),kind,32);
    await fits();await shot('vpn-import-'+kind);
    assert.equal(await $('dialog select').count(),wg?1:0);
    if(wg)await $('dialog select').selectOption('sing-box');
    await $('dialog input[type=file]').setInputFiles({name:'lab.'+ext,mimeType:'text/plain',buffer:Buffer.from('invalid')});
    assert.equal(await $('dialog input').first().inputValue(),'lab');
    await click('بررسی و افزودن');
    await $('dialog .rb-error').getByText(/پشتیبانی/).waitFor();
    await $('dialog input[type=file]').setInputFiles({name:'lab.'+ext,mimeType:'text/plain',buffer:Buffer.from('fictional-fixture')});
    await click('بررسی و افزودن');
    await page.waitForFunction(k=>window.vpnKind===k,kind);
    await card.locator('.pw-vpn-item').waitFor();
    assert.equal(await card.locator('select').count(),wg?1:0);
    if(wg){
      assert.equal(await card.locator('select').inputValue(),'sing-box');
      await card.locator('select').selectOption('Xray');
      await click('لغو تغییرات');await click('تأیید');
      assert.equal(await card.locator('select').inputValue(),'sing-box');
      await card.locator('select').selectOption('Xray');
    }
    await card.getByRole('button',{name:'انتخاب',exact:true}).click();
    assert.equal(await $('.pw-choices select').inputValue(),'lab'+kind);
    await click('ذخیره و اجرا');await $('dialog .rb-primary').click();
    await page.waitForFunction(k=>db.profiles[0].fallback==='lab'+k&&calls.at(-1)==='restart',kind);
    const route=await page.evaluate(()=>db.profiles[0]);
    assert.deepEqual(route.rules,rulesBeforeVPN);
    assert.equal(logic.testRoute(route,'example.org','tcp','443').out,'_direct');
    assert.equal(logic.testRoute(route,'ads.example','tcp','443').out,'_blackhole');
    assert.equal(logic.testRoute(route,'other.example','tcp','443').out,'lab'+kind);
    assert.equal(await page.evaluate(()=>db.nodes.find(n=>n.vpn==='wireguard').wgCore),'Xray');
  }
  await fits();await shot('vpn-mobile');
  await page.setViewportSize({width:1190,height:900});await fits();await shot('vpn-desktop');
  await page.setViewportSize({width:390,height:844});
  await tab('مدیریت نودها');assert.equal(await $('.pw-vpn-add').count(),0);
  await click('مدیریت OpenVPN');await $('.pw-vpn-page').waitFor();
  console.log('VPN card and dialog logos, history, safe import, WireGuard engine, cancel, save and direct/block routing passed');
  await tab('روتینگ');
  await keepRules(1);
  const single=await useNode(3);
  assert.equal(logic.testRoute(single,'example.org','udp','443').out,'_direct');
  assert.equal(logic.testRoute(single,'ads.example','tcp','443').out,single.fallback);
  await keepRules(0);
  const empty=await useNode(4);
  assert.equal(await $('.rb-row').count(),0);
  assert.equal(logic.testRoute(empty,'example.org','tcp','443').out,empty.fallback);
  assert.equal(logic.testRoute(empty,'ads.example','tcp','443').out,empty.fallback);
  console.log('Changing nodes with two, one and zero rules preserves selection and actions');
  await tab('روتینگ');
  await click('خاموش کردن');await $('dialog .rb-primary').click();
  assert.equal(await page.evaluate(()=>db.enabled),false);
  await page.evaluate(async()=>{
    document.querySelector('#pw-rebecca').remove();
    document.querySelector('main').className='';
    history.replaceState(null,'','?classic=1');
    document.body.dataset.page='admin-services-passwall2-node_list';
    await panel.mount()
  });
  assert(await $('#native').isVisible());assert(await $('.pw-native').isVisible());
  await page.evaluate(async()=>{
    document.querySelector('.pw-native').remove();
    document.body.dataset.page='admin-services-passwall2-settings';
    history.replaceState(null,'','?classic=dns');
    const form=document.getElementById('native');
    form.insertAdjacentHTML('beforeend','<ul class="cbi-tabmenu"><li class="cbi-tab" data-tab="Main"><a>Main</a></li><li class="cbi-tab-disabled" data-tab="Shunt"><a>قوانین تفکیک</a></li><li class="cbi-tab-disabled" data-tab="DNS"><a>نام دامنه</a></li></ul>');
    form.insertAdjacentHTML('beforeend','<fieldset id="_passwall2_status_fieldset">OLD</fieldset><div class="cbi-section"><div class="cbi-tabcontainer" data-tab="DNS" data-tab-active="true"><div class="cbi-value" id="id-direct_dns_protocol"></div><div class="cbi-value" id="id-remote_dns_protocol"></div><div class="cbi-value" id="id-dns_hosts"><textarea>keep</textarea></div></div></div>');
    const t=form.querySelector('[data-tab=DNS]');
    t.firstChild.onclick=()=>{t.className='cbi-tab'};
    await panel.mount()
  });
  assert(await $('.cbi-tabmenu [data-tab=DNS]').evaluate(t=>t.className==='cbi-tab'));
  await $('#maincontent.pw-has-routing').waitFor();
  assert(!await $('.cbi-tabmenu [data-tab=Shunt]').isVisible());
  assert(await $('.cbi-tabmenu [data-tab=DNS]').isVisible());
  assert(!await $('#_passwall2_status_fieldset').isVisible());
  assert(!await $('#id-dns_hosts').isVisible());await $('.pw-dns-more').click();
  assert(await $('#id-dns_hosts textarea').isVisible());await $('.pw-dns-more').click();
  assert.equal(await $('#id-dns_hosts textarea').inputValue(),'keep');
  console.log('HTTPS, Geo lookup, global core validation, VLESS repair, single and grouped ICMP, bounded queue, filter, errors, navigation, Shunt + DNS passed');
  assert.deepEqual(errors,[]);
  console.log('UI desktop + mobile: search, validation, edit, sort, duplicate, delete, preview, conflict, save, cancel, mocked restart and shared routing passed');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
