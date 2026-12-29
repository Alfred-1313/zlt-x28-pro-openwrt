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

function fmtNum(n, dec) {
	if (n == null || isNaN(n)) return '—';
	return Number(n).toFixed(dec != null ? dec : 1);
}

var CGI_BASE = '/cgi-bin/x28-lanspeed';
var PING_URL = '/luci-static/niliacore/ping.txt';
var ARC_LEN = 2 * Math.PI * 100 * (240 / 360); // 418.879
var CLR_DL = 'var(--proton-success)';
var CLR_UL = 'var(--nilia-accent)';
var CLR_ERR = 'var(--nilia-danger-fg)';

function setKpi(el, numStr, unitStr) {
	if (!el) return;
	el.innerHTML = '';
	if (!numStr || numStr === '—') {
		el.textContent = '—';
		return;
	}
	el.appendChild(E('span', { 'dir': 'ltr' }, String(numStr)));
	if (unitStr) {
		el.appendChild(E('span', { 'class': 'nilia-spd-kpi-unit' }, unitStr));
	}
}

function speedToRatio(mbps) {
	// Non-linear scale so both 20 Mbps Wi-Fi edge and 1000 Mbps LAN look responsive
	var v = Math.max(0, Number(mbps) || 0);
	if (v <= 100) return (v / 100) * 0.42;
	if (v <= 500) return 0.42 + ((v - 100) / 400) * 0.36;
	return Math.min(1, 0.78 + ((v - 500) / 500) * 0.22);
}

return view.extend({
	running: false,
	abortCtrl: null,
	clientInfo: null,
	streams: 4,
	durationSec: 6,
	samples: [],

	load: function() {
		var infoPromise = fetch(CGI_BASE + '?action=info&_=' + Date.now(), { cache: 'no-store' })
			.then(function(r) { return r.ok ? r.json() : null; })
			.catch(function() { return null; });
		var iperfPromise = fs.exec('/usr/bin/x28-iperfctl', ['status'])
			.then(function(r) { try { return JSON.parse((r.stdout || '').trim()); } catch (_) { return null; } })
			.catch(function() { return null; });
		return Promise.all([infoPromise, iperfPromise]);
	},

	setGauge: function(mbps, phaseText, colorVar) {
		var ratio = speedToRatio(mbps);
		var offset = ARC_LEN * (1 - ratio);
		if (this.arcFg) {
			this.arcFg.style.strokeDashoffset = offset.toFixed(1);
			this.arcFg.style.stroke = colorVar || 'var(--nilia-accent)';
		}
		if (this.gaugeVal) {
			this.gaugeVal.textContent = mbps > 0 ? (mbps >= 100 ? Math.round(mbps).toString() : mbps.toFixed(1)) : '0.0';
		}
		if (this.gaugePhase && phaseText != null) {
			this.gaugePhase.textContent = phaseText;
		}
	},

	pushSample: function(mbps, colorVar) {
		this.samples.push(Math.max(0, Number(mbps) || 0));
		if (this.samples.length > 60) this.samples.shift();
		this.renderSparkline(colorVar || 'var(--nilia-accent)');
	},

	renderSparkline: function(colorVar) {
		if (!this.sparkPath || !this.sparkArea) return;
		var pts = this.samples;
		if (pts.length < 2) {
			this.sparkPath.setAttribute('d', '');
			this.sparkArea.setAttribute('d', '');
			return;
		}
		var w = 600, h = 72, pad = 6;
		var maxV = Math.max(10, Math.max.apply(null, pts) * 1.15);
		var coords = pts.map(function(v, i) {
			var x = (i / (pts.length - 1)) * w;
			var y = h - pad - ((v / maxV) * (h - pad * 2));
			return [x.toFixed(1), y.toFixed(1)];
		});
		var lineD = 'M' + coords.map(function(c) { return c[0] + ',' + c[1]; }).join(' L');
		var areaD = lineD + ' L' + w + ',' + h + ' L0,' + h + ' Z';
		this.sparkPath.setAttribute('d', lineD);
		this.sparkPath.setAttribute('stroke', colorVar);
		this.sparkArea.setAttribute('d', areaD);
		this.sparkArea.setAttribute('fill', colorVar);
		if (this.sparkPeakLbl) {
			this.sparkPeakLbl.textContent = tr('Peak: ', 'بیشینه: ') + fmtNum(Math.max.apply(null, pts), 1) + ' Mbps';
		}
	},

	runPingPhase: function(signal) {
		var self = this;
		var times = [];
		var total = 10;
		var idx = 0;

		function next() {
			if (signal.aborted || idx >= total) {
				if (!times.length) return Promise.resolve({ ping: 0, jitter: 0 });
				// Drop first warmup RTT if we have enough samples
				var clean = times.length > 3 ? times.slice(1) : times;
				clean.sort(function(a, b) { return a - b; });
				var median = clean[Math.floor(clean.length / 2)];
				var diffs = [];
				for (var i = 1; i < clean.length; i++) diffs.push(Math.abs(clean[i] - clean[i - 1]));
				var jitter = diffs.length ? diffs.reduce(function(a, b) { return a + b; }, 0) / diffs.length : 0;
				return Promise.resolve({ ping: median, jitter: jitter });
			}
			idx++;
			var t0 = performance.now();
			return fetch(PING_URL + '?n=' + idx + '&_=' + Date.now(), {
				method: 'HEAD',
				cache: 'no-store',
				signal: signal
			}).then(function() {
				var dt = performance.now() - t0;
				times.push(dt);
				setKpi(self.kpiPing, dt.toFixed(1), tr('ms', 'میلی‌ثانیه'));
				self.setGauge(0, tr('Measuring local ping (' + idx + '/' + total + ')…', 'سنجش پینگ داخلی (' + idx + '/' + total + ')…'), CLR_UL);
				return next();
			});
		}
		return next();
	},

	runDownloadPhase: function(signal) {
		var self = this;
		var streams = this.streams;
		var durMs = this.durationSec * 1000;
		var startTs = performance.now();
		var totalBytes = 0;
		var lastBytes = 0;
		var lastTs = startTs;
		var peak = 0;
		var active = true;
		var streamCtrl = new AbortController();

		var onOuterAbort = function() { active = false; streamCtrl.abort(); };
		signal.addEventListener('abort', onOuterAbort, { once: true });

		this.samples = [];
		this.renderSparkline(CLR_DL);

		var ticker = setInterval(function() {
			var now = performance.now();
			var dtSec = (now - lastTs) / 1000;
			var totalSec = (now - startTs) / 1000;
			if (dtSec >= 0.15) {
				var instMbps = ((totalBytes - lastBytes) * 8) / (dtSec * 1e6);
				var avgMbps = totalSec > 0.2 ? (totalBytes * 8) / (totalSec * 1e6) : instMbps;
				if (instMbps > peak) peak = instMbps;
				lastBytes = totalBytes;
				lastTs = now;
				self.setGauge(instMbps, tr('Testing Local Download (Router → Device)…', 'در حال تست دانلود داخلی (مودم ← دستگاه)…'), CLR_DL);
				setKpi(self.kpiDl, fmtNum(avgMbps, 1), tr('Mbps', 'مگابیت'));
				self.kpiDlSub.textContent = tr('Peak: ', 'بیشینه: ') + fmtNum(peak, 1) + ' Mbps';
				self.pushSample(instMbps, CLR_DL);
			}
			if (now - startTs >= durMs) {
				active = false;
				streamCtrl.abort();
			}
		}, 180);

		function worker(id) {
			if (!active || signal.aborted) return Promise.resolve();
			var url = CGI_BASE + '?action=dl&mb=16&s=' + id + '&_=' + Date.now() + Math.random();
			return fetch(url, { cache: 'no-store', signal: streamCtrl.signal })
				.then(function(resp) {
					if (!resp.body || !resp.body.getReader) {
						return resp.arrayBuffer().then(function(buf) {
							totalBytes += buf.byteLength;
							return worker(id);
						});
					}
					var reader = resp.body.getReader();
					function pump() {
						return reader.read().then(function(res) {
							if (res.done || !active) {
								try { reader.cancel(); } catch (_) {}
								return active ? worker(id) : null;
							}
							totalBytes += res.value.byteLength;
							return pump();
						});
					}
					return pump();
				})
				.catch(function() { return null; });
		}

		var jobs = [];
		for (var s = 0; s < streams; s++) jobs.push(worker(s));

		return Promise.all(jobs).then(function() {
			clearInterval(ticker);
			signal.removeEventListener('abort', onOuterAbort);
			var elapsedSec = Math.max(0.25, (performance.now() - startTs) / 1000);
			var avgMbps = (totalBytes * 8) / (elapsedSec * 1e6);
			setKpi(self.kpiDl, fmtNum(avgMbps, 1), tr('Mbps', 'مگابیت'));
			self.kpiDlSub.textContent = tr('Peak: ', 'بیشینه: ') + fmtNum(Math.max(peak, avgMbps), 1) + ' Mbps · ' + fmtNum(totalBytes / 1048576, 1) + ' MB';
			return { avg: avgMbps, peak: Math.max(peak, avgMbps), bytes: totalBytes };
		});
	},

	runUploadPhase: function(signal) {
		var self = this;
		var streams = Math.min(this.streams, 4);
		var durMs = this.durationSec * 1000;
		var chunkSize = 2 * 1048576; // 2 MB per POST chunk for crisp live updates
		var chunkData = new Uint8Array(chunkSize);
		// Fill with non-zero pattern
		for (var i = 0; i < 4096; i++) chunkData[i] = (i * 31) & 0xff;
		var chunkBlob = new Blob([chunkData], { type: 'application/octet-stream' });

		var startTs = performance.now();
		var totalBytes = 0;
		var lastBytes = 0;
		var lastTs = startTs;
		var peak = 0;
		var active = true;
		var xhrs = [];

		var stopAll = function() {
			active = false;
			xhrs.forEach(function(x) { try { x.abort(); } catch (_) {} });
			xhrs = [];
		};
		signal.addEventListener('abort', stopAll, { once: true });

		this.samples = [];
		this.renderSparkline('var(--nilia-accent)');

		var ticker = setInterval(function() {
			var now = performance.now();
			var dtSec = (now - lastTs) / 1000;
			var totalSec = (now - startTs) / 1000;
			if (dtSec >= 0.18) {
				var instMbps = ((totalBytes - lastBytes) * 8) / (dtSec * 1e6);
				var avgMbps = totalSec > 0.25 ? (totalBytes * 8) / (totalSec * 1e6) : instMbps;
				if (instMbps > peak) peak = instMbps;
				lastBytes = totalBytes;
				lastTs = now;
				self.setGauge(instMbps, tr('Testing Local Upload (Device → Router)…', 'در حال تست آپلود داخلی (دستگاه ← مودم)…'), CLR_UL);
				setKpi(self.kpiUl, fmtNum(avgMbps, 1), tr('Mbps', 'مگابیت'));
				self.kpiUlSub.textContent = tr('Peak: ', 'بیشینه: ') + fmtNum(peak, 1) + ' Mbps';
				self.pushSample(instMbps, CLR_UL);
			}
			if (now - startTs >= durMs) {
				stopAll();
			}
		}, 200);

		function worker(id) {
			if (!active || signal.aborted) return Promise.resolve();
			return new Promise(function(resolve) {
				var xhr = new XMLHttpRequest();
				var prevLoaded = 0;
				xhrs.push(xhr);
				xhr.open('POST', CGI_BASE + '?action=ul&s=' + id + '&_=' + Date.now() + Math.random(), true);
				xhr.upload.onprogress = function(ev) {
					if (!active) return;
					var delta = Math.max(0, ev.loaded - prevLoaded);
					prevLoaded = ev.loaded;
					totalBytes += delta;
				};
				xhr.onload = function() {
					if (prevLoaded < chunkSize && active) totalBytes += (chunkSize - prevLoaded);
					resolve();
				};
				xhr.onerror = xhr.onabort = function() { resolve(); };
				try { xhr.send(chunkBlob); } catch (_) { resolve(); }
			}).then(function() {
				return active ? worker(id) : null;
			});
		}

		var jobs = [];
		for (var s = 0; s < streams; s++) jobs.push(worker(s));

		return Promise.all(jobs).then(function() {
			clearInterval(ticker);
			signal.removeEventListener('abort', stopAll);
			var elapsedSec = Math.max(0.25, (performance.now() - startTs) / 1000);
			var avgMbps = (totalBytes * 8) / (elapsedSec * 1e6);
			setKpi(self.kpiUl, fmtNum(avgMbps, 1), tr('Mbps', 'مگابیت'));
			self.kpiUlSub.textContent = tr('Peak: ', 'بیشینه: ') + fmtNum(Math.max(peak, avgMbps), 1) + ' Mbps · ' + fmtNum(totalBytes / 1048576, 1) + ' MB';
			return { avg: avgMbps, peak: Math.max(peak, avgMbps), bytes: totalBytes };
		});
	},

	showVerdict: function(pingRes, dlRes, ulRes) {
		var info = this.clientInfo || {};
		var rssi = info.wifi_rssi ? parseInt(info.wifi_rssi, 10) : null;
		var isWifi = info.link_type === 'wifi';
		var dl = dlRes.avg || 0;
		var ul = ulRes.avg || 0;
		var cls = 'is-good', title = '', desc = '';

		if (dl >= 250) {
			cls = 'is-good';
			title = tr('Excellent Local Link — Zero Wi-Fi/LAN Bottleneck', 'عالی — هیچ گلوگاهی در شبکه داخلی (Wi-Fi / LAN) وجود ندارد');
			desc = tr(
				'Your device exchanges ' + fmtNum(dl, 0) + ' Mbps down / ' + fmtNum(ul, 0) + ' Mbps up directly with the router (' + fmtNum(pingRes.ping, 1) + ' ms ping). If internet feels slow, the bottleneck is strictly on the cellular carrier / SIM / proxy — NOT your Wi-Fi or cable.',
				'دستگاه شما به‌طور مستقیم با سرعت ' + fmtNum(dl, 0) + ' مگابیت دانلود و ' + fmtNum(ul, 0) + ' مگابیت آپلود (پینگ ' + fmtNum(pingRes.ping, 1) + ' میلی‌ثانیه) به مودم متصل است. اگر اینترنت کند است، مشکل قطعاً از سیم‌کارت، دکل اپراتور یا سرور پروکسی است و هیچ ارتباطی به وای‌فای ندارد.'
			);
		} else if (dl >= 80) {
			cls = 'is-warn';
			title = tr('Good Local Link — Minor Wi-Fi Overhead', 'خوب — ارتباط داخلی مناسب (با کمی افت فاصله یا باند)');
			desc = tr(
				'Measured ' + fmtNum(dl, 0) + ' Mbps down / ' + fmtNum(ul, 0) + ' Mbps up locally.' +
				(isWifi && info.wifi_band === '2.4 GHz' ? ' You are on 2.4 GHz; switching to 5 GHz will multiply local bandwidth.' : '') +
				(isWifi && rssi !== null && rssi < -72 ? ' Wi-Fi signal (' + rssi + ' dBm) is moderate — moving closer to the router will push throughput even higher.' : ' Plenty for most 4G/5G plans.'),
				'سرعت داخلی شما ' + fmtNum(dl, 0) + ' مگابیت دانلود و ' + fmtNum(ul, 0) + ' مگابیت آپلود است.' +
				(isWifi && info.wifi_band === '2.4 GHz' ? ' هم‌اکنون روی باند ۲.۴ گیگاهرتز هستید؛ اتصال به باند ۵ گیگاهرتز سرعت داخلی را چند برابر می‌کند.' : '') +
				(isWifi && rssi !== null && rssi < -72 ? ' سیگنال وای‌فای (' + rssi + ' dBm) متوسط است؛ با نزدیک‌تر شدن به مودم سرعت داخلی بالاتر می‌رود.' : ' برای اغلب سرویس‌های 4G/5G کاملاً کافی است.')
			);
		} else {
			cls = 'is-bad';
			title = tr('Wi-Fi / Local Bottleneck Detected!', 'گلوگاه در سیگنال وای‌فای یا ارتباط داخلی شناسایی شد!');
			desc = tr(
				'Local link to the router is only ' + fmtNum(dl, 1) + ' Mbps down / ' + fmtNum(ul, 1) + ' Mbps up' +
				(isWifi && rssi !== null ? ' (Wi-Fi signal: ' + rssi + ' dBm on ' + (info.wifi_band || 'Wi-Fi') + ')' : '') +
				'. Even if your 5G/fiber connection is 500+ Mbps, this device cannot exceed ' + fmtNum(dl, 0) + ' Mbps from its current spot. Move closer to the router, switch to 5 GHz, or check the Ethernet cable.',
				'سرعت ارتباط این دستگاه تا خود مودم فقط ' + fmtNum(dl, 1) + ' مگابیت دانلود و ' + fmtNum(ul, 1) + ' مگابیت آپلود است' +
				(isWifi && rssi !== null ? ' (سیگنال وای‌فای: ' + rssi + ' dBm روی باند ' + (info.wifi_band || 'Wi-Fi') + ')' : '') +
				'. حتی اگر سرعت 5G یا فیبر شما ۵۰۰ مگابیت باشد، این دستگاه از این فاصله بیشتر از ' + fmtNum(dl, 0) + ' مگابیت دریافت نخواهد کرد. به مودم نزدیک‌تر شوید، روی وای‌فای ۵ گیگاهرتز بروید یا کابل شبکه را بررسی کنید.'
			);
		}

		this.verdictBox.className = 'nilia-spd-verdict ' + cls;
		this.verdictBox.style.display = 'flex';
		this.verdictTitle.textContent = title;
		this.verdictDesc.textContent = desc;
	},

	startTest: function() {
		var self = this;
		if (this.running) {
			if (this.abortCtrl) this.abortCtrl.abort();
			return;
		}
		this.running = true;
		this.abortCtrl = new AbortController();
		this.startBtn.textContent = tr('Stop Test', 'توقف تست');
		this.startBtn.classList.remove('cbi-button-action');
		this.startBtn.classList.add('cbi-button-negative');
		this.verdictBox.style.display = 'none';
		this.kpiDl.textContent = '—'; this.kpiDlSub.textContent = '';
		this.kpiUl.textContent = '—'; this.kpiUlSub.textContent = '';
		this.kpiPing.textContent = '—'; this.kpiJitter.textContent = '—';

		// Refresh live client Wi-Fi RSSI right before running
		fetch(CGI_BASE + '?action=info&_=' + Date.now(), { cache: 'no-store' })
			.then(function(r) { return r.ok ? r.json() : null; })
			.then(function(inf) { if (inf) { self.clientInfo = inf; self.updateClientBar(inf); } })
			.catch(function() {});

		var pingRes = { ping: 0, jitter: 0 };
		var dlRes = { avg: 0, peak: 0 };
		var ulRes = { avg: 0, peak: 0 };

		this.runPingPhase(this.abortCtrl.signal)
			.then(function(p) {
				pingRes = p;
				setKpi(self.kpiPing, fmtNum(p.ping, 1), tr('ms', 'میلی‌ثانیه'));
				setKpi(self.kpiJitter, fmtNum(p.jitter, 1), tr('ms', 'میلی‌ثانیه'));
				if (self.abortCtrl.signal.aborted) throw new Error('aborted');
				return self.runDownloadPhase(self.abortCtrl.signal);
			})
			.then(function(d) {
				dlRes = d;
				if (self.abortCtrl.signal.aborted) throw new Error('aborted');
				return self.runUploadPhase(self.abortCtrl.signal);
			})
			.then(function(u) {
				ulRes = u;
				self.setGauge(dlRes.avg, tr('Completed · Local Wi-Fi / LAN Benchmark', 'تکمیل شد · نتیجه سرعت داخلی بدون مصرف اینترنت'), CLR_DL);
				self.showVerdict(pingRes, dlRes, ulRes);
			})
			.catch(function(err) {
				if (err && err.message === 'aborted') {
					self.setGauge(0, tr('Test stopped by user', 'تست توسط کاربر متوقف شد'), 'var(--nilia-fg-muted)');
				} else {
					self.setGauge(0, tr('Error running local test', 'خطا در اجرای تست داخلی'), CLR_ERR);
				}
			})
			.finally(function() {
				self.running = false;
				self.startBtn.textContent = tr('Start Local Speed Test', 'شروع تست سرعت داخلی');
				self.startBtn.classList.remove('cbi-button-negative');
				self.startBtn.classList.add('cbi-button-action');
			});
	},

	updateClientBar: function(info) {
		if (!this.clientMeta || !info) return;
		this.clientMeta.innerHTML = '';
		var devLabel = (info.client_name ? info.client_name + ' · ' : '') + (info.client_ip || '—');
		this.clientMeta.appendChild(E('span', { 'class': 'nilia-spd-chip', 'dir': 'ltr' }, devLabel));

		if (info.link_type === 'wifi') {
			var bandTxt = 'Wi-Fi ' + (info.wifi_band || '') + (info.wifi_ssid ? ' · ' + info.wifi_ssid : '') + (info.is_guest ? tr(' (Guest)', ' (مهمان)') : '');
			this.clientMeta.appendChild(E('span', { 'class': 'nilia-spd-chip is-warn', 'dir': 'ltr' }, bandTxt));
			if (info.wifi_rssi) {
				var rv = parseInt(info.wifi_rssi, 10);
				var rCls = rv >= -65 ? 'is-good' : (rv >= -75 ? 'is-warn' : 'is-bad');
				var rTxt = info.wifi_rssi + ' dBm' + (info.wifi_snr ? ' · SNR ' + info.wifi_snr + ' dB' : '');
				this.clientMeta.appendChild(E('span', { 'class': 'nilia-spd-chip ' + rCls, 'dir': 'ltr' }, rTxt));
			}
		} else {
			this.clientMeta.appendChild(E('span', { 'class': 'nilia-spd-chip is-good' }, tr('Ethernet LAN Cable', 'اتصال سیمی (کابل LAN)')));
		}
	},

	toggleIperf: function(enable) {
		var self = this;
		this.iperfBtn.disabled = true;
		fs.exec('/usr/bin/x28-iperfctl', [enable ? 'start' : 'stop']).then(function(r) {
			var st = null;
			try { st = JSON.parse((r.stdout || '').trim()); } catch (_) {}
			self.updateIperfUi(st);
		}).finally(function() {
			self.iperfBtn.disabled = false;
		});
	},

	updateIperfUi: function(st) {
		if (!st || !this.iperfStatus) return;
		var running = !!st.running;
		this.iperfRunning = running;
		this.iperfStatus.className = 'nilia-spd-chip ' + (running ? 'is-good' : '');
		this.iperfStatus.textContent = running
			? tr('Running on port ' + st.port, 'فعال روی پورت ' + st.port)
			: tr('Stopped (Default)', 'خاموش (پیش‌فرض)');
		this.iperfBtn.textContent = running ? tr('Stop iPerf3 Server', 'توقف سرور iPerf3') : tr('Start iPerf3 Server', 'روشن کردن سرور iPerf3');
		this.iperfBtn.className = 'cbi-button ' + (running ? 'cbi-button-negative' : 'cbi-button-neutral');
	},

	render: function(results) {
		var self = this;
		var info = results[0] || {};
		var iperf = results[1] || { installed: !!info.iperf_installed, running: !!info.iperf_running, port: 5201, lan_ip: info.lan_ip || window.location.hostname };
		this.clientInfo = info;

		// Build SVG Gauge (240° arc from 150° to 390°)
		var svgNs = 'http://www.w3.org/2000/svg';
		var gaugeSvg = document.createElementNS(svgNs, 'svg');
		gaugeSvg.setAttribute('viewBox', '0 0 240 205');
		gaugeSvg.setAttribute('class', 'nilia-spd-gauge-svg');

		var makeArc = function(cls) {
			var c = document.createElementNS(svgNs, 'circle');
			c.setAttribute('cx', '120');
			c.setAttribute('cy', '120');
			c.setAttribute('r', '100');
			c.setAttribute('class', cls);
			c.setAttribute('stroke-dasharray', ARC_LEN.toFixed(1) + ' 999');
			c.setAttribute('transform', 'rotate(150 120 120)');
			return c;
		};
		var arcBg = makeArc('nilia-spd-arc-bg');
		var arcFg = makeArc('nilia-spd-arc-fg');
		arcFg.style.strokeDashoffset = ARC_LEN.toFixed(1);
		this.arcFg = arcFg;

		var valTxt = document.createElementNS(svgNs, 'text');
		valTxt.setAttribute('x', '120');
		valTxt.setAttribute('y', '124');
		valTxt.setAttribute('text-anchor', 'middle');
		valTxt.setAttribute('class', 'nilia-spd-gauge-val');
		valTxt.textContent = '0.0';
		this.gaugeVal = valTxt;

		var unitTxt = document.createElementNS(svgNs, 'text');
		unitTxt.setAttribute('x', '120');
		unitTxt.setAttribute('y', '150');
		unitTxt.setAttribute('text-anchor', 'middle');
		unitTxt.setAttribute('class', 'nilia-spd-gauge-unit');
		unitTxt.textContent = 'Mbps';

		gaugeSvg.appendChild(arcBg);
		gaugeSvg.appendChild(arcFg);
		gaugeSvg.appendChild(valTxt);
		gaugeSvg.appendChild(unitTxt);

		this.gaugePhase = E('div', { 'class': 'nilia-spd-gauge-phase' }, tr('Ready — Zero SIM data used', 'آماده — بدون مصرف حجم سیم‌کارت'));

		// Sparkline SVG with subtle horizontal baseline guides
		var sparkSvg = document.createElementNS(svgNs, 'svg');
		sparkSvg.setAttribute('viewBox', '0 0 600 72');
		sparkSvg.setAttribute('preserveAspectRatio', 'none');
		sparkSvg.setAttribute('class', 'nilia-spd-spark-svg');
		[18, 36, 54].forEach(function(gy) {
			var gl = document.createElementNS(svgNs, 'line');
			gl.setAttribute('x1', '0'); gl.setAttribute('x2', '600');
			gl.setAttribute('y1', String(gy)); gl.setAttribute('y2', String(gy));
			gl.setAttribute('class', 'nilia-spd-spark-grid');
			sparkSvg.appendChild(gl);
		});

		this.sparkArea = document.createElementNS(svgNs, 'path');
		this.sparkArea.setAttribute('opacity', '0.16');
		this.sparkPath = document.createElementNS(svgNs, 'path');
		this.sparkPath.setAttribute('fill', 'none');
		this.sparkPath.setAttribute('stroke-width', '2.5');
		this.sparkPath.setAttribute('stroke-linejoin', 'round');
		sparkSvg.appendChild(this.sparkArea);
		sparkSvg.appendChild(this.sparkPath);

		this.sparkPeakLbl = E('span', {}, tr('Waiting for test', 'آماده شروع تست'));

		this.kpiDl = E('div', { 'class': 'nilia-spd-kpi-val' }, '—');
		this.kpiDlSub = E('div', { 'class': 'nilia-spd-kpi-sub' }, tr('Router → Device', 'مودم ← دستگاه'));
		this.kpiUl = E('div', { 'class': 'nilia-spd-kpi-val' }, '—');
		this.kpiUlSub = E('div', { 'class': 'nilia-spd-kpi-sub' }, tr('Device → Router', 'دستگاه ← مودم'));
		this.kpiPing = E('div', { 'class': 'nilia-spd-kpi-val' }, '—');
		this.kpiJitter = E('div', { 'class': 'nilia-spd-kpi-val' }, '—');

		this.startBtn = E('button', {
			'type': 'button',
			'class': 'cbi-button cbi-button-apply',
			'click': function() { self.startTest(); }
		}, tr('Start Local Speed Test', 'شروع تست سرعت داخلی'));

		var streamSel = E('select', {
			'class': 'cbi-input-select nilia-suite-wide',
			'change': function(ev) { self.streams = parseInt(ev.target.value, 10) || 4; }
		}, [
			E('option', { 'value': '1' }, tr('1 Stream', '۱ رشته')),
			E('option', { 'value': '4', 'selected': 'selected' }, tr('4 Streams (Best)', '۴ رشته (پیشنهادی)')),
			E('option', { 'value': '6' }, tr('6 Streams (Max)', '۶ رشته (حداکثر)'))
		]);

		var durSel = E('select', {
			'class': 'cbi-input-select nilia-suite-wide',
			'change': function(ev) { self.durationSec = parseInt(ev.target.value, 10) || 6; }
		}, [
			E('option', { 'value': '4' }, tr('4 sec / phase', '۴ ثانیه')),
			E('option', { 'value': '6', 'selected': 'selected' }, tr('6 sec / phase', '۶ ثانیه')),
			E('option', { 'value': '10' }, tr('10 sec / phase', '۱۰ ثانیه'))
		]);

		this.clientMeta = E('div', { 'class': 'nilia-spd-client-meta' });
		this.updateClientBar(info);

		this.verdictTitle = E('div', { 'class': 'nilia-spd-verdict-title' });
		this.verdictDesc = E('div', { 'class': 'nilia-spd-verdict-desc' });
		this.verdictBox = E('div', { 'class': 'nilia-spd-verdict', 'style': 'display:none;' }, [
			this.verdictTitle,
			this.verdictDesc
		]);

		var lanIp = iperf.lan_ip || window.location.hostname;
		this.iperfStatus = E('span', { 'class': 'nilia-spd-chip' });
		this.iperfBtn = E('button', {
			'type': 'button',
			'class': 'cbi-button cbi-button-neutral',
			'click': function() { self.toggleIperf(!self.iperfRunning); }
		});
		this.updateIperfUi(iperf);

		var root = E('div', { 'class': 'nilia-spd-shell' }, [
			E('h2', {}, tr('Local Wi-Fi / LAN Speed Test', 'تست سرعت داخلی Wi-Fi و LAN')),
			E('div', { 'class': 'cbi-map-descr' }, tr(
				'Measure true local bandwidth between THIS device and your router over Wi-Fi or Ethernet — completely bypassing SIM/cellular internet. Instantly tells you whether slowness is caused by Wi-Fi distance/signal or your ISP.',
				'سرعت واقعی ارتباط داخلی بین همین دستگاه و مودم را روی Wi-Fi یا کابل LAN می‌سنجد — بدون استفاده از اینترنت سیم‌کارت. در چند ثانیه مشخص می‌کند کندی از فاصله/سیگنال وای‌فای است یا از اپراتور اینترنت.'
			)),

			E('div', { 'class': 'nilia-spd-client-bar' }, [
				this.clientMeta,
				E('span', { 'style': 'font-size:12px;color:var(--nilia-fg-muted);' }, tr('0 bytes cellular traffic', 'مصرف اینترنت سیم‌کارت: صفر'))
			]),

			E('div', { 'class': 'nilia-spd-hero' }, [
				E('div', { 'class': 'nilia-spd-gauge-box' }, [
					gaugeSvg,
					this.gaugePhase,
					this.startBtn
				]),
				E('div', { 'class': 'nilia-spd-right' }, [
					E('div', { 'class': 'nilia-spd-kpis' }, [
						E('div', { 'class': 'nilia-spd-kpi' }, [
							E('div', { 'class': 'nilia-spd-kpi-lbl' }, tr('Local Download', 'دانلود داخلی')),
							this.kpiDl,
							this.kpiDlSub
						]),
						E('div', { 'class': 'nilia-spd-kpi' }, [
							E('div', { 'class': 'nilia-spd-kpi-lbl' }, tr('Local Upload', 'آپلود داخلی')),
							this.kpiUl,
							this.kpiUlSub
						]),
						E('div', { 'class': 'nilia-spd-kpi' }, [
							E('div', { 'class': 'nilia-spd-kpi-lbl' }, tr('Local Ping', 'پینگ داخلی')),
							this.kpiPing,
							E('div', { 'class': 'nilia-spd-kpi-sub' }, tr('Median RTT', 'میانه تأخیر'))
						]),
						E('div', { 'class': 'nilia-spd-kpi' }, [
							E('div', { 'class': 'nilia-spd-kpi-lbl' }, tr('Jitter', 'جیتر (نوسان)')),
							this.kpiJitter,
							E('div', { 'class': 'nilia-spd-kpi-sub' }, tr('Stability', 'پایداری لینک'))
						])
					]),
					E('div', { 'class': 'nilia-spd-spark-wrap' }, [
						E('div', { 'class': 'nilia-spd-spark-hdr' }, [
							E('span', {}, tr('Live Throughput Curve', 'نمودار لحظه‌ای سرعت داخلی')),
							this.sparkPeakLbl
						]),
						sparkSvg
					]),
					E('div', { 'class': 'nilia-suite-formgrid' }, [
						E('label', { 'class': 'nilia-suite-field' }, [
							E('span', {}, tr('Parallel Streams', 'تعداد رشته هم‌زمان')),
							streamSel
						]),
						E('label', { 'class': 'nilia-suite-field' }, [
							E('span', {}, tr('Phase Duration', 'مدت هر مرحله')),
							durSel
						])
					])
				])
			]),

			this.verdictBox,

			E('div', { 'class': 'cbi-section nilia-pw2b-card' }, [
				E('div', { 'class': 'nilia-pw2b-topbar' }, [
					E('div', { 'style': 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;' }, [
						E('h3', { 'style': 'margin:0;font-size:15px;' }, tr('Native iPerf3 Server (Optional)', 'سرور بومی iPerf3 (اختیاری)')),
						this.iperfStatus
					]),
					iperf.installed ? this.iperfBtn : E('span', { 'class': 'nilia-spd-chip' }, tr('iperf3 package not installed', 'پکیج iperf3 نصب نیست'))
				]),
				E('div', { 'style': 'font-size:12.5px;color:var(--nilia-fg-muted);margin-top:8px;' }, tr(
					'Off by default to save resources. Turn it on when testing with the desktop or mobile iPerf3 app:',
					'به‌صورت پیش‌فرض خاموش است تا منبعی مصرف نکند. در صورت نیاز به تست با اپلیکیشن iPerf3 روشنش کنید:'
				)),
				E('div', { 'class': 'nilia-spd-cmd', 'style': 'margin-top:8px;' }, 'iperf3 -c ' + lanIp + ' -P 4   |   iperf3 -c ' + lanIp + ' -R -P 4')
			])
		]);

		return root;
	},

	handleSave: null,
	handleSaveApply: null,
	handleReset: null
});
