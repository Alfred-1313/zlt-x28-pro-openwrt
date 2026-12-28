'use strict';
'require view';
'require dom';
'require fs';
'require ui';
'require uci';
'require network';

return view.extend({
	_setStatus: function(state, text) {
		var el = document.getElementById('nilia-diag-status');
		if (!el) return;
		el.setAttribute('data-state', state);
		if (state === 'running') {
			dom.content(el, [
				E('span', { 'class': 'nilia-rf-spinner-sm', 'aria-hidden': 'true' }),
				E('span', {}, text)
			]);
		} else {
			dom.content(el, [E('span', {}, text)]);
		}
	},

	_setButtonsDisabled: function(disabled) {
		var els = document.querySelectorAll('.diag-action button, .diag-action .cbi-button, .diag-action .cbi-dropdown');
		for (var i = 0; i < els.length; i++) {
			els[i].classList.remove('spinning');
			if (disabled) els[i].setAttribute('disabled', 'true');
			else els[i].removeAttribute('disabled');
		}
	},

	_readTarget: function(ev) {
		var item = ev && ev.currentTarget && ev.currentTarget.closest ? ev.currentTarget.closest('.nilia-diag-item') : null;
		var field = item ? item.querySelector('input, select') : null;
		return field ? String(field.value || '').trim() : '';
	},

	handleCommand: function(exec, args, label) {
		var self = this;
		var out = document.getElementById('command-output');
		var started = Date.now();
		this._setButtonsDisabled(true);
		this._setStatus('running', _('Running %s…').format(label || exec));
		if (out) out.textContent = '';

		return fs.exec(exec, args).then(function(res) {
			var elapsed = ((Date.now() - started) / 1000).toFixed(1);
			var text = ((res && res.stdout) || '') + ((res && res.stderr) ? ((res.stdout ? '\n' : '') + res.stderr) : '');
			if (out) out.textContent = text || _('(no output)');
			if (res && res.code === 0) {
				self._setStatus('done', _('Completed in %ss').format(elapsed));
			} else {
				self._setStatus('error', _('Finished with exit code %d in %ss').format(res ? res.code : 1, elapsed));
			}
		}).catch(function(err) {
			var elapsed = ((Date.now() - started) / 1000).toFixed(1);
			var msg = (err && err.message) ? err.message : String(err);
			if (out) out.textContent = msg;
			self._setStatus('error', _('Failed in %ss: %s').format(elapsed, msg));
		}).finally(function() {
			self._setButtonsDisabled(false);
		});
	},

	handlePing: function(ev, cmd) {
		var exec = (cmd === 'ping6') ? 'ping6' : 'ping';
		var addr = this._readTarget(ev);
		if (!addr) return;
		var args = (exec === 'ping') ? ['-4', '-c', '5', '-W', '1', addr] : ['-6', '-c', '5', addr];
		return this.handleCommand(exec, args, (exec === 'ping6' ? 'IPv6 Ping ' : 'IPv4 Ping ') + addr);
	},

	handleTraceroute: function(ev, cmd) {
		var family = (cmd === 'traceroute6') ? '6' : '4';
		var addr = this._readTarget(ev);
		if (!addr) return;
		if (this._hasMtr) {
			var mtrArgs = ['-r', '-w', '-c', '2', '-Z', '1', '-G', '1', '-m', '20', family === '6' ? '-6' : '-4', addr];
			return this.handleCommand('/usr/sbin/mtr', mtrArgs, (family === '6' ? 'IPv6 Traceroute ' : 'IPv4 Traceroute ') + addr);
		}
		var exec = (family === '6') ? '/bin/traceroute6' : '/bin/traceroute';
		var args = [family === '6' ? '-6' : '-4', '-q', '1', '-w', '1', '-n', '-m', '12', addr];
		return this.handleCommand(exec, args, (family === '6' ? 'IPv6 Traceroute ' : 'IPv4 Traceroute ') + addr);
	},

	handleNslookup: function(ev) {
		var addr = this._readTarget(ev);
		if (!addr) return;
		return this.handleCommand('nslookup', [addr], 'Nslookup ' + addr);
	},

	handleArpScan: function(ev) {
		var addr = this._readTarget(ev);
		if (!addr) return;
		return this.handleCommand('arp-scan', ['-l', '-I', addr], 'ARP Scan ' + addr);
	},

	load: function() {
		return Promise.all([
			L.resolveDefault(fs.stat('/bin/ping6'), {}),
			L.resolveDefault(fs.stat('/usr/bin/ping6'), {}),
			L.resolveDefault(fs.stat('/bin/traceroute6'), {}),
			L.resolveDefault(fs.stat('/usr/bin/traceroute6'), {}),
			L.resolveDefault(fs.stat('/usr/bin/arp-scan'), {}),
			L.resolveDefault(fs.stat('/usr/sbin/mtr'), {}),
			network.getDevices(),
			uci.load('luci')
		]);
	},

	render: function(res) {
		var has_ping6 = res[0].path || res[1].path;
		var has_traceroute6 = res[2].path || res[3].path;
		var has_arpscan = res[4].path;
		this._hasMtr = !!(res[5] && res[5].path);
		var devices = res[6] || [];
		var dns_host = uci.get('luci', 'diag', 'dns') || 'openwrt.org';
		var ping_host = uci.get('luci', 'diag', 'ping') || 'openwrt.org';
		var route_host = uci.get('luci', 'diag', 'route') || 'openwrt.org';

		var pingAction = has_ping6
			? new ui.ComboButton('ping', {
				'ping': '%s %s'.format(_('IPv4'), _('Ping')),
				'ping6': '%s %s'.format(_('IPv6'), _('Ping'))
			}, {
				'click': L.bind(this.handlePing, this),
				'classes': {
					'ping': 'btn cbi-button cbi-button-action',
					'ping6': 'btn cbi-button cbi-button-action'
				}
			}).render()
			: E('button', {
				'type': 'button',
				'class': 'cbi-button cbi-button-action',
				'click': L.bind(this.handlePing, this)
			}, [_('Ping')]);

		var traceAction = (has_traceroute6 || this._hasMtr)
			? new ui.ComboButton('traceroute', {
				'traceroute': '%s %s'.format(_('IPv4'), _('Traceroute')),
				'traceroute6': '%s %s'.format(_('IPv6'), _('Traceroute'))
			}, {
				'click': L.bind(this.handleTraceroute, this),
				'classes': {
					'traceroute': 'btn cbi-button cbi-button-action',
					'traceroute6': 'btn cbi-button cbi-button-action'
				}
			}).render()
			: E('button', {
				'type': 'button',
				'class': 'cbi-button cbi-button-action',
				'click': L.bind(this.handleTraceroute, this)
			}, [_('Traceroute')]);

		var nslookupAction = E('button', {
			'type': 'button',
			'class': 'cbi-button cbi-button-action',
			'click': L.bind(this.handleNslookup, this)
		}, [_('Nslookup')]);

		var items = [
			E('div', { 'class': 'nilia-diag-item' }, [
				E('label', { 'class': 'nilia-diag-item-title', 'for': 'nilia-diag-ping' }, _('Ping')),
				E('input', { 'id': 'nilia-diag-ping', 'class': 'cbi-input-text nilia-diag-input', 'type': 'text', 'value': ping_host }),
				E('span', { 'class': 'diag-action' }, [pingAction])
			]),
			E('div', { 'class': 'nilia-diag-item' }, [
				E('label', { 'class': 'nilia-diag-item-title', 'for': 'nilia-diag-trace' }, _('Traceroute')),
				E('input', { 'id': 'nilia-diag-trace', 'class': 'cbi-input-text nilia-diag-input', 'type': 'text', 'value': route_host }),
				E('span', { 'class': 'diag-action' }, [traceAction])
			]),
			E('div', { 'class': 'nilia-diag-item' }, [
				E('label', { 'class': 'nilia-diag-item-title', 'for': 'nilia-diag-dns' }, _('Nslookup')),
				E('input', { 'id': 'nilia-diag-dns', 'class': 'cbi-input-text nilia-diag-input', 'type': 'text', 'value': dns_host }),
				E('span', { 'class': 'diag-action' }, [nslookupAction])
			])
		];

		if (has_arpscan) {
			items.push(E('div', { 'class': 'nilia-diag-item' }, [
				E('label', { 'class': 'nilia-diag-item-title', 'for': 'nilia-diag-arp' }, _('Arp-scan')),
				E('select', { 'id': 'nilia-diag-arp', 'class': 'cbi-input-select nilia-diag-input' }, devices.map(function(device) {
					if (!device.isUp()) return E([]);
					return E('option', { 'value': device.getName() }, [device.getI18n()]);
				})),
				E('span', { 'class': 'diag-action' }, [
					E('button', {
						'type': 'button',
						'class': 'cbi-button cbi-button-action',
						'click': L.bind(this.handleArpScan, this)
					}, [_('Arp-scan')])
				])
			]));
		}

		return E('div', { 'class': 'cbi-map' }, [
			E('h2', {}, [_('Diagnostics')]),
			E('div', { 'class': 'cbi-map-descr' }, _('Execution of various network commands to check the connection and name resolution to other systems.')),
			E('div', { 'class': 'cbi-section nilia-diag-controls' }, [
				E('div', { 'class': 'nilia-diag-grid' }, items)
			]),
			E('div', { 'class': 'cbi-section nilia-diag-output-card' }, [
				E('div', { 'class': 'nilia-diag-status', 'id': 'nilia-diag-status', 'data-state': 'idle', 'role': 'status' }, [
					E('span', {}, _('Ready — run Ping, Traceroute, or Nslookup above.'))
				]),
				E('pre', { 'id': 'command-output', 'class': 'nilia-diag-pre' }, '')
			])
		]);
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
