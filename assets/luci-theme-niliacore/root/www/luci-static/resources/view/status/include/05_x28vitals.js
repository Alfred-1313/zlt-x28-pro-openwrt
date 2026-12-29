'use strict';
'require baseclass';
'require fs';
'require network';
'require rpc';

var callSystemInfo = rpc.declare({
	object: 'system',
	method: 'info'
});

var callGetSensors = rpc.declare({
	object: 'luci.proton-temp',
	method: 'getSensors',
	expect: { sensors: [] }
});

var callDHCPLeases = rpc.declare({
	object: 'luci-rpc',
	method: 'getDHCPLeases',
	expect: { dhcp_leases: [] }
});

function isFa() {
	if (document.documentElement.lang === 'fa' || document.documentElement.dir === 'rtl') return true;
	try { return localStorage.getItem('nilia-lang') === 'fa'; } catch (_) { return false; }
}

function tr(en, fa) {
	return isFa() ? fa : en;
}

function formatRatShort(rat) {
	var r = String(rat || '').trim().toUpperCase();
	if (!r) return '4G/5G';
	if (r === 'ENDC' || r === 'EN-DC') return '5G NSA';
	if (r === 'NR5G-SA' || r === 'NR5G' || r === 'SA') return '5G SA';
	if (r === 'LTE') return '4G LTE';
	return r;
}

function rsrpTone(v) {
	if (v == null) return 'neutral';
	if (v >= -85) return 'good';
	if (v >= -100) return 'warn';
	return 'bad';
}

function buildTile(opts) {
	var dotCls = 'nilia-vital-dot is-' + (opts.tone || 'neutral');
	return E('a', {
		'class': 'nilia-vital-tile',
		'href': opts.href || '#'
	}, [
		E('div', { 'class': 'nilia-vital-head' }, [
			E('span', { 'class': dotCls, 'aria-hidden': 'true' }),
			E('span', { 'class': 'nilia-vital-lbl' }, opts.label)
		]),
		E('div', { 'class': 'nilia-vital-val' }, opts.ltr
			? E('span', { 'dir': 'ltr', 'style': 'unicode-bidi:isolate;' }, opts.value)
			: opts.value),
		E('div', { 'class': 'nilia-vital-sub' }, opts.subLtr
			? E('span', { 'dir': 'ltr', 'style': 'unicode-bidi:isolate;' }, opts.sub)
			: opts.sub)
	]);
}

return baseclass.extend({
	title: '',

	load: function() {
		return Promise.all([
			L.resolveDefault(fs.exec('/usr/bin/x28-rflog', ['--status']), null).then(function(r) {
				try { return JSON.parse((r && r.stdout) || '{}'); } catch (_) { return null; }
			}),
			L.resolveDefault(network.getNetworks(), []),
			L.resolveDefault(fs.exec('/usr/bin/x28-wg-shunt', ['status']), null).then(function(r) {
				try { return JSON.parse((r && r.stdout) || '{}'); } catch (_) { return null; }
			}),
			L.resolveDefault(callGetSensors(), []),
			L.resolveDefault(callSystemInfo(), null),
			L.resolveDefault(network.getHostHints(), null)
		]);
	},

	render: function(data) {
		var rf = data[0] || {};
		var nets = Array.isArray(data[1]) ? data[1] : [];
		var vpn = data[2] || {};
		var sensors = Array.isArray(data[3]) ? data[3] : [];
		var sysinfo = data[4] || {};
		var hostHints = data[5];

		// 1. 5G / LTE Signal
		var cur = rf.current || {};
		var rsrp = cur.rsrp;
		var sigVal = (rsrp != null) ? (rsrp + ' dBm') : tr('No Signal', 'بدون سیگنال');
		var sigSub = formatRatShort(cur.rat) + (cur.band ? (' · Band ' + cur.band) : '');
		if (cur.lock && cur.lock !== 'off') sigSub += ' · ' + tr('Locked', 'قفل');

		// 2. WAN Internet
		var wanNet = null;
		for (var i = 0; i < nets.length; i++) {
			if (nets[i].getName() === 'wan') { wanNet = nets[i]; break; }
		}
		var wanUp = !!(wanNet && wanNet.isUp());
		var wanIp = wanUp ? (wanNet.getIPAddr() || tr('Connected', 'متصل')) : tr('Disconnected', 'قطع');
		var wanUptime = (wanUp && wanNet.getUptime) ? wanNet.getUptime() : 0;
		var wanSub = wanUp
			? (wanUptime > 0 ? tr('Up %t', 'اتصال %t').format(wanUptime) : tr('5G/LTE Modem Online', 'مودم 5G/LTE متصل'))
			: tr('Check SIM or carrier', 'سیم‌کارت یا اپراتور را بررسی کنید');

		// 3. VPN & Proxy (PassWall 2 / ProtonVPN)
		var vpnUp = !!(vpn.pw2_enabled && vpn.xray_running);
		var vpnVal = vpnUp ? tr('Running', 'فعال') : tr('Stopped', 'متوقف');
		var vpnSub = vpnUp
			? (vpn.active_remark || tr('Iran Shunt Active', 'شانت ایران فعال'))
			: tr('Direct ISP internet', 'اینترنت مستقیم اپراتور');

		// 4. Peak Thermal & RAM
		var peakC = null;
		for (var s = 0; s < sensors.length; s++) {
			var t = sensors[s] && sensors[s].temp;
			if (typeof t === 'number' && t > -50000 && t < 150000) {
				var c = t / 1000;
				if (peakC == null || c > peakC) peakC = c;
			}
		}
		var mem = sysinfo.memory || {};
		var memAvailPct = (mem.total > 0) ? Math.round(((mem.available || mem.free || 0) / mem.total) * 100) : null;
		var thermTone = peakC == null ? 'neutral' : (peakC >= 78 ? 'bad' : (peakC >= 68 ? 'warn' : 'good'));
		var thermVal = peakC != null ? (peakC.toFixed(1) + ' °C') : '—';
		var thermSub = memAvailPct != null
			? tr('RAM %d%% free', 'رم %d٪ آزاد').format(memAvailPct)
			: tr('Thermal OK', 'دمای عادی');

		// 5. Connected Devices (native LuCI host hints across LAN, Wi-Fi & Guest)
		var macHints = (hostHints && typeof hostHints.getMACHints === 'function') ? hostHints.getMACHints(false) : [];
		var leaseCount = Array.isArray(macHints) ? macHints.length : (macHints ? Object.keys(macHints).length : 0);
		var devVal = String(leaseCount) + ' ' + tr(leaseCount === 1 ? 'device' : 'devices', 'دستگاه');
		var devSub = tr('Active LAN & Wi-Fi', 'دستگاه‌های فعال LAN و وای‌فای');

		return E('div', { 'class': 'nilia-vitals-strip', 'aria-label': tr('Live hardware status', 'وضعیت زنده سخت‌افزار') }, [
			buildTile({
				label: tr('Cellular Signal', 'سیگنال سیم‌کارت'),
				value: sigVal,
				sub: sigSub,
				tone: rsrpTone(rsrp),
				href: L.url('admin', 'status', 'rf'),
				ltr: rsrp != null,
				subLtr: true
			}),
			buildTile({
				label: tr('WAN Internet', 'اینترنت WAN'),
				value: wanIp,
				sub: wanSub,
				tone: wanUp ? 'good' : 'bad',
				href: L.url('admin', 'network', 'network'),
				ltr: wanUp && /^\d/.test(wanIp)
			}),
			buildTile({
				label: tr('VPN & Proxy', 'VPN و پروکسی'),
				value: vpnVal,
				sub: vpnSub,
				tone: vpnUp ? 'good' : 'warn',
				href: L.url('admin', 'services', vpnUp ? 'passwall2' : 'proton-wg'),
				subLtr: vpnUp && !!vpn.active_remark
			}),
			buildTile({
				label: tr('Peak Temp · RAM', 'اوج دما و رم'),
				value: thermVal,
				sub: thermSub,
				tone: thermTone,
				href: L.url('admin', 'status', 'realtime', 'load'),
				ltr: !isFa()
			}),
			buildTile({
				label: tr('Local Clients', 'دستگاه‌های متصل'),
				value: devVal,
				sub: devSub,
				tone: leaseCount > 0 ? 'good' : 'neutral',
				href: L.url('admin', 'services', 'nlbw')
			})
		]);
	}
});
