'use strict';
'require view';
'require dom';
'require fs';
'require ui';
'require poll';

return view.extend({
	_state: null,
	_pollTimer: null,
	_refreshTimer: null,
	_pollBusy: false,
	_busyAction: false,
	_userPickedGroup: false,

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

	_parseJson: function(raw) {
		if (!raw) return null;
		try {
			return JSON.parse(raw);
		} catch (e) {
			return null;
		}
	},

	_extractError: function(res, parsed, fallback) {
		if (parsed && parsed.error)
			return String(parsed.error);
		var rawErr = (res && res.stderr) ? String(res.stderr).trim() : '';
		if (rawErr) {
			var errObj = this._parseJson(rawErr);
			if (errObj && errObj.error)
				return String(errObj.error);
			return rawErr;
		}
		return fallback;
	},

	_scheduleRefresh: function(delayMs) {
		if (this._refreshTimer) {
			window.clearTimeout(this._refreshTimer);
			this._refreshTimer = null;
		}
		var self = this;
		this._refreshTimer = window.setTimeout(function() {
			self._refreshTimer = null;
			if (!document.body.contains(self._tbody) || self._busyAction) return;
			self._fetchStatus().then(function(data) {
				if (document.body.contains(self._tbody)) self._syncView(data);
			}).catch(function() {});
		}, delayMs || 2000);
	},

	_startLivePoll: function() {
		if (this._pollTimer) return;
		var self = this;
		this._pollTimer = window.setInterval(function() {
			if (self._pollBusy || self._busyAction) return;
			if (!document.body.contains(self._tbody)) {
				self._stopLivePoll();
				return;
			}
			self._pollBusy = true;
			self._fetchStatus().then(function(data) {
				self._pollBusy = false;
				self._syncView(data);
			}).catch(function() {
				self._pollBusy = false;
			});
		}, 2000);
	},

	_stopLivePoll: function() {
		if (this._pollTimer) {
			window.clearInterval(this._pollTimer);
			this._pollTimer = null;
		}
		this._pollBusy = false;
	},

	load: function() {
		return this._fetchStatus();
	},

	_fetchStatus: function() {
		return fs.exec('/usr/bin/x28-pw2-bench', ['--status']).then(function(res) {
			try {
				return JSON.parse((res && res.stdout) || '{}');
			} catch (e) {
				return { state: 'idle', results: [], node_count: 0, groups: [] };
			}
		}).catch(function() {
			return { state: 'idle', results: [], node_count: 0, groups: [] };
		});
	},

	_badge: function(text, tone) {
		return E('span', { class: 'nilia-pw2b-badge nilia-pw2b-' + tone }, text);
	},

	_renderPlatformCell: function(ok, sent, mode, targetKey) {
		if (mode === 'light') return E('span', { class: 'nilia-pw2b-muted' }, '—');
		if ((mode === 'instagram' && targetKey === 'yt') || (mode === 'youtube' && targetKey === 'ig')) {
			return E('span', { class: 'nilia-pw2b-muted' }, '—');
		}
		if (!sent) return E('span', { class: 'nilia-pw2b-muted' }, '…');
		if (ok === sent) return this._badge(_('OK (%d/%d)').format(ok, sent), 'ok');
		if (ok > 0) return this._badge(_('%d/%d').format(ok, sent), 'warn');
		return this._badge(_('Fail (0/%d)').format(sent), 'bad');
	},

	_renderLossBadge: function(r) {
		if (!r.sent) return this._badge(_('Waiting…'), 'neutral');
		var pct = Number(r.loss_pct || 0);
		var label = (pct === 0 ? '0%' : pct.toFixed(1) + '%') + ' (' + r.ok + '/' + r.sent + ')';
		if (pct === 0 && r.ok > 0) return this._badge(label, 'ok');
		if (pct <= 25 && r.ok > 0) return this._badge(label, 'warn');
		return this._badge(label, 'bad');
	},

	_rebuildGroupOptions: function(st) {
		if (!this._groupSel) return;
		var groups = Array.isArray(st.groups) ? st.groups : [];
		var total = Number(st.total_nodes != null ? st.total_nodes : (st.node_count || 0));
		var prevVal = this._userPickedGroup
			? this._groupSel.value
			: (st.state === 'running' && st.group != null
				? (st.group || '__all__')
				: ((st.auto && st.auto.group) ? st.auto.group : (st.group || '__all__')));

		var sig = total + '|' + groups.map(function(g) { return g.id + ':' + g.count; }).join(',');
		if (this._groupSig !== sig) {
			this._groupSig = sig;
			while (this._groupSel.firstChild) this._groupSel.removeChild(this._groupSel.firstChild);
			this._groupSel.appendChild(E('option', { value: '__all__' },
				_('All Subscriptions (%d)').format(total)));
			groups.forEach(L.bind(function(g) {
				this._groupSel.appendChild(E('option', { value: g.id },
					_('%s (%d)').format(g.label || g.id, g.count || 0)));
			}, this));
		}

		var exists = false;
		for (var i = 0; i < this._groupSel.options.length; i++) {
			if (this._groupSel.options[i].value === prevVal) { exists = true; break; }
		}
		this._groupSel.value = exists ? prevVal : '__all__';
	},

	_updateNodesCountLabel: function(st) {
		if (!this._nodesCountEl) return;
		var total = Number(st.total_nodes != null ? st.total_nodes : (st.node_count || 0));
		var selVal = this._groupSel ? this._groupSel.value : '__all__';
		if (selVal && selVal !== '__all__') {
			var groups = Array.isArray(st.groups) ? st.groups : [];
			var found = null;
			for (var i = 0; i < groups.length; i++) {
				if (groups[i].id === selVal) { found = groups[i]; break; }
			}
			var cnt = found ? (found.count || 0) : 0;
			var lbl = found ? (found.label || found.id) : selVal;
			this._nodesCountEl.textContent = _('%d servers in "%s" (%d total)').format(cnt, lbl, total);
		} else {
			this._nodesCountEl.textContent = _('%d proxy servers detected').format(total);
		}
	},

	_syncView: function(data) {
		this._state = data || { state: 'idle', results: [], groups: [] };
		var st = this._state;
		var running = (st.state === 'running');
		var results = Array.isArray(st.results) ? st.results : [];
		var workingCount = results.filter(function(r) { return (r.ok || 0) > 0; }).length;

		this._rebuildGroupOptions(st);

		if (this._activeEl) {
			var activeTxt = st.active_remarks || _('Direct (No Proxy)');
			if (st.active_default && st.active_default !== '_direct' && st.balancer_count > 1) {
				activeTxt += ' · ' + _('Sticky Primary (%d failover backups)').format(Math.max(0, st.balancer_count - 1));
			}
			this._activeEl.textContent = activeTxt;
		}
		this._updateNodesCountLabel(st);
		if (this._groupSel) this._groupSel.disabled = running || this._busyAction;
		if (this._durSel) this._durSel.disabled = running;
		if (this._modeSel) this._modeSel.disabled = running;

		if (this._startBtn) {
			this._startBtn.textContent = running ? _('Stop Test') : _('Start Test');
			this._startBtn.className = running
				? 'btn cbi-button cbi-button-remove nilia-pw2b-btn'
				: 'btn cbi-button cbi-button-positive important nilia-pw2b-btn';
			this._startBtn.disabled = this._busyAction;
		}
		if (this._topBtn) {
			var topN = (st.auto && st.auto.top_n) ? st.auto.top_n : 3;
			this._topBtn.textContent = _('Pin #1 + %d Failover').format(Math.max(0, topN - 1));
			this._topBtn.disabled = running || this._busyAction || workingCount === 0;
		}
		if (this._autoCheck && st.auto) {
			this._autoCheck.checked = !!st.auto.enabled;
			this._autoCheck.disabled = this._busyAction;
		}
		if (this._topNSel && st.auto) {
			this._topNSel.value = String(st.auto.top_n || 3);
			this._topNSel.disabled = this._busyAction;
		}
		if (this._autoMeta && st.auto) {
			var grpScope = st.auto.group
				? (st.auto.group === '__manual__' ? _('Manual') : st.auto.group)
				: _('All Subscriptions');
			this._autoMeta.textContent = st.auto.enabled
				? (st.auto.last_run
					? _('Scope: %s · Sticky mode (keeps IP unless >10%% loss or offline) · Last auto-run: %s').format(grpScope, st.auto.last_run)
					: _('Scope: %s · Sticky mode: stays on 1 IP (no Google/IG country-hopping); only switches if >10%% loss or offline').format(grpScope))
				: _('Disabled (manual tests only — saves cellular data on metered SIMs)');
		}

		if (this._progWrap) {
			var grpTag = st.group ? (' · ' + (st.group === '__manual__' ? _('Manual') : st.group)) : '';
			if (running) {
				var dur = Math.max(1, Number(st.duration || 60));
				var elap = Math.min(dur, Number(st.elapsed || 0));
				var pct = Math.max(4, Math.round((elap / dur) * 100));
				this._progWrap.style.display = 'flex';
				this._progFill.style.transform = 'scaleX(' + (pct / 100) + ')';
				this._progSpinner.style.display = '';
				this._progMsg.textContent = (st.node_count > 0)
					? _('Live: Testing %d servers%s in parallel · %ds / %ds · %d samples · Ranking live by lowest packet loss…')
						.format(st.node_count, grpTag, elap, dur, st.samples_per_node || 0)
					: _('Starting isolated Xray benchmark%s (%ds)…').format(grpTag, dur);
			} else if (st.state === 'error' && st.error) {
				this._progWrap.style.display = 'flex';
				this._progFill.style.transform = 'scaleX(0)';
				this._progSpinner.style.display = 'none';
				this._progMsg.textContent = st.error;
			} else if (st.state === 'done' && results.length > 0) {
				this._progWrap.style.display = 'flex';
				this._progFill.style.transform = 'scaleX(1)';
				this._progSpinner.style.display = 'none';
				this._progMsg.textContent = _('Completed %ds test (%s%s) · %d/%d servers reachable · Last updated %s')
					.format(st.duration || 0, st.mode || 'media', grpTag, workingCount, results.length, st.updated_at || '');
			} else {
				this._progSpinner.style.display = 'none';
				this._progWrap.style.display = 'none';
			}
		}

		if (this._tbody) {
			while (this._tbody.firstChild) this._tbody.removeChild(this._tbody.firstChild);
			if (!results.length) {
				this._tbody.appendChild(E('tr', { class: 'tr placeholder' }, [
					E('td', { class: 'td', colspan: '9' },
						running
							? _('Starting isolated Xray probe instance and collecting first samples…')
							: _('No benchmark results yet. Pick a subscription, duration, and target above, then click Start Test.')
					)
				]));
			} else {
				results.forEach(L.bind(function(r) {
					var badges = [];
					if (r.is_active) badges.push(this._badge(_('Primary'), 'accent'));
					else if (r.in_balancer) badges.push(this._badge(_('Backup #%d').format(r.backup_pos || 2), 'neutral'));

					var actionBtn = E('button', {
						type: 'button',
						class: r.is_active
							? 'btn cbi-button cbi-button-neutral nilia-pw2b-use'
							: 'btn cbi-button cbi-button-action nilia-pw2b-use',
						disabled: (running || this._busyAction || r.is_active) ? 'disabled' : null,
						click: L.bind(this._handleApplySingle, this, r)
					}, r.is_active ? _('Selected') : _('Use'));
					if (!(running || this._busyAction || r.is_active)) actionBtn.disabled = false;

					var nameCell = E('div', { class: 'nilia-pw2b-name' }, [
						E('span', { class: 'nilia-pw2b-title' }, r.remarks || r.id),
						E('span', { class: 'nilia-pw2b-meta' }, [
							(r.group ? r.group + ' · ' : '') + String(r.protocol || '').toUpperCase()
						].concat(badges))
					]);

					this._tbody.appendChild(E('tr', { class: 'tr' }, [
						E('td', { class: 'td nilia-pw2b-num' }, String(r.rank || '')),
						E('td', { class: 'td' }, nameCell),
						E('td', { class: 'td' }, this._renderLossBadge(r)),
						E('td', { class: 'td' }, this._renderPlatformCell(r.ig_ok, r.ig_sent, st.mode, 'ig')),
						E('td', { class: 'td' }, this._renderPlatformCell(r.yt_ok, r.yt_sent, st.mode, 'yt')),
						E('td', { class: 'td nilia-pw2b-num' }, r.ok > 0 ? (r.avg_ms + ' ms') : '—'),
						E('td', { class: 'td nilia-pw2b-num' }, r.ok > 1 ? (r.jitter_ms + ' ms') : '—'),
						E('td', { class: 'td nilia-pw2b-num' }, r.avg_mbps > 0 ? (r.avg_mbps.toFixed(2) + ' Mbps') : '—'),
						E('td', { class: 'td nilia-pw2b-act-col' }, actionBtn)
					]));
				}, this));
			}
		}

		if (running) {
			this._startLivePoll();
		} else {
			this._stopLivePoll();
		}
	},

	_handleGroupChange: function() {
		this._userPickedGroup = true;
		if (this._state) this._updateNodesCountLabel(this._state);
		this._handleSaveAuto(true);
	},

	_handleStartStop: function() {
		if (this._busyAction) return;
		var running = this._state && this._state.state === 'running';
		var grp = this._groupSel ? String(this._groupSel.value || '__all__') : '__all__';
		var dur = Number(this._durSel ? this._durSel.value : 60) || 60;
		var mode = this._modeSel ? this._modeSel.value : 'media';
		this._busyAction = true;

		if (!running) {
			// Immediately show live starting feedback so user never sees a blank screen
			var optimistic = Object.assign({}, this._state || {}, {
				state: 'running',
				elapsed: 0,
				duration: dur,
				mode: mode,
				group: (grp === '__all__') ? '' : grp,
				node_count: 0,
				samples_per_node: 0,
				results: []
			});
			this._syncView(optimistic);
		} else {
			this._syncView(this._state);
		}

		var prom = running
			? fs.exec('/usr/bin/x28-pw2-bench', ['--stop'])
			: fs.exec('/usr/bin/x28-pw2-bench', ['--start', String(dur), mode, grp]);

		prom.then(L.bind(function(res) {
			if (res && res.code !== 0)
				throw new Error(this._extractError(res, this._parseJson(res.stdout), _('Action failed')));
			this._toast(
				_('Proxy Stability'),
				running
					? _('Stability benchmark stopped.')
					: _('Stability benchmark started.'),
				'info',
				5000
			);
			return new Promise(function(resolve) { window.setTimeout(resolve, running ? 400 : 1200); });
		}, this)).then(L.bind(this._fetchStatus, this)).then(L.bind(function(data) {
			this._busyAction = false;
			this._syncView(data);
		}, this)).catch(L.bind(function(err) {
			this._busyAction = false;
			this._toast(_('Proxy Stability'), _('Proxy stability action failed: %s').format(err.message || err), 'danger', 5000);
			this._fetchStatus().then(L.bind(this._syncView, this));
		}, this));
	},

	_handleApplySingle: function(node) {
		if (this._busyAction) return;
		this._busyAction = true;
		this._syncView(this._state);

		fs.exec('/usr/bin/x28-pw2-bench', ['--apply-single', node.id]).then(L.bind(function(res) {
			var parsed = this._parseJson(res && res.stdout);
			if (!res || res.code !== 0 || (parsed && parsed.ok === false))
				throw new Error(this._extractError(res, parsed, _('Switch failed')));
			this._toast(
				_('Proxy Pinned'),
				_('Proxy Pinned — PassWall 2 is applying the new route in the background.'),
				'info',
				5000
			);
			return this._fetchStatus();
		}, this)).then(L.bind(function(data) {
			this._busyAction = false;
			this._syncView(data);
			this._scheduleRefresh(2000);
		}, this)).catch(L.bind(function(err) {
			this._busyAction = false;
			this._toast(_('Proxy Stability'), _('Failed to switch proxy: %s').format(err.message || err), 'danger', 5000);
			this._syncView(this._state);
		}, this));
	},

	_handleApplyTop: function() {
		if (this._busyAction) return;
		var topN = this._topNSel ? String(this._topNSel.value || '3') : '3';
		this._busyAction = true;
		this._syncView(this._state);

		fs.exec('/usr/bin/x28-pw2-bench', ['--apply-top', topN]).then(L.bind(function(res) {
			var parsed = this._parseJson(res && res.stdout);
			if (!res || res.code !== 0 || (parsed && parsed.ok === false))
				throw new Error(this._extractError(res, parsed, _('Failover update failed')));
			this._toast(
				_('Proxy Pinned'),
				_('Proxy Pinned — PassWall 2 is applying the new route in the background.'),
				'info',
				5000
			);
			return this._fetchStatus();
		}, this)).then(L.bind(function(data) {
			this._busyAction = false;
			this._syncView(data);
			this._scheduleRefresh(2000);
		}, this)).catch(L.bind(function(err) {
			this._busyAction = false;
			this._toast(_('Proxy Stability'), _('Failed to activate Auto Best Proxy: %s').format(err.message || err), 'danger', 5000);
			this._syncView(this._state);
		}, this));
	},

	_handleSaveAuto: function(silent) {
		if (this._busyAction) return;
		var en = (this._autoCheck && this._autoCheck.checked) ? '1' : '0';
		var dur = this._durSel ? String(this._durSel.value || '60') : '60';
		var mode = this._modeSel ? String(this._modeSel.value || 'media') : 'media';
		var topN = this._topNSel ? String(this._topNSel.value || '3') : '3';
		var grp = this._groupSel ? String(this._groupSel.value || '__all__') : '__all__';
		this._busyAction = true;
		this._syncView(this._state);

		fs.exec('/usr/bin/x28-pw2-bench', ['--set-auto', en, dur, mode, topN, grp]).then(L.bind(function(res) {
			if (!res || res.code !== 0)
				throw new Error(this._extractError(res, this._parseJson(res && res.stdout), _('Save failed')));
			if (silent !== true) {
				var grpLabel = (grp === '__all__') ? _('All Subscriptions') : (grp === '__manual__' ? _('Manual') : grp);
				this._toast(
					_('Auto-Benchmark Schedule'),
					en === '1'
						? _('Daily auto-benchmark enabled (%s · Top %s · %ss %s after 5:00 AM subscription update).').format(grpLabel, topN, dur, mode)
						: _('Daily auto-benchmark disabled (manual mode).'),
					'info',
					5000
				);
			}
			var parsed = this._parseJson(res.stdout);
			return parsed || this._fetchStatus();
		}, this)).then(L.bind(function(data) {
			this._busyAction = false;
			this._syncView(data);
		}, this)).catch(L.bind(function(err) {
			this._busyAction = false;
			this._toast(_('Auto-Benchmark Schedule'), _('Failed to save schedule: %s').format(err.message || err), 'danger', 5000);
			this._syncView(this._state);
		}, this));
	},

	render: function(initialData) {
		this._activeEl = E('strong', { class: 'nilia-pw2b-stat-val' }, '—');
		this._nodesCountEl = E('span', { class: 'nilia-pw2b-stat-sub' }, '');

		this._groupSel = E('select', {
			id: 'pw2b_group',
			name: 'pw2b_group',
			class: 'cbi-input-select nilia-pw2b-sel',
			'aria-label': _('Subscription group'),
			change: L.bind(this._handleGroupChange, this)
		}, [
			E('option', { value: '__all__' }, _('All Subscriptions'))
		]);
		this._durSel = E('select', { id: 'pw2b_duration', name: 'pw2b_duration', class: 'cbi-input-select nilia-pw2b-sel', 'aria-label': _('Test duration') }, [
			E('option', { value: '30' }, _('30 seconds (Quick)')),
			E('option', { value: '60', selected: 'selected' }, _('60 seconds (Standard)')),
			E('option', { value: '120' }, _('120 seconds (Deep · 2 min)'))
		]);
		this._modeSel = E('select', { id: 'pw2b_mode', name: 'pw2b_mode', class: 'cbi-input-select nilia-pw2b-sel', 'aria-label': _('Test target') }, [
			E('option', { value: 'media', selected: 'selected' }, _('Instagram Reels + YouTube (Real Media)')),
			E('option', { value: 'instagram' }, _('Instagram Reels Only (Real Media)')),
			E('option', { value: 'youtube' }, _('YouTube Public Media Only')),
			E('option', { value: 'light' }, _('Light Ping (Low Data)'))
		]);
		this._startBtn = E('button', {
			type: 'button',
			class: 'btn cbi-button cbi-button-positive important nilia-pw2b-btn',
			click: L.bind(this._handleStartStop, this)
		}, _('Start Test'));
		this._topBtn = E('button', {
			type: 'button',
			class: 'btn cbi-button cbi-button-add nilia-pw2b-btn',
			title: _('Pin the #1 lowest-loss server as your Sticky Primary and queue the rest as silent failover backups (only switches if primary dies)'),
			click: L.bind(this._handleApplyTop, this)
		}, _('Pin #1 + 2 Failover'));

		this._autoCheck = E('input', {
			id: 'pw2b_auto_enabled',
			name: 'pw2b_auto_enabled',
			type: 'checkbox',
			change: L.bind(this._handleSaveAuto, this, false)
		});
		this._topNSel = E('select', {
			id: 'pw2b_top_n',
			name: 'pw2b_top_n',
			class: 'cbi-input-select nilia-pw2b-sel-sm',
			'aria-label': _('Auto Best pool size'),
			change: L.bind(this._handleSaveAuto, this, false)
		}, [
			E('option', { value: '1' }, _('Top 1 server')),
			E('option', { value: '3', selected: 'selected' }, _('Top 3 servers')),
			E('option', { value: '5' }, _('Top 5 servers'))
		]);
		this._autoMeta = E('span', { class: 'nilia-pw2b-auto-meta' }, '');

		this._progFill = E('div', { class: 'nilia-pw2b-prog-fill' });
		this._progSpinner = E('span', { class: 'nilia-rf-spinner-sm', 'aria-hidden': 'true', style: 'display:none' });
		this._progMsg = E('span', {}, '');
		this._progText = E('div', { class: 'nilia-pw2b-prog-text' }, [this._progSpinner, this._progMsg]);
		this._progWrap = E('div', { class: 'nilia-pw2b-prog', style: 'display:none' }, [
			this._progText,
			E('div', { class: 'nilia-pw2b-prog-track' }, this._progFill)
		]);

		this._tbody = E('tbody', {});
		var table = E('table', { class: 'table nilia-pw2b-table' }, [
			E('thead', {}, E('tr', { class: 'tr table-titles' }, [
				E('th', { class: 'th nilia-pw2b-num' }, '#'),
				E('th', { class: 'th' }, _('Server')),
				E('th', { class: 'th' }, _('Packet Loss')),
				E('th', { class: 'th' }, _('Instagram')),
				E('th', { class: 'th' }, _('YouTube')),
				E('th', { class: 'th nilia-pw2b-num' }, _('Avg RTT')),
				E('th', { class: 'th nilia-pw2b-num' }, _('Jitter')),
				E('th', { class: 'th nilia-pw2b-num' }, _('Speed')),
				E('th', { class: 'th nilia-pw2b-act-col' }, _('Action'))
			])),
			this._tbody
		]);

		var viewNode = E('div', { class: 'cbi-map nilia-pw2b-page' }, [
			E('h2', { name: 'content' }, _('Proxy Stability & Long-Term Media Test')),
			E('div', { class: 'cbi-map-descr' },
				_('Runs a parallel long-term stability benchmark against real public Instagram Reels and YouTube endpoints through an isolated Xray instance without interrupting active connections. Results are sorted strictly by lowest packet loss first. Uses Sticky Primary + Failover-Only mode (stays pinned on 1 IP/country so Google and Instagram never flag country-hopping; only switches to a backup if your primary goes down). Standalone module — preserved across PassWall 2 updates.')
			),
			E('div', { class: 'cbi-section nilia-pw2b-card' }, [
				E('div', { class: 'nilia-pw2b-topbar' }, [
					E('div', { class: 'nilia-pw2b-stat' }, [
						E('span', { class: 'nilia-pw2b-stat-lbl' }, _('Active Default Proxy')),
						this._activeEl,
						this._nodesCountEl
					]),
					E('div', { class: 'nilia-pw2b-controls' }, [
						this._groupSel,
						this._durSel,
						this._modeSel,
						this._startBtn,
						this._topBtn
					])
				]),
				E('div', { class: 'nilia-pw2b-autorow' }, [
					E('label', { class: 'nilia-pw2b-autolabel', for: 'pw2b_auto_enabled' }, [
						this._autoCheck,
						E('span', {}, _('Daily Auto-Benchmark & Auto-Switch (5:00 AM)'))
					]),
					this._topNSel,
					this._autoMeta
				]),
				this._progWrap
			]),
			E('div', { class: 'cbi-section nilia-pw2b-table-wrap' }, [table])
		]);

		if (initialData && initialData.duration) this._durSel.value = String(initialData.duration);
		if (initialData && initialData.mode) this._modeSel.value = String(initialData.mode);
		this._syncView(initialData);
		return viewNode;
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
