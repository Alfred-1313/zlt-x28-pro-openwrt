const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..', 'assets', 'luci-theme-niliacore', 'root');
const menu = JSON.parse(fs.readFileSync(path.join(root, 'usr/share/luci/menu.d/luci-app-x28-suite.json'), 'utf8'));
const page = fs.readFileSync(path.join(root, 'www/luci-static/resources/view/x28_suite/telegram.js'), 'utf8');
const bot = fs.readFileSync(path.join(root, 'usr/bin/x28-tgbot'), 'utf8');
const build = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'build_routing_addon.py'), 'utf8');
if (!menu['admin/services/telegram'] || menu['admin/services/telegram'].title !== 'اس ام اس فوروارد تلگرام') throw new Error('Telegram SMS forwarder menu title missing');
if (menu['admin/services/telegram'].order !== 25 || menu['admin/services/telegram'].action.path !== 'x28_suite/telegram') throw new Error('SMS Forwarder menu placement missing');
const label = menu['admin/services/telegram'].title;
if (!build.includes('"extras/x28_tgbot.default"') || /^\s*"etc\/config\/x28_tgbot",/m.test(build))
  throw new Error('Panel updates must preserve Telegram settings');
if (!page.includes('sms_schedule_failed') || !page.includes('r.code !== 0')) throw new Error('Missing Telegram save error handling');
if (!page.includes(`E('h2', {}, _('${label}'))`) || page.includes('اس ام اس فورواردر')) throw new Error('Stale SMS view title');
for (const text of ['فوروارد پیامک سیم‌کارت به تلگرام', '/usr/bin/x28-tgbot', '--save', 'Chat ID را به‌صورت دستی وارد کنید.']) if (!page.includes(text)) throw new Error(`SMS Forwarder UI missing: ${text}`);
if (page.includes('--detect-chat') || page.includes('_handleDetectChat') || page.includes('_detectBtn') || page.includes('_detectBox')) throw new Error('Automatic Chat ID detection must be removed');
if (/xray|sing-box/i.test(page)) throw new Error('SMS Forwarder UI must not add a separate Xray or sing-box core');
if (bot.includes('cmd_detect_chat') || bot.includes('--detect-chat')) throw new Error('Automatic Chat ID backend command must be removed');
for (const text of ['/usr/sbin/x28-sms', 'tg_send', 'alert_sms']) if (!bot.includes(text)) throw new Error(`Existing SMS Telegram service missing: ${text}`);
for (const file of ['etc/config/x28_tgbot', 'usr/bin/x28-tgbot', 'usr/share/luci/menu.d/luci-app-x28-suite.json', 'usr/share/rpcd/acl.d/luci-app-x28-suite.json', 'www/luci-static/resources/view/x28_suite/telegram.js']) if (!build.includes(`"${file}"`)) throw new Error(`Build package missing: ${file}`);
// Reuse the same tab across a menu upgrade, then reload it once more.
const assert = require('node:assert/strict');
assert.ok(build.includes('"usr/lib/lua/x28_telegram.lua"'));
assert.ok(build.includes('"usr/bin/x28-balance"'));
assert.deepEqual([...page.matchAll(/this\._alertCard\(this\._\w+, '(\w+)'/g)].map(m=>m[1]),
  ['sms','quota','failover','temp','client','wan']);
for (const key of ['alerts_schedule','--preview','quota_ready']) assert.ok(page.includes(key) && bot.includes(key),key);
for (const key of ['balance_menu','balance_result','callback_query','answerCallbackQuery']) assert.ok(bot.includes(key),key);
assert.equal(page.match(/\['\/balance',/g)?.length, 1);
const vm = require('node:vm');
const footer = fs.readFileSync(path.join(root, 'usr/share/ucode/luci/template/themes/niliacore/footer.ut'), 'utf8');
assert.ok(footer.includes("stat('/usr/share/luci/menu.d/luci-app-x28-suite.json')"));
const bootstrap = footer.split('<script>')[1].split('var title = {{')[0];
async function checkMenuCache() {
  let requests = 0;
  const state = { menu: 'اس ام اس فورواردر', tab: 'dns' };
  const session = {
    getLocalData(key) { return state[key]; },
    setLocalData(key, value) { if (value === null) delete state[key]; else state[key] = value; }
  };
  async function open(revision, storage = session) {
    const seen = [];
    const L = { require(module) {
      if (module === 'session') return Promise.resolve(storage);
      assert.equal(module, 'menu-niliacore');
      if (!state.menu) { requests++; state.menu = label; }
      seen.push(state.menu);
    }};
    const window = { L, protonCoreReady: true };
    vm.runInNewContext(bootstrap.replace('{{ __menuRevision }}', revision) + '})();', {window});
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(seen, [label]);
    assert.equal(state.tab, 'dns');
  }
  await open('first');
  await open('first');
  assert.equal(requests, 1);
  state.menu = 'اس ام اس فورواردر';
  await open('next');
  assert.equal(requests, 2);
  await open('next', { getLocalData() { throw new Error('Storage disabled'); } });
}
checkMenuCache().then(() => console.log('SMS menu, title, per-tab upgrade and cache reuse passed'))
  .catch(e => { console.error(e); process.exitCode = 1; });
