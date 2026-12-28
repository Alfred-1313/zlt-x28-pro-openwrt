'use strict';
'require view';
'require fs';
'require ui';
'require poll';

function fmtMem(kb) {
	if (!kb || kb <= 0) return '0 KiB';
	if (kb >= 1024) return (kb / 1024).toFixed(1) + ' MiB';
	return kb + ' KiB';
}

return view.extend({
	prevTotalCpu: null,
	prevProcCpu: {},
	sortKey: 'rss_kb',
	sortDesc: true,
	filterMode: 'user',
	searchQuery: '',
	lastSnap: null,

	fetchSnapshot: function() {
		return fs.exec_direct('/usr/libexec/x28-procstat', [], 'json').then(function(res) {
			if (!res || !Array.isArray(res.processes))
				throw new Error('Invalid procstat snapshot');
			return res;
		});
	},

	load: function() {
		return this.fetchSnapshot();
	},

	handleSignal: function(signum, pid, ev) {
		return fs.exec('/bin/kill', ['-%d'.format(signum), '%s'.format(pid)]).then(L.bind(function() {
			return this.fetchSnapshot().then(L.bind(function(snap) {
				this.processSnapshot(snap);
			}, this));
		}, this)).catch(function(e) {
			ui.addNotification(null, E('p', e.message), 'error');
		});
	},

	computeMetrics: function(snap) {
		var totalMem = snap.mem_total_kb || 655360;
		var curTotal = snap.total_cpu_ticks || 0;
		var deltaTotal = (this.prevTotalCpu !== null && curTotal > this.prevTotalCpu)
			? (curTotal - this.prevTotalCpu)
			: 0;
		var uptimeTicks = snap.uptime_ticks || 1;
		var nextProcCpu = {};
		var enriched = [];

		for (var i = 0; i < snap.processes.length; i++) {
			var p = snap.processes[i];
			nextProcCpu[p.pid] = p.cpu_ticks;

			var cpuPct = 0;
			if (deltaTotal > 0 && this.prevProcCpu[p.pid] !== undefined) {
				var dProc = Math.max(0, p.cpu_ticks - this.prevProcCpu[p.pid]);
				cpuPct = Math.min(100, (dProc / deltaTotal) * 100);
			} else {
				var ageTicks = Math.max(1, uptimeTicks - (p.start_ticks || 0));
				cpuPct = Math.min(100, (p.cpu_ticks / ageTicks) * 100);
			}

			var memPct = (p.rss_kb > 0) ? ((p.rss_kb / totalMem) * 100) : 0;
			enriched.push({
				pid: p.pid,
				user: p.user || 'root',
				state: p.state || 'S',
				rss_kb: p.rss_kb || 0,
				mem_pct: memPct,
				cpu_pct: cpuPct,
				kernel: !!p.kernel,
				cmd: p.cmd || ''
			});
		}

		this.prevTotalCpu = curTotal;
		this.prevProcCpu = nextProcCpu;
		return enriched;
	},

	processSnapshot: function(snap) {
		this.lastSnap = snap;
		this.enriched = this.computeMetrics(snap);
		this.renderRows();
	},

	renderRows: function() {
		if (!this.tableEl || !this.enriched) return;

		var q = (this.searchQuery || '').trim().toLowerCase();
		var kernelCount = 0;
		var userCount = 0;
		var list = [];

		for (var i = 0; i < this.enriched.length; i++) {
			var item = this.enriched[i];
			if (item.kernel) kernelCount++;
			else userCount++;

			if (this.filterMode === 'user' && item.kernel) continue;
			if (this.filterMode === 'kernel' && !item.kernel) continue;
			if (q) {
				var hay = (item.pid + ' ' + item.user + ' ' + item.cmd).toLowerCase();
				if (hay.indexOf(q) === -1) continue;
			}
			list.push(item);
		}

		var key = this.sortKey;
		var desc = this.sortDesc;
		var kernelDefaultSort = (this.filterMode === 'kernel' && key === 'rss_kb');
		list.sort(function(a, b) {
			if (kernelDefaultSort) {
				if (b.cpu_pct !== a.cpu_pct) return b.cpu_pct - a.cpu_pct;
				return a.pid - b.pid;
			}
			var va = a[key], vb = b[key];
			var cmp = (typeof va === 'string') ? va.localeCompare(vb) : (va - vb);
			if (cmp === 0) cmp = a.pid - b.pid;
			return desc ? -cmp : cmp;
		});

		if (this.summaryEl) {
			this.summaryEl.textContent = _('Showing %d processes').format(list.length);
		}
		if (this.segBtns) {
			var totalCount = userCount + kernelCount;
			this.segBtns.user.textContent = _('User (%d)').format(userCount);
			this.segBtns.kernel.textContent = _('Kernel (%d)').format(kernelCount);
			this.segBtns.all.textContent = _('All (%d)').format(totalCount);
			this.segBtns.user.classList.toggle('is-active', this.filterMode === 'user');
			this.segBtns.kernel.classList.toggle('is-active', this.filterMode === 'kernel');
			this.segBtns.all.classList.toggle('is-active', this.filterMode === 'all');
			this.segBtns.user.setAttribute('aria-pressed', this.filterMode === 'user' ? 'true' : 'false');
			this.segBtns.kernel.setAttribute('aria-pressed', this.filterMode === 'kernel' ? 'true' : 'false');
			this.segBtns.all.setAttribute('aria-pressed', this.filterMode === 'all' ? 'true' : 'false');
		}

		var rows = [];
		for (var j = 0; j < list.length; j++) {
			var proc = list[j];
			var cpuStr = proc.cpu_pct.toFixed(1) + '%';
			var memStr = proc.rss_kb > 0
				? '%s (%s%%)'.format(fmtMem(proc.rss_kb), proc.mem_pct.toFixed(1))
				: '0 KiB (0.0%)';
			var protectedProc = (proc.pid <= 2 || proc.kernel);

			var actionBtns = E('div', { 'class': 'nilia-proc-actions' }, [
				E('button', {
					'class': 'btn cbi-button cbi-button-neutral',
					'data-proton-system-action': 'restart',
					'data-nilia-tip': 'Hang Up (SIGHUP)',
					'aria-label': 'Hang Up (SIGHUP)',
					'disabled': protectedProc ? 'disabled' : null,
					'click': protectedProc ? null : ui.createHandlerFn(this, 'handleSignal', 1, proc.pid)
				}, _('Hang Up')),
				E('button', {
					'class': 'btn cbi-button cbi-button-remove',
					'data-proton-system-action': 'stop',
					'data-nilia-tip': 'Terminate (SIGTERM)',
					'aria-label': 'Terminate (SIGTERM)',
					'disabled': protectedProc ? 'disabled' : null,
					'click': protectedProc ? null : ui.createHandlerFn(this, 'handleSignal', 15, proc.pid)
				}, _('Terminate')),
				E('button', {
					'class': 'btn cbi-button cbi-button-negative',
					'data-proton-system-action': 'kill',
					'data-nilia-tip': 'Force Kill (SIGKILL)',
					'aria-label': 'Force Kill (SIGKILL)',
					'disabled': protectedProc ? 'disabled' : null,
					'click': protectedProc ? null : ui.createHandlerFn(this, 'handleSignal', 9, proc.pid)
				}, _('Kill'))
			]);

			var cmdCell = (this.filterMode === 'all' && proc.kernel)
				? E('span', { 'title': proc.cmd }, [proc.cmd, E('span', { 'class': 'nilia-proc-ktag' }, _('kernel'))])
				: E('span', { 'title': proc.cmd }, proc.cmd);

			rows.push([
				String(proc.pid),
				proc.user,
				cmdCell,
				E('span', { 'class': proc.cpu_pct >= 10 ? 'nilia-proc-hot' : '' }, cpuStr),
				E('span', { 'class': proc.mem_pct >= 5 ? 'nilia-proc-hot' : '' }, memStr),
				actionBtns
			]);
		}

		if (this.headers) {
			for (var hk in this.headers) {
				var hth = this.headers[hk];
				hth.textContent = hth.getAttribute('data-label');
			}
		}
		cbi_update_table(this.tableEl, rows, E('em', {}, _('No matching processes.')));
		this.updateHeaderIndicators();
	},

	updateHeaderIndicators: function() {
		if (!this.headers) return;
		for (var k in this.headers) {
			var th = this.headers[k];
			var base = th.getAttribute('data-label');
			th.textContent = base;
			if (k === this.sortKey) {
				var arrow = document.createElement('span');
				arrow.className = 'nilia-sort-arrow';
				arrow.setAttribute('aria-hidden', 'true');
				arrow.textContent = this.sortDesc ? ' ↓' : ' ↑';
				th.appendChild(arrow);
				th.classList.add('is-sorted');
			} else {
				th.classList.remove('is-sorted');
			}
		}
	},

	onSort: function(key) {
		if (this.sortKey === key) this.sortDesc = !this.sortDesc;
		else {
			this.sortKey = key;
			this.sortDesc = (key === 'rss_kb' || key === 'cpu_pct');
		}
		this.renderRows();
	},

	render: function(snap) {
		this.headers = {};
		var mkTh = L.bind(function(key, label, extraCls) {
			var th = E('th', {
				'class': 'th nilia-proc-sort' + (extraCls ? ' ' + extraCls : ''),
				'data-label': label,
				'click': L.bind(this.onSort, this, key)
			}, label);
			this.headers[key] = th;
			return th;
		}, this);

		var searchInput = E('input', {
			'type': 'search',
			'class': 'cbi-input-text nilia-proc-search',
			'placeholder': _('Filter by PID, owner, or command...'),
			'input': L.bind(function(ev) {
				this.searchQuery = ev.target.value;
				this.renderRows();
			}, this)
		});

		var mkSegBtn = L.bind(function(mode, label) {
			return E('button', {
				'type': 'button',
				'class': 'nilia-proc-seg-btn' + (this.filterMode === mode ? ' is-active' : ''),
				'aria-pressed': this.filterMode === mode ? 'true' : 'false',
				'click': L.bind(function() {
					this.filterMode = mode;
					this.renderRows();
				}, this)
			}, label);
		}, this);

		this.segBtns = {
			user: mkSegBtn('user', _('User')),
			kernel: mkSegBtn('kernel', _('Kernel')),
			all: mkSegBtn('all', _('All'))
		};

		var segBar = E('div', { 'class': 'nilia-proc-seg', 'role': 'group', 'aria-label': _('Process type filter') }, [
			this.segBtns.user,
			this.segBtns.kernel,
			this.segBtns.all
		]);

		this.summaryEl = E('span', { 'class': 'nilia-proc-summary' }, '');

		var toolbar = E('div', { 'class': 'nilia-proc-toolbar' }, [
			searchInput,
			E('div', { 'class': 'nilia-proc-toolbar-right' }, [
				this.summaryEl,
				segBar
			])
		]);

		this.tableEl = E('table', { 'class': 'table nilia-proc-table' }, [
			E('tr', { 'class': 'tr table-titles' }, [
				mkTh('pid', _('PID'), 'nowrap'),
				mkTh('user', _('Owner'), 'nowrap'),
				mkTh('cmd', _('Command'), ''),
				mkTh('cpu_pct', _('CPU'), 'nowrap right'),
				mkTh('rss_kb', _('Memory (RSS)'), 'nowrap right'),
				E('th', { 'class': 'th right nowrap cbi-section-actions' }, _('Actions'))
			])
		]);

		this.processSnapshot(snap);

		poll.add(L.bind(function() {
			return this.fetchSnapshot().then(L.bind(this.processSnapshot, this)).catch(function() {});
		}, this), 4);

		return E('div', {}, [
			E('h2', {}, _('Processes')),
			E('div', { 'class': 'cbi-map-descr' }, _('Live CPU utilization and physical RAM (RSS) per running process. Click any column header to sort.')),
			toolbar,
			this.tableEl
		]);
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
