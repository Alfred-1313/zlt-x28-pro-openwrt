'use strict';
'require view';
'require dom';
'require poll';
'require ui';
'require uci';
'require statistics.rrdtool as rrdtool';

var pollFn = null, activePlugin = null, activeInstance = null;

return view.extend({
	load: function() {
		return rrdtool.load();
	},

	updatePluginTab: function(host, span, time, ev) {
		var container = ev.target,
			width = Math.max(200, container.offsetWidth - 100),
			plugin = ev.detail.tab,
			render_instances = [],
			plugin_instances = rrdtool.pluginInstances(host.value, plugin),
			cache = {};

		activePlugin = plugin;
		dom.content(container, [
			E('p', {}, [E('em', { 'class': 'spinning' }, [_('Loading data…')])])
		]);

		for (var i = 0; i < plugin_instances.length; i++) {
			if (rrdtool.hasInstanceDetails(host.value, plugin, plugin_instances[i])) {
				render_instances.push([
					plugin_instances[i],
					plugin_instances[i]
						? '%s: %s'.format(rrdtool.pluginTitle(plugin), plugin_instances[i])
						: rrdtool.pluginTitle(plugin)
				]);
			}
		}

		if (render_instances.length == 0 || render_instances.length > 1) {
			render_instances.unshift(['-', '%s: %s'.format(rrdtool.pluginTitle(plugin), _('Overview'))]);
		}

		Promise.all(render_instances.map(function(instance) {
			if (instance[0] == '-') {
				var tasks = [];
				for (var i = 0; i < plugin_instances.length; i++)
					tasks.push(rrdtool.render(plugin, plugin_instances[i], true, host.value, span.value, width, null, cache));
				return Promise.all(tasks).then(function(blobs) {
					return Array.prototype.concat.apply([], blobs);
				});
			} else {
				return rrdtool.render(plugin, instance[0], false, host.value, span.value, width, null, cache);
			}
		})).then(function(blobs) {
			var multiple = blobs.length > 1;
			dom.content(container, E('div', {}, blobs.map(function(blobs, i) {
				var plugin_instance = i ? render_instances[i][0] : plugin_instances.join('|'),
					title = render_instances[i][1];
				return E('div', {
					'class': 'center nilia-stats-graphs',
					'data-tab': multiple ? i : null,
					'data-tab-title': multiple ? title : null,
					'data-plugin': plugin,
					'data-plugin-instance': plugin_instance,
					'data-is-index': i || render_instances.length == 1 ? null : true,
					'cbi-tab-active': function(ev) {
						activeInstance = ev.target.getAttribute('data-plugin-instance');
					}
				}, blobs.map(function(blob) {
					return E('img', { 'src': URL.createObjectURL(new Blob([blob], { type: 'image/png' })) });
				}));
			})));
			if (multiple) ui.tabs.initTabGroup(container.lastElementChild.childNodes);
			else activeInstance = plugin_instances.join('|');
		});
	},

	updateGraphs: function(host, span, time, container) {
		var plugin_names = rrdtool.pluginNames(host.value);
		container.querySelectorAll('img').forEach(function(img) { URL.revokeObjectURL(img.src); });
		dom.content(container, null);
		if (container.hasAttribute('data-initialized')) {
			container.removeAttribute('data-initialized');
			if (container.previousElementSibling)
				container.parentNode.removeChild(container.previousElementSibling);
		}
		for (var i = 0; i < plugin_names.length; i++) {
			if (!rrdtool.hasDefinition(plugin_names[i])) continue;
			container.appendChild(E('div', {
				'data-tab': plugin_names[i],
				'data-tab-title': rrdtool.pluginTitle(plugin_names[i]),
				'cbi-tab-active': L.bind(this.updatePluginTab, this, host, span, time)
			}, [
				E('p', {}, [E('em', { 'class': 'spinning' }, [_('Loading data…')])])
			]));
		}
		ui.tabs.initTabGroup(container.childNodes);
	},

	refreshGraphs: function(host, span, time, container) {
		if (!activePlugin) return Promise.resolve();
		var div = document.querySelector('[data-plugin="%s"][data-plugin-instance="%s"]'.format(activePlugin, activeInstance || ''));
		if (!div) return Promise.resolve();
		var width = Math.max(200, container.offsetWidth - 100),
			render_instances = (activeInstance || '').split(/\|/);

		return Promise.all(render_instances.map(function(render_instance) {
			return rrdtool.render(activePlugin, render_instance || '', div.hasAttribute('data-is-index'), host.value, span.value, width);
		})).then(function(blobs) {
			return Array.prototype.concat.apply([], blobs);
		}).then(function(blobs) {
			return Promise.all(blobs.map(function(blob) {
				return new Promise(function(resolveFn) {
					var img = E('img', { 'src': URL.createObjectURL(new Blob([blob], { type: 'image/png' })) });
					img.onload = function() { resolveFn(img); };
					img.onerror = function() { resolveFn(img); };
				});
			})).then(function(imgs) {
				while (div.childNodes.length > imgs.length)
					div.removeChild(div.lastElementChild);
				for (var i = 0; i < imgs.length; i++) {
					if (i < div.childNodes.length) {
						URL.revokeObjectURL(div.childNodes[i].src);
						div.childNodes[i].src = imgs[i].src;
					} else {
						div.appendChild(E('img', { 'src': imgs[i].src }));
					}
				}
			});
		});
	},

	togglePolling: function(host, span, time, container) {
		if (pollFn) {
			poll.remove(pollFn);
			pollFn = null;
		}
		if (time.value != '0') {
			pollFn = L.bind(this.refreshGraphs, this, host, span, time, container);
			poll.add(pollFn, +time.value);
		}
	},

	render: function() {
		var hosts = rrdtool.hostInstances();
		return hosts.length ? this.renderGraphs() : this.renderNoData();
	},

	renderNoData: function() {
		ui.showModal(_('No RRD data found'), [
			E('p', {}, _('There is no RRD data available yet to render graphs.')),
			E('p', {}, _('You need to configure <em>collectd</em> to gather data into <em>.rrd</em> files.')),
			E('div', { 'class': 'right' }, [
				E('button', { 'class': 'cbi-button', 'click': function() { location.href = 'collectd'; } }, [_('Set up collectd')])
			])
		]);
	},

	renderGraphs: function() {
		var graphDiv = E('div', { 'data-name': 'graphs' });

		var hostSel = E('select', { 'data-name': 'host', 'aria-label': _('Host') },
			rrdtool.hostInstances().map(function(host) {
				return E('option', { 'selected': (rrdtool.opts.host == host) ? 'selected' : null }, [host]);
			}));
		var spanSel = E('select', { 'data-name': 'timespan', 'aria-label': _('Timespan') },
			L.toArray(uci.get('luci_statistics', 'collectd_rrdtool', 'RRATimespans')).map(function(span) {
				return E('option', { 'selected': (rrdtool.opts.timespan == span) ? 'selected' : null }, [span]);
			}));
		var timeSel = E('select', { 'data-name': 'refresh', 'aria-label': _('Auto-refresh') }, [
			E('option', { 'value': 0 }, [_('Manual refresh')]),
			E('option', { 'value': 5 }, [_('Every 5 seconds')]),
			E('option', { 'value': 30 }, [_('Every 30 seconds')]),
			E('option', { 'value': 60 }, [_('Every minute')])
		]);

		var onReload = L.bind(this.updateGraphs, this, hostSel, spanSel, timeSel, graphDiv);
		var onRefresh = L.bind(this.refreshGraphs, this, hostSel, spanSel, timeSel, graphDiv);
		var onPollChange = L.bind(this.togglePolling, this, hostSel, spanSel, timeSel, graphDiv);

		hostSel.addEventListener('change', onReload);
		spanSel.addEventListener('change', onReload);
		timeSel.addEventListener('change', onPollChange);

		var refreshBtn = E('button', {
			'class': 'cbi-button cbi-button-neutral nilia-stats-refresh',
			'click': ui.createHandlerFn(this, 'refreshGraphs', hostSel, spanSel, timeSel, graphDiv)
		}, [_('Refresh now')]);

		var toolbar = E('div', { 'class': 'nilia-stats-toolbar' }, [
			E('label', { 'class': 'nilia-stats-field' }, [
				E('span', {}, _('Host')),
				hostSel
			]),
			E('label', { 'class': 'nilia-stats-field' }, [
				E('span', {}, _('Timespan')),
				spanSel
			]),
			E('label', { 'class': 'nilia-stats-field' }, [
				E('span', {}, _('Interval')),
				timeSel
			]),
			refreshBtn
		]);

		var viewNode = E('div', { 'class': 'nilia-stats-view' }, [
			E('h2', {}, [_('Statistics')]),
			toolbar,
			graphDiv
		]);

		requestAnimationFrame(onReload);

		var resizeTimeout;
		var onResize = function() {
			if (!document.contains(viewNode)) {
				clearTimeout(resizeTimeout);
				removeEventListener('resize', onResize);
				return;
			}
			clearTimeout(resizeTimeout);
			resizeTimeout = setTimeout(function() {
				if (document.contains(viewNode)) onRefresh();
			}, 250);
		};
		addEventListener('resize', onResize);

		if (this._themeObs) {
			try { this._themeObs.disconnect(); } catch (e) {}
		}
		this._themeObs = new MutationObserver(function() {
			if (document.contains(viewNode)) onRefresh();
		});
		this._themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

		return viewNode;
	},

	handleSave: null,
	handleSaveApply: null,
	handleReset: null
});
