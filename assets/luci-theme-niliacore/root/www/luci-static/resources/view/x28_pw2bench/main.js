'use strict';
'require view';
'require fs';

var tool = '/usr/bin/x28-pw2-bench';
var all = '__all__';
var fa = (document.documentElement.lang || 'fa').indexOf('fa') === 0 || document.documentElement.dir === 'rtl';
function t(persian, english) { return fa ? persian : english; }

var errors = {
	vpn: t('VPN مودم روشن است. ابتدا VPN را خاموش کنید و مسیر مستقیم اینترنت مودم را دوباره بررسی کنید.', 'Turn off the router VPN first, then recheck the direct WAN route.'),
	route: t('مسیر مستقیم اینترنت مودم تأیید نشد. اتصال WAN و تونل‌های فعال را بررسی کنید.', 'Direct WAN route not confirmed. Check WAN and tunnels.'),
	single: t('برای تست سرعت یک کانفیگ انتخاب کنید.', 'Select one configuration for the speed test.'),
	missing: t('کانفیگ در این گروه پیدا نشد. دوباره انتخاب کنید.', 'Configuration not found in this group. Select it again.'),
	limit: t('حداکثر ۳۲ کانفیگ را می‌توان هم‌زمان آزمود. گروه کوچک‌تر یا یک کانفیگ انتخاب کنید.', 'Select a smaller group or one configuration. Limit is 32.'),
	busy: t('یک آزمون دیگر در حال اجراست.', 'A test is already running.'),
	config: t('Xray فایل ترکیبی را نپذیرفت. هر کانفیگ را جداگانه آزمایش کنید.', 'Xray rejected the combined configuration. Try a single node.'),
	unsupported: t('Xray موقت نتوانست از کانفیگ‌های انتخابی خروجی مستقل بسازد.', 'No selected configuration could be isolated with Xray.'),
	generation: t('ساخت تنظیمات تست ناموفق بود. نصب PassWall2 و Xray را بررسی کنید.', 'Failed to generate test settings. Check PassWall2 and Xray.'),
	ports: t('پورت محلی اشغال شد. برای انتخاب پورت جدید دوباره شروع کنید.', 'Local port conflict. Retry to allocate new ports.'),
	tools: t('ابزارهای Xray، curl یا flock در دسترس نیستند.', 'Xray, curl or flock unavailable.'),
	timeout: t('مهلت آماده‌سازی یا اجرای تست تمام شد.', 'Test timed out.'),
	interrupted: t('پردازش تست متوقف شد. حافظهٔ آزاد مودم را بررسی کنید.', 'Test interrupted. Check free memory.'),
	startup: t('Xray موقت اجرا نشد. نسخهٔ هسته و حافظهٔ مودم را بررسی کنید.', 'Temporary Xray failed to start. Check the core and free memory.'),
	status: t('وضعیت مسیر در دسترس نیست. دوباره بررسی کنید.', 'Route status unavailable. Check again.')
};
var modes = {
	light: t('تأخیر HTTP کم‌مصرف', 'Light HTTP latency'),
	speed: t('تست سرعت دانلود و آپلود', 'Download and upload speed'),
	media: t('اینستاگرام و یوتیوب', 'Instagram and YouTube'),
	instagram: t('فقط اینستاگرام', 'Instagram only'),
	youtube: t('فقط یوتیوب', 'YouTube only')
};

function call(args) {
	return fs.exec(tool, args).then(function(res) {
		var d = JSON.parse(res.stdout || '{}');
		if (res.code || d.started === false) throw new Error(errors[d.error] || errors.status);
		return d;
	});
}

function status() {
	return call(['--status']).then(function(d) {
		if (!d.state || typeof d.blocked !== 'string') throw new Error();
		return d;
	}).catch(function() { return { state: 'unknown', blocked: 'status' }; });
}

function options(select, items, value) {
	select.textContent = '';
	items.forEach(function(item) {
		select.appendChild(E('option', { value: item[0] }, document.createTextNode(item[1])));
	});
	select.value = value;
}

function badge(text, kind) {
	return E('span', { class: 'nilia-pw2b-badge nilia-pw2b-' + kind }, text);
}

function rate(v) {
	return typeof v === 'number' ? E('bdi', {dir:'ltr'}, v.toFixed(2) + ' Mbps') : '—';
}

return view.extend({
	load: status,

	choices: function(d, first) {
		if (!d.nodes) return;
		this.nodes = Array.isArray(d.nodes) ? d.nodes : [];
		var groups = new Map();
		this.nodes.forEach(function(n) { groups.set(n.group, (groups.get(n.group) || 0) + 1); });
		var opts = [[all, t('همهٔ اشتراک‌ها', 'All subscriptions') + ' (' + this.nodes.length + ')']];
		groups.forEach(function(count, id) {
			opts.push([id, (id === '__manual__' ? t('دستی', 'Manual') : id) + ' (' + count + ')']);
		});
		var group = first ? (d.group || all) : this.group.value;
		options(this.group, opts, group);
		this.nodeChoices(first ? (d.selected || all) : this.node.value);
	},

	nodeChoices: function(value) {
		var g = this.group.value;
		var list = this.nodes.filter(function(n) { return g === all || n.group === g; });
		var opts = [[all, t('همهٔ کانفیگ‌ها', 'All configurations') + ' (' + list.length + ')']];
		list.forEach(function(n) { opts.push([n.id, n.remarks + ' · ' + n.protocol]); });
		options(this.node, opts, value);
		this.count = list.length;
	},

	update: function() {
		var d = this.data, running = d.state === 'running', speed = this.mode.value === 'speed';
		var reason = d.blocked || (!this.count || !this.node.value ? 'missing'
			: this.node.value === all ? (speed ? 'single' : this.count > 32 ? 'limit' : '') : '');
		this.durationBox.style.display = speed ? 'none' : '';
		this.hint.textContent = speed
			? t('یک کانفیگ · ۲ مگابایت دانلود و ۵۱۲ کیلوبایت آپلود آزمایشی با Cloudflare، به‌علاوهٔ سربار اتصال. سرعت تقریبی است.', 'One node · 2 MiB down, 512 KiB up with Cloudflare plus overhead. Estimate only.')
			: t('تأخیر و درخواست‌های ناموفق HTTP اندازه‌گیری می‌شوند. تست رسانه حجم بیشتری مصرف می‌کند.', 'Measures HTTP latency and request failures. Media tests consume more data.');
		this.notice.textContent = errors[reason] || this.actionError || '';
		this.notice.style.display = this.notice.textContent ? '' : 'none';
		this.action.textContent = running ? t('توقف تست', 'Stop test')
			: speed ? t('شروع تست سرعت', 'Start speed test') : t('شروع تست', 'Start test');
		this.action.className = 'btn cbi-button nilia-pw2b-btn ' + (running ? 'cbi-button-remove' : 'cbi-button-positive important');
		this.action.disabled = !!(this.busy || (!running && reason));
		this.refresh.disabled = !!this.busy;
		[this.group, this.mode, this.duration, this.node].forEach(function(el) { el.disabled = !!(running || this.busy); }, this);
	},

	results: function(d) {
		var rows = Array.isArray(d.results) ? d.results : [];
		var speed = d.mode === 'speed';
		var cols = ['#', t('کانفیگ', 'Configuration'), t('موفق / کل', 'OK / Total'), t('تأخیر', 'Latency')];
		if (speed) cols.push(t('دانلود', 'Download'), t('آپلود', 'Upload'));
		else {
			cols.push(t('نوسان', 'Jitter'), t('خطای درخواست', 'Failures'));
			if (d.mode !== 'light') cols.push(t('اینستاگرام', 'Instagram'), t('یوتیوب', 'YouTube'));
		}
		this.table.textContent = '';
		this.table.style.display = rows.length ? '' : 'none';
		var body = E('tbody');
		this.table.appendChild(E('thead', {}, E('tr', {class:'tr table-titles'}, cols.map(function(c) {
			return E('th', {class:'th'}, c);
		}))));
		this.table.appendChild(body);
		function ratio(ok, count) {
			return count ? badge(ok + '/' + count, !ok ? 'bad' : ok === count ? 'ok' : 'warn') : '—';
		}
		rows.forEach(function(r, i) {
			var samples = r.latency_samples == null ? r.ok : r.latency_samples;
			var fields = [String(i + 1), E('bdi', {}, document.createTextNode(r.remarks || r.id)), ratio(r.ok, r.sent),
				samples ? E('bdi', {dir:'ltr'}, r.avg_ms + ' ms') : '—'];
			if (speed) fields.push(rate(r.download_mbps), rate(r.upload_mbps));
			else {
				fields.push(samples > 1 ? r.jitter_ms + ' ms' : '—', r.sent ? r.loss_pct + '%' : '—');
				if (d.mode !== 'light') fields.push(ratio(r.ig_ok, r.ig_sent), ratio(r.yt_ok, r.yt_sent));
			}
			body.appendChild(E('tr', {class:'tr'}, fields.map(function(v, j) { return E('td', {class:'td', 'data-title':cols[j]}, v); })));
		});
	},

	sync: function(d, first) {
		this.data = d;
		if (first && d.state === 'running') {
			this.mode.value = d.mode;
			if (d.mode !== 'speed') this.duration.value = String(d.duration);
		}
		this.choices(d, first);
		this.path.textContent = d.blocked === 'vpn' ? t('VPN روشن است', 'VPN active')
			: d.blocked ? t('مسیر تأیید نشد', 'Unverified') : t('اینترنت مستقیم مودم', 'Direct WAN');
		this.path.style.color = d.blocked ? '#f3ab57' : '#37cc91';
		this.update();
		this.results(d);
		var running = d.state === 'running';
		var text = (modes[d.mode] || '') + ' · ';
		if (running) text += (d.node_count || 0) + t(' کانفیگ · ', ' configs · ') + d.elapsed + ' / ' + d.duration + t(' ثانیه', ' s');
		else if (d.state === 'error') text += errors[d.error] || errors.startup;
		else if (d.state === 'done') text += t('پایان تست', 'Completed') + ' · ' + d.updated_at;
		else if (d.state === 'stopped') text += t('متوقف شد', 'Stopped');
		else text = '';
		if (Array.isArray(d.rejected) && d.rejected.length)
			text += t(' · خارج از تست Xray به دلیل ناسازگاری‌ ', ' · Unsupported by isolated Xray ') + d.rejected.map(function(n) { return n.remarks; }).join('، ');
		this.message.textContent = text;
		this.progress.style.display = running ? 'flex' : 'none';
		this.fill.style.transform = 'scaleX(' + Math.min(1, (d.elapsed || 0) / (d.duration || 1)) + ')';
		clearTimeout(this.timer);
		if (running) {
			var self = this;
			this.timer = setTimeout(function() {
				if (document.body.contains(self.table) && !self.busy) self.read(false);
			}, 1800);
		}
	},

	read: function(manual) {
		var self = this;
		if (manual) this.actionError = '';
		var request = ++this.request;
		return status().then(function(d) {
			if (request === self.request) self.sync(d);
		});
	},

	toggle: function() {
		if (this.action.disabled || this.busy) return;
		var stopping = this.data.state === 'running';
		var args = stopping ? ['--stop'] : ['--start', this.duration.value, this.mode.value, this.group.value, this.node.value];
		var self = this;
		this.request++;
		this.busy = true;
		this.actionError = '';
		this.update();
		return call(args).catch(function(e) {
			self.actionError = e.message || errors.status;
		}).then(function() {
			self.busy = false;
			return self.read(false);
		});
	},

	render: function(d) {
		var self = this;
		this.nodes = [];
		this.request = 0;
		function field(id, title, opts) {
			var select = E('select', {
				id:'pw2b_' + id, class:'cbi-input-select nilia-pw2b-sel',
				style:'width:100% !important;min-width:0;max-width:100%', 'aria-label':title,
				change:function() {
					self.actionError = '';
					if (id === 'group') self.nodeChoices(all);
					self.update();
				}
			});
			self[id] = select;
			if (opts) options(select, opts, opts[0][0]);
			return E('label', {class:'nilia-pw2b-stat', style:'min-width:0'}, [
				E('span', {class:'nilia-pw2b-stat-lbl'}, title), select
			]);
		}
		var fields = [
			field('group', t('اشتراک', 'Subscription')),
			field('node', t('کانفیگ', 'Configuration')),
			field('mode', t('نوع تست', 'Test'), Object.keys(modes).map(function(k) { return [k, modes[k]]; })),
			this.durationBox = field('duration', t('مدت تست', 'Duration'), ['30','60','120'].map(function(k) { return [k, k + t(' ثانیه',' s')]; }))
		];
		this.action = E('button', {type:'button', id:'pw2b_start', click:function() { self.toggle(); }});
		this.refresh = E('button', {type:'button', class:'btn cbi-button nilia-pw2b-btn', id:'pw2b_refresh',
			click:function() { self.read(true); }}, t('بررسی دوبارهٔ مسیر', 'Recheck route'));
		this.path = E('strong', {class:'nilia-pw2b-stat-val'});
		this.notice = E('div', {id:'pw2b_notice', role:'status', style:'margin:14px 0 0;padding:10px 14px;border-inline-start:3px solid #d59741;background:rgba(213,151,65,.09);border-radius:8px'});
		this.hint = E('p', {class:'nilia-pw2b-stat-sub',style:'margin:12px 0 0'});
		this.message = E('div', {role:'status',style:'margin-top:12px;overflow-wrap:anywhere'});
		this.fill = E('div', {class:'nilia-pw2b-prog-fill'});
		this.progress = E('div', {class:'nilia-pw2b-prog'}, E('div', {class:'nilia-pw2b-prog-track'}, this.fill));
		this.table = E('table', {class:'table nilia-pw2b-table'});
		var root = E('div', {class:'cbi-map nilia-pw2b-page'}, [
			E('h2', {name:'content'}, t('پایداری و سرعت پروکسی', 'Proxy stability and speed')),
			E('div', {class:'cbi-map-descr'}, t('مودم با اینترنت مستقیم به کانفیگ انتخابی وصل می‌شود. فقط ترافیک تست از آن عبور می‌کند و مسیر دستگاه‌ها تغییر نمی‌کند.',
				'The router uses its direct WAN to reach the selected proxy. Only test traffic uses it. Device routes stay unchanged.')),
			E('div', {class:'cbi-section nilia-pw2b-card'}, [
				E('div', {class:'nilia-pw2b-topbar'}, [
					E('div', {class:'nilia-pw2b-stat'}, [E('span', {class:'nilia-pw2b-stat-lbl'}, t('مسیر اتصال مودم', 'Router connection')), this.path]),
					E('div', {class:'nilia-pw2b-controls'}, [this.refresh, this.action])
				]),
				this.notice,
				E('div', {style:'display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:14px;margin-top:18px'}, fields),
				this.hint, this.message, this.progress
			]),
			E('div', {class:'nilia-pw2b-table-wrap'}, this.table)
		]);
		this.sync(d, true);
		return root;
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
