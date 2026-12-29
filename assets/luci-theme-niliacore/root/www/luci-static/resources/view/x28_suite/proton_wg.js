'use strict';
'require view';
'require fs';
'require ui';

function isFa() {
	if (document.documentElement.lang === 'fa' || document.documentElement.dir === 'rtl') return true;
	try { return localStorage.getItem('nilia-lang') === 'fa'; } catch (_) { return false; }
}

function tr(en, fa) {
	return isFa() ? fa : en;
}

function toBase64Utf8(str) {
	var bytes = new TextEncoder().encode(str);
	var bin = '';
	for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
	return btoa(bin);
}

var COUNTRY_NAMES = {
	NL: ['Netherlands', 'هلند'],
	DE: ['Germany', 'آلمان'],
	CH: ['Switzerland', 'سوئیس'],
	NO: ['Norway', 'نروژ'],
	RO: ['Romania', 'رومانی'],
	PL: ['Poland', 'لهستان'],
	US: ['United States', 'آمریکا'],
	CA: ['Canada', 'کانادا'],
	JP: ['Japan', 'ژاپن'],
	SG: ['Singapore', 'سنگاپور'],
	MX: ['Mexico', 'مکزیک'],
	GB: ['United Kingdom', 'انگلستان'],
	FR: ['France', 'فرانسه'],
	SE: ['Sweden', 'سوئد'],
	FI: ['Finland', 'فنلاند'],
	TR: ['Turkey', 'ترکیه'],
	AE: ['UAE', 'امارات'],
	IT: ['Italy', 'ایتالیا'],
	ES: ['Spain', 'اسپانیا'],
	AT: ['Austria', 'اتریش']
};

function countryLabel(code) {
	var pair = COUNTRY_NAMES[code];
	if (!pair) return code;
	return isFa() ? (pair[1] + ' (' + code + ')') : (pair[0] + ' (' + code + ')');
}

function parseConfPreview(text, filename) {
	var sec = '', priv = '', pub = '', ep = '', addr = '', mtu = '1420';
	var lines = String(text || '').split(/\r?\n/);
	for (var i = 0; i < lines.length; i++) {
		var line = lines[i].trim();
		if (!line || line.charAt(0) === '#') continue;
		if (/^\[.+\]$/.test(line)) { sec = line.slice(1, -1).toLowerCase(); continue; }
		var eq = line.indexOf('=');
		if (eq < 1) continue;
		var k = line.slice(0, eq).trim().toLowerCase();
		var v = line.slice(eq + 1).trim();
		if (sec === 'interface') {
			if (k === 'privatekey') priv = v;
			else if (k === 'address') addr = v;
			else if (k === 'mtu') mtu = v;
		} else if (sec === 'peer') {
			if (k === 'publickey') pub = v;
			else if (k === 'endpoint') ep = v;
		}
	}
	var valid = !!(priv && pub && ep && ep.indexOf(':') !== -1);
	var label = (filename || '').replace(/\.(conf|txt)$/i, '');
	var pvMatch = label.match(/^([a-z0-9-]+)\.protonvpn/i);
	if (pvMatch) label = 'ProtonVPN · ' + pvMatch[1].toUpperCase();
	if (!label) label = ep ? ('WireGuard · ' + ep.split(':')[0]) : tr('Pasted Config', 'کانفیگ واردشده');
	return { valid: valid, label: label, endpoint: ep, address: addr || '10.2.0.2/32', mtu: mtu, filename: filename || '', conf: text };
}

return view.extend({
	state: null,
	pendingItems: [],
	probeResults: {},

	callBackend: function(args) {
		return fs.exec('/usr/bin/x28-wg-shunt', args).then(function(r) {
			var raw = (r.stdout || '').trim();
			try { return JSON.parse(raw); } catch (_) {
				return { ok: false, error: (r.stderr || raw || 'Backend error').trim() };
			}
		});
	},

	load: function() {
		return this.callBackend(['status']);
	},

	refreshStatus: function() {
		var self = this;
		return this.callBackend(['status']).then(function(st) {
			self.state = st;
			self.renderStatusBar();
			self.renderProtonApiCard();
			self.renderNodesTable();
			return st;
		});
	},

	renderStatusBar: function() {
		var st = this.state || {};
		if (!this.statusBar) return;
		this.statusBar.innerHTML = '';

		var chips = E('div', { 'class': 'nilia-spd-client-meta' });
		chips.appendChild(E('span', {
			'class': 'nilia-spd-chip ' + (st.pw2_enabled && st.xray_running ? 'is-good' : 'is-warn')
		}, st.pw2_enabled && st.xray_running
			? tr('PassWall 2 Running', 'PassWall 2 فعال و در حال اجرا')
			: tr('PassWall 2 Stopped', 'PassWall 2 غیرفعال')));

		chips.appendChild(E('span', {
			'class': 'nilia-spd-chip ' + (st.shunt_active ? 'is-good' : 'is-warn')
		}, st.shunt_active
			? tr('Iran Shunt Active (Iran Direct + AdBlock)', 'شانت ایران فعال (سایت‌های ایرانی مستقیم + مسدودسازی تبلیغات)')
			: tr('Shunt not selected as main node', 'شانت ایران هنوز به عنوان گره اصلی انتخاب نشده')));

		if (st.active_remark) {
			chips.appendChild(E('span', { 'class': 'nilia-spd-chip' }, [
				E('span', {}, tr('Active Exit:', 'سرور خروجی فعال:')),
				E('span', { 'dir': 'ltr', 'style': 'unicode-bidi:isolate;' }, st.active_remark + (st.active_proto ? ' (' + st.active_proto + ')' : ''))
			]));
		}

		this.statusBar.appendChild(chips);
		this.statusBar.appendChild(E('a', {
			'class': 'cbi-button cbi-button-neutral',
			'href': L.url('admin', 'services', 'passwall2')
		}, tr('Open PassWall 2', 'باز کردن PassWall 2')));
	},

	// ── ProtonVPN Direct API Card ──────────────────────────────────
	renderProtonApiCard: function() {
		var self = this;
		if (!this.pvCard) return;
		this.pvCard.innerHTML = '';
		var pv = (this.state && this.state.proton_api) || {};

		if (!pv.logged_in) {
			var userIn = E('input', {
				'type': 'text',
				'class': 'cbi-input-text',
				'autocomplete': 'username',
				'dir': 'ltr',
				'placeholder': 'user@proton.me'
			});
			var passIn = E('input', {
				'type': 'password',
				'class': 'cbi-input-text',
				'autocomplete': 'current-password',
				'dir': 'ltr',
				'placeholder': '••••••••••••'
			});
			var hvIn = E('input', {
				'type': 'text',
				'class': 'cbi-input-text',
				'dir': 'ltr',
				'placeholder': tr('Leave empty unless Proton asks for code 9001 verification', 'خالی بگذارید مگر اینکه پروتون کد تأیید انسانی 9001 بخواهد')
			});
			var hvBox = E('div', { 'style': 'display:none;margin-top:12px;' }, [
				E('label', { 'style': 'display:block;font-size:12.5px;font-weight:600;margin-bottom:4px;' },
					tr('Human Verification Token (Code 9001):', 'توکن تأیید انسانی پروتون (کد 9001):')),
				hvIn
			]);
			var errBox = E('div', { 'class': 'nilia-spd-verdict is-bad', 'style': 'display:none;margin-top:12px;' });

			var loginBtn = E('button', {
				'type': 'button',
				'class': 'cbi-button cbi-button-action',
				'click': function() {
					var u = (userIn.value || '').trim();
					var p = passIn.value || '';
					if (!u || !p) {
						errBox.style.display = 'flex';
						errBox.textContent = tr('Please enter your ProtonVPN email and password.', 'لطفاً ایمیل و رمز عبور حساب پروتون VPN خود را وارد کنید.');
						return;
					}
					errBox.style.display = 'none';
					loginBtn.disabled = true;
					loginBtn.textContent = pv.cli_installed
						? tr('Signing in to Proton API…', 'در حال ورود به API پروتون و دریافت سرورها…')
						: tr('Installing Proton CLI & signing in (~15s)…', 'در حال نصب موتور پروتون و ورود (حدود ۱۵ ثانیه)…');

					var payload = { username: u, password: p, hv_token: (hvIn.value || '').trim() };
					self.callBackend(['pv-login', toBase64Utf8(JSON.stringify(payload))]).then(function(res) {
						passIn.value = '';
						if (!res || !res.ok) {
							errBox.style.display = 'flex';
							errBox.textContent = (res && res.error) ? res.error : tr('Authentication failed', 'ورود ناموفق بود');
							if (res && res.needs_hv) hvBox.style.display = 'block';
							return;
						}
						ui.addNotification(null, E('p', {}, tr(
							'Signed in to ProtonVPN! Found ' + (res.total_servers || 0) + ' live servers across ' + ((res.countries || []).length) + ' countries. Session saved for 30 days.',
							'ورود به پروتون VPN موفق بود! ' + (res.total_servers || 0) + ' سرور آنلاین در ' + ((res.countries || []).length) + ' کشور دریافت شد. نشست به مدت ۳۰ روز ذخیره شد.'
						)), 'info');
						return self.refreshStatus();
					}).finally(function() {
						loginBtn.disabled = false;
						loginBtn.textContent = tr('Sign In & Fetch Servers', 'ورود و دریافت خودکار سرورها');
					});
				}
			}, tr('Sign In & Fetch Servers', 'ورود و دریافت خودکار سرورها'));

			this.pvCard.appendChild(E('div', { 'style': 'display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:12px;' }, [
				E('h3', { 'style': 'margin:0;' }, tr('Direct ProtonVPN Account Sync (Automatic API)', 'اتصال مستقیم به حساب پروتون VPN (دریافت خودکار سرورها)')),
				E('span', { 'class': 'nilia-spd-chip' }, pv.cli_installed
					? tr('Proton API Engine Ready (v' + (pv.cli_version || '0.20.0') + ')', 'موتور API پروتون آماده است')
					: tr('Auto-installs verified ARM64 engine on sign-in', 'نصب خودکار موتور API هنگام ورود'))
			]));

			this.pvCard.appendChild(E('p', { 'style': 'font-size:12.5px;color:var(--nilia-fg-muted);margin:0 0 12px 0;line-height:1.7;' }, tr(
				'Sign in once with your ProtonVPN account. Your password is NEVER saved on the router — only an encrypted 30-day session token is kept so you can pull the lowest-load server and rotate dead servers in 1 click without ever opening Proton\'s website.',
				'فقط یک‌بار با حساب پروتون VPN خود وارد شوید. رمز عبور شما هرگز روی مودم ذخیره نمی‌شود — تنها توکن نشست ۳۰ روزه نگه داشته می‌شود تا هر زمان سروری قطع شد با ۱ کلیک خلوت‌ترین سرور جدید را بگیرید و مستقیم روی شانت ایران وصل کنید.'
			)));

			this.pvCard.appendChild(E('div', { 'style': 'display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;' }, [
				E('div', {}, [
					E('label', { 'style': 'display:block;font-size:12.5px;font-weight:600;margin-bottom:4px;' }, tr('ProtonVPN Email / Username', 'ایمیل یا نام کاربری پروتون')),
					userIn
				]),
				E('div', {}, [
					E('label', { 'style': 'display:block;font-size:12.5px;font-weight:600;margin-bottom:4px;' }, tr('Password (used once, never stored)', 'رمز عبور (یک‌بارمصرف، ذخیره نمی‌شود)')),
					passIn
				])
			]));

			this.pvCard.appendChild(hvBox);
			this.pvCard.appendChild(errBox);
			this.pvCard.appendChild(E('div', { 'class': 'nilia-wg-actions-row' }, [
				E('span', { 'style': 'font-size:12px;color:var(--nilia-fg-muted);' }, tr('Supports both Free & Plus ProtonVPN accounts.', 'از هر دو حساب رایگان (Free) و پلاس (Plus) پشتیبانی می‌کند.')),
				loginBtn
			]));
			return;
		}

		// ── Logged-in Automatic Server Fetch & Rotate UI ──
		var countries = pv.countries || [];
		var servers = pv.servers || [];

		var countrySel = E('select', { 'class': 'cbi-input-select', 'style': 'width:100%;' });
		// Add smart EU bundle option if multiple European countries exist
		var euCodes = ['NL', 'DE', 'CH', 'NO', 'RO', 'PL', 'SE', 'FI', 'FR', 'GB', 'AT', 'IT'];
		var availEu = countries.filter(function(c) { return euCodes.indexOf(c.code) !== -1; }).map(function(c) { return c.code; });
		if (availEu.length >= 2) {
			countrySel.appendChild(E('option', { 'value': availEu.join(',') },
				tr('Best Europe Auto (' + availEu.join(', ') + ')', 'بهترین سرور اروپا · خودکار (' + availEu.join('، ') + ')')
			));
		}
		countries.forEach(function(c) {
			countrySel.appendChild(E('option', { 'value': c.code },
				countryLabel(c.code) + ' — ' + c.count + tr(' servers (min load ' + c.min_load + '%)', ' سرور (کمترین بار ' + c.min_load + '٪)')
			));
		});
		if (pv.default_countries) {
			for (var ci = 0; ci < countrySel.options.length; ci++) {
				if (countrySel.options[ci].value === pv.default_countries) {
					countrySel.selectedIndex = ci;
					break;
				}
			}
		}

		var serverSel = E('select', { 'class': 'cbi-input-select', 'style': 'width:100%;' });
		function populateServersForCountry() {
			serverSel.innerHTML = '';
			serverSel.appendChild(E('option', { 'value': '' }, tr('Auto — Pick lowest-load & fastest server', 'خودکار — انتخاب خلوت‌ترین و سریع‌ترین سرور')));
			var wanted = (countrySel.value || '').split(',');
			var filtered = servers.filter(function(s) { return wanted.indexOf(s.country) !== -1; });
			filtered.slice(0, 40).forEach(function(s) {
				serverSel.appendChild(E('option', { 'value': s.name },
					s.name + (s.city ? ' · ' + s.city : '') + ' (' + tr('Load ', 'بار ') + s.load + '% · ' + s.tier + ')'
				));
			});
		}
		countrySel.addEventListener('change', populateServersForCountry);
		populateServersForCountry();

		var nsSel = E('select', { 'class': 'cbi-input-select', 'style': 'width:100%;' }, [
			E('option', { 'value': '0' }, tr('NetShield: Off (PassWall AdBlock handles ads)', 'NetShield خاموش (تبلیغات توسط شانت مسدود می‌شود)')),
			E('option', { 'value': '1' }, tr('NetShield: Block Malware', 'NetShield: مسدودسازی بدافزار')),
			E('option', { 'value': '2' }, tr('NetShield: Malware + Ads', 'NetShield: بدافزار + تبلیغات'))
		]);

		var actChk = E('input', { 'type': 'checkbox', 'checked': 'checked', 'id': 'nilia-pv-act-chk' });
		var persChk = E('input', { 'type': 'checkbox', 'checked': 'checked', 'id': 'nilia-pv-pers-chk' });

		var fetchBtn = E('button', {
			'type': 'button',
			'class': 'cbi-button cbi-button-action',
			'click': function() {
				fetchBtn.disabled = true;
				var orig = fetchBtn.textContent;
				fetchBtn.textContent = tr('Fetching fresh server & wiring Iran Shunt…', 'در حال دریافت سرور جدید و اتصال به شانت ایران…');
				var payload = {
					countries: countrySel.value,
					server: serverSel.value,
					netshield: parseInt(nsSel.value, 10) || 0,
					activate: actChk.checked,
					persistent: persChk.checked
				};
				self.callBackend(['pv-fetch', toBase64Utf8(JSON.stringify(payload))]).then(function(res) {
					if (!res || !res.ok) {
						ui.addNotification(null, E('p', {}, tr('Failed to fetch server: ', 'خطا در دریافت سرور: ') + (res && res.error || '')), 'error');
						return;
					}
					var nd = res.node || {};
					if (nd.id && res.verified) {
						self.probeResults[nd.id] = { ok: true, id: nd.id, reachable: true, ms: res.probe_ms || 0 };
					}
					var probeNote = res.verified
						? tr(' · Verified live (' + res.probe_ms + ' ms' + (res.skipped_blocked ? ', skipped ' + res.skipped_blocked + ' blocked IP(s)' : '') + ')', ' · تست زنده موفق (' + res.probe_ms + ' ms' + (res.skipped_blocked ? '، ' + res.skipped_blocked + ' IP مسدود رد شد' : '') + ')')
						: tr(' · Added (endpoint did not answer probe — try another country or server)', ' · اضافه شد (در تست سریع پاسخ نداد؛ کشور یا سرور دیگری را امتحان کنید)');
					ui.addNotification(null, E('p', {},
						res.activated
							? tr('Connected "' + nd.remarks + '" (' + nd.endpoint + ') to Iran Shunt!' + probeNote, 'سرور «' + nd.remarks + '» (' + nd.endpoint + ') به شانت ایران متصل شد!' + probeNote)
							: tr('Added "' + nd.remarks + '" (' + nd.endpoint + ') to PassWall 2.' + probeNote, 'سرور «' + nd.remarks + '» به لیست سرورها اضافه شد.' + probeNote)
					), res.verified ? 'info' : 'warning');
					return self.refreshStatus();
				}).finally(function() {
					fetchBtn.disabled = false;
					fetchBtn.textContent = orig;
				});
			}
		}, tr('Fetch Best Server & Activate Iran Shunt', 'دریافت خودکار بهترین سرور و اتصال به شانت ایران'));

		var syncBtn = E('button', {
			'type': 'button',
			'class': 'cbi-button cbi-button-neutral',
			'click': function() {
				syncBtn.disabled = true;
				var orig = syncBtn.textContent;
				syncBtn.textContent = tr('Refreshing…', 'در حال بروزرسانی…');
				self.callBackend(['pv-servers', '1']).then(function(res) {
					if (!res || !res.ok) {
						ui.addNotification(null, E('p', {}, tr('Refresh failed: ', 'خطا در بروزرسانی: ') + (res && res.error || '')), 'error');
						return;
					}
					return self.refreshStatus();
				}).finally(function() {
					syncBtn.disabled = false;
					syncBtn.textContent = orig;
				});
			}
		}, tr('Refresh Server List', 'بروزرسانی لیست سرورها'));

		var logoutBtn = E('button', {
			'type': 'button',
			'class': 'cbi-button cbi-button-negative',
			'click': function() {
				if (!window.confirm(tr('Sign out of ProtonVPN API session on this router?', 'از نشست API پروتون VPN روی این مودم خارج شوید؟'))) return;
				self.callBackend(['pv-logout']).then(function() { return self.refreshStatus(); });
			}
		}, tr('Sign Out', 'خروج از حساب'));

		this.pvCard.appendChild(E('div', { 'style': 'display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;margin-bottom:16px;' }, [
			E('div', { 'class': 'nilia-spd-client-meta' }, [
				E('h3', { 'style': 'margin:0;' }, tr('ProtonVPN Account Connected', 'حساب پروتون VPN متصل است')),
				E('span', { 'class': 'nilia-spd-chip is-good', 'dir': 'ltr' }, pv.username),
				E('span', { 'class': 'nilia-spd-chip' }, (pv.total_servers || 0) + tr(' live servers · ', ' سرور آنلاین · ') + countries.length + tr(' countries', ' کشور'))
			]),
			E('div', { 'class': 'nilia-wg-table-actions' }, [syncBtn, logoutBtn])
		]));

		this.pvCard.appendChild(E('div', { 'style': 'display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px;' }, [
			E('div', {}, [
				E('label', { 'style': 'display:block;font-size:12.5px;font-weight:600;margin-bottom:4px;' }, tr('Target Country', 'کشور مقصد')),
				countrySel
			]),
			E('div', {}, [
				E('label', { 'style': 'display:block;font-size:12.5px;font-weight:600;margin-bottom:4px;' }, tr('Server Selection', 'انتخاب سرور')),
				serverSel
			]),
			E('div', {}, [
				E('label', { 'style': 'display:block;font-size:12.5px;font-weight:600;margin-bottom:4px;' }, tr('Proton NetShield', 'فیلتر NetShield')),
				nsSel
			])
		]));

		this.pvCard.appendChild(E('div', { 'class': 'nilia-wg-actions-row' }, [
			E('div', { 'style': 'display:flex;flex-wrap:wrap;gap:16px;align-items:center;' }, [
				E('label', { 'for': 'nilia-pv-act-chk', 'style': 'display:inline-flex;align-items:center;gap:8px;cursor:pointer;font-size:13px;font-weight:500;' }, [
					actChk,
					E('span', {}, tr('Activate immediately on Iran Shunt', 'اتصال فوری به شانت ایران'))
				]),
				E('label', { 'for': 'nilia-pv-pers-chk', 'style': 'display:inline-flex;align-items:center;gap:8px;cursor:pointer;font-size:12.5px;color:var(--nilia-fg-secondary);' }, [
					persChk,
					E('span', {}, tr('Register 1-year persistent cert (default: 7-day auto-clean)', 'ثبت گواهی دائمی ۱ ساله (پیش‌فرض: ۷ روزه بدون پر کردن ظرفیت حساب)'))
				])
			]),
			fetchBtn
		]));
	},

	// ── Manual .conf Import Helpers ────────────────────────────────
	renderPreviews: function() {
		if (!this.previewList) return;
		this.previewList.innerHTML = '';
		var items = this.pendingItems.slice();
		var pasted = (this.pasteBox && this.pasteBox.value || '').trim();
		if (pasted) items.push(parseConfPreview(pasted, ''));
		if (!items.length) {
			this.importBtn.disabled = true;
			return;
		}
		var validCount = 0;
		items.forEach(function(it) {
			if (it.valid) validCount++;
			this.previewList.appendChild(E('div', {
				'class': 'nilia-wg-preview-pill',
				'style': it.valid ? '' : 'border-color:var(--nilia-danger-border);color:var(--nilia-danger-fg);'
			}, [
				E('strong', {}, it.label),
				E('span', { 'dir': 'ltr', 'style': 'font-family:var(--nilia-font-mono);font-size:11.5px;color:var(--nilia-fg-muted);' },
					it.valid ? (it.endpoint + ' · MTU ' + it.mtu) : tr('Invalid .conf (missing PrivateKey / PublicKey / Endpoint)', 'کانفیگ ناقص (PrivateKey یا PublicKey یا Endpoint ندارد)'))
			]));
		}, this);
		this.importBtn.disabled = (validCount === 0);
	},

	handleFiles: function(fileList) {
		var self = this;
		if (!fileList || !fileList.length) return;
		var readers = [];
		for (var i = 0; i < fileList.length; i++) {
			(function(file) {
				readers.push(new Promise(function(resolve) {
					var fr = new FileReader();
					fr.onload = function() { resolve(parseConfPreview(fr.result || '', file.name)); };
					fr.onerror = function() { resolve(null); };
					fr.readAsText(file);
				}));
			})(fileList[i]);
		}
		Promise.all(readers).then(function(parsed) {
			parsed.forEach(function(p) { if (p) self.pendingItems.push(p); });
			self.renderPreviews();
		});
	},

	doImport: function() {
		var self = this;
		var all = this.pendingItems.filter(function(x) { return x.valid; });
		var pasted = (this.pasteBox && this.pasteBox.value || '').trim();
		if (pasted) {
			var pp = parseConfPreview(pasted, '');
			if (pp.valid) all.push(pp);
		}
		if (!all.length) return;

		var activate = !!(this.activateChk && this.activateChk.checked);
		var payload = {
			activate: activate,
			items: all.map(function(it) { return { filename: it.filename, conf: it.conf }; })
		};

		this.importBtn.disabled = true;
		var origText = this.importBtn.textContent;
		this.importBtn.textContent = activate
			? tr('Importing & activating Iran Shunt…', 'در حال ثبت و اتصال به شانت ایران…')
			: tr('Importing configs…', 'در حال ثبت کانفیگ‌ها…');

		this.callBackend(['import', toBase64Utf8(JSON.stringify(payload))]).then(function(res) {
			if (!res || !res.ok) {
				ui.addNotification(null, E('p', {}, tr('Import failed: ', 'خطا در ورود کانفیگ: ') + (res && res.error ? res.error : 'Unknown error')), 'error');
				return;
			}
			self.pendingItems = [];
			if (self.pasteBox) self.pasteBox.value = '';
			if (self.fileInput) self.fileInput.value = '';
			self.renderPreviews();
			var cnt = (res.imported || []).length;
			ui.addNotification(null, E('p', {},
				activate
					? tr(cnt + ' WireGuard server(s) imported and wired into Iran Shunt! Iranian sites remain direct.', cnt + ' سرور وایرگارد با موفقیت وارد و به شانت ایران متصل شد! سایت‌های ایرانی همچنان مستقیم باز می‌شوند.')
					: tr(cnt + ' WireGuard server(s) imported into PassWall 2.', cnt + ' سرور وایرگارد با موفقیت به لیست PassWall 2 اضافه شد.')
			), 'info');
			return self.refreshStatus();
		}).finally(function() {
			self.importBtn.textContent = origText;
			self.renderPreviews();
		});
	},

	testNode: function(nodeId, btnEl) {
		var self = this;
		if (btnEl) { btnEl.disabled = true; btnEl.textContent = tr('Testing…', 'در حال تست…'); }
		return this.callBackend(['test', nodeId]).then(function(res) {
			self.probeResults[nodeId] = res;
			self.renderNodesTable();
			return res;
		});
	},

	testAllNodes: function(autoSwitchFastest) {
		var self = this;
		var nodes = (this.state && this.state.nodes) || [];
		if (!nodes.length) return;
		this.testAllBtn.disabled = true;
		this.autoFastBtn.disabled = true;
		var origAll = this.testAllBtn.textContent;
		this.testAllBtn.textContent = tr('Testing all servers…', 'در حال تست همه سرورها…');

		var idx = 0;
		var best = null;
		function next() {
			if (idx >= nodes.length) {
				self.testAllBtn.disabled = false;
				self.autoFastBtn.disabled = false;
				self.testAllBtn.textContent = origAll;
				if (autoSwitchFastest && best) {
					ui.addNotification(null, E('p', {}, tr(
						'Fastest live server: ' + best.remarks + ' (' + best.ms + ' ms). Switching Iran Shunt…',
						'سریع‌ترین سرور سالم: ' + best.remarks + ' (' + best.ms + ' ms). در حال اتصال به شانت ایران…'
					)), 'info');
					return self.activateNode(best.id);
				} else if (autoSwitchFastest && !best) {
					ui.addNotification(null, E('p', {}, tr('None of the imported WireGuard servers responded.', 'هیچ‌کدام از سرورهای وایرگارد پاسخ ندادند.')), 'warning');
				}
				return Promise.resolve();
			}
			var n = nodes[idx++];
			self.probeResults[n.id] = { testing: true };
			self.renderNodesTable();
			return self.callBackend(['test', n.id]).then(function(res) {
				self.probeResults[n.id] = res;
				if (res && res.reachable && res.ms > 0) {
					if (!best || res.ms < best.ms) best = { id: n.id, remarks: n.remarks, ms: res.ms };
				}
				self.renderNodesTable();
				return next();
			});
		}
		return next();
	},

	activateNode: function(nodeId) {
		var self = this;
		return this.callBackend(['activate', nodeId]).then(function(res) {
			if (!res || !res.ok) {
				ui.addNotification(null, E('p', {}, tr('Failed to activate: ', 'خطا در فعال‌سازی: ') + (res && res.error || '')), 'error');
				return;
			}
			ui.addNotification(null, E('p', {}, tr(
				'Activated "' + res.remarks + '" on Iran Shunt. PassWall 2 reloaded.',
				'سرور «' + res.remarks + '» روی شانت ایران فعال و PassWall 2 راه‌اندازی مجدد شد.'
			)), 'info');
			return self.refreshStatus();
		});
	},

	deleteNode: function(node) {
		var self = this;
		if (!window.confirm(tr('Delete WireGuard server "' + node.remarks + '"?', 'سرور وایرگارد «' + node.remarks + '» حذف شود؟'))) return;
		this.callBackend(['delete', node.id]).then(function(res) {
			if (!res || !res.ok) {
				ui.addNotification(null, E('p', {}, tr('Delete failed: ', 'خطا در حذف: ') + (res && res.error || '')), 'error');
				return;
			}
			delete self.probeResults[node.id];
			return self.refreshStatus();
		});
	},

	renderNodesTable: function() {
		var self = this;
		if (!this.tableBody) return;
		this.tableBody.innerHTML = '';
		var nodes = (this.state && this.state.nodes) || [];

		if (this.testAllBtn) this.testAllBtn.disabled = (nodes.length === 0);
		if (this.autoFastBtn) this.autoFastBtn.disabled = (nodes.length === 0);

		if (!nodes.length) {
			this.tableBody.appendChild(E('tr', { 'class': 'tr placeholder' }, [
				E('td', { 'class': 'td', 'colspan': '5', 'style': 'text-align:center;padding:24px;color:var(--nilia-fg-muted);' },
					tr('No WireGuard / ProtonVPN servers imported yet. Sign in above to auto-fetch live servers, or drop a .conf file below.', 'هنوز هیچ سرور پروتون VPN یا وایرگاردی ثبت نشده است. در بخش بالا با حساب پروتون وارد شوید تا سرورها خودکار دریافت شوند، یا فایل .conf را در پایین رها کنید.'))
			]));
			return;
		}

		nodes.forEach(function(n) {
			var probe = self.probeResults[n.id];
			var latencyNode;
			if (probe && probe.testing) {
				latencyNode = E('span', { 'class': 'nilia-spd-chip is-warn' }, tr('Testing…', 'در حال تست…'));
			} else if (probe && probe.reachable) {
				var lCls = probe.ms <= 220 ? 'is-good' : (probe.ms <= 500 ? 'is-warn' : 'is-bad');
				latencyNode = E('span', { 'class': 'nilia-spd-chip ' + lCls, 'dir': 'ltr' }, probe.ms + ' ms');
			} else if (probe && probe.ok && !probe.reachable) {
				latencyNode = E('span', { 'class': 'nilia-spd-chip is-bad' }, tr('Unreachable', 'قطع / پاسخ نداد'));
			} else {
				latencyNode = E('span', { 'style': 'color:var(--nilia-fg-muted);' }, '—');
			}

			var nameCell = E('td', { 'class': 'td' }, [
				E('div', { 'style': 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;' }, [
					E('strong', { 'dir': 'ltr' }, n.remarks),
					E('span', { 'class': 'nilia-spd-chip', 'style': 'font-size:11px;padding:2px 8px;' }, n.group || 'WireGuard'),
					n.is_active ? E('span', { 'class': 'nilia-spd-chip is-good', 'style': 'font-size:11px;padding:2px 8px;' }, tr('Active on Shunt', 'متصل به شانت ایران')) : ''
				])
			]);

			var epCell = E('td', { 'class': 'td', 'dir': 'ltr', 'style': 'font-family:var(--nilia-font-mono);font-size:12.5px;' },
				(n.address || '') + ':' + (n.port || '51820')
			);

			var metaCell = E('td', { 'class': 'td', 'dir': 'ltr', 'style': 'font-family:var(--nilia-font-mono);font-size:12px;color:var(--nilia-fg-muted);' },
				(Array.isArray(n.local_address) ? n.local_address.join(', ') : '') + ' · MTU ' + (n.mtu || '1420')
			);

			var testBtn = E('button', {
				'type': 'button',
				'class': 'cbi-button cbi-button-neutral',
				'click': function(ev) { self.testNode(n.id, ev.target); }
			}, tr('Live Test', 'تست زنده'));

			var useBtn = E('button', {
				'type': 'button',
				'class': n.is_active ? 'cbi-button cbi-button-neutral' : 'cbi-button cbi-button-action',
				'disabled': n.is_active ? 'disabled' : null,
				'click': function(ev) {
					ev.target.disabled = true;
					ev.target.textContent = tr('Switching…', 'در حال اتصال…');
					self.activateNode(n.id);
				}
			}, n.is_active ? tr('Active', 'فعال') : tr('Use in Shunt', 'اتصال به شانت'));

			var delBtn = E('button', {
				'type': 'button',
				'class': 'cbi-button cbi-button-negative',
				'click': function() { self.deleteNode(n); }
			}, tr('Delete', 'حذف'));

			self.tableBody.appendChild(E('tr', { 'class': 'tr' }, [
				nameCell,
				epCell,
				metaCell,
				E('td', { 'class': 'td' }, [latencyNode]),
				E('td', { 'class': 'td' }, [
					E('div', { 'class': 'nilia-wg-table-actions' }, [useBtn, testBtn, delBtn])
				])
			]));
		});
	},

	render: function(initialState) {
		var self = this;
		this.state = initialState || {};

		this.statusBar = E('div', { 'class': 'nilia-wg-status-bar' });
		this.renderStatusBar();

		this.pvCard = E('div', { 'class': 'cbi-section' });
		this.renderProtonApiCard();

		this.fileInput = E('input', {
			'type': 'file',
			'accept': '.conf,.txt',
			'multiple': 'multiple',
			'style': 'display:none;',
			'change': function(ev) { self.handleFiles(ev.target.files); }
		});

		var dropZone = E('div', {
			'class': 'nilia-wg-dropzone',
			'click': function() { self.fileInput.click(); }
		}, [
			E('div', { 'class': 'nilia-wg-drop-title' }, tr(
				'Drop any WireGuard .conf files here — or click to browse',
				'فایل‌های .conf وایرگارد (پروتون، Mullvad، WARP و...) را اینجا رها کنید — یا کلیک کنید'
			)),
			E('div', { 'class': 'nilia-wg-drop-sub' }, tr(
				'Supports importing multiple configs at once · Zero kernel wg0 setup needed',
				'پشتیبانی از ورود هم‌زمان چندین سرور · بدون نیاز به ساخت دستی اینترفیس یا فایروال'
			)),
			this.fileInput
		]);
		dropZone.addEventListener('dragover', function(ev) { ev.preventDefault(); dropZone.classList.add('is-dragover'); });
		dropZone.addEventListener('dragleave', function() { dropZone.classList.remove('is-dragover'); });
		dropZone.addEventListener('drop', function(ev) {
			ev.preventDefault();
			dropZone.classList.remove('is-dragover');
			if (ev.dataTransfer && ev.dataTransfer.files) self.handleFiles(ev.dataTransfer.files);
		});

		this.pasteBox = E('textarea', {
			'class': 'nilia-wg-textarea',
			'placeholder': '[Interface]\nPrivateKey = ...\nAddress = 10.2.0.2/32\n\n[Peer]\nPublicKey = ...\nEndpoint = 185.x.x.x:51820',
			'input': function() { self.renderPreviews(); }
		});

		this.previewList = E('div', { 'class': 'nilia-wg-preview-list' });
		this.activateChk = E('input', { 'type': 'checkbox', 'checked': 'checked', 'id': 'nilia-wg-act-chk' });
		this.importBtn = E('button', {
			'type': 'button',
			'class': 'cbi-button cbi-button-action',
			'disabled': 'disabled',
			'click': function() { self.doImport(); }
		}, tr('Import & Wire to Iran Shunt', 'وارد کردن و اتصال به شانت ایران'));

		var clearBtn = E('button', {
			'type': 'button',
			'class': 'cbi-button cbi-button-neutral',
			'click': function() {
				self.pendingItems = [];
				self.pasteBox.value = '';
				self.fileInput.value = '';
				self.renderPreviews();
			}
		}, tr('Clear', 'پاک کردن'));

		this.testAllBtn = E('button', {
			'type': 'button',
			'class': 'cbi-button cbi-button-neutral',
			'click': function() { self.testAllNodes(false); }
		}, tr('Test All Servers', 'تست زنده همه سرورها'));

		this.autoFastBtn = E('button', {
			'type': 'button',
			'class': 'cbi-button cbi-button-apply',
			'click': function() { self.testAllNodes(true); }
		}, tr('Auto-Switch to Fastest', 'اتصال خودکار به سریع‌ترین سرور'));

		this.tableBody = E('tbody');
		this.renderNodesTable();

		return E('div', { 'class': 'nilia-wg-shell' }, [
			E('h2', {}, tr('ProtonVPN & WireGuard Shunt Manager', 'پروتون VPN و وایرگارد (اتصال خودکار به شانت ایران)')),
			E('div', { 'class': 'cbi-map-descr' }, tr(
				'Sign in directly with your ProtonVPN account to fetch live lowest-load servers in 1 click (or drop any WireGuard .conf) — wired natively into PassWall 2 Iran Shunt so Iranian sites stay direct and ads stay blocked.',
				'مستقیماً با حساب پروتون VPN وارد شوید تا سرورهای آنلاین و خلوت به‌صورت خودکار دریافت و به شانت ایران PassWall 2 متصل شوند (یا هر فایل .conf وایرگارد دیگر را وارد کنید) — سایت‌های ایرانی مستقیم و تبلیغات مسدود می‌مانند.'
			)),

			this.statusBar,
			this.pvCard,

			E('div', { 'class': 'cbi-section' }, [
				E('div', { 'style': 'display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px;' }, [
					E('h3', { 'style': 'margin:0;' }, tr('Imported WireGuard / ProtonVPN Servers', 'سرورهای وایرگارد و پروتون VPN ثبت‌شده')),
					E('div', { 'class': 'nilia-wg-table-actions' }, [this.testAllBtn, this.autoFastBtn])
				]),
				E('div', { 'class': 'nilia-table-scroll' }, [
					E('table', { 'class': 'table' }, [
						E('thead', {}, [
							E('tr', { 'class': 'tr table-titles' }, [
								E('th', { 'class': 'th' }, tr('Server', 'سرور')),
								E('th', { 'class': 'th' }, tr('Endpoint', 'نشانی سرور')),
								E('th', { 'class': 'th' }, tr('Tunnel / MTU', 'آدرس تونل و MTU')),
								E('th', { 'class': 'th' }, tr('Live Probe', 'تست زنده')),
								E('th', { 'class': 'th' }, tr('Actions', 'عملیات'))
							])
						]),
						this.tableBody
					])
				])
			]),

			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, tr('Manual .conf Import (ProtonVPN, Mullvad, WARP, Custom WireGuard)', 'ورود دستی فایل .conf (برای سایر سرویس‌های وایرگارد)')),
				dropZone,
				E('div', { 'style': 'margin-top:12px;' }, [
					E('label', { 'style': 'display:block;font-size:12.5px;font-weight:600;color:var(--nilia-fg-secondary);margin-bottom:6px;' },
						tr('Or paste WireGuard .conf text directly:', 'یا متن کانفیگ WireGuard را مستقیم اینجا جای‌گذاری کنید:')),
					this.pasteBox
				]),
				this.previewList,
				E('div', { 'class': 'nilia-wg-actions-row' }, [
					E('label', { 'for': 'nilia-wg-act-chk', 'style': 'display:inline-flex;align-items:center;gap:8px;cursor:pointer;font-size:13px;font-weight:500;' }, [
						this.activateChk,
						E('span', {}, tr('Activate immediately on Iran Shunt (keeps Iran Direct rules)', 'بلافاصله به شانت ایران متصل شود (قوانین ایران مستقیم حفظ می‌شود)'))
					]),
					E('div', { 'class': 'nilia-wg-table-actions' }, [clearBtn, this.importBtn])
				])
			])
		]);
	},

	handleSave: null,
	handleSaveApply: null,
	handleReset: null
});
