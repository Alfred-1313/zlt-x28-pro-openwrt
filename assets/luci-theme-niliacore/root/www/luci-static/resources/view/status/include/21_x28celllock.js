'use strict';
'require baseclass';
'require fs';
'require ui';

return baseclass.extend({
	title: _('Cell Lock Active'),

	load: function() {
		return L.resolveDefault(fs.exec('/usr/bin/x28-rflog', ['--status']), null).then(function(res) {
			try { return JSON.parse((res && res.stdout) || '{}'); } catch (e) { return null; }
		});
	},

	render: function(d) {
		if (!d || !d.current) return null;
		var cur = d.current;
		var activeLock = (cur.lock && cur.lock !== 'off') ? cur.lock : (d.uci_lock || '');
		if (!activeLock || activeLock === 'off') return null;

		var wrap = E('div', { class: 'nilia-celllock-ov' }, [
			E('div', { class: 'nilia-celllock-ov-info' }, [
				E('span', { class: 'nilia-pw2b-badge nilia-pw2b-accent nilia-cl-mono' }, activeLock),
				E('span', { class: 'nilia-celllock-ov-meta' }, [
					cur.band ? ('Band ' + cur.band + ' · ') : '',
					cur.rsrp != null ? (cur.rsrp + ' dBm') : '',
					cur.rsrq != null ? (' · ' + cur.rsrq + ' dB') : ''
				])
			]),
			E('div', { class: 'nilia-rf-cell-acts' }, [
				E('a', {
					class: 'btn cbi-button cbi-button-neutral nilia-rf-act-btn',
					href: L.url('admin', 'status', 'rf')
				}, _('RF Advisor')),
				E('button', {
					type: 'button',
					class: 'btn cbi-button cbi-button-action nilia-rf-act-btn',
					click: function(ev) {
						var btn = ev.currentTarget;
						btn.disabled = true;
						btn.textContent = _('Unlocking…');
						fs.exec('/usr/bin/x28-rflog', ['--unlock']).then(function() {
							var sec = wrap.closest('.cbi-section');
							if (sec && sec.parentNode) sec.parentNode.removeChild(sec);
							var n = ui.addNotification(_('Cell Lock Removed'), E('p', _('Modem unlocked and returned to automatic cell selection.')), 'info');
							if (n) window.setTimeout(function() { if (n.parentNode) n.parentNode.removeChild(n); }, 4500);
						}).catch(function(err) {
							btn.disabled = false;
							btn.textContent = _('Unlock');
							ui.addNotification(_('Unlock Failed'), E('p', String(err.message || err)), 'danger');
						});
					}
				}, _('Unlock'))
			])
		]);

		return wrap;
	}
});
