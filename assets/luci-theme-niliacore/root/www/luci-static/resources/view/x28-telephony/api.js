// SPDX-License-Identifier: GPL-2.0-only
'use strict';
'require view';
'require fs';
'require ui';
'require dom';

function sms(args) {
	return fs.exec('/usr/sbin/x28-sms', args).then(function(res) {
		var out = null;
		try { out = JSON.parse((res && res.stdout) || ''); } catch (e) {}
		if (!res || res.code !== 0 || out === null)
			throw new Error((out && out.error) || (res && res.stderr) || _('The command failed'));
		return out;
	});
}

function showToast(title, message, kind, timeoutMs) {
	var children = [];
	if (title) children.push(E('h4', {}, title));
	children.push(E('p', {}, message));
	var el = E('div', {
		class: 'alert-message ' + (kind || 'info'),
		'data-proton-managed': 'true',
		'data-proton-timeout': String(timeoutMs || 4500)
	}, children);
	document.body.appendChild(el);
}

function copyText(text, successTitle, successMsg) {
	var onOk = function() {
		showToast(successTitle, successMsg, 'info', 3500);
	};
	var fallback = function() {
		var ok = false;
		try {
			var ta = document.createElement('textarea');
			ta.value = text;
			ta.setAttribute('readonly', '');
			ta.style.position = 'fixed';
			ta.style.top = '-9999px';
			ta.style.opacity = '0';
			document.body.appendChild(ta);
			ta.select();
			ta.setSelectionRange(0, text.length);
			ok = document.execCommand('copy');
			document.body.removeChild(ta);
		} catch (e) {}
		if (ok) {
			onOk();
		} else {
			showToast(_('Copy Failed'), _('Clipboard is unavailable in this browser context.'), 'warning', 4500);
		}
	};
	if (window.isSecureContext && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
		navigator.clipboard.writeText(text).then(onOk, fallback);
	} else {
		fallback();
	}
}

function formatCreated(sec) {
	if (!sec) return '—';
	return new Date(sec * 1000).toLocaleString([], {
		year: 'numeric',
		month: 'short',
		day: '2-digit',
		hour: '2-digit',
		minute: '2-digit'
	});
}

return view.extend({
	_keys: [],
	_webhookUrl: '',
	_busyKey: false,
	_busyHook: false,

	load: function() {
		return Promise.all([
			sms(['keys']).catch(function() { return []; }),
			sms(['webhook']).catch(function() { return { url: '' }; })
		]);
	},

	_updateHookBadge: function() {
		if (!this._hookBadge) return;
		var active = !!(this._webhookUrl && this._webhookUrl.trim());
		this._hookBadge.textContent = active ? _('Enabled') : _('Disabled');
		this._hookBadge.className = 'nilia-pw2b-badge ' + (active ? 'nilia-pw2b-ok' : 'nilia-pw2b-neutral');
		if (this._clearHookBtn) this._clearHookBtn.disabled = !active;
	},

	_renderKeys: function() {
		if (!this._tbody) return;
		var self = this;
		if (this._keysCountBadge) this._keysCountBadge.textContent = String(this._keys.length);

		if (!this._keys.length) {
			dom.content(this._tbody, [
				E('tr', { class: 'tr placeholder' }, [
					E('td', { class: 'td', colspan: '4' }, _('No API keys created yet. Generate a key above to enable HTTP API access.'))
				])
			]);
			return;
		}

		dom.content(this._tbody, this._keys.map(function(k) {
			var revBtn = E('button', {
				type: 'button',
				class: 'btn cbi-button cbi-button-remove nilia-pw2b-use',
				click: function() { self._handleRevoke(k, revBtn); }
			}, _('Revoke'));

			return E('tr', { class: 'tr' }, [
				E('td', { class: 'td' }, [
					E('span', {
						class: 'nilia-pw2b-title',
						dir: 'auto',
						'data-nilia-no-i18n': 'true'
					}, k.label)
				]),
				E('td', { class: 'td nilia-pw2b-num', dir: 'ltr' }, [
					E('code', { 'data-nilia-no-i18n': 'true' }, (k.id || '') + '…')
				]),
				E('td', {
					class: 'td nilia-pw2b-num',
					dir: 'ltr',
					'data-nilia-no-i18n': 'true'
				}, formatCreated(k.created)),
				E('td', { class: 'td nilia-pw2b-act-col' }, [revBtn])
			]);
		}));
	},

	_refreshKeys: function() {
		var self = this;
		return sms(['keys']).then(function(keys) {
			self._keys = Array.isArray(keys) ? keys : [];
			self._renderKeys();
		});
	},

	_showNewKeyPanel: function(label, keyValue) {
		if (!this._revealWrap) return;
		var self = this;
		this._revealWrap.style.display = '';
		dom.content(this._revealWrap, [
			E('div', { class: 'nilia-ota-notes-head', style: 'flex-wrap:wrap' }, [
				E('div', { class: 'nilia-pw2b-controls' }, [
					E('span', { class: 'nilia-ota-notes-title' }, _('New API Key')),
					E('span', { class: 'nilia-pw2b-badge nilia-pw2b-warn' }, _('Shown Once')),
					E('span', { class: 'nilia-pw2b-meta', dir: 'auto', 'data-nilia-no-i18n': 'true' }, label)
				]),
				E('div', { class: 'nilia-pw2b-controls' }, [
					E('button', {
						type: 'button',
						class: 'btn cbi-button cbi-button-positive important nilia-pw2b-use',
						click: function() {
							copyText(keyValue, _('API Key Copied'), _('Keep this key secret. It cannot be viewed again after dismissal.'));
						}
					}, _('Copy Key')),
					E('button', {
						type: 'button',
						class: 'btn cbi-button cbi-button-neutral nilia-pw2b-use',
						click: function() {
							self._revealWrap.style.display = 'none';
							dom.content(self._revealWrap, []);
						}
					}, _('Dismiss'))
				])
			]),
			E('div', { class: 'nilia-ota-notes-body' }, [
				E('p', { class: 'nilia-ota-notes-p' }, _('Copy this API key now. Only its SHA-256 hash is stored on the router, so it cannot be recovered later.')),
				E('pre', {
					dir: 'ltr',
					'data-nilia-no-i18n': 'true',
					style: 'margin:0;padding:10px 12px;border-radius:var(--nilia-radius-sm);background:var(--nilia-surface-card);border:1px solid var(--nilia-border-subtle);user-select:all;word-break:break-all;white-space:pre-wrap;font-family:var(--nilia-font-mono);font-size:13px;color:var(--nilia-accent)'
				}, keyValue)
			])
		]);
	},

	_handleCreateKey: function() {
		var self = this;
		if (this._busyKey) return;
		var label = (this._labelIn ? this._labelIn.value : '').trim();
		if (!label || label.length > 40) {
			showToast(_('Invalid Key Label'), _('Enter a name for this API key (1 to 40 characters).'), 'warning', 4000);
			if (this._labelIn) this._labelIn.focus();
			return;
		}
		this._busyKey = true;
		if (this._createBtn) this._createBtn.disabled = true;

		return sms(['key-add', label]).then(function(res) {
			if (self._labelIn) self._labelIn.value = '';
			self._showNewKeyPanel(label, res.key || '');
			showToast(_('API Key Created'), _('Copy your new API key for "%s" now — it is shown only once.').format(label), 'info', 5000);
			return self._refreshKeys();
		}).catch(function(err) {
			showToast(_('Key Creation Failed'), err.message || _('The command failed'), 'danger', 5000);
		}).then(function() {
			self._busyKey = false;
			if (self._createBtn) self._createBtn.disabled = false;
		});
	},

	_handleRevoke: function(keyObj, btn) {
		var self = this;
		if (btn) btn.disabled = true;
		return sms(['key-del', keyObj.id]).then(function() {
			showToast(_('API Key Revoked'), _('Key "%s" has been revoked immediately.').format(keyObj.label || keyObj.id), 'info', 4000);
			return self._refreshKeys();
		}).catch(function(err) {
			if (btn) btn.disabled = false;
			showToast(_('Revoke Failed'), err.message || _('The command failed'), 'danger', 5000);
		});
	},

	_handleSaveHook: function(forceClear) {
		var self = this;
		if (this._busyHook) return;
		var url = forceClear ? '' : (this._hookIn ? this._hookIn.value.trim() : '');
		if (url && !/^https?:\/\/\S+$/i.test(url)) {
			showToast(_('Invalid Webhook URL'), _('The webhook URL must start with http:// or https://'), 'warning', 4500);
			if (this._hookIn) this._hookIn.focus();
			return;
		}
		this._busyHook = true;
		if (this._saveHookBtn) this._saveHookBtn.disabled = true;
		if (this._clearHookBtn) this._clearHookBtn.disabled = true;

		return sms(['webhook', url]).then(function() {
			self._webhookUrl = url;
			if (self._hookIn) self._hookIn.value = url;
			self._updateHookBadge();
			showToast(
				url ? _('Webhook Saved') : _('Webhook Disabled'),
				url ? _('Incoming SMS messages will be POSTed as JSON to your webhook URL.') : _('Incoming SMS webhook forwarding has been turned off.'),
				'info',
				4000
			);
		}).catch(function(err) {
			showToast(_('Save Failed'), err.message || _('The command failed'), 'danger', 5000);
		}).then(function() {
			self._busyHook = false;
			if (self._saveHookBtn) self._saveHookBtn.disabled = false;
			self._updateHookBadge();
		});
	},

	render: function(data) {
		var self = this;
		var base = location.origin + '/cgi-bin/x28-telephony/messages';
		this._keys = Array.isArray(data[0]) ? data[0] : [];
		this._webhookUrl = (data[1] && data[1].url) ? String(data[1].url) : '';

		this._keysCountBadge = E('span', { class: 'nilia-pw2b-badge nilia-pw2b-neutral nilia-pw2b-num' }, String(this._keys.length));
		this._labelIn = E('input', {
			type: 'text',
			dir: 'auto',
			maxlength: 40,
			class: 'cbi-input-text',
			'aria-label': _('API Key Name'),
			placeholder: _('Used by (e.g. Home Assistant, n8n)'),
			keydown: function(ev) {
				if (ev.key === 'Enter') {
					ev.preventDefault();
					self._handleCreateKey();
				}
			}
		});
		this._createBtn = E('button', {
			type: 'button',
			class: 'btn cbi-button cbi-button-positive important nilia-pw2b-btn',
			click: function() { self._handleCreateKey(); }
		}, _('Generate API Key'));
		this._revealWrap = E('div', { class: 'nilia-ota-notes', style: 'display:none' });
		this._tbody = E('tbody', {});

		this._hookBadge = E('span', { class: 'nilia-pw2b-badge nilia-pw2b-neutral' }, _('Disabled'));
		this._hookIn = E('input', {
			type: 'url',
			dir: 'ltr',
			class: 'cbi-input-text',
			'aria-label': _('Webhook URL'),
			placeholder: 'http://192.168.70.10:8080/sms',
			value: this._webhookUrl,
			keydown: function(ev) {
				if (ev.key === 'Enter') {
					ev.preventDefault();
					self._handleSaveHook(false);
				}
			}
		});
		this._saveHookBtn = E('button', {
			type: 'button',
			class: 'btn cbi-button cbi-button-positive important nilia-pw2b-btn',
			click: function() { self._handleSaveHook(false); }
		}, _('Save'));
		this._clearHookBtn = E('button', {
			type: 'button',
			class: 'btn cbi-button cbi-button-neutral nilia-pw2b-btn',
			click: function() { self._handleSaveHook(true); }
		}, _('Disable'));

		var curlSnippet = [
			'# List all messages (JSON)',
			'curl -k -H "Authorization: Bearer $KEY" ' + base,
			'',
			'# Send an SMS (JSON payload)',
			'curl -k -H "Authorization: Bearer $KEY" -H "Content-Type: application/json" \\',
			'  -d \'{"to":"+989121234567","text":"Hello from X28 Pro"}\' ' + base,
			'',
			'# Send an SMS (URL-encoded form)',
			'curl -k -H "Authorization: Bearer $KEY" \\',
			'  --data-urlencode "to=+989121234567" --data-urlencode "text=Hello" ' + base
		].join('\n');

		this._renderKeys();
		this._updateHookBadge();

		return E('div', { class: 'cbi-map nilia-pw2b-page' }, [
			E('h2', {}, _('SMS & SIM Hub — HTTP API & Webhooks')),
			E('div', { class: 'cbi-map-descr' },
				_('Allow trusted devices on your LAN (Home Assistant, n8n, scripts) to read and send SIM SMS via Bearer token authentication. Maximum 30 outgoing SMS per hour.')),
			E('div', { class: 'cbi-section nilia-pw2b-card' }, [
				E('div', { class: 'nilia-pw2b-topbar' }, [
					E('div', { class: 'nilia-pw2b-stat' }, [
						E('span', { class: 'nilia-pw2b-stat-lbl' }, _('API Endpoint')),
						E('code', {
							dir: 'ltr',
							'data-nilia-no-i18n': 'true',
							style: 'font-size:13px;word-break:break-all'
						}, base),
						E('span', { class: 'nilia-pw2b-stat-sub' }, _('Rate limit: 30 outgoing messages per hour (shared with LuCI).'))
					]),
					E('div', { class: 'nilia-pw2b-controls' }, [
						E('button', {
							type: 'button',
							class: 'btn cbi-button cbi-button-neutral nilia-pw2b-btn',
							click: function() {
								copyText(base, _('Endpoint Copied'), _('API endpoint URL copied to clipboard.'));
							}
						}, _('Copy URL')),
						E('a', { class: 'btn cbi-button cbi-button-action nilia-pw2b-btn', href: L.url('admin/services/telephony/messages') }, _('Messages')),
						E('a', { class: 'btn cbi-button cbi-button-neutral nilia-pw2b-btn', href: L.url('admin/services/telephony/contacts') }, _('Phone Book'))
					])
				])
			]),
			E('h3', { class: 'nilia-suite-subhead' }, _('Webhook URL')),
			E('div', { class: 'cbi-section nilia-pw2b-card' }, [
				E('div', { class: 'nilia-pw2b-topbar', style: 'margin-bottom:12px' }, [
					E('span', { class: 'nilia-pw2b-stat-sub' }, _('Each received SMS is posted as JSON (HTTP POST) to this address once all parts arrive. Leave empty to turn off.')),
					this._hookBadge
				]),
				E('div', { class: 'nilia-tel-form' }, [
					this._hookIn,
					this._saveHookBtn,
					this._clearHookBtn
				])
			]),
			E('h3', { class: 'nilia-suite-subhead' }, _('API Keys')),
			E('div', { class: 'cbi-section nilia-pw2b-card', style: 'margin-bottom:12px' }, [
				E('div', { class: 'nilia-pw2b-topbar', style: 'margin-bottom:12px' }, [
					E('span', { class: 'nilia-pw2b-stat-sub' }, _('Generate a dedicated Bearer token for each integration. Keys are stored as SHA-256 hashes.')),
					this._keysCountBadge
				]),
				E('div', { class: 'nilia-tel-form' }, [
					this._labelIn,
					this._createBtn
				]),
				this._revealWrap
			]),
			E('div', { class: 'cbi-section nilia-pw2b-table-wrap' }, [
				E('table', { class: 'table nilia-pw2b-table' }, [
					E('thead', {}, [
						E('tr', { class: 'tr table-titles' }, [
							E('th', { class: 'th' }, _('Name')),
							E('th', { class: 'th nilia-pw2b-num' }, _('Key ID')),
							E('th', { class: 'th nilia-pw2b-num' }, _('Created')),
							E('th', { class: 'th nilia-pw2b-act-col' }, _('Actions'))
						])
					]),
					this._tbody
				])
			]),
			E('h3', { class: 'nilia-suite-subhead' }, _('API Usage Examples')),
			E('div', { class: 'cbi-section nilia-pw2b-card' }, [
				E('div', { class: 'nilia-ota-notes', style: 'margin-top:0' }, [
					E('div', { class: 'nilia-ota-notes-head' }, [
						E('span', { class: 'nilia-ota-notes-title' }, _('curl Quick Reference')),
						E('button', {
							type: 'button',
							class: 'btn cbi-button cbi-button-neutral nilia-pw2b-use',
							click: function() {
								copyText(curlSnippet, _('Snippet Copied'), _('curl API usage snippet copied to clipboard.'));
							}
						}, _('Copy'))
					]),
					E('div', { class: 'nilia-ota-notes-body' }, [
						E('p', { class: 'nilia-ota-notes-p' }, _('The router HTTPS certificate is self-signed, so include -k when testing with curl.')),
						E('pre', {
							dir: 'ltr',
							'data-nilia-no-i18n': 'true',
							style: 'margin:0;padding:12px;border-radius:var(--nilia-radius-sm);background:var(--nilia-surface-card);border:1px solid var(--nilia-border-subtle);white-space:pre-wrap;word-break:break-all;font-family:var(--nilia-font-mono);font-size:12.5px;line-height:1.55;color:var(--nilia-fg)'
						}, curlSnippet)
					])
				])
			])
		]);
	},

	handleSave: null,
	handleSaveApply: null,
	handleReset: null
});
