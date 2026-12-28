// SPDX-License-Identifier: GPL-2.0-only
'use strict';
'require view';
'require fs';
'require ui';
'require poll';
'require dom';

var CHUNK = 25;
var HOURLY_LIMIT = 30;
var MAX_PARTS = 10;

var GSM7_BASIC = '@\u00a3$\u00a5\u00e8\u00e9\u00f9\u00ec\u00f2\u00c7\n\u00d8\u00f8\r\u00c5\u00e5\u0394_\u03a6\u0393\u039b\u03a9\u03a0\u03a8\u03a3\u0398\u039e\u00c6\u00e6\u00df\u00c9 !"#\u00a4%&\'()*+,-./0123456789:;<=>?\u00a1ABCDEFGHIJKLMNOPQRSTUVWXYZ\u00c4\u00d6\u00d1\u00dc\u00a7\u00bfabcdefghijklmnopqrstuvwxyz\u00e4\u00f6\u00f1\u00fc\u00e0';
var GSM7_EXT = '\f^{}\\[~]|\u20ac';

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

function createSendIcon() {
	var ns = 'http://www.w3.org/2000/svg';
	var svg = document.createElementNS(ns, 'svg');
	svg.setAttribute('viewBox', '0 0 24 24');
	svg.setAttribute('width', '15');
	svg.setAttribute('height', '15');
	svg.setAttribute('fill', 'none');
	svg.setAttribute('stroke', 'currentColor');
	svg.setAttribute('stroke-width', '2');
	svg.setAttribute('stroke-linecap', 'round');
	svg.setAttribute('stroke-linejoin', 'round');
	svg.setAttribute('aria-hidden', 'true');
	var line = document.createElementNS(ns, 'line');
	line.setAttribute('x1', '22');
	line.setAttribute('y1', '2');
	line.setAttribute('x2', '11');
	line.setAttribute('y2', '13');
	var poly = document.createElementNS(ns, 'polygon');
	poly.setAttribute('points', '22 2 15 22 11 13 2 9 22 2');
	svg.appendChild(line);
	svg.appendChild(poly);
	return svg;
}

function phoneKey(number) {
	return String(number || '').replace(/\D/g, '').slice(-10) || String(number || '');
}

function normalizeDial(raw) {
	return String(raw || '').trim().replace(/[\s\-()]+/g, '');
}

function isDialable(number) {
	return /^\+?\d{3,20}$/.test(String(number || ''));
}

function toAsciiDigits(str) {
	return String(str || '')
		.replace(/[\u06f0-\u06f9]/g, function(ch) { return String(ch.charCodeAt(0) - 0x06f0); })
		.replace(/[\u0660-\u0669]/g, function(ch) { return String(ch.charCodeAt(0) - 0x0660); });
}

function detectOtp(text) {
	var normalized = toAsciiDigits(text);
	if (!normalized) return null;

	/* Mask USSD codes (*555*4#), URLs, dates (2026/01/01 or 1404-10-08), times (12:30), phone numbers (+98... / 09...) */
	var cleaned = normalized
		.replace(/https?:\/\/\S+/gi, ' ')
		.replace(/\*[\d*#]+#/g, ' ')
		.replace(/\b\d{2,4}[/-]\d{1,2}[/-]\d{1,4}\b/g, ' ')
		.replace(/\b\d{1,2}:\d{2}(?::\d{2})?\b/g, ' ')
		.replace(/(?:\+|00)\d{8,15}\b/g, ' ')
		.replace(/\b09\d{9}\b/g, ' ')
		.replace(/\b\d{1,3}(?:,\d{3})+\b/g, ' ');

	/* Priority 1: Explicit OTP / verification keywords (English & Persian) */
	var ctxForward = /(?:otp|passcode|verification\s*code|verify\s*code|security\s*code|login\s*code|auth\s*code|pin|code|token|password|\u06a9\u062f\s*\u062a\u0627\u06cc\u06cc\u062f|\u06a9\u062f\s*\u062a\u0623\u06cc\u06cc\u062f|\u06a9\u062f\s*\u0648\u0631\u0648\u062f|\u06a9\u062f\s*\u0627\u0639\u062a\u0628\u0627\u0631\u0633\u0646\u062c\u06cc|\u0631\u0645\u0632\s*\u06cc\u06a9\u200c?\u0628\u0627\u0631\s*\u0645\u0635\u0631\u0641|\u0631\u0645\u0632\s*\u067e\u0648\u06cc\u0627|\u0631\u0645\u0632\s*\u062f\u0648\u0645|\u0631\u0645\u0632\s*\u0639\u0628\u0648\u0631|\u06a9\u062f|\u0631\u0645\u0632)[^\d\n]{0,28}(?:G-)?(\d{4,8})(?!\d)/i;
	var m1 = cleaned.match(ctxForward);
	if (m1) return m1[1];

	var ctxBackward = /(?:^|[\s:(\[-])(?:G-)?(\d{4,8})(?=[\s.,;:)\]-]|$)[^\n]{0,28}(?:otp|passcode|code|pin|verify|verification|\u06a9\u062f|\u0631\u0645\u0632|\u062a\u0627\u06cc\u06cc\u062f|\u062a\u0623\u06cc\u06cc\u062f|\u0648\u0631\u0648\u062f)/i;
	var m2 = cleaned.match(ctxBackward);
	if (m2) return m2[1];

	/* Priority 2: Standalone 4-8 digit token not adjacent to currency/data units */
	var re = /(?:^|[\s:(\[-])(\d{4,8})(?=$|[\s.,;:)\]-])/g;
	var match;
	while ((match = re.exec(cleaned)) !== null) {
		var after = cleaned.slice(re.lastIndex, re.lastIndex + 16);
		if (/^\s*(?:rials?|irr|tomans?|usd|eur|gb|mb|kb|tb|%|days?|\u0631\u06cc\u0627\u0644|\u062a\u0648\u0645\u0627\u0646|\u062a\u0648\u0645\u0646|\u06af\u06cc\u06af|\u0645\u06af\u0627|\u0631\u0648\u0632)/i.test(after))
			continue;
		return match[1];
	}
	return null;
}

function measureSms(text) {
	var val = String(text || '');
	if (!val.length) {
		return { encoding: 'GSM-7', units: 0, limit: 160, parts: 0, overLimit: false };
	}
	var isGsm = true;
	var septets = 0;
	for (var i = 0; i < val.length; i++) {
		var ch = val.charAt(i);
		if (GSM7_BASIC.indexOf(ch) !== -1) {
			septets += 1;
		} else if (GSM7_EXT.indexOf(ch) !== -1) {
			septets += 2;
		} else {
			isGsm = false;
			break;
		}
	}
	if (isGsm) {
		var gParts = septets <= 160 ? 1 : Math.ceil(septets / 153);
		var gLimit = gParts <= 1 ? 160 : gParts * 153;
		return {
			encoding: 'GSM-7',
			units: septets,
			limit: gLimit,
			parts: gParts,
			overLimit: gParts > MAX_PARTS
		};
	}
	var uLen = val.length;
	var uParts = uLen <= 70 ? 1 : Math.ceil(uLen / 67);
	var uLimit = uParts <= 1 ? 70 : uParts * 67;
	return {
		encoding: 'UCS-2',
		units: uLen,
		limit: uLimit,
		parts: uParts,
		overLimit: uParts > MAX_PARTS
	};
}

function formatTimestamp(sec) {
	if (!sec) return '—';
	var d = new Date(sec * 1000);
	var now = new Date();
	var sameDay = d.toDateString() === now.toDateString();
	var timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
	if (sameDay) return timeStr;
	return d.toLocaleDateString([], { year: 'numeric', month: 'short', day: '2-digit' }) + ' · ' + timeStr;
}

function messagesSignature(list) {
	if (!Array.isArray(list)) return '';
	return list.map(function(m) {
		return (m.ids ? m.ids.join(',') : '') + '|' + m.dir + '|' + m.time + '|' + (m.status || '');
	}).join(';');
}

return view.extend({
	_messages: [],
	_contacts: [],
	_names: {},
	_filterDir: 'all',
	_searchQuery: '',
	_visibleLimit: CHUNK,
	_lastSig: '',
	_polling: false,
	_sending: false,

	load: function() {
		return Promise.all([
			sms(['list']).catch(function() { return []; }),
			sms(['contacts']).catch(function() { return []; })
		]);
	},

	_rebuildContacts: function(contacts) {
		var self = this;
		this._contacts = Array.isArray(contacts)
			? contacts.slice().sort(function(a, b) { return String(a.name || '').localeCompare(String(b.name || '')); })
			: [];
		this._names = {};
		this._contacts.forEach(function(c) {
			self._names[phoneKey(c.number)] = c.name;
		});

		if (this._datalist) {
			dom.content(this._datalist, this._contacts.map(function(c) {
				return E('option', { value: c.number }, c.name + ' (' + c.number + ')');
			}));
		}
		if (this._contactSelect) {
			var current = this._contactSelect.value;
			dom.content(this._contactSelect, [
				E('option', { value: '' }, this._contacts.length ? _('Choose from Phone Book…') : _('Phone Book is empty'))
			].concat(this._contacts.map(function(c) {
				return E('option', { value: c.number, 'data-nilia-no-i18n': 'true' }, c.name + ' (' + c.number + ')');
			})));
			this._contactSelect.value = current || '';
		}
	},

	_updateKpis: function() {
		var total = this._messages.length;
		var incoming = 0;
		var sent = 0;
		var recentSent = 0;
		var cutoff = Math.floor(Date.now() / 1000) - 3600;

		for (var i = 0; i < total; i++) {
			var m = this._messages[i];
			if (m.dir === 'out') {
				sent++;
				if ((m.time || 0) > cutoff) recentSent++;
			} else {
				incoming++;
			}
		}

		if (this._kpiTotal) this._kpiTotal.textContent = String(total);
		if (this._kpiIn) this._kpiIn.textContent = String(incoming);
		if (this._kpiOut) this._kpiOut.textContent = String(sent);
		if (this._kpiRate) this._kpiRate.textContent = recentSent + ' / ' + HOURLY_LIMIT;
		if (this._kpiRateBadge) {
			this._kpiRateBadge.className = 'nilia-pw2b-badge ' + (recentSent >= HOURLY_LIMIT ? 'nilia-pw2b-bad' : (recentSent >= 24 ? 'nilia-pw2b-warn' : 'nilia-pw2b-neutral'));
		}
	},

	_updateCounter: function() {
		if (!this._textInput || !this._charCount || !this._encBadge) return;
		var info = measureSms(this._textInput.value);
		this._encBadge.textContent = info.encoding;
		this._encBadge.className = 'nilia-pw2b-badge ' + (info.overLimit ? 'nilia-pw2b-bad' : (info.encoding === 'UCS-2' ? 'nilia-pw2b-warn' : 'nilia-pw2b-neutral'));
		if (info.units === 0) {
			this._charCount.textContent = _('0 / %d chars').format(info.limit);
		} else if (info.overLimit) {
			this._charCount.textContent = _('%d / %d chars · %d parts (max %d)').format(info.units, info.limit, info.parts, MAX_PARTS);
		} else {
			this._charCount.textContent = _('%d / %d chars · %d %s').format(
				info.units,
				info.limit,
				info.parts,
				info.parts === 1 ? _('SMS') : _('parts')
			);
		}
	},

	_setFilter: function(dir) {
		this._filterDir = dir;
		this._visibleLimit = CHUNK;
		var btns = { all: this._btnAll, in: this._btnIn, out: this._btnOut };
		Object.keys(btns).forEach(function(k) {
			if (!btns[k]) return;
			btns[k].className = 'btn cbi-button nilia-pw2b-use ' + (k === dir ? 'cbi-button-action important' : 'cbi-button-neutral');
		});
		this._renderMessages();
	},

	_replyTo: function(number) {
		if (!this._toInput || !this._textInput) return;
		this._toInput.value = number;
		if (this._contactSelect) this._contactSelect.value = '';
		if (this._composeCard && typeof this._composeCard.scrollIntoView === 'function') {
			this._composeCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
		}
		this._textInput.focus();
	},

	_deleteMessage: function(msg, btn) {
		var self = this;
		if (btn) btn.disabled = true;
		return sms(['delete'].concat(msg.ids || [])).then(function() {
			showToast(_('Message Deleted'), _('The selected SMS message has been removed.'), 'info', 3500);
			return self._refresh(true);
		}).catch(function(err) {
			if (btn) btn.disabled = false;
			showToast(_('Delete Failed'), err.message || _('The command failed'), 'danger', 5000);
		});
	},

	_renderMessages: function() {
		if (!this._listWrap) return;
		var self = this;
		var q = (this._searchQuery || '').trim().toLowerCase();
		var dir = this._filterDir;

		var sorted = this._messages.slice().sort(function(a, b) {
			return (b.time || 0) - (a.time || 0);
		});

		var filtered = sorted.filter(function(m) {
			if (dir === 'in' && m.dir !== 'in') return false;
			if (dir === 'out' && m.dir !== 'out') return false;
			if (!q) return true;
			var name = (self._names[phoneKey(m.number)] || '').toLowerCase();
			var num = String(m.number || '').toLowerCase();
			var txt = String(m.text || '').toLowerCase();
			return name.indexOf(q) !== -1 || num.indexOf(q) !== -1 || txt.indexOf(q) !== -1;
		});

		if (this._matchBadge) {
			this._matchBadge.textContent = filtered.length === sorted.length
				? String(sorted.length)
				: (filtered.length + ' / ' + sorted.length);
		}

		if (!filtered.length) {
			dom.content(this._listWrap, [
				E('div', { class: 'nilia-ota-notes', style: 'margin-top:12px' }, [
					E('div', { class: 'nilia-ota-notes-body', style: 'align-items:center;text-align:center;padding:24px 16px' }, [
						E('span', { class: 'nilia-pw2b-muted' }, sorted.length
							? _('No messages match your current search or filter.')
							: _('No SMS messages yet. Click Check SIM Inbox to fetch new messages from the SIM card.'))
					])
				])
			]);
			return;
		}

		var shown = filtered.slice(0, this._visibleLimit);
		var cards = shown.map(function(m) {
			var resolvedName = self._names[phoneKey(m.number)];
			var isOut = m.dir === 'out';
			var isFailed = isOut && m.status === 'failed';
			var dirBadgeClass = isFailed ? 'nilia-pw2b-bad' : (isOut ? 'nilia-pw2b-accent' : 'nilia-pw2b-ok');
			var dirBadgeText = isFailed ? _('Failed') : (isOut ? _('Sent') : _('Received'));
			var otp = !isOut ? detectOtp(m.text) : null;
			var canReply = isDialable(m.number);

			var headerLeft = [
				E('span', { class: 'nilia-pw2b-badge ' + dirBadgeClass }, dirBadgeText)
			];
			if (resolvedName) {
				headerLeft.push(E('strong', {
					class: 'nilia-ota-notes-title',
					dir: 'auto',
					'data-nilia-no-i18n': 'true'
				}, resolvedName));
				headerLeft.push(E('span', {
					class: 'nilia-pw2b-meta nilia-pw2b-num',
					dir: 'ltr',
					'data-nilia-no-i18n': 'true'
				}, m.number));
			} else {
				headerLeft.push(E('strong', {
					class: 'nilia-ota-notes-title nilia-pw2b-num',
					dir: 'auto',
					'data-nilia-no-i18n': 'true'
				}, m.number || _('Unknown')));
			}
			if (m.complete === false) {
				headerLeft.push(E('span', { class: 'nilia-pw2b-badge nilia-pw2b-warn' }, _('Partial')));
			}

			var otpControls = [];
			if (otp) {
				otpControls.push(E('span', {
					class: 'nilia-pw2b-badge nilia-pw2b-accent nilia-pw2b-num',
					dir: 'ltr',
					'data-nilia-no-i18n': 'true'
				}, otp));
				otpControls.push(E('button', {
					type: 'button',
					class: 'btn cbi-button cbi-button-positive nilia-pw2b-use',
					click: function() {
						copyText(otp, _('OTP Copied'), _('Verification code %s copied to clipboard.').format(otp));
					}
				}, _('Copy OTP')));
			}

			var actionBtns = [];
			if (canReply) {
				actionBtns.push(E('button', {
					type: 'button',
					class: 'btn cbi-button cbi-button-action nilia-pw2b-use',
					click: function() { self._replyTo(m.number); }
				}, _('Reply')));
			}
			var delBtn = E('button', {
				type: 'button',
				class: 'btn cbi-button cbi-button-remove nilia-pw2b-use',
				click: function() { self._deleteMessage(m, delBtn); }
			}, _('Delete'));
			actionBtns.push(delBtn);

			return E('div', { class: 'nilia-ota-notes', style: 'margin-top:12px' }, [
				E('div', { class: 'nilia-ota-notes-head', style: 'flex-wrap:wrap' }, [
					E('div', { class: 'nilia-pw2b-controls' }, headerLeft),
					E('span', {
						class: 'nilia-pw2b-meta nilia-pw2b-num',
						dir: 'ltr',
						'data-nilia-no-i18n': 'true'
					}, formatTimestamp(m.time))
				]),
				E('div', { class: 'nilia-ota-notes-body' }, [
					E('div', {
						dir: 'auto',
						'data-nilia-no-i18n': 'true',
						style: 'white-space:pre-wrap;word-break:break-word;color:var(--nilia-fg);line-height:1.6'
					}, m.text || ''),
					E('div', { class: 'nilia-pw2b-autorow nilia-pw2b-topbar', style: 'margin-top:4px;padding-top:10px' }, [
						E('div', { class: 'nilia-pw2b-controls' }, otpControls),
						E('div', { class: 'nilia-pw2b-controls' }, actionBtns)
					])
				])
			]);
		});

		if (filtered.length > shown.length) {
			var remaining = filtered.length - shown.length;
			cards.push(E('div', { class: 'nilia-pw2b-autorow', style: 'justify-content:center' }, [
				E('button', {
					type: 'button',
					class: 'btn cbi-button cbi-button-neutral nilia-pw2b-btn',
					click: function() {
						self._visibleLimit += CHUNK;
						self._renderMessages();
					}
				}, _('Show older') + ' (' + remaining + ')')
			]));
		}

		dom.content(this._listWrap, cards);
	},

	_refresh: function(force) {
		var self = this;
		return sms(['list']).then(function(list) {
			var next = Array.isArray(list) ? list : [];
			var sig = messagesSignature(next);
			if (!force && sig === self._lastSig) return;
			self._lastSig = sig;
			self._messages = next;
			self._updateKpis();
			self._renderMessages();
		});
	},

	_handlePollSim: function() {
		var self = this;
		if (this._polling) return;
		this._polling = true;
		if (this._pollBtn) {
			this._pollBtn.disabled = true;
			this._pollBtn.textContent = _('Checking…');
		}
		return sms(['poll']).then(function(res) {
			var count = Number((res && res.new) || 0);
			if (count > 0) {
				showToast(_('SIM Inbox Updated'), _('%d new SMS message(s) imported from SIM.').format(count), 'info', 4500);
			} else {
				showToast(_('SIM Inbox Up to Date'), _('No new unread messages waiting on the SIM card.'), 'info', 3500);
			}
			return self._refresh(true);
		}).catch(function(err) {
			showToast(_('SIM Check Failed'), err.message || _('The command failed'), 'danger', 5000);
		}).then(function() {
			self._polling = false;
			if (self._pollBtn) {
				self._pollBtn.disabled = false;
				self._pollBtn.textContent = _('Check SIM Inbox');
			}
		});
	},

	_handleSend: function() {
		var self = this;
		if (this._sending) return;
		var to = normalizeDial(this._toInput ? this._toInput.value : '');
		var text = this._textInput ? this._textInput.value : '';

		if (!to || !isDialable(to)) {
			showToast(_('Invalid Recipient'), _('Enter a valid phone number (e.g. +989121234567 or 09121234567).'), 'warning', 4500);
			if (this._toInput) this._toInput.focus();
			return;
		}
		if (!text.trim()) {
			showToast(_('Empty Message'), _('Type a message before sending.'), 'warning', 3500);
			if (this._textInput) this._textInput.focus();
			return;
		}
		var stats = measureSms(text);
		if (stats.overLimit) {
			showToast(_('Message Too Long'), _('Maximum length is %d SMS parts.').format(MAX_PARTS), 'danger', 4500);
			return;
		}

		this._sending = true;
		if (this._sendBtn) this._sendBtn.disabled = true;

		return sms(['send', to, text]).then(function() {
			if (self._textInput) self._textInput.value = '';
			self._updateCounter();
			showToast(_('SMS Sent'), _('Message delivered to modem for %s.').format(to), 'info', 4500);
			return self._refresh(true);
		}).catch(function(err) {
			showToast(_('Send Failed'), err.message || _('The command failed'), 'danger', 5500);
			return self._refresh(true).catch(function() {});
		}).then(function() {
			self._sending = false;
			if (self._sendBtn) self._sendBtn.disabled = false;
		});
	},

	render: function(data) {
		var self = this;
		var initTo = new URLSearchParams(location.search).get('to') || '';
		this._messages = Array.isArray(data[0]) ? data[0] : [];
		this._lastSig = messagesSignature(this._messages);

		this._kpiTotal = E('strong', { class: 'nilia-suite-hero-val nilia-pw2b-num' }, '0');
		this._kpiIn = E('strong', { class: 'nilia-suite-hero-val nilia-pw2b-num' }, '0');
		this._kpiOut = E('strong', { class: 'nilia-suite-hero-val nilia-pw2b-num' }, '0');
		this._kpiRate = E('strong', { class: 'nilia-suite-hero-val nilia-pw2b-num', dir: 'ltr' }, '0 / ' + HOURLY_LIMIT);
		this._kpiRateBadge = E('span', { class: 'nilia-pw2b-badge nilia-pw2b-neutral' }, _('Hourly Limit'));

		this._pollBtn = E('button', {
			type: 'button',
			class: 'btn cbi-button cbi-button-action important nilia-pw2b-btn',
			click: function() { self._handlePollSim(); }
		}, _('Check SIM Inbox'));

		this._datalist = E('datalist', { id: 'nilia-sms-contacts-list' });
		this._toInput = E('input', {
			type: 'tel',
			dir: 'ltr',
			list: 'nilia-sms-contacts-list',
			class: 'cbi-input-text nilia-suite-wide',
			'aria-label': _('Phone Number'),
			placeholder: '+989121234567 / 09121234567',
			value: initTo,
			input: function() { if (self._contactSelect) self._contactSelect.value = ''; }
		});
		this._contactSelect = E('select', {
			class: 'cbi-input-select nilia-suite-wide',
			'aria-label': _('Phone Book'),
			change: function() {
				if (self._contactSelect.value) {
					self._toInput.value = self._contactSelect.value;
					self._textInput.focus();
				}
			}
		});
		this._textInput = E('textarea', {
			class: 'cbi-input-textarea nilia-suite-wide',
			rows: 3,
			dir: 'auto',
			maxlength: 1530,
			'aria-label': _('Message'),
			placeholder: _('Type an SMS message… (Ctrl+Enter to send)'),
			input: function() { self._updateCounter(); },
			keydown: function(ev) {
				if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) {
					ev.preventDefault();
					self._handleSend();
				}
			}
		});
		this._encBadge = E('span', { class: 'nilia-pw2b-badge nilia-pw2b-neutral' }, 'GSM-7');
		this._charCount = E('span', { class: 'nilia-sms-count nilia-pw2b-num' }, '');
		this._sendBtn = E('button', {
			type: 'button',
			class: 'btn cbi-button cbi-button-positive important nilia-pw2b-btn',
			title: _('Send SMS (Ctrl+Enter)'),
			click: function() { self._handleSend(); }
		}, [createSendIcon(), E('span', { style: 'margin-inline-start:6px' }, _('Send SMS'))]);

		this._composeCard = E('div', { class: 'cbi-section nilia-pw2b-card' }, [
			E('h3', { class: 'nilia-suite-subhead', style: 'margin-top:0 !important' }, _('Compose & Send SMS')),
			this._datalist,
			E('div', { class: 'nilia-suite-formgrid' }, [
				E('label', { class: 'nilia-suite-field' }, [E('span', {}, _('Phone Number')), this._toInput]),
				E('label', { class: 'nilia-suite-field' }, [E('span', {}, _('Phone Book')), this._contactSelect]),
				E('label', { class: 'nilia-suite-field nilia-suite-span2' }, [E('span', {}, _('Message')), this._textInput])
			]),
			E('div', { class: 'nilia-pw2b-autorow nilia-sms-foot', style: 'flex-wrap:wrap' }, [
				E('div', { class: 'nilia-pw2b-controls' }, [this._encBadge, this._charCount]),
				E('div', { class: 'nilia-pw2b-controls' }, [
					E('button', {
						type: 'button',
						class: 'btn cbi-button cbi-button-neutral nilia-pw2b-btn',
						click: function() {
							self._toInput.value = '';
							self._contactSelect.value = '';
							self._textInput.value = '';
							self._updateCounter();
							self._toInput.focus();
						}
					}, _('Clear')),
					this._sendBtn
				])
			])
		]);

		this._searchInput = E('input', {
			type: 'search',
			class: 'cbi-input-text',
			style: 'flex:1 1 240px;min-width:180px;max-width:420px',
			'aria-label': _('Search messages'),
			placeholder: _('Search sender, number, or message text…'),
			input: function() {
				self._searchQuery = self._searchInput.value;
				self._visibleLimit = CHUNK;
				self._renderMessages();
			}
		});
		this._btnAll = E('button', { type: 'button', class: 'btn cbi-button cbi-button-action important nilia-pw2b-use', click: function() { self._setFilter('all'); } }, _('All'));
		this._btnIn = E('button', { type: 'button', class: 'btn cbi-button cbi-button-neutral nilia-pw2b-use', click: function() { self._setFilter('in'); } }, _('Received'));
		this._btnOut = E('button', { type: 'button', class: 'btn cbi-button cbi-button-neutral nilia-pw2b-use', click: function() { self._setFilter('out'); } }, _('Sent'));
		this._matchBadge = E('span', { class: 'nilia-pw2b-badge nilia-pw2b-neutral nilia-pw2b-num' }, '0');
		this._listWrap = E('div', {});

		this._rebuildContacts(data[1]);
		this._updateKpis();
		this._updateCounter();
		this._renderMessages();

		poll.add(function() {
			if (!document.body.contains(self._listWrap)) return;
			return self._refresh(false).catch(function() {});
		}, 12);

		if (initTo) {
			requestAnimationFrame(function() {
				if (self._textInput) self._textInput.focus();
			});
		}

		return E('div', { class: 'cbi-map nilia-pw2b-page' }, [
			E('h2', {}, _('SMS & SIM Hub — Messages')),
			E('div', { class: 'cbi-map-descr' },
				_('Read incoming SIM messages, copy 4–8 digit OTP verification codes with one click, and send SMS through the cellular modem. Messages are moved off the SIM so storage never fills up.')),
			E('div', { class: 'cbi-section nilia-pw2b-card' }, [
				E('div', { class: 'nilia-suite-kpis', style: 'margin-top:0' }, [
					E('div', { class: 'nilia-suite-kpi' }, [
						E('span', { class: 'nilia-pw2b-stat-lbl' }, _('Total Messages')),
						this._kpiTotal
					]),
					E('div', { class: 'nilia-suite-kpi' }, [
						E('span', { class: 'nilia-pw2b-stat-lbl' }, _('Incoming')),
						this._kpiIn
					]),
					E('div', { class: 'nilia-suite-kpi' }, [
						E('span', { class: 'nilia-pw2b-stat-lbl' }, _('Sent')),
						this._kpiOut
					]),
					E('div', { class: 'nilia-suite-kpi' }, [
						E('div', { class: 'nilia-pw2b-topbar', style: 'gap:6px' }, [
							E('span', { class: 'nilia-pw2b-stat-lbl' }, _('Sent (Last Hour)')),
							this._kpiRateBadge
						]),
						this._kpiRate
					])
				]),
				E('div', { class: 'nilia-pw2b-autorow nilia-pw2b-topbar' }, [
					E('div', { class: 'nilia-pw2b-controls' }, [
						this._pollBtn,
						E('a', { class: 'btn cbi-button cbi-button-neutral nilia-pw2b-btn', href: L.url('admin/status/quota') }, _('Carrier Balance & Quota')),
						E('a', { class: 'btn cbi-button cbi-button-neutral nilia-pw2b-btn', href: L.url('admin/services/telegram') }, _('Telegram OTP Forward'))
					]),
					E('div', { class: 'nilia-pw2b-controls' }, [
						E('a', { class: 'btn cbi-button cbi-button-neutral nilia-pw2b-btn', href: L.url('admin/services/telephony/contacts') }, _('Phone Book')),
						E('a', { class: 'btn cbi-button cbi-button-neutral nilia-pw2b-btn', href: L.url('admin/services/telephony/api') }, _('API Keys'))
					])
				])
			]),
			this._composeCard,
			E('h3', { class: 'nilia-suite-subhead' }, _('Inbox & Sent Conversations')),
			E('div', { class: 'cbi-section nilia-pw2b-card' }, [
				E('div', { class: 'nilia-pw2b-topbar' }, [
					this._searchInput,
					E('div', { class: 'nilia-pw2b-controls' }, [
						this._btnAll,
						this._btnIn,
						this._btnOut,
						this._matchBadge
					])
				]),
				this._listWrap
			])
		]);
	},

	handleSave: null,
	handleSaveApply: null,
	handleReset: null
});
