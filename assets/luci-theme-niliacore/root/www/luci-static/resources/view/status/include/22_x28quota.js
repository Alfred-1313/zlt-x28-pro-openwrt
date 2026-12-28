'use strict';
'require baseclass';
'require fs';

function fmtBytes(b) {
	b = Number(b || 0);
	if (b >= 1073741824) return (b / 1073741824).toFixed(2) + ' GB';
	if (b >= 1048576) return (b / 1048576).toFixed(1) + ' MB';
	if (b >= 1024) return (b / 1024).toFixed(0) + ' KB';
	return b + ' B';
}

return baseclass.extend({
	title: _('SIM Data Quota'),

	load: function() {
		return L.resolveDefault(fs.exec('/usr/bin/x28-quota', ['--status']), null).then(function(res) {
			try { return JSON.parse((res && res.stdout) || '{}'); } catch (e) { return null; }
		});
	},

	render: function(q) {
		if (!q || !q.enabled || !q.show_overview) return null;
		var capGb = Number(q.cap_gb || 0);
		var isUnlim = !(capGb > 0);
		var pct = isUnlim ? 0 : Math.min(100, Math.max(0, Number(q.used_pct || 0)));
		var tone = isUnlim ? 'ok' : ((q.level === 'crit') ? 'bad' : ((q.level === 'warn') ? 'warn' : 'ok'));
		var talkers = Array.isArray(q.talkers) ? q.talkers.slice(0, 3) : [];

		var rows = [
			E('div', { class: 'nilia-qov-head' }, [
				E('div', { class: 'nilia-qov-nums' }, [
					E('strong', { class: 'nilia-qov-big' }, isUnlim
						? '%s GB'.format(Number(q.used_gb || 0).toFixed(2))
						: '%s / %d GB'.format(Number(q.used_gb || 0).toFixed(2), capGb)),
					E('span', { class: 'nilia-pw2b-badge nilia-pw2b-' + (isUnlim ? 'neutral' : tone) }, isUnlim ? _('Unlimited') : (pct.toFixed(1) + '%'))
				]),
				E('div', { class: 'nilia-qov-meta' },
					_('DL %s GB · UL %s GB · Resets %s (%d d left)').format(
						Number(q.rx_gb || 0).toFixed(2),
						Number(q.tx_gb || 0).toFixed(2),
						q.next_reset || '-',
						q.days_left || 0
					))
			]),
			E('div', { class: 'nilia-pw2b-prog-track nilia-qov-track' }, [
				E('div', {
					class: 'nilia-qov-fill is-' + tone,
					style: 'transform:scaleX(' + (pct / 100) + ')'
				})
			])
		];

		if (talkers.length) {
			rows.push(E('div', { class: 'nilia-qov-talkers' }, [
				E('span', { class: 'nilia-qov-talk-lbl' }, _('Top Devices:')),
				E('div', { class: 'nilia-qov-chips' }, talkers.map(function(t) {
					return E('span', { class: 'nilia-qov-chip', title: t.mac + ' (' + t.ip + ')' }, [
						E('strong', {}, t.host || t.ip),
						' · ',
						fmtBytes(t.total_bytes)
					]);
				}))
			]));
		}

		return E('div', { class: 'nilia-qov-wrap' }, rows);
	}
});
