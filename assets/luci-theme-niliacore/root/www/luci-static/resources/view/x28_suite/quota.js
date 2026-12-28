'use strict';
'require view';
'require dom';
'require fs';
'require ui';

function fmtBytes(b) {
	b = Number(b || 0);
	if (b >= 1073741824) return (b / 1073741824).toFixed(2) + ' GB';
	if (b >= 1048576) return (b / 1048576).toFixed(1) + ' MB';
	if (b >= 1024) return (b / 1024).toFixed(0) + ' KB';
	return b + ' B';
}

function fmtRate(bps) {
	bps = Number(bps || 0) * 8;
	if (bps >= 1000000) return (bps / 1000000).toFixed(2) + ' Mbps';
	if (bps >= 1000) return (bps / 1000).toFixed(0) + ' Kbps';
	return bps + ' bps';
}

return view.extend({
	_pollTimer: null,
	_busy: false,

	load: function() {
		return this._fetch();
	},

	_fetch: function() {
		return fs.exec('/usr/bin/x28-quota', ['--status']).then(function(r) {
			try { return JSON.parse((r && r.stdout) || '{}'); } catch (e) { return {}; }
		}).catch(function() { return {}; });
	},

	_sync: function(q) {
		if (!q) return;
		var pct = Math.min(100, Math.max(0, Number(q.used_pct || 0)));
		var tone = (q.level === 'crit') ? 'bad' : ((q.level === 'warn') ? 'warn' : 'ok');

		if (this._usedVal) this._usedVal.textContent = '%s / %d GB'.format(Number(q.used_gb || 0).toFixed(2), q.cap_gb || 100);
		if (this._pctBadge) {
			this._pctBadge.textContent = pct.toFixed(1) + '%';
			this._pctBadge.className = 'nilia-pw2b-badge nilia-pw2b-' + tone;
		}
		if (this._fillEl) {
			this._fillEl.className = 'nilia-qov-fill is-' + tone;
			this._fillEl.style.transform = 'scaleX(' + (pct / 100) + ')';
		}
		if (this._dlVal) this._dlVal.textContent = Number(q.rx_gb || 0).toFixed(2) + ' GB';
		if (this._ulVal) this._ulVal.textContent = Number(q.tx_gb || 0).toFixed(2) + ' GB';
		if (this._avgVal) this._avgVal.textContent = Number(q.daily_avg_gb || 0).toFixed(2) + ' GB/day';
		if (this._resetVal) this._resetVal.textContent = (q.next_reset || '-') + ' (' + (q.days_left || 0) + 'd)';
		if (this._rateVal) this._rateVal.textContent = '↓ ' + fmtRate(q.rx_rate_bps) + ' · ↑ ' + fmtRate(q.tx_rate_bps);

		if (this._tbody) {
			var talkers = Array.isArray(q.talkers) ? q.talkers : [];
			var rows = [];
			if (!talkers.length) {
				rows.push(E('tr', { class: 'tr placeholder' }, [
					E('td', { class: 'td', colspan: '6' }, _('No LAN client traffic recorded yet by nlbwmon.'))
				]));
			} else {
				var maxB = Math.max(1, talkers[0].total_bytes || 1);
				talkers.forEach(function(t, i) {
					var share = Math.max(4, Math.round(((t.total_bytes || 0) / maxB) * 100));
					rows.push(E('tr', { class: 'tr' }, [
						E('td', { class: 'td nilia-pw2b-num' }, String(i + 1)),
						E('td', { class: 'td' }, [
							E('div', { class: 'nilia-pw2b-name' }, [
								E('span', { class: 'nilia-pw2b-title' }, t.host || t.ip),
								E('span', { class: 'nilia-pw2b-meta' }, (t.ip || '') + ' · ' + (t.mac || ''))
							])
						]),
						E('td', { class: 'td nilia-pw2b-num' }, fmtBytes(t.rx_bytes)),
						E('td', { class: 'td nilia-pw2b-num' }, fmtBytes(t.tx_bytes)),
						E('td', { class: 'td nilia-pw2b-num' }, E('strong', {}, fmtBytes(t.total_bytes))),
						E('td', { class: 'td nilia-suite-barcell' }, [
							E('div', { class: 'nilia-pw2b-prog-track' }, [
								E('div', { class: 'nilia-qov-fill is-ok', style: 'transform:scaleX(' + (share / 100) + ')' })
							])
						])
					]));
				});
			}
			dom.content(this._tbody, rows);
		}
	},

	_handleSave: function() {
		if (this._busy) return;
		this._busy = true;
		var args = [
			'--save',
			this._enChk.checked ? '1' : '0',
			String(this._capIn.value || '100'),
			String(this._dayIn.value || '1'),
			String(this._warnIn.value || '80'),
			String(this._critIn.value || '95'),
			this._ovChk.checked ? '1' : '0'
		];
		fs.exec('/usr/bin/x28-quota', args).then(L.bind(function(r) {
			this._busy = false;
			try { this._sync(JSON.parse(r.stdout || '{}')); } catch (e) {}
			ui.addNotification(null, E('p', _('SIM monthly quota settings saved.')), 'info');
		}, this)).catch(L.bind(function(err) {
			this._busy = false;
			ui.addNotification(null, E('p', _('Save failed: %s').format(err.message || err)), 'danger');
		}, this));
	},

	_handleReset: function() {
		if (this._busy) return;
		this._busy = true;
		fs.exec('/usr/bin/x28-quota', ['--reset']).then(L.bind(function(r) {
			this._busy = false;
			try { this._sync(JSON.parse(r.stdout || '{}')); } catch (e) {}
			ui.addNotification(null, E('p', _('Current billing-cycle counters reset to 0 GB.')), 'info');
		}, this)).catch(L.bind(function(err) {
			this._busy = false;
			ui.addNotification(null, E('p', _('Reset failed: %s').format(err.message || err)), 'danger');
		}, this));
	},

	render: function(q) {
		q = q || {};
		this._usedVal = E('strong', { class: 'nilia-suite-hero-val' }, '—');
		this._pctBadge = E('span', { class: 'nilia-pw2b-badge nilia-pw2b-ok' }, '0%');
		this._fillEl = E('div', { class: 'nilia-qov-fill is-ok' });
		this._dlVal = E('strong', {}, '—');
		this._ulVal = E('strong', {}, '—');
		this._avgVal = E('strong', {}, '—');
		this._resetVal = E('strong', {}, '—');
		this._rateVal = E('span', { class: 'nilia-pw2b-stat-sub' }, '');

		this._enChk = E('input', { id: 'x28q_en', type: 'checkbox', checked: (q.enabled !== false) ? 'checked' : null });
		this._ovChk = E('input', { id: 'x28q_ov', type: 'checkbox', checked: (q.show_overview !== false) ? 'checked' : null });
		this._capIn = E('input', { id: 'x28q_cap', type: 'number', min: '1', max: '10000', class: 'cbi-input-text nilia-suite-num', value: String(q.cap_gb || 100) });
		this._dayIn = E('input', { id: 'x28q_day', type: 'number', min: '1', max: '28', class: 'cbi-input-text nilia-suite-num', value: String(q.reset_day || 1) });
		this._warnIn = E('input', { id: 'x28q_warn', type: 'number', min: '10', max: '99', class: 'cbi-input-text nilia-suite-num', value: String(q.warn_pct || 80) });
		this._critIn = E('input', { id: 'x28q_crit', type: 'number', min: '20', max: '100', class: 'cbi-input-text nilia-suite-num', value: String(q.crit_pct || 95) });

		this._tbody = E('tbody', {});
		var table = E('table', { class: 'table nilia-pw2b-table' }, [
			E('thead', {}, E('tr', { class: 'tr table-titles' }, [
				E('th', { class: 'th nilia-pw2b-num' }, '#'),
				E('th', { class: 'th' }, _('Device')),
				E('th', { class: 'th nilia-pw2b-num' }, _('Download')),
				E('th', { class: 'th nilia-pw2b-num' }, _('Upload')),
				E('th', { class: 'th nilia-pw2b-num' }, _('Total')),
				E('th', { class: 'th' }, _('Share'))
			])),
			this._tbody
		]);

		var viewNode = E('div', { class: 'cbi-map nilia-pw2b-page' }, [
			E('h2', {}, _('SIM Monthly Data Quota & Top Talkers')),
			E('div', { class: 'cbi-map-descr' },
				_('Tracks cellular WAN monthly data usage with flash-friendly persistence and live per-device bandwidth ranking via nlbwmon.')),
			E('div', { class: 'cbi-section nilia-pw2b-card' }, [
				E('div', { class: 'nilia-qov-head' }, [
					E('div', { class: 'nilia-qov-nums' }, [this._usedVal, this._pctBadge]),
					this._rateVal
				]),
				E('div', { class: 'nilia-pw2b-prog-track nilia-qov-track' }, [this._fillEl]),
				E('div', { class: 'nilia-suite-kpis' }, [
					E('div', { class: 'nilia-suite-kpi' }, [E('span', { class: 'nilia-pw2b-stat-lbl' }, _('Download')), this._dlVal]),
					E('div', { class: 'nilia-suite-kpi' }, [E('span', { class: 'nilia-pw2b-stat-lbl' }, _('Upload')), this._ulVal]),
					E('div', { class: 'nilia-suite-kpi' }, [E('span', { class: 'nilia-pw2b-stat-lbl' }, _('Daily Average')), this._avgVal]),
					E('div', { class: 'nilia-suite-kpi' }, [E('span', { class: 'nilia-pw2b-stat-lbl' }, _('Next Cycle Reset')), this._resetVal])
				]),
				E('div', { class: 'nilia-suite-formrow' }, [
					E('label', { class: 'nilia-suite-field' }, [E('span', {}, _('Package Cap (GB)')), this._capIn]),
					E('label', { class: 'nilia-suite-field' }, [E('span', {}, _('Reset Day (1–28)')), this._dayIn]),
					E('label', { class: 'nilia-suite-field' }, [E('span', {}, _('Warn %')), this._warnIn]),
					E('label', { class: 'nilia-suite-field' }, [E('span', {}, _('Critical %')), this._critIn]),
					E('label', { class: 'nilia-pw2b-autolabel' }, [this._enChk, E('span', {}, _('Track Quota'))]),
					E('label', { class: 'nilia-pw2b-autolabel' }, [this._ovChk, E('span', {}, _('Show on Overview'))]),
					E('div', { class: 'nilia-pw2b-controls' }, [
						E('button', { type: 'button', class: 'btn cbi-button cbi-button-positive important nilia-pw2b-btn', click: L.bind(this._handleSave, this) }, _('Save Settings')),
						E('button', { type: 'button', class: 'btn cbi-button cbi-button-neutral nilia-pw2b-btn', click: L.bind(this._handleReset, this) }, _('Reset Cycle'))
					])
				])
			]),
			E('div', { class: 'cbi-section nilia-pw2b-table-wrap' }, [table])
		]);

		this._sync(q);
		var self = this;
		this._pollTimer = window.setInterval(function() {
			if (!document.body.contains(self._tbody)) {
				window.clearInterval(self._pollTimer);
				return;
			}
			if (!self._busy) self._fetch().then(L.bind(self._sync, self));
		}, 10000);

		return viewNode;
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
