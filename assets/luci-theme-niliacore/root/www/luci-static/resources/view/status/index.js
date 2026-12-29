'use strict';
'require view';
'require dom';
'require poll';
'require fs';
'require rpc';
'require network';
'require uci';
'require ui';
'require x28-qr';

var callSystemBoard = rpc.declare({ object: 'system', method: 'board' });
var callSystemInfo  = rpc.declare({ object: 'system', method: 'info' });
var callMountPoints = rpc.declare({ object: 'luci', method: 'getMountPoints', expect: { result: [] } });
var callSwPorts     = rpc.declare({ object: 'luci', method: 'getSwconfigPortState', params: ['switch'], expect: { result: [] } });
var callNetDevs     = rpc.declare({ object: 'network.device', method: 'status' });
var callGetSensors  = rpc.declare({ object: 'luci.proton-temp', method: 'getSensors' });

function isFa() {
	if (document.documentElement.lang === 'fa' || document.documentElement.dir === 'rtl') return true;
	try { return localStorage.getItem('nilia-lang') === 'fa'; } catch (_) { return false; }
}

function tr(en, fa) {
	return isFa() ? fa : en;
}

function faDigits(val) {
	var s = String(val);
	if (!isFa()) return s;
	return s.replace(/[0-9]/g, function(d) { return '۰۱۲۳۴۵۶۷۸۹'[Number(d)]; });
}

function ltr(text, extraCls) {
	return E('span', {
		'class': extraCls ? ('nilia-cp-mono ' + extraCls) : 'nilia-cp-mono',
		'dir': 'ltr'
	}, String(text));
}

function svgIcon(pathD, cls) {
	var ns = 'http://www.w3.org/2000/svg';
	var s = document.createElementNS(ns, 'svg');
	s.setAttribute('viewBox', '0 0 24 24');
	s.setAttribute('fill', 'none');
	s.setAttribute('stroke', 'currentColor');
	s.setAttribute('stroke-width', '1.8');
	s.setAttribute('stroke-linecap', 'round');
	s.setAttribute('stroke-linejoin', 'round');
	s.setAttribute('aria-hidden', 'true');
	if (cls) s.setAttribute('class', cls);
	s.innerHTML = pathD;
	return s;
}

var OP_MAP = {
	'43235': ['Irancell', 'ایرانسل'],
	'43211': ['MCI', 'همراه اول'],
	'43220': ['Rightel', 'رایتل'],
	'43212': ['Zitel', 'زیتل'],
	'43245': ['Zitel', 'زیتل'],
	'43208': ['Shatel Mobile', 'شاتل موبایل'],
	'43232': ['Taliya', 'تالیا'],
	'43270': ['TCI', 'مخابرات']
};

function fmtOperator(code) {
	var c = String(code || '').trim();
	if (!c) return tr('Cellular', 'سیم‌کارت');
	if (OP_MAP[c]) return isFa() ? OP_MAP[c][1] : OP_MAP[c][0];
	return c;
}

function fmtRat(rat) {
	var r = String(rat || '').trim().toUpperCase();
	if (!r) return '4G / 5G';
	if (r === 'ENDC' || r === 'EN-DC') return '5G NSA';
	if (r === 'NR' || r === 'NR5G' || r === 'NR5G-SA' || r === 'SA') return '5G SA';
	if (r === 'LTE_CA') return '4G+ CA';
	if (r === 'LTE') return '4G LTE';
	return r;
}

function fmtCompactCount(n) {
	n = Math.max(0, parseInt(n, 10) || 0);
	if (n >= 1000000) return isFa() ? (faDigits((n / 1000000).toFixed(1)) + ' میلیون') : ((n / 1000000).toFixed(1) + 'M');
	if (n >= 1000) return isFa() ? (faDigits(Math.round(n / 1000)) + ' هزار') : (Math.round(n / 1000) + 'k');
	return faDigits(n);
}

function fmtBytes(b) {
	b = Number(b || 0);
	if (b >= 1073741824) return (b / 1073741824).toFixed(2) + ' GB';
	if (b >= 1048576) return (b / 1048576).toFixed(1) + ' MB';
	if (b >= 1024) return (b / 1024).toFixed(0) + ' KB';
	return b + ' B';
}

function fmtRate(mbps) {
	var v = Math.max(0, Number(mbps) || 0);
	if (v >= 100) return v.toFixed(1);
	if (v >= 10) return v.toFixed(1);
	return v.toFixed(2);
}

function fmtUptime(sec) {
	sec = Math.max(0, parseInt(sec, 10) || 0);
	var d = Math.floor(sec / 86400);
	var h = Math.floor((sec % 86400) / 3600);
	var m = Math.floor((sec % 3600) / 60);
	if (d > 0) return d + 'd ' + h + 'h ' + m + 'm';
	return h + 'h ' + m + 'm';
}

function rsrpBars(rsrp) {
	if (rsrp == null) return 0;
	if (rsrp >= -80) return 5;
	if (rsrp >= -90) return 4;
	if (rsrp >= -100) return 3;
	if (rsrp >= -110) return 2;
	return 1;
}

function rsrpTone(v) {
	if (v == null) return 'neutral';
	if (v >= -85) return 'good';
	if (v >= -100) return 'warn';
	return 'bad';
}

function rsrqTone(v) {
	if (v == null) return 'neutral';
	if (v >= -10) return 'good';
	if (v >= -15) return 'warn';
	return 'bad';
}

function makeRing(pct, colorVar, ariaLabel) {
	var ns = 'http://www.w3.org/2000/svg';
	var p = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
	var circ = 2 * Math.PI * 18; // 113.1
	var offset = circ * (1 - p / 100);
	var svg = document.createElementNS(ns, 'svg');
	svg.setAttribute('viewBox', '0 0 44 44');
	svg.setAttribute('class', 'nilia-cp-ring-svg');
	svg.setAttribute('aria-label', ariaLabel || (p + '%'));

	var bg = document.createElementNS(ns, 'circle');
	bg.setAttribute('cx', '22'); bg.setAttribute('cy', '22'); bg.setAttribute('r', '18');
	bg.setAttribute('class', 'nilia-cp-ring-bg');
	svg.appendChild(bg);

	var fg = document.createElementNS(ns, 'circle');
	fg.setAttribute('cx', '22'); fg.setAttribute('cy', '22'); fg.setAttribute('r', '18');
	fg.setAttribute('class', 'nilia-cp-ring-fg');
	fg.setAttribute('stroke', colorVar);
	fg.setAttribute('stroke-dasharray', circ.toFixed(1));
	fg.setAttribute('stroke-dashoffset', offset.toFixed(1));
	fg.setAttribute('transform', 'rotate(-90 22 22)');
	svg.appendChild(fg);

	var tx = document.createElementNS(ns, 'text');
	tx.setAttribute('x', '22'); tx.setAttribute('y', '25.5');
	tx.setAttribute('text-anchor', 'middle');
	tx.setAttribute('class', 'nilia-cp-ring-txt');
	tx.textContent = p + '%';
	svg.appendChild(tx);

	return svg;
}

function pickSensorGroup(byName, names) {
	var best = null;
	for (var i = 0; i < names.length; i++) {
		var s = byName[names[i]];
		if (s && (!best || s.temp > best.temp)) best = s;
	}
	return best;
}

function isGuestWifiNet(net) {
	var sid = String(net && net.sid || '');
	if (/guest/i.test(sid)) return true;
	var nets = L.toArray(uci.get('wireless', sid, 'network'));
	return nets.indexOf('guest') >= 0;
}

return view.extend({
	_prevWan: null,
	_dlHist: [],
	_ulHist: [],
	_mounted: false,
	_refs: {},

	_fetchAll: function() {
		return network.flushCache().then(function() {
			return Promise.all([
				L.resolveDefault(callSystemBoard(), {}),
				L.resolveDefault(callSystemInfo(), {}),
				L.resolveDefault(callMountPoints(), []),
				L.resolveDefault(callGetSensors(), []),
				L.resolveDefault(callNetDevs(), {}),
				L.resolveDefault(callSwPorts('switch0'), []),
				L.resolveDefault(network.getNetworks(), []),
				L.resolveDefault(network.getWifiDevices(), []),
				L.resolveDefault(network.getWifiNetworks(), []),
				L.resolveDefault(network.getHostHints(), null),
				L.resolveDefault(uci.load('wireless'), null),
				L.resolveDefault(fs.exec('/usr/bin/x28-rflog', ['--status']), null).then(function(r) {
					try { return JSON.parse((r && r.stdout) || '{}'); } catch (_) { return {}; }
				}),
				L.resolveDefault(fs.exec('/usr/bin/x28-wg-shunt', ['status']), null).then(function(r) {
					try { return JSON.parse((r && r.stdout) || '{}'); } catch (_) { return {}; }
				}),
				L.resolveDefault(fs.exec('/usr/bin/x28-guestwifi', ['--status']), null).then(function(r) {
					try { return JSON.parse((r && r.stdout) || '{}'); } catch (_) { return {}; }
				}),
				L.resolveDefault(fs.exec('/usr/bin/x28-quota', ['--status']), null).then(function(r) {
					try { return JSON.parse((r && r.stdout) || '{}'); } catch (_) { return {}; }
				})
			]).then(function(res) {
				var wifiNets = Array.isArray(res[8]) ? res[8] : [];
				var assocTasks = wifiNets.map(function(wn) {
					return L.resolveDefault(wn.getAssocList(), []).then(function(list) {
						wn._assoc = Array.isArray(list) ? list : [];
					});
				});
				return Promise.all(assocTasks).then(function() { return res; });
			});
		});
	},

	load: function() {
		return this._fetchAll();
	},

	_toast: function(msg, type) {
		var n = ui.addNotification(null, E('p', {}, msg), type || 'info');
		if (n) window.setTimeout(function() { if (n.parentNode) n.parentNode.removeChild(n); }, 4000);
	},

	_renderSparkSvg: function() {
		var ns = 'http://www.w3.org/2000/svg';
		var W = 420, H = 74, padT = 6, padB = 4;
		var innerH = H - padT - padB;
		var svg = document.createElementNS(ns, 'svg');
		svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
		svg.setAttribute('preserveAspectRatio', 'none');
		svg.setAttribute('class', 'nilia-cp-spark-svg');
		svg.setAttribute('aria-label', tr('Live WAN throughput graph', 'نمودار زنده ترافیک WAN'));

		[18, 37, 56].forEach(function(gy) {
			var ln = document.createElementNS(ns, 'line');
			ln.setAttribute('x1', '0'); ln.setAttribute('x2', String(W));
			ln.setAttribute('y1', String(gy)); ln.setAttribute('y2', String(gy));
			ln.setAttribute('class', 'nilia-cp-spark-grid');
			svg.appendChild(ln);
		});

		var dl = this._dlHist;
		var ul = this._ulHist;
		if (dl.length < 2) {
			var flat = document.createElementNS(ns, 'line');
			flat.setAttribute('x1', '0'); flat.setAttribute('x2', String(W));
			flat.setAttribute('y1', String(H - padB)); flat.setAttribute('y2', String(H - padB));
			flat.setAttribute('class', 'nilia-cp-spark-dl');
			flat.setAttribute('opacity', '0.45');
			svg.appendChild(flat);
			return svg;
		}

		var peak = 1;
		for (var i = 0; i < dl.length; i++) {
			if (dl[i] > peak) peak = dl[i];
			if ((ul[i] || 0) > peak) peak = ul[i];
		}
		var maxY = peak * 1.15;

		var toPts = function(arr) {
			return arr.map(function(v, idx) {
				var x = (idx / (arr.length - 1)) * W;
				var y = padT + (1 - Math.min(1, v / maxY)) * innerH;
				return [x.toFixed(1), y.toFixed(1)];
			});
		};

		var dlPts = toPts(dl);
		var ulPts = toPts(ul);

		var dlArea = document.createElementNS(ns, 'path');
		dlArea.setAttribute('d', 'M ' + dlPts[0][0] + ' ' + (H - padB) + ' ' +
			dlPts.map(function(p) { return 'L ' + p[0] + ' ' + p[1]; }).join(' ') +
			' L ' + dlPts[dlPts.length - 1][0] + ' ' + (H - padB) + ' Z');
		dlArea.setAttribute('class', 'nilia-cp-spark-dl-area');
		svg.appendChild(dlArea);

		var dlLine = document.createElementNS(ns, 'polyline');
		dlLine.setAttribute('points', dlPts.map(function(p) { return p[0] + ',' + p[1]; }).join(' '));
		dlLine.setAttribute('class', 'nilia-cp-spark-dl');
		svg.appendChild(dlLine);

		var ulLine = document.createElementNS(ns, 'polyline');
		ulLine.setAttribute('points', ulPts.map(function(p) { return p[0] + ',' + p[1]; }).join(' '));
		ulLine.setAttribute('class', 'nilia-cp-spark-ul');
		svg.appendChild(ulLine);

		return svg;
	},

	_update: function(res) {
		var self = this;
		var board    = res[0] || {};
		var sysinfo  = res[1] || {};
		var mounts   = Array.isArray(res[2]) ? res[2] : [];
		var sensResp = res[3] || {};
		var sensors  = Array.isArray(sensResp) ? sensResp : (Array.isArray(sensResp.sensors) ? sensResp.sensors : []);
		var cpuStat  = (sensResp && sensResp.cpu && typeof sensResp.cpu.percent === 'number') ? sensResp.cpu : null;
		var liveWired = Array.isArray(sensResp.wired) ? sensResp.wired : null;
		var adblockStat = (sensResp && sensResp.adblock) ? sensResp.adblock : { enabled: false, blocked: 0 };
		var smsStat = (sensResp && sensResp.sms) ? sensResp.sms : { count: 0 };
		var netDevs  = res[4] || {};
		var swPorts  = Array.isArray(res[5]) ? res[5] : [];
		var nets     = Array.isArray(res[6]) ? res[6] : [];
		var radios   = Array.isArray(res[7]) ? res[7] : [];
		var wifiNets = Array.isArray(res[8]) ? res[8] : [];
		var hints    = res[9];
		var rf       = res[11] || {};
		var vpn      = res[12] || {};
		var guest    = res[13] || {};
		var quota    = res[14] || {};

		// ── WAN Device + Live Throughput Delta ─────────────────────
		var wanNet = null;
		for (var i = 0; i < nets.length; i++) {
			if (nets[i].getName() === 'wan') { wanNet = nets[i]; break; }
		}
		var wanUp = !!(wanNet && wanNet.isUp());
		var wanIp = wanUp ? (wanNet.getIPAddr() || tr('Connected', 'متصل')) : tr('Offline', 'قطع');
		var wanUpSec = (wanUp && wanNet.getUptime) ? wanNet.getUptime() : 0;
		var wanDevName = (wanNet && wanNet.getL3Device && wanNet.getL3Device()) ? wanNet.getL3Device().getName() : 'ccmni1';
		var wanDevObj = netDevs[wanDevName] || netDevs['ccmni1'] || netDevs['ccmni0'] || null;
		var wanStats = (wanDevObj && wanDevObj.statistics) || {};
		var rxBytes = Number(wanStats.rx_bytes || 0);
		var txBytes = Number(wanStats.tx_bytes || 0);
		var nowMs = Date.now();
		var dlMbps = 0, ulMbps = 0;
		if (this._prevWan && nowMs > this._prevWan.ts) {
			var dt = (nowMs - this._prevWan.ts) / 1000;
			if (dt >= 0.4 && rxBytes >= this._prevWan.rx && txBytes >= this._prevWan.tx) {
				dlMbps = ((rxBytes - this._prevWan.rx) * 8) / (dt * 1e6);
				ulMbps = ((txBytes - this._prevWan.tx) * 8) / (dt * 1e6);
			}
			this._dlHist.push(dlMbps);
			this._ulHist.push(ulMbps);
			if (this._dlHist.length > 24) this._dlHist.shift();
			if (this._ulHist.length > 24) this._ulHist.shift();
		}
		this._prevWan = { rx: rxBytes, tx: txBytes, ts: nowMs };

		// ── RF Signal State ────────────────────────────────────────
		var cur = rf.current || {};
		var rsrp = (cur.rsrp != null && !isNaN(Number(cur.rsrp))) ? Number(cur.rsrp) : null;
		var rsrq = (cur.rsrq != null && !isNaN(Number(cur.rsrq))) ? Number(cur.rsrq) : null;
		var band = cur.band || '';
		var pci  = cur.pci || '';
		var rat  = fmtRat(cur.rat);
		var activeLock = (cur.lock && cur.lock !== 'off') ? cur.lock : (rf.uci_lock && rf.uci_lock !== 'off' ? rf.uci_lock : 'off');
		var opName = fmtOperator(cur.operator);

		// ── Clients Aggregation (Wi-Fi Assoc + Real Wired LAN Clients) ──
		var selfMacs = {};
		Object.keys(netDevs).forEach(function(dk) {
			var dm = netDevs[dk] && netDevs[dk].mac;
			if (dm) selfMacs[String(dm).toUpperCase()] = true;
		});
		var selfIps = {};
		for (var ni = 0; ni < nets.length; ni++) {
			var nip = nets[ni].getIPAddr && nets[ni].getIPAddr();
			if (nip) selfIps[nip] = true;
			var ndev = nets[ni].getL3Device && nets[ni].getL3Device();
			var nmac = ndev && ndev.getMAC && ndev.getMAC();
			if (nmac) selfMacs[String(nmac).toUpperCase()] = true;
		}

		var wifiByMac = {};
		var clientList = [];
		for (var wi = 0; wi < wifiNets.length; wi++) {
			var wn = wifiNets[wi];
			var rdev = wn.getWifiDeviceName ? (wn.getWifiDeviceName() || '') : '';
			var ifn = wn.getIfname ? (wn.getIfname() || '') : '';
			var bRaw = (uci.get('wireless', rdev, 'band') || '').toLowerCase();
			var bandTag = (bRaw === '5g' || /5g|rai/i.test(rdev + ifn)) ? '5 GHz' : '2.4 GHz';
			var isG = isGuestWifiNet(wn);
			var assoc = wn._assoc || [];
			for (var ai = 0; ai < assoc.length; ai++) {
				var bss = assoc[ai];
				var mac = String(bss.mac || '').toUpperCase();
				if (!mac || selfMacs[mac]) continue;
				wifiByMac[mac] = true;
				var rawWName = String((hints && hints.getHostnameByMACAddr(mac)) || '').replace(/\.lan$/i, '');
				var wIp = (hints && hints.getIPAddrByMACAddr(mac)) || '';
				var hasHost = !!(rawWName && rawWName !== wIp && rawWName.toUpperCase() !== mac && !/^fe80::/i.test(rawWName));
				var cname = hasHost ? rawWName : tr('Wi-Fi Device', 'دستگاه وای‌فای');
				var rateMbps = (bss.rx && bss.rx.rate) ? Math.round(bss.rx.rate / 1000) : ((bss.tx && bss.tx.rate) ? Math.round(bss.tx.rate / 1000) : 0);
				clientList.push({
					name: cname,
					localizedName: !hasHost,
					mac: mac,
					kind: 'wifi',
					sub: isG ? (bandTag + ' · ' + tr('Guest', 'مهمان')) : (bandTag + ' · Wi-Fi 6'),
					subLtr: !isG,
					topStat: rateMbps > 0 ? (rateMbps + ' Mbps') : (wIp || tr('Connected', 'متصل')),
					subStat: (bss.signal != null) ? (bss.signal + ' dBm') : (wIp || '')
				});
			}
		}
		// Strictly live wired Ethernet clients from kernel bridge FDB + non-FAILED ARP (never stale DHCP leases!)
		if (Array.isArray(liveWired)) {
			for (var li = 0; li < liveWired.length; li++) {
				var lw = liveWired[li];
				var lmac = String((lw && lw.mac) || '').toUpperCase();
				if (!lmac || wifiByMac[lmac] || selfMacs[lmac]) continue;
				var lip = (lw && lw.ip) || (hints && hints.getIPAddrByMACAddr(lmac)) || '';
				if (lip && selfIps[lip]) continue;
				var hName = String((hints && hints.getHostnameByMACAddr(lmac)) || '').replace(/\.lan$/i, '');
				if (/^fe80::/i.test(hName) || hName === lip || hName.toUpperCase() === lmac) hName = '';
				var hasLHost = !!hName;
				var portSub = (lw && lw.port) ? (lw.port + ' · ' + tr('Ethernet', 'اترنت')) : tr('Ethernet LAN', 'کابل اترنت LAN');
				clientList.push({
					name: hasLHost ? hName : tr('LAN Device', 'دستگاه اترنت'),
					localizedName: !hasLHost,
					mac: lmac,
					kind: 'lan',
					sub: portSub,
					topStat: lip || tr('Wired', 'سیمی'),
					subStat: lmac.slice(-8)
				});
			}
		}
		var totalClients = clientList.length;

		// ── 1. Update Hero Left: WAN & 5G NR Telemetry ─────────────
		var r = this._refs;
		if (r.wanDot) r.wanDot.className = 'nilia-cp-dot ' + (wanUp ? 'is-good' : 'is-bad');
		if (r.ratPill) r.ratPill.textContent = band ? (rat + ' · Band ' + band) : rat;
		if (r.wanMeta) {
			dom.content(r.wanMeta, [
				E('span', { 'class': 'nilia-cp-meta-item' }, [tr('IP', 'آی‌پی'), ltr(wanIp)]),
				wanUpSec > 0 ? E('span', { 'class': 'nilia-cp-meta-item' }, [tr('Up', 'اتصال'), ltr(fmtUptime(wanUpSec))]) : ''
			]);
		}
		if (r.dlVal) {
			dom.content(r.dlVal, [
				ltr(fmtRate(dlMbps)),
				E('span', { 'class': 'nilia-cp-rate-unit' }, 'Mbps')
			]);
		}
		if (r.ulVal) {
			dom.content(r.ulVal, [
				ltr(fmtRate(ulMbps)),
				E('span', { 'class': 'nilia-cp-rate-unit' }, 'Mbps')
			]);
		}
		if (r.totVal) {
			dom.content(r.totVal, ltr('↓ ' + fmtBytes(rxBytes) + ' · ↑ ' + fmtBytes(txBytes)));
		}
		if (r.sparkHost) dom.content(r.sparkHost, this._renderSparkSvg());

		if (r.rfStrip) {
			var bars = rsrpBars(rsrp);
			var rTone = rsrpTone(rsrp);
			var barNodes = [];
			var heights = [6, 10, 14, 18, 22];
			for (var bi = 0; bi < 5; bi++) {
				var bCls = 'nilia-cp-sigbar' + (bi < bars ? (' is-on' + (rTone === 'warn' ? ' is-warn' : (rTone === 'bad' ? ' is-bad' : ''))) : '');
				barNodes.push(E('span', { 'class': bCls, 'style': 'height:' + heights[bi] + 'px;' }));
			}
			var lockTxt = (activeLock && activeLock !== 'off')
				? tr('Lock: ', 'قفل: ') + activeLock
				: tr('Cell Lock: Auto', 'قفل دکل: خودکار');

			dom.content(r.rfStrip, [
				E('div', { 'class': 'nilia-cp-rf-op' }, [
					E('div', { 'class': 'nilia-cp-sigbars', 'aria-label': bars + '/5' }, barNodes),
					E('div', { 'style': 'min-width:0;' }, [
						E('div', { 'style': 'font-size:13px;font-weight:600;color:var(--nilia-fg);' }, opName),
						E('div', { 'class': 'nilia-cp-rf-lbl' }, lockTxt)
					])
				]),
				E('div', { 'class': 'nilia-cp-rf-cell' }, [
					E('div', { 'class': 'nilia-cp-rf-lbl' }, 'RSRP'),
					E('div', { 'class': 'nilia-cp-rf-val is-' + rTone, 'dir': 'ltr' }, rsrp != null ? (rsrp + ' dBm') : '—')
				]),
				E('div', { 'class': 'nilia-cp-rf-cell' }, [
					E('div', { 'class': 'nilia-cp-rf-lbl' }, 'RSRQ'),
					E('div', { 'class': 'nilia-cp-rf-val is-' + rsrqTone(rsrq), 'dir': 'ltr' }, rsrq != null ? (rsrq + ' dB') : '—')
				]),
				E('div', { 'class': 'nilia-cp-rf-cell' }, [
					E('div', { 'class': 'nilia-cp-rf-lbl' }, tr('Band / PCI', 'باند و PCI')),
					E('div', { 'class': 'nilia-cp-rf-val', 'dir': 'ltr' }, band ? ('B' + band + (pci ? (' · ' + pci) : '')) : '—')
				]),
				E('div', { 'class': 'nilia-cp-rf-cell' }, [
					E('div', { 'class': 'nilia-cp-rf-lbl' }, tr('Clients', 'دستگاه‌ها')),
					E('div', { 'class': 'nilia-cp-rf-val' }, faDigits(totalClients) + ' ' + tr('active', 'فعال'))
				])
			]);
		}

		// ── 2. Update Hero Right: VPN & Routing ────────────────────
		var vpnUp = !!(vpn.pw2_enabled && vpn.xray_running);
		var protoStr = vpn.active_proto ? String(vpn.active_proto).toUpperCase() : '';
		if (r.vpnSub) {
			r.vpnSub.textContent = vpnUp
				? (protoStr ? ('PassWall 2 · Xray ' + protoStr) : 'PassWall 2 · Xray')
				: tr('PassWall 2 · Direct ISP', 'PassWall 2 · اتصال مستقیم');
		}
		if (r.vpnPill) {
			r.vpnPill.className = 'nilia-cp-pill ' + (vpnUp ? 'is-good' : 'is-warn');
			dom.content(r.vpnPill, [
				E('span', { 'class': 'nilia-cp-dot ' + (vpnUp ? 'is-good' : 'is-warn') }),
				vpnUp ? tr('Running', 'فعال') : tr('Stopped', 'متوقف')
			]);
		}
		if (r.vpnNode) {
			r.vpnNode.textContent = vpn.active_remark || (vpnUp ? tr('Default Shunt Exit', 'خروجی پیش‌فرض') : tr('No active exit node', 'بدون سرور فعال'));
		}
		if (r.vpnShuntPill) {
			r.vpnShuntPill.style.display = vpn.shunt_active ? '' : 'none';
		}
		if (r.vpnRouted) {
			r.vpnRouted.textContent = vpnUp
				? tr(totalClients + (totalClients === 1 ? ' device routed' : ' devices routed'), faDigits(totalClients) + ' دستگاه در شانت')
				: tr('Direct ISP', 'اتصال مستقیم');
		}
		if (r.vpnStats) {
			var iranDirect = (vpn.shunt_iran === '_direct');
			var abOn = !!(adblockStat && adblockStat.enabled);
			var abCnt = Number((adblockStat && adblockStat.blocked) || 0);
			var abSub = abOn
				? (abCnt > 0
					? tr('AdBlock · ' + fmtCompactCount(abCnt) + ' blocked', 'ضدتبلیغ · ' + fmtCompactCount(abCnt) + ' دامنه')
					: tr('AdBlock Fast · Active', 'ضدتبلیغ · فعال'))
				: tr('AdBlock Fast · Off', 'ضدتبلیغ · خاموش');

			var usedGb = Number((quota && quota.used_gb) || 0);
			var capGbVal = Number((quota && quota.cap_gb) || 0);
			var quotaText = capGbVal > 0
				? (usedGb.toFixed(2) + ' / ' + capGbVal + ' GB')
				: (usedGb.toFixed(2) + ' GB');
			var smsCnt = Number((smsStat && smsStat.count) || 0);
			var smsText = tr(smsCnt + (smsCnt === 1 ? ' SMS' : ' SMS'), faDigits(smsCnt) + ' پیامک');

			dom.content(r.vpnStats, [
				E('a', {
					'class': 'nilia-cp-vpn-stat nilia-cp-stat-link',
					'href': L.url('admin', 'services', 'adblock-fast'),
					'title': tr('Open AdBlock Fast', 'باز کردن ضدتبلیغ')
				}, [
					E('div', { 'class': 'nilia-cp-rf-lbl' }, tr('Routing & AdBlock', 'مسیریابی و ضدتبلیغ')),
					E('div', { 'class': 'nilia-cp-vpn-stat-val' }, [
						E('span', { 'class': 'nilia-cp-dot ' + (iranDirect ? 'is-good' : 'is-warn') }),
						iranDirect ? tr('Iran Direct', 'ایران مستقیم') : tr('All Proxied', 'همه از پروکسی')
					]),
					E('div', { 'class': 'nilia-cp-stat-sub' }, abSub)
				]),
				E('div', { 'class': 'nilia-cp-vpn-stat nilia-cp-stat-dual' }, [
					E('div', { 'class': 'nilia-cp-rf-lbl' }, tr('SIM Quota & SMS', 'حجم سیم‌کارت و پیامک')),
					E('a', {
						'class': 'nilia-cp-vpn-stat-val nilia-cp-inline-link',
						'href': L.url('admin', 'status', 'quota'),
						'dir': 'ltr',
						'title': tr('Open SIM Quota & Traffic', 'مشاهده حجم سیم‌کارت و ترافیک')
					}, quotaText),
					E('a', {
						'class': 'nilia-cp-stat-sub nilia-cp-inline-link',
						'href': L.url('admin', 'services', 'telephony', 'messages'),
						'title': tr('Open SMS & SIM Hub', 'مشاهده پیامک‌ها')
					}, tr('Inbox · ', 'صندوق پیامک · ') + smsText)
				])
			]);
		}

		// ── 3. Optional Active Cell Lock / SIM Quota Ribbon ────────
		if (r.ribbonHost) {
			var ribbons = [];
			if (activeLock && activeLock !== 'off') {
				ribbons.push(E('div', { 'class': 'nilia-cp-ribbon' }, [
					E('div', { 'style': 'display:flex;align-items:center;gap:10px;flex-wrap:wrap;' }, [
						E('span', { 'class': 'nilia-cp-pill is-accent' }, tr('Cell Lock Active', 'قفل دکل فعال')),
						ltr(activeLock),
						band ? E('span', { 'class': 'nilia-cp-rf-lbl' }, ltr('Band ' + band)) : ''
					]),
					E('div', { 'class': 'nilia-cp-btn-row' }, [
						E('a', { 'class': 'cbi-button cbi-button-neutral nilia-rf-act-btn', 'href': L.url('admin', 'status', 'rf') }, tr('RF Advisor', 'مشاور آنتن')),
						E('button', {
							'type': 'button',
							'class': 'cbi-button cbi-button-action nilia-rf-act-btn',
							'click': function(ev) {
								var b = ev.currentTarget; b.disabled = true;
								fs.exec('/usr/bin/x28-rflog', ['--unlock']).then(function() {
									self._toast(tr('Cell lock removed.', 'قفل دکل برداشته شد.'), 'info');
									self._fetchAll().then(L.bind(self._update, self));
								});
							}
						}, tr('Unlock', 'باز کردن قفل'))
					])
				]));
			}
			if (quota && quota.enabled && quota.show_overview) {
				var capGb = Number(quota.cap_gb || 0);
				var qPct = capGb > 0 ? Math.min(100, Math.max(0, Number(quota.used_pct || 0))) : 0;
				var qTone = capGb <= 0 ? 'is-good' : (quota.level === 'crit' ? 'is-bad' : (quota.level === 'warn' ? 'is-warn' : 'is-good'));
				ribbons.push(E('div', { 'class': 'nilia-cp-ribbon' }, [
					E('div', { 'style': 'display:flex;align-items:center;gap:10px;flex-wrap:wrap;' }, [
						E('strong', {}, tr('SIM Quota', 'حجم سیم‌کارت')),
						ltr(capGb > 0 ? (Number(quota.used_gb || 0).toFixed(2) + ' / ' + capGb + ' GB') : (Number(quota.used_gb || 0).toFixed(2) + ' GB')),
						E('span', { 'class': 'nilia-cp-pill ' + qTone }, capGb > 0 ? ltr(qPct.toFixed(1) + '%') : tr('Unlimited', 'نامحدود'))
					]),
					E('a', { 'class': 'nilia-cp-link', 'href': L.url('admin', 'status', 'quota') }, tr('Manage Quota', 'مدیریت حجم'))
				]));
			}
			dom.content(r.ribbonHost, ribbons);
			r.ribbonHost.style.display = ribbons.length ? 'flex' : 'none';
		}

		// ── 4. Update Bento Col 1: Thermal Telemetry (5px bars) ────
		var byName = {};
		var validSensors = [];
		for (var si = 0; si < sensors.length; si++) {
			var s = sensors[si];
			if (!s || typeof s.temp !== 'number' || s.temp <= -50000 || s.temp >= 150000) continue;
			validSensors.push(s);
			if (s.name) byName[s.name] = s;
		}
		var spec = [
			[tr('SoC Peak', 'اوج دمای تراشه'), ['soc_max']],
			[tr('CPU Cluster', 'پردازنده مرکزی'), ['cpu_little0', 'cpu_little1', 'cpu_little2', 'cpu_little3', 'cpu_big0']],
			[tr('5G NR Baseband', 'مودم 5G NR'), ['md_5g']],
			[tr('4G LTE Baseband', 'مودم 4G LTE'), ['md_4g']],
			[tr('RF Power Amp', 'تقویت‌کننده رادیویی'), ['nrpa_ntc', 'ltepa_ntc', 'rf_ntc']],
			[tr('PMIC & Memory', 'مدیریت توان و حافظه'), ['pmic', 'dramc', 'soc_dram_ntc']]
		];
		var thermRows = [];
		var maxTemp = 0;
		for (var gi = 0; gi < spec.length; gi++) {
			var hit = pickSensorGroup(byName, spec[gi][1]);
			if (!hit) continue;
			var tc = hit.temp / 1000;
			if (tc > maxTemp) maxTemp = tc;
			var tCls = tc >= 78 ? 'is-hot' : (tc >= 68 ? 'is-warm' : (gi < 2 ? 'is-accent' : ''));
			var vCls = tc >= 78 ? 'is-hot' : (tc >= 68 ? 'is-warm' : '');
			thermRows.push(E('div', { 'class': 'nilia-cp-therm-item' }, [
				E('div', { 'class': 'nilia-cp-therm-top' }, [
					E('span', { 'class': 'nilia-cp-therm-lbl' }, spec[gi][0]),
					E('span', { 'class': 'nilia-cp-therm-val ' + vCls, 'dir': 'ltr' }, tc.toFixed(1) + ' °C')
				]),
				E('div', { 'class': 'nilia-cp-thin-track' }, [
					E('div', { 'class': 'nilia-cp-thin-fill ' + tCls, 'style': 'width:' + Math.max(4, Math.min(100, tc)).toFixed(1) + '%;' })
				])
			]));
		}
		if (!thermRows.length) {
			thermRows.push(E('div', { 'class': 'nilia-cp-rf-lbl' }, tr('No thermal sensors reported.', 'حسگر دمایی گزارش نشد.')));
		}
		if (r.thermPill) {
			var thState = maxTemp >= 78 ? 'bad' : (maxTemp >= 68 ? 'warn' : 'good');
			r.thermPill.className = 'nilia-cp-pill is-' + thState;
			r.thermPill.textContent = maxTemp >= 78 ? tr('Hot', 'داغ') : (maxTemp >= 68 ? tr('Warm', 'گرم') : tr('Cool', 'خنک'));
		}
		if (r.thermList) dom.content(r.thermList, thermRows);

		// ── 5. Update Bento Col 2A: System Resources (CPU/RAM/Flash)
		var loads = Array.isArray(sysinfo.load) ? sysinfo.load.map(function(v) { return v / 65535; }) : [0, 0, 0];
		var load1 = loads[0] || 0;
		var cpuCores = (cpuStat && cpuStat.cores) || 4;
		var hasRealCpu = !!(cpuStat && typeof cpuStat.percent === 'number');
		var cpuPct = hasRealCpu ? Math.max(0, Math.min(100, Math.round(cpuStat.percent))) : Math.min(100, Math.round((load1 / cpuCores) * 100));
		var cpuState = hasRealCpu
			? (cpuPct >= 85 ? 'bad' : (cpuPct >= 65 ? 'warn' : 'good'))
			: (load1 >= 8.8 ? 'bad' : (load1 >= 6.8 ? 'warn' : 'good'));
		var mem = sysinfo.memory || {};
		var memTotMib = Math.round((mem.total || 0) / 1048576);
		var memAvailMib = Math.round((mem.available || mem.free || 0) / 1048576);
		var memAvailPct = memTotMib > 0 ? Math.round((memAvailMib / memTotMib) * 100) : 0;

		var rootMnt = null;
		for (var mti = 0; mti < mounts.length; mti++) {
			if (mounts[mti].mount === '/overlay') { rootMnt = mounts[mti]; break; }
			if (mounts[mti].mount === '/' && !rootMnt) rootMnt = mounts[mti];
		}
		var flashTotMib = rootMnt ? Math.round((rootMnt.size || 0) / 1048576) : 0;
		var flashUsedMib = rootMnt ? Math.round(((rootMnt.size || 0) - (rootMnt.avail || rootMnt.free || 0)) / 1048576) : 0;
		var flashPct = flashTotMib > 0 ? Math.min(100, Math.round((flashUsedMib / flashTotMib) * 100)) : 0;

		if (r.resState) {
			r.resState.className = 'nilia-cp-pill is-' + cpuState;
			r.resState.textContent = cpuState === 'bad' ? tr('High', 'پربار') : (cpuState === 'warn' ? tr('Busy', 'متوسط') : tr('Normal', 'عادی'));
		}
		if (r.ringsHost) {
			var cpuColor = cpuState === 'bad' ? 'var(--proton-danger)' : (cpuState === 'warn' ? 'var(--proton-warning)' : 'var(--nilia-accent)');
			var memColor = memAvailPct < 15 ? 'var(--proton-danger)' : (memAvailPct < 25 ? 'var(--proton-warning)' : 'var(--proton-success)');
			var cpuTip = tr(
				'Live CPU utilization across ' + cpuCores + ' cores · Load avg: ' + loads.map(function(v) { return v.toFixed(2); }).join(' / '),
				'مصرف زنده پردازنده روی ' + faDigits(cpuCores) + ' هسته · میانگین بار: ' + loads.map(function(v) { return v.toFixed(2); }).join(' / ')
			);
			dom.content(r.ringsHost, [
				E('div', { 'class': 'nilia-cp-ring-tile', 'title': cpuTip }, [
					makeRing(cpuPct, cpuColor, 'CPU ' + cpuPct + '%'),
					E('div', { 'class': 'nilia-cp-ring-meta' }, [
						E('div', { 'class': 'nilia-cp-rf-lbl' }, tr('CPU Usage', 'مصرف پردازنده')),
						E('div', { 'class': 'nilia-cp-rf-val', 'dir': 'ltr' }, cpuPct + '% · ' + cpuCores + 'C')
					])
				]),
				E('div', { 'class': 'nilia-cp-ring-tile', 'title': memAvailMib + ' / ' + memTotMib + ' MiB' }, [
					makeRing(memAvailPct, memColor, 'RAM ' + memAvailPct + '%'),
					E('div', { 'class': 'nilia-cp-ring-meta' }, [
						E('div', { 'class': 'nilia-cp-rf-lbl' }, tr('RAM Free', 'رم آزاد')),
						E('div', { 'class': 'nilia-cp-rf-val', 'dir': 'ltr' }, memAvailMib + ' / ' + memTotMib + 'M')
					])
				])
			]);
		}
		if (r.flashVal) r.flashVal.textContent = flashTotMib > 0 ? (flashUsedMib + ' / ' + flashTotMib + ' MiB · ' + flashPct + '%') : '—';
		if (r.flashFill) {
			r.flashFill.style.width = flashPct + '%';
			r.flashFill.className = 'nilia-cp-thin-fill ' + (flashPct >= 85 ? 'is-hot' : (flashPct >= 70 ? 'is-warm' : 'is-accent'));
		}
		if (r.loadAvgVal) {
			r.loadAvgVal.textContent = loads.map(function(v) { return v.toFixed(2); }).join(' · ');
		}

		// ── 6. Update Bento Col 2B: Wi-Fi 6 Radios & Guest QR ─────
		if (r.wifiHost) {
			var radioCards = [];
			radios.sort(function(a, b) {
				var ba = (uci.get('wireless', a.getName(), 'band') || '');
				var bb = (uci.get('wireless', b.getName(), 'band') || '');
				return ba === '5g' ? -1 : (bb === '5g' ? 1 : 0);
			}).forEach(function(rad) {
				var rname = rad.getName();
				var bandRaw = (uci.get('wireless', rname, 'band') || '').toLowerCase();
				var is5 = (bandRaw === '5g' || /5g/i.test(rname));
				var rNets = wifiNets.filter(function(n) { return n.getWifiDeviceName() === rname && !isGuestWifiNet(n); });
				var mainNet = rNets[0] || wifiNets.filter(function(n) { return n.getWifiDeviceName() === rname; })[0];
				var ssid = mainNet ? (mainNet.getActiveSSID() || mainNet.getSSID() || '—') : '—';
				var ch = mainNet && mainNet.getChannel ? mainNet.getChannel() : null;
				var br = mainNet && mainNet.getBitRate ? mainNet.getBitRate() : null;
				var subStr = (ch ? ('Ch ' + ch) : tr('Off', 'خاموش')) + (br ? (' · ' + br + ' Mbps') : '');
				radioCards.push(E('div', { 'class': 'nilia-cp-radio-tile' }, [
					E('div', { 'class': 'nilia-cp-radio-band' + (is5 ? '' : ' is-2g'), 'dir': 'ltr' }, is5 ? 'Wi-Fi 6 · 5 GHz' : 'Wi-Fi 6 · 2.4 GHz'),
					E('div', { 'class': 'nilia-cp-radio-ssid', 'dir': 'ltr' }, ssid),
					E('div', { 'class': 'nilia-cp-radio-sub' }, subStr)
				]));
			});
			dom.content(r.wifiHost, radioCards);
		}
		if (r.guestHost) {
			if (guest && guest.enabled && guest.ssid) {
				var gSsid = guest.ssid;
				var gPass = guest.password || '';
				var qrBtn = E('button', {
					'type': 'button',
					'class': 'nilia-cp-qr-btn',
					'aria-label': tr('Enlarge Guest Wi-Fi QR Code', 'بزرگ‌نمایی QR وای‌فای مهمان'),
					'title': tr('Click to enlarge QR', 'برای بزرگ‌نمایی کلیک کنید'),
					'click': function() {
						var bigQr = gPass ? x28_qr.wifiSvg(gSsid, gPass, 'nilia-qr-svg') : null;
						if (bigQr) { bigQr.style.width = '210px'; bigQr.style.height = '210px'; }
						ui.showModal(tr('Guest Wi-Fi QR Code', 'کد QR وای‌فای مهمان'), [
							E('div', { 'data-nilia-no-i18n': '1', 'style': 'display:flex;flex-direction:column;align-items:center;gap:8px;padding:4px 0;' }, [
								bigQr || '',
								E('strong', { 'dir': 'ltr', 'style': 'font-size:15px;' }, gSsid),
								gPass ? E('code', { 'class': 'nilia-qr-pass', 'dir': 'ltr' }, gPass) : '',
								E('div', { 'class': 'nilia-cp-rf-lbl' }, tr('Scan with your phone camera to connect.', 'با دوربین گوشی اسکن کنید تا متصل شوید.'))
							]),
							E('div', { 'class': 'right' }, [
								E('button', { 'type': 'button', 'class': 'cbi-button cbi-button-neutral', 'click': ui.hideModal }, tr('Close', 'بستن'))
							])
						], 'nilia-qr-modal');
					}
				}, gPass ? [x28_qr.wifiSvg(gSsid, gPass, 'nilia-qr-svg')] : []);

				dom.content(r.guestHost, [
					E('div', { 'class': 'nilia-cp-guest-left' }, [
						gPass ? qrBtn : '',
						E('div', { 'style': 'min-width:0;' }, [
							E('div', { 'class': 'nilia-cp-rf-lbl' }, tr('Guest Wi-Fi', 'شبکه مهمان')),
							E('div', { 'class': 'nilia-cp-radio-ssid', 'dir': 'ltr' }, gSsid)
						])
					]),
					gPass ? E('button', {
						'type': 'button',
						'class': 'cbi-button cbi-button-neutral nilia-rf-act-btn',
						'click': function() {
							if (navigator.clipboard && navigator.clipboard.writeText) {
								navigator.clipboard.writeText(gPass).then(function() {
									self._toast(tr('Guest Wi-Fi password copied.', 'رمز وای‌فای مهمان کپی شد.'), 'info');
								}).catch(function() {});
							}
						}
					}, tr('Copy Password', 'کپی رمز')) : E('a', {
						'class': 'cbi-button cbi-button-neutral nilia-rf-act-btn',
						'href': L.url('admin', 'network', 'guestwifi')
					}, tr('Manage', 'تنظیمات'))
				]);
			} else {
				dom.content(r.guestHost, [
					E('span', { 'class': 'nilia-cp-rf-lbl' }, tr('Guest Wi-Fi is off', 'وای‌فای مهمان خاموش است')),
					E('a', { 'class': 'nilia-cp-link', 'href': L.url('admin', 'network', 'guestwifi') }, tr('Configure', 'راه‌اندازی'))
				]);
			}
		}

		// ── 7. Update Bento Col 3: 4-Port Switch & Active Clients ──
		if (r.clientsBadge) {
			r.clientsBadge.textContent = faDigits(totalClients) + ' ' + tr('online', 'متصل');
		}
		if (r.portsHost) {
			// Real ZLT X28 Pro RJ45 layout: eth1 (2.5G port) + switch0 ports 0, 1, 2 (3x 1G ports)
			var eth1 = netDevs['eth1'] || {};
			var eth1Up = !!(eth1.up && eth1.carrier !== false && eth1.speed && eth1.speed !== '0' && eth1.speed !== '-1');
			var eth1Spd = eth1Up ? (String(eth1.speed).indexOf('2500') === 0 ? '2.5G' : (String(eth1.speed).indexOf('1000') === 0 ? '1G' : String(eth1.speed))) : tr('Down', 'قطع');

			var portDefs = [{ name: '2.5G LAN', up: eth1Up, spd: eth1Spd }];
			for (var pi = 0; pi < 3; pi++) {
				var ps = swPorts[pi];
				var pUp = !!(ps && ps.link);
				var pSpd = pUp ? (ps.speed >= 1000 ? '1G' : (ps.speed + 'M')) : tr('Down', 'قطع');
				portDefs.push({ name: 'LAN ' + (pi + 1), up: pUp, spd: pSpd });
			}
			dom.content(r.portsHost, portDefs.map(function(p) {
				return E('div', { 'class': 'nilia-cp-port' + (p.up ? ' is-up' : '') }, [
					svgIcon('<rect x="3" y="4" width="18" height="14" rx="2"/><path d="M7 18v2M17 18v2M8 9v3M12 9v3M16 9v3"/>', 'nilia-cp-card-icon'),
					E('span', { 'class': 'nilia-cp-port-name', 'dir': 'ltr' }, p.name),
					E('span', { 'class': 'nilia-cp-port-spd' }, p.spd)
				]);
			}));
		}
		if (r.clientsList) {
			if (!clientList.length) {
				dom.content(r.clientsList, E('div', { 'class': 'nilia-cp-rf-lbl', 'style': 'padding:12px 0;text-align:center;' }, tr('No active clients detected.', 'هیچ دستگاه فعالی شناسایی نشد.')));
			} else {
				var shown = clientList.slice(0, 5);
				var nodes = shown.map(function(c) {
					var nameAttrs = { 'class': 'nilia-cp-client-name' };
					if (!c.localizedName) nameAttrs.dir = 'ltr';
					var subAttrs = { 'class': 'nilia-cp-client-sub' };
					if (c.subLtr) subAttrs.dir = 'ltr';
					return E('div', { 'class': 'nilia-cp-client-row' }, [
						E('div', { 'style': 'min-width:0;' }, [
							E('div', nameAttrs, c.name),
							E('div', subAttrs, c.sub)
						]),
						E('div', { 'class': 'nilia-cp-client-stat' }, [
							E('div', { 'class': 'nilia-cp-rf-val', 'dir': 'ltr' }, c.topStat),
							c.subStat ? E('div', { 'class': 'nilia-cp-client-sub nilia-cp-mono', 'dir': 'ltr' }, c.subStat) : ''
						])
					]);
				});
				if (clientList.length > 5) {
					nodes.push(E('div', { 'style': 'padding-top:8px;border-top:1px solid var(--nilia-border-subtle);text-align:center;' }, [
						E('a', { 'class': 'nilia-cp-link', 'href': L.url('admin', 'services', 'nlbw') },
							tr('View all ' + clientList.length + ' clients', 'مشاهده همه ' + faDigits(clientList.length) + ' دستگاه'))
					]));
				}
				dom.content(r.clientsList, nodes);
			}
		}

		// ── 8. Update Collapsible Device Info Footer ───────────────
		var modelStr = board.model || 'ZLT X28 PRO 5G CPE';
		var fwStr = (board.release && board.release.description) ? board.release.description : 'OpenWrt';
		var sysUp = fmtUptime(sysinfo.uptime || 0);
		if (r.devSummary) {
			dom.content(r.devSummary, [
				E('strong', { 'style': 'color:var(--nilia-fg);' }, tr('Device Info', 'مشخصات دستگاه')),
				E('span', { 'class': 'nilia-cp-mono', 'dir': 'ltr' }, modelStr + ' · ' + fwStr + ' · ' + sysUp)
			]);
		}
		if (r.devGrid) {
			var specs = [
				[tr('Hostname', 'نام میزبان'), board.hostname || 'MaloosX28'],
				[tr('Model', 'مدل دستگاه'), modelStr],
				[tr('Architecture', 'معماری پردازنده'), board.system || 'ARMv8'],
				[tr('Target Platform', 'پلتفرم هدف'), (board.release && board.release.target) || 'armsr/armv8'],
				[tr('Firmware Version', 'نسخه سیستم‌عامل'), fwStr],
				[tr('Kernel Version', 'نسخه کرنل'), board.kernel || '—'],
				[tr('System Uptime', 'مدت روشن بودن'), sysUp],
				[tr('Load Average (1/5/15m)', 'میانگین بار (۱/۵/۱۵ دقیقه)'), loads.map(function(v) { return v.toFixed(2); }).join(' · ')]
			];
			dom.content(r.devGrid, specs.map(function(sp) {
				return E('div', {}, [
					E('div', { 'class': 'nilia-cp-spec-lbl' }, sp[0]),
					E('div', { 'class': 'nilia-cp-spec-val nilia-cp-mono' }, sp[1])
				]);
			}));
		}
	},

	render: function(initialData) {
		var self = this;
		var r = this._refs = {};

		// Hero Left refs
		r.wanDot    = E('span', { 'class': 'nilia-cp-dot' });
		r.ratPill   = E('a', { 'class': 'nilia-cp-pill is-good', 'href': L.url('admin', 'status', 'rf'), 'style': 'text-decoration:none;' }, '4G / 5G');
		r.wanMeta   = E('div', { 'class': 'nilia-cp-meta-row' });
		r.dlVal     = E('div', { 'class': 'nilia-cp-rate-dl' }, '0.00');
		r.ulVal     = E('div', { 'class': 'nilia-cp-rate-ul' }, '0.00');
		r.totVal    = E('div', { 'class': 'nilia-cp-rate-tot' });
		r.sparkHost = E('div', {});
		r.rfStrip   = E('a', {
			'class': 'nilia-cp-rf-strip nilia-cp-rf-link',
			'href': L.url('admin', 'status', 'rf'),
			'title': tr('Open Signal & RF Advisor', 'مشاهده سیگنال و مشاور آنتن')
		});

		var heroWan = E('section', { 'class': 'nilia-cp-card', 'aria-label': tr('Cellular Internet', 'اینترنت و سیگنال موبایل') }, [
			E('div', { 'class': 'nilia-cp-card-hdr' }, [
				E('div', { 'class': 'nilia-cp-card-title-wrap' }, [
					r.wanDot,
					E('h1', { 'class': 'nilia-cp-hero-title' }, tr('Cellular Internet', 'اینترنت و سیگنال موبایل')),
					r.ratPill
				]),
				r.wanMeta
			]),
			E('div', { 'class': 'nilia-cp-spark-box' }, [
				E('div', { 'class': 'nilia-cp-rates' }, [
					E('div', {}, [
						E('div', { 'class': 'nilia-cp-rate-lbl' }, tr('Download', 'دانلود زنده')),
						r.dlVal
					]),
					E('div', {}, [
						E('div', { 'class': 'nilia-cp-rate-lbl' }, tr('Upload', 'آپلود زنده')),
						r.ulVal,
						r.totVal
					])
				]),
				r.sparkHost
			]),
			r.rfStrip
		]);

		// Hero Right refs (VPN & Routing)
		r.vpnSub       = E('div', { 'class': 'nilia-cp-vpn-sub' }, 'PassWall 2');
		r.vpnPill      = E('span', { 'class': 'nilia-cp-pill' }, '—');
		r.vpnNode      = E('span', { 'class': 'nilia-cp-vpn-node-chip', 'dir': 'ltr' }, '—');
		r.vpnShuntPill = E('span', { 'class': 'nilia-cp-pill is-good' }, tr('Iran Direct', 'ایران مستقیم'));
		r.vpnStats     = E('div', { 'class': 'nilia-cp-vpn-stats' });
		r.vpnRouted    = E('span', { 'class': 'nilia-cp-vpn-sub' }, '');

		var flushBtn = E('button', {
			'type': 'button',
			'class': 'cbi-button cbi-button-neutral nilia-rf-act-btn',
			'click': function(ev) {
				var b = ev.currentTarget;
				var orig = b.textContent;
				b.disabled = true;
				b.textContent = tr('Flushing…', 'در حال پاکسازی…');
				fs.exec('/usr/bin/x28-wg-shunt', ['flush-dns']).then(function() {
					self._toast(tr('DNS cache flushed.', 'کش DNS مودم پاکسازی شد.'), 'info');
				}).catch(function(err) {
					self._toast(String(err.message || err), 'danger');
				}).finally(function() {
					b.disabled = false;
					b.textContent = orig;
				});
			}
		}, tr('Flush DNS', 'پاکسازی DNS'));

		var heroVpn = E('section', { 'class': 'nilia-cp-card', 'aria-label': tr('VPN and Routing', 'وی‌پی‌ان و مسیریابی') }, [
			E('div', { 'class': 'nilia-cp-card-hdr' }, [
				E('div', { 'class': 'nilia-cp-card-title-wrap' }, [
					E('span', { 'class': 'nilia-cp-vpn-icon-badge' }, [
						svgIcon('<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>', 'nilia-cp-card-icon')
					]),
					E('div', {}, [
						E('h2', { 'class': 'nilia-cp-card-title' }, tr('VPN & Routing', 'وی‌پی‌ان و مسیریابی')),
						r.vpnSub
					])
				]),
				r.vpnPill
			]),
			E('div', { 'class': 'nilia-cp-vpn-box' }, [
				E('div', { 'class': 'nilia-cp-card-hdr' }, [
					E('span', { 'class': 'nilia-cp-rf-lbl' }, tr('Active Exit Node', 'سرور خروجی فعال')),
					r.vpnRouted
				]),
				E('div', { 'class': 'nilia-cp-vpn-node-row' }, [
					r.vpnNode,
					r.vpnShuntPill
				])
			]),
			r.vpnStats,
			E('div', { 'class': 'nilia-cp-vpn-footer' }, [
				E('div', { 'class': 'nilia-cp-btn-row' }, [
					flushBtn,
					E('a', { 'class': 'cbi-button cbi-button-neutral nilia-rf-act-btn', 'href': L.url('admin', 'services', 'proxy-stability') }, tr('Stability Test', 'تست پایداری'))
				]),
				E('a', { 'class': 'cbi-button cbi-button-apply nilia-rf-act-btn', 'href': L.url('admin', 'services', 'passwall2') }, 'PassWall 2')
			])
		]);

		// Optional ribbon
		r.ribbonHost = E('div', { 'style': 'display:none;flex-direction:column;gap:10px;' });

		// Bento Col 1: Temperature
		r.thermPill = E('span', { 'class': 'nilia-cp-pill is-good' }, '—');
		r.thermList = E('div', { 'class': 'nilia-cp-therm-list' });
		var cardThermal = E('article', { 'class': 'nilia-cp-card' }, [
			E('div', { 'class': 'nilia-cp-card-hdr' }, [
				E('div', { 'class': 'nilia-cp-card-title-wrap' }, [
					svgIcon('<path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z"/>', 'nilia-cp-card-icon'),
					E('h2', { 'class': 'nilia-cp-card-title' }, tr('Temperature', 'دما'))
				]),
				r.thermPill
			]),
			r.thermList
		]);

		// Bento Row 2B: System Resources
		r.resState   = E('span', { 'class': 'nilia-cp-pill is-good' }, '—');
		r.ringsHost  = E('div', { 'class': 'nilia-cp-rings' });
		r.flashVal   = E('span', { 'class': 'nilia-cp-therm-val', 'dir': 'ltr' }, '—');
		r.flashFill  = E('div', { 'class': 'nilia-cp-thin-fill is-accent', 'style': 'width:0%;' });
		r.loadAvgVal = E('span', { 'class': 'nilia-cp-therm-val', 'dir': 'ltr' }, '—');
		var cardResources = E('article', { 'class': 'nilia-cp-card' }, [
			E('div', { 'class': 'nilia-cp-card-hdr' }, [
				E('div', { 'class': 'nilia-cp-card-title-wrap' }, [
					svgIcon('<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3"/>', 'nilia-cp-card-icon'),
					E('h2', { 'class': 'nilia-cp-card-title' }, tr('System Resources', 'منابع سیستم'))
				]),
				r.resState
			]),
			r.ringsHost,
			E('div', { 'class': 'nilia-cp-flash-row' }, [
				E('div', { 'class': 'nilia-cp-therm-top' }, [
					E('span', { 'class': 'nilia-cp-therm-lbl' }, tr('Flash Storage', 'حافظه داخلی')),
					r.flashVal
				]),
				E('div', { 'class': 'nilia-cp-thin-track' }, [r.flashFill])
			]),
			E('div', { 'class': 'nilia-cp-load-footer' }, [
				E('span', { 'class': 'nilia-cp-therm-lbl' }, tr('Load Average (1 / 5 / 15m)', 'میانگین بار (۱ / ۵ / ۱۵ دقیقه)')),
				r.loadAvgVal
			])
		]);

		// Bento Col 2B: Wi-Fi 6
		r.wifiHost  = E('div', { 'class': 'nilia-cp-wifi-grid' });
		r.guestHost = E('div', { 'class': 'nilia-cp-guest-row' });
		var cardWifi = E('article', { 'class': 'nilia-cp-card' }, [
			E('div', { 'class': 'nilia-cp-card-hdr' }, [
				E('div', { 'class': 'nilia-cp-card-title-wrap' }, [
					svgIcon('<path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><circle cx="12" cy="20" r="1"/>', 'nilia-cp-card-icon'),
					E('h2', { 'class': 'nilia-cp-card-title' }, tr('Wi-Fi 6', 'وای‌فای ۶'))
				]),
				E('div', { 'class': 'nilia-cp-hdr-links' }, [
					E('a', { 'class': 'nilia-cp-link', 'href': L.url('admin', 'status', 'lan-speed') }, tr('Speed Test', 'تست سرعت')),
					E('a', { 'class': 'nilia-cp-link', 'href': L.url('admin', 'network', 'wireless') }, tr('Manage', 'تنظیمات'))
				])
			]),
			r.wifiHost,
			r.guestHost
		]);

		// Bento Col 3: LAN & Clients
		r.clientsBadge = E('span', { 'class': 'nilia-cp-pill' }, '0');
		r.portsHost    = E('div', { 'class': 'nilia-cp-ports' });
		r.clientsList  = E('div', { 'class': 'nilia-cp-clients' });
		var cardClients = E('article', { 'class': 'nilia-cp-card nilia-cp-col-clients' }, [
			E('div', { 'class': 'nilia-cp-card-hdr' }, [
				E('div', { 'class': 'nilia-cp-card-title-wrap' }, [
					svgIcon('<rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/>', 'nilia-cp-card-icon'),
					E('h2', { 'class': 'nilia-cp-card-title' }, tr('LAN & Clients', 'پورت‌ها و دستگاه‌ها'))
				]),
				r.clientsBadge
			]),
			r.portsHost,
			r.clientsList
		]);

		// Bottom Collapsible Device Info
		r.devSummary = E('div', { 'style': 'display:flex;align-items:center;gap:12px;flex-wrap:wrap;min-width:0;' });
		r.devGrid    = E('div', { 'class': 'nilia-cp-devinfo-grid' });
		var devDetails = E('details', { 'class': 'nilia-cp-devinfo' }, [
			E('summary', {}, [
				r.devSummary,
				svgIcon('<polyline points="6 9 12 15 18 9"/>', 'nilia-cp-card-icon nilia-cp-devinfo-chev')
			]),
			r.devGrid
		]);

		var cockpit = E('div', { 'class': 'nilia-cockpit', 'data-nilia-no-i18n': '1' }, [
			E('div', { 'class': 'nilia-cp-hero' }, [heroWan, heroVpn]),
			r.ribbonHost,
			E('div', { 'class': 'nilia-cp-bento' }, [
				cardThermal,
				cardResources,
				cardWifi,
				cardClients
			]),
			devDetails
		]);

		this._update(initialData);

		poll.add(L.bind(function() {
			return this._fetchAll().then(L.bind(this._update, this));
		}, this), 3);

		return cockpit;
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
