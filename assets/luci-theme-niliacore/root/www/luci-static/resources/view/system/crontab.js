'use strict';
'require view';
'require dom';
'require fs';
'require ui';

var isReadonlyView = !L.hasViewPermission() || null;

var CRON_FIELD_RE = /^[\d*,\/-]+$/;
var CRON_LINE_RE = /^(\s*)(#\s*)?(\S+)\s+(\S+)\s+(\S+)\s+(\S+)\s+(\S+)\s+(.+)$/;

var KNOWN_TASKS = [
	{
		match: /x28-pw2-watchdog/,
		title: 'PassWall 2 Health Watchdog',
		desc: 'Monitors proxy health, fails over to standby backups or direct WAN if all proxies drop, and auto-recovers.',
		runCmd: '/usr/bin/x28-pw2-watchdog',
		builtin: true
	},
	{
		match: /x28-maint/,
		title: 'RAM & Log Hygiene',
		desc: 'Caps runaway logs, cleans opkg cache, and reclaims kernel memory when available RAM drops low.',
		runCmd: '/usr/bin/x28-maint',
		builtin: true
	},
	{
		match: /x28-backup-rotate/,
		title: 'Weekly Config Backup',
		desc: 'Saves a rotating router configuration backup in /root/backups/ (keeps latest 3 archives).',
		runCmd: '/usr/bin/x28-backup-rotate',
		builtin: true
	},
	{
		match: /\breboot\b/,
		title: 'Scheduled Health Reboot',
		desc: 'Periodic modem reboot with anti-loop uptime guard (safe even without RTC clock sync).',
		builtin: true
	},
	{
		match: /x28-pw2-daily-update/,
		title: 'PassWall 2 GeoIP & Subscriptions',
		desc: 'Refreshes PassWall 2 GeoIP/GeoSite databases and proxy subscriptions automatically.',
		runCmd: '/usr/bin/x28-pw2-daily-update',
		builtin: true
	},
	{
		match: /x28-adblock-update/,
		title: 'Smart AdBlock-Fast Refresh',
		desc: 'Updates ad & tracker blocklists (HaGeZi, PersianBlocker) and syncs PassWall 2 DNS.',
		runCmd: '/usr/bin/x28-adblock-update',
		builtin: true
	},
	{
		match: /x28-quota/,
		title: 'SIM Data Quota Sampling',
		desc: 'Records monthly cellular usage and top LAN device traffic samples.',
		runCmd: '/usr/bin/x28-quota',
		runArgs: ['--sample'],
		link: ['admin', 'status', 'quota'],
		linkLabel: 'SIM Quota',
		builtin: true
	},
	{
		match: /x28-rflog/,
		title: '5G/LTE RF Signal Logger',
		desc: 'Logs cellular RSRP/RSRQ/Band/PCI history for the RF Advisor chart.',
		runCmd: '/usr/bin/x28-rflog',
		runArgs: ['--sample'],
		link: ['admin', 'status', 'rf'],
		linkLabel: 'RF Advisor',
		builtin: true
	},
	{
		match: /x28-tgbot/,
		title: 'Telegram Bot & Instant Alerts',
		desc: 'Polls Telegram commands and forwards SIM OTP SMS & router health alerts.',
		runCmd: '/usr/bin/x28-tgbot',
		runArgs: ['--tick'],
		link: ['admin', 'services', 'telegram'],
		linkLabel: 'Telegram Bot',
		builtin: true
	},
	{
		match: /x28-pw2-bench/,
		title: 'Proxy Stability Auto-Benchmark',
		desc: 'Tests PassWall 2 servers for real-media stability and promotes the lowest-loss primary + backups.',
		runCmd: '/usr/bin/x28-pw2-bench',
		runArgs: ['--auto'],
		link: ['admin', 'services', 'proxy-stability'],
		linkLabel: 'Proxy Stability',
		builtin: true
	},
	{
		match: /x28-ledsched/,
		title: 'LED Night Schedule',
		desc: 'Turns front-panel LEDs and LCD backlight off or on according to your night schedule.',
		link: ['admin', 'system', 'leds'],
		linkLabel: 'LED Settings',
		builtin: true
	},
	{
		match: /etherwake|x28-wol-sched/,
		title: 'Scheduled Wake on LAN',
		desc: 'Sends scheduled Wake on LAN magic packets to LAN devices.',
		link: ['admin', 'services', 'wol'],
		linkLabel: 'Wake on LAN',
		builtin: true
	}
];

function cronSvg(pathD) {
	var ns = 'http://www.w3.org/2000/svg';
	var s = document.createElementNS(ns, 'svg');
	s.setAttribute('viewBox', '0 0 24 24');
	s.setAttribute('width', '15');
	s.setAttribute('height', '15');
	s.setAttribute('fill', 'none');
	s.setAttribute('stroke', 'currentColor');
	s.setAttribute('stroke-width', '2');
	s.setAttribute('stroke-linecap', 'round');
	s.setAttribute('stroke-linejoin', 'round');
	s.setAttribute('aria-hidden', 'true');
	s.innerHTML = pathD;
	return s;
}

var ICON_PLAY   = '<polygon points="6 4 20 12 6 20 6 4"/>';
var ICON_SPIN   = '<path d="M21 12a9 9 0 1 1-6.219-8.56"/>';
var ICON_EDIT   = '<path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>';
var ICON_LINK   = '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>';
var ICON_TRASH  = '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>';

function isCronFields(f1, f2, f3, f4, f5) {
	return CRON_FIELD_RE.test(f1) && CRON_FIELD_RE.test(f2) &&
		CRON_FIELD_RE.test(f3) && CRON_FIELD_RE.test(f4) && CRON_FIELD_RE.test(f5);
}

function pad2(n) {
	var v = parseInt(n, 10);
	return (isNaN(v) ? '00' : (v < 10 ? '0' + v : String(v)));
}

function dowName(d) {
	var names = [_('Sunday'), _('Monday'), _('Tuesday'), _('Wednesday'), _('Thursday'), _('Friday'), _('Saturday')];
	var idx = parseInt(d, 10) % 7;
	return names[idx] || d;
}

function formatCronHuman(expr) {
	var p = String(expr || '').trim().split(/\s+/);
	if (p.length !== 5) return expr;
	var min = p[0], hr = p[1], dom = p[2], mon = p[3], dow = p[4];
	if (min === '*' && hr === '*' && dom === '*' && mon === '*' && dow === '*')
		return _('Every minute');
	var mStep = min.match(/^\*\/(\d+)$/);
	if (mStep && hr === '*' && dom === '*' && mon === '*' && dow === '*')
		return _('Every %s minutes').format(mStep[1]);
	var hStep = hr.match(/^\*\/(\d+)$/);
	if (/^\d+$/.test(min) && hStep && dom === '*' && mon === '*' && dow === '*')
		return _('Every %s hours at :%s').format(hStep[1], pad2(min));
	if (/^\d+$/.test(min) && hr === '*' && dom === '*' && mon === '*' && dow === '*')
		return _('Hourly at :%s').format(pad2(min));
	if (/^\d+$/.test(min) && /^\d+$/.test(hr) && dom === '*' && mon === '*' && dow === '*')
		return _('Daily at %s:%s').format(pad2(hr), pad2(min));
	if (/^\d+$/.test(min) && /^\d+,\d+$/.test(hr) && dom === '*' && mon === '*' && dow === '*') {
		var hrs = hr.split(',');
		return _('Daily at %s:%s & %s:%s').format(pad2(hrs[0]), pad2(min), pad2(hrs[1]), pad2(min));
	}
	if (/^\d+$/.test(min) && /^\d+$/.test(hr) && dom === '*' && mon === '*' && /^\d+$/.test(dow))
		return _('Every %s at %s:%s').format(dowName(dow), pad2(hr), pad2(min));
	return expr;
}

function identifyTask(cmd) {
	for (var i = 0; i < KNOWN_TASKS.length; i++) {
		if (KNOWN_TASKS[i].match.test(cmd)) return KNOWN_TASKS[i];
	}
	return {
		title: _('Custom Task'),
		desc: cmd.length > 90 ? (cmd.slice(0, 87) + '…') : cmd,
		builtin: false
	};
}

function dowNameEn(d) {
	var names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
	var idx = parseInt(d, 10) % 7;
	return names[idx] || d;
}

function formatCronEnglish(expr) {
	var p = String(expr || '').trim().split(/\s+/);
	if (p.length !== 5) return expr;
	var min = p[0], hr = p[1], dom = p[2], mon = p[3], dow = p[4];
	if (min === '*' && hr === '*' && dom === '*' && mon === '*' && dow === '*')
		return 'Every minute';
	var mStep = min.match(/^\*\/(\d+)$/);
	if (mStep && hr === '*' && dom === '*' && mon === '*' && dow === '*')
		return 'Every ' + mStep[1] + ' min';
	var hStep = hr.match(/^\*\/(\d+)$/);
	if (/^\d+$/.test(min) && hStep && dom === '*' && mon === '*' && dow === '*')
		return 'Every ' + hStep[1] + 'h at :' + pad2(min);
	if (/^\d+$/.test(min) && hr === '*' && dom === '*' && mon === '*' && dow === '*')
		return 'Hourly :' + pad2(min);
	if (/^\d+$/.test(min) && /^\d+$/.test(hr) && dom === '*' && mon === '*' && dow === '*')
		return 'Daily ' + pad2(hr) + ':' + pad2(min);
	if (/^\d+$/.test(min) && /^\d+,\d+$/.test(hr) && dom === '*' && mon === '*' && dow === '*') {
		var hrs = hr.split(',');
		return 'Daily ' + pad2(hrs[0]) + ':' + pad2(min) + ' & ' + pad2(hrs[1]) + ':' + pad2(min);
	}
	if (/^\d+$/.test(min) && /^\d+$/.test(hr) && dom === '*' && mon === '*' && /^\d+$/.test(dow))
		return 'Weekly ' + dowNameEn(dow) + ' ' + pad2(hr) + ':' + pad2(min);
	return expr;
}

function isProseComment(line) {
	var t = String(line || '').trim();
	if (!t || t.charAt(0) !== '#') return false;
	var m = line.match(CRON_LINE_RE);
	if (m && isCronFields(m[3], m[4], m[5], m[6], m[7]) && m[8].trim() && m[8].trim().charAt(0) !== '#')
		return false;
	return true;
}

function buildCommentLine(label, expr, desc) {
	var sched = formatCronEnglish(expr);
	var cleanLabel = String(label || '').replace(/[\r\n]+/g, ' ').trim();
	var cleanDesc = String(desc || '').replace(/[\r\n]+/g, ' ').trim();
	if (cleanLabel && cleanDesc && cleanDesc !== cleanLabel) {
		return '# [' + sched + '] ' + cleanLabel + ' — ' + cleanDesc;
	}
	return '# [' + sched + '] ' + (cleanLabel || cleanDesc || 'Scheduled Task');
}

function parseCrontab(raw) {
	var lines = String(raw || '').replace(/\r\n/g, '\n').split('\n');
	var tasks = [];
	for (var i = 0; i < lines.length; i++) {
		var line = lines[i];
		var m = line.match(CRON_LINE_RE);
		if (!m) continue;
		var isComment = !!m[2];
		var f1 = m[3], f2 = m[4], f3 = m[5], f4 = m[6], f5 = m[7], cmd = m[8].trim();
		if (!isCronFields(f1, f2, f3, f4, f5)) continue;
		if (!cmd || cmd.charAt(0) === '#') continue;

		// Collect prose comment lines immediately preceding this cron job
		var cStart = i;
		var commentParts = [];
		while (cStart > 0 && isProseComment(lines[cStart - 1])) {
			cStart--;
			commentParts.unshift(lines[cStart].replace(/^\s*#\s*/, '').trim());
		}
		var rawComment = commentParts.filter(Boolean).join(' ');
		var cleanComment = rawComment.replace(/^\[[^\]]+\]\s*/, '').trim();
		var meta = identifyTask(cmd);
		var customTitle = null;
		var customDesc = null;
		if (!meta.builtin && cleanComment) {
			var splitIdx = cleanComment.indexOf(' — ');
			if (splitIdx !== -1) {
				customTitle = cleanComment.slice(0, splitIdx).trim();
				customDesc = cleanComment.slice(splitIdx + 3).trim();
			} else {
				customTitle = cleanComment;
				customDesc = cmd;
			}
		}
		tasks.push({
			lineIdx: i,
			commentStart: (cStart < i) ? cStart : -1,
			rawComment: rawComment,
			cleanComment: cleanComment,
			customTitle: customTitle,
			customDesc: customDesc,
			enabled: !isComment,
			expr: [f1, f2, f3, f4, f5].join(' '),
			cmd: cmd,
			meta: meta
		});
	}
	return { lines: lines, tasks: tasks };
}

function serializeLines(lines) {
	var out = lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
	return out ? (out + '\n') : '';
}

function ensureCronComments(raw) {
	var parsed = parseCrontab(raw);
	if (!parsed.tasks.length) return raw;
	var lines = parsed.lines.slice();
	// Walk backwards so inserting comment lines does not shift earlier indices
	for (var i = parsed.tasks.length - 1; i >= 0; i--) {
		var t = parsed.tasks[i];
		if (t.commentStart >= 0) continue;
		var cLine = t.meta.builtin
			? buildCommentLine(t.meta.title, t.expr, t.meta.desc)
			: buildCommentLine('Custom Task', t.expr, t.cmd);
		lines.splice(t.lineIdx, 0, '', cLine);
	}
	return serializeLines(lines);
}

return view.extend({
	_mode: 'visual',
	_rawText: '',
	_busy: false,

	_toast: function(msg, type, ms) {
		var n = ui.addNotification(null, E('p', msg), type || 'info');
		if (n && ms !== 0) {
			window.setTimeout(function() {
				if (n && n.parentNode) n.parentNode.removeChild(n);
			}, ms || 4000);
		}
		return n;
	},

	load: function() {
		return L.resolveDefault(fs.read('/etc/crontabs/root'), '');
	},

	_saveRaw: function(text, quietMsg) {
		var clean = String(text || '').trim().replace(/\r\n/g, '\n');
		var finalVal = clean ? (clean + '\n') : '';
		return fs.write('/etc/crontabs/root', finalVal).then(L.bind(function() {
			this._rawText = finalVal;
			if (this._textarea) this._textarea.value = finalVal;
			this._renderVisual();
			this._toast(quietMsg || _('Scheduled tasks saved and cron reloaded.'), 'info', 4000);
			return fs.exec('/etc/init.d/cron', ['reload']);
		}, this)).catch(L.bind(function(e) {
			this._toast(_('Unable to save contents: %s').format(e.message || e), 'danger', 5500);
		}, this));
	},

	_toggleTask: function(task, nextEnabled) {
		var parsed = parseCrontab(this._rawText);
		var line = parsed.lines[task.lineIdx];
		if (line == null) return;
		var stripped = line.replace(/^\s*#\s*/, '');
		parsed.lines[task.lineIdx] = nextEnabled ? stripped : ('# ' + stripped);
		this._saveRaw(serializeLines(parsed.lines),
			nextEnabled ? _('Task enabled.') : _('Task disabled.'));
	},

	_deleteTask: function(task) {
		var parsed = parseCrontab(this._rawText);
		var start = (task.commentStart >= 0) ? task.commentStart : task.lineIdx;
		var count = task.lineIdx - start + 1;
		parsed.lines.splice(start, count);
		this._saveRaw(serializeLines(parsed.lines), _('Scheduled task removed.'));
	},

	_runTaskNow: function(btn, cmdPath, cmdArgs, title) {
		if (this._busy) return;
		this._busy = true;
		btn.disabled = true;
		btn.classList.add('is-running');
		dom.content(btn, cronSvg(ICON_SPIN));
		fs.exec(cmdPath, Array.isArray(cmdArgs) ? cmdArgs : []).then(L.bind(function(r) {
			this._busy = false;
			btn.disabled = false;
			btn.classList.remove('is-running');
			dom.content(btn, cronSvg(ICON_PLAY));
			if (r && r.code === 0) {
				this._toast(_('%s completed successfully.').format(_(title)), 'info', 4500);
			} else {
				this._toast(_('%s finished with exit code %d.').format(_(title), (r && r.code) || 1), 'warning', 5000);
			}
		}, this)).catch(L.bind(function(err) {
			this._busy = false;
			btn.disabled = false;
			btn.classList.remove('is-running');
			dom.content(btn, cronSvg(ICON_PLAY));
			this._toast(_('Run failed: %s').format(err.message || err), 'danger', 5500);
		}, this));
	},

	_openTaskModal: function(existingTask) {
		var isEdit = !!existingTask;
		var initExpr = isEdit ? existingTask.expr : '0 4 * * *';
		var initCmd = isEdit ? existingTask.cmd : '';
		var initParts = initExpr.split(/\s+/);

		var initPreset = 'custom';
		var initEveryMin = '5';
		var initHour = '04';
		var initMin = '00';
		var initDow = '0';

		if (initExpr === '* * * * *') {
			initPreset = 'every_min'; initEveryMin = '1';
		} else if (/^\*\/(\d+) \* \* \* \*$/.test(initExpr)) {
			initPreset = 'every_min'; initEveryMin = initParts[0].slice(2);
		} else if (/^\d+ \* \* \* \*$/.test(initExpr)) {
			initPreset = 'hourly'; initMin = pad2(initParts[0]);
		} else if (/^\d+ \d+ \* \* \*$/.test(initExpr)) {
			initPreset = 'daily'; initMin = pad2(initParts[0]); initHour = pad2(initParts[1]);
		} else if (/^\d+ \d+ \* \* \d+$/.test(initExpr)) {
			initPreset = 'weekly'; initMin = pad2(initParts[0]); initHour = pad2(initParts[1]); initDow = initParts[4];
		}

		var presetSel = E('select', { class: 'cbi-input-select nilia-suite-wide' }, [
			E('option', { value: 'every_min', selected: initPreset === 'every_min' ? 'selected' : null }, _('Every N minutes')),
			E('option', { value: 'hourly', selected: initPreset === 'hourly' ? 'selected' : null }, _('Hourly')),
			E('option', { value: 'daily', selected: initPreset === 'daily' ? 'selected' : null }, _('Daily at specific time')),
			E('option', { value: 'weekly', selected: initPreset === 'weekly' ? 'selected' : null }, _('Weekly on specific day & time')),
			E('option', { value: 'custom', selected: initPreset === 'custom' ? 'selected' : null }, _('Custom cron expression'))
		]);

		var everyMinIn = E('select', { class: 'cbi-input-select' }, ['1', '2', '5', '10', '15', '30'].map(function(v) {
			return E('option', { value: v, selected: initEveryMin === v ? 'selected' : null }, v === '1' ? _('Every 1 minute') : _('Every %s minutes').format(v));
		}));

		var timeIn = E('input', {
			type: 'time', class: 'cbi-input-text', dir: 'ltr', style: 'max-width:150px;',
			value: initHour + ':' + initMin
		});

		var hourlyMinIn = E('input', {
			type: 'number', min: '0', max: '59', class: 'cbi-input-text nilia-suite-num',
			value: String(parseInt(initMin, 10) || 0)
		});

		var dowSel = E('select', { class: 'cbi-input-select' }, [
			['0', _('Sunday')], ['1', _('Monday')], ['2', _('Tuesday')],
			['3', _('Wednesday')], ['4', _('Thursday')], ['5', _('Friday')], ['6', _('Saturday')]
		].map(function(d) {
			return E('option', { value: d[0], selected: initDow === d[0] ? 'selected' : null }, d[1]);
		}));

		var customIn = E('input', {
			type: 'text', class: 'cbi-input-text nilia-suite-wide', dir: 'ltr',
			style: 'text-align:left;font-family:var(--nilia-font-mono);',
			value: initExpr, placeholder: '30 3 * * 0'
		});

		var cmdIn = E('input', {
			type: 'text', class: 'cbi-input-text nilia-suite-wide', dir: 'ltr',
			style: 'text-align:left;font-family:var(--nilia-font-mono);',
			value: initCmd, placeholder: '/usr/bin/my-script >/dev/null 2>&1'
		});

		var initDesc = isEdit
			? (existingTask.cleanComment || (existingTask.meta.builtin ? (existingTask.meta.title + ' — ' + existingTask.meta.desc) : ''))
			: '';
		var descIn = E('input', {
			type: 'text', class: 'cbi-input-text nilia-suite-wide',
			value: initDesc,
			placeholder: _('Short description saved as # comment above this cron line')
		});

		var previewEl = E('div', { class: 'nilia-pw2b-stat-sub', style: 'margin-top:4px;' }, '');

		var rowEveryMin = E('label', { class: 'nilia-suite-field' }, [E('span', {}, _('Interval')), everyMinIn]);
		var rowHourly = E('label', { class: 'nilia-suite-field' }, [E('span', {}, _('Minute of Hour (0–59)')), hourlyMinIn]);
		var rowDow = E('label', { class: 'nilia-suite-field' }, [E('span', {}, _('Day of Week')), dowSel]);
		var rowTime = E('label', { class: 'nilia-suite-field' }, [E('span', {}, _('Time (24-hour)')), timeIn]);
		var rowCustom = E('label', { class: 'nilia-suite-field' }, [E('span', {}, _('Cron Expression (min hr dom mon dow)')), customIn]);

		function computeExpr() {
			var p = presetSel.value;
			if (p === 'every_min') {
				return everyMinIn.value === '1' ? '* * * * *' : ('*/' + everyMinIn.value + ' * * * *');
			}
			if (p === 'hourly') {
				var hm = Math.max(0, Math.min(59, parseInt(hourlyMinIn.value, 10) || 0));
				return hm + ' * * * *';
			}
			if (p === 'daily' || p === 'weekly') {
				var tp = (timeIn.value || '04:00').split(':');
				var hh = parseInt(tp[0], 10) || 0;
				var mm = parseInt(tp[1], 10) || 0;
				return mm + ' ' + hh + ' * * ' + (p === 'weekly' ? dowSel.value : '*');
			}
			return customIn.value.trim();
		}

		function syncRows() {
			var p = presetSel.value;
			rowEveryMin.style.display = (p === 'every_min') ? '' : 'none';
			rowHourly.style.display = (p === 'hourly') ? '' : 'none';
			rowDow.style.display = (p === 'weekly') ? '' : 'none';
			rowTime.style.display = (p === 'daily' || p === 'weekly') ? '' : 'none';
			rowCustom.style.display = (p === 'custom') ? '' : 'none';
			var ex = computeExpr();
			if (p !== 'custom') customIn.value = ex;
			previewEl.textContent = _('Schedule preview:') + ' ' + formatCronHuman(ex) + ' (' + ex + ')';
		}

		presetSel.addEventListener('change', syncRows);
		everyMinIn.addEventListener('change', syncRows);
		hourlyMinIn.addEventListener('input', syncRows);
		dowSel.addEventListener('change', syncRows);
		timeIn.addEventListener('input', syncRows);
		customIn.addEventListener('input', syncRows);
		syncRows();

		ui.showModal(isEdit ? _('Edit Scheduled Task') : _('Add Scheduled Task'), [
			E('div', { style: 'display:flex;flex-direction:column;gap:12px;margin-bottom:14px;' }, [
				E('label', { class: 'nilia-suite-field' }, [E('span', {}, _('Task Description (Crontab Comment)')), descIn]),
				E('label', { class: 'nilia-suite-field' }, [E('span', {}, _('Schedule Preset')), presetSel]),
				rowEveryMin, rowHourly, rowDow, rowTime, rowCustom,
				E('label', { class: 'nilia-suite-field' }, [E('span', {}, _('Command')), cmdIn]),
				previewEl
			]),
			E('div', { class: 'right' }, [
				E('button', { type: 'button', class: 'btn cbi-button cbi-button-neutral', click: ui.hideModal }, _('Cancel')),
				E('button', {
					type: 'button',
					class: 'btn cbi-button cbi-button-positive important',
					click: L.bind(function() {
						var expr = computeExpr();
						var parts = expr.split(/\s+/);
						var cmd = cmdIn.value.trim();
						if (parts.length !== 5 || !isCronFields(parts[0], parts[1], parts[2], parts[3], parts[4])) {
							this._toast(_('Invalid cron schedule (must have 5 valid fields).'), 'danger', 4500);
							return;
						}
						if (!cmd) {
							this._toast(_('Command cannot be empty.'), 'danger', 4500);
							return;
						}
						var parsed = parseCrontab(this._rawText);
						var meta = identifyTask(cmd);
						var descVal = descIn.value.trim();
						var commentLine = descVal
							? buildCommentLine(descVal, expr, '')
							: buildCommentLine(meta.builtin ? meta.title : 'Custom Task', expr, meta.builtin ? meta.desc : '');
						var cronLine = expr + ' ' + cmd;
						if (isEdit) {
							var finalCron = existingTask.enabled ? cronLine : ('# ' + cronLine);
							if (existingTask.commentStart >= 0) {
								var delCount = existingTask.lineIdx - existingTask.commentStart + 1;
								parsed.lines.splice(existingTask.commentStart, delCount, commentLine, finalCron);
							} else {
								parsed.lines.splice(existingTask.lineIdx, 1, '', commentLine, finalCron);
							}
						} else {
							parsed.lines.push('', commentLine, cronLine);
						}
						ui.hideModal();
						this._saveRaw(serializeLines(parsed.lines),
							isEdit ? _('Scheduled task updated.') : _('New scheduled task added.'));
					}, this)
				}, isEdit ? _('Save Changes') : _('Add Task'))
			])
		]);
	},

	_renderVisual: function() {
		if (!this._visualBox) return;
		var parsed = parseCrontab(this._rawText);
		var tasks = parsed.tasks;
		if (!tasks.length) {
			dom.content(this._visualBox, E('div', { class: 'cbi-section nilia-pw2b-card' },
				E('div', { class: 'nilia-pw2b-stat-sub', style: 'text-align:center;padding:18px 0;' },
					_('No scheduled tasks defined yet. Click Add Task to create one.'))));
			return;
		}
		var rows = tasks.map(L.bind(function(task) {
			var m = task.meta;
			var toggle = E('input', {
				type: 'checkbox',
				checked: task.enabled ? 'checked' : null,
				disabled: isReadonlyView,
				change: L.bind(function(ev) {
					this._toggleTask(task, ev.target.checked);
				}, this)
			});
			var actions = [];
			if (m.runCmd && !isReadonlyView) {
				var runBtn = E('button', {
					type: 'button',
					class: 'btn cbi-button cbi-button-neutral nilia-cron-icon-btn',
					title: _('Run Now'),
					'aria-label': _('Run Now')
				}, cronSvg(ICON_PLAY));
				runBtn.addEventListener('click', L.bind(this._runTaskNow, this, runBtn, m.runCmd, m.runArgs || [], m.title));
				actions.push(runBtn);
			}
			if (m.link) {
				var linkTitle = _(m.linkLabel);
				actions.push(E('a', {
					class: 'btn cbi-button cbi-button-neutral nilia-cron-icon-btn',
					href: L.url.apply(L, m.link),
					title: linkTitle,
					'aria-label': linkTitle
				}, cronSvg(ICON_LINK)));
			}
			if (!isReadonlyView) {
				actions.push(E('button', {
					type: 'button',
					class: 'btn cbi-button cbi-button-neutral nilia-cron-icon-btn',
					title: _('Edit'),
					'aria-label': _('Edit'),
					click: L.bind(this._openTaskModal, this, task)
				}, cronSvg(ICON_EDIT)));
				if (!m.builtin) {
					actions.push(E('button', {
						type: 'button',
						class: 'btn cbi-button cbi-button-negative nilia-cron-icon-btn is-danger',
						title: _('Delete'),
						'aria-label': _('Delete'),
						click: L.bind(this._deleteTask, this, task)
					}, cronSvg(ICON_TRASH)));
				}
			}
			var displayTitle = m.builtin ? _(m.title) : (task.customTitle || _(m.title));
			var displayDesc = m.builtin
				? (task.cleanComment && task.cleanComment.indexOf(m.title) === -1 && /[\u0600-\u06FF]/.test(task.cleanComment) ? task.cleanComment : _(m.desc))
				: (task.customDesc || _(m.desc));
			return E('tr', { class: 'tr', style: task.enabled ? '' : 'opacity:0.72;' }, [
				E('td', { class: 'td', style: 'width:64px;' }, E('label', { class: 'nilia-pw2b-autolabel', style: 'margin:0;' }, [toggle])),
				E('td', { class: 'td' }, [
					E('div', { style: 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;' }, [
						E('strong', {}, displayTitle),
						E('span', { class: 'nilia-pw2b-badge ' + (task.enabled ? 'nilia-pw2b-ok' : 'nilia-pw2b-neutral') },
							task.enabled ? _('Enabled') : _('Disabled'))
					]),
					E('div', { class: 'nilia-pw2b-stat-sub', style: 'margin-top:3px;' }, displayDesc),
					E('code', {
						dir: 'ltr',
						style: 'display:inline-block;margin-top:4px;font-size:11.5px;unicode-bidi:isolate;opacity:0.82;word-break:break-all;'
					}, task.cmd)
				]),
				E('td', { class: 'td', style: 'white-space:nowrap;' }, [
					E('div', { style: 'font-weight:600;' }, formatCronHuman(task.expr)),
					E('code', { dir: 'ltr', style: 'font-size:11.5px;unicode-bidi:isolate;opacity:0.75;' }, task.expr)
				]),
				E('td', { class: 'td' }, E('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;align-items:center;' }, actions))
			]);
		}, this));

		dom.content(this._visualBox, E('div', { class: 'cbi-section nilia-pw2b-table-wrap' }, [
			E('table', { class: 'table nilia-pw2b-table' }, [
				E('thead', {}, E('tr', { class: 'tr table-titles' }, [
					E('th', { class: 'th' }, _('Active')),
					E('th', { class: 'th' }, _('Task')),
					E('th', { class: 'th' }, _('Schedule')),
					E('th', { class: 'th' }, _('Actions'))
				])),
				E('tbody', {}, rows)
			])
		]));
	},

	_setMode: function(mode) {
		this._mode = mode;
		if (this._tabVisual) this._tabVisual.className = (mode === 'visual') ? 'cbi-tab' : 'cbi-tab-disabled';
		if (this._tabRaw) this._tabRaw.className = (mode === 'raw') ? 'cbi-tab' : 'cbi-tab-disabled';
		if (this._visualWrap) this._visualWrap.style.display = (mode === 'visual') ? '' : 'none';
		if (this._rawWrap) this._rawWrap.style.display = (mode === 'raw') ? '' : 'none';
		if (mode === 'raw' && this._textarea) {
			this._rawText = ensureCronComments(this._rawText);
			this._textarea.value = this._rawText;
		} else if (mode === 'visual' && this._textarea) {
			this._rawText = this._textarea.value;
			this._renderVisual();
		}
	},

	handleSave: function() {
		var val = (this._mode === 'raw' && this._textarea) ? this._textarea.value : this._rawText;
		return this._saveRaw(ensureCronComments(val));
	},

	render: function(crontab) {
		this._rawText = ensureCronComments(crontab != null ? String(crontab) : '');

		this._tabVisual = E('li', { class: 'cbi-tab' },
			E('a', { href: '#', click: L.bind(function(ev) { ev.preventDefault(); this._setMode('visual'); }, this) }, _('Simple Manager')));
		this._tabRaw = E('li', { class: 'cbi-tab-disabled' },
			E('a', { href: '#', click: L.bind(function(ev) { ev.preventDefault(); this._setMode('raw'); }, this) }, _('Raw Crontab (Advanced)')));

		this._visualBox = E('div', {});
		this._visualWrap = E('div', {}, [
			E('div', { class: 'nilia-pw2b-topbar', style: 'margin-bottom:12px;' }, [
				E('span', { class: 'nilia-pw2b-stat-sub' }, _('Toggle any background task on or off, edit schedules with simple presets, or run maintenance jobs immediately.')),
				!isReadonlyView ? E('button', {
					type: 'button',
					class: 'btn cbi-button cbi-button-positive important nilia-pw2b-btn',
					click: L.bind(this._openTaskModal, this, null)
				}, _('Add Task')) : ''
			]),
			this._visualBox
		]);

		this._textarea = E('textarea', {
			style: 'width:100%;font-family:var(--nilia-font-mono);',
			rows: 22,
			dir: 'ltr',
			disabled: isReadonlyView
		}, [this._rawText]);

		this._rawWrap = E('div', { style: 'display:none;' }, [
			E('div', { class: 'cbi-section nilia-pw2b-card' }, [
				E('p', { class: 'nilia-pw2b-stat-sub', style: 'margin-bottom:10px;' },
					_('Direct editor for /etc/crontabs/root (format: minute hour day month weekday command).')),
				this._textarea
			])
		]);

		this._renderVisual();

		return E('div', { class: 'cbi-map nilia-pw2b-page' }, [
			E('h2', {}, _('Scheduled Tasks')),
			E('div', { class: 'cbi-map-descr' }, _('Manage automated router maintenance, backups, updates, and custom cron jobs.')),
			E('ul', { class: 'cbi-tabmenu' }, [this._tabVisual, this._tabRaw]),
			this._visualWrap,
			this._rawWrap
		]);
	},

	handleSaveApply: null,
	handleReset: null
});
