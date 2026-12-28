'use strict';
'require view';
'require fs';
'require ui';

return view.extend({
	_busy: false,

	load: function() {
		return fs.exec('/usr/bin/x28-tgbot', ['--status']).then(function(r) {
			try { return JSON.parse((r && r.stdout) || '{}'); } catch (e) { return {}; }
		}).catch(function() { return {}; });
	},

	_handleSave: function() {
		if (this._busy) return;
		this._busy = true;
		var tok = this._tokIn.value.trim();
		if (!tok && this._hasToken) tok = '__KEEP__';
		var args = [
			'--save',
			this._enChk.checked ? '1' : '0',
			tok,
			this._chatIn.value.trim(),
			this._apiIn.value.trim() || 'https://api.telegram.org',
			this._aSms.checked ? '1' : '0',
			this._aQuota.checked ? '1' : '0',
			this._aWan.checked ? '1' : '0',
			this._aFail.checked ? '1' : '0',
			this._aTemp.checked ? '1' : '0',
			this._aCli.checked ? '1' : '0',
			String(this._thIn.value || '82')
		];
		fs.exec('/usr/bin/x28-tgbot', args).then(L.bind(function(r) {
			this._busy = false;
			try {
				var st = JSON.parse(r.stdout || '{}');
				this._hasToken = !!st.has_token;
				if (this._hasToken) {
					this._tokIn.value = '';
					this._tokIn.placeholder = _('Saved (leave blank to keep current token)');
				}
			} catch (e) {}
			ui.addNotification(null, E('p', _('Telegram Bot & Alert settings saved (config protected 0600).')), 'info');
		}, this)).catch(L.bind(function(err) {
			this._busy = false;
			ui.addNotification(null, E('p', _('Save failed: %s').format(err.message || err)), 'danger');
		}, this));
	},

	_handleTest: function() {
		if (this._busy) return;
		this._busy = true;
		this._testBtn.disabled = true;
		this._testBtn.textContent = _('Sending…');
		fs.exec('/usr/bin/x28-tgbot', ['--test']).then(L.bind(function(r) {
			this._busy = false;
			this._testBtn.disabled = false;
			this._testBtn.textContent = _('Send Test Alert');
			var d = {};
			try { d = JSON.parse(r.stdout || '{}'); } catch (e) {}
			if (r.code === 0 && d.ok) {
				ui.addNotification(null, E('p', _('Test message delivered to your Telegram chat!')), 'info');
			} else {
				ui.addNotification(null, E('p', d.error || _('Failed to send Telegram message.')), 'danger');
			}
		}, this)).catch(L.bind(function(err) {
			this._busy = false;
			this._testBtn.disabled = false;
			this._testBtn.textContent = _('Send Test Alert');
			ui.addNotification(null, E('p', _('Test failed: %s').format(err.message || err)), 'danger');
		}, this));
	},

	render: function(st) {
		st = st || {};
		this._hasToken = !!st.has_token;

		this._enChk = E('input', { id: 'tg_en', type: 'checkbox', checked: st.enabled ? 'checked' : null });
		this._tokIn = E('input', {
			id: 'tg_tok', type: 'password', autocomplete: 'off',
			class: 'cbi-input-text nilia-suite-wide',
			placeholder: this._hasToken ? _('Saved (leave blank to keep current token)') : '123456789:ABCdef...'
		});
		this._chatIn = E('input', {
			id: 'tg_chat', type: 'text',
			class: 'cbi-input-text nilia-suite-wide',
			value: st.chat_id || '',
			placeholder: _('Numeric Chat ID (strict allowlist)')
		});
		this._apiIn = E('input', {
			id: 'tg_api', type: 'text',
			class: 'cbi-input-text nilia-suite-wide',
			value: st.api_base || 'https://api.telegram.org',
			placeholder: 'https://api.telegram.org'
		});
		this._thIn = E('input', {
			id: 'tg_th', type: 'number', min: '55', max: '100',
			class: 'cbi-input-text nilia-suite-num',
			value: String(st.temp_threshold || 82)
		});

		this._aSms = E('input', { id: 'tg_sms', type: 'checkbox', checked: (st.alert_sms !== false) ? 'checked' : null });
		this._aQuota = E('input', { id: 'tg_q', type: 'checkbox', checked: (st.alert_quota !== false) ? 'checked' : null });
		this._aWan = E('input', { id: 'tg_w', type: 'checkbox', checked: (st.alert_wan !== false) ? 'checked' : null });
		this._aFail = E('input', { id: 'tg_f', type: 'checkbox', checked: (st.alert_failover !== false) ? 'checked' : null });
		this._aTemp = E('input', { id: 'tg_t', type: 'checkbox', checked: (st.alert_temp !== false) ? 'checked' : null });
		this._aCli = E('input', { id: 'tg_c', type: 'checkbox', checked: (st.alert_new_client !== false) ? 'checked' : null });

		this._testBtn = E('button', {
			type: 'button',
			class: 'btn cbi-button cbi-button-action nilia-pw2b-btn',
			click: L.bind(this._handleTest, this)
		}, _('Send Test Alert'));

		var cmds = [
			['/status', _('Uptime, RAM, SoC temperature, WAN IP & PassWall 2 status')],
			['/signal', _('Live 5G/LTE RAT, Band, EARFCN, PCI, RSRP & RSRQ')],
			['/quota', _('SIM monthly data usage, days left & top 3 LAN talkers')],
			['/sms', _('Read latest 5 incoming SIM SMS & OTP verification codes')],
			['/bench', _('Show latest Proxy Stability server ranking')],
			['/bench_run', _('Start a 30s parallel Instagram/YouTube proxy benchmark')],
			['/switch', _('Promote #1 lowest-loss server as Sticky Primary')],
			['/reboot_confirm', _('Safely reboot the modem remotely')]
		];

		return E('div', { class: 'cbi-map nilia-pw2b-page' }, [
			E('h2', {}, _('Telegram Bot, Remote SMS OTP & Alerts')),
			E('div', { class: 'cbi-map-descr' },
				_('Control your modem remotely via Telegram, forward incoming SIM OTP SMS messages automatically, and receive instant alerts on quota, failover, temperature, or new Wi-Fi devices. Strict Chat ID allowlist enforced.')),
			E('div', { class: 'cbi-section nilia-pw2b-card' }, [
				E('div', { class: 'nilia-suite-formgrid' }, [
					E('label', { class: 'nilia-pw2b-autolabel nilia-suite-span2' }, [this._enChk, E('span', {}, _('Enable Telegram Bot & Instant Alerts (1-min cron tick)'))]),
					E('label', { class: 'nilia-suite-field' }, [E('span', {}, _('Bot Token (@BotFather)')), this._tokIn]),
					E('label', { class: 'nilia-suite-field' }, [E('span', {}, _('Allowed Chat ID')), this._chatIn]),
					E('label', { class: 'nilia-suite-field' }, [E('span', {}, _('Telegram API Base (optional Worker/Mirror)')), this._apiIn]),
					E('label', { class: 'nilia-suite-field' }, [E('span', {}, _('Thermal Alert Threshold (°C)')), this._thIn])
				]),
				E('div', { class: 'nilia-pw2b-autorow nilia-suite-checks' }, [
					E('label', { class: 'nilia-pw2b-autolabel' }, [this._aSms, E('span', {}, _('Forward SIM SMS / OTP'))]),
					E('label', { class: 'nilia-pw2b-autolabel' }, [this._aQuota, E('span', {}, _('SIM Quota 80% / 95%'))]),
					E('label', { class: 'nilia-pw2b-autolabel' }, [this._aFail, E('span', {}, _('PassWall 2 Failover'))]),
					E('label', { class: 'nilia-pw2b-autolabel' }, [this._aTemp, E('span', {}, _('High Temperature'))]),
					E('label', { class: 'nilia-pw2b-autolabel' }, [this._aCli, E('span', {}, _('New Unknown Device'))]),
					E('label', { class: 'nilia-pw2b-autolabel' }, [this._aWan, E('span', {}, _('WAN Status'))])
				]),
				E('div', { class: 'nilia-pw2b-autorow' }, [
					E('div', { class: 'nilia-pw2b-controls' }, [
						E('button', { type: 'button', class: 'btn cbi-button cbi-button-positive important nilia-pw2b-btn', click: L.bind(this._handleSave, this) }, _('Save Settings')),
						this._testBtn
					])
				])
			]),
			E('h3', { class: 'nilia-suite-subhead' }, _('Supported Bot Commands')),
			E('div', { class: 'cbi-section nilia-pw2b-table-wrap' }, [
				E('table', { class: 'table nilia-pw2b-table' }, [
					E('thead', {}, E('tr', { class: 'tr table-titles' }, [
						E('th', { class: 'th' }, _('Command')),
						E('th', { class: 'th' }, _('Action'))
					])),
					E('tbody', {}, cmds.map(function(c) {
						return E('tr', { class: 'tr' }, [
							E('td', { class: 'td' }, E('code', {}, c[0])),
							E('td', { class: 'td' }, c[1])
						]);
					}))
				])
			])
		]);
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
