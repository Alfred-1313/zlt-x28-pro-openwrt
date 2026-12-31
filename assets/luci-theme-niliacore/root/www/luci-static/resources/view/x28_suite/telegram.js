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

	_handleSave: function() {
		if (this._busy) return;
		var tok = this._tokIn.value.trim();
		if (tok && !this._tokenEdited) {
			// Ignore passive browser fills. Never replace a bot token with
			// the password used to sign in to the router.
			tok = '';
			this._tokIn.value = '';
		}
		if (tok && !/^[0-9]+:[A-Za-z0-9_-]+$/.test(tok)) {
			this._toast('توکن ربات معتبر نیست. برای حفظ توکن فعلی، کادر را خالی بگذارید.', 'warning', 5500);
			return;
		}
		if (this._enChk.checked && this._commands.checked &&
				((!tok && !this._hasToken) || !/^[1-9][0-9]*$/.test(this._chatIn.value.trim()) ||
				 this._apiIn.value.trim().replace(/\/$/, '') !== 'https://api.telegram.org')) {
			this._toast('برای فرمان‌ها، توکن، شناسهٔ مثبت چت خصوصی و API رسمی تلگرام لازم است.', 'warning', 5500);
			return;
		}
		if (this._enChk.checked &&
				((!tok && !this._hasToken) || !/^-?[1-9][0-9]*$/.test(this._chatIn.value.trim()))) {
			this._toast('برای ارسال پیام، توکن ربات و Chat ID عددی معتبر لازم است.', 'warning', 5500);
			return;
		}
		if (!/^(?:5[5-9]|[6-9][0-9]|100)$/.test(this._thIn.value)) {
			this._toast('حد دما باید عدد صحیح بین ۵۵ و ۱۰۰ درجه باشد.', 'warning', 5500);
			return;
		}
		this._busy = true;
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
			String(this._thIn.value || '82'),
			this._commands.checked ? '1' : '0'
		];
		fs.exec('/usr/bin/x28-tgbot', args).then(L.bind(function(r) {
			this._busy = false;
			try {
				var st = JSON.parse(r.stdout || '{}');
				if (st.error === 'sms_schedule_failed' || st.sms_schedule === 'missing' || st.command_schedule === 'missing' || st.alerts_schedule === 'missing') {
					this._toast('زمان‌بندی ربات کامل نشد. تنظیمات ربات و سرویس cron را بررسی کنید.', 'danger', 7000);
					return;
				}
				if (r.code !== 0 || typeof st.enabled !== 'boolean') throw new Error();
				// The worker reads UCI back after saving. Verify the submitted
				// values against that response before displaying success.
				var keys = ['alert_sms', 'alert_quota', 'alert_wan', 'alert_failover', 'alert_temp', 'alert_new_client'];
				if (st.enabled !== (args[1] === '1') || st.commands !== (args[12] === '1') ||
						st.chat_id !== args[3] || st.api_base !== args[4].replace(/\/$/, '') ||
						st.temp_threshold !== Number(args[11]) || (tok && !st.has_token) ||
						keys.some(function(key, i) { return st[key] !== (args[i + 5] === '1'); })) throw new Error();
				this._hasToken = !!st.has_token;
				this._schedule.textContent = this._scheduleText(st);
				this._savedChat = st.chat_id;
				this._savedApi = this._apiIn.value.trim();
				if (this._hasToken) {
					this._tokIn.value = '';
					this._tokenEdited = false;
					this._tokIn.placeholder = _('Saved (leave blank to keep current token)');
				}
			} catch (e) {
				this._toast('ذخیرهٔ تنظیمات ربات تأیید نشد. Chat ID و نشانی API را بررسی کنید.', 'danger', 6500);
				return;
			}
			this._toast(_('Telegram Bot & Alert settings saved (config protected 0600).'), 'info', 4500);
		}, this)).catch(L.bind(function(err) {
			this._busy = false;
			this._toast(_('Save failed: %s').format(err.message || err), 'danger', 5500);
		}, this));
	},

	_scheduleText: function(st) {
		if (st.alerts_schedule === 'missing') return 'زمان‌بندی هشدارها فعال نیست. تنظیمات را ذخیره کنید.';
		if (st.alerts_schedule === 'alerts' || st.alerts_schedule === 'suite') return 'بررسی خودکار هر دقیقه';
		return st.alerts_schedule === 'off' ? 'هشدارهای خودکار خاموش‌اند' : 'زمان‌بندی نامشخص';
	},

	_alertCard: function(input, kind, icon, title, hint) {
		var self = this;
		var button = E('button', {
			type: 'button', class: 'btn cbi-button cbi-button-neutral',
			'data-preview': kind, 'aria-label': 'ارسال نمونهٔ ' + title,
			style: 'min-height:30px;padding:4px 10px;font-size:12px;white-space:nowrap;',
			click: function() {
				if (self._busy) return;
				if (!self._hasToken || self._tokIn.value.trim() || !self._savedChat ||
						self._chatIn.value.trim() !== self._savedChat || self._apiIn.value.trim() !== self._savedApi) {
					self._toast('ابتدا تنظیمات اتصال ربات را ذخیره کنید.', 'warning', 5000);
					return;
				}
				self._busy = button.disabled = true;
				button.textContent = 'در حال ارسال…';
				fs.exec('/usr/bin/x28-tgbot', ['--preview', kind]).then(function(r) {
					if (r.code !== 0 || !JSON.parse(r.stdout || '{}').ok) throw new Error();
					self._toast('تلگرام نمونهٔ «' + title + '» را پذیرفت.', 'info', 4000);
				}).catch(function() {
					self._toast('ارسال نمونه تأیید نشد. اتصال ربات را بررسی کنید.', 'danger', 5500);
				}).then(function() {
					self._busy = button.disabled = false;
					button.textContent = 'ارسال نمونه';
				});
			}
		}, 'ارسال نمونه');
		return E('div', { style: 'display:flex;flex-direction:column;gap:10px;border:1px solid var(--nilia-border-subtle);border-radius:14px;padding:14px;min-width:0;' }, [
			E('label', { class: 'nilia-pw2b-autolabel' }, [input, E('span', {}, title)]),
			E('div', { class: 'nilia-pw2b-stat-sub', style: 'flex:1;white-space:normal;line-height:1.8;' }, hint),
			E('div', { style: 'display:flex;align-items:center;justify-content:space-between;gap:6px;' }, [
				E('span', { 'aria-hidden': 'true', style: 'font-size:18px;' }, icon), button
			])
		]);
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
		this._tokenEdited = false;
		this._tokIn = E('input', {
			id: 'tg_tok', type: 'password', name: 'telegram_bot_token', autocomplete: 'new-password',
			form: 'x28-token-form', readonly: 'readonly',
			class: 'cbi-input-text nilia-suite-wide',
			placeholder: this._hasToken ? _('Saved (leave blank to keep current token)') : '123456789:ABCdef...'
		});
		this._tokIn.addEventListener('focus', L.bind(function() {
			this._tokIn.readOnly = false;
		}, this));
		this._tokIn.addEventListener('input', L.bind(function() {
			if (document.activeElement === this._tokIn) this._tokenEdited = true;
		}, this));
		this._tokIn.addEventListener('blur', L.bind(function() {
			this._tokIn.readOnly = true;
		}, this));
		this._chatIn = E('input', {
			id: 'tg_chat', type: 'text', autocomplete: 'off',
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
			class: 'cbi-input-text nilia-suite-wide',
			value: String(st.temp_threshold || 82)
		});

		this._aSms = E('input', { id: 'tg_sms', type: 'checkbox', checked: (st.alert_sms !== false) ? 'checked' : null });
		this._commands = E('input', { id: 'tg_commands', type: 'checkbox', checked: st.commands ? 'checked' : null });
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


		this._savedChat = st.chat_id;
		this._savedApi = this._apiIn.value.trim();
		this._schedule = E('span', { class: 'nilia-pw2b-stat-sub', role: 'status' }, this._scheduleText(st));
		var cmds = [
			['/status', _('Uptime, RAM, SoC temperature, WAN IP & PassWall 2 status')],
			['/signal', _('Live 5G/LTE RAT, Band, EARFCN, PCI, RSRP & RSRQ')],
			['/quota', _('SIM monthly data usage, days left & top 3 LAN talkers')],
			['/balance', 'استعلام ماندهٔ بسته از ایرانسل، همراه اول یا رایتل'],
			['/sms', 'نمایش پنج پیامک دریافتی اخیر در چت خصوصی'],
			['/bench', _('Show latest Proxy Stability server ranking')],
			['/bench_run', _('Start a 30s parallel Instagram/YouTube proxy benchmark')],
			['/switch', 'انتخاب بهترین سرور سالم آزمون آخر با حفظ قوانین مسیریابی'],
			['/id', 'نمایش شناسهٔ چت خصوصی مجاز'],
			['/reboot_confirm', 'راه‌اندازی مجدد مودم با تأیید دوباره طی ۶۰ ثانیه']
		];

		return E('div', { class: 'cbi-map nilia-pw2b-page' }, [
			E('form', { id: 'x28-token-form', hidden: 'hidden', autocomplete: 'off',
				submit: function(ev) { ev.preventDefault(); } }),
			E('h2', {}, _('اس ام اس فوروارد تلگرام')),
			E('div', { class: 'cbi-map-descr' },
				_('پیامک‌های سیم‌کارت را به تلگرام فوروارد کن و هشدارهای مودم را در همان گفت‌وگو دریافت کن. فقط Chat ID مجاز پیام دریافت می‌کند.')),
			E('div', { class: 'cbi-section nilia-pw2b-card' }, [
				E('div', { class: 'nilia-pw2b-topbar', style: 'margin-bottom:16px;padding-bottom:12px;border-bottom:1px solid var(--nilia-border-subtle);' }, [
					E('div', { class: 'nilia-pw2b-stat' }, [
						E('span', { class: 'nilia-pw2b-stat-lbl' }, _('مسیر تلگرام از طریق PassWall2')),
						E('div', { class: 'nilia-qov-nums' }, [this._routeBadge]),
						this._routeMeta
					])
				]),
				E('div', { class: 'nilia-suite-formgrid' }, [
					E('label', { class: 'nilia-pw2b-autolabel nilia-suite-span2' }, [this._enChk, E('span', {}, _('فعال‌سازی اس ام اس فوروارد تلگرام و هشدارها'))]),
					E('label', { class: 'nilia-suite-field' }, [E('span', {}, _('Bot Token (@BotFather)')), this._tokIn]),
					E('div', { class: 'nilia-suite-field' }, [
						E('label', { for: 'tg_chat' }, _('Allowed Chat ID')),
						this._chatIn,
						E('span', { class: 'nilia-pw2b-stat-sub', style: 'margin-top:4px;' },
							_('Chat ID را به‌صورت دستی وارد کنید.'))
					]),
					E('label', { class: 'nilia-suite-field' }, [E('span', {}, _('Telegram API Base (optional Worker/Mirror)')), this._apiIn]),
					E('label', { class: 'nilia-suite-field' }, [E('span', {}, _('Thermal Alert Threshold (°C)')), this._thIn])
				]),
				E('div', { style: 'display:flex;align-items:center;gap:12px;flex-wrap:wrap;justify-content:space-between;margin-top:20px;' }, [
					E('label', { class: 'nilia-pw2b-autolabel' }, [this._commands, E('span', {}, 'دریافت فرمان از چت خصوصی تلگرام')]),
					this._schedule
				]),
				E('div', { class: 'nilia-suite-checks-grid' }, [
					this._alertCard(this._aSms, 'sms', '📩', _('فوروارد پیامک سیم‌کارت به تلگرام'), 'پیامک‌های تازه را با شماره و نام فرستنده دریافت می‌کنید.'),
					this._alertCard(this._aQuota, 'quota', '📊', 'هشدار حجم ' + (st.quota_warn || 80) + '٪ و ' + (st.quota_crit || 95) + '٪',
						st.quota_ready ? 'در هر دوره، یک هشدار برای هر حد مصرف.' : 'برای هشدار واقعی، شمارندهٔ ماهانه را فعال و سقف مصرف را ثبت کنید.'),
					this._alertCard(this._aFail, 'failover', '🔀', 'تغییر سرور PassWall 2', 'تغییر خروجی مسیر فعال را گزارش می‌دهد. این گزینه سرور را عوض نمی‌کند.'),
					this._alertCard(this._aTemp, 'temp', '🌡️', 'دمای بالا', 'اگر دما به حد تعیین‌شده برسد، هر ۲ دقیقه یک هشدار می‌گیرید.'),
					this._alertCard(this._aCli, 'client', '📱', 'دستگاه جدید ناشناس', 'وقتی مودم برای اولین بار به یک دستگاه تازه آدرس DHCP می‌دهد.'),
					this._alertCard(this._aWan, 'wan', '🌐', 'وضعیت اتصال WAN', 'قطع و بازگشت مسیر IPv4 را گزارش می‌دهد. پیام قطع ممکن است پس از اتصال برسد.')
				]),
				E('p', { class: 'nilia-pw2b-stat-sub' }, '«ارسال نمونه» با دادهٔ ساختگی انجام می‌شود و تنظیمات یا اتصال را تغییر نمی‌دهد.'),
				E('div', { class: 'nilia-form-footer' }, [
					E('div', { class: 'nilia-form-footer-start' }, [
						E('button', { type: 'button', class: 'btn cbi-button cbi-button-positive important nilia-pw2b-btn', click: L.bind(this._handleSave, this) }, _('Save Settings')),
						this._testBtn,
						this._checkBtn
					])
				])
			]),
			E('h3', { class: 'nilia-suite-subhead' }, _('Supported Bot Commands')),
			E('p', { class: 'nilia-pw2b-stat-sub' }, 'از ربات اختصاصی بدون وب‌هوک استفاده کنید. پس از فعال‌سازی، در چت خصوصی مجاز /start را بفرستید. فعال شدن فرمان‌ها تا یک دقیقه طول می‌کشد.'),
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
