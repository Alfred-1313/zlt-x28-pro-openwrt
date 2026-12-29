'use strict';
'require view';
'require dom';
'require fs';
'require ui';

/* Minimal offline ISO/IEC 18004 QR Code encoder (Byte mode, ECC-L, versions 1-6, up to 134 bytes) */
var QREncoder = (function() {
	var EXP = new Array(512), LOG = new Array(256);
	for (var i = 0, x = 1; i < 255; i++) {
		EXP[i] = x; LOG[x] = i;
		x <<= 1; if (x & 256) x ^= 285;
	}
	for (var j = 255; j < 512; j++) EXP[j] = EXP[j - 255];

	function gfMul(a, b) { return (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]]; }
	function rsGen(deg) {
		var p = [1];
		for (var i = 0; i < deg; i++) {
			var next = new Array(p.length + 1).fill(0);
			for (var j = 0; j < p.length; j++) {
				next[j] ^= p[j];
				next[j + 1] ^= gfMul(p[j], EXP[i]);
			}
			p = next;
		}
		return p;
	}
	function rsEncode(data, ecLen) {
		var gen = rsGen(ecLen);
		var buf = data.concat(new Array(ecLen).fill(0));
		for (var i = 0; i < data.length; i++) {
			var coef = buf[i];
			if (coef !== 0) {
				for (var j = 0; j < gen.length; j++) buf[i + j] ^= gfMul(gen[j], coef);
			}
		}
		return buf.slice(data.length);
	}

	// [ver, dataCodewords, ecPerBlock, blocks, alignPositions]
	var VERS = [
		null,
		[1, 19, 7, 1, []],
		[2, 34, 10, 1, [6, 18]],
		[3, 55, 15, 1, [6, 22]],
		[4, 80, 20, 1, [6, 26]],
		[5, 108, 26, 1, [6, 30]],
		[6, 136, 18, 2, [6, 34]]
	];
	// Format info (ECC-L = 01, masks 0..7)
	var FMT = [0x77c4, 0x72f3, 0x7daa, 0x789d, 0x662f, 0x6318, 0x6c41, 0x6976];

	function utf8Bytes(str) {
		var out = [];
		for (var i = 0; i < str.length; i++) {
			var c = str.charCodeAt(i);
			if (c < 0x80) out.push(c);
			else if (c < 0x800) { out.push(0xc0 | (c >> 6), 0x80 | (c & 63)); }
			else { out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63)); }
		}
		return out;
	}

	function encode(text) {
		var bytes = utf8Bytes(text);
		var vinfo = null;
		for (var v = 1; v < VERS.length; v++) {
			if (bytes.length + 2 <= VERS[v][1]) { vinfo = VERS[v]; break; }
		}
		if (!vinfo) return null;
		var ver = vinfo[0], dcLen = vinfo[1], ecLen = vinfo[2], blocks = vinfo[3], align = vinfo[4];
		var bits = [];
		function pushBits(val, len) { for (var b = len - 1; b >= 0; b--) bits.push((val >> b) & 1); }
		pushBits(4, 4); // Byte mode
		pushBits(bytes.length, 8);
		for (var i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);
		for (var t = 0; t < 4 && bits.length < dcLen * 8; t++) bits.push(0);
		while (bits.length % 8 !== 0) bits.push(0);
		var data = [];
		for (var k = 0; k < bits.length; k += 8) {
			var b = 0;
			for (var m = 0; m < 8; m++) b = (b << 1) | bits[k + m];
			data.push(b);
		}
		var pad = [0xec, 0x11], pi = 0;
		while (data.length < dcLen) { data.push(pad[pi]); pi ^= 1; }

		var perBlk = Math.floor(dcLen / blocks);
		var dBlks = [], eBlks = [];
		for (var bi = 0; bi < blocks; bi++) {
			var blk = data.slice(bi * perBlk, (bi + 1) * perBlk);
			dBlks.push(blk);
			eBlks.push(rsEncode(blk, ecLen));
		}
		var cw = [];
		for (var r = 0; r < perBlk; r++) for (var c = 0; c < blocks; c++) cw.push(dBlks[c][r]);
		for (var r2 = 0; r2 < ecLen; r2++) for (var c2 = 0; c2 < blocks; c2++) cw.push(eBlks[c2][r2]);

		var size = ver * 4 + 17;
		var mat = [], isFn = [];
		for (var y = 0; y < size; y++) {
			mat.push(new Array(size).fill(0));
			isFn.push(new Array(size).fill(false));
		}
		function setFn(r, c, v) { if (r >= 0 && c >= 0 && r < size && c < size) { mat[r][c] = v ? 1 : 0; isFn[r][c] = true; } }
		function drawFinder(r0, c0) {
			for (var dr = -1; dr <= 7; dr++) for (var dc = -1; dc <= 7; dc++) {
				var on = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6 &&
					(dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
				setFn(r0 + dr, c0 + dc, on);
			}
		}
		drawFinder(0, 0); drawFinder(0, size - 7); drawFinder(size - 7, 0);
		for (var i2 = 8; i2 < size - 8; i2++) { setFn(6, i2, i2 % 2 === 0); setFn(i2, 6, i2 % 2 === 0); }
		setFn(size - 8, 8, 1);
		for (var a1 = 0; a1 < align.length; a1++) for (var a2 = 0; a2 < align.length; a2++) {
			var ar = align[a1], ac = align[a2];
			if ((ar === 6 && ac === 6) || (ar === 6 && ac === size - 7) || (ar === size - 7 && ac === 6)) continue;
			for (var dr2 = -2; dr2 <= 2; dr2++) for (var dc2 = -2; dc2 <= 2; dc2++) {
				var dist = Math.max(Math.abs(dr2), Math.abs(dc2));
				setFn(ar + dr2, ac + dc2, dist !== 1);
			}
		}
		// Reserve format info areas
		for (var f = 0; f <= 8; f++) {
			if (f !== 6) { isFn[8][f] = true; isFn[f][8] = true; }
		}
		for (var f2 = 0; f2 < 8; f2++) { isFn[8][size - 1 - f2] = true; isFn[size - 1 - f2][8] = true; }

		// Place data bits (mask 0: (r + c) % 2 === 0)
		var bitIdx = 0, totalBits = cw.length * 8, up = true;
		for (var col = size - 1; col >= 1; col -= 2) {
			if (col === 6) col = 5;
			for (var step = 0; step < size; step++) {
				var row = up ? (size - 1 - step) : step;
				for (var dx = 0; dx < 2; dx++) {
					var cc = col - dx;
					if (isFn[row][cc]) continue;
					var bit = 0;
					if (bitIdx < totalBits) {
						bit = (cw[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1;
						bitIdx++;
					}
					if ((row + cc) % 2 === 0) bit ^= 1;
					mat[row][cc] = bit;
				}
			}
			up = !up;
		}

		// Write format info for ECC-L, mask 0
		var fmt = FMT[0];
		for (var fi = 0; fi < 15; fi++) {
			var fbit = (fmt >> fi) & 1;
			if (fi < 6) mat[fi][8] = fbit;
			else if (fi < 8) mat[fi + 1][8] = fbit;
			else mat[size - 15 + fi][8] = fbit;
			if (fi < 8) mat[8][size - 1 - fi] = fbit;
			else if (fi < 9) mat[8][15 - fi] = fbit;
			else mat[8][14 - fi] = fbit;
		}
		return mat;
	}

	function toSvg(text) {
		var mat = encode(text);
		if (!mat) return E('div', { class: 'nilia-pw2b-muted' }, _('QR payload too long'));
		var ns = 'http://www.w3.org/2000/svg';
		var n = mat.length, quiet = 4, dim = n + quiet * 2;
		var svg = document.createElementNS(ns, 'svg');
		svg.setAttribute('viewBox', '0 0 ' + dim + ' ' + dim);
		svg.setAttribute('class', 'nilia-qr-svg');
		svg.setAttribute('role', 'img');
		svg.setAttribute('aria-label', _('Guest Wi-Fi QR Code'));
		var bg = document.createElementNS(ns, 'rect');
		bg.setAttribute('width', dim); bg.setAttribute('height', dim);
		bg.setAttribute('fill', '#ffffff');
		svg.appendChild(bg);
		var d = '';
		for (var r = 0; r < n; r++) {
			for (var c = 0; c < n; c++) {
				if (mat[r][c]) d += 'M' + (c + quiet) + ',' + (r + quiet) + 'h1v1h-1z';
			}
		}
		var path = document.createElementNS(ns, 'path');
		path.setAttribute('d', d);
		path.setAttribute('fill', '#111111');
		svg.appendChild(path);
		return svg;
	}
	return { toSvg: toSvg };
})();

function qrEscape(s) {
	return String(s || '').replace(/([\\;,:"])/g, '\\$1');
}

function genPass() {
	var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
	var out = '';
	var cryptoObj = (typeof window !== 'undefined') ? (window.crypto || window.msCrypto) : null;
	if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
		var max = 256 - (256 % chars.length);
		var buf = new Uint8Array(24);
		while (out.length < 12) {
			cryptoObj.getRandomValues(buf);
			for (var i = 0; i < buf.length && out.length < 12; i++) {
				if (buf[i] < max)
					out += chars.charAt(buf[i] % chars.length);
			}
		}
		return out;
	}
	for (var j = 0; j < 12; j++) out += chars.charAt(Math.floor(Math.random() * chars.length));
	return out;
}

function rotateSsid(currentSsid) {
	var base = String(currentSsid || 'X28-Guest').trim().replace(/-[A-Z0-9]{4}$/, '') || 'X28-Guest';
	if (base.length > 24) base = base.slice(0, 24);
	var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
	var tag = '';
	var cryptoObj = (typeof window !== 'undefined') ? (window.crypto || window.msCrypto) : null;
	if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
		var max = 256 - (256 % chars.length);
		var buf = new Uint8Array(12);
		while (tag.length < 4) {
			cryptoObj.getRandomValues(buf);
			for (var i = 0; i < buf.length && tag.length < 4; i++) {
				if (buf[i] < max) tag += chars.charAt(buf[i] % chars.length);
			}
		}
	} else {
		for (var j = 0; j < 4; j++) tag += chars.charAt(Math.floor(Math.random() * chars.length));
	}
	return base + '-' + tag;
}

return view.extend({
	_busy: false,
	_saved: null,
	_liveClients: [],

	load: function() {
		return fs.exec('/usr/bin/x28-guestwifi', ['--status']).then(function(r) {
			try { return JSON.parse((r && r.stdout) || '{}'); } catch (e) { return {}; }
		}).catch(function() { return {}; });
	},

	_updateDirtyState: function() {
		if (!this._dirtyBanner || !this._saved) return;
		var curEn = !!(this._enChk && this._enChk.checked);
		var curPw2 = !!(this._pw2Chk && this._pw2Chk.checked);
		var curSsid = (this._ssidIn && this._ssidIn.value.trim()) || '';
		var curPass = (this._passIn && this._passIn.value) || '';
		var curBand = (this._bandSel && this._bandSel.value) || '2g';
		var curLim = String((this._limIn && this._limIn.value) || '0');
		var dirty = (curEn !== !!this._saved.enabled) ||
			(curPw2 !== (this._saved.use_passwall !== false)) ||
			(curSsid !== (this._saved.ssid || '')) ||
			(curPass !== (this._saved.password || '')) ||
			(curBand !== (this._saved.band || '2g')) ||
			(curLim !== String(this._saved.limit_mbps || 0));
		this._dirtyBanner.style.display = dirty ? '' : 'none';
	},

	_refreshQr: function() {
		var ssid = (this._ssidIn && this._ssidIn.value.trim()) || 'Guest';
		var pass = (this._passIn && this._passIn.value) || '';
		var payload = 'WIFI:T:WPA;S:' + qrEscape(ssid) + ';P:' + qrEscape(pass) + ';;';
		if (this._qrBox) dom.content(this._qrBox, QREncoder.toSvg(payload));
		if (this._qrSsid) this._qrSsid.textContent = ssid;
		if (this._qrPass) this._qrPass.textContent = pass ? pass : _('(set password to generate valid WPA2 QR)');
		this._updateDirtyState();
	},

	_copyPassword: function() {
		var val = (this._passIn && this._passIn.value) || '';
		var onCopied = function() {
			ui.addNotification(null, E('p', _('Guest Wi-Fi password copied.')), 'info');
		};
		var fallbackCopy = function() {
			var ok = false;
			try {
				var ta = document.createElement('textarea');
				ta.value = val;
				ta.setAttribute('readonly', '');
				ta.style.position = 'fixed';
				ta.style.opacity = '0';
				document.body.appendChild(ta);
				ta.select();
				ok = document.execCommand('copy');
				document.body.removeChild(ta);
			} catch (e) {}
			if (ok) {
				onCopied();
			} else {
				ui.addNotification(null, E('p', _('Could not access clipboard automatically. Please select and copy the password manually.')), 'warning');
			}
		};
		if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
			navigator.clipboard.writeText(val).then(onCopied, fallbackCopy);
		} else {
			fallbackCopy();
		}
	},

	_toast: function(msg, type, ms) {
		var n = ui.addNotification(null, E('p', msg), type || 'info');
		if (n && ms !== 0) {
			window.setTimeout(function() {
				if (n && n.parentNode) n.parentNode.removeChild(n);
			}, ms || 4500);
		}
		return n;
	},

	_executeApply: function(en, ssid, pass, band, lim, usePw2) {
		this._busy = true;
		this._applyBtn.disabled = true;
		this._applyBtn.textContent = _('Applying…');
		fs.exec('/usr/bin/x28-guestwifi', [
			'--apply', en, ssid, pass, band, lim, usePw2
		]).then(L.bind(function(r) {
			this._busy = false;
			this._applyBtn.disabled = false;
			this._applyBtn.textContent = _('Save & Apply Guest Wi-Fi');
			if (r.code !== 0) {
				this._toast(r.stderr || _('Failed to apply Guest Wi-Fi.'), 'danger', 5500);
				return;
			}
			try {
				var st = JSON.parse(r.stdout || '{}');
				this._saved = {
					enabled: !!st.enabled,
					use_passwall: st.use_passwall !== false,
					ssid: st.ssid || ssid,
					password: st.password || pass,
					band: st.band || band,
					limit_mbps: st.limit_mbps || 0
				};
				this._renderClients(st.clients || []);
			} catch (e) {}
			this._updateDirtyState();
			this._toast(en === '1'
				? _('Isolated Guest Wi-Fi "%s" applied (192.168.79.0/24 · LAN blocked).').format(ssid)
				: _('Guest Wi-Fi disabled (main Wi-Fi untouched).'), 'info', 4500);
		}, this)).catch(L.bind(function(err) {
			this._busy = false;
			this._applyBtn.disabled = false;
			this._applyBtn.textContent = _('Save & Apply Guest Wi-Fi');
			this._toast(_('Apply failed: %s').format(err.message || err), 'danger', 5500);
		}, this));
	},

	_handleApply: function() {
		if (this._busy) return;
		var en = this._enChk.checked ? '1' : '0';
		var ssid = this._ssidIn.value.trim();
		var pass = this._passIn.value;
		var band = this._bandSel.value;
		var lim = String(this._limIn.value || '0');
		var usePw2 = (this._pw2Chk && this._pw2Chk.checked) ? '1' : '0';
		if (en === '1' && !ssid) {
			this._toast(_('Guest SSID cannot be empty.'), 'danger', 5000);
			return;
		}
		if (en === '1' && pass.length < 8) {
			this._toast(_('WPA2 password must be at least 8 characters.'), 'danger', 5500);
			return;
		}
		var wasEnabled = !!(this._saved && this._saved.enabled);
		var credChanged = !this._saved || (ssid !== (this._saved.ssid || '')) || (pass !== (this._saved.password || ''));
		var disabling = wasEnabled && en === '0';
		var willKick = wasEnabled && (disabling || credChanged);
		if (!willKick) {
			this._executeApply(en, ssid, pass, band, lim, usePw2);
			return;
		}
		var count = (this._liveClients || []).length;
		var items = [];
		if (disabling) {
			items.push(E('li', {}, _('Guest Wi-Fi SSIDs will be turned off and current guest clients will be disconnected.')));
		} else {
			items.push(E('li', {}, [
				_('New Guest SSID') + ': ', E('strong', { dir: 'ltr', style: 'unicode-bidi:isolate;' }, ssid),
				' · ', _('Password') + ': ', E('code', { dir: 'ltr', style: 'unicode-bidi:isolate;' }, pass)
			]));
			items.push(E('li', {}, count > 0
				? _('Currently connected guest devices (%d) will be disconnected immediately and must reconnect with the new credentials / QR code.').format(count)
				: _('All active guest sessions and DHCP leases will be cleared so old credentials stop working immediately.')));
		}
		items.push(E('li', {}, _('Your main Wi-Fi network will stay online without interruption.')));

		ui.showModal(_('Confirm Guest Wi-Fi Update'), [
			E('p', { style: 'margin:0 0 8px 0;' }, _('Applying these changes will immediately take effect:')),
			E('ul', { style: 'margin:0 0 14px 0;padding-inline-start:20px;line-height:1.7;' }, items),
			E('div', { class: 'right' }, [
				E('button', { type: 'button', class: 'btn cbi-button cbi-button-neutral', click: ui.hideModal }, _('Cancel')),
				E('button', {
					type: 'button',
					class: 'btn cbi-button cbi-button-positive important',
					click: L.bind(function() {
						ui.hideModal();
						this._executeApply(en, ssid, pass, band, lim, usePw2);
					}, this)
				}, _('Confirm & Apply'))
			])
		]);
	},

	_pollClients: function() {
		if (this._busy || !this._cliBody) return;
		this.load().then(L.bind(function(st) {
			if (st && Array.isArray(st.clients)) this._renderClients(st.clients);
		}, this));
	},

	_renderClients: function(list) {
		if (!this._cliBody) return;
		list = Array.isArray(list) ? list : [];
		this._liveClients = list;
		if (this._cliCount) {
			this._cliCount.textContent = String(list.length);
			this._cliCount.className = 'nilia-pw2b-badge ' + (list.length ? 'nilia-pw2b-ok' : 'nilia-pw2b-neutral');
		}
		var rows = [];
		if (!list.length) {
			rows.push(E('tr', { class: 'tr placeholder' }, [
				E('td', { class: 'td', colspan: '4' }, _('No guest devices connected right now.'))
			]));
		} else {
			list.forEach(function(c) {
				rows.push(E('tr', { class: 'tr' }, [
					E('td', { class: 'td' }, E('strong', {}, c.host || c.ip)),
					E('td', { class: 'td nilia-pw2b-num' }, c.ip),
					E('td', { class: 'td nilia-pw2b-num' }, c.mac),
					E('td', { class: 'td' }, E('span', {
						class: 'nilia-pw2b-badge ' + (c.active ? 'nilia-pw2b-ok' : 'nilia-pw2b-neutral')
					}, c.active ? _('Online') : _('DHCP Lease')))
				]));
			});
		}
		dom.content(this._cliBody, rows);
	},

	render: function(st) {
		st = st || {};
		var rawSsid = String(st.ssid || 'NiliaCore-Guest').trim() || 'NiliaCore-Guest';
		var hasSaved = !!(st.configured || st.enabled || st.password);
		var initSsid = hasSaved ? rawSsid : (/-[A-Z0-9]{4}$/.test(rawSsid) ? rawSsid : rotateSsid(rawSsid));
		var initPass = st.password || genPass();
		this._saved = {
			enabled: !!st.enabled,
			use_passwall: st.use_passwall !== false,
			ssid: hasSaved ? rawSsid : '',
			password: st.password || '',
			band: st.band || '2g',
			limit_mbps: st.limit_mbps || 0
		};

		this._enChk = E('input', { id: 'gw_en', type: 'checkbox', checked: st.enabled ? 'checked' : null, change: L.bind(this._updateDirtyState, this) });
		this._pw2Chk = E('input', { id: 'gw_pw2', type: 'checkbox', checked: (st.use_passwall !== false) ? 'checked' : null, change: L.bind(this._updateDirtyState, this) });
		this._ssidIn = E('input', {
			id: 'gw_ssid', type: 'text', class: 'cbi-input-text nilia-suite-wide',
			value: initSsid, input: L.bind(this._refreshQr, this)
		});
		this._passIn = E('input', {
			id: 'gw_pass', type: 'text', autocomplete: 'off', 'data-bwignore': 'true', 'data-1p-ignore': 'true',
			class: 'cbi-input-text nilia-suite-wide',
			value: initPass, input: L.bind(this._refreshQr, this)
		});
		this._bandSel = E('select', { id: 'gw_band', class: 'cbi-input-select nilia-pw2b-sel', change: L.bind(this._updateDirtyState, this) }, [
			E('option', { value: '2g', selected: (st.band !== '5g' && st.band !== 'both') ? 'selected' : null }, _('2.4 GHz (Best compatibility)')),
			E('option', { value: '5g', selected: (st.band === '5g') ? 'selected' : null }, _('5 GHz (Faster)')),
			E('option', { value: 'both', selected: (st.band === 'both') ? 'selected' : null }, _('Both 2.4 GHz + 5 GHz'))
		]);
		this._limIn = E('input', {
			id: 'gw_lim', type: 'number', min: '0', max: '1000',
			class: 'cbi-input-text nilia-suite-wide', value: String(st.limit_mbps || 0),
			input: L.bind(this._updateDirtyState, this)
		});
		this._dirtyBanner = E('div', {
			class: 'nilia-pw2b-badge nilia-pw2b-warn',
			style: 'display:none;margin-top:12px;padding:8px 12px;width:100%;box-sizing:border-box;white-space:normal;line-height:1.5;border-radius:8px;'
		}, _('Unsaved preview — click Save & Apply Guest Wi-Fi to activate these changes and disconnect previous guests (main Wi-Fi stays online).'));
		this._applyBtn = E('button', {
			type: 'button',
			class: 'btn cbi-button cbi-button-positive important nilia-pw2b-btn',
			click: L.bind(this._handleApply, this)
		}, _('Save & Apply Guest Wi-Fi'));

		this._qrBox = E('div', { class: 'nilia-qr-frame' });
		this._qrSsid = E('strong', { class: 'nilia-qr-ssid' }, '');
		this._qrPass = E('code', { class: 'nilia-qr-pass' }, '');
		this._cliBody = E('tbody', {});

		var viewNode = E('div', { class: 'cbi-map nilia-pw2b-page' }, [
			E('h2', {}, _('Isolated Guest Wi-Fi & QR Code')),
			E('div', { class: 'cbi-map-descr' },
				_('One-click isolated guest network on 192.168.79.0/24 with AP client isolation and firewall blocking access to your home LAN, LuCI, and SSH. QR code renders 100% offline.')),
			E('div', { class: 'nilia-guest-split' }, [
				E('div', { class: 'cbi-section nilia-pw2b-card nilia-guest-form-card' }, [
					E('div', { class: 'nilia-suite-formgrid' }, [
						E('div', { class: 'nilia-form-toggles nilia-suite-span2', style: 'margin-top:0;' }, [
							E('label', { class: 'nilia-pw2b-autolabel' }, [this._enChk, E('span', {}, _('Enable Isolated Guest Wi-Fi'))]),
							E('label', { class: 'nilia-pw2b-autolabel' }, [this._pw2Chk, E('span', {}, _('Route Guest Wi-Fi through PassWall 2'))])
						]),
						E('label', { class: 'nilia-suite-field' }, [E('span', {}, _('Guest Network Name (SSID)')), this._ssidIn]),
						E('div', { class: 'nilia-suite-field' }, [
							E('label', { for: 'gw_pass' }, _('WPA2 Password (8–63 chars)')),
							E('div', { class: 'nilia-input-group' }, [
								this._passIn,
								E('button', {
									type: 'button',
									class: 'btn cbi-button cbi-button-neutral',
									click: L.bind(this._copyPassword, this)
								}, _('Copy'))
							])
						]),
						E('label', { class: 'nilia-suite-field' }, [E('span', {}, _('Radio Band')), this._bandSel]),
						E('label', { class: 'nilia-suite-field' }, [E('span', {}, _('Speed Cap (Mbps, 0 = Unlimited)')), this._limIn])
					]),
					this._dirtyBanner,
					E('div', { class: 'nilia-form-footer' }, [
						E('div', { class: 'nilia-form-footer-start' }, [
							this._applyBtn,
							E('button', {
								type: 'button',
								class: 'btn cbi-button cbi-button-neutral nilia-pw2b-btn',
								click: L.bind(function() {
									this._ssidIn.value = rotateSsid(this._ssidIn.value);
									this._passIn.value = genPass();
									this._refreshQr();
								}, this)
							}, _('Rotate SSID + Password')),
							E('button', {
								type: 'button',
								class: 'btn cbi-button cbi-button-neutral nilia-pw2b-btn',
								click: L.bind(function() {
									this._passIn.value = genPass();
									this._refreshQr();
								}, this)
							}, _('Generate Password'))
						])
					])
				]),
				E('div', { class: 'cbi-section nilia-pw2b-card nilia-qr-card' }, [
					E('span', { class: 'nilia-pw2b-stat-lbl' }, _('Scan to Join Guest Wi-Fi')),
					this._qrBox,
					this._qrSsid,
					E('div', { style: 'display:inline-flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:center;' }, [
						this._qrPass,
						E('button', {
							type: 'button',
							class: 'btn cbi-button cbi-button-neutral nilia-rf-act-btn',
							click: L.bind(this._copyPassword, this)
						}, _('Copy Password'))
					]),
					E('span', { class: 'nilia-pw2b-stat-sub' }, _('Isolated Subnet · 192.168.79.0/24 · LAN Blocked'))
				])
			]),
			E('div', { class: 'nilia-pw2b-topbar', style: 'margin-top:16px;margin-bottom:8px;' }, [
				E('div', { class: 'nilia-qov-nums' }, [
					E('h3', { class: 'nilia-suite-subhead', style: 'margin:0;' }, _('Connected Guest Devices')),
					this._cliCount = E('span', { class: 'nilia-pw2b-badge nilia-pw2b-neutral' }, '0')
				]),
				E('button', {
					type: 'button',
					class: 'btn cbi-button cbi-button-neutral nilia-rf-act-btn',
					click: L.bind(this._pollClients, this)
				}, _('Refresh'))
			]),
			E('div', { class: 'cbi-section nilia-pw2b-table-wrap' }, [
				E('table', { class: 'table nilia-pw2b-table' }, [
					E('thead', {}, E('tr', { class: 'tr table-titles' }, [
						E('th', { class: 'th' }, _('Hostname')),
						E('th', { class: 'th nilia-pw2b-num' }, _('IP Address')),
						E('th', { class: 'th nilia-pw2b-num' }, _('MAC Address')),
						E('th', { class: 'th' }, _('Status'))
					])),
					this._cliBody
				])
			])
		]);

		this._refreshQr();
		this._renderClients(st.clients || []);
		var self = this;
		this._pollTimer = window.setInterval(function() {
			if (!document.body.contains(self._cliBody)) {
				window.clearInterval(self._pollTimer);
				return;
			}
			self._pollClients();
		}, 5000);
		return viewNode;
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
