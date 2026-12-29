'use strict';
'require baseclass';
'require dom';
'require network';
'require uci';
'require fs';
'require ui';
'require x28-qr';
'require rpc';

function format_radio_label(radioDev) {
	var name = radioDev.getName(),
		band = (uci.get('wireless', name, 'band') || '').toLowerCase(),
		hw = L.toArray(radioDev.getHWModes ? radioDev.getHWModes() : null),
		gen = (hw.indexOf('ax') >= 0) ? 'Wi-Fi 6' : ((hw.indexOf('ac') >= 0) ? 'Wi-Fi 5' : 'Wi-Fi');
	if (band == '2g' || /2g/i.test(name)) return gen + ' · 2.4 GHz';
	if (band == '5g' || /5g/i.test(name)) return gen + ' · 5 GHz';
	if (band == '6g' || /6g/i.test(name)) return gen + ' · 6 GHz';
	return name;
}

function ltrSpan(text) {
	return E('span', { dir: 'ltr', style: 'unicode-bidi:isolate;display:inline-block' }, String(text));
}

function isGuestWifiNet(net) {
	var sid = String(net && net.sid || '');
	if (/guest/i.test(sid)) return true;
	var nets = L.toArray(uci.get('wireless', sid, 'network'));
	return nets.indexOf('guest') >= 0;
}

return baseclass.extend({
	title: _('Wireless'),
	WPSTranslateTbl: {
		Disabled: _('Disabled'),
		Active: _('Active'),
		'Timed-out': _('Timed-out'),
		Overlap: _('Overlap'),
		Unknown: _('Unknown')
	},
	callSessionAccess: rpc.declare({
		object: 'session',
		method: 'access',
		params: ['scope', 'object', 'function'],
		expect: { access: false }
	}),
	wifirate: function(rt) {
		var s = '%.1f\xa0%s, %d\xa0%s'.format(rt.rate / 1000, _('Mbit/s'), rt.mhz, _('MHz')),
			ht = rt.ht, vht = rt.vht, mhz = rt.mhz, nss = rt.nss, mcs = rt.mcs, sgi = rt.short_gi,
			he = rt.he, he_gi = rt.he_gi, he_dcm = rt.he_dcm;
		if (ht || vht) {
			if (vht) s += ', VHT-MCS\xa0%d'.format(mcs);
			if (nss) s += ', VHT-NSS\xa0%d'.format(nss);
			if (ht) s += ', MCS\xa0%s'.format(mcs);
			if (sgi) s += ', ' + _('Short GI').replace(/ /g, '\xa0');
		}
		if (he) {
			s += ', HE-MCS\xa0%d'.format(mcs);
			if (nss) s += ', HE-NSS\xa0%d'.format(nss);
			if (he_gi) s += ', HE-GI\xa0%d'.format(he_gi);
			if (he_dcm) s += ', HE-DCM\xa0%d'.format(he_dcm);
		}
		return s;
	},
	handleDelClient: function(wifinet, mac, ev, cmd) {
		var exec = cmd || 'disconnect';
		dom.parent(ev.currentTarget, '.tr').style.opacity = 0.5;
		ev.currentTarget.classList.add('spinning');
		ev.currentTarget.disabled = true;
		ev.currentTarget.blur();
		wifinet.disconnectClient(mac, true, 5, 60000);
		if (exec == 'addlist') {
			wifinet.maclist.push(mac);
			uci.set('wireless', wifinet.sid, 'maclist', wifinet.maclist);
			return uci.save().then(L.bind(L.ui.changes.init, L.ui.changes)).then(L.bind(L.ui.changes.displayChanges, L.ui.changes));
		}
	},
	handleGetWPSStatus: function(wifinet) {
		return rpc.declare({ object: 'hostapd.%s'.format(wifinet), method: 'wps_status' })();
	},
	handleCallWPS: function(wifinet, ev) {
		ev.currentTarget.classList.add('spinning');
		ev.currentTarget.disabled = true;
		ev.currentTarget.blur();
		return rpc.declare({ object: 'hostapd.%s'.format(wifinet), method: 'wps_start' })();
	},
	handleCancelWPS: function(wifinet, ev) {
		ev.currentTarget.classList.add('spinning');
		ev.currentTarget.disabled = true;
		ev.currentTarget.blur();
		return rpc.declare({ object: 'hostapd.%s'.format(wifinet), method: 'wps_cancel' })();
	},
	renderbox: function(radio, networks, guestInfo) {
		var chan = null, freq = null, rate = null, badges = [];
		var guestCount = (guestInfo && Array.isArray(guestInfo.clients)) ? guestInfo.clients.length : 0;

		for (var i = 0; i < networks.length; i++) {
			var net = networks[i],
				is_assoc = (net.getBSSID() != '00:00:00:00:00:00' && net.getChannel() && !net.isDisabled()),
				quality = net.getSignalPercent(),
				isGuest = isGuestWifiNet(net);

			var icon;
			if (net.isDisabled())
				icon = L.resource('icons/signal-none.png');
			else if (is_assoc && quality <= 0)
				icon = L.resource('icons/signal-75-100.png');
			else if (quality <= 0)
				icon = L.resource('icons/signal-0.png');
			else if (quality < 25)
				icon = L.resource('icons/signal-0-25.png');
			else if (quality < 50)
				icon = L.resource('icons/signal-25-50.png');
			else if (quality < 75)
				icon = L.resource('icons/signal-50-75.png');
			else
				icon = L.resource('icons/signal-75-100.png');

			var WPS_button = null;
			if (net.isWPSEnabled) {
				if (net.wps_status == 'Active') {
					WPS_button = E('button', {
						'class': 'cbi-button cbi-button-remove',
						'click': L.bind(this.handleCancelWPS, this, net.getIfname())
					}, [_('Stop WPS')]);
				} else {
					WPS_button = E('button', {
						'class': 'cbi-button cbi-button-apply',
						'click': L.bind(this.handleCallWPS, this, net.getIfname())
					}, [_('Start WPS')]);
				}
			}

			var assocCount = (net.assoclist && net.assoclist.length) ? net.assoclist.length : (isGuest ? guestCount : 0);
			var ssidVal = isGuest
				? E('span', { class: 'nilia-rf-cell-acts' }, [
					ltrSpan(net.getActiveSSID() || '?'),
					E('span', { class: 'nilia-pw2b-badge nilia-pw2b-accent' }, _('Guest'))
				])
				: ltrSpan(net.getActiveSSID() || '?');

			var guestActions = isGuest
				? E('a', {
					class: 'btn cbi-button cbi-button-neutral nilia-rf-act-btn',
					href: L.url('admin', 'network', 'guestwifi'),
					style: 'margin-top:6px;'
				}, _('Guest Settings & QR'))
				: null;

			var badge = renderBadge(
				icon,
				is_assoc && quality <= 0
					? _('Active AP')
					: '%s: %d dBm / %s: %d%%'.format(_('Signal'), net.getSignal(), _('Quality'), quality),
				_('SSID'), ssidVal,
				_('Mode'), net.getActiveMode(),
				_('BSSID'), is_assoc ? ltrSpan(net.getActiveBSSID() || '-') : null,
				_('Encryption'), is_assoc ? ltrSpan(net.getActiveEncryption()) : null,
				_('Associations'), is_assoc ? String(assocCount) : null,
				null, is_assoc ? null : E('em', net.isDisabled() ? _('Wireless is disabled') : _('Wireless is not associated')),
				_('WPS status'), this.WPSTranslateTbl[net.wps_status],
				'', WPS_button,
				'', guestActions
			);
			badges.push(badge);
			chan = (chan != null) ? chan : net.getChannel();
			freq = (freq != null) ? freq : net.getFrequency();
			rate = (rate != null) ? rate : net.getBitRate();
		}

		return E('div', { class: 'ifacebox' }, [
			E('div', { class: 'ifacebox-head center ' + (radio.isUp() ? 'active' : '') },
				E('strong', { 'class': 'nilia-radio-title', 'title': radio.getName() }, format_radio_label(radio))),
			E('div', { class: 'ifacebox-body left' }, [
				L.itemlist(E('span'), [
					_('Type'), ltrSpan(radio.getI18n().replace(/^Generic | Wireless Controller .+$/g, '')),
					_('Channel'), chan ? ltrSpan('%d (%.3f GHz)'.format(chan, freq)) : '-',
					_('Bitrate'), rate ? ltrSpan('%d Mbit/s'.format(rate)) : '-'
				]),
				E('div', {}, badges)
			])
		]);
	},
	isWPSEnabled: {},
	load: function() {
		return Promise.all([
			network.getWifiDevices(),
			network.getWifiNetworks(),
			network.getHostHints(),
			this.callSessionAccess('access-group', 'luci-mod-status-index-wifi', 'read'),
			this.callSessionAccess('access-group', 'luci-mod-status-index-wifi', 'write'),
			uci.load('wireless'),
			L.resolveDefault(fs.exec('/usr/bin/x28-guestwifi', ['--status']), null).then(function(r) {
				try { return JSON.parse((r && r.stdout) || '{}'); } catch (e) { return null; }
			})
		]).then(L.bind(function(data) {
			var tasks = [], radios_networks_hints = data[1], hasWPS = L.hasSystemFeature('hostapd', 'wps');
			for (var i = 0; i < radios_networks_hints.length; i++) {
				tasks.push(L.resolveDefault(radios_networks_hints[i].getAssocList(), []).then(L.bind(function(net, list) {
					net.assoclist = list.sort(function(a, b) { return a.mac > b.mac; });
				}, this, radios_networks_hints[i])));
				if (hasWPS && uci.get('wireless', radios_networks_hints[i].sid, 'wps_pushbutton') == '1') {
					radios_networks_hints[i].isWPSEnabled = true;
					tasks.push(L.resolveDefault(this.handleGetWPSStatus(radios_networks_hints[i].getIfname()), null).then(L.bind(function(net, wdata) {
						net.wps_status = wdata ? wdata.pbc_status : _('No Data');
					}, this, radios_networks_hints[i])));
				}
			}
			return Promise.all(tasks).then(function() { return data; });
		}, this));
	},
	render: function(data) {
		var radios = data[0], networks = data[1], hosthints = data[2],
			hasReadPermission = data[3], hasWritePermission = data[4], guestInfo = data[6];
		var table = E('div', { 'class': 'network-status-table' });
		for (var i = 0; i < radios.sort(function(a, b) { return a.getName() > b.getName() ? 1 : -1; }).length; i++)
			table.appendChild(this.renderbox(radios[i], networks.filter(function(net) { return net.getWifiDeviceName() == radios[i].getName(); }), guestInfo));
		if (!table.lastElementChild) return null;

		var guestBar;
		if (guestInfo && guestInfo.enabled) {
			var gSsid = guestInfo.ssid || 'Guest';
			var gPass = guestInfo.password || '';
			var gCount = (guestInfo.clients || []).length;
			var qrMini = gPass ? x28_qr.wifiSvg(gSsid, gPass, 'nilia-qr-svg') : null;
			if (qrMini) {
				qrMini.style.width = '72px';
				qrMini.style.height = '72px';
				qrMini.style.borderRadius = '8px';
				qrMini.style.border = '1px solid var(--nilia-border-subtle)';
				qrMini.style.background = '#ffffff';
				qrMini.style.padding = '3px';
				qrMini.style.flexShrink = '0';
				qrMini.style.cursor = 'pointer';
				qrMini.setAttribute('title', _('Click to enlarge Guest Wi-Fi QR'));
				qrMini.addEventListener('click', function() {
					var bigQr = x28_qr.wifiSvg(gSsid, gPass, 'nilia-qr-svg');
					if (bigQr) { bigQr.style.width = '210px'; bigQr.style.height = '210px'; bigQr.style.borderRadius = '8px'; }
					ui.showModal(_('Guest Wi-Fi QR Code'), [
						E('div', { style: 'display:flex;flex-direction:column;align-items:center;gap:8px;padding:4px 0;' }, [
							bigQr || '',
							E('strong', { dir: 'ltr', style: 'unicode-bidi:isolate;font-size:15px;' }, gSsid),
							E('code', { class: 'nilia-qr-pass', dir: 'ltr', style: 'unicode-bidi:isolate;' }, gPass),
							E('div', { class: 'nilia-pw2b-stat-sub', style: 'text-align:center;' }, _('Scan with your phone camera to join Guest Wi-Fi.'))
						]),
						E('div', { class: 'right' }, [
							E('button', { type: 'button', class: 'btn cbi-button cbi-button-neutral', click: ui.hideModal }, _('Close'))
						])
					], 'nilia-qr-modal');
				});
			}
			guestBar = E('div', {
				class: 'nilia-pw2b-topbar nilia-guest-ov-card',
				style: 'margin-top:16px;margin-bottom:24px;padding:12px 16px;border:1px solid var(--nilia-border-subtle);border-radius:12px;background:var(--nilia-surface-card);gap:16px;'
			}, [
				E('div', { style: 'display:flex;align-items:center;gap:12px;flex-wrap:wrap;' }, [
					qrMini || '',
					E('div', { style: 'display:flex;flex-direction:column;gap:4px;' }, [
						E('div', { style: 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;' }, [
							E('strong', { dir: 'ltr', style: 'unicode-bidi:isolate;' }, gSsid),
							E('span', { class: 'nilia-pw2b-badge nilia-pw2b-accent' }, _('Guest')),
							E('span', { class: 'nilia-pw2b-stat-sub' }, _('%d devices').format(gCount))
						]),
						gPass ? E('div', { style: 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;' }, [
							E('span', { class: 'nilia-pw2b-stat-sub' }, _('Password:')),
							E('code', { class: 'nilia-qr-pass', dir: 'ltr', style: 'unicode-bidi:isolate;padding:2px 8px;' }, gPass)
						]) : ''
					])
				]),
				E('div', { style: 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;' }, [
					gPass ? E('button', {
						type: 'button',
						class: 'btn cbi-button cbi-button-neutral nilia-rf-act-btn',
						click: function() {
							var copyOk = function() {
								var n = ui.addNotification(null, E('p', _('Guest Wi-Fi password copied.')), 'info');
								if (n) window.setTimeout(function() { if (n.parentNode) n.parentNode.removeChild(n); }, 3500);
							};
							if (navigator.clipboard && navigator.clipboard.writeText) {
								navigator.clipboard.writeText(gPass).then(copyOk).catch(function() {});
							}
						}
					}, _('Copy Password')) : '',
					E('a', {
						class: 'btn cbi-button cbi-button-neutral nilia-rf-act-btn',
						href: L.url('admin', 'network', 'guestwifi')
					}, _('Guest Wi-Fi Settings'))
				])
			]);
		} else {
			guestBar = E('div', { class: 'nilia-pw2b-topbar nilia-guest-ov-card', style: 'margin-top:16px;margin-bottom:24px;' }, [
				E('span', { class: 'nilia-pw2b-stat-sub' }, _('Guest Wi-Fi is currently disabled.')),
				E('a', {
					class: 'btn cbi-button cbi-button-neutral nilia-rf-act-btn',
					href: L.url('admin', 'network', 'guestwifi')
				}, _('Guest Wi-Fi Settings'))
			]);
		}

		var assoclist = E('table', { 'class': 'table assoclist' }, [
			E('tr', { 'class': 'tr table-titles' }, [
				E('th', { 'class': 'th nowrap' }, _('Network')),
				E('th', { 'class': 'th hide-xs' }, _('MAC address')),
				E('th', { 'class': 'th' }, _('Host')),
				E('th', { 'class': 'th' }, '%s / %s'.format(_('Signal'), _('Noise'))),
				E('th', { 'class': 'th' }, '%s / %s'.format(_('RX Rate'), _('TX Rate')))
			])
		]);
		var rows = [];
		for (var i2 = 0; i2 < networks.length; i2++) {
			var macfilter = uci.get('wireless', networks[i2].sid, 'macfilter'), maclist = {};
			if (macfilter != null && macfilter != 'disable') {
				networks[i2].maclist = L.toArray(uci.get('wireless', networks[i2].sid, 'maclist'));
				for (var j = 0; j < networks[i2].maclist.length; j++) {
					var mac = networks[i2].maclist[j].toUpperCase();
					maclist[mac] = true;
				}
			}
			for (var k = 0; k < networks[i2].assoclist.length; k++) {
				var bss = networks[i2].assoclist[k],
					name = hosthints.getHostnameByMACAddr(bss.mac),
					ipv4 = hosthints.getIPAddrByMACAddr(bss.mac),
					ipv6 = hosthints.getIP6AddrByMACAddr(bss.mac);
				var icon;
				var q = Math.min((bss.signal + 110) / 70 * 100, 100);
				if (q == 0) icon = L.resource('icons/signal-0.png');
				else if (q < 25) icon = L.resource('icons/signal-0-25.png');
				else if (q < 50) icon = L.resource('icons/signal-25-50.png');
				else if (q < 75) icon = L.resource('icons/signal-50-75.png');
				else icon = L.resource('icons/signal-75-100.png');
				var sig_title, sig_value;
				if (bss.noise) {
					sig_value = '%d/%d\xa0%s'.format(bss.signal, bss.noise, _('dBm'));
					sig_title = '%s: %d %s / %s: %d %s / %s %d'.format(_('Signal'), bss.signal, _('dBm'), _('Noise'), bss.noise, _('dBm'), _('SNR'), bss.signal - bss.noise);
				} else {
					sig_value = '%d\xa0%s'.format(bss.signal, _('dBm'));
					sig_title = '%s: %d %s'.format(_('Signal'), bss.signal, _('dBm'));
				}
				var hint;
				if (name && ipv4 && ipv6) hint = '%s <span class="hide-xs">(%s, %s)</span>'.format(name, ipv4, ipv6);
				else if (name && (ipv4 || ipv6)) hint = '%s <span class="hide-xs">(%s)</span>'.format(name, ipv4 || ipv6);
				else hint = name || ipv4 || ipv6 || '?';
				var ifn = networks[i2].getIfname(),
					ssid = networks[i2].getActiveSSID() || networks[i2].getShortName(),
					rdev = networks[i2].getWifiDeviceName() || '',
					bandRaw = (uci.get('wireless', rdev, 'band') || '').toLowerCase(),
					bandLbl = (bandRaw == '5g' || /5g|rai/i.test(rdev + ifn)) ? '5 GHz' : ((bandRaw == '2g' || /2g|ra0/i.test(rdev + ifn)) ? '2.4 GHz' : ifn);
				var row = [
					E('span', { 'class': 'ifacebadge nilia-assoc-net', 'title': networks[i2].getI18n(), 'data-ifname': ifn, 'data-ssid': ssid }, [
						E('span', { 'class': 'nilia-assoc-icon', 'aria-hidden': 'true' }),
						E('span', { 'class': 'nilia-assoc-ssid' }, [ssid, ' ', E('small', { 'class': 'nilia-assoc-band' }, bandLbl)])
					]),
					bss.mac,
					hint,
					E('span', { 'class': 'ifacebadge', 'title': sig_title, 'data-signal': bss.signal, 'data-noise': bss.noise }, [
						E('img', { 'src': icon }), E('span', {}, [' ', sig_value])
					]),
					E('span', {}, [E('span', this.wifirate(bss.rx)), E('br'), E('span', this.wifirate(bss.tx))])
				];
				if (networks[i2].isClientDisconnectSupported() && hasWritePermission) {
					if (assoclist.firstElementChild.childNodes.length < 6)
						assoclist.firstElementChild.appendChild(E('th', { 'class': 'th cbi-section-actions' }));
					if (macfilter != null && macfilter != 'disable' && !maclist[bss.mac]) {
						row.push(new L.ui.ComboButton('button', {
							addlist: macfilter == 'allow' ? _('Add to Whitelist') : _('Add to Blacklist'),
							disconnect: _('Disconnect')
						}, {
							click: L.bind(this.handleDelClient, this, networks[i2], bss.mac),
							sort: ['disconnect', 'addlist'],
							classes: { addlist: 'btn cbi-button cbi-button-remove', disconnect: 'btn cbi-button cbi-button-remove' }
						}).render());
					} else {
						row.push(E('button', {
							'class': 'cbi-button cbi-button-remove',
							'click': L.bind(this.handleDelClient, this, networks[i2], bss.mac)
						}, [_('Disconnect')]));
					}
				} else {
					row.push('-');
				}
				rows.push(row);
			}
		}
		cbi_update_table(assoclist, rows, E('em', _('No information available')));
		return E([
			table,
			E('h3', { style: 'margin-top:20px;margin-bottom:8px;' }, _('Guest Wi-Fi')),
			guestBar,
			hasReadPermission ? E('h3', { style: 'margin-top:24px;margin-bottom:8px;' }, _('Associated Stations')) : E([]),
			hasReadPermission ? assoclist : E([])
		]);
	}
});
