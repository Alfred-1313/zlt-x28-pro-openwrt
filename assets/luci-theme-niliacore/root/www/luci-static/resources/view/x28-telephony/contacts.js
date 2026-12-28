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

function normalizeDial(raw) {
	return String(raw || '').trim().replace(/[\s\-()]+/g, '');
}

function isDialable(number) {
	return /^\+?\d{3,20}$/.test(String(number || ''));
}

return view.extend({
	_contacts: [],
	_searchQuery: '',
	_editingNumber: null,
	_busy: false,

	load: function() {
		return sms(['contacts']).catch(function() { return []; });
	},

	_setEditMode: function(contact) {
		if (contact) {
			this._editingNumber = contact.number;
			if (this._nameIn) this._nameIn.value = contact.name || '';
			if (this._numIn) this._numIn.value = contact.number || '';
			if (this._formTitle) this._formTitle.textContent = _('Edit Contact');
			if (this._editBadge) {
				this._editBadge.textContent = contact.number;
				this._editBadge.style.display = '';
			}
			if (this._cancelBtn) this._cancelBtn.style.display = '';
			if (this._formCard && typeof this._formCard.scrollIntoView === 'function') {
				this._formCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
			}
			if (this._nameIn) this._nameIn.focus();
		} else {
			this._editingNumber = null;
			if (this._nameIn) this._nameIn.value = '';
			if (this._numIn) this._numIn.value = '';
			if (this._formTitle) this._formTitle.textContent = _('Add Contact');
			if (this._editBadge) this._editBadge.style.display = 'none';
			if (this._cancelBtn) this._cancelBtn.style.display = 'none';
		}
	},

	_renderRows: function() {
		if (!this._tbody) return;
		var self = this;
		var q = (this._searchQuery || '').trim().toLowerCase();
		var sorted = this._contacts.slice().sort(function(a, b) {
			return String(a.name || '').localeCompare(String(b.name || ''));
		});
		var filtered = sorted.filter(function(c) {
			if (!q) return true;
			return String(c.name || '').toLowerCase().indexOf(q) !== -1 ||
				String(c.number || '').toLowerCase().indexOf(q) !== -1;
		});

		if (this._countVal) this._countVal.textContent = String(sorted.length);
		if (this._matchBadge) {
			this._matchBadge.textContent = filtered.length === sorted.length
				? String(sorted.length)
				: (filtered.length + ' / ' + sorted.length);
		}

		if (!filtered.length) {
			dom.content(this._tbody, [
				E('tr', { class: 'tr placeholder' }, [
					E('td', { class: 'td', colspan: '3' }, sorted.length
						? _('No contacts match your search.')
						: _('The phone book is empty. Add a contact above to resolve sender names in Messages.'))
				])
			]);
			return;
		}

		dom.content(this._tbody, filtered.map(function(c) {
			var delBtn = E('button', {
				type: 'button',
				class: 'btn cbi-button cbi-button-remove nilia-pw2b-use',
				click: function() { self._handleDelete(c, delBtn); }
			}, _('Delete'));

			return E('tr', { class: 'tr' }, [
				E('td', { class: 'td' }, [
					E('span', {
						class: 'nilia-pw2b-title',
						dir: 'auto',
						'data-nilia-no-i18n': 'true'
					}, c.name)
				]),
				E('td', {
					class: 'td nilia-pw2b-num',
					dir: 'ltr',
					'data-nilia-no-i18n': 'true'
				}, c.number),
				E('td', { class: 'td nilia-pw2b-act-col' }, [
					E('div', { class: 'nilia-pw2b-controls', style: 'justify-content:flex-end' }, [
						E('a', {
							class: 'btn cbi-button cbi-button-action nilia-pw2b-use',
							href: L.url('admin/services/telephony/messages') + '?to=' + encodeURIComponent(c.number)
						}, _('Send SMS')),
						E('button', {
							type: 'button',
							class: 'btn cbi-button cbi-button-neutral nilia-pw2b-use',
							click: function() { self._setEditMode(c); }
						}, _('Edit')),
						delBtn
					])
				])
			]);
		}));
	},

	_refresh: function() {
		var self = this;
		return sms(['contacts']).then(function(list) {
			self._contacts = Array.isArray(list) ? list : [];
			self._renderRows();
		});
	},

	_handleSave: function() {
		var self = this;
		if (this._busy) return;
		var name = (this._nameIn ? this._nameIn.value : '').trim();
		var number = normalizeDial(this._numIn ? this._numIn.value : '');

		if (!name || name.length > 80) {
			showToast(_('Invalid Name'), _('Enter a contact name (1 to 80 characters).'), 'warning', 4000);
			if (this._nameIn) this._nameIn.focus();
			return;
		}
		if (!isDialable(number)) {
			showToast(_('Invalid Phone Number'), _('Enter a valid phone number (e.g. +989121234567 or 09121234567).'), 'warning', 4500);
			if (this._numIn) this._numIn.focus();
			return;
		}

		this._busy = true;
		if (this._saveBtn) this._saveBtn.disabled = true;
		var prevNum = this._editingNumber;

		return sms(['contact-set', number, name]).then(function() {
			if (prevNum && prevNum !== number) {
				return sms(['contact-del', prevNum]).catch(function() {});
			}
		}).then(function() {
			self._setEditMode(null);
			showToast(_('Contact Saved'), _('%s (%s) saved to the Phone Book.').format(name, number), 'info', 4000);
			return self._refresh();
		}).catch(function(err) {
			showToast(_('Save Failed'), err.message || _('The command failed'), 'danger', 5000);
		}).then(function() {
			self._busy = false;
			if (self._saveBtn) self._saveBtn.disabled = false;
		});
	},

	_handleDelete: function(contact, btn) {
		var self = this;
		if (btn) btn.disabled = true;
		return sms(['contact-del', contact.number]).then(function() {
			if (self._editingNumber === contact.number) self._setEditMode(null);
			showToast(_('Contact Deleted'), _('%s removed from the Phone Book.').format(contact.name || contact.number), 'info', 3500);
			return self._refresh();
		}).catch(function(err) {
			if (btn) btn.disabled = false;
			showToast(_('Delete Failed'), err.message || _('The command failed'), 'danger', 5000);
		});
	},

	render: function(contacts) {
		var self = this;
		this._contacts = Array.isArray(contacts) ? contacts : [];

		this._countVal = E('strong', { class: 'nilia-suite-hero-val nilia-pw2b-num' }, String(this._contacts.length));
		this._formTitle = E('h3', { class: 'nilia-suite-subhead', style: 'margin:0 !important' }, _('Add Contact'));
		this._editBadge = E('span', { class: 'nilia-pw2b-badge nilia-pw2b-accent nilia-pw2b-num', dir: 'ltr', 'data-nilia-no-i18n': 'true', style: 'display:none' }, '');

		var onEnter = function(ev) {
			if (ev.key === 'Enter') {
				ev.preventDefault();
				self._handleSave();
			}
		};

		this._nameIn = E('input', {
			type: 'text',
			dir: 'auto',
			maxlength: 80,
			class: 'cbi-input-text nilia-suite-wide',
			'aria-label': _('Name'),
			placeholder: _('Contact name (e.g. Home, Office)'),
			keydown: onEnter
		});
		this._numIn = E('input', {
			type: 'tel',
			dir: 'ltr',
			maxlength: 21,
			class: 'cbi-input-text nilia-suite-wide',
			'aria-label': _('Phone Number'),
			placeholder: '+989121234567',
			keydown: onEnter
		});
		this._saveBtn = E('button', {
			type: 'button',
			class: 'btn cbi-button cbi-button-positive important nilia-pw2b-btn',
			click: function() { self._handleSave(); }
		}, _('Save Contact'));
		this._cancelBtn = E('button', {
			type: 'button',
			class: 'btn cbi-button cbi-button-neutral nilia-pw2b-btn',
			style: 'display:none',
			click: function() { self._setEditMode(null); }
		}, _('Cancel'));

		this._formCard = E('div', { class: 'cbi-section nilia-pw2b-card' }, [
			E('div', { class: 'nilia-pw2b-topbar', style: 'margin-bottom:12px' }, [
				E('div', { class: 'nilia-pw2b-controls' }, [this._formTitle, this._editBadge]),
				E('span', { class: 'nilia-pw2b-stat-sub' }, _('Saving an existing number updates its name automatically.'))
			]),
			E('div', { class: 'nilia-suite-formgrid' }, [
				E('label', { class: 'nilia-suite-field' }, [E('span', {}, _('Name')), this._nameIn]),
				E('label', { class: 'nilia-suite-field' }, [E('span', {}, _('Phone Number')), this._numIn])
			]),
			E('div', { class: 'nilia-pw2b-autorow' }, [
				E('div', { class: 'nilia-pw2b-controls' }, [this._saveBtn, this._cancelBtn])
			])
		]);

		this._searchIn = E('input', {
			type: 'search',
			class: 'cbi-input-text',
			style: 'flex:1 1 240px;min-width:180px;max-width:420px',
			'aria-label': _('Search contacts'),
			placeholder: _('Search contacts by name or phone number…'),
			input: function() {
				self._searchQuery = self._searchIn.value;
				self._renderRows();
			}
		});
		this._matchBadge = E('span', { class: 'nilia-pw2b-badge nilia-pw2b-neutral nilia-pw2b-num' }, String(this._contacts.length));
		this._tbody = E('tbody', {});

		this._renderRows();

		return E('div', { class: 'cbi-map nilia-pw2b-page' }, [
			E('h2', {}, _('SMS & SIM Hub — Phone Book')),
			E('div', { class: 'cbi-map-descr' },
				_('Store friendly names for phone numbers on the router (not on the SIM). Saved contacts resolve sender names and autocomplete recipients in Messages.')),
			E('div', { class: 'cbi-section nilia-pw2b-card' }, [
				E('div', { class: 'nilia-pw2b-topbar' }, [
					E('div', { class: 'nilia-pw2b-stat' }, [
						E('span', { class: 'nilia-pw2b-stat-lbl' }, _('Saved Contacts')),
						this._countVal,
						E('span', { class: 'nilia-pw2b-stat-sub' }, _('Stored securely on router flash (/etc/x28-telephony).'))
					]),
					E('div', { class: 'nilia-pw2b-controls' }, [
						E('a', { class: 'btn cbi-button cbi-button-action nilia-pw2b-btn', href: L.url('admin/services/telephony/messages') }, _('Messages')),
						E('a', { class: 'btn cbi-button cbi-button-neutral nilia-pw2b-btn', href: L.url('admin/services/telephony/api') }, _('API Keys'))
					])
				])
			]),
			this._formCard,
			E('h3', { class: 'nilia-suite-subhead' }, _('Contacts')),
			E('div', { class: 'cbi-section nilia-pw2b-card', style: 'margin-bottom:12px' }, [
				E('div', { class: 'nilia-pw2b-topbar' }, [
					this._searchIn,
					this._matchBadge
				])
			]),
			E('div', { class: 'cbi-section nilia-pw2b-table-wrap' }, [
				E('table', { class: 'table nilia-pw2b-table' }, [
					E('thead', {}, [
						E('tr', { class: 'tr table-titles' }, [
							E('th', { class: 'th' }, _('Name')),
							E('th', { class: 'th nilia-pw2b-num' }, _('Phone Number')),
							E('th', { class: 'th nilia-pw2b-act-col' }, _('Actions'))
						])
					]),
					this._tbody
				])
			])
		]);
	},

	handleSave: null,
	handleSaveApply: null,
	handleReset: null
});
