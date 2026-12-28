'use strict';
'require view';
'require dom';
'require uci';
'require fs';
'require ui';
'require rpc';
'require form';
'require network';
'require tools.widgets as widgets';

var MAC_RE = /^([0-9A-Fa-f]{2}:){5}[0-9A-Fa-f]{2}$/;

var DAY_DEFS = [
	{ idx: '0', label: 'Sun' },
	{ idx: '1', label: 'Mon' },
	{ idx: '2', label: 'Tue' },
	{ idx: '3', label: 'Wed' },
	{ idx: '4', label: 'Thu' },
	{ idx: '5', label: 'Fri' },
	{ idx: '6', label: 'Sat' }
];

function pad2(n) {
	n = Number(n || 0);
	return (n < 10 ? '0' : '') + n;
}

function formatDays(days) {
	days = String(days || '*');
	if (days === '*') return _('Every day');
	if (days === '1-5') return _('Weekdays (Mon–Fri)');
	if (days === '6,0,1,2,3') return _('Workweek (Sat–Wed)');
	if (days === '4,5') return _('Weekends (Thu–Fri)');

	var dayNames = {
		'0': _('Sun'),
		'1': _('Mon'),
		'2': _('Tue'),
		'3': _('Wed'),
		'4': _('Thu'),
		'5': _('Fri'),
		'6': _('Sat')
	};
	var m = days.match(/^([0-6])-([0-6])$/);
	if (m) {
		var a = parseInt(m[1], 10), b = parseInt(m[2], 10);
		if (a <= b) {
			var span = [];
			for (var i = a; i <= b; i++) span.push(dayNames[String(i)]);
			return span.join(', ');
		}
	}
	return days.split(',').map(function(d) {
		return dayNames[d.trim()] || d;
	}).join(', ');
}

return view.extend({
	formdata: { wol: {} },
	_schedBusy: false,
	_customDays: null,
	_autoLabel: '',

	callHostHints: rpc.declare({
		object: 'luci-rpc',
		method: 'getHostHints',
		expect: { '': {} }
	}),

	load: function() {
		return Promise.all([
			L.resolveDefault(fs.stat('/usr/bin/etherwake'), null),
			L.resolveDefault(fs.stat('/usr/bin/wol'), null),
			L.resolveDefault(this.callHostHints(), {}),
			L.resolveDefault(uci.load('etherwake'), null),
			L.resolveDefault(network.getDevices(), []),
			this._fetchSchedules()
		]);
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

	_fetchSchedules: function() {
		return fs.exec('/usr/bin/x28-wol-sched', ['--list']).then(function(r) {
			try {
				var d = JSON.parse((r && r.stdout) || '{}');
				return Array.isArray(d.schedules) ? d.schedules : [];
			} catch (e) {
				return [];
			}
		}).catch(function() {
			return [];
		});
	},

	_hostDisplayName: function(mac, info) {
		if (!info) return mac;
		if (info.name) return String(info.name);
		var v4 = L.toArray(info.ipaddrs || info.ipv4)[0];
		if (v4) return String(v4);
		var v6 = L.toArray(info.ip6addrs || info.ipv6)[0];
		if (v6) return String(v6);
		return mac;
	},

	_syncSchedulesTable: function(list) {
		if (!this._schedTbody) return;
		list = Array.isArray(list) ? list : [];
		var rows = [];

		if (!list.length) {
			rows.push(E('tr', { class: 'tr placeholder' }, [
				E('td', { class: 'td', colspan: '5' },
					_('No scheduled wake tasks yet. Add one above to automatically power on a LAN device.'))
			]));
		} else {
			list.forEach(L.bind(function(item) {
				var enabled = !!item.enabled;
				var timeStr = pad2(item.hour) + ':' + pad2(item.minute);
				var statusBtn = E('button', {
					type: 'button',
					class: 'nilia-pw2b-badge ' + (enabled ? 'nilia-pw2b-ok' : 'nilia-pw2b-neutral'),
					style: 'cursor:pointer',
					'aria-pressed': enabled ? 'true' : 'false',
					click: L.bind(this._handleToggleSchedule, this, item.id)
				}, enabled ? _('Enabled') : _('Disabled'));

				rows.push(E('tr', { class: 'tr' }, [
					E('td', { class: 'td' }, [
						E('div', { class: 'nilia-pw2b-name' }, [
							E('span', { class: 'nilia-pw2b-title' }, item.name || item.mac),
							E('span', { class: 'nilia-pw2b-meta', dir: 'ltr' }, item.mac || '')
						])
					]),
					E('td', { class: 'td' }, [
						E('div', { class: 'nilia-qov-nums' }, [
							E('span', { class: 'nilia-pw2b-badge nilia-pw2b-neutral', dir: 'ltr' }, item.iface || 'br-lan'),
							item.broadcast
								? E('span', { class: 'nilia-pw2b-badge nilia-pw2b-warn' }, _('Send broadcast'))
								: ''
						])
					]),
					E('td', { class: 'td' }, [
						E('div', { class: 'nilia-qov-nums' }, [
							E('span', { class: 'nilia-pw2b-badge nilia-pw2b-accent', dir: 'ltr' }, timeStr),
							E('span', { class: 'nilia-pw2b-muted' }, formatDays(item.days))
						])
					]),
					E('td', { class: 'td' }, [statusBtn]),
					E('td', { class: 'td nilia-pw2b-act-col' }, [
						E('div', { class: 'nilia-pw2b-controls', style: 'justify-content:flex-end' }, [
							E('button', {
								type: 'button',
								class: 'btn cbi-button cbi-button-action nilia-pw2b-use',
								click: L.bind(this._handleWakeScheduled, this, item)
							}, _('Wake Now')),
							E('button', {
								type: 'button',
								class: 'btn cbi-button cbi-button-remove nilia-pw2b-use',
								click: L.bind(this._handleDeleteSchedule, this, item.id)
							}, _('Delete'))
						])
					])
				]));
			}, this));
		}

		dom.content(this._schedTbody, rows);
	},

	_refreshSchedules: function() {
		return this._fetchSchedules().then(L.bind(function(list) {
			this._syncSchedulesTable(list);
		}, this));
	},

	_updateCustomDaysRow: function() {
		if (!this._customDaysRow || !this._daysPresetSel) return;
		var isCustom = (this._daysPresetSel.value === 'custom');
		this._customDaysRow.style.display = isCustom ? '' : 'none';
	},

	_handleToggleDayBtn: function(idx, btn) {
		this._customDays[idx] = !this._customDays[idx];
		var active = !!this._customDays[idx];
		btn.className = 'btn cbi-button nilia-pw2b-use ' + (active ? 'cbi-button-action' : 'cbi-button-neutral');
		btn.setAttribute('aria-pressed', active ? 'true' : 'false');
	},

	_getSelectedDaysValue: function() {
		var preset = this._daysPresetSel ? this._daysPresetSel.value : '*';
		if (preset !== 'custom') return preset;
		var picked = [];
		DAY_DEFS.forEach(L.bind(function(d) {
			if (this._customDays && this._customDays[d.idx])
				picked.push(d.idx);
		}, this));
		return picked.join(',');
	},

	_handleAddSchedule: function() {
		if (this._schedBusy) return;
		var mac = String((this._schedMacIn && this._schedMacIn.value) || '').trim().toUpperCase();
		if (!MAC_RE.test(mac)) {
			this._toast(_('Scheduled Wake on LAN'), _('Invalid MAC address (expected AA:BB:CC:DD:EE:FF)'), 'warning', 5000);
			if (this._schedMacIn) this._schedMacIn.focus();
			return;
		}
		var days = this._getSelectedDaysValue();
		if (!days) {
			this._toast(_('Scheduled Wake on LAN'), _('Please select at least one day'), 'warning', 5000);
			return;
		}
		var name = String((this._schedNameIn && this._schedNameIn.value) || '').trim() || mac;
		var iface = String((this._schedIfaceSel && this._schedIfaceSel.value) || 'br-lan').trim() || 'br-lan';
		var bcast = (this._schedBcastChk && this._schedBcastChk.checked) ? '1' : '0';
		var hour = pad2((this._schedHourSel && this._schedHourSel.value) || '08');
		var minute = pad2((this._schedMinSel && this._schedMinSel.value) || '00');

		this._schedBusy = true;
		if (this._schedAddBtn) this._schedAddBtn.disabled = true;

		fs.exec('/usr/bin/x28-wol-sched', ['--add', name, mac, iface, bcast, hour, minute, days]).then(L.bind(function(r) {
			var d = {};
			try { d = JSON.parse((r && r.stdout) || '{}'); } catch (e) {}
			if (r.code !== 0 || !d.ok) {
				this._schedBusy = false;
				if (this._schedAddBtn) this._schedAddBtn.disabled = false;
				this._toast(_('Scheduled Wake on LAN'), String(d.error || r.stderr || _('Failed to add schedule')), 'danger', 5000);
				return;
			}
			if (this._schedHostSel) this._schedHostSel.value = '';
			if (this._schedMacIn) this._schedMacIn.value = '';
			if (this._schedNameIn) this._schedNameIn.value = '';
			this._autoLabel = '';
			return this._refreshSchedules().then(L.bind(function() {
				this._schedBusy = false;
				if (this._schedAddBtn) this._schedAddBtn.disabled = false;
				this._toast(_('Scheduled Wake on LAN'), _('Schedule added'), 'info', 5000);
			}, this));
		}, this)).catch(L.bind(function(err) {
			this._schedBusy = false;
			if (this._schedAddBtn) this._schedAddBtn.disabled = false;
			this._toast(_('Scheduled Wake on LAN'), String(err.message || err), 'danger', 5000);
		}, this));
	},

	_handleToggleSchedule: function(id) {
		if (this._schedBusy) return;
		this._schedBusy = true;
		fs.exec('/usr/bin/x28-wol-sched', ['--toggle', String(id)]).then(L.bind(function(r) {
			var d = {};
			try { d = JSON.parse((r && r.stdout) || '{}'); } catch (e) {}
			if (r.code !== 0 || !d.ok) {
				this._schedBusy = false;
				this._toast(_('Scheduled Wake on LAN'), String(d.error || r.stderr || _('Failed to update schedule')), 'danger', 5000);
				return;
			}
			return this._refreshSchedules().then(L.bind(function() {
				this._schedBusy = false;
				this._toast(_('Scheduled Wake on LAN'), _('Schedule updated'), 'info', 5000);
			}, this));
		}, this)).catch(L.bind(function(err) {
			this._schedBusy = false;
			this._toast(_('Scheduled Wake on LAN'), String(err.message || err), 'danger', 5000);
		}, this));
	},

	_handleDeleteSchedule: function(id) {
		if (this._schedBusy) return;
		if (!window.confirm(_('Delete this wake schedule?'))) return;
		this._schedBusy = true;
		fs.exec('/usr/bin/x28-wol-sched', ['--delete', String(id)]).then(L.bind(function(r) {
			var d = {};
			try { d = JSON.parse((r && r.stdout) || '{}'); } catch (e) {}
			if (r.code !== 0 || !d.ok) {
				this._schedBusy = false;
				this._toast(_('Scheduled Wake on LAN'), String(d.error || r.stderr || _('Failed to delete schedule')), 'danger', 5000);
				return;
			}
			return this._refreshSchedules().then(L.bind(function() {
				this._schedBusy = false;
				this._toast(_('Scheduled Wake on LAN'), _('Schedule deleted'), 'info', 5000);
			}, this));
		}, this)).catch(L.bind(function(err) {
			this._schedBusy = false;
			this._toast(_('Scheduled Wake on LAN'), String(err.message || err), 'danger', 5000);
		}, this));
	},

	_handleWakeScheduled: function(item) {
		if (this._schedBusy || !item) return;
		this._schedBusy = true;
		var args = ['--wake-now', String(item.mac || ''), String(item.iface || 'br-lan'), item.broadcast ? '1' : '0'];
		fs.exec('/usr/bin/x28-wol-sched', args).then(L.bind(function(r) {
			this._schedBusy = false;
			var d = {};
			try { d = JSON.parse((r && r.stdout) || '{}'); } catch (e) {}
			if (r.code !== 0 || !d.ok) {
				this._toast(_('Waking host'), String(d.error || r.stderr || _('Failed to send magic packet')), 'danger', 5000);
				return;
			}
			this._toast(_('Magic packet sent'), (item.name || item.mac) + ' (' + item.mac + ')', 'info', 5000);
		}, this)).catch(L.bind(function(err) {
			this._schedBusy = false;
			this._toast(_('Waking host'), String(err.message || err), 'danger', 5000);
		}, this));
	},

	handleWakeup: function() {
		var map = this._instantMapEl || document.querySelector('#maincontent .cbi-map');
		var data = this.formdata;
		return dom.callClassMethod(map, 'save').then(function() {
			if (!data.wol.mac)
				return alert(_('No target host specified!'));

			var bin = data.wol.executable || (data.has_ewk ? '/usr/bin/etherwake' : '/usr/bin/wol');
			var args = [];
			if (bin === '/usr/bin/etherwake') {
				args.push('-D', '-i', data.wol.iface || 'br-lan');
				if (data.wol.broadcast === '1')
					args.push('-b');
				args.push(data.wol.mac);
			} else {
				args.push('-v', data.wol.mac);
			}

			ui.showModal(_('Waking host'), [
				E('p', { class: 'spinning' }, [_('Starting WoL utility…')])
			]);

			return fs.exec(bin, args).then(function(res) {
				ui.showModal(_('Waking host'), [
					res.stdout ? E('p', [res.stdout]) : '',
					res.stderr ? E('pre', [res.stderr]) : '',
					E('div', { class: 'right' }, [
						E('button', { class: 'cbi-button cbi-button-primary', click: ui.hideModal }, [_('Dismiss')])
					])
				]);
			}).catch(function(err) {
				ui.hideModal();
				ui.addNotification(null, [E('p', [_('Waking host failed: '), err])]);
			});
		});
	},

	render: function(data) {
		var has_ewk = data[0];
		var has_wol = data[1];
		var hosts = data[2] || {};
		var devices = Array.isArray(data[4]) ? data[4] : [];
		var schedules = Array.isArray(data[5]) ? data[5] : [];
		var defaultIface = uci.get('etherwake', 'setup', 'interface') || 'br-lan';

		this.formdata.has_ewk = has_ewk;
		this.formdata.has_wol = has_wol;
		this._customDays = { '0': false, '1': true, '2': true, '3': true, '4': true, '5': true, '6': false };

		// 1. Stock instant Wake on LAN map
		var m = new form.JSONMap(
			this.formdata,
			_('Wake on LAN'),
			_('Wake on LAN is a mechanism to remotely boot computers in the local network.')
		);
		var s = m.section(form.NamedSection, 'wol');
		var o;

		if (has_ewk && has_wol) {
			o = s.option(form.ListValue, 'executable', _('WoL program'),
				_('Sometimes only one of the two tools works. If one fails, try the other one'));
			o.value('/usr/bin/etherwake', 'Etherwake');
			o.value('/usr/bin/wol', 'WoL');
		}

		if (has_ewk) {
			o = s.option(widgets.DeviceSelect, 'iface', _('Network interface to use'),
				_('Specifies the interface the WoL packet is sent on'));
			o.default = defaultIface;
			o.rmempty = false;
			o.noaliases = true;
			o.noinactive = true;
			if (has_wol)
				o.depends('executable', '/usr/bin/etherwake');
		}

		o = s.option(form.Value, 'mac', _('Host to wake up'),
			_('Choose the host to wake up or enter a custom MAC address to use'));
		o.rmempty = false;
		L.sortedKeys(hosts).forEach(function(mac) {
			o.value(mac, E([], [
				mac, ' (',
				E('strong', [
					hosts[mac].name ||
					L.toArray(hosts[mac].ipaddrs || hosts[mac].ipv4)[0] ||
					L.toArray(hosts[mac].ip6addrs || hosts[mac].ipv6)[0] || '?'
				]),
				')'
			]));
		});

		if (has_ewk) {
			o = s.option(form.Flag, 'broadcast', _('Send to broadcast address'));
			if (has_wol)
				o.depends('executable', '/usr/bin/etherwake');
		}

		// 2. Scheduled Wake on LAN controls
		var hostOptions = [
			E('option', { value: '' }, _('Select a known device or enter MAC'))
		];
		L.sortedKeys(hosts).forEach(L.bind(function(mac) {
			var label = this._hostDisplayName(mac, hosts[mac]);
			hostOptions.push(E('option', { value: mac }, mac + ' (' + label + ')'));
		}, this));

		this._schedHostSel = E('select', {
			id: 'x28wol_host',
			class: 'cbi-input-select nilia-suite-wide',
			change: L.bind(function() {
				var selMac = this._schedHostSel.value;
				if (!selMac) return;
				if (this._schedMacIn) this._schedMacIn.value = selMac.toUpperCase();
				var suggested = this._hostDisplayName(selMac, hosts[selMac]);
				var curName = this._schedNameIn ? this._schedNameIn.value.trim() : '';
				if (this._schedNameIn && (!curName || curName === this._autoLabel)) {
					this._schedNameIn.value = suggested;
					this._autoLabel = suggested;
				}
			}, this)
		}, hostOptions);

		this._schedMacIn = E('input', {
			id: 'x28wol_mac',
			type: 'text',
			dir: 'ltr',
			maxlength: '17',
			placeholder: 'AA:BB:CC:DD:EE:FF',
			class: 'cbi-input-text nilia-suite-wide'
		});

		this._schedNameIn = E('input', {
			id: 'x28wol_name',
			type: 'text',
			maxlength: '48',
			placeholder: _('e.g. Studio PC'),
			class: 'cbi-input-text nilia-suite-wide'
		});

		var ifaceSet = {};
		var ifaceNames = [];
		var pushIface = function(name) {
			if (!name || name === 'lo' || ifaceSet[name]) return;
			ifaceSet[name] = true;
			ifaceNames.push(name);
		};
		pushIface(defaultIface);
		pushIface('br-lan');
		devices.forEach(function(dev) {
			var n = dev && typeof dev.getName === 'function' ? dev.getName() : null;
			if (!n || n === 'lo') return;
			if (typeof dev.isUp === 'function' && !dev.isUp() && n !== defaultIface && n !== 'br-lan') return;
			pushIface(n);
		});

		this._schedIfaceSel = E('select', {
			id: 'x28wol_iface',
			dir: 'ltr',
			class: 'cbi-input-select nilia-suite-wide'
		}, ifaceNames.map(function(n) {
			return E('option', { value: n, selected: (n === defaultIface) ? 'selected' : null }, n);
		}));

		var hourOpts = [];
		for (var h = 0; h < 24; h++) {
			var hs = pad2(h);
			hourOpts.push(E('option', { value: hs, selected: (h === 8) ? 'selected' : null }, hs));
		}
		var minOpts = [];
		for (var mi = 0; mi < 60; mi++) {
			var ms = pad2(mi);
			minOpts.push(E('option', { value: ms, selected: (mi === 0) ? 'selected' : null }, ms));
		}

		this._schedHourSel = E('select', { id: 'x28wol_hour', dir: 'ltr', class: 'cbi-input-select' }, hourOpts);
		this._schedMinSel = E('select', { id: 'x28wol_min', dir: 'ltr', class: 'cbi-input-select' }, minOpts);

		this._daysPresetSel = E('select', {
			id: 'x28wol_days',
			class: 'cbi-input-select nilia-suite-wide',
			change: L.bind(this._updateCustomDaysRow, this)
		}, [
			E('option', { value: '*' }, _('Every day')),
			E('option', { value: '1-5' }, _('Weekdays (Mon–Fri)')),
			E('option', { value: '6,0,1,2,3' }, _('Workweek (Sat–Wed)')),
			E('option', { value: '4,5' }, _('Weekends (Thu–Fri)')),
			E('option', { value: 'custom' }, _('Custom'))
		]);

		var dayButtons = DAY_DEFS.map(L.bind(function(d) {
			var active = !!this._customDays[d.idx];
			var btn = E('button', {
				type: 'button',
				class: 'btn cbi-button nilia-pw2b-use ' + (active ? 'cbi-button-action' : 'cbi-button-neutral'),
				'aria-pressed': active ? 'true' : 'false'
			}, _(d.label));
			btn.addEventListener('click', L.bind(this._handleToggleDayBtn, this, d.idx, btn));
			return btn;
		}, this));

		this._customDaysRow = E('div', {
			class: 'nilia-pw2b-controls nilia-suite-span2',
			style: 'display:none'
		}, dayButtons);

		this._schedBcastChk = E('input', {
			id: 'x28wol_bcast',
			type: 'checkbox',
			checked: (uci.get('etherwake', 'setup', 'broadcast') === 'on') ? 'checked' : null
		});

		this._schedAddBtn = E('button', {
			type: 'button',
			class: 'btn cbi-button cbi-button-positive important nilia-pw2b-btn',
			click: L.bind(this._handleAddSchedule, this)
		}, _('Add Schedule'));

		this._schedTbody = E('tbody', {});
		var schedTable = E('table', { class: 'table nilia-pw2b-table' }, [
			E('thead', {}, E('tr', { class: 'tr table-titles' }, [
				E('th', { class: 'th' }, _('Device')),
				E('th', { class: 'th' }, _('Interface')),
				E('th', { class: 'th' }, _('Schedule')),
				E('th', { class: 'th' }, _('Status')),
				E('th', { class: 'th nilia-pw2b-act-col' }, _('Actions'))
			])),
			this._schedTbody
		]);

		var schedSection = E('div', { class: 'nilia-pw2b-page', style: 'margin-top:20px' }, [
			E('h3', { class: 'nilia-suite-subhead' }, _('Scheduled Wake on LAN')),
			E('div', { class: 'cbi-map-descr' },
				_('Automatically wake LAN computers on a recurring schedule using cron and etherwake (zero background RAM overhead).')),
			E('div', { class: 'cbi-section nilia-pw2b-card' }, [
				E('div', { class: 'nilia-pw2b-topbar', style: 'margin-bottom:12px' }, [
					E('div', { class: 'nilia-pw2b-stat' }, [
						E('span', { class: 'nilia-pw2b-stat-val' }, _('Add Wake Schedule'))
					])
				]),
				E('div', { class: 'nilia-suite-formgrid' }, [
					E('label', { class: 'nilia-suite-field' }, [
						E('span', {}, _('Target Device / MAC')),
						this._schedHostSel
					]),
					E('label', { class: 'nilia-suite-field' }, [
						E('span', {}, _('Custom MAC Address')),
						this._schedMacIn
					]),
					E('label', { class: 'nilia-suite-field' }, [
						E('span', {}, _('Device Label')),
						this._schedNameIn
					]),
					E('label', { class: 'nilia-suite-field' }, [
						E('span', {}, _('Interface')),
						this._schedIfaceSel
					]),
					E('div', { class: 'nilia-suite-field' }, [
						E('span', {}, _('Wake Time')),
						E('div', { dir: 'ltr', style: 'display:flex;align-items:center;gap:6px' }, [
							this._schedHourSel,
							E('strong', {}, ':'),
							this._schedMinSel
						])
					]),
					E('label', { class: 'nilia-suite-field' }, [
						E('span', {}, _('Repeat Days')),
						this._daysPresetSel
					]),
					this._customDaysRow
				]),
				E('div', { class: 'nilia-suite-formrow', style: 'justify-content:space-between;align-items:center' }, [
					E('label', { class: 'nilia-pw2b-autolabel' }, [
						this._schedBcastChk,
						E('span', {}, _('Send broadcast'))
					]),
					E('div', { class: 'nilia-pw2b-controls' }, [
						this._schedAddBtn
					])
				])
			]),
			E('h3', { class: 'nilia-suite-subhead' }, _('Active Schedules')),
			E('div', { class: 'cbi-section nilia-pw2b-table-wrap' }, [schedTable])
		]);

		this._syncSchedulesTable(schedules);

		return m.render().then(L.bind(function(mapEl) {
			this._instantMapEl = mapEl;
			var wakeBtnWrap = E('div', {
				class: 'nilia-pw2b-controls',
				style: 'margin-top:12px;justify-content:flex-end'
			}, [
				E('button', {
					type: 'button',
					class: 'btn cbi-button cbi-button-save nilia-pw2b-btn',
					click: L.ui.createHandlerFn(this, 'handleWakeup')
				}, [_('Wake up host')])
			]);
			var firstSection = mapEl.querySelector('.cbi-section');
			if (firstSection) {
				firstSection.appendChild(wakeBtnWrap);
			} else {
				mapEl.appendChild(wakeBtnWrap);
			}
			return E('div', {}, [mapEl, schedSection]);
		}, this));
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
