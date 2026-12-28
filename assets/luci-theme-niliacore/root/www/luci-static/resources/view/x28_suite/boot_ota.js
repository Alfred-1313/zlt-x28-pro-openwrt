'use strict';
'require view';
'require dom';
'require fs';
'require ui';

return view.extend({
	_busy: false,

	load: function() {
		return Promise.all([
			L.resolveDefault(fs.exec('/usr/bin/x28-bootguard', ['--status']), null),
			L.resolveDefault(fs.exec('/usr/bin/x28-ota', ['--status']), null)
		]).then(function(res) {
			var bg = {}, ota = {};
			try { bg = JSON.parse((res[0] && res[0].stdout) || '{}'); } catch (e) {}
			try { ota = JSON.parse((res[1] && res[1].stdout) || '{}'); } catch (e) {}
			return { bg: bg, ota: ota };
		});
	},

	_slotCard: function(label, s) {
		s = s || {};
		var active = !!s.active;
		var ok = s.valid && s.tries === 0;
		return E('div', { class: 'nilia-slot-card' + (active ? ' is-active' : '') }, [
			E('div', { class: 'nilia-slot-head' }, [
				E('strong', {}, label),
				E('span', { class: 'nilia-pw2b-badge nilia-pw2b-' + (active ? 'accent' : 'neutral') },
					active ? _('Active Running') : _('Standby Slot'))
			]),
			E('div', { class: 'nilia-slot-rows' }, [
				E('div', {}, [E('span', { class: 'nilia-pw2b-muted' }, _('MTD Partition: ')), E('code', {}, s.mtd || '—')]),
				E('div', {}, [E('span', { class: 'nilia-pw2b-muted' }, _('Boot Priority: ')), E('strong', {}, s.valid ? String(s.priority) : '—')]),
				E('div', {}, [
					E('span', { class: 'nilia-pw2b-muted' }, _('Boot Tries: ')),
					E('span', { class: 'nilia-pw2b-badge nilia-pw2b-' + (ok ? 'ok' : 'warn') },
						s.valid ? (s.tries === 0 ? _('0 (Confirmed)') : String(s.tries)) : '—')
				]),
				E('div', {}, [E('span', { class: 'nilia-pw2b-muted' }, _('Success Flag: ')), E('strong', {}, s.valid ? String(s.success) : '—')])
			])
		]);
	},

	_syncOta: function(o) {
		o = o || {};
		if (this._curVer) this._curVer.textContent = 'v' + (o.current || '1.0.0');
		if (this._latVer) {
			if (o.latest) {
				this._latVer.textContent = 'v' + o.latest + (o.newer ? ' (' + _('Update Available') + ')' : ' (' + _('Up to Date') + ')');
				this._latVer.className = 'nilia-pw2b-badge nilia-pw2b-' + (o.newer ? 'accent' : 'ok');
			} else {
				this._latVer.textContent = o.error ? _('Not Checked / No Release') : _('Click Check Now');
				this._latVer.className = 'nilia-pw2b-badge nilia-pw2b-neutral';
			}
		}
		if (this._otaMeta) {
			this._otaMeta.textContent = o.error
				? o.error
				: (o.checked_at ? _('Last checked: %s').format(o.checked_at) : _('GitHub repository: %s').format(o.repo || 'ParhamGhafouri/zlt-x28-pro-openwrt'));
		}
		if (this._notesPre) {
			this._notesPre.style.display = o.notes ? '' : 'none';
			this._notesPre.textContent = o.notes || '';
		}
		if (this._applyBtn) this._applyBtn.disabled = this._busy || !o.newer;
		if (this._rbBtn) this._rbBtn.disabled = this._busy || !o.has_rollback;
	},

	_handleCheck: function() {
		if (this._busy) return;
		this._busy = true;
		this._chkBtn.disabled = true;
		this._chkBtn.textContent = _('Checking GitHub…');
		fs.exec('/usr/bin/x28-ota', ['--check']).then(L.bind(function(r) {
			this._busy = false;
			this._chkBtn.disabled = false;
			this._chkBtn.textContent = _('Check GitHub Releases');
			var o = {};
			try { o = JSON.parse(r.stdout || '{}'); } catch (e) {}
			this._syncOta(o);
		}, this)).catch(L.bind(function(err) {
			this._busy = false;
			this._chkBtn.disabled = false;
			this._chkBtn.textContent = _('Check GitHub Releases');
			ui.addNotification(null, E('p', _('Check failed: %s').format(err.message || err)), 'danger');
		}, this));
	},

	_handleApplyOta: function() {
		if (this._busy) return;
		this._busy = true;
		this._applyBtn.disabled = true;
		this._applyBtn.textContent = _('Installing & Verifying SHA-256…');
		fs.exec('/usr/bin/x28-ota', ['--apply']).then(L.bind(function(r) {
			this._busy = false;
			this._applyBtn.textContent = _('Install Update');
			var d = {};
			try { d = JSON.parse(r.stdout || '{}'); } catch (e) {}
			if (r.code === 0 && d.ok) {
				ui.addNotification(null, E('p', _('Updated to v%s! Reloading LuCI…').format(d.installed || '')), 'info');
				window.setTimeout(function() { window.location.reload(); }, 1500);
			} else {
				ui.addNotification(null, E('p', r.stderr || d.error || _('OTA update failed.')), 'danger');
			}
		}, this)).catch(L.bind(function(err) {
			this._busy = false;
			this._applyBtn.textContent = _('Install Update');
			ui.addNotification(null, E('p', _('OTA failed: %s').format(err.message || err)), 'danger');
		}, this));
	},

	_handleRollback: function() {
		if (this._busy) return;
		this._busy = true;
		fs.exec('/usr/bin/x28-ota', ['--rollback']).then(L.bind(function(r) {
			this._busy = false;
			if (r.code === 0) {
				ui.addNotification(null, E('p', _('Rollback restored! Reloading LuCI…')), 'info');
				window.setTimeout(function() { window.location.reload(); }, 1500);
			} else {
				ui.addNotification(null, E('p', r.stderr || _('Rollback failed.')), 'danger');
			}
		}, this));
	},

	_handleBackupMisc: function() {
		if (this._busy) return;
		this._busy = true;
		fs.exec('/usr/bin/x28-bootguard', ['--backup-misc']).then(L.bind(function(r) {
			this._busy = false;
			var d = {};
			try { d = JSON.parse(r.stdout || '{}'); } catch (e) {}
			if (r.code === 0 && d.ok) {
				ui.addNotification(null, E('p', _('Verified misc partition snapshot saved: %s').format(d.file || '')), 'info');
			} else {
				ui.addNotification(null, E('p', r.stderr || d.error || _('Backup failed.')), 'danger');
			}
		}, this));
	},

	render: function(data) {
		var bg = (data && data.bg) || {};
		var ota = (data && data.ota) || {};

		this._curVer = E('strong', {}, '—');
		this._latVer = E('span', { class: 'nilia-pw2b-badge nilia-pw2b-neutral' }, '—');
		this._otaMeta = E('span', { class: 'nilia-pw2b-stat-sub' }, '');
		this._notesPre = E('pre', { class: 'nilia-diag-pre', style: 'display:none;margin-top:12px' }, '');

		this._chkBtn = E('button', {
			type: 'button',
			class: 'btn cbi-button cbi-button-action nilia-pw2b-btn',
			click: L.bind(this._handleCheck, this)
		}, _('Check GitHub Releases'));

		this._applyBtn = E('button', {
			type: 'button',
			class: 'btn cbi-button cbi-button-positive important nilia-pw2b-btn',
			disabled: 'disabled',
			click: L.bind(this._handleApplyOta, this)
		}, _('Install Update'));

		this._rbBtn = E('button', {
			type: 'button',
			class: 'btn cbi-button cbi-button-neutral nilia-pw2b-btn',
			disabled: 'disabled',
			click: L.bind(this._handleRollback, this)
		}, _('Rollback Previous'));

		var viewNode = E('div', { class: 'cbi-map nilia-pw2b-page' }, [
			E('h2', {}, _('Boot Slot Health & GitHub OTA Updater')),
			E('div', { class: 'cbi-map-descr' },
				_('Inspects MT6890 dual-slot A/B boot health (read-only), saves verified misc partition snapshots, and delivers SHA-256 verified 1-click NiliaCore Suite updates from GitHub.')),

			E('h3', { class: 'nilia-suite-subhead' }, _('Dual-Slot A/B Boot Guard')),
			E('div', { class: 'cbi-section nilia-pw2b-card' }, [
				E('div', { class: 'nilia-pw2b-topbar' }, [
					E('div', { class: 'nilia-pw2b-stat' }, [
						E('span', { class: 'nilia-pw2b-stat-lbl' }, _('Boot Integrity Status')),
						E('div', { class: 'nilia-qov-nums' }, [
							E('span', { class: 'nilia-pw2b-badge nilia-pw2b-' + (bg.healthy ? 'ok' : 'warn') },
								bg.healthy ? _('Healthy · Slot %s Confirmed').format(bg.active_slot || '?') : _('Check Boot Tries / Guard')),
							E('span', { class: 'nilia-pw2b-stat-sub' },
								_('OS Image: %s · x28-bootok: %s · misc snapshots: %d').format(
									bg.os_release || 'OpenWrt 23.05.5',
									bg.bootok_enabled ? _('Enabled') : _('Disabled'),
									bg.misc_backups || 0))
						])
					]),
					E('div', { class: 'nilia-pw2b-controls' }, [
						E('button', {
							type: 'button',
							class: 'btn cbi-button cbi-button-neutral nilia-pw2b-btn',
							click: L.bind(this._handleBackupMisc, this)
						}, _('Backup misc Partition'))
					])
				]),
				E('div', { class: 'nilia-slots-grid' }, [
					this._slotCard(_('Slot A'), bg.slot_a),
					this._slotCard(_('Slot B'), bg.slot_b)
				])
			]),

			E('h3', { class: 'nilia-suite-subhead' }, _('NiliaCore X28 Pro Suite — GitHub OTA')),
			E('div', { class: 'cbi-section nilia-pw2b-card' }, [
				E('div', { class: 'nilia-pw2b-topbar' }, [
					E('div', { class: 'nilia-pw2b-stat' }, [
						E('span', { class: 'nilia-pw2b-stat-lbl' }, _('Installed Suite Version')),
						E('div', { class: 'nilia-qov-nums' }, [this._curVer, this._latVer]),
						this._otaMeta
					]),
					E('div', { class: 'nilia-pw2b-controls' }, [
						this._chkBtn,
						this._applyBtn,
						this._rbBtn,
						E('a', {
							class: 'btn cbi-button cbi-button-neutral nilia-pw2b-btn',
							href: ota.repo_url || 'https://github.com/ParhamGhafouri/zlt-x28-pro-openwrt',
							target: '_blank', rel: 'noreferrer'
						}, _('GitHub Repo'))
					])
				]),
				this._notesPre
			])
		]);

		this._syncOta(ota);
		return viewNode;
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
