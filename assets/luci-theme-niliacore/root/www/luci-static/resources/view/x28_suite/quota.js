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

var BALANCE_PRESETS = {
	mci: { method: 'sms', sms_to: '8080', sms_text: '0', ussd_code: '*100*10#' },
	irancell: { method: 'ussd', sms_to: '', sms_text: '', ussd_code: '*555*1*4*1#' },
	rightel: { method: 'ussd', sms_to: '', sms_text: '', ussd_code: '*200*5*2#' }
};

function detectPresetKey(b) {
	if (!b) return 'custom';
	if (b.method === 'sms' && b.sms_to === '8080' && b.sms_text === '0') return 'mci';
	if (b.method === 'ussd' && b.ussd_code === '*555*1*4*1#') return 'irancell';
	if (b.method === 'ussd' && b.ussd_code === '*200*5*2#') return 'rightel';
	return 'custom';
}

return view.extend({
	_pollTimer: null,
	_busy: false,
	_balBusy: false,

	load: function() {
		return Promise.all([
			this._fetch(),
			this._fetchBalance()
		]).then(function(res) {
			return { q: res[0] || {}, b: res[1] || {} };
		});
	},

	_toast: function(title, message, kind, timeoutMs) {
		var alert = E('div', {
			class: 'alert-message ' + (kind || 'info'),
			'data-proton-managed': 'true',
			'data-proton-timeout': String(timeoutMs || 5000)
		}, [
			E('h4', {}, title),
			E('p', {}, message)
		]);
		document.body.appendChild(alert);
	},

	_fetch: function() {
		return fs.exec('/usr/bin/x28-quota', ['--status']).then(function(r) {
			try { return JSON.parse((r && r.stdout) || '{}'); } catch (e) { return {}; }
		}).catch(function() { return {}; });
	},

	_fetchBalance: function() {
		return fs.exec('/usr/bin/x28-balance', ['--status']).then(function(r) {
			try { return JSON.parse((r && r.stdout) || '{}'); } catch (e) { return {}; }
		}).catch(function() { return {}; });
	},

	_sync: function(q) {
		if (!q) return;
		var capGb = Number(q.cap_gb || 0);
		var isUnlim = !(capGb > 0);
		var pct = isUnlim ? 0 : Math.min(100, Math.max(0, Number(q.used_pct || 0)));
		var tone = isUnlim ? 'ok' : ((q.level === 'crit') ? 'bad' : ((q.level === 'warn') ? 'warn' : 'ok'));

		if (this._usedVal) this._usedVal.textContent = isUnlim
			? '%s GB'.format(Number(q.used_gb || 0).toFixed(2))
			: '%s / %d GB'.format(Number(q.used_gb || 0).toFixed(2), capGb);
		if (this._pctBadge) {
			this._pctBadge.textContent = isUnlim ? _('Unlimited') : (pct.toFixed(1) + '%');
			this._pctBadge.className = 'nilia-pw2b-badge nilia-pw2b-' + (isUnlim ? 'neutral' : tone);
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
					var hostTitle = t.host || t.ip || '—';
					var isGuestIp = String(t.ip || '').indexOf('192.168.79.') === 0;
					var subParts = [];
					if (t.ip && t.ip !== hostTitle) subParts.push(t.ip);
					if (t.mac) subParts.push(t.mac);
					rows.push(E('tr', { class: 'tr' }, [
						E('td', { class: 'td nilia-pw2b-num' }, String(i + 1)),
						E('td', { class: 'td nilia-quota-dev-cell' }, [
							E('div', { class: 'nilia-pw2b-name' }, [
								E('div', { class: 'nilia-quota-dev-head' }, [
									E('span', { class: 'nilia-pw2b-title', dir: 'ltr', style: 'unicode-bidi:isolate' }, hostTitle),
									isGuestIp ? E('span', { class: 'nilia-pw2b-badge nilia-pw2b-accent' }, _('Guest')) : ''
								]),
								subParts.length ? E('span', { class: 'nilia-pw2b-meta', dir: 'ltr', style: 'unicode-bidi:isolate' }, subParts.join(' · ')) : ''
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

	_updateBalanceModeVisibility: function() {
		var mode = this._balMethodSel ? this._balMethodSel.value : 'sms';
		var isSms = (mode !== 'ussd');
		if (this._balSmsToWrap) this._balSmsToWrap.style.display = isSms ? '' : 'none';
		if (this._balSmsTextWrap) this._balSmsTextWrap.style.display = isSms ? '' : 'none';
		if (this._balUssdWrap) this._balUssdWrap.style.display = isSms ? 'none' : '';
	},

	_syncBalance: function(b, syncInputs) {
		b = b || {};
		this._lastBal = b;

		if (this._balCarrierBadge) {
			var parts = [];
			if (b.carrier) parts.push(b.carrier);
			if (b.mccmnc) parts.push(b.mccmnc);
			if (b.rat) parts.push(b.rat);
			this._balCarrierBadge.textContent = parts.length ? parts.join(' · ') : _('Modem Detecting…');
			this._balCarrierBadge.className = 'nilia-pw2b-badge nilia-pw2b-' + (b.mccmnc ? 'accent' : 'neutral');
		}

		if (this._balMeta) {
			this._balMeta.textContent = b.checked_at
				? _('Last checked: %s').format(b.checked_at)
				: _('Check live carrier balance via SMS, USSD, or zero-cost inbox scan.');
		}

		if (this._balRemVal) {
			if (b.remaining_gb !== undefined && b.remaining_gb !== null && b.remaining_gb !== '') {
				this._balRemVal.textContent = Number(b.remaining_gb).toFixed(2) + ' GB';
			} else {
				this._balRemVal.textContent = '—';
			}
		}

		if (this._balExpVal) {
			this._balExpVal.textContent = b.expire_date ? String(b.expire_date) : '—';
		}

		if (this._balMethodVal) {
			var lm = b.last_method || b.method || '';
			var lmLabel = lm === 'ussd' ? _('USSD Code')
				: (lm === 'scan-inbox' ? _('Scan Inbox SMS')
				: (lm === 'sms' ? _('SMS Inquiry') : '—'));
			this._balMethodVal.textContent = lmLabel;
		}

		if (this._balStateBadge) {
			if (b.checked_at) {
				if (b.last_ok) {
					this._balStateBadge.textContent = _('Verified');
					this._balStateBadge.className = 'nilia-pw2b-badge nilia-pw2b-ok';
				} else {
					this._balStateBadge.textContent = _('Attention Needed');
					this._balStateBadge.className = 'nilia-pw2b-badge nilia-pw2b-warn';
				}
			} else {
				this._balStateBadge.textContent = _('Not Checked');
				this._balStateBadge.className = 'nilia-pw2b-badge nilia-pw2b-neutral';
			}
		}

		if (syncInputs) {
			if (this._balMethodSel) this._balMethodSel.value = (b.method === 'ussd') ? 'ussd' : 'sms';
			if (this._balSmsToIn) this._balSmsToIn.value = b.sms_to || '';
			if (this._balSmsTextIn) this._balSmsTextIn.value = b.sms_text || '';
			if (this._balUssdIn) this._balUssdIn.value = b.ussd_code || '';
			if (this._balPresetSel) this._balPresetSel.value = detectPresetKey(b);
			this._updateBalanceModeVisibility();
		}

		if (this._balReplyBox) {
			var raw = (b.raw_text || '').trim();
			var note = (b.note || '').trim();
			if (!raw && !note) {
				this._balReplyBox.style.display = 'none';
				dom.content(this._balReplyBox, []);
			} else {
				this._balReplyBox.style.display = '';
				var bodyNodes = [];
				if (note) {
					bodyNodes.push(E('p', { class: 'nilia-ota-notes-p' }, E('strong', {}, note)));
				}
				if (raw) {
					bodyNodes.push(E('p', {
						class: 'nilia-ota-notes-p',
						dir: 'auto',
						style: 'white-space:pre-wrap'
					}, raw));
				}
				var headMeta = [];
				if (b.sender) headMeta.push(b.sender);
				if (b.checked_at) headMeta.push(b.checked_at);
				dom.content(this._balReplyBox, [
					E('div', { class: 'nilia-ota-notes-head' }, [
						E('span', { class: 'nilia-ota-notes-title' }, _('Carrier Reply')),
						E('span', { class: 'nilia-pw2b-stat-sub' }, headMeta.join(' · '))
					]),
					E('div', { class: 'nilia-ota-notes-body' }, bodyNodes)
				]);
			}
		}
	},

	_setBalanceBusy: function(busy, activeLabel) {
		this._balBusy = busy;
		if (this._balCheckBtn) {
			this._balCheckBtn.disabled = busy;
			this._balCheckBtn.textContent = (busy && activeLabel === 'check')
				? _('Checking Carrier…')
				: _('Check Carrier Balance');
		}
		if (this._balScanBtn) {
			this._balScanBtn.disabled = busy;
			this._balScanBtn.textContent = (busy && activeLabel === 'scan')
				? _('Scanning Inbox…')
				: _('Scan Inbox SMS (Free)');
		}
		if (this._balSaveBtn) {
			this._balSaveBtn.disabled = busy;
		}
	},

	_handlePresetChange: function() {
		var key = this._balPresetSel ? this._balPresetSel.value : 'custom';
		var p = BALANCE_PRESETS[key];
		if (p) {
			if (this._balMethodSel) this._balMethodSel.value = p.method;
			if (this._balSmsToIn) this._balSmsToIn.value = p.sms_to;
			if (this._balSmsTextIn) this._balSmsTextIn.value = p.sms_text;
			if (this._balUssdIn) this._balUssdIn.value = p.ussd_code;
			this._updateBalanceModeVisibility();
		}
	},

	_handleBalanceSave: function() {
		if (this._balBusy) return;
		this._setBalanceBusy(true, 'save');
		var args = [
			'--save',
			String((this._balMethodSel && this._balMethodSel.value) || 'sms'),
			String((this._balSmsToIn && this._balSmsToIn.value) || '').trim(),
			String((this._balSmsTextIn && this._balSmsTextIn.value) || '').trim(),
			String((this._balUssdIn && this._balUssdIn.value) || '').trim()
		];
		fs.exec('/usr/bin/x28-balance', args).then(L.bind(function(r) {
			this._setBalanceBusy(false);
			var d = {};
			try { d = JSON.parse((r && r.stdout) || '{}'); } catch (e) {}
			if (r.code !== 0 || d.ok === false) {
				this._toast(_('Save Preset Failed'), String(d.error || r.stderr || _('Invalid carrier balance settings.')), 'danger', 5000);
				return;
			}
			this._syncBalance(d, true);
			this._toast(_('Preset Saved'), _('Carrier balance inquiry preset saved.'), 'info', 5000);
		}, this)).catch(L.bind(function(err) {
			this._setBalanceBusy(false);
			this._toast(_('Save Preset Failed'), String(err.message || err), 'danger', 5000);
		}, this));
	},

	_handleBalanceScan: function() {
		if (this._balBusy) return;
		this._setBalanceBusy(true, 'scan');
		fs.exec('/usr/bin/x28-balance', ['--scan-inbox']).then(L.bind(function(r) {
			var res = {};
			try { res = JSON.parse((r && r.stdout) || '{}'); } catch (e) {}
			return this._fetchBalance().then(L.bind(function(st) {
				this._setBalanceBusy(false);
				this._syncBalance(st, false);
				if (res.found) {
					var summary = (res.remaining_gb != null)
						? _('Found %s GB remaining in carrier SMS.').format(Number(res.remaining_gb).toFixed(2))
						: _('Found carrier balance SMS in inbox.');
					this._toast(_('Inbox Balance Found'), summary, 'info', 5000);
				} else {
					this._toast(_('Inbox Scan Complete'), _('No carrier balance SMS found in inbox yet.'), 'warning', 5000);
				}
			}, this));
		}, this)).catch(L.bind(function(err) {
			this._setBalanceBusy(false);
			this._toast(_('Inbox Scan Failed'), String(err.message || err), 'danger', 5000);
		}, this));
	},

	_handleBalanceCheck: function() {
		if (this._balBusy) return;
		var mode = (this._balMethodSel && this._balMethodSel.value) || 'sms';
		var args;
		if (mode === 'ussd') {
			var code = String((this._balUssdIn && this._balUssdIn.value) || '').trim();
			if (!code) {
				this._toast(_('USSD Code Required'), _('Enter a valid USSD code such as *555*1*4*1#.'), 'warning', 5000);
				return;
			}
			args = ['--check-ussd', code];
		} else {
			var to = String((this._balSmsToIn && this._balSmsToIn.value) || '').trim();
			var txt = String((this._balSmsTextIn && this._balSmsTextIn.value) || '').trim();
			if (!to || !txt) {
				this._toast(_('SMS Details Required'), _('Enter both the carrier Shortcode and Message Text.'), 'warning', 5000);
				return;
			}
			args = ['--check-sms', to, txt];
		}

		this._setBalanceBusy(true, 'check');
		fs.exec('/usr/bin/x28-balance', args).then(L.bind(function(r) {
			var res = {};
			try { res = JSON.parse((r && r.stdout) || '{}'); } catch (e) {}
			return this._fetchBalance().then(L.bind(function(st) {
				this._setBalanceBusy(false);
				this._syncBalance(st, false);
				if (res.ok) {
					var msg = (res.remaining_gb != null)
						? _('Remaining carrier volume: %s GB').format(Number(res.remaining_gb).toFixed(2))
						: _('Carrier reply received.');
					this._toast(_('Carrier Balance Updated'), msg, 'info', 5000);
				} else if (res.sms_only) {
					this._toast(_('USSD Unavailable (SMS-Only)'), String(res.error || _('Modem is registered in SMS-only mode.')), 'warning', 5000);
				} else {
					this._toast(_('Carrier Balance Check'), String(res.error || r.stderr || _('No balance reply received.')), 'warning', 5000);
				}
			}, this));
		}, this)).catch(L.bind(function(err) {
			this._setBalanceBusy(false);
			this._toast(_('Carrier Check Failed'), String(err.message || err), 'danger', 5000);
		}, this));
	},

	_handleSave: function() {
		if (this._busy) return;
		this._busy = true;
		var args = [
			'--save',
			this._enChk.checked ? '1' : '0',
			String(this._capIn.value === '' ? '0' : this._capIn.value),
			String(this._dayIn.value || '1'),
			String(this._warnIn.value || '80'),
			String(this._critIn.value || '95'),
			this._ovChk.checked ? '1' : '0'
		];
		fs.exec('/usr/bin/x28-quota', args).then(L.bind(function(r) {
			this._busy = false;
			try { this._sync(JSON.parse(r.stdout || '{}')); } catch (e) {}
			this._toast(_('Quota Settings Saved'), _('SIM monthly quota settings saved.'), 'info', 5000);
		}, this)).catch(L.bind(function(err) {
			this._busy = false;
			this._toast(_('Save Failed'), _('Save failed: %s').format(err.message || err), 'danger', 5000);
		}, this));
	},

	_handleReset: function() {
		if (this._busy) return;
		this._busy = true;
		fs.exec('/usr/bin/x28-quota', ['--reset']).then(L.bind(function(r) {
			this._busy = false;
			try { this._sync(JSON.parse(r.stdout || '{}')); } catch (e) {}
			this._toast(_('Cycle Reset'), _('Current billing-cycle counters reset to 0 GB.'), 'info', 5000);
		}, this)).catch(L.bind(function(err) {
			this._busy = false;
			this._toast(_('Reset Failed'), _('Reset failed: %s').format(err.message || err), 'danger', 5000);
		}, this));
	},

	render: function(data) {
		var q = (data && data.q) || {};
		var b = (data && data.b) || {};

		this._usedVal = E('strong', { class: 'nilia-suite-hero-val' }, '—');
		this._pctBadge = E('span', { class: 'nilia-pw2b-badge nilia-pw2b-ok' }, '0%');
		this._fillEl = E('div', { class: 'nilia-qov-fill is-ok' });
		this._dlVal = E('strong', {}, '—');
		this._ulVal = E('strong', {}, '—');
		this._avgVal = E('strong', {}, '—');
		this._resetVal = E('strong', {}, '—');
		this._rateVal = E('span', { class: 'nilia-pw2b-stat-sub' }, '');

		this._enChk = E('input', { id: 'x28q_en', type: 'checkbox', checked: (q.enabled === true) ? 'checked' : null });
		this._ovChk = E('input', { id: 'x28q_ov', type: 'checkbox', checked: (q.show_overview === true) ? 'checked' : null });
		this._capIn = E('input', { id: 'x28q_cap', type: 'number', min: '0', max: '100000', placeholder: '0', class: 'cbi-input-text nilia-suite-num', value: String(q.cap_gb != null ? q.cap_gb : 0) });
		this._dayIn = E('input', { id: 'x28q_day', type: 'number', min: '1', max: '28', class: 'cbi-input-text nilia-suite-num', value: String(q.reset_day || 1) });
		this._warnIn = E('input', { id: 'x28q_warn', type: 'number', min: '10', max: '99', class: 'cbi-input-text nilia-suite-num', value: String(q.warn_pct || 80) });
		this._critIn = E('input', { id: 'x28q_crit', type: 'number', min: '20', max: '100', class: 'cbi-input-text nilia-suite-num', value: String(q.crit_pct || 95) });

		// Carrier Balance Check (SMS & USSD) controls
		this._balCarrierBadge = E('span', { class: 'nilia-pw2b-badge nilia-pw2b-neutral' }, '—');
		this._balMeta = E('span', { class: 'nilia-pw2b-stat-sub' }, '');
		this._balRemVal = E('strong', { class: 'nilia-suite-hero-val' }, '—');
		this._balExpVal = E('strong', {}, '—');
		this._balMethodVal = E('strong', {}, '—');
		this._balStateBadge = E('span', { class: 'nilia-pw2b-badge nilia-pw2b-neutral' }, _('Not Checked'));
		this._balReplyBox = E('div', { class: 'nilia-ota-notes', style: 'display:none' }, []);

		this._balPresetSel = E('select', {
			id: 'x28b_preset',
			class: 'cbi-input-select nilia-pw2b-sel',
			change: L.bind(this._handlePresetChange, this)
		}, [
			E('option', { value: 'mci' }, _('MCI / Hamrah-e-Aval (SMS 0 -> 8080)')),
			E('option', { value: 'irancell' }, _('Irancell (USSD *555*1*4*1#)')),
			E('option', { value: 'rightel' }, _('Rightel (USSD *200*5*2#)')),
			E('option', { value: 'custom' }, _('Custom SMS / USSD'))
		]);

		this._balMethodSel = E('select', {
			id: 'x28b_method',
			class: 'cbi-input-select nilia-pw2b-sel',
			change: L.bind(function() {
				if (this._balPresetSel) this._balPresetSel.value = 'custom';
				this._updateBalanceModeVisibility();
			}, this)
		}, [
			E('option', { value: 'sms' }, _('SMS Inquiry')),
			E('option', { value: 'ussd' }, _('USSD Code'))
		]);

		this._balSmsToIn = E('input', {
			id: 'x28b_to',
			type: 'text',
			dir: 'ltr',
			maxlength: '20',
			placeholder: '8080',
			class: 'cbi-input-text nilia-suite-num',
			input: L.bind(function() { if (this._balPresetSel) this._balPresetSel.value = 'custom'; }, this)
		});

		this._balSmsTextIn = E('input', {
			id: 'x28b_text',
			type: 'text',
			maxlength: '64',
			placeholder: '0',
			class: 'cbi-input-text nilia-suite-num',
			input: L.bind(function() { if (this._balPresetSel) this._balPresetSel.value = 'custom'; }, this)
		});

		this._balUssdIn = E('input', {
			id: 'x28b_ussd',
			type: 'text',
			dir: 'ltr',
			maxlength: '32',
			placeholder: '*555*1*4*1#',
			class: 'cbi-input-text nilia-pw2b-sel',
			input: L.bind(function() { if (this._balPresetSel) this._balPresetSel.value = 'custom'; }, this)
		});

		this._balSmsToWrap = E('label', { class: 'nilia-suite-field' }, [E('span', {}, _('Shortcode')), this._balSmsToIn]);
		this._balSmsTextWrap = E('label', { class: 'nilia-suite-field' }, [E('span', {}, _('Message Text')), this._balSmsTextIn]);
		this._balUssdWrap = E('label', { class: 'nilia-suite-field' }, [E('span', {}, _('USSD Code')), this._balUssdIn]);

		this._balCheckBtn = E('button', {
			type: 'button',
			class: 'btn cbi-button cbi-button-positive important nilia-pw2b-btn',
			click: L.bind(this._handleBalanceCheck, this)
		}, _('Check Carrier Balance'));

		this._balScanBtn = E('button', {
			type: 'button',
			class: 'btn cbi-button cbi-button-action nilia-pw2b-btn',
			click: L.bind(this._handleBalanceScan, this)
		}, _('Scan Inbox SMS (Free)'));

		this._balSaveBtn = E('button', {
			type: 'button',
			class: 'btn cbi-button cbi-button-neutral nilia-pw2b-btn',
			click: L.bind(this._handleBalanceSave, this)
		}, _('Save Preset'));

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
				E('div', { class: 'nilia-form-grid-4' }, [
					E('label', { class: 'nilia-suite-field' }, [E('span', {}, _('Package Cap (GB, 0 = Unlimited)')), this._capIn]),
					E('label', { class: 'nilia-suite-field' }, [E('span', {}, _('Reset Day (1–28)')), this._dayIn]),
					E('label', { class: 'nilia-suite-field' }, [E('span', {}, _('Warn %')), this._warnIn]),
					E('label', { class: 'nilia-suite-field' }, [E('span', {}, _('Critical %')), this._critIn])
				]),
				E('div', { class: 'nilia-form-toggles' }, [
					E('label', { class: 'nilia-pw2b-autolabel' }, [this._enChk, E('span', {}, _('Track Quota'))]),
					E('label', { class: 'nilia-pw2b-autolabel' }, [this._ovChk, E('span', {}, _('Show on Overview'))])
				]),
				E('div', { class: 'nilia-form-footer' }, [
					E('div', { class: 'nilia-form-footer-start' }, [
						E('button', { type: 'button', class: 'btn cbi-button cbi-button-positive important nilia-pw2b-btn', click: L.bind(this._handleSave, this) }, _('Save Settings'))
					]),
					E('div', { class: 'nilia-form-footer-end' }, [
						E('button', { type: 'button', class: 'btn cbi-button cbi-button-remove nilia-pw2b-btn', click: L.bind(this._handleReset, this) }, _('Reset Cycle'))
					])
				])
			]),
			E('h3', { class: 'nilia-suite-subhead' }, _('Carrier Balance Check (SMS & USSD)')),
			E('div', { class: 'cbi-section nilia-pw2b-card' }, [
				E('div', { class: 'nilia-pw2b-topbar' }, [
					E('div', { class: 'nilia-pw2b-stat' }, [
						E('span', { class: 'nilia-pw2b-stat-lbl' }, _('Detected Carrier & Network')),
						E('div', { class: 'nilia-qov-nums' }, [this._balCarrierBadge]),
						this._balMeta
					]),
					E('div', { class: 'nilia-pw2b-controls' }, [
						this._balCheckBtn,
						this._balScanBtn
					])
				]),
				E('div', { class: 'nilia-suite-kpis' }, [
					E('div', { class: 'nilia-suite-kpi' }, [E('span', { class: 'nilia-pw2b-stat-lbl' }, _('Remaining Carrier Volume')), this._balRemVal]),
					E('div', { class: 'nilia-suite-kpi' }, [E('span', { class: 'nilia-pw2b-stat-lbl' }, _('Expiry')), this._balExpVal]),
					E('div', { class: 'nilia-suite-kpi' }, [E('span', { class: 'nilia-pw2b-stat-lbl' }, _('Inquiry Mode')), this._balMethodVal]),
					E('div', { class: 'nilia-suite-kpi' }, [E('span', { class: 'nilia-pw2b-stat-lbl' }, _('Status')), E('div', {}, [this._balStateBadge])])
				]),
				E('div', { class: 'nilia-form-grid-4' }, [
					E('label', { class: 'nilia-suite-field' }, [E('span', {}, _('Carrier Preset')), this._balPresetSel]),
					E('label', { class: 'nilia-suite-field' }, [E('span', {}, _('Mode')), this._balMethodSel]),
					this._balSmsToWrap,
					this._balSmsTextWrap,
					this._balUssdWrap
				]),
				E('div', { class: 'nilia-form-footer' }, [
					E('div', { class: 'nilia-form-footer-start' }, [
						this._balSaveBtn
					])
				]),
				this._balReplyBox
			]),
			E('div', { class: 'cbi-section nilia-pw2b-table-wrap' }, [table])
		]);

		this._sync(q);
		this._syncBalance(b, true);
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
