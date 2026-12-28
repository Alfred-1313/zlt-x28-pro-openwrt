'use strict';
'require view';
'require dom';
'require fs';
'require ui';
'require uci';
'require network';

return view.extend({
	_routeMode: 'direct',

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
		var els = document.querySelectorAll('.diag-action button, .diag-action .cbi-button, .diag-action .cbi-dropdown, .nilia-diag-mode-btn');
		for (var i = 0; i < els.length; i++) {
			els[i].classList.remove('spinning');
			if (disabled) els[i].setAttribute('disabled', 'true');
			else els[i].removeAttribute('disabled');
		}
	},

	_setRouteMode: function(mode) {
		this._routeMode = (mode === 'proxy') ? 'proxy' : 'direct';
		var btns = document.querySelectorAll('.nilia-diag-mode-btn');
		for (var i = 0; i < btns.length; i++) {
			var active = btns[i].getAttribute('data-mode') === this._routeMode;
			btns[i].classList.toggle('active', active);
			btns[i].setAttribute('aria-pressed', active ? 'true' : 'false');
		}
		var hint = document.getElementById('nilia-diag-mode-hint');
		if (hint) {
			var st = this._diagStatus || {};
			if (this._routeMode === 'proxy') {
				if (st.pw2_running) {
					hint.textContent = _('PassWall 2 active (%s) · TCP/HTTPS latency, DNS & exit check').format(st.pw2_node || 'Proxy');
				} else {
					hint.textContent = _('PassWall 2 is paused · shows fallback status & direct path to proxy server');
				}
			} else {
				var parts = [];
				if (st.wan_dev) parts.push('WAN ' + st.wan_dev);
				if (st.wan_dns) parts.push('DNS ' + st.wan_dns);
				hint.textContent = (parts.length ? parts.join(' · ') + ' — ' : '') + _('bypasses PassWall 2');
			}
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
		var is6 = (cmd === 'ping6');
		var addr = this._readTarget(ev);
		if (!addr) return;
		if (this._hasX28Diag) {
			if (this._routeMode === 'proxy') {
				return this.handleCommand('/usr/bin/x28-diag', [is6 ? 'pw2-ping6' : 'pw2-ping', addr], 'PassWall 2 Latency ' + addr);
			}
			return this.handleCommand('/usr/bin/x28-diag', [is6 ? 'ping6' : 'ping', addr], (is6 ? 'Direct IPv6 Ping ' : 'Direct IPv4 Ping ') + addr);
		}
		var exec = is6 ? 'ping6' : 'ping';
		var args = is6 ? ['-6', '-c', '5', addr] : ['-4', '-c', '5', '-W', '1', addr];
		return this.handleCommand(exec, args, (is6 ? 'IPv6 Ping ' : 'IPv4 Ping ') + addr);
	},

	handleTraceroute: function(ev, cmd) {
		var family = (cmd === 'traceroute6') ? '6' : '4';
		var addr = this._readTarget(ev);
		if (!addr) return;
		if (this._hasX28Diag) {
			if (this._routeMode === 'proxy') {
				return this.handleCommand('/usr/bin/x28-diag', [family === '6' ? 'pw2-trace6' : 'pw2-trace', addr], 'PassWall 2 Route Check ' + addr);
			}
			return this.handleCommand('/usr/bin/x28-diag', [family === '6' ? 'traceroute6' : 'traceroute', addr], (family === '6' ? 'Direct IPv6 Traceroute ' : 'Direct IPv4 Traceroute ') + addr);
		}
		if (this._hasMtr) {
			var mtrArgs = ['-r', '-w', '-n', '-c', '2', '-Z', '1', '-G', '1', '-m', '20', '-M', '255', family === '6' ? '-6' : '-4', addr];
			return this.handleCommand('/usr/sbin/mtr', mtrArgs, (family === '6' ? 'IPv6 Traceroute ' : 'IPv4 Traceroute ') + addr);
		}
		var exec = (family === '6') ? '/bin/traceroute6' : '/bin/traceroute';
		var args = [family === '6' ? '-6' : '-4', '-q', '1', '-w', '1', '-n', '-m', '12', addr];
		return this.handleCommand(exec, args, (family === '6' ? 'IPv6 Traceroute ' : 'IPv4 Traceroute ') + addr);
	},

	handleNslookup: function(ev) {
		var addr = this._readTarget(ev);
		if (!addr) return;
		if (this._hasX28Diag) {
			if (this._routeMode === 'proxy') {
				return this.handleCommand('/usr/bin/x28-diag', ['pw2-nslookup', addr], 'PassWall 2 Nslookup ' + addr);
			}
			return this.handleCommand('/usr/bin/x28-diag', ['nslookup', addr], 'Direct Nslookup ' + addr);
		}
		return this.handleCommand('nslookup', [addr], 'Nslookup ' + addr);
	},

	handleArpScan: function(ev) {
		var addr = this._readTarget(ev);
		if (!addr) return;
		if (this._hasX28Diag) {
			return this.handleCommand('/usr/bin/x28-diag', ['arpscan', addr], 'ARP Scan ' + addr);
		}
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
			uci.load('luci'),
			L.resolveDefault(fs.stat('/usr/bin/x28-diag'), {}),
			L.resolveDefault(fs.exec('/usr/bin/x28-diag', ['status']), null)
		]);
	},

	render: function(res) {
		var self = this;
		var has_ping6 = res[0].path || res[1].path;
		var has_traceroute6 = res[2].path || res[3].path;
		var has_arpscan = res[4].path;
		this._hasMtr = !!(res[5] && res[5].path);
		var devices = res[6] || [];
		this._hasX28Diag = !!(res[8] && res[8].path);
		this._diagStatus = {};
		if (res[9] && res[9].code === 0 && res[9].stdout) {
			try { this._diagStatus = JSON.parse(res[9].stdout); } catch (e) {}
		}
		var st = this._diagStatus;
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

		var directHintParts = [];
		if (st.wan_dev) directHintParts.push('WAN ' + st.wan_dev);
		if (st.wan_dns) directHintParts.push('DNS ' + st.wan_dns);
		var initialHint = (directHintParts.length ? directHintParts.join(' · ') + ' — ' : '') + _('bypasses PassWall 2');

		var modeBar = this._hasX28Diag
			? E('div', { 'class': 'nilia-diag-mode-bar' }, [
				E('div', { 'class': 'nilia-diag-mode-left' }, [
					E('span', { 'class': 'nilia-diag-mode-label' }, _('Test Path')),
					st.pw2_installed
						? E('div', { 'class': 'nilia-diag-mode-seg', 'role': 'group', 'aria-label': _('Diagnostic routing path') }, [
							E('button', {
								'type': 'button',
								'class': 'nilia-diag-mode-btn active',
								'data-mode': 'direct',
								'aria-pressed': 'true',
								'click': function() { self._setRouteMode('direct'); }
							}, [_('Direct WAN')]),
							E('button', {
								'type': 'button',
								'class': 'nilia-diag-mode-btn',
								'data-mode': 'proxy',
								'aria-pressed': 'false',
								'title': st.pw2_running
									? _('PassWall 2 running: %s').format(st.pw2_node || 'Active')
									: _('PassWall 2 is currently paused'),
								'click': function() { self._setRouteMode('proxy'); }
							}, [
								E('span', { 'class': 'nilia-diag-dot ' + (st.pw2_running ? 'is-on' : 'is-off'), 'aria-hidden': 'true' }),
								st.pw2_running ? _('Via PassWall 2') : _('Via PassWall 2 (Paused)')
							])
						])
						: E('span', { 'class': 'nilia-diag-mode-badge' }, _('Direct WAN'))
				]),
				E('span', { 'id': 'nilia-diag-mode-hint', 'class': 'nilia-diag-mode-hint' }, initialHint)
			])
			: E([]);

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
			E('div', { 'class': 'cbi-map-descr' }, _('Run network diagnostics over direct ISP WAN (default, bypassing PassWall 2) or through the active PassWall 2 proxy tunnel.')),
			E('div', { 'class': 'cbi-section nilia-diag-controls' }, [
				modeBar,
				E('div', { 'class': 'nilia-diag-grid' }, items)
			]),
			E('div', { 'class': 'cbi-section nilia-diag-output-card' }, [
				E('div', { 'class': 'nilia-diag-status', 'id': 'nilia-diag-status', 'data-state': 'idle', 'role': 'status' }, [
					E('span', {}, _('Ready — choose Direct WAN or Via PassWall 2 and run a test above.'))
				]),
				E('pre', { 'id': 'command-output', 'class': 'nilia-diag-pre' }, '')
			])
		]);
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
