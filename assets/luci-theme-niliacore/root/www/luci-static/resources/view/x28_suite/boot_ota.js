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

	_toast: function(title, message, kind, timeoutMs) {
		var alert = E('div', {
			class: 'alert-message ' + (kind || 'info'),
			'data-proton-managed': 'true',
			'data-proton-timeout': String(timeoutMs || 5000)
		}, [
			E('h4', {}, title),
			E('p', {}, message)
		]);
		document.body.appendChild(alert);
	},

	_extractError: function(r, parsedStdout, fallback) {
		if (parsedStdout && parsedStdout.error)
			return String(parsedStdout.error);
		var rawErr = (r && r.stderr) ? String(r.stderr).trim() : '';
		if (rawErr) {
			try {
				var parsedErr = JSON.parse(rawErr);
				if (parsedErr && parsedErr.error)
					return String(parsedErr.error);
			} catch (e) {}
			return rawErr;
		}
		return fallback;
	},

	_renderInline: function(text, inBold) {
		var nodes = [];
		var re = inBold
			? /(`[^`]+`|https?:\/\/[^\s)]+)/g
			: /(\*\*[^*]+\*\*|`[^`]+`|https?:\/\/[^\s)]+)/g;
		var last = 0, m;
		while ((m = re.exec(text)) !== null) {
			if (m.index > last)
				nodes.push(text.slice(last, m.index));
			var tok = m[0];
			if (!inBold && tok.indexOf('**') === 0) {
				nodes.push(E('strong', {}, this._renderInline(tok.slice(2, -2), true)));
			} else if (tok.charAt(0) === '`') {
				nodes.push(E('code', {}, tok.slice(1, -1)));
			} else {
				nodes.push(E('a', { href: tok, target: '_blank', rel: 'noopener noreferrer' }, tok));
			}
			last = re.lastIndex;
		}
		if (last < text.length)
			nodes.push(text.slice(last));
		return nodes;
	},

	_renderNotes: function(raw, ver, releaseUrl) {
		if (!this._notesWrap) return;
		var text = (raw || '').trim();
		if (!text) {
			this._notesWrap.style.display = 'none';
			dom.content(this._notesWrap, []);
			return;
		}
		this._notesWrap.style.display = '';
		var bodyChildren = [];
		var lines = text.split(/\r?\n/);
		var ul = null;
		var flushUl = function() {
			if (ul) {
				bodyChildren.push(ul);
				ul = null;
			}
		};
		for (var i = 0; i < lines.length; i++) {
			var line = lines[i].trim();
			if (!line) {
				flushUl();
				continue;
			}
			if (/^#{1,4}\s+/.test(line)) {
				flushUl();
				bodyChildren.push(E('h4', { class: 'nilia-ota-notes-h' }, line.replace(/^#{1,4}\s+/, '')));
			} else if (/^[-*]\s+/.test(line)) {
				if (!ul) ul = E('ul', { class: 'nilia-ota-notes-ul' });
				ul.appendChild(E('li', {}, this._renderInline(line.replace(/^[-*]\s+/, ''))));
			} else {
				flushUl();
				bodyChildren.push(E('p', { class: 'nilia-ota-notes-p' }, this._renderInline(line)));
			}
		}
		flushUl();

		var headRight = releaseUrl
			? E('a', {
				class: 'nilia-ota-notes-link',
				href: releaseUrl,
				target: '_blank',
				rel: 'noopener noreferrer'
			}, _('View on GitHub'))
			: E('span', {});

		var faCount = (text.match(/[\u0600-\u06FF]/g) || []).length;
		var isEnBody = faCount < 25;
		dom.content(this._notesWrap, [
			E('div', { class: 'nilia-ota-notes-head' }, [
				E('span', { class: 'nilia-ota-notes-title' },
					ver ? _('Release Notes — v%s').format(ver) : _('Release Notes')),
				headRight
			]),
			E('div', {
				class: 'nilia-ota-notes-body',
				dir: isEnBody ? 'ltr' : null,
				'data-nilia-no-i18n': isEnBody ? '1' : null,
				style: isEnBody ? 'text-align:left' : null
			}, bodyChildren)
		]);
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
		this._lastOta = o;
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
		this._renderNotes(o.notes || '', o.latest || '', o.release_url || '');
		if (this._applyBtn) {
			var canInstall = !this._busy && !!o.newer;
			this._applyBtn.disabled = !canInstall;
			if (!this._busy) {
				this._applyBtn.textContent = o.newer
					? _('Install v%s').format(o.latest)
					: (o.latest ? _('Up to Date') : _('Install Update'));
				this._applyBtn.className = o.newer
					? 'btn cbi-button cbi-button-positive important nilia-pw2b-btn'
					: 'btn cbi-button cbi-button-neutral nilia-pw2b-btn';
			}
		}
		if (this._rbBtn) this._rbBtn.disabled = this._busy || !o.has_rollback;
	},

	_handleCheck: function() {
		if (this._busy) return;
		this._busy = true;
		this._chkBtn.disabled = true;
		this._chkBtn.textContent = _('Checking GitHub…');
		if (this._applyBtn) this._applyBtn.disabled = true;
		fs.exec('/usr/bin/x28-ota', ['--check']).then(L.bind(function(r) {
			this._busy = false;
			this._chkBtn.disabled = false;
			this._chkBtn.textContent = _('Check GitHub Releases');
			var o = {};
			try { o = JSON.parse(r.stdout || '{}'); } catch (e) {}
			this._syncOta(o);
			if (o.error) {
				this._toast(_('Release Check'), o.error, 'warning', 6000);
			} else if (o.newer) {
				this._toast(_('Update Available'), _('NiliaCore Suite v%s is ready to install.').format(o.latest), 'info', 6000);
			} else if (o.latest) {
				this._toast(_('Up to Date'), _('You are running the latest NiliaCore Suite v%s.').format(o.current || o.latest), 'info', 4500);
			}
		}, this)).catch(L.bind(function(err) {
			this._busy = false;
			this._chkBtn.disabled = false;
			this._chkBtn.textContent = _('Check GitHub Releases');
			this._syncOta(this._lastOta);
			this._toast(_('Check Failed'), String(err.message || err), 'danger', 6000);
		}, this));
	},

	_handleApplyOta: function() {
		if (this._busy) return;
		this._busy = true;
		this._applyBtn.disabled = true;
		this._chkBtn.disabled = true;
		this._rbBtn.disabled = true;
		this._applyBtn.textContent = _('Installing & Verifying SHA-256…');
		fs.exec('/usr/bin/x28-ota', ['--apply']).then(L.bind(function(r) {
			this._busy = false;
			this._chkBtn.disabled = false;
			var d = {};
			try { d = JSON.parse(r.stdout || '{}'); } catch (e) {}
			if (r.code === 0 && d.ok) {
				this._toast(_('OTA Installed'), _('Updated to v%s! Reloading LuCI…').format(d.installed || ''), 'info', 5000);
				window.setTimeout(function() { window.location.reload(); }, 1500);
			} else {
				this._syncOta(this._lastOta);
				this._toast(_('OTA Update Failed'), this._extractError(r, d, _('Update failed.')), 'danger', 7000);
			}
		}, this)).catch(L.bind(function(err) {
			this._busy = false;
			this._chkBtn.disabled = false;
			this._syncOta(this._lastOta);
			this._toast(_('OTA Update Failed'), String(err.message || err), 'danger', 7000);
		}, this));
	},

	_handleRollback: function() {
		if (this._busy) return;
		this._busy = true;
		this._rbBtn.disabled = true;
		this._rbBtn.textContent = _('Rolling back…');
		fs.exec('/usr/bin/x28-ota', ['--rollback']).then(L.bind(function(r) {
			this._busy = false;
			this._rbBtn.textContent = _('Rollback Previous');
			var d = {};
			try { d = JSON.parse((r && r.stdout) || '{}'); } catch (e) {}
			if (r.code === 0) {
				this._toast(_('Rollback Restored'), _('Previous suite snapshot restored. Reloading LuCI…'), 'info', 5000);
				window.setTimeout(function() { window.location.reload(); }, 1500);
			} else {
				this._syncOta(this._lastOta);
				this._toast(_('Rollback Failed'), this._extractError(r, d, _('No rollback snapshot available.')), 'danger', 6000);
			}
		}, this)).catch(L.bind(function(err) {
			this._busy = false;
			this._rbBtn.textContent = _('Rollback Previous');
			this._syncOta(this._lastOta);
			this._toast(_('Rollback Failed'), String(err.message || err), 'danger', 6000);
		}, this));
	},

	_triggerDownload: function(blob, filename) {
		var url = URL.createObjectURL(blob);
		var a = document.createElement('a');
		a.href = url;
		a.download = filename;
		document.body.appendChild(a);
		a.click();
		document.body.removeChild(a);
		window.setTimeout(function() { URL.revokeObjectURL(url); }, 1500);
	},

	_handleDownloadMisc: function() {
		if (this._busy) return;
		this._busy = true;
		if (this._miscBtn) {
			this._miscBtn.disabled = true;
			this._miscBtn.textContent = _('Reading & Verifying…');
		}
		fs.exec('/usr/bin/x28-bootguard', ['--download-misc']).then(L.bind(function(r) {
			var d = {};
			try { d = JSON.parse((r && r.stdout) || '{}'); } catch (e) {}
			if (r.code !== 0 || !d.ok || !d.gzip_b64) {
				this._busy = false;
				if (this._miscBtn) {
					this._miscBtn.disabled = false;
					this._miscBtn.textContent = _('Download misc Backup');
				}
				this._toast(_('Download Failed'), this._extractError(r, d, _('Failed to read misc partition.')), 'danger', 6000);
				return;
			}
			var binStr = atob(d.gzip_b64);
			var gzBytes = new Uint8Array(binStr.length);
			for (var i = 0; i < binStr.length; i++) gzBytes[i] = binStr.charCodeAt(i);
			var fname = d.filename || 'x28-misc.bin';
			var done = L.bind(function(blob, outName) {
				this._triggerDownload(blob, outName);
				this._busy = false;
				if (this._miscBtn) {
					this._miscBtn.disabled = false;
					this._miscBtn.textContent = _('Download misc Backup');
				}
				var kb = Math.round((blob.size || d.raw_bytes || 0) / 1024);
				this._toast(_('misc Backup Downloaded'),
					_('Saved %s (%d KB, SHA-256: %s…) to your device. Zero router flash used.').format(
						outName, kb, (d.sha256 || '').slice(0, 12)),
					'info', 6000);
			}, this);

			if (typeof DecompressionStream === 'function') {
				new Response(new Blob([gzBytes]).stream().pipeThrough(new DecompressionStream('gzip'))).blob()
					.then(function(rawBlob) { done(rawBlob, fname); })
					.catch(function() { done(new Blob([gzBytes], { type: 'application/gzip' }), fname + '.gz'); });
			} else {
				done(new Blob([gzBytes], { type: 'application/gzip' }), fname + '.gz');
			}
		}, this)).catch(L.bind(function(err) {
			this._busy = false;
			if (this._miscBtn) {
				this._miscBtn.disabled = false;
				this._miscBtn.textContent = _('Download misc Backup');
			}
			this._toast(_('Download Failed'), String(err.message || err), 'danger', 6000);
		}, this));
	},

	render: function(data) {
		var bg = (data && data.bg) || {};
		var ota = (data && data.ota) || {};

		this._curVer = E('strong', {}, '—');
		this._latVer = E('span', { class: 'nilia-pw2b-badge nilia-pw2b-neutral' }, '—');
		this._otaMeta = E('span', { class: 'nilia-pw2b-stat-sub' }, '');
		this._notesWrap = E('div', { class: 'nilia-ota-notes', style: 'display:none' }, []);
		this._bgMeta = E('span', { class: 'nilia-pw2b-stat-sub' },
			_('OS Image: %s · x28-bootok: %s · misc: %s (read-only)').format(
				bg.os_release || 'OpenWrt 23.05.5',
				bg.bootok_enabled ? _('Enabled') : _('Disabled'),
				bg.misc_dev || '/dev/mtd3'));

		this._miscBtn = E('button', {
			type: 'button',
			class: 'btn cbi-button cbi-button-neutral nilia-pw2b-btn',
			click: L.bind(this._handleDownloadMisc, this)
		}, _('Download misc Backup'));

		this._chkBtn = E('button', {
			type: 'button',
			class: 'btn cbi-button cbi-button-action nilia-pw2b-btn',
			click: L.bind(this._handleCheck, this)
		}, _('Check GitHub Releases'));

		this._applyBtn = E('button', {
			type: 'button',
			class: 'btn cbi-button cbi-button-neutral nilia-pw2b-btn',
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
							this._bgMeta
						])
					]),
					E('div', { class: 'nilia-pw2b-controls' }, [this._miscBtn])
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
							target: '_blank', rel: 'noopener noreferrer'
						}, _('GitHub Repo'))
					])
				]),
				this._notesWrap
			])
		]);

		this._syncOta(ota);
		return viewNode;
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
