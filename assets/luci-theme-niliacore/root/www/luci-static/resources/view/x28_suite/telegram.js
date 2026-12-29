'use strict';
'require view';
'require fs';
'require ui';

return view.extend({
	_busy: false,

	_toast: function(msg, type, ms) {
		var n = ui.addNotification(null, E('p', msg), type || 'info');
		if (n && ms !== 0) {
			window.setTimeout(function() {
				if (n && n.parentNode) n.parentNode.removeChild(n);
			}, ms || 4500);
		}
		return n;
	},

	load: function() {
		return fs.exec('/usr/bin/x28-tgbot', ['--status']).then(function(r) {
			try { return JSON.parse((r && r.stdout) || '{}'); } catch (e) { return {}; }
		}).catch(function() { return {}; });
	},

	_renderRouteState: function(info) {
		if (!this._routeBadge || !this._routeMeta) return;
		info = info || {};
		if (info.checked) {
			if (info.ok) {
				this._routeBadge.className = 'nilia-pw2b-badge nilia-pw2b-ok';
				this._routeBadge.textContent = info.bot_username
					? ('@' + info.bot_username + ' · ' + _('Connected'))
					: _('Telegram API Reachable');
				var via = (info.route === 'passwall2-tproxy' || info.route === 'passwall2-socks5')
					? _('Routed via PassWall 2')
					: _('Direct WAN');
				this._routeMeta.textContent = via + (info.pw2_node ? (' · ' + info.pw2_node) : '');
			} else {
				this._routeBadge.className = 'nilia-pw2b-badge nilia-pw2b-bad';
				this._routeBadge.textContent = _('Telegram API Unreachable');
				this._routeMeta.textContent = info.error || _('Enable PassWall 2 with Localhost Proxy to bypass Telegram filtering.');
			}
			return;
		}
		if (info.pw2_running && info.pw2_localhost_proxy) {
			this._routeBadge.className = 'nilia-pw2b-badge nilia-pw2b-ok';
			this._routeBadge.textContent = _('PassWall 2 Tunnel Ready');
			this._routeMeta.textContent = _('Router Telegram traffic routes through PassWall 2') + (info.pw2_node ? (' (' + info.pw2_node + ')') : '');
		} else if (info.pw2_running) {
			this._routeBadge.className = 'nilia-pw2b-badge nilia-pw2b-warn';
			this._routeBadge.textContent = _('PassWall 2 Localhost Proxy Off');
			this._routeMeta.textContent = _('Enable Localhost Proxy in PassWall 2 so router Telegram traffic bypasses filtering.');
		} else {
			this._routeBadge.className = 'nilia-pw2b-badge nilia-pw2b-warn';
			this._routeBadge.textContent = _('PassWall 2 Stopped');
			this._routeMeta.textContent = _('In filtered regions, enable PassWall 2 or set a custom HTTPS API mirror.');
		}
	},

	_handleCheck: function() {
		if (this._busy) return;
		this._busy = true;
		this._checkBtn.disabled = true;
		this._checkBtn.textContent = _('Checking…');
		fs.exec('/usr/bin/x28-tgbot', ['--check']).then(L.bind(function(r) {
			this._busy = false;
			this._checkBtn.disabled = false;
			this._checkBtn.textContent = _('Check Connection (PassWall 2)');
			var d = {};
			try { d = JSON.parse((r && r.stdout) || '{}'); } catch (e) {}
			d.checked = true;
			this._renderRouteState(d);
			if (d.ok) {
				this._toast(d.bot_username
					? _('Telegram Bot @%s is reachable via PassWall 2!').format(d.bot_username)
					: _('Telegram API is reachable!'), 'info', 4500);
			} else {
				this._toast(d.error || _('Telegram API check failed.'), 'danger', 6000);
			}
		}, this)).catch(L.bind(function(err) {
			this._busy = false;
			this._checkBtn.disabled = false;
			this._checkBtn.textContent = _('Check Connection (PassWall 2)');
			this._toast(_('Check failed: %s').format(err.message || err), 'danger', 5500);
		}, this));
	},

	_handleDetectChat: function() {
		if (this._busy) return;
		var tok = this._tokIn.value.trim();
		if (!tok && !this._hasToken) {
			this._toast(_('Enter your Bot Token from @BotFather first.'), 'warning', 4500);
			return;
		}
		this._busy = true;
		this._detectBtn.disabled = true;
		this._detectBtn.textContent = _('Detecting…');
		var args = ['--detect-chat', tok || '__KEEP__', this._apiIn.value.trim() || 'https://api.telegram.org'];
		fs.exec('/usr/bin/x28-tgbot', args).then(L.bind(function(r) {
			this._busy = false;
			this._detectBtn.disabled = false;
			this._detectBtn.textContent = _('Detect Chat ID');
			var d = {};
			try { d = JSON.parse((r && r.stdout) || '{}'); } catch (e) {}
			this._renderDetectedChats(d);
		}, this)).catch(L.bind(function(err) {
			this._busy = false;
			this._detectBtn.disabled = false;
			this._detectBtn.textContent = _('Detect Chat ID');
			this._toast(_('Detection failed: %s').format(err.message || err), 'danger', 5500);
		}, this));
	},

	_renderDetectedChats: function(d) {
		if (!this._detectBox) return;
		while (this._detectBox.firstChild) this._detectBox.removeChild(this._detectBox.firstChild);
		if (!d || !d.ok) {
			this._toast((d && d.error) || _('Telegram API check failed.'), 'danger', 6000);
			return;
		}
		var chats = d.chats || [];
		if (!chats.length) {
			var botUser = d.bot_username || '';
			var msgNodes = [];
			if (botUser) {
				msgNodes.push(E('span', {}, _('No messages found yet. Open ')));
				msgNodes.push(E('a', {
					href: 'https://t.me/' + encodeURIComponent(botUser),
					target: '_blank', rel: 'noopener noreferrer',
					dir: 'ltr', style: 'unicode-bidi:isolate;font-weight:600;'
				}, '@' + botUser));
				msgNodes.push(E('span', {}, _(' in Telegram, send /start, then click Detect Chat ID again.')));
			} else {
				msgNodes.push(E('span', {}, _('No messages found yet. Send /start to your bot in Telegram, then click Detect Chat ID again.')));
			}
			this._detectBox.appendChild(E('div', { class: 'nilia-pw2b-stat-sub', style: 'margin-top:6px;' }, msgNodes));
			this._toast(_('Send /start to your bot in Telegram, then click Detect Chat ID again.'), 'warning', 5500);
			return;
		}
		this._chatIn.value = chats[0].id;
		var chips = chats.map(L.bind(function(c) {
			var label = c.id;
			var meta = [];
			if (c.name) meta.push(c.name);
			if (c.username) meta.push('@' + c.username);
			return E('button', {
				type: 'button',
				class: 'btn cbi-button cbi-button-neutral nilia-rf-act-btn',
				style: 'display:inline-flex;align-items:center;gap:6px;',
				click: L.bind(function() {
					this._chatIn.value = c.id;
					this._toast(_('Chat ID %s filled — click Save Settings to apply.').format(c.id), 'info', 4000);
				}, this)
			}, [
				E('code', { dir: 'ltr', style: 'unicode-bidi:isolate;' }, label),
				meta.length ? E('span', { class: 'nilia-pw2b-stat-sub' }, meta.join(' · ')) : ''
			]);
		}, this));
		this._detectBox.appendChild(E('div', {
			style: 'display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:6px;'
		}, [E('span', { class: 'nilia-pw2b-stat-sub' }, _('Detected Chat ID:'))].concat(chips)));
		this._toast(_('Chat ID %s filled — click Save Settings to apply.').format(chats[0].id), 'info', 4500);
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
			this._toast(_('Telegram Bot & Alert settings saved (config protected 0600).'), 'info', 4500);
		}, this)).catch(L.bind(function(err) {
			this._busy = false;
			this._toast(_('Save failed: %s').format(err.message || err), 'danger', 5500);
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
				this._toast(_('Test message delivered to your Telegram chat!'), 'info', 4500);
			} else {
				this._toast(d.error || _('Failed to send Telegram message.'), 'danger', 6000);
			}
		}, this)).catch(L.bind(function(err) {
			this._busy = false;
			this._testBtn.disabled = false;
			this._testBtn.textContent = _('Send Test Alert');
			this._toast(_('Test failed: %s').format(err.message || err), 'danger', 5500);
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

		this._routeBadge = E('span', { class: 'nilia-pw2b-badge nilia-pw2b-neutral' }, '—');
		this._routeMeta = E('span', { class: 'nilia-pw2b-stat-sub' }, '');
		this._renderRouteState(st);

		this._checkBtn = E('button', {
			type: 'button',
			class: 'btn cbi-button cbi-button-neutral nilia-pw2b-btn',
			click: L.bind(this._handleCheck, this)
		}, _('Check Connection (PassWall 2)'));

		this._testBtn = E('button', {
			type: 'button',
			class: 'btn cbi-button cbi-button-action nilia-pw2b-btn',
			click: L.bind(this._handleTest, this)
		}, _('Send Test Alert'));

		this._detectBtn = E('button', {
			type: 'button',
			class: 'btn cbi-button cbi-button-neutral nilia-rf-act-btn',
			style: 'white-space:nowrap;flex-shrink:0;',
			click: L.bind(this._handleDetectChat, this)
		}, _('Detect Chat ID'));

		this._detectBox = E('div', {});

		var cmds = [
			['/status', _('Uptime, RAM, SoC temperature, WAN IP & PassWall 2 status')],
			['/signal', _('Live 5G/LTE RAT, Band, EARFCN, PCI, RSRP & RSRQ')],
			['/quota', _('SIM monthly data usage, days left & top 3 LAN talkers')],
			['/sms', _('Read latest 5 incoming SIM SMS & OTP verification codes')],
			['/bench', _('Show latest Proxy Stability server ranking')],
			['/bench_run', _('Start a 30s parallel Instagram/YouTube proxy benchmark')],
			['/switch', _('Promote #1 lowest-loss server as Sticky Primary')],
			['/id', _('Show your numeric Telegram Chat ID for initial setup')],
			['/reboot_confirm', _('Safely reboot the modem remotely')]
		];

		return E('div', { class: 'cbi-map nilia-pw2b-page' }, [
			E('h2', {}, _('Telegram Bot, Remote SMS OTP & Alerts')),
			E('div', { class: 'cbi-map-descr' },
				_('Control your modem remotely via Telegram, forward incoming SIM OTP SMS messages automatically, and receive instant alerts on quota, failover, temperature, or new Wi-Fi devices. Strict Chat ID allowlist enforced.')),
			E('div', { class: 'cbi-section nilia-pw2b-card' }, [
				E('div', { class: 'nilia-pw2b-topbar', style: 'margin-bottom:14px;padding-bottom:12px;border-bottom:1px solid var(--nilia-border-subtle);' }, [
					E('div', { class: 'nilia-pw2b-stat' }, [
						E('span', { class: 'nilia-pw2b-stat-lbl' }, _('Telegram Routing via PassWall 2')),
						E('div', { class: 'nilia-qov-nums' }, [this._routeBadge]),
						this._routeMeta
					]),
					E('div', { class: 'nilia-pw2b-controls' }, [
						this._checkBtn,
						this._testBtn
					])
				]),
				E('div', { class: 'nilia-suite-formgrid' }, [
					E('label', { class: 'nilia-pw2b-autolabel nilia-suite-span2' }, [this._enChk, E('span', {}, _('Enable Telegram Bot & Instant Alerts (1-min cron tick)'))]),
					E('label', { class: 'nilia-suite-field' }, [E('span', {}, _('Bot Token (@BotFather)')), this._tokIn]),
					E('div', { class: 'nilia-suite-field' }, [
						E('span', {}, _('Allowed Chat ID')),
						E('div', { style: 'display:flex;gap:8px;align-items:center;' }, [this._chatIn, this._detectBtn]),
						E('span', { class: 'nilia-pw2b-stat-sub', style: 'margin-top:4px;' },
							_('Send /start to your bot in Telegram, then click Detect Chat ID to auto-fill it.')),
						this._detectBox
					]),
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
						E('button', { type: 'button', class: 'btn cbi-button cbi-button-positive important nilia-pw2b-btn', click: L.bind(this._handleSave, this) }, _('Save Settings'))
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
