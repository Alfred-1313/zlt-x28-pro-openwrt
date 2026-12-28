'use strict';
'require view';
'require dom';
'require fs';
'require ui';

function rsrpTone(v) {
	if (v == null) return 'neutral';
	if (v >= -85) return 'ok';
	if (v >= -100) return 'warn';
	return 'bad';
}

function buildSvgChart(points) {
	var ns = 'http://www.w3.org/2000/svg';
	var W = 760, H = 190, padL = 44, padR = 16, padT = 16, padB = 28;
	var innerW = W - padL - padR, innerH = H - padT - padB;
	var svg = document.createElementNS(ns, 'svg');
	svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
	svg.setAttribute('class', 'nilia-rf-svg');
	svg.setAttribute('role', 'img');
	svg.setAttribute('aria-label', _('24-hour RSRP signal strength chart'));

	var minY = -120, maxY = -65;
	var gridVals = [-70, -85, -100, -115];
	gridVals.forEach(function(val) {
		var y = padT + ((maxY - val) / (maxY - minY)) * innerH;
		var ln = document.createElementNS(ns, 'line');
		ln.setAttribute('x1', padL); ln.setAttribute('x2', W - padR);
		ln.setAttribute('y1', y.toFixed(1)); ln.setAttribute('y2', y.toFixed(1));
		ln.setAttribute('class', 'nilia-rf-grid');
		svg.appendChild(ln);

		var tx = document.createElementNS(ns, 'text');
		tx.setAttribute('x', padL - 6); tx.setAttribute('y', (y + 4).toFixed(1));
		tx.setAttribute('text-anchor', 'end');
		tx.setAttribute('class', 'nilia-rf-axis');
		tx.textContent = val;
		svg.appendChild(tx);
	});

	if (!points || !points.length) {
		var empty = document.createElementNS(ns, 'text');
		empty.setAttribute('x', W / 2); empty.setAttribute('y', H / 2);
		empty.setAttribute('text-anchor', 'middle');
		empty.setAttribute('class', 'nilia-rf-axis');
		empty.textContent = _('Collecting RF signal samples every 5 minutes…');
		svg.appendChild(empty);
		return svg;
	}

	var coords = points.map(function(pt, idx) {
		var x = (points.length === 1)
			? (padL + innerW / 2)
			: (padL + (idx / (points.length - 1)) * innerW);
		var clamped = Math.max(minY, Math.min(maxY, Number(pt.rsrp || -110)));
		var y = padT + ((maxY - clamped) / (maxY - minY)) * innerH;
		return { x: x, y: y, pt: pt };
	});

	if (coords.length > 1) {
		var areaD = 'M ' + coords[0].x.toFixed(1) + ' ' + (padT + innerH) + ' ' +
			coords.map(function(c) { return 'L ' + c.x.toFixed(1) + ' ' + c.y.toFixed(1); }).join(' ') +
			' L ' + coords[coords.length - 1].x.toFixed(1) + ' ' + (padT + innerH) + ' Z';
		var area = document.createElementNS(ns, 'path');
		area.setAttribute('d', areaD);
		area.setAttribute('class', 'nilia-rf-area');
		svg.appendChild(area);

		var lineD = coords.map(function(c, i) { return (i ? 'L ' : 'M ') + c.x.toFixed(1) + ' ' + c.y.toFixed(1); }).join(' ');
		var path = document.createElementNS(ns, 'path');
		path.setAttribute('d', lineD);
		path.setAttribute('class', 'nilia-rf-line');
		svg.appendChild(path);
	}

	var last = coords[coords.length - 1];
	var dot = document.createElementNS(ns, 'circle');
	dot.setAttribute('cx', last.x.toFixed(1));
	dot.setAttribute('cy', last.y.toFixed(1));
	dot.setAttribute('r', '4');
	dot.setAttribute('class', 'nilia-rf-dot');
	svg.appendChild(dot);

	var labelIdx = coords.length === 1 ? [0] : [0, Math.floor(coords.length / 2), coords.length - 1];
	labelIdx.forEach(function(i) {
		var c = coords[i];
		var tx = document.createElementNS(ns, 'text');
		tx.setAttribute('x', c.x.toFixed(1));
		tx.setAttribute('y', H - 6);
		tx.setAttribute('text-anchor', i === 0 ? 'start' : (i === coords.length - 1 ? 'end' : 'middle'));
		tx.setAttribute('class', 'nilia-rf-axis');
		tx.textContent = c.pt.time || '';
		svg.appendChild(tx);
	});

	return svg;
}

return view.extend({
	_busy: false,

	load: function() {
		return this._fetch();
	},

	_fetch: function() {
		return fs.exec('/usr/bin/x28-rflog', ['--status']).then(function(r) {
			try { return JSON.parse((r && r.stdout) || '{}'); } catch (e) { return {}; }
		}).catch(function() { return {}; });
	},

	_sync: function(d) {
		d = d || {};
		var cur = d.current || {};
		var hist = Array.isArray(d.history) ? d.history : [];
		var adv = Array.isArray(d.advisor) ? d.advisor : [];
		var nbs = Array.isArray(cur.neighbors) ? cur.neighbors : [];

		if (this._kRat) this._kRat.textContent = (cur.rat || '—').toUpperCase();
		if (this._kBand) this._kBand.textContent = cur.band ? ('Band ' + cur.band) : '—';
		if (this._kCell) this._kCell.textContent = (cur.earfcn || '—') + ' : ' + (cur.pci || '—');
		if (this._kRsrp) {
			this._kRsrp.textContent = (cur.rsrp != null) ? (cur.rsrp + ' dBm') : '—';
			this._kRsrp.className = 'nilia-pw2b-badge nilia-pw2b-' + rsrpTone(cur.rsrp);
		}
		if (this._kRsrq) this._kRsrq.textContent = (cur.rsrq != null) ? (cur.rsrq + ' dB') : '—';
		if (this._kLock) this._kLock.textContent = cur.lock || 'off';
		if (this._enChk) this._enChk.checked = !!d.enabled;
		if (this._chartBox) dom.content(this._chartBox, buildSvgChart(hist));

		if (this._advBody) {
			var rows = [];
			if (!adv.length) {
				rows.push(E('tr', { class: 'tr placeholder' }, [
					E('td', { class: 'td', colspan: '8' }, _('No Band/PCI history recorded yet. Click Capture Snapshot above.'))
				]));
			} else {
				adv.forEach(function(c, idx) {
					rows.push(E('tr', { class: 'tr' }, [
						E('td', { class: 'td nilia-pw2b-num' }, String(idx + 1)),
						E('td', { class: 'td' }, [
							E('strong', {}, ((c.rat || 'LTE').toUpperCase() + ' · Band ' + (c.band || '?'))),
							c.is_current ? E('span', { class: 'nilia-pw2b-badge nilia-pw2b-accent nilia-suite-ml' }, _('Active')) : ''
						]),
						E('td', { class: 'td nilia-pw2b-num' }, (c.earfcn || '—') + ' / ' + (c.pci || '—')),
						E('td', { class: 'td' }, E('span', { class: 'nilia-pw2b-badge nilia-pw2b-' + rsrpTone(c.avg_rsrp) }, c.avg_rsrp + ' dBm')),
						E('td', { class: 'td nilia-pw2b-num' }, c.avg_rsrq + ' dB'),
						E('td', { class: 'td nilia-pw2b-num' }, c.ping_ms > 0 ? (c.ping_ms + ' ms') : '—'),
						E('td', { class: 'td nilia-pw2b-num' }, c.dl_mbps > 0 ? (c.dl_mbps.toFixed(2) + ' Mbps') : '—'),
						E('td', { class: 'td nilia-pw2b-num' }, String(c.samples || 0))
					]));
				});
			}
			dom.content(this._advBody, rows);
		}

		if (this._nbBody) {
			var nrows = [];
			if (!nbs.length) {
				nrows.push(E('tr', { class: 'tr placeholder' }, [
					E('td', { class: 'td', colspan: '4' }, _('No neighbor cells reported right now.'))
				]));
			} else {
				nbs.forEach(function(n) {
					nrows.push(E('tr', { class: 'tr' }, [
						E('td', { class: 'td' }, 'Band ' + (n.band || '?')),
						E('td', { class: 'td nilia-pw2b-num' }, (n.earfcn || '—') + ' : ' + (n.pci || '—')),
						E('td', { class: 'td' }, E('span', { class: 'nilia-pw2b-badge nilia-pw2b-' + rsrpTone(n.rsrp) }, (n.rsrp != null ? n.rsrp + ' dBm' : '—'))),
						E('td', { class: 'td nilia-pw2b-num' }, n.rsrq != null ? (n.rsrq + ' dB') : '—')
					]));
				});
			}
			dom.content(this._nbBody, nrows);
		}
	},

	_handleSnapshot: function() {
		if (this._busy) return;
		this._busy = true;
		this._snapBtn.disabled = true;
		this._snapBtn.textContent = _('Measuring RF + WAN…');
		fs.exec('/usr/bin/x28-rflog', ['--snapshot']).then(L.bind(function(r) {
			this._busy = false;
			this._snapBtn.disabled = false;
			this._snapBtn.textContent = _('Capture RF & Speed Snapshot');
			try { this._sync(JSON.parse(r.stdout || '{}')); } catch (e) {}
			ui.addNotification(null, E('p', _('Captured live RF + direct WAN speed snapshot for current Band/PCI.')), 'info');
		}, this)).catch(L.bind(function(err) {
			this._busy = false;
			this._snapBtn.disabled = false;
			this._snapBtn.textContent = _('Capture RF & Speed Snapshot');
			ui.addNotification(null, E('p', _('Snapshot failed: %s').format(err.message || err)), 'danger');
		}, this));
	},

	_handleToggleEnabled: function() {
		if (this._busy || !this._enChk) return;
		var en = this._enChk.checked ? '1' : '0';
		this._busy = true;
		this._enChk.disabled = true;
		fs.exec('/usr/bin/x28-rflog', ['--set-enabled', en]).then(L.bind(function(r) {
			this._busy = false;
			this._enChk.disabled = false;
			try { this._sync(JSON.parse(r.stdout || '{}')); } catch (e) {}
			ui.addNotification(null, E('p', en === '1'
				? _('Background RF logging enabled.')
				: _('Background RF logging disabled.')), 'info');
		}, this)).catch(L.bind(function(err) {
			this._busy = false;
			this._enChk.disabled = false;
			this._enChk.checked = (en !== '1');
			ui.addNotification(null, E('p', String(err.message || err)), 'danger');
		}, this));
	},

	_handleClear: function() {
		if (this._busy) return;
		this._busy = true;
		fs.exec('/usr/bin/x28-rflog', ['--clear']).then(L.bind(this._fetch, this)).then(L.bind(function(d) {
			this._busy = false;
			this._sync(d);
			ui.addNotification(null, E('p', _('RF history cleared.')), 'info');
		}, this));
	},

	render: function(d) {
		this._kRat = E('strong', {}, '—');
		this._kBand = E('strong', {}, '—');
		this._kCell = E('strong', {}, '—');
		this._kRsrp = E('span', { class: 'nilia-pw2b-badge nilia-pw2b-neutral' }, '—');
		this._kRsrq = E('strong', {}, '—');
		this._kLock = E('strong', {}, '—');
		this._enChk = E('input', {
			type: 'checkbox',
			id: 'x28rf_en',
			change: L.bind(this._handleToggleEnabled, this)
		});
		this._chartBox = E('div', { class: 'nilia-rf-chart-wrap' });
		this._snapBtn = E('button', {
			type: 'button',
			class: 'btn cbi-button cbi-button-positive important nilia-pw2b-btn',
			click: L.bind(this._handleSnapshot, this)
		}, _('Capture RF & Speed Snapshot'));

		this._advBody = E('tbody', {});
		this._nbBody = E('tbody', {});

		var advTable = E('table', { class: 'table nilia-pw2b-table' }, [
			E('thead', {}, E('tr', { class: 'tr table-titles' }, [
				E('th', { class: 'th nilia-pw2b-num' }, '#'),
				E('th', { class: 'th' }, _('RAT & Band')),
				E('th', { class: 'th nilia-pw2b-num' }, _('EARFCN / PCI')),
				E('th', { class: 'th' }, _('Avg RSRP')),
				E('th', { class: 'th nilia-pw2b-num' }, _('Avg RSRQ')),
				E('th', { class: 'th nilia-pw2b-num' }, _('Direct Ping')),
				E('th', { class: 'th nilia-pw2b-num' }, _('Direct DL')),
				E('th', { class: 'th nilia-pw2b-num' }, _('Samples'))
			])),
			this._advBody
		]);

		var nbTable = E('table', { class: 'table nilia-pw2b-table' }, [
			E('thead', {}, E('tr', { class: 'tr table-titles' }, [
				E('th', { class: 'th' }, _('Neighbor Band')),
				E('th', { class: 'th nilia-pw2b-num' }, _('EARFCN : PCI')),
				E('th', { class: 'th' }, _('RSRP')),
				E('th', { class: 'th nilia-pw2b-num' }, _('RSRQ'))
			])),
			this._nbBody
		]);

		var viewNode = E('div', { class: 'cbi-map nilia-pw2b-page' }, [
			E('h2', {}, _('5G / LTE Signal History & Band/PCI Advisor')),
			E('div', { class: 'cbi-map-descr' },
				_('Logs 24-hour serving cell RSRP/RSRQ every 5 minutes and ranks every Band + PCI you test with direct WAN latency and throughput.')),
			E('div', { class: 'cbi-section nilia-pw2b-card' }, [
				E('div', { class: 'nilia-pw2b-topbar' }, [
					E('label', { class: 'nilia-pw2b-autolabel' }, [this._enChk, E('span', {}, _('Background Logging'))]),
					E('div', { class: 'nilia-pw2b-controls' }, [
						this._snapBtn,
						E('button', { type: 'button', class: 'btn cbi-button cbi-button-neutral nilia-pw2b-btn', click: L.bind(this._handleClear, this) }, _('Clear History'))
					])
				]),
				E('div', { class: 'nilia-suite-kpis nilia-suite-kpis-6' }, [
					E('div', { class: 'nilia-suite-kpi' }, [E('span', { class: 'nilia-pw2b-stat-lbl' }, _('Network')), this._kRat]),
					E('div', { class: 'nilia-suite-kpi' }, [E('span', { class: 'nilia-pw2b-stat-lbl' }, _('Serving Band')), this._kBand]),
					E('div', { class: 'nilia-suite-kpi' }, [E('span', { class: 'nilia-pw2b-stat-lbl' }, _('EARFCN : PCI')), this._kCell]),
					E('div', { class: 'nilia-suite-kpi' }, [E('span', { class: 'nilia-pw2b-stat-lbl' }, _('RSRP')), this._kRsrp]),
					E('div', { class: 'nilia-suite-kpi' }, [E('span', { class: 'nilia-pw2b-stat-lbl' }, _('RSRQ')), this._kRsrq]),
					E('div', { class: 'nilia-suite-kpi' }, [E('span', { class: 'nilia-pw2b-stat-lbl' }, _('Cell Lock')), this._kLock])
				]),
				this._chartBox
			]),
			E('h3', { class: 'nilia-suite-subhead' }, _('Band & PCI Comparison Ranking')),
			E('div', { class: 'cbi-section nilia-pw2b-table-wrap' }, [advTable]),
			E('h3', { class: 'nilia-suite-subhead' }, _('Live Neighbor Cells (Candidate Lock Targets)')),
			E('div', { class: 'cbi-section nilia-pw2b-table-wrap' }, [nbTable])
		]);

		this._sync(d);
		return viewNode;
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
