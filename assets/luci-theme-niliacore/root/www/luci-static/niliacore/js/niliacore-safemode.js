/* NiliaCore X28 Pro Suite — MikroTik-Style Safe Mode & Critical Service Lockout Shield
 * Copyright 2025-2026 Parham Ghafouri (parham.id.ir)
 */
(function () {
	'use strict';

	var CMD_BIN = '/usr/bin/x28-safemode';
	var DEFAULT_TIMEOUT = 180;
	var HEARTBEAT_MS = 15000;
	var SVG_NS = 'http://www.w3.org/2000/svg';

	var DISMISSED_HINT_KEY = 'nilia-safemode-hint-dismissed';
	var DISMISSED_REVERT_KEY = 'nilia-safemode-revert-dismissed';

	var HIGH_RISK_PAGES = {
		'admin-network-network': true,
		'admin-network-firewall': true,
		'admin-network-routes': true,
		'admin-network-wireless': true,
		'admin-system-startup': true
	};

	var CRITICAL_SERVICES = {
		'uhttpd': true,
		'rpcd': true,
		'ubusd': true,
		'network': true,
		'dnsmasq': true,
		'firewall': true,
		'dropbear': true,
		'boot': true,
		'x28-bootok': true
	};

	var state = {
		armed: false,
		timeout: DEFAULT_TIMEOUT,
		remaining: 0,
		busy: false,
		hbFails: 0,
		barMinimized: false,
		lastRevert: '',
		statusLoaded: false
	};

	var fsModulePromise = null;
	var tickTimer = 0;
	var hbTimer = 0;
	var shieldObserver = null;
	var topbarBtn = null;
	var floatingBar = null;
	var barCountdownEl = null;
	var barSubEl = null;
	var barCommitBtn = null;
	var barRevertBtn = null;
	var hintBar = null;
	var toastEl = null;
	var activeModal = null;
	var confirmPopover = null;

	function isFa() {
		return document.documentElement.lang === 'fa';
	}

	function toFaDigits(str) {
		if (!isFa()) return String(str);
		return String(str).replace(/[0-9]/g, function (d) {
			return String.fromCharCode(0x06F0 + (d.charCodeAt(0) - 48));
		});
	}

	function tr(en, fa) {
		return isFa() ? fa : en;
	}

	function formatTime(sec) {
		var s = Math.max(0, parseInt(sec, 10) || 0);
		var m = Math.floor(s / 60);
		var r = s % 60;
		var out = (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r;
		return toFaDigits(out);
	}

	function getPage() {
		return (document.body && document.body.getAttribute('data-page')) || '';
	}

	function isAuthenticatedView() {
		if (!document.body) return false;
		if (document.querySelector('.login-card, .login-container, form[name="login"]')) return false;
		return !!document.getElementById('menubar-inner');
	}

	function createSvg(pathList, size) {
		var svg = document.createElementNS(SVG_NS, 'svg');
		svg.setAttribute('viewBox', '0 0 24 24');
		svg.setAttribute('width', String(size || 16));
		svg.setAttribute('height', String(size || 16));
		svg.setAttribute('fill', 'none');
		svg.setAttribute('stroke', 'currentColor');
		svg.setAttribute('stroke-width', '2');
		svg.setAttribute('stroke-linecap', 'round');
		svg.setAttribute('stroke-linejoin', 'round');
		svg.setAttribute('aria-hidden', 'true');
		for (var i = 0; i < pathList.length; i++) {
			var p = document.createElementNS(SVG_NS, 'path');
			p.setAttribute('d', pathList[i]);
			svg.appendChild(p);
		}
		return svg;
	}

	function createShieldIcon(size, checked) {
		var paths = ['M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z'];
		if (checked) paths.push('M9 12l2 2 4-4');
		return createSvg(paths, size || 15);
	}

	function createAlertShieldIcon(size) {
		return createSvg([
			'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
			'M12 8v4',
			'M12 16h.01'
		], size || 20);
	}

	function injectStyles() {
		if (document.getElementById('nilia-safemode-style')) return;
		var st = document.createElement('style');
		st.id = 'nilia-safemode-style';
		st.textContent = [
			'/* NiliaCore Safe Mode & Critical Service Lockout Shield */',
			'.nilia-sm-btn{display:inline-flex;align-items:center;gap:6px;height:34px;padding:0 11px;margin-inline-end:4px;border-radius:var(--nilia-radius-sm,8px);border:1px solid var(--nilia-border-subtle,rgba(255,255,255,.1));background:var(--nilia-surface-2,rgba(255,255,255,.04));color:var(--nilia-fg-secondary,#c4c5cc);font-size:12px;font-weight:600;font-family:inherit;cursor:pointer;white-space:nowrap;flex-shrink:0;transition:background 140ms ease,border-color 140ms ease,color 140ms ease,box-shadow 140ms ease;}',
			'.nilia-sm-btn:hover{border-color:var(--nilia-border-strong,rgba(255,209,107,.45));color:var(--nilia-fg,#faf9f5);background:var(--nilia-accent-soft,rgba(255,209,107,.12));}',
			'.nilia-sm-btn:focus-visible{outline:2px solid var(--nilia-accent,#ffd16b);outline-offset:2px;}',
			'.nilia-sm-btn.is-armed{background:var(--nilia-accent-soft,rgba(255,209,107,.16));border-color:var(--nilia-accent,#ffd16b);color:var(--nilia-accent,#ffd16b);box-shadow:0 0 0 1px rgba(255,209,107,.18),0 0 16px var(--nilia-accent-glow,rgba(255,190,63,.2));}',
			'.nilia-sm-btn.is-lost{background:var(--nilia-danger-bg,rgba(255,144,147,.16));border-color:var(--nilia-danger-border,rgba(255,144,147,.5));color:var(--nilia-danger-fg,#ff9093);}',
			'.nilia-sm-btn:disabled{opacity:.65;cursor:wait;}',
			'.nilia-sm-btn svg{flex-shrink:0;}',
			'.nilia-sm-dot{width:7px;height:7px;border-radius:50%;background:currentColor;display:none;flex-shrink:0;}',
			'.nilia-sm-btn.is-armed .nilia-sm-dot{display:inline-block;animation:nilia-sm-pulse 1.6s ease-in-out infinite;}',
			'.nilia-sm-time{font-family:var(--nilia-font-mono,monospace);font-variant-numeric:tabular-nums;}',
			'@keyframes nilia-sm-pulse{0%,100%{opacity:1;transform:scale(1);}50%{opacity:.4;transform:scale(.82);}}',
			'@media (max-width:960px){.nilia-sm-btn:not(.is-armed) .nilia-sm-label{display:none;}.nilia-sm-btn{padding:0 9px;}}',

			/* Floating Safe Mode Action Bar */
			'.nilia-sm-bar{position:fixed;bottom:20px;right:20px;z-index:2400;display:flex;flex-direction:column;gap:10px;min-width:290px;max-width:min(380px,calc(100vw - 24px));padding:13px 15px;border-radius:var(--nilia-radius-md,12px);background:var(--nilia-surface-card,rgba(20,21,26,.97));border:1px solid var(--nilia-accent,#ffd16b);box-shadow:var(--nilia-shadow-menu,0 16px 40px rgba(0,0,0,.55)),0 0 0 1px rgba(255,209,107,.12);color:var(--nilia-fg,#faf9f5);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);}',
			'html[dir="rtl"] .nilia-sm-bar{right:auto;left:20px;}',
			'.nilia-sm-bar.is-lost{border-color:var(--nilia-danger-fg,#ff9093);}',
			'.nilia-sm-bar-head{display:flex;align-items:center;justify-content:space-between;gap:10px;}',
			'.nilia-sm-bar-title{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:700;color:var(--nilia-accent,#ffd16b);}',
			'.nilia-sm-bar.is-lost .nilia-sm-bar-title{color:var(--nilia-danger-fg,#ff9093);}',
			'.nilia-sm-bar-timer{font-family:var(--nilia-font-mono,monospace);font-variant-numeric:tabular-nums;font-size:13px;font-weight:700;padding:2px 8px;border-radius:999px;background:var(--nilia-accent-soft,rgba(255,209,107,.15));color:var(--nilia-accent,#ffd16b);border:1px solid var(--nilia-border-strong,rgba(255,209,107,.35));}',
			'.nilia-sm-bar.is-lost .nilia-sm-bar-timer{background:var(--nilia-danger-bg,rgba(255,144,147,.16));color:var(--nilia-danger-fg,#ff9093);border-color:var(--nilia-danger-border,rgba(255,144,147,.45));}',
			'.nilia-sm-bar-sub{font-size:12px;line-height:1.45;color:var(--nilia-fg-secondary,#c4c5cc);}',
			'.nilia-sm-bar-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}',
			'.nilia-sm-act{display:inline-flex;align-items:center;justify-content:center;gap:6px;flex:1 1 auto;min-height:33px;padding:6px 12px;border-radius:var(--nilia-radius-sm,8px);font-size:12.5px;font-weight:600;font-family:inherit;cursor:pointer;border:1px solid transparent;transition:all 140ms ease;}',
			'.nilia-sm-act:disabled{opacity:.6;cursor:wait;}',
			'.nilia-sm-act-primary{background:var(--nilia-accent,#ffd16b);color:var(--nilia-accent-ink,#1d1606);border-color:var(--nilia-accent,#ffd16b);}',
			'.nilia-sm-act-primary:hover{background:var(--nilia-accent-hover,#ffdf91);}',
			'.nilia-sm-act-danger{background:var(--nilia-danger-bg,rgba(255,144,147,.13));color:var(--nilia-danger-fg,#ff9093);border-color:var(--nilia-danger-border,rgba(255,144,147,.38));}',
			'.nilia-sm-act-danger:hover{background:var(--nilia-danger-bg-hover,rgba(255,144,147,.24));}',
			'.nilia-sm-act-neutral{background:var(--nilia-surface-2,rgba(255,255,255,.04));color:var(--nilia-fg,#faf9f5);border-color:var(--nilia-border-default,rgba(255,255,255,.14));}',
			'.nilia-sm-act-neutral:hover{border-color:var(--nilia-border-strong,rgba(255,209,107,.4));}',

			/* High-Risk Page Hint Bar */
			'.nilia-sm-hint{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:0 0 14px 0;padding:9px 14px;border-radius:var(--nilia-radius-sm,8px);background:var(--nilia-surface-card,rgba(20,21,26,.94));border:1px solid var(--nilia-border-accent-soft,rgba(255,209,107,.28));box-shadow:var(--nilia-card-sheen,none);color:var(--nilia-fg,#faf9f5);font-size:12.5px;}',
			'.nilia-sm-hint-main{display:flex;align-items:center;gap:9px;min-width:0;flex:1 1 240px;}',
			'.nilia-sm-hint-ico{color:var(--nilia-accent,#ffd16b);flex-shrink:0;display:inline-flex;}',
			'.nilia-sm-hint-text{color:var(--nilia-fg-secondary,#c4c5cc);line-height:1.4;}',
			'.nilia-sm-hint-right{display:flex;align-items:center;gap:8px;flex-shrink:0;}',
			'.nilia-sm-hint-arm{display:inline-flex;align-items:center;gap:6px;padding:5px 11px;border-radius:var(--nilia-radius-sm,8px);background:var(--nilia-accent-soft,rgba(255,209,107,.15));border:1px solid var(--nilia-border-strong,rgba(255,209,107,.42));color:var(--nilia-accent,#ffd16b);font-size:12px;font-weight:600;font-family:inherit;cursor:pointer;transition:background 140ms ease,color 140ms ease;}',
			'.nilia-sm-hint-arm:hover{background:var(--nilia-accent,#ffd16b);color:var(--nilia-accent-ink,#1d1606);}',
			'.nilia-sm-hint-close{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:var(--nilia-radius-sm,8px);border:1px solid transparent;background:transparent;color:var(--nilia-fg-muted,#9c9ea6);font-size:16px;line-height:1;cursor:pointer;}',
			'.nilia-sm-hint-close:hover{color:var(--nilia-fg,#faf9f5);border-color:var(--nilia-border-subtle,rgba(255,255,255,.1));}',

			/* Auto-Revert / Status Toast */
			'.nilia-sm-toast{position:fixed;top:78px;right:20px;z-index:2500;display:flex;align-items:flex-start;gap:10px;max-width:min(400px,calc(100vw - 24px));padding:12px 14px;border-radius:var(--nilia-radius-md,12px);background:var(--nilia-surface-card,rgba(20,21,26,.97));border:1px solid var(--nilia-border-strong,rgba(255,209,107,.45));box-shadow:var(--nilia-shadow-menu,0 16px 40px rgba(0,0,0,.5));color:var(--nilia-fg,#faf9f5);font-size:13px;line-height:1.45;}',
			'html[dir="rtl"] .nilia-sm-toast{right:auto;left:20px;}',
			'.nilia-sm-toast-ico{color:var(--nilia-accent,#ffd16b);flex-shrink:0;margin-top:2px;}',
			'.nilia-sm-toast-body{flex:1 1 auto;min-width:0;}',
			'.nilia-sm-toast-meta{margin-top:3px;font-size:11.5px;color:var(--nilia-fg-muted,#9c9ea6);font-family:var(--nilia-font-mono,monospace);}',

			/* Startup Core Service Pill */
			'.nilia-core-pill{display:inline-flex;align-items:center;gap:4px;margin-inline-start:8px;padding:1px 7px;border-radius:999px;font-family:var(--nilia-font-sans,sans-serif);font-size:10.5px;font-weight:700;letter-spacing:.03em;text-transform:uppercase;background:var(--nilia-accent-soft,rgba(255,209,107,.14));color:var(--nilia-accent,#ffd16b);border:1px solid var(--nilia-border-strong,rgba(255,209,107,.38));vertical-align:middle;}',

			/* Critical Service Lockout Shield Modal */
			'.nilia-sm-backdrop{position:fixed;inset:0;z-index:2600;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(8,9,12,.72);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);}',
			'.nilia-sm-modal{width:100%;max-width:440px;padding:20px;border-radius:var(--nilia-radius-md,12px);background:var(--nilia-surface-card,#14151a);border:1px solid var(--nilia-border-strong,rgba(255,209,107,.42));box-shadow:var(--nilia-shadow-menu,0 18px 48px rgba(0,0,0,.62));color:var(--nilia-fg,#faf9f5);}',
			'.nilia-sm-modal-head{display:flex;align-items:center;gap:10px;margin-bottom:10px;}',
			'.nilia-sm-modal-badge{width:36px;height:36px;border-radius:10px;display:inline-flex;align-items:center;justify-content:center;background:var(--nilia-accent-soft,rgba(255,209,107,.15));border:1px solid var(--nilia-border-strong,rgba(255,209,107,.4));color:var(--nilia-accent,#ffd16b);flex-shrink:0;}',
			'.nilia-sm-modal-title{margin:0;font-size:15px;font-weight:700;color:var(--nilia-fg,#faf9f5);}',
			'.nilia-sm-modal-desc{margin:0 0 16px 0;font-size:13px;line-height:1.55;color:var(--nilia-fg-secondary,#c4c5cc);}',
			'.nilia-sm-modal-code{font-family:var(--nilia-font-mono,monospace);padding:1px 6px;border-radius:5px;background:var(--nilia-surface-2,rgba(255,255,255,.07));border:1px solid var(--nilia-border-subtle,rgba(255,255,255,.1));color:var(--nilia-accent,#ffd16b);font-weight:600;}',
			'.nilia-sm-modal-actions{display:flex;flex-direction:column;gap:8px;}',
			'.nilia-sm-modal-row{display:flex;gap:8px;}',

			/* Topbar Safe Mode Arm Confirmation Popover */
			'.nilia-sm-popover{position:fixed;z-index:2550;width:min(312px,calc(100vw - 24px));padding:14px 16px;border-radius:var(--nilia-radius-md,12px);background:var(--nilia-surface-card,#11141b);border:1px solid var(--nilia-border-default,#333b4d);box-shadow:var(--nilia-shadow-menu,0 16px 36px rgba(0,0,0,.35));color:var(--nilia-fg,#f1f5f9);display:flex;flex-direction:column;gap:10px;}',
			'.nilia-sm-popover-head{display:flex;align-items:center;gap:8px;font-size:13.5px;font-weight:600;color:var(--nilia-fg,#f1f5f9);}',
			'.nilia-sm-popover-ico{color:var(--nilia-accent,#004ccd);display:inline-flex;flex-shrink:0;}',
			'.nilia-sm-popover-desc{margin:0;font-size:12.5px;line-height:1.5;color:var(--nilia-fg-secondary,#9ba8bd);}',
			'.nilia-sm-popover-acts{display:flex;align-items:center;justify-content:flex-end;gap:8px;padding-top:4px;}',
			'.nilia-sm-popover-acts .nilia-sm-act{flex:0 0 auto;min-height:32px;padding:0 12px;font-size:12px;}',
			'@media (max-width:600px){.nilia-sm-bar{bottom:12px;right:12px;left:12px;min-width:0;max-width:none;}html[dir="rtl"] .nilia-sm-bar{left:12px;right:12px;}}'
		].join('\n');
		(document.head || document.documentElement).appendChild(st);
	}

	function getFs() {
		if (fsModulePromise) return fsModulePromise;
		if (!window.L || typeof window.L.require !== 'function') {
			return Promise.reject(new Error('LuCI L.require unavailable'));
		}
		fsModulePromise = Promise.resolve(window.L.require('fs')).catch(function (err) {
			fsModulePromise = null;
			throw err;
		});
		return fsModulePromise;
	}

	function execSafeMode(args) {
		return getFs().then(function (fs) {
			return fs.exec(CMD_BIN, args);
		}).then(function (res) {
			var out = (res && typeof res.stdout === 'string') ? res.stdout.trim() : '';
			if (!out) {
				throw new Error((res && res.stderr) ? res.stderr.trim() : 'Empty response');
			}
			var data;
			try {
				data = JSON.parse(out);
			} catch (e) {
				throw new Error('Invalid JSON from x28-safemode');
			}
			if (res.code && res.code !== 0 && data && data.ok === false) {
				throw new Error(data.error || 'Safe Mode command failed');
			}
			return data;
		});
	}

	function showToast(message, metaText, persistKey) {
		if (toastEl && toastEl.parentNode) {
			toastEl.parentNode.removeChild(toastEl);
		}
		var el = document.createElement('div');
		el.id = 'nilia-safemode-toast';
		el.className = 'nilia-sm-toast';
		el.setAttribute('role', 'status');
		el.setAttribute('data-nilia-no-i18n', '1');

		var ico = document.createElement('span');
		ico.className = 'nilia-sm-toast-ico';
		ico.appendChild(createShieldIcon(18, true));
		el.appendChild(ico);

		var body = document.createElement('div');
		body.className = 'nilia-sm-toast-body';
		var msg = document.createElement('div');
		msg.textContent = message;
		body.appendChild(msg);
		if (metaText) {
			var meta = document.createElement('div');
			meta.className = 'nilia-sm-toast-meta';
			meta.textContent = metaText;
			body.appendChild(meta);
		}
		el.appendChild(body);

		var closeBtn = document.createElement('button');
		closeBtn.type = 'button';
		closeBtn.className = 'nilia-sm-hint-close';
		closeBtn.textContent = '×';
		closeBtn.setAttribute('aria-label', tr('Dismiss', 'بستن'));
		closeBtn.addEventListener('click', function () {
			if (persistKey) {
				try { sessionStorage.setItem(DISMISSED_REVERT_KEY, persistKey); } catch (e) {}
			}
			if (el.parentNode) el.parentNode.removeChild(el);
			if (toastEl === el) toastEl = null;
		});
		el.appendChild(closeBtn);

		document.body.appendChild(el);
		toastEl = el;

		if (persistKey) {
			try { sessionStorage.setItem(DISMISSED_REVERT_KEY, persistKey); } catch (e) {}
		}
		setTimeout(function () {
			if (toastEl === el && el.parentNode) {
				el.parentNode.removeChild(el);
				toastEl = null;
			}
		}, persistKey ? 6500 : 4500);
	}

	function checkRevertToast(data) {
		if (!data || !data.last_revert) return;
		var stamp = String(data.last_revert).trim();
		if (!stamp) return;
		try {
			if (sessionStorage.getItem(DISMISSED_REVERT_KEY) === stamp) return;
		} catch (e) {}

		var fresh = false;
		var nowTs = parseInt(data.now, 10) || 0;
		var revTs = parseInt(data.last_revert_ts, 10) || 0;
		if (nowTs > 0 && revTs > 0) {
			var age = nowTs - revTs;
			fresh = (age >= -30 && age <= 300);
		} else {
			var parsed = Date.parse(stamp.replace(' ', 'T'));
			if (!isNaN(parsed)) {
				var diff = (Date.now() - parsed) / 1000;
				fresh = (diff >= -30 && diff <= 300);
			}
		}
		if (!fresh) return;

		var displayStamp = stamp;
		if (isFa() && window.NiliaI18n && typeof window.NiliaI18n.toJalali === 'function') {
			var dm = stamp.match(/^(\d{4})-(\d{2})-(\d{2})(?:\s+(\d{2}:\d{2}(?::\d{2})?))?/);
			if (dm) displayStamp = window.NiliaI18n.toJalali(dm[1], dm[2], dm[3], dm[4]);
		} else {
			displayStamp = toFaDigits(stamp);
		}

		showToast(
			tr(
				'Safe Mode automatically restored your previous working configuration.',
				'حالت امن به صورت خودکار تنظیمات قبلی شما را بازیابی کرد.'
			),
			displayStamp,
			stamp
		);
	}

	function updateTopbarButton() {
		if (!topbarBtn) return;
		topbarBtn.disabled = !!state.busy;
		topbarBtn.classList.toggle('is-armed', !!state.armed);
		topbarBtn.classList.toggle('is-lost', !!state.armed && state.hbFails >= 1);

		var labelEl = topbarBtn.querySelector('.nilia-sm-label');
		var timeEl = topbarBtn.querySelector('.nilia-sm-time');
		if (state.armed) {
			if (labelEl) labelEl.textContent = tr('Safe Mode ·', 'حالت امن ·');
			if (timeEl) {
				timeEl.textContent = formatTime(state.remaining);
				timeEl.style.display = '';
			}
			var armedTip = tr(
				'Safe Mode active — click to show Confirm / Revert controls',
				'حالت امن فعال است — برای نمایش دکمه‌های تایید یا بازگردانی کلیک کنید'
			);
			topbarBtn.setAttribute('data-nilia-tip', armedTip);
			topbarBtn.setAttribute('aria-label', armedTip);
		} else {
			if (labelEl) labelEl.textContent = tr('Safe Mode', 'حالت امن');
			if (timeEl) {
				timeEl.textContent = '';
				timeEl.style.display = 'none';
			}
			var disarmedTip = tr(
				'Arm Safe Mode (3m dead-man switch — auto-reverts if you lose access)',
				'فعال‌سازی حالت امن (بازگردانی خودکار ۳ دقیقه‌ای در صورت قطع دسترسی)'
			);
			topbarBtn.setAttribute('data-nilia-tip', disarmedTip);
			topbarBtn.setAttribute('aria-label', disarmedTip);
		}
	}

	function ensureFloatingBar() {
		if (!state.armed || state.barMinimized) {
			if (floatingBar && floatingBar.parentNode) {
				floatingBar.parentNode.removeChild(floatingBar);
			}
			floatingBar = null;
			return;
		}
		if (!floatingBar || !document.body.contains(floatingBar)) {
			var bar = document.createElement('div');
			bar.id = 'nilia-safemode-bar';
			bar.className = 'nilia-sm-bar';
			bar.setAttribute('role', 'region');
			bar.setAttribute('aria-label', tr('Safe Mode Controls', 'کنترل‌های حالت امن'));
			bar.setAttribute('data-nilia-no-i18n', '1');

			var head = document.createElement('div');
			head.className = 'nilia-sm-bar-head';

			var title = document.createElement('div');
			title.className = 'nilia-sm-bar-title';
			title.appendChild(createShieldIcon(16, true));
			var titleSpan = document.createElement('span');
			titleSpan.textContent = tr('Safe Mode Armed', 'حالت امن فعال است');
			title.appendChild(titleSpan);
			head.appendChild(title);

			var timer = document.createElement('span');
			timer.className = 'nilia-sm-bar-timer';
			head.appendChild(timer);
			barCountdownEl = timer;

			bar.appendChild(head);

			var sub = document.createElement('div');
			sub.className = 'nilia-sm-bar-sub';
			bar.appendChild(sub);
			barSubEl = sub;

			var actions = document.createElement('div');
			actions.className = 'nilia-sm-bar-actions';

			var commitBtn = document.createElement('button');
			commitBtn.type = 'button';
			commitBtn.className = 'nilia-sm-act nilia-sm-act-primary';
			commitBtn.textContent = tr('Confirm & Keep', 'تایید تغییرات');
			commitBtn.addEventListener('click', function () {
				commitSafeMode();
			});
			barCommitBtn = commitBtn;

			var revertBtn = document.createElement('button');
			revertBtn.type = 'button';
			revertBtn.className = 'nilia-sm-act nilia-sm-act-danger';
			revertBtn.textContent = tr('Revert Now', 'بازگردانی فوری');
			revertBtn.addEventListener('click', function () {
				revertSafeMode();
			});
			barRevertBtn = revertBtn;

			actions.appendChild(commitBtn);
			actions.appendChild(revertBtn);
			bar.appendChild(actions);

			document.body.appendChild(bar);
			floatingBar = bar;
		}

		floatingBar.classList.toggle('is-lost', state.hbFails >= 1);
		if (barCountdownEl) barCountdownEl.textContent = formatTime(state.remaining);
		if (barCommitBtn) barCommitBtn.disabled = !!state.busy;
		if (barRevertBtn) barRevertBtn.disabled = !!state.busy;
		if (barSubEl) {
			if (state.hbFails >= 1) {
				barSubEl.textContent = tr(
					'Heartbeat unreachable — router will auto-revert when timer hits 00:00.',
					'ارتباط با روتر قطع شد — با رسیدن شمارنده به ۰۰:۰۰ تنظیمات خودکار بازگردانی می‌شود.'
				);
			} else {
				barSubEl.textContent = tr(
					'Heartbeat active. If you lose access, previous config restores automatically.',
					'پالس زنده فعال است. در صورت قطع دسترسی، تنظیمات قبلی خودکار بازیابی می‌شود.'
				);
			}
		}
	}

	function updateHintBar() {
		var page = getPage();
		var dismissed = false;
		try { dismissed = sessionStorage.getItem(DISMISSED_HINT_KEY) === '1'; } catch (e) {}

		var shouldShow = !!(HIGH_RISK_PAGES[page] && !state.armed && !dismissed && state.statusLoaded);
		if (!shouldShow) {
			if (hintBar && hintBar.parentNode) {
				hintBar.parentNode.removeChild(hintBar);
			}
			hintBar = null;
			return;
		}

		var mc = document.getElementById('maincontent');
		if (!mc) return;

		if (hintBar && mc.contains(hintBar)) return;
		if (hintBar && hintBar.parentNode) hintBar.parentNode.removeChild(hintBar);

		var bar = document.createElement('div');
		bar.id = 'nilia-safemode-hint';
		bar.className = 'nilia-sm-hint';
		bar.setAttribute('data-nilia-no-i18n', '1');

		var main = document.createElement('div');
		main.className = 'nilia-sm-hint-main';

		var ico = document.createElement('span');
		ico.className = 'nilia-sm-hint-ico';
		ico.appendChild(createShieldIcon(16, false));
		main.appendChild(ico);

		var txt = document.createElement('span');
		txt.className = 'nilia-sm-hint-text';
		txt.textContent = tr(
			'Changing sensitive network or startup settings? Arm Safe Mode to auto-revert if access is lost.',
			'در حال تغییر تنظیمات حساس شبکه یا سیستم هستید؟ برای بازگردانی خودکار در صورت قطع دسترسی، حالت امن را فعال کنید.'
		);
		main.appendChild(txt);
		bar.appendChild(main);

		var right = document.createElement('div');
		right.className = 'nilia-sm-hint-right';

		var armBtn = document.createElement('button');
		armBtn.type = 'button';
		armBtn.className = 'nilia-sm-hint-arm';
		armBtn.textContent = tr('Arm Safe Mode (Auto-Revert)', 'فعال‌سازی حالت امن (بازگردانی خودکار)');
		armBtn.addEventListener('click', function () {
			armSafeMode(DEFAULT_TIMEOUT);
		});
		right.appendChild(armBtn);

		var closeBtn = document.createElement('button');
		closeBtn.type = 'button';
		closeBtn.className = 'nilia-sm-hint-close';
		closeBtn.textContent = '×';
		closeBtn.setAttribute('aria-label', tr('Dismiss', 'بستن'));
		closeBtn.addEventListener('click', function () {
			try { sessionStorage.setItem(DISMISSED_HINT_KEY, '1'); } catch (e) {}
			if (bar.parentNode) bar.parentNode.removeChild(bar);
			if (hintBar === bar) hintBar = null;
		});
		right.appendChild(closeBtn);
		bar.appendChild(right);

		var tabmenu = document.getElementById('tabmenu');
		if (tabmenu && tabmenu.parentNode === mc) {
			tabmenu.insertAdjacentElement('afterend', bar);
		} else {
			mc.insertBefore(bar, mc.firstChild);
		}
		hintBar = bar;
	}

	function renderUI() {
		updateTopbarButton();
		ensureFloatingBar();
		updateHintBar();
	}

	function stopTimers() {
		if (tickTimer) { clearInterval(tickTimer); tickTimer = 0; }
		if (hbTimer) { clearInterval(hbTimer); hbTimer = 0; }
	}

	function startTimers() {
		stopTimers();
		if (!state.armed) return;

		tickTimer = setInterval(function () {
			if (!state.armed) {
				stopTimers();
				return;
			}
			if (state.remaining > 0) {
				state.remaining -= 1;
				updateTopbarButton();
				if (barCountdownEl) barCountdownEl.textContent = formatTime(state.remaining);
			} else if (state.hbFails >= 1) {
				/* Timer elapsed while disconnected — poll status to detect auto-revert recovery */
				refreshStatus();
			}
		}, 1000);

		hbTimer = setInterval(function () {
			if (!state.armed) {
				stopTimers();
				return;
			}
			sendHeartbeat();
		}, HEARTBEAT_MS);
	}

	function applyArmedState(armed, timeout, remaining) {
		state.armed = !!armed;
		if (timeout) state.timeout = parseInt(timeout, 10) || DEFAULT_TIMEOUT;
		state.remaining = state.armed ? Math.max(0, parseInt(remaining, 10) || state.timeout) : 0;
		if (!state.armed) {
			state.hbFails = 0;
			state.barMinimized = false;
			stopTimers();
		} else {
			startTimers();
		}
		renderUI();
	}

	function sendHeartbeat() {
		return execSafeMode(['--heartbeat']).then(function (data) {
			state.hbFails = 0;
			if (data && data.armed) {
				state.timeout = parseInt(data.timeout, 10) || state.timeout;
				state.remaining = parseInt(data.remaining, 10) || state.timeout;
				renderUI();
			} else {
				applyArmedState(false, 0, 0);
				refreshStatus();
			}
		}).catch(function () {
			if (!state.armed) return;
			state.hbFails += 1;
			renderUI();
		});
	}

	function refreshStatus() {
		return execSafeMode(['--status']).then(function (data) {
			state.statusLoaded = true;
			state.hbFails = 0;
			checkRevertToast(data);
			if (data && data.armed) {
				applyArmedState(true, data.timeout, data.remaining);
			} else {
				applyArmedState(false, 0, 0);
			}
		}).catch(function () {
			state.statusLoaded = true;
			renderUI();
		});
	}

	function armSafeMode(seconds) {
		if (state.busy) return Promise.resolve(false);
		state.busy = true;
		state.barMinimized = false;
		renderUI();
		var sec = String(seconds || DEFAULT_TIMEOUT);
		return execSafeMode(['--arm', sec]).then(function (data) {
			state.busy = false;
			if (data && data.ok && data.armed) {
				applyArmedState(true, data.timeout, data.remaining);
				return true;
			}
			renderUI();
			return false;
		}).catch(function (err) {
			state.busy = false;
			renderUI();
			showToast(
				tr('Failed to arm Safe Mode: ', 'فعال‌سازی حالت امن ناموفق بود: ') + (err && err.message ? err.message : ''),
				''
			);
			return false;
		});
	}

	function commitSafeMode() {
		if (state.busy) return;
		state.busy = true;
		renderUI();
		execSafeMode(['--commit']).then(function () {
			state.busy = false;
			applyArmedState(false, 0, 0);
			showToast(
				tr('Configuration confirmed & kept. Safe Mode disarmed.', 'تغییرات تایید و ذخیره شد. حالت امن غیرفعال شد.'),
				''
			);
		}).catch(function (err) {
			state.busy = false;
			renderUI();
			showToast(
				tr('Failed to confirm Safe Mode: ', 'تایید حالت امن ناموفق بود: ') + (err && err.message ? err.message : ''),
				''
			);
		});
	}

	function revertSafeMode() {
		if (state.busy) return;
		state.busy = true;
		renderUI();
		execSafeMode(['--revert']).then(function () {
			state.busy = false;
			applyArmedState(false, 0, 0);
			showToast(
				tr('Restoring previous configuration and reloading services…', 'در حال بازگردانی تنظیمات قبلی و راه‌اندازی مجدد سرویس‌ها…'),
				''
			);
			setTimeout(function () {
				window.location.reload();
			}, 2800);
		}).catch(function (err) {
			state.busy = false;
			renderUI();
			showToast(
				tr('Failed to revert configuration: ', 'بازگردانی تنظیمات ناموفق بود: ') + (err && err.message ? err.message : ''),
				''
			);
		});
	}

	function closeArmPopover() {
		if (confirmPopover && confirmPopover.parentNode) {
			confirmPopover.parentNode.removeChild(confirmPopover);
		}
		confirmPopover = null;
		if (topbarBtn) topbarBtn.setAttribute('aria-expanded', 'false');
	}

	function openArmPopover() {
		if (confirmPopover) {
			closeArmPopover();
			return;
		}
		if (!topbarBtn) return;
		var pop = document.createElement('div');
		pop.id = 'nilia-safemode-popover';
		pop.className = 'nilia-sm-popover';
		pop.setAttribute('role', 'dialog');
		pop.setAttribute('aria-label', tr('Arm Safe Mode', 'فعال‌سازی حالت امن'));
		pop.setAttribute('data-nilia-no-i18n', '1');

		var head = document.createElement('div');
		head.className = 'nilia-sm-popover-head';
		var ico = document.createElement('span');
		ico.className = 'nilia-sm-popover-ico';
		ico.appendChild(createShieldIcon(16, false));
		head.appendChild(ico);
		var title = document.createElement('span');
		title.textContent = tr('Arm 3-min safety timer?', 'فعال‌سازی تایمر ایمنی ۳ دقیقه‌ای؟');
		head.appendChild(title);
		pop.appendChild(head);

		var desc = document.createElement('p');
		desc.className = 'nilia-sm-popover-desc';
		desc.textContent = tr(
			'Snapshots your working config. If you lose access to the panel, changes revert automatically after 3 minutes.',
			'از تنظیمات سالم فعلی نسخه پشتیبان می‌گیرد. در صورت قطع دسترسی به پنل، تغییرات پس از ۳ دقیقه خودکار بازگردانی می‌شوند.'
		);
		pop.appendChild(desc);

		var acts = document.createElement('div');
		acts.className = 'nilia-sm-popover-acts';

		var cancelBtn = document.createElement('button');
		cancelBtn.type = 'button';
		cancelBtn.className = 'nilia-sm-act nilia-sm-act-neutral';
		cancelBtn.textContent = tr('Cancel', 'انصراف');
		cancelBtn.addEventListener('click', function () { closeArmPopover(); });

		var armBtn = document.createElement('button');
		armBtn.type = 'button';
		armBtn.className = 'nilia-sm-act nilia-sm-act-primary';
		armBtn.textContent = tr('Arm Safe Mode', 'فعال‌سازی حالت امن');
		armBtn.addEventListener('click', function () {
			closeArmPopover();
			armSafeMode(DEFAULT_TIMEOUT);
		});

		acts.appendChild(cancelBtn);
		acts.appendChild(armBtn);
		pop.appendChild(acts);

		document.body.appendChild(pop);
		confirmPopover = pop;
		topbarBtn.setAttribute('aria-expanded', 'true');

		var rect = topbarBtn.getBoundingClientRect();
		var popRect = pop.getBoundingClientRect();
		var top = Math.min(window.innerHeight - popRect.height - 12, rect.bottom + 8);
		var left;
		if (document.documentElement.dir === 'rtl') {
			left = Math.max(12, Math.min(window.innerWidth - popRect.width - 12, rect.left));
		} else {
			left = Math.max(12, Math.min(window.innerWidth - popRect.width - 12, rect.right - popRect.width));
		}
		pop.style.top = Math.round(top) + 'px';
		pop.style.left = Math.round(left) + 'px';

		var onDocClick = function (e) {
			if (!confirmPopover) { cleanup(); return; }
			if (confirmPopover.contains(e.target) || (topbarBtn && topbarBtn.contains(e.target))) return;
			closeArmPopover();
			cleanup();
		};
		var onKeyDown = function (e) {
			if (e.key === 'Escape') {
				closeArmPopover();
				cleanup();
			}
		};
		function cleanup() {
			document.removeEventListener('mousedown', onDocClick, true);
			document.removeEventListener('keydown', onKeyDown, true);
		}
		document.addEventListener('mousedown', onDocClick, true);
		document.addEventListener('keydown', onKeyDown, true);
	}

	function injectTopbarButton() {
		var menubarInner = document.getElementById('menubar-inner');
		if (!menubarInner) return false;

		var existing = document.getElementById('nilia-safemode-btn');
		if (existing) {
			topbarBtn = existing;
		} else {
			var btn = document.createElement('button');
			btn.id = 'nilia-safemode-btn';
			btn.type = 'button';
			btn.className = 'nilia-sm-btn';
			btn.setAttribute('data-nilia-no-i18n', '1');

			var dot = document.createElement('span');
			dot.className = 'nilia-sm-dot';
			dot.setAttribute('aria-hidden', 'true');
			btn.appendChild(dot);

			btn.appendChild(createShieldIcon(15, false));

			var label = document.createElement('span');
			label.className = 'nilia-sm-label';
			btn.appendChild(label);

			var time = document.createElement('span');
			time.className = 'nilia-sm-time';
			time.style.display = 'none';
			btn.appendChild(time);

			btn.addEventListener('click', function (ev) {
				ev.preventDefault();
				ev.stopPropagation();
				if (state.armed) {
					closeArmPopover();
					state.barMinimized = !state.barMinimized;
					ensureFloatingBar();
				} else {
					openArmPopover();
				}
			});

			topbarBtn = btn;
		}

		/* Place Safe Mode pill cleanly BEFORE the compact utility icon cluster
		   (Search · Theme · Lang · Width · Poll) so icons stay grouped and never shift on expand */
		var searchBox = document.getElementById('proton-search-container');
		var themeBtn = menubarInner.querySelector('.nilia-theme-btn') || document.getElementById('proton-mode-toggle');
		var langBtn = menubarInner.querySelector('.nilia-lang-btn');
		var widthBtn = document.getElementById('proton-width-toggle');
		var indicators = document.getElementById('indicators');
		var anchor = (searchBox && searchBox.parentNode === menubarInner) ? searchBox
			: (themeBtn && themeBtn.parentNode === menubarInner) ? themeBtn
			: (langBtn && langBtn.parentNode === menubarInner) ? langBtn
			: (widthBtn && widthBtn.parentNode === menubarInner) ? widthBtn
			: (indicators && indicators.parentNode === menubarInner) ? indicators
			: null;

		if (anchor) {
			if (topbarBtn.nextElementSibling !== anchor) {
				menubarInner.insertBefore(topbarBtn, anchor);
			}
		} else if (!topbarBtn.parentNode) {
			menubarInner.appendChild(topbarBtn);
		}

		updateTopbarButton();
		return true;
	}

	/* =========================================================================
	 * Critical Service Lockout Shield (System -> Startup)
	 * ========================================================================= */
	function closeShieldModal() {
		if (activeModal && activeModal.parentNode) {
			activeModal.parentNode.removeChild(activeModal);
		}
		activeModal = null;
	}

	function openShieldModal(svcName, actionKind, targetBtn) {
		closeShieldModal();

		var backdrop = document.createElement('div');
		backdrop.id = 'nilia-shield-modal';
		backdrop.className = 'nilia-sm-backdrop';
		backdrop.setAttribute('data-nilia-no-i18n', '1');

		var modal = document.createElement('div');
		modal.className = 'nilia-sm-modal';
		modal.setAttribute('role', 'dialog');
		modal.setAttribute('aria-modal', 'true');
		modal.setAttribute('aria-labelledby', 'nilia-shield-title');

		var head = document.createElement('div');
		head.className = 'nilia-sm-modal-head';

		var badge = document.createElement('span');
		badge.className = 'nilia-sm-modal-badge';
		badge.appendChild(createAlertShieldIcon(20));
		head.appendChild(badge);

		var title = document.createElement('h3');
		title.id = 'nilia-shield-title';
		title.className = 'nilia-sm-modal-title';
		title.textContent = tr('Critical Service Lockout Shield', 'سپر محافظت از سرویس حیاتی');
		head.appendChild(title);
		modal.appendChild(head);

		var desc = document.createElement('p');
		desc.className = 'nilia-sm-modal-desc';
		var verbEn = actionKind === 'disable' ? 'Disabling' : 'Stopping';
		var verbFa = actionKind === 'disable' ? 'غیرفعال کردن' : 'توقف';

		if (isFa()) {
			desc.appendChild(document.createTextNode(verbFa + ' سرویس حیاتی '));
			var codeFa = document.createElement('code');
			codeFa.className = 'nilia-sm-modal-code';
			codeFa.textContent = svcName;
			desc.appendChild(codeFa);
			desc.appendChild(document.createTextNode(
				' می‌تواند باعث قفل شدن و قطع فوری دسترسی شما به پنل وب یا شبکه شود.' +
				(state.armed
					? ' حالت امن هم‌اکنون فعال است و در صورت قطع دسترسی تنظیمات خودکار بازگردانی می‌شود.'
					: ' توصیه می‌شود قبل از ادامه، حالت امن را فعال کنید.')
			));
		} else {
			desc.appendChild(document.createTextNode(verbEn + ' the core service '));
			var codeEn = document.createElement('code');
			codeEn.className = 'nilia-sm-modal-code';
			codeEn.textContent = svcName;
			desc.appendChild(codeEn);
			desc.appendChild(document.createTextNode(
				' can immediately lock you out of the web panel or cut router network access.' +
				(state.armed
					? ' Safe Mode is currently armed and will auto-revert if you lose access.'
					: ' Arming Safe Mode first ensures automatic rollback if anything goes wrong.')
			));
		}
		modal.appendChild(desc);

		var actions = document.createElement('div');
		actions.className = 'nilia-sm-modal-actions';

		function proceedTargetClick() {
			closeShieldModal();
			if (targetBtn && document.body.contains(targetBtn)) {
				targetBtn._niliaShieldBypass = true;
				targetBtn.click();
			}
		}

		if (!state.armed) {
			var armContBtn = document.createElement('button');
			armContBtn.type = 'button';
			armContBtn.className = 'nilia-sm-act nilia-sm-act-primary';
			armContBtn.textContent = tr('Arm Safe Mode & Continue', 'فعال‌سازی حالت امن و ادامه');
			armContBtn.addEventListener('click', function () {
				armContBtn.disabled = true;
				armSafeMode(DEFAULT_TIMEOUT).then(function (ok) {
					if (ok) {
						proceedTargetClick();
					} else {
						armContBtn.disabled = false;
					}
				});
			});
			actions.appendChild(armContBtn);
		}

		var row = document.createElement('div');
		row.className = 'nilia-sm-modal-row';

		var anywayBtn = document.createElement('button');
		anywayBtn.type = 'button';
		anywayBtn.className = state.armed ? 'nilia-sm-act nilia-sm-act-primary' : 'nilia-sm-act nilia-sm-act-danger';
		anywayBtn.textContent = state.armed
			? tr('Continue (Safe Mode Armed)', 'ادامه (حالت امن فعال است)')
			: tr('Continue Anyway', 'ادامه به هر حال');
		anywayBtn.addEventListener('click', proceedTargetClick);

		var cancelBtn = document.createElement('button');
		cancelBtn.type = 'button';
		cancelBtn.className = 'nilia-sm-act nilia-sm-act-neutral';
		cancelBtn.textContent = tr('Cancel', 'انصراف');
		cancelBtn.addEventListener('click', closeShieldModal);

		row.appendChild(anywayBtn);
		row.appendChild(cancelBtn);
		actions.appendChild(row);
		modal.appendChild(actions);

		backdrop.appendChild(modal);
		backdrop.addEventListener('click', function (ev) {
			if (ev.target === backdrop) closeShieldModal();
		});

		document.body.appendChild(backdrop);
		activeModal = backdrop;
		cancelBtn.focus();
	}

	function decorateStartupTable() {
		if (getPage() !== 'admin-system-startup') return;
		var view = document.getElementById('view');
		if (!view) return;
		var rows = view.querySelectorAll('table.table tr.tr:not(.table-titles), .table .tr:not(.table-titles)');
		for (var i = 0; i < rows.length; i++) {
			var row = rows[i];
			var cells = row.querySelectorAll(':scope > td, :scope > .td');
			if (cells.length < 3) continue;
			var nameCell = cells[1];
			var svcName = row.getAttribute('data-nilia-core-svc');
			if (!svcName) {
				var raw = '';
				for (var c = 0; c < nameCell.childNodes.length; c++) {
					var cn = nameCell.childNodes[c];
					if (cn.nodeType === 3) raw += cn.nodeValue;
				}
				svcName = (raw || nameCell.textContent || '').trim().split(/\s+/)[0];
			}
			if (!svcName || !CRITICAL_SERVICES[svcName]) continue;
			row.setAttribute('data-nilia-core-svc', svcName);

			if (!nameCell.querySelector('.nilia-core-pill')) {
				var pill = document.createElement('span');
				pill.className = 'nilia-core-pill';
				pill.setAttribute('data-nilia-no-i18n', '1');
				pill.textContent = tr('Core', 'حیاتی');
				pill.setAttribute('data-nilia-tip', tr(
					'Critical system service protected by Lockout Shield',
					'سرویس حیاتی سیستم محافظت‌شده توسط سپر جلوگیری از قفل شدن'
				));
				nameCell.appendChild(pill);
			}
		}
	}

	function detectDangerousStartupAction(btn, row) {
		var txt = (btn.textContent || '').trim();
		var low = txt.toLowerCase();

		/* In LuCI startup.js, clicking the green "Enabled" (.cbi-button-positive) button DISABLES the service */
		if (btn.classList.contains('cbi-button-positive') || low === 'disable' || txt === 'غیرفعال‌سازی') {
			return 'disable';
		}
		if (low === 'stop' || txt === 'توقف') {
			return 'stop';
		}
		/* Positional fallback for Stop button (4th button in actions group) */
		var actBox = btn.closest('.cbi-section-actions > div');
		if (actBox && btn.classList.contains('cbi-button-action')) {
			var btns = actBox.querySelectorAll('button');
			if (btns.length >= 4 && btns[btns.length - 1] === btn) {
				return 'stop';
			}
		}
		return '';
	}

	function bindStartupShieldCapture() {
		if (document._niliaSafeModeCaptureBound) return;
		document._niliaSafeModeCaptureBound = true;

		document.addEventListener('click', function (ev) {
			if (getPage() !== 'admin-system-startup') return;
			var btn = ev.target && ev.target.closest ? ev.target.closest('button, .btn') : null;
			if (!btn) return;
			if (btn._niliaShieldBypass) {
				delete btn._niliaShieldBypass;
				return;
			}
			var row = btn.closest('tr.tr, .tr');
			if (!row) return;
			var svcName = row.getAttribute('data-nilia-core-svc');
			if (!svcName) {
				decorateStartupTable();
				svcName = row.getAttribute('data-nilia-core-svc');
			}
			if (!svcName || !CRITICAL_SERVICES[svcName]) return;

			var actionKind = detectDangerousStartupAction(btn, row);
			if (!actionKind) return;

			ev.preventDefault();
			ev.stopPropagation();
			ev.stopImmediatePropagation();
			openShieldModal(svcName, actionKind, btn);
		}, true);

		document.addEventListener('keydown', function (ev) {
			if (ev.key === 'Escape' && activeModal) {
				closeShieldModal();
			}
		});
	}

	function observeDom() {
		if (shieldObserver || !document.body) return;
		var rafPending = false;
		shieldObserver = new MutationObserver(function (mutations) {
			var needScan = false;
			var needTopbar = false;
			for (var i = 0; i < mutations.length; i++) {
				var m = mutations[i];
				if (m.type === 'attributes' && m.attributeName === 'data-page') {
					needScan = true;
				} else if (m.type === 'childList' && m.addedNodes && m.addedNodes.length) {
					for (var j = 0; j < m.addedNodes.length; j++) {
						var n = m.addedNodes[j];
						if (n.nodeType !== 1) continue;
						if (n.classList && (n.classList.contains('nilia-lang-btn') || n.classList.contains('nilia-theme-btn'))) {
							needTopbar = true;
						}
						if (getPage() === 'admin-system-startup') {
							needScan = true;
						}
					}
				}
			}
			if (!needScan && !needTopbar) return;
			if (!rafPending) {
				rafPending = true;
				requestAnimationFrame(function () {
					rafPending = false;
					if (needTopbar) injectTopbarButton();
					if (needScan) {
						updateHintBar();
						decorateStartupTable();
					}
				});
			}
		});
		shieldObserver.observe(document.body, {
			childList: true,
			subtree: true,
			attributes: true,
			attributeFilter: ['data-page']
		});

		window.addEventListener('pagehide', function () {
			stopTimers();
			if (shieldObserver) {
				shieldObserver.disconnect();
				shieldObserver = null;
			}
		}, { once: true });
	}

	function waitForLuciAndInit() {
		var tries = 0;
		function attempt() {
			if (!isAuthenticatedView()) return;
			injectStyles();
			injectTopbarButton();
			bindStartupShieldCapture();
			decorateStartupTable();
			observeDom();

			if (window.L && typeof window.L.require === 'function') {
				refreshStatus();
				return;
			}
			tries += 1;
			if (tries < 40) {
				setTimeout(attempt, 150);
			}
		}
		attempt();

		var onSpa = function () {
			if (!isAuthenticatedView()) return;
			injectTopbarButton();
			updateHintBar();
			decorateStartupTable();
			setTimeout(function () {
				updateHintBar();
				decorateStartupTable();
			}, 120);
		};
		window.addEventListener('proton-spa-navigated', onSpa);
		window.addEventListener('niliacore-spa-navigated', onSpa);

		/* Catch late-mounted .nilia-lang-btn so ordering next to it is crisp */
		var alignTries = 0;
		var alignTimer = setInterval(function () {
			alignTries += 1;
			injectTopbarButton();
			decorateStartupTable();
			if ((document.querySelector('#menubar-inner .nilia-lang-btn') && topbarBtn) || alignTries > 25) {
				clearInterval(alignTimer);
			}
		}, 180);
	}

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', waitForLuciAndInit, { once: true });
	} else {
		waitForLuciAndInit();
	}
})();
