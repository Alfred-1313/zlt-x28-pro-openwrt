'use strict';
'require view';
'require poll';
'require request';
'require rpc';
'require fs';
'require network';

var callLuciRealtimeStats = rpc.declare({
	object: 'luci',
	method: 'getRealtimeStats',
	params: ['mode', 'device'],
	expect: { result: [] }
});

var callLuciConntrackList = rpc.declare({
	object: 'luci',
	method: 'getConntrackList',
	expect: { result: [] }
});

var callNetworkRrdnsLookup = rpc.declare({
	object: 'network.rrdns',
	method: 'lookup',
	params: ['addrs', 'timeout', 'limit'],
	expect: { '': {} }
});

var graphPolls = [], pollInterval = 3, dns_cache = {}, enableLookups = false;
var recheck_lookup_queue = {};
var rrdnsAvailable = null, ptrInFlight = false, ptrAttempted = {}, lastConntrack = [];
var isPaused = false, lockScroll = false;

Math.log2 = Math.log2 || function(x) { return Math.log(x) * Math.LOG2E; };

function formatIpFallback(addr) {
	return (addr && addr.indexOf(':') !== -1) ? '[' + addr + ']' : addr;
}

function syncLookupButton(busy) {
	var btn = document.querySelector('.btn.toggle-lookups');
	if (!btn) return;
	btn.textContent = enableLookups ? _('Disable DNS lookups') : _('Enable DNS lookups');
	btn.classList.toggle('spinning', !!busy);
	btn.disabled = !!busy;
}

return view.extend({
	load: function() {
		return Promise.all([
			this.loadSVG(L.resource('svg/connections.svg')),
			L.resolveDefault(network.getHostHints(), null)
		]).then(function(res) {
			var hints = res[1];
			dns_cache['192.168.70.1'] = (window.protonHostname || 'NiliaCore') + '.lan';
			if (hints) {
				var macs = typeof hints.getMACHints === 'function' ? hints.getMACHints() : [];
				for (var i = 0; i < macs.length; i++) {
					var mac = macs[i][0];
					var name = typeof hints.getHostnameByMACAddr === 'function' ? hints.getHostnameByMACAddr(mac) : null;
					if (!name) continue;
					var ip4 = typeof hints.getIPAddrByMACAddr === 'function' ? hints.getIPAddrByMACAddr(mac) : null;
					var ip6 = typeof hints.getIP6AddrByMACAddr === 'function' ? hints.getIP6AddrByMACAddr(mac) : null;
					if (ip4 && !dns_cache[ip4]) dns_cache[ip4] = name;
					if (ip6 && !dns_cache[ip6]) dns_cache[ip6] = name;
				}
				if (typeof hints.getIPHints === 'function') {
					var ipHints = hints.getIPHints();
					for (var j = 0; j < ipHints.length; j++) {
						if (ipHints[j][0] && ipHints[j][1] && !dns_cache[ipHints[j][0]])
							dns_cache[ipHints[j][0]] = ipHints[j][1];
					}
				}
				if (typeof hints.getIP6Hints === 'function') {
					var ip6Hints = hints.getIP6Hints();
					for (var k = 0; k < ip6Hints.length; k++) {
						if (ip6Hints[k][0] && ip6Hints[k][1] && !dns_cache[ip6Hints[k][0]])
							dns_cache[ip6Hints[k][0]] = ip6Hints[k][1];
					}
				}
			}
			return [res[0]];
		});
	},

	updateGraph: function(svg, lines, cb) {
		var G = svg.firstElementChild;
		var view = document.querySelector('#view');
		var width = view.offsetWidth - 2;
		var height = 300 - 2;
		var step = 5;
		var data_wanted = Math.floor(width / step);
		var data_values = [];

		for (var i = 0; i < lines.length; i++)
			if (lines[i] != null)
				data_values.push([]);

		var info = { line_current: [], line_average: [], line_peak: [] };
		for (var i = 0; i < data_values.length; i++)
			for (var j = 0; j < data_wanted; j++)
				data_values[i][j] = 0;

		for (var i = width % (step * 60); i < width; i += step * 60) {
			var line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
			line.setAttribute('x1', i);
			line.setAttribute('y1', 0);
			line.setAttribute('x2', i);
			line.setAttribute('y2', '100%');
			line.setAttribute('style', 'stroke:black;stroke-width:0.1');
			var text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
			text.setAttribute('x', i + 5);
			text.setAttribute('y', 15);
			text.setAttribute('style', 'fill:#eee; font-size:9pt; font-family:sans-serif; text-shadow:1px 1px 1px #000');
			text.appendChild(document.createTextNode(Math.round((width - i) / step / 60) + 'm'));
			G.appendChild(line);
			G.appendChild(text);
		}

		info.interval = pollInterval;
		info.timeframe = data_wanted / 60;
		graphPolls.push({
			svg: svg,
			lines: lines,
			cb: cb,
			info: info,
			width: width,
			height: height,
			step: step,
			values: data_values,
			timestamp: 0,
			fill: 1
		});
	},

	renderConntrackTable: function(conn) {
		var scrollBox = document.querySelector('.nilia-conn-scroll');
		var prevScroll = scrollBox ? scrollBox.scrollTop : 0;
		var lookup_queue = [];
		var rows = [];
		var list = Array.isArray(conn) ? conn.slice() : [];
		list.sort(function(a, b) { return b.bytes - a.bytes; });

		for (var i = 0; i < list.length; i++) {
			var c = list[i];
			if ((c.src == '127.0.0.1' && c.dst == '127.0.0.1') || (c.src == '::1' && c.dst == '::1'))
				continue;

			if (!dns_cache[c.src] && lookup_queue.indexOf(c.src) == -1)
				lookup_queue.push(c.src);
			if (!dns_cache[c.dst] && lookup_queue.indexOf(c.dst) == -1)
				lookup_queue.push(c.dst);

			var src = (enableLookups && dns_cache[c.src]) || (c.layer3 == 'ipv6' ? '[' + c.src + ']' : c.src);
			var dst = (enableLookups && dns_cache[c.dst]) || (c.layer3 == 'ipv6' ? '[' + c.dst + ']' : c.dst);

			rows.push([
				c.layer3.toUpperCase(),
				c.layer4.toUpperCase(),
				'%h'.format(c.hasOwnProperty('sport') ? (src + ':' + c.sport) : src),
				'%h'.format(c.hasOwnProperty('dport') ? (dst + ':' + c.dport) : dst),
				[c.bytes, '%1024.2mB (%d %s)'.format(c.bytes, c.packets, _('Pkts.'))]
			]);
		}

		cbi_update_table('#connections', rows, E('em', _('No information available')));
		if (scrollBox) scrollBox.scrollTop = prevScroll;
		return lookup_queue;
	},

	exportConntrackCsv: function() {
		var list = Array.isArray(lastConntrack) ? lastConntrack.slice() : [];
		list.sort(function(a, b) { return b.bytes - a.bytes; });
		var csvEsc = function(v) {
			var s = String(v == null ? '' : v);
			return /[",\r\n]/.test(s) ? ('"' + s.replace(/"/g, '""') + '"') : s;
		};
		var lines = ['Network,Protocol,Source,Destination,Bytes,Packets'];
		for (var i = 0; i < list.length; i++) {
			var c = list[i];
			if ((c.src == '127.0.0.1' && c.dst == '127.0.0.1') || (c.src == '::1' && c.dst == '::1')) continue;
			var src = (enableLookups && dns_cache[c.src]) || (c.layer3 == 'ipv6' ? '[' + c.src + ']' : c.src);
			var dst = (enableLookups && dns_cache[c.dst]) || (c.layer3 == 'ipv6' ? '[' + c.dst + ']' : c.dst);
			lines.push([
				(c.layer3 || '').toUpperCase(),
				(c.layer4 || '').toUpperCase(),
				c.hasOwnProperty('sport') ? (src + ':' + c.sport) : src,
				c.hasOwnProperty('dport') ? (dst + ':' + c.dport) : dst,
				c.bytes || 0,
				c.packets || 0
			].map(csvEsc).join(','));
		}
		var rawHost = (window.protonHostname || (window.L && L.env && L.env.hostname) || (document.querySelector('.brand') ? document.querySelector('.brand').textContent : '') || 'router').trim();
		var safeHost = rawHost.replace(/[^A-Za-z0-9._-]+/g, '-') || 'router';
		var now = new Date();
		var dt = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0') + '_' + String(now.getHours()).padStart(2, '0') + '-' + String(now.getMinutes()).padStart(2, '0');
		var filename = safeHost + '-connections-' + dt + '.csv';
		var blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
		var url = window.URL.createObjectURL(blob);
		var a = E('a', { style: 'display:none', href: url, download: filename });
		document.body.appendChild(a);
		a.click();
		document.body.removeChild(a);
		window.URL.revokeObjectURL(url);
	},

	runNslookupFallback: function(lookup_queue, showBusy) {
		if (!enableLookups || ptrInFlight) return Promise.resolve();

		var batch = [];
		for (var i = 0; i < lookup_queue.length && batch.length < 8; i++) {
			var ip = lookup_queue[i];
			if (ip && !dns_cache[ip] && !ptrAttempted[ip]) {
				ptrAttempted[ip] = true;
				batch.push(ip);
			}
		}

		if (!batch.length) {
			if (showBusy) syncLookupButton(false);
			return Promise.resolve();
		}

		ptrInFlight = true;
		if (showBusy) syncLookupButton(true);

		var self = this;
		return Promise.all(batch.map(function(ip) {
			return fs.exec('/usr/bin/nslookup', [ip, '127.0.0.1']).then(function(res) {
				var out = (res && res.stdout) ? String(res.stdout) : '';
				var m = out.match(/name\s*=\s*([^\s\r\n]+?)\.?$/m);
				dns_cache[ip] = (m && m[1]) ? m[1] : formatIpFallback(ip);
			}, function() {
				dns_cache[ip] = formatIpFallback(ip);
			});
		})).finally(function() {
			ptrInFlight = false;
			syncLookupButton(false);
			self.renderConntrackTable(lastConntrack);
		});
	},

	updateConntrack: function(conn, showBusy) {
		lastConntrack = Array.isArray(conn) ? conn : [];
		var lookup_queue = this.renderConntrackTable(lastConntrack);

		if (!enableLookups) {
			syncLookupButton(false);
			return;
		}

		if (!lookup_queue.length) {
			syncLookupButton(false);
			return;
		}

		var self = this;
		if (rrdnsAvailable !== false) {
			var reduced_lookup_queue = lookup_queue.length > 100 ? lookup_queue.slice(0, 100) : lookup_queue;
			if (showBusy) syncLookupButton(true);
			callNetworkRrdnsLookup(reduced_lookup_queue, 3000, 1000).then(function(replies) {
				if (replies && typeof replies === 'object') {
					rrdnsAvailable = true;
					for (var idx = 0; idx < reduced_lookup_queue.length; idx++) {
						var address = reduced_lookup_queue[idx];
						if (!address) continue;
						if (replies[address]) {
							dns_cache[address] = replies[address];
							continue;
						}
						if (recheck_lookup_queue[address] > 2) {
							dns_cache[address] = formatIpFallback(address);
						} else {
							recheck_lookup_queue[address] = (recheck_lookup_queue[address] || 0) + 1;
						}
					}
					self.renderConntrackTable(lastConntrack);
				}
			}, function() {
				rrdnsAvailable = false;
				return null;
			}).then(function() {
				if (rrdnsAvailable === false) {
					return self.runNslookupFallback(lookup_queue, showBusy);
				}
			}).finally(function() {
				if (!ptrInFlight) syncLookupButton(false);
			});
		} else {
			this.runNslookupFallback(lookup_queue, showBusy);
		}
	},

	pollData: function() {
		poll.add(L.bind(function() {
			if (isPaused) return Promise.resolve();
			var tasks = [L.resolveDefault(callLuciConntrackList(), [])];
			for (var i = 0; i < graphPolls.length; i++) {
				tasks.push(L.resolveDefault(callLuciRealtimeStats('conntrack'), []));
			}
			return Promise.all(tasks).then(L.bind(function(datasets) {
				var scrollBox = document.querySelector('.nilia-conn-scroll');
				var skipTable = lockScroll && scrollBox && scrollBox.scrollTop > 0;
				if (!skipTable) {
					this.updateConntrack(datasets[0], false);
				} else {
					lastConntrack = Array.isArray(datasets[0]) ? datasets[0] : lastConntrack;
				}
				for (var gi = 0; gi < graphPolls.length; gi++) {
					var ctx = graphPolls[gi], data = datasets[gi + 1], values = ctx.values, lines = ctx.lines, info = ctx.info;
					var data_scale = 0;
					var data_wanted = Math.floor(ctx.width / ctx.step);
					var last_timestamp = NaN;
					for (var i = 0, di = 0; di < lines.length; di++) {
						if (lines[di] == null) continue;
						var multiply = (lines[di].multiply != null) ? lines[di].multiply : 1;
						var offset = (lines[di].offset != null) ? lines[di].offset : 0;
						for (var j = ctx.timestamp ? 0 : 1; j < data.length; j++) {
							if (data[j][0] <= ctx.timestamp) continue;
							if (i == 0) {
								ctx.fill++;
								last_timestamp = data[j][0];
							}
							info.line_current[i] = data[j][di + 1] * multiply;
							info.line_current[i] -= Math.min(info.line_current[i], offset);
							values[i].push(info.line_current[i]);
						}
						i++;
					}
					ctx.fill = Math.min(ctx.fill, data_wanted);
					for (var i = 0; i < values.length; i++) {
						var len = values[i].length;
						values[i] = values[i].slice(len - data_wanted, len);
						info.line_peak[i] = NaN;
						info.line_average[i] = 0;
						for (var j = 0; j < values[i].length; j++) {
							info.line_peak[i] = isNaN(info.line_peak[i]) ? values[i][j] : Math.max(info.line_peak[i], values[i][j]);
							info.line_average[i] += values[i][j];
						}
						info.line_average[i] = info.line_average[i] / ctx.fill;
					}
					info.peak = Math.max.apply(Math, info.line_peak);
					if (!isNaN(last_timestamp)) ctx.timestamp = last_timestamp;
					var size = Math.floor(Math.log2(info.peak));
					var div = Math.pow(2, size - (size % 10));
					var mult = info.peak / div;
					mult = (mult < 5) ? 2 : ((mult < 50) ? 10 : ((mult < 500) ? 100 : 1000));
					info.peak = info.peak + (mult * div) - (info.peak % (mult * div));
					data_scale = ctx.height / info.peak;
					for (var i = 0, di = 0; di < lines.length; di++) {
						if (lines[di] == null) continue;
						var el = ctx.svg.firstElementChild.getElementById(lines[di].line), pt = '0,' + ctx.height, y = 0;
						if (!el) continue;
						for (var j = 0; j < values[i].length; j++) {
							var x = j * ctx.step;
							y = ctx.height - Math.floor(values[i][j] * data_scale);
							y = isNaN(y) ? ctx.height : y;
							pt += ' ' + x + ',' + y;
						}
						pt += ' ' + ctx.width + ',' + y + ' ' + ctx.width + ',' + ctx.height;
						el.setAttribute('points', pt);
						i++;
					}
					info.label_25 = 0.25 * info.peak;
					info.label_50 = 0.50 * info.peak;
					info.label_75 = 0.75 * info.peak;
					if (typeof(ctx.cb) == 'function')
						ctx.cb(ctx.svg, info);
				}
			}, this));
		}, this), pollInterval);
	},

	loadSVG: function(src) {
		return request.get(src).then(function(response) {
			if (!response.ok)
				throw new Error(response.statusText);
			return E('div', { 'style': 'width:100%;height:300px;border:1px solid #000;background:#fff' }, E(response.text()));
		});
	},

	render: function(data) {
		graphPolls = [];
		var svg = data[0];
		var self = this;

		var v = E([], [
			svg,
			E('div', { 'class': 'right' }, E('small', { 'id': 'scale' }, '-')),
			E('br'),
			E('table', { 'class': 'table', 'style': 'width:100%;table-layout:fixed' }, [
				E('tr', { 'class': 'tr' }, [
					E('td', { 'class': 'td right top' }, E('strong', { 'style': 'border-bottom:2px solid blue' }, [_('UDP:')])),
					E('td', { 'class': 'td', 'id': 'lb_udp_cur' }, ['0']),
					E('td', { 'class': 'td right top' }, E('strong', {}, [_('Average:')])),
					E('td', { 'class': 'td', 'id': 'lb_udp_avg' }, ['0']),
					E('td', { 'class': 'td right top' }, E('strong', {}, [_('Peak:')])),
					E('td', { 'class': 'td', 'id': 'lb_udp_peak' }, ['0'])
				]),
				E('tr', { 'class': 'tr' }, [
					E('td', { 'class': 'td right top' }, E('strong', { 'style': 'border-bottom:2px solid green' }, [_('TCP:')])),
					E('td', { 'class': 'td', 'id': 'lb_tcp_cur' }, ['0']),
					E('td', { 'class': 'td right top' }, E('strong', {}, [_('Average:')])),
					E('td', { 'class': 'td', 'id': 'lb_tcp_avg' }, ['0']),
					E('td', { 'class': 'td right top' }, E('strong', {}, [_('Peak:')])),
					E('td', { 'class': 'td', 'id': 'lb_tcp_peak' }, ['0'])
				]),
				E('tr', { 'class': 'tr' }, [
					E('td', { 'class': 'td right top' }, E('strong', { 'style': 'border-bottom:2px solid red' }, [_('Other:')])),
					E('td', { 'class': 'td', 'id': 'lb_otr_cur' }, ['0']),
					E('td', { 'class': 'td right top' }, E('strong', {}, [_('Average:')])),
					E('td', { 'class': 'td', 'id': 'lb_otr_avg' }, ['0']),
					E('td', { 'class': 'td right top' }, E('strong', {}, [_('Peak:')])),
					E('td', { 'class': 'td', 'id': 'lb_otr_peak' }, ['0'])
				])
			]),
			E('div', { 'class': 'nilia-conn-toolbar' }, [
				E('button', {
					'class': 'btn cbi-button cbi-button-neutral nilia-conn-pause',
					'type': 'button',
					'click': function(ev) {
						var btn = ev.currentTarget;
						isPaused = !isPaused;
						btn.textContent = isPaused ? _('Resume Live Trace') : _('Pause Trace');
						btn.classList.toggle('cbi-button-apply', isPaused);
						btn.classList.toggle('cbi-button-neutral', !isPaused);
						if (!isPaused) self.updateConntrack(lastConntrack, false);
						btn.blur();
					}
				}, [_('Pause Trace')]),
				E('label', { 'class': 'nilia-conn-lock-lbl' }, [
					E('input', {
						'type': 'checkbox',
						'change': function(ev) {
							lockScroll = !!ev.currentTarget.checked;
							if (!lockScroll && !isPaused) self.updateConntrack(lastConntrack, false);
						}
					}),
					E('span', {}, _('Freeze table while scrolled'))
				]),
				E('button', {
					'class': 'btn cbi-button cbi-button-neutral',
					'type': 'button',
					'click': function(ev) {
						self.exportConntrackCsv();
						ev.currentTarget.blur();
					}
				}, [_('Export CSV')]),
				E('button', {
					'class': 'btn toggle-lookups',
					'type': 'button',
					'click': function(ev) {
						var btn = ev.currentTarget;
						enableLookups = !enableLookups;
						btn.textContent = enableLookups ? _('Disable DNS lookups') : _('Enable DNS lookups');
						btn.classList.remove('spinning');
						btn.disabled = false;
						self.updateConntrack(lastConntrack, enableLookups);
						btn.blur();
					}
				}, [enableLookups ? _('Disable DNS lookups') : _('Enable DNS lookups')])
			]),
			E('br'),
			E('div', { 'class': 'cbi-section-node' }, [
				E('table', { 'class': 'table', 'id': 'connections' }, [
					E('tr', { 'class': 'tr table-titles' }, [
						E('th', { 'class': 'th col-2 hide-xs' }, [_('Network')]),
						E('th', { 'class': 'th col-2' }, [_('Protocol')]),
						E('th', { 'class': 'th col-7' }, [_('Source')]),
						E('th', { 'class': 'th col-7' }, [_('Destination')]),
						E('th', { 'class': 'th col-4' }, [_('Transfer')])
					]),
					E('tr', { 'class': 'tr placeholder' }, [
						E('td', { 'class': 'td' }, [E('em', {}, [_('Collecting data...')])])
					])
				])
			])
		]);

		this.updateGraph(svg, [{ line: 'udp' }, { line: 'tcp' }, { line: 'other' }], function(svg, info) {
			var G = svg.firstElementChild, tab = svg.parentNode;
			G.getElementById('label_25').firstChild.data = '%d'.format(info.label_25);
			G.getElementById('label_50').firstChild.data = '%d'.format(info.label_50);
			G.getElementById('label_75').firstChild.data = '%d'.format(info.label_75);
			tab.querySelector('#scale').firstChild.data = _('(%d minute window, %d second interval)').format(info.timeframe, info.interval);
			tab.querySelector('#lb_udp_cur').firstChild.data = '%d'.format(info.line_current[0]);
			tab.querySelector('#lb_udp_avg').firstChild.data = '%d'.format(info.line_average[0]);
			tab.querySelector('#lb_udp_peak').firstChild.data = '%d'.format(info.line_peak[0]);
			tab.querySelector('#lb_tcp_cur').firstChild.data = '%d'.format(info.line_current[1]);
			tab.querySelector('#lb_tcp_avg').firstChild.data = '%d'.format(info.line_average[1]);
			tab.querySelector('#lb_tcp_peak').firstChild.data = '%d'.format(info.line_peak[1]);
			tab.querySelector('#lb_otr_cur').firstChild.data = '%d'.format(info.line_current[2]);
			tab.querySelector('#lb_otr_avg').firstChild.data = '%d'.format(info.line_average[2]);
			tab.querySelector('#lb_otr_peak').firstChild.data = '%d'.format(info.line_peak[2]);
		});

		this.pollData();
		return v;
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
