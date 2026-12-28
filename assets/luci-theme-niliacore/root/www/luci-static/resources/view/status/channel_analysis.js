'use strict';
'require view';
'require poll';
'require request';
'require network';
'require uci';
'require ui';
'require rpc';
'require tools.prng as random';

var callFrequencyList = rpc.declare({
	object: 'iwinfo',
	method: 'freqlist',
	params: ['device'],
	expect: { results: [] }
});

var callInfo = rpc.declare({
	object: 'iwinfo',
	method: 'info',
	params: ['device'],
	expect: {}
});

var callScan = rpc.declare({
	object: 'iwinfo',
	method: 'scan',
	params: ['device'],
	nobatch: true,
	expect: { results: [] }
});

var FALLBACK_IFNAME = {
	radio_2g: 'ra0',
	radio_5g: 'rai0'
};

var ICON_BASE = '/luci-static/niliacore/icons/';
var ICON_VER = '';

function isLightMode() {
	return document.documentElement.getAttribute('data-theme') === 'light';
}

function localRouterColor() {
	return isLightMode() ? '#925100' : '#ffd16b';
}

function deriveCenterChan(ch, htmode) {
	if (!ch) return ch;
	var m = String(htmode || '').toUpperCase();
	if (m.indexOf('160') !== -1) {
		if (ch >= 36 && ch <= 64) return 50;
		if (ch >= 100 && ch <= 128) return 114;
	}
	if (m.indexOf('80') !== -1) {
		if (ch >= 36 && ch <= 48) return 42;
		if (ch >= 52 && ch <= 64) return 58;
		if (ch >= 100 && ch <= 112) return 106;
		if (ch >= 116 && ch <= 128) return 122;
		if (ch >= 132 && ch <= 144) return 138;
		if (ch >= 149 && ch <= 161) return 155;
	}
	if (m.indexOf('40') !== -1 && ch <= 14) {
		return ch <= 7 ? ch + 2 : ch - 2;
	}
	return ch;
}

function widthFromHtmode(htmode) {
	var m = String(htmode || '').match(/(\d+)/);
	return m ? parseInt(m[1], 10) : 20;
}

return view.extend({
	render_signal_badge: function(signalPercent, signalValue) {
		var icon;
		if (signalPercent < 0)
			icon = ICON_BASE + 'proton-signal-none.svg' + ICON_VER;
		else if (signalPercent === 0)
			icon = ICON_BASE + 'proton-signal-000-000.svg' + ICON_VER;
		else if (signalPercent < 25)
			icon = ICON_BASE + 'proton-signal-000-025.svg' + ICON_VER;
		else if (signalPercent < 50)
			icon = ICON_BASE + 'proton-signal-025-050.svg' + ICON_VER;
		else if (signalPercent < 75)
			icon = ICON_BASE + 'proton-signal-050-075.svg' + ICON_VER;
		else
			icon = ICON_BASE + 'proton-signal-075-100.svg' + ICON_VER;

		var value = '%d\xa0%s'.format(signalValue, _('dBm'));
		var title = '%s: %d %s'.format(_('Signal'), signalValue, _('dBm'));
		return E('div', { 'class': 'ifacebadge', 'title': title, 'data-signal': signalValue }, [
			E('img', { 'src': icon, 'style': 'width:16px;height:16px;margin-right:6px' }),
			value
		]);
	},

	add_wifi_to_graph: function(chan_analysis, res, scanCache, channels, channel_width) {
		var offset_tbl = chan_analysis.offset_tbl;
		var height = (chan_analysis.graph.offsetHeight || 360) - 2;
		var step = chan_analysis.col_width;
		if (!step || !height) return;

		var sig = Math.max(-100, Math.min(-15, Number(res.signal) || -85));
		var height_diff = Math.max(40, Math.min(height - 8, Math.round(height * ((sig + 15) / -85))));

		if (res._isLocal) {
			scanCache[res.bssid].color = localRouterColor();
		} else if (scanCache[res.bssid].color == null) {
			scanCache[res.bssid].color = random.derive_color(res.bssid);
		}
		if (scanCache[res.bssid].graph == null)
			scanCache[res.bssid].graph = [];

		var color = scanCache[res.bssid].color;

		channels.forEach(function(channel, idx) {
			var chan_offset = offset_tbl[channel];
			if (chan_offset == null) chan_offset = offset_tbl[res.channel];
			if (chan_offset == null) return;

			if (scanCache[res.bssid].graph[idx] == null) {
				var group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
				var line = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
				var text = document.createElementNS('http://www.w3.org/2000/svg', 'text');

				text.appendChild(document.createTextNode(res.ssid || res.bssid));
				group.appendChild(line);
				group.appendChild(text);
				chan_analysis.graph.firstElementChild.appendChild(group);
				scanCache[res.bssid].graph[idx] = { group: group, line: line, text: text, isLocal: !!res._isLocal };
			}

			var node = scanCache[res.bssid].graph[idx];
			node.line.setAttribute('style', 'fill:' + color + (res._isLocal ? (isLightMode() ? '26' : '38') : '2b') + ';stroke:' + color + ';stroke-width:' + (res._isLocal ? '2' : '1.25'));
			node.text.setAttribute('style', 'fill:' + color + ';font-size:11px;font-weight:' + (res._isLocal ? '700' : '500') + ';font-family:var(--nilia-font-sans,sans-serif)');

			var halfW = Math.max(1, channel_width);
			var points = [
				(chan_offset - (step * halfW)) + ',' + height,
				(chan_offset - (step * Math.max(0.5, halfW - 1))) + ',' + height_diff,
				(chan_offset + (step * Math.max(0.5, halfW - 1))) + ',' + height_diff,
				(chan_offset + (step * halfW)) + ',' + height
			].join(' ');

			var labelOffset = offset_tbl[res.channel] != null ? offset_tbl[res.channel] : chan_offset;
			node.text.setAttribute('x', Math.max(8, labelOffset - step));
			node.text.setAttribute('y', Math.max(36, height_diff - 6));
			node.line.setAttribute('points', points);
			node.group.style.opacity = res.stale ? '0.45' : '1';
		});
	},

	recolorLocalGraphs: function() {
		var col = localRouterColor();
		var fillHex = col + (isLightMode() ? '26' : '38');
		for (var key in this.radios) {
			var cache = this.radios[key].scanCache;
			for (var bssid in cache) {
				if (!cache[bssid] || !cache[bssid].graph) continue;
				for (var i = 0; i < cache[bssid].graph.length; i++) {
					var g = cache[bssid].graph[i];
					if (g && g.isLocal) {
						cache[bssid].color = col;
						g.line.setAttribute('style', 'fill:' + fillHex + ';stroke:' + col + ';stroke-width:2');
						g.text.setAttribute('style', 'fill:' + col + ';font-size:11px;font-weight:700;font-family:var(--nilia-font-sans,sans-serif)');
					}
				}
			}
		}
	},

	create_channel_graph: function(chan_analysis, freq_tbl, freq) {
		var is5GHz = (freq === '5GHz');
		var columns = is5GHz ? (freq_tbl.length * 4) : (freq_tbl.length + 3);
		var chan_graph = chan_analysis.graph;
		var G = chan_graph.firstElementChild;
		var width = chan_graph.offsetWidth || 960;
		var step = (width - 2) / Math.max(columns, 1);
		var curr_offset = step;

		function createGraphHLine(graph, pos, w, dash) {
			var elem = document.createElementNS('http://www.w3.org/2000/svg', 'line');
			elem.setAttribute('x1', pos);
			elem.setAttribute('y1', 0);
			elem.setAttribute('x2', pos);
			elem.setAttribute('y2', '100%');
			elem.setAttribute('style', 'stroke:currentColor;opacity:0.14;stroke-width:' + w + (dash ? ';stroke-dasharray:' + dash : ''));
			graph.appendChild(elem);
		}

		function createGraphText(graph, pos, text) {
			var elem = document.createElementNS('http://www.w3.org/2000/svg', 'text');
			elem.setAttribute('y', 16);
			elem.setAttribute('style', 'fill:currentColor;opacity:0.75;font-size:11px;font-family:var(--nilia-font-mono,monospace)');
			elem.setAttribute('x', pos + 4);
			elem.appendChild(document.createTextNode(String(text)));
			graph.appendChild(elem);
		}

		chan_analysis.col_width = step;
		createGraphHLine(G, curr_offset, 0.7, '2,4');

		for (var i = 0; i < freq_tbl.length; i++) {
			var channel = freq_tbl[i];
			chan_analysis.offset_tbl[channel] = curr_offset + step;
			if (is5GHz) {
				createGraphHLine(G, curr_offset + step, 0.7, '3,4');
				createGraphText(G, curr_offset - (channel < 100 ? step / 2 : step), channel);
			} else {
				createGraphHLine(G, curr_offset + step, 0.7, 0);
				createGraphText(G, curr_offset + step, channel);
			}
			curr_offset += step;
			if (is5GHz && freq_tbl[i + 1] != null) {
				var channel_diff = freq_tbl[i + 1] - channel;
				for (var j = 1; j < channel_diff && j < 6; j++) {
					chan_analysis.offset_tbl[channel + j] = curr_offset + step;
					curr_offset += step;
				}
			}
		}

		if (chan_analysis.tab && !chan_analysis.tab._niliaBound) {
			chan_analysis.tab._niliaBound = true;
			chan_analysis.tab.addEventListener('cbi-tab-active', L.bind(function(ev) {
				this.active_tab = ev.detail.tab;
				var activeRadio = this.radios[this.active_tab];
				if (activeRadio && !activeRadio.graph.col_width && activeRadio.graph.graph.offsetWidth > 0) {
					this.create_channel_graph(activeRadio.graph, activeRadio.freqList, activeRadio.band);
				}
				this.handleScanRefresh();
			}, this));
		}
	},

	setRefreshBusy: function(busy) {
		if (!this._refreshBtn) return;
		this._refreshBtn.disabled = !!busy;
		this._refreshBtn.classList.remove('spinning');
		this._refreshBtn.classList.toggle('is-scanning', !!busy);
		this._refreshBtn.setAttribute('aria-busy', busy ? 'true' : 'false');
	},

	handleScanRefresh: function() {
		if (!this.active_tab || !this.radios || !this.radios[this.active_tab])
			return Promise.resolve();
		if (this._scanInFlight)
			return Promise.resolve();

		this._scanInFlight = true;
		this.setRefreshBusy(true);

		var radio = this.radios[this.active_tab];
		var ifname = radio.ifname;
		var uciHt = uci.get('wireless', radio.uciName, 'htmode') || '';

		var scanPromise = (radio.dev && typeof radio.dev.getScanList === 'function')
			? radio.dev.getScanList().then(function(list) {
				if (Array.isArray(list) && list.length > 0) return list;
				return callScan(ifname).catch(function() { return []; });
			}, function() {
				return callScan(ifname).catch(function() { return []; });
			})
			: callScan(ifname).catch(function() { return []; });

		return Promise.all([
			scanPromise,
			callInfo(ifname).catch(function() { return {}; })
		]).then(L.bind(function(data) {
			var results = Array.isArray(data[0]) ? data[0].slice() : [];
			var local_wifi = data[1] || {};
			var table = radio.table;
			var chan_analysis = radio.graph;
			var scanCache = radio.scanCache;
			var rows = [];

			if (!chan_analysis.col_width && chan_analysis.graph.offsetWidth > 0) {
				this.create_channel_graph(chan_analysis, radio.freqList, radio.band);
			}

			for (var i = 0; i < results.length; i++) {
				var r = results[i];
				if (!r || !r.bssid) continue;
				if (scanCache[r.bssid] == null) scanCache[r.bssid] = {};
				scanCache[r.bssid].data = r;
				scanCache[r.bssid].data.stale = false;
			}

			if (local_wifi.bssid && local_wifi.channel && chan_analysis.offset_tbl[local_wifi.channel] != null) {
				if (scanCache[local_wifi.bssid] == null) scanCache[local_wifi.bssid] = {};
				scanCache[local_wifi.bssid].data = local_wifi;
				var effHt = uciHt || local_wifi.htmode || 'HT20';
				var widthMhz = widthFromHtmode(effHt);
				var center1 = local_wifi.center_chan1 || deriveCenterChan(local_wifi.channel, effHt);
				var center_channels = [center1];
				var chan_width = Math.max(2, widthMhz / 10);
				if (local_wifi.center_chan2) {
					center_channels.push(local_wifi.center_chan2);
					chan_width = 8;
				}
				var localCopy = Object.assign({}, local_wifi, {
					signal: -20,
					ssid: (local_wifi.ssid || 'Local AP') + ' (This Router)',
					_isLocal: true
				});
				this.add_wifi_to_graph(chan_analysis, localCopy, scanCache, center_channels, chan_width);
				rows.push([
					this.render_signal_badge(100, localCopy.signal),
					[E('span', { 'style': 'color:' + scanCache[local_wifi.bssid].color + ';margin-right:6px' }, '●'), E('strong', {}, localCopy.ssid)],
					'%d'.format(local_wifi.channel),
					'%d MHz (%s)'.format(widthMhz, effHt),
					'%h'.format(local_wifi.mode || 'Master'),
					E('code', {}, '%h'.format(local_wifi.bssid))
				]);
			}

			for (var k in scanCache) {
				if (k !== local_wifi.bssid && scanCache[k].data && scanCache[k].data.stale)
					results.push(scanCache[k].data);
			}

			results.sort(function(a, b) {
				if (a.channel !== b.channel) return (a.channel || 0) - (b.channel || 0);
				if ((b.signal || -100) !== (a.signal || -100)) return (b.signal || -100) - (a.signal || -100);
				return String(a.ssid || '').localeCompare(String(b.ssid || ''));
			});

			for (var j = 0; j < results.length; j++) {
				var res = results[j];
				if (!res || !res.bssid || chan_analysis.offset_tbl[res.channel] == null)
					continue;
				var qv = res.quality || 0;
				var qm = res.quality_max || 0;
				var q = (qv > 0 && qm > 0) ? Math.floor((100 / qm) * qv) : Math.max(0, Math.min(100, (res.signal + 100) * 2));
				var s = res.stale ? 'opacity:0.5' : '';
				var cChans = [res.channel];
				var cWidth = 2;
				var cwText = '20 MHz';

				if (res.ht_operation != null && res.ht_operation.channel_width == 2040) {
					if (res.ht_operation.secondary_channel_offset === 'below') {
						cwText = '40 MHz'; cWidth = 4; cChans[0] -= 2;
					} else if (res.ht_operation.secondary_channel_offset === 'above') {
						cwText = '40 MHz'; cWidth = 4; cChans[0] += 2;
					}
				}
				if (res.vht_operation != null) {
					if (res.vht_operation.center_freq_1) cChans[0] = res.vht_operation.center_freq_1;
					if (res.vht_operation.channel_width == 80) { cWidth = 8; cwText = '80 MHz'; }
					else if (res.vht_operation.channel_width == 8080) { cWidth = 8; cwText = '80+80 MHz'; if (res.vht_operation.center_freq_2) cChans.push(res.vht_operation.center_freq_2); }
					else if (res.vht_operation.channel_width == 160) { cWidth = 16; cwText = '160 MHz'; }
				}

				this.add_wifi_to_graph(chan_analysis, res, scanCache, cChans, cWidth);
				rows.push([
					E('span', { 'style': s }, this.render_signal_badge(q, res.signal)),
					E('span', { 'style': s }, [
						E('span', { 'style': 'color:' + scanCache[res.bssid].color + ';margin-right:6px' }, '●'),
						res.ssid ? '%h'.format(res.ssid) : E('em', {}, _('hidden'))
					]),
					E('span', { 'style': s }, '%d'.format(res.channel)),
					E('span', { 'style': s }, '%h'.format(cwText)),
					E('span', { 'style': s }, '%h'.format(res.mode || 'Master')),
					E('code', { 'style': s }, '%h'.format(res.bssid))
				]);
				scanCache[res.bssid].data.stale = true;
			}

			cbi_update_table(table, rows, E('em', {}, _('No neighboring access points detected on this band.')));
			if (results.length > 0 && radio.scanStatus) {
				radio.scanStatus.textContent = _('%d neighboring access points detected').format(results.length);
				radio.scanStatus.classList.remove('is-loading');
			} else if (radio.scanStatus) {
				radio.scanStatus.textContent = _('Listening for neighboring access points — click Refresh Channels to re-scan');
			}
		}, this)).finally(L.bind(function() {
			this._scanInFlight = false;
			this.setRefreshBusy(false);
		}, this));
	},

	loadSVG: function(src) {
		return request.get(src).then(function(response) {
			if (!response.ok) throw new Error(response.statusText);
			return E('div', {
				'class': 'nilia-channel-graph',
				'style': 'width:100%;height:360px;border:1px solid var(--nilia-border-subtle);border-radius:var(--nilia-radius-md);background:var(--nilia-surface-card);color:var(--nilia-fg);overflow:hidden'
			}, E(response.text()));
		});
	},

	load: function() {
		return Promise.all([
			L.resolveDefault(uci.load('wireless'), null),
			this.loadSVG(L.resource('svg/channel_analysis.svg'))
		]);
	},

	buildLoadingCard: function() {
		return E('div', { 'class': 'cbi-section nilia-rf-skeleton', 'aria-busy': 'true', 'role': 'status' }, [
			E('div', { 'class': 'nilia-rf-skeleton-head' }, [
				E('span', { 'class': 'nilia-rf-spinner', 'aria-hidden': 'true' }),
				E('div', {}, [
					E('strong', { 'class': 'nilia-rf-title' }, _('Probing wireless radios & scanning RF spectrum…')),
					E('div', { 'class': 'nilia-rf-sub' }, _('Reading 2.4 GHz (ra0) and 5 GHz (rai0) channel maps and neighboring access points.'))
				])
			]),
			E('div', { 'class': 'nilia-rf-bars', 'aria-hidden': 'true' }, [
				E('span', { 'style': 'height:42%' }),
				E('span', { 'style': 'height:74%' }),
				E('span', { 'style': 'height:56%' }),
				E('span', { 'style': 'height:88%' }),
				E('span', { 'style': 'height:38%' }),
				E('span', { 'style': 'height:66%' }),
				E('span', { 'style': 'height:92%' }),
				E('span', { 'style': 'height:48%' }),
				E('span', { 'style': 'height:70%' }),
				E('span', { 'style': 'height:52%' })
			])
		]);
	},

	render: function(data) {
		var svg = data[1];
		this.radios = {};
		this.active_tab = null;
		this._scanInFlight = false;

		var SVG_NS = 'http://www.w3.org/2000/svg';
		var refreshIcon = document.createElementNS(SVG_NS, 'svg');
		refreshIcon.setAttribute('class', 'nilia-scan-icon');
		refreshIcon.setAttribute('viewBox', '0 0 24 24');
		refreshIcon.setAttribute('width', '15');
		refreshIcon.setAttribute('height', '15');
		refreshIcon.setAttribute('fill', 'none');
		refreshIcon.setAttribute('stroke', 'currentColor');
		refreshIcon.setAttribute('stroke-width', '2');
		refreshIcon.setAttribute('stroke-linecap', 'round');
		refreshIcon.setAttribute('stroke-linejoin', 'round');
		refreshIcon.setAttribute('aria-hidden', 'true');
		var refreshPath = document.createElementNS(SVG_NS, 'path');
		refreshPath.setAttribute('d', 'M21 12a9 9 0 1 1-2.64-6.36');
		var refreshPoly = document.createElementNS(SVG_NS, 'polyline');
		refreshPoly.setAttribute('points', '21 3 21 9 15 9');
		refreshIcon.appendChild(refreshPath);
		refreshIcon.appendChild(refreshPoly);

		this._refreshBtn = E('button', {
			'class': 'cbi-button cbi-button-action important nilia-scan-btn',
			'type': 'button',
			'click': L.bind(function(ev) {
				if (ev && ev.currentTarget) ev.currentTarget.classList.remove('spinning');
				return this.handleScanRefresh();
			}, this)
		}, [
			refreshIcon,
			E('span', { 'class': 'nilia-scan-label' }, _('Refresh Channels'))
		]);
		this._refreshBtn.disabled = true;
		this._refreshBtn.classList.remove('spinning');
		this._refreshBtn.classList.add('is-scanning');
		this._refreshBtn.setAttribute('aria-busy', 'true');

		var h2 = E('div', { 'class': 'cbi-title-section' }, [
			E('h2', { 'class': 'cbi-title-field' }, [_('Channel Analysis')]),
			E('div', { 'class': 'cbi-title-buttons' }, [this._refreshBtn])
		]);

		var stage = E('div', { 'class': 'nilia-rf-stage' }, [this.buildLoadingCard()]);
		var root = E('div', {}, [h2, stage]);

		if (this._themeObs) {
			try { this._themeObs.disconnect(); } catch (e) {}
		}
		this._themeObs = new MutationObserver(L.bind(function() {
			this.recolorLocalGraphs();
		}, this));
		this._themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

		var self = this;
		Promise.resolve(typeof network.flushCache === 'function' ? network.flushCache() : null)
			.then(function() { return network.getWifiDevices(); })
			.then(function(devs) {
				var ret = [];
				var tasks = (devs || []).map(function(dev) {
					var uciName = dev.getName();
					return dev.getWifiNetworks().then(function(nets) {
						var ifname = null;
						for (var i = 0; i < nets.length; i++) {
							var n = nets[i].getIfname();
							if (n) { ifname = n; break; }
						}
						if (!ifname) ifname = FALLBACK_IFNAME[uciName] || uciName;
						var entry = { uciName: uciName, ifname: ifname, dev: dev, freq: [] };
						ret.push(entry);
						return callFrequencyList(ifname).then(function(fl) {
							entry.freq = Array.isArray(fl) ? fl : [];
						}, function() { entry.freq = []; });
					});
				});
				return Promise.all(tasks).then(function() { return ret; });
			})
			.then(function(wifiDevs) {
				if (!document.contains(root)) return;

				var tabs = E('div', {}, E('div'));
				var firstKey = null;

				for (var idx = 0; idx < wifiDevs.length; idx++) {
					var item = wifiDevs[idx];
					var freq_tbl = { '2.4GHz': [], '5GHz': [] };

					item.freq.forEach(function(f) {
						if (f.mhz >= 5000) freq_tbl['5GHz'].push(f.channel);
						else if (f.mhz >= 2400) freq_tbl['2.4GHz'].push(f.channel);
					});

					['2.4GHz', '5GHz'].forEach(function(band) {
						if (!freq_tbl[band].length) return;
						var tabKey = item.uciName + '_' + band;
						if (!firstKey) firstKey = tabKey;

						var csvg = svg.cloneNode(true);
						var scanStatus = E('div', { 'class': 'nilia-rf-banner is-loading' }, [
							E('span', { 'class': 'nilia-rf-spinner-sm', 'aria-hidden': 'true' }),
							E('span', {}, _('Scanning surrounding %s spectrum…').format(band === '5GHz' ? '5 GHz' : '2.4 GHz'))
						]);
						var table = E('table', { 'class': 'table' }, [
							E('tr', { 'class': 'tr table-titles' }, [
								E('th', { 'class': 'th col-2 middle center' }, _('Signal')),
								E('th', { 'class': 'th col-4 middle left' }, _('SSID')),
								E('th', { 'class': 'th col-2 middle center hide-xs' }, _('Channel')),
								E('th', { 'class': 'th col-3 middle left' }, _('Channel Width')),
								E('th', { 'class': 'th col-2 middle left hide-xs' }, _('Mode')),
								E('th', { 'class': 'th col-3 middle left hide-xs' }, _('BSSID'))
							])
						]);

						var label = (band === '5GHz' ? '5 GHz' : '2.4 GHz') + ' (' + item.ifname + ')';
						var tableWrap = E('div', {
							'class': 'nilia-table-scroll',
							'tabindex': '0',
							'role': 'region',
							'aria-label': _('Detected wireless networks')
						}, [table]);
						var tab = E('div', { 'data-tab': tabKey, 'data-tab-title': label }, [
							scanStatus,
							E('div', { 'style': 'margin:12px 0 16px' }, csvg),
							tableWrap
						]);

						var graph_data = { graph: csvg, offset_tbl: {}, col_width: 0, tab: tab };
						self.radios[tabKey] = {
							uciName: item.uciName,
							ifname: item.ifname,
							band: band,
							freqList: freq_tbl[band],
							dev: item.dev,
							graph: graph_data,
							table: table,
							scanStatus: scanStatus,
							scanCache: {}
						};

						cbi_update_table(table, [], E('em', { 'class': 'spinning' }, _('Scanning wireless spectrum…')));
						tabs.firstElementChild.appendChild(tab);
						requestAnimationFrame(L.bind(self.create_channel_graph, self, graph_data, freq_tbl[band], band));
					});
				}

				if (!firstKey) {
					stage.innerHTML = '';
					stage.appendChild(E('div', { 'class': 'cbi-section' }, [
						E('p', {}, _('No active wireless radios reported a channel list.'))
					]));
					self.setRefreshBusy(false);
					return;
				}

				stage.innerHTML = '';
				stage.appendChild(tabs);
				ui.tabs.initTabGroup(tabs.firstElementChild.childNodes);
				self.active_tab = firstKey;
				self.setRefreshBusy(false);

				self.pollFn = L.bind(self.handleScanRefresh, self);
				poll.add(self.pollFn, 8);
				if (typeof poll.start === 'function') poll.start();
				requestAnimationFrame(L.bind(self.handleScanRefresh, self));
			})
			.catch(function(err) {
				if (!document.contains(root)) return;
				stage.innerHTML = '';
				stage.appendChild(E('div', { 'class': 'alert-message warning' }, [
					E('p', {}, _('Unable to load wireless channel data: %s').format(err && err.message ? err.message : String(err)))
				]));
				self.setRefreshBusy(false);
			});

		return root;
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
