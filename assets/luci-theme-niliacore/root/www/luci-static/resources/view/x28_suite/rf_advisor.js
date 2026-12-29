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

function rsrqTone(v) {
	if (v == null) return 'neutral';
	if (v >= -10) return 'ok';
	if (v >= -15) return 'warn';
	return 'bad';
}

function qualityLabel(tone) {
	if (tone === 'ok') return _('Good');
	if (tone === 'warn') return _('Fair');
	if (tone === 'bad') return _('Weak');
	return '';
}

function formatRat(rat) {
	var r = String(rat || '').trim().toUpperCase();
	if (!r || r === '—') return '—';
	if (r === 'ENDC' || r === 'EN-DC') return '5G NSA (4G+5G)';
	if (r === 'NR5G-SA' || r === 'NR5G' || r === 'SA') return '5G SA';
	if (r === 'LTE') return '4G LTE';
	return r;
}

function buildSvgChart(points) {
	var ns = 'http://www.w3.org/2000/svg';
	var W = 760, H = 196, padL = 62, padR = 28, padT = 18, padB = 30;
	var innerW = W - padL - padR, innerH = H - padT - padB;
	var svg = document.createElementNS(ns, 'svg');
	svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
	svg.setAttribute('class', 'nilia-rf-svg');
	svg.setAttribute('direction', 'ltr');
	svg.setAttribute('role', 'img');
	svg.setAttribute('aria-label', _('24-hour RSRP signal strength chart'));

	var minY = -120, maxY = -65;
	var gridVals = [-70, -85, -100, -115];
	gridVals.forEach(function(val, idx) {
		var y = padT + ((maxY - val) / (maxY - minY)) * innerH;
		var ln = document.createElementNS(ns, 'line');
		ln.setAttribute('x1', padL); ln.setAttribute('x2', W - padR);
		ln.setAttribute('y1', y.toFixed(1)); ln.setAttribute('y2', y.toFixed(1));
		ln.setAttribute('class', 'nilia-rf-grid');
		svg.appendChild(ln);

		var tx = document.createElementNS(ns, 'text');
		tx.setAttribute('x', padL - 8); tx.setAttribute('y', (y + 4).toFixed(1));
		tx.setAttribute('text-anchor', 'end');
		tx.setAttribute('class', 'nilia-rf-axis');
		tx.textContent = idx === 0 ? (val + ' dBm') : String(val);
		svg.appendChild(tx);
	});

	if (!points || !points.length) {
		var empty = document.createElementNS(ns, 'text');
		empty.setAttribute('x', padL + innerW / 2); empty.setAttribute('y', padT + innerH / 2);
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
	} else {
		var single = coords[0];
		var refLine = document.createElementNS(ns, 'line');
		refLine.setAttribute('x1', padL); refLine.setAttribute('x2', W - padR);
		refLine.setAttribute('y1', single.y.toFixed(1)); refLine.setAttribute('y2', single.y.toFixed(1));
		refLine.setAttribute('class', 'nilia-rf-line');
		refLine.setAttribute('stroke-dasharray', '5 5');
		refLine.setAttribute('opacity', '0.55');
		svg.appendChild(refLine);

		var callout = document.createElementNS(ns, 'text');
		var isFaChart = document.documentElement.lang === 'fa' || document.documentElement.dir === 'rtl';
		callout.setAttribute('x', single.x.toFixed(1));
		callout.setAttribute('y', Math.max(padT + 14, single.y - 12).toFixed(1));
		callout.setAttribute('text-anchor', 'middle');
		callout.setAttribute('class', 'nilia-rf-axis');
		if (isFaChart) {
			callout.setAttribute('direction', 'rtl');
			callout.setAttribute('style', 'font-family:var(--nilia-font-sans);letter-spacing:0;');
			callout.textContent = _('1 sample logged — next automatic point in 5 min');
		} else {
			callout.textContent = (single.pt.rsrp != null ? (single.pt.rsrp + ' dBm · ') : '') + _('1 sample logged — next automatic point in 5 min');
		}
		svg.appendChild(callout);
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

	_toast: function(title, msg, type, ms) {
		var n = ui.addNotification(title || null, E('p', msg), type || 'info');
		if (n && ms !== 0) {
			window.setTimeout(function() {
				if (n && n.parentNode) n.parentNode.removeChild(n);
			}, ms || 4500);
		}
		return n;
	},

	_isLockedTarget: function(lockStr, earfcn, pci) {
		if (!lockStr || lockStr === 'off' || !earfcn) return false;
		var target = pci ? (String(earfcn) + ':' + String(pci)) : String(earfcn);
		return String(lockStr).trim() === target;
	},

	_buildLockBtn: function(lockStr, earfcn, pci) {
		if (!earfcn || earfcn === '?' || earfcn === '—') return '—';
		if (this._isLockedTarget(lockStr, earfcn, pci)) {
			return E('div', { class: 'nilia-rf-cell-acts' }, [
				E('span', { class: 'nilia-pw2b-badge nilia-pw2b-accent' }, _('Locked')),
				E('button', {
					type: 'button',
					class: 'btn cbi-button cbi-button-neutral nilia-rf-act-btn',
					click: L.bind(this._handleUnlock, this)
				}, _('Unlock'))
			]);
		}
		return E('button', {
			type: 'button',
			class: 'btn cbi-button cbi-button-action nilia-rf-act-btn',
			click: L.bind(this._handleLock, this, String(earfcn), pci ? String(pci) : '')
		}, _('Lock Cell'));
	},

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
		var activeLock = (cur.lock && cur.lock !== 'off') ? cur.lock : (d.uci_lock || 'off');

		if (this._kRat) this._kRat.textContent = formatRat(cur.rat);
		if (this._kBand) this._kBand.textContent = cur.band ? ('Band ' + cur.band) : '—';
		if (this._kCell) {
			dom.content(this._kCell, E('span', { class: 'nilia-rf-kpi-val', dir: 'ltr' }, String(cur.earfcn || '—') + ' / ' + String(cur.pci || '—')));
		}
		if (this._kRsrp) {
			var tRsrp = rsrpTone(cur.rsrp);
			var qRsrp = qualityLabel(tRsrp);
			dom.content(this._kRsrp, [
				E('span', { class: 'nilia-rf-kpi-val is-' + tRsrp, dir: 'ltr' }, (cur.rsrp != null) ? (cur.rsrp + ' dBm') : '—'),
				qRsrp ? E('span', { class: 'nilia-rf-kpi-tag is-' + tRsrp }, qRsrp) : ''
			]);
		}
		if (this._kRsrq) {
			var tRsrq = rsrqTone(cur.rsrq);
			var qRsrq = qualityLabel(tRsrq);
			dom.content(this._kRsrq, [
				E('span', { class: 'nilia-rf-kpi-val is-' + tRsrq, dir: 'ltr' }, (cur.rsrq != null) ? (cur.rsrq + ' dB') : '—'),
				qRsrq ? E('span', { class: 'nilia-rf-kpi-tag is-' + tRsrq }, qRsrq) : ''
			]);
		}
		if (this._kLock) {
			if (activeLock && activeLock !== 'off') {
				dom.content(this._kLock, E('div', { class: 'nilia-rf-cell-acts' }, [
					E('span', { class: 'nilia-pw2b-badge nilia-pw2b-accent nilia-cl-mono' }, activeLock),
					E('button', {
						type: 'button',
						class: 'btn cbi-button cbi-button-neutral nilia-rf-act-btn',
						click: L.bind(this._handleUnlock, this)
					}, _('Unlock'))
				]));
			} else {
				dom.content(this._kLock, E('strong', {}, _('Off')));
			}
		}
		if (this._enChk) this._enChk.checked = !!d.enabled;
		if (this._chartBox) dom.content(this._chartBox, buildSvgChart(hist));

		var self = this;
		if (this._advBody) {
			var rows = [];
			if (!adv.length) {
				rows.push(E('tr', { class: 'tr placeholder' }, [
					E('td', { class: 'td', colspan: '9' }, _('No Band/PCI history recorded yet. Click Capture Snapshot above.'))
				]));
			} else {
				adv.forEach(function(c, idx) {
					rows.push(E('tr', { class: 'tr' }, [
						E('td', { class: 'td nilia-pw2b-num' }, String(idx + 1)),
						E('td', { class: 'td' }, [
							E('strong', { dir: 'ltr', style: 'unicode-bidi:isolate;' }, (formatRat(c.rat || 'LTE') + ' · Band ' + (c.band || '?'))),
							c.is_current ? E('span', { class: 'nilia-pw2b-badge nilia-pw2b-accent nilia-suite-ml' }, _('Active')) : ''
						]),
						E('td', { class: 'td nilia-pw2b-num', dir: 'ltr', style: 'unicode-bidi:isolate;' }, (c.earfcn || '—') + ' / ' + (c.pci || '—')),
						E('td', { class: 'td' }, E('span', { class: 'nilia-pw2b-badge nilia-pw2b-' + rsrpTone(c.avg_rsrp), dir: 'ltr' }, c.avg_rsrp + ' dBm')),
						E('td', { class: 'td' }, E('span', { class: 'nilia-pw2b-badge nilia-pw2b-' + rsrqTone(c.avg_rsrq), dir: 'ltr' }, c.avg_rsrq + ' dB')),
						E('td', { class: 'td nilia-pw2b-num', dir: 'ltr' }, c.ping_ms > 0 ? (c.ping_ms + ' ms') : '—'),
						E('td', { class: 'td nilia-pw2b-num', dir: 'ltr' }, c.dl_mbps > 0 ? (c.dl_mbps.toFixed(2) + ' Mbps') : '—'),
						E('td', { class: 'td nilia-pw2b-num' }, String(c.samples || 0)),
						E('td', { class: 'td' }, self._buildLockBtn(activeLock, c.earfcn, c.pci))
					]));
				});
			}
			dom.content(this._advBody, rows);
		}

		if (this._nbBody) {
			var nrows = [];
			if (!nbs.length) {
				nrows.push(E('tr', { class: 'tr placeholder' }, [
					E('td', { class: 'td', colspan: '5' }, _('No neighbor cells reported right now.'))
				]));
			} else {
				nbs.forEach(function(n) {
					nrows.push(E('tr', { class: 'tr' }, [
						E('td', { class: 'td' }, 'Band ' + (n.band || '?')),
						E('td', { class: 'td nilia-pw2b-num', dir: 'ltr', style: 'unicode-bidi:isolate;' }, (n.earfcn || '—') + ' / ' + (n.pci || '—')),
						E('td', { class: 'td' }, E('span', { class: 'nilia-pw2b-badge nilia-pw2b-' + rsrpTone(n.rsrp), dir: 'ltr' }, (n.rsrp != null ? n.rsrp + ' dBm' : '—'))),
						E('td', { class: 'td' }, E('span', { class: 'nilia-pw2b-badge nilia-pw2b-' + rsrqTone(n.rsrq), dir: 'ltr' }, n.rsrq != null ? (n.rsrq + ' dB') : '—')),
						E('td', { class: 'td' }, self._buildLockBtn(activeLock, n.earfcn, n.pci))
					]));
				});
			}
			dom.content(this._nbBody, nrows);
		}
	},

	_handleLock: function(earfcn, pci, ev) {
		if (this._busy) return;
		var btn = ev && ev.currentTarget ? ev.currentTarget : null;
		var target = pci ? (earfcn + ':' + pci) : earfcn;
		this._busy = true;
		if (btn) { btn.disabled = true; btn.textContent = _('Locking…'); }
		var args = pci ? ['--lock', earfcn, pci] : ['--lock', earfcn];
		fs.exec('/usr/bin/x28-rflog', args).then(L.bind(function(r) {
			this._busy = false;
			var parsed = {};
			try { parsed = JSON.parse((r && r.stdout) || '{}'); } catch (e) {}
			if (parsed && parsed.ok === false) {
				if (btn) { btn.disabled = false; btn.textContent = _('Lock Cell'); }
				this._toast(_('Cell Lock Failed'), String(parsed.error || _('Could not apply cell lock.')), 'danger', 5500);
				return;
			}
			this._sync(parsed);
			this._toast(_('Cell Lock Applied'), _('Modem locked to %s and saved to Carrier settings.').format(target), 'info', 4500);
		}, this)).catch(L.bind(function(err) {
			this._busy = false;
			if (btn) { btn.disabled = false; btn.textContent = _('Lock Cell'); }
			this._toast(_('Cell Lock Failed'), String(err.message || err), 'danger', 5500);
		}, this));
	},

	_handleUnlock: function(ev) {
		if (this._busy) return;
		var btn = ev && ev.currentTarget ? ev.currentTarget : null;
		this._busy = true;
		if (btn) { btn.disabled = true; btn.textContent = _('Unlocking…'); }
		fs.exec('/usr/bin/x28-rflog', ['--unlock']).then(L.bind(function(r) {
			this._busy = false;
			try { this._sync(JSON.parse((r && r.stdout) || '{}')); } catch (e) {}
			this._toast(_('Cell Lock Removed'), _('Modem unlocked and returned to automatic cell selection.'), 'info', 4500);
		}, this)).catch(L.bind(function(err) {
			this._busy = false;
			if (btn) { btn.disabled = false; btn.textContent = _('Unlock'); }
			this._toast(_('Unlock Failed'), String(err.message || err), 'danger', 5500);
		}, this));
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
			this._toast(null, _('Captured live RF + direct WAN speed snapshot for current Band/PCI.'), 'info', 4500);
		}, this)).catch(L.bind(function(err) {
			this._busy = false;
			this._snapBtn.disabled = false;
			this._snapBtn.textContent = _('Capture RF & Speed Snapshot');
			this._toast(null, _('Snapshot failed: %s').format(err.message || err), 'danger', 5500);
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
			this._toast(null, en === '1'
				? _('Background RF logging enabled.')
				: _('Background RF logging disabled.'), 'info', 4500);
		}, this)).catch(L.bind(function(err) {
			this._busy = false;
			this._enChk.disabled = false;
			this._enChk.checked = (en !== '1');
			this._toast(null, String(err.message || err), 'danger', 5500);
		}, this));
	},

	_handleClear: function() {
		if (this._busy) return;
		this._busy = true;
		fs.exec('/usr/bin/x28-rflog', ['--clear']).then(L.bind(this._fetch, this)).then(L.bind(function(d) {
			this._busy = false;
			this._sync(d);
			this._toast(null, _('RF history cleared.'), 'info', 4500);
		}, this));
	},

	render: function(d) {
		this._kRat = E('strong', { dir: 'ltr', style: 'unicode-bidi:isolate;' }, '—');
		this._kBand = E('strong', { dir: 'ltr', style: 'unicode-bidi:isolate;' }, '—');
		this._kCell = E('div', { class: 'nilia-rf-kpi-row' }, E('span', { class: 'nilia-rf-kpi-val' }, '—'));
		this._kRsrp = E('div', { class: 'nilia-rf-kpi-row' }, E('span', { class: 'nilia-rf-kpi-val' }, '—'));
		this._kRsrq = E('div', { class: 'nilia-rf-kpi-row' }, E('span', { class: 'nilia-rf-kpi-val' }, '—'));
		this._kLock = E('div', {}, E('strong', {}, '—'));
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
				E('th', { class: 'th nilia-pw2b-num' }, _('Samples')),
				E('th', { class: 'th' }, _('Action'))
			])),
			this._advBody
		]);

		var nbTable = E('table', { class: 'table nilia-pw2b-table' }, [
			E('thead', {}, E('tr', { class: 'tr table-titles' }, [
				E('th', { class: 'th' }, _('Neighbor Band')),
				E('th', { class: 'th nilia-pw2b-num' }, _('EARFCN : PCI')),
				E('th', { class: 'th' }, _('RSRP')),
				E('th', { class: 'th nilia-pw2b-num' }, _('RSRQ')),
				E('th', { class: 'th' }, _('Action'))
			])),
			this._nbBody
		]);

		var viewNode = E('div', { class: 'cbi-map nilia-pw2b-page' }, [
			E('h2', {}, _('5G / LTE Signal History & Band/PCI Advisor')),
			E('div', { class: 'cbi-map-descr' },
				_('Logs 24-hour serving cell RSRP/RSRQ every 5 minutes and ranks every Band + PCI you test with direct WAN latency and throughput.')),
			E('div', { class: 'cbi-section nilia-pw2b-card' }, [
				E('div', { class: 'nilia-pw2b-topbar' }, [
					E('div', { style: 'display:flex;flex-direction:column;gap:4px;' }, [
						E('label', { class: 'nilia-pw2b-autolabel' }, [this._enChk, E('span', {}, _('Background Logging'))]),
						E('span', { class: 'nilia-pw2b-stat-sub' }, _('Samples signal in RAM every 5 min (~0.05% CPU, ~14 KB RAM, zero data/speed test).'))
					]),
					E('div', { class: 'nilia-pw2b-controls', style: 'gap:12px;' }, [
						this._snapBtn,
						E('button', { type: 'button', class: 'btn cbi-button cbi-button-remove nilia-pw2b-btn', click: L.bind(this._handleClear, this) }, _('Clear History'))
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
			E('div', { class: 'nilia-pw2b-stat-sub', style: 'margin-bottom:8px;' },
				_('Passive 5-minute samples record signal (RSRP/RSRQ) only. Click "Capture RF & Speed Snapshot" above to run a manual direct Ping & Download test on the active cell.')),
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
