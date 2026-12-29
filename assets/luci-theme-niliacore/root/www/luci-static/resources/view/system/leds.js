'use strict';
'require view';
'require uci';
'require rpc';
'require form';
'require fs';
'require ui';

var callLeds = rpc.declare({
	object: 'luci',
	method: 'getLEDs',
	expect: { '': {} }
});

return view.extend({
	_schedBusy: false,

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
		return Promise.all([
			callLeds(),
			L.resolveDefault(fs.list('/www' + L.resource('view/system/led-trigger')), []),
			L.resolveDefault(fs.exec('/usr/bin/x28-ledsched', ['--status']), null).then(function(r) {
				try { return JSON.parse((r && r.stdout) || '{}'); } catch (e) { return {}; }
			})
		]).then(function(data) {
			var plugins = data[1];
			var tasks = [];
			for (var i = 0; i < plugins.length; i++) {
				var m = plugins[i].name.match(/^(.+)\.js$/);
				if (plugins[i].type != 'file' || m == null)
					continue;
				tasks.push(L.require('view.system.led-trigger.' + m[1]).then(L.bind(function(name) {
					return L.resolveDefault(L.require('view.system.led-trigger.' + name)).then(function(f) {
						return { name: name, form: f };
					});
				}, this, m[1])));
			}
			return Promise.all(tasks).then(function(loadedPlugins) {
				return [data[0], loadedPlugins, data[2] || {}];
			});
		});
	},

	_syncSchedUi: function(st) {
		st = st || {};
		if (this._ledBadge) {
			this._ledBadge.className = 'nilia-pw2b-badge ' + (st.leds_off ? 'nilia-pw2b-warn' : 'nilia-pw2b-ok');
			this._ledBadge.textContent = st.leds_off ? _('LEDs Off (Night Mode)') : _('LEDs Active');
		}
		if (this._ledMeta) {
			this._ledMeta.textContent = st.enabled
				? _('Scheduled Off: %s → %s').format(st.off_time || '23:00', st.on_time || '07:00')
				: _('LED schedule is disabled (always on).');
		}
		if (this._enChk) this._enChk.checked = !!st.enabled;
		if (this._offIn && st.off_time) this._offIn.value = st.off_time;
		if (this._onIn && st.on_time) this._onIn.value = st.on_time;
		if (this._lcdChk) this._lcdChk.checked = (st.include_backlight !== false);
	},

	_runLedCmd: function(args, okMsg) {
		if (this._schedBusy) return;
		this._schedBusy = true;
		fs.exec('/usr/bin/x28-ledsched', args).then(L.bind(function(r) {
			this._schedBusy = false;
			var st = {};
			try { st = JSON.parse((r && r.stdout) || '{}'); } catch (e) {}
			if (r.code !== 0) {
				var err = (st && st.error) || (r && r.stderr) || _('Failed to apply LED schedule.');
				this._toast(err, 'danger', 5500);
				return;
			}
			this._syncSchedUi(st);
			this._toast(okMsg, 'info', 4000);
		}, this)).catch(L.bind(function(err) {
			this._schedBusy = false;
			this._toast(_('LED control failed: %s').format(err.message || err), 'danger', 5500);
		}, this));
	},

	_buildScheduleCard: function(st) {
		st = st || {};
		this._ledBadge = E('span', { class: 'nilia-pw2b-badge nilia-pw2b-ok' }, '');
		this._ledMeta = E('span', { class: 'nilia-pw2b-stat-sub' }, '');
		this._enChk = E('input', { type: 'checkbox', id: 'x28_led_en', checked: st.enabled ? 'checked' : null });
		this._offIn = E('input', {
			type: 'time', id: 'x28_led_off', class: 'cbi-input-text',
			dir: 'ltr', style: 'max-width:140px;',
			value: st.off_time || '23:00'
		});
		this._onIn = E('input', {
			type: 'time', id: 'x28_led_on', class: 'cbi-input-text',
			dir: 'ltr', style: 'max-width:140px;',
			value: st.on_time || '07:00'
		});
		this._lcdChk = E('input', {
			type: 'checkbox', id: 'x28_led_lcd',
			checked: (st.include_backlight !== false) ? 'checked' : null
		});

		this._syncSchedUi(st);

		return E('div', { class: 'cbi-section nilia-pw2b-card', style: 'margin-bottom:18px;' }, [
			E('div', { class: 'nilia-pw2b-topbar', style: 'margin-bottom:12px;padding-bottom:10px;border-bottom:1px solid var(--nilia-border-subtle);' }, [
				E('div', { class: 'nilia-pw2b-stat' }, [
					E('span', { class: 'nilia-pw2b-stat-lbl' }, _('LED Night Schedule (Auto Turn Off)')),
					E('div', { class: 'nilia-qov-nums' }, [this._ledBadge]),
					this._ledMeta
				]),
				E('div', { class: 'nilia-pw2b-controls' }, [
					E('button', {
						type: 'button',
						class: 'btn cbi-button cbi-button-neutral nilia-rf-act-btn',
						click: L.bind(function() {
							this._runLedCmd(['--off'], _('All front-panel LEDs turned off.'));
						}, this)
					}, _('Turn Off LEDs Now')),
					E('button', {
						type: 'button',
						class: 'btn cbi-button cbi-button-neutral nilia-rf-act-btn',
						click: L.bind(function() {
							this._runLedCmd(['--on'], _('Front-panel LEDs restored.'));
						}, this)
					}, _('Restore LEDs Now'))
				])
			]),
			E('div', { class: 'nilia-suite-formgrid' }, [
				E('label', { class: 'nilia-pw2b-autolabel nilia-suite-span2' }, [
					this._enChk,
					E('span', {}, _('Automatically turn off modem LEDs on schedule (cron-backed, zero RAM overhead)'))
				]),
				E('label', { class: 'nilia-suite-field' }, [
					E('span', {}, _('Turn Off Time')),
					this._offIn
				]),
				E('label', { class: 'nilia-suite-field' }, [
					E('span', {}, _('Turn On Time')),
					this._onIn
				]),
				E('label', { class: 'nilia-pw2b-autolabel nilia-suite-span2' }, [
					this._lcdChk,
					E('span', {}, _('Also turn off LCD backlight during night hours'))
				])
			]),
			E('div', { class: 'nilia-pw2b-autorow' }, [
				E('div', { class: 'nilia-pw2b-controls' }, [
					E('button', {
						type: 'button',
						class: 'btn cbi-button cbi-button-positive important nilia-pw2b-btn',
						click: L.bind(function() {
							var en = this._enChk.checked;
							this._runLedCmd([
								'--apply',
								en ? '1' : '0',
								this._offIn.value || '23:00',
								this._onIn.value || '07:00',
								this._lcdChk.checked ? '1' : '0'
							], en
								? _('LED night schedule saved and activated.')
								: _('LED schedule saved (disabled — turn on the switch above to activate).'));
						}, this)
					}, _('Save LED Schedule'))
				])
			])
		]);
	},

	render: function(data) {
		var m, s, o, triggers = [];
		var leds = data[0];
		var plugins = data[1];
		var sched = data[2] || {};

		for (var k in leds)
			for (var i = 0; i < leds[k].triggers.length; i++)
				triggers[i] = leds[k].triggers[i];

		m = new form.Map('system',
			_('<abbr title="Light Emitting Diode">LED</abbr> Configuration'),
			_('Customizes the behaviour of the device <abbr title="Light Emitting Diode">LED</abbr>s if possible.'));

		s = m.section(form.GridSection, 'led', '');
		s.anonymous = true;
		s.addremove = true;
		s.sortable = true;
		s.addbtntitle = _('Add LED action');
		s.nodescriptions = true;

		s.option(form.Value, 'name', _('Name'));

		o = s.option(form.ListValue, 'sysfs', _('<abbr title="Light Emitting Diode">LED</abbr> Name'));
		Object.keys(leds).sort().forEach(function(name) { o.value(name); });

		o = s.option(form.ListValue, 'trigger', _('Trigger'));
		for (var pi = 0; pi < plugins.length; pi++) {
			var plugin = plugins[pi];
			if (plugin.form.kernel == false) {
				o.value(plugin.name, plugin.form.trigger);
			} else if (triggers.indexOf(plugin.name) >= 0) {
				o.value(plugin.name, plugin.form.trigger);
			}
		}
		o.onchange = function(ev, section, value) {
			for (var j = 0; j < plugins.length; j++) {
				if (plugins[j].name === value)
					this.map.findElement('id', 'cbid.system.%s.trigger'.format(section)).nextElementSibling.innerHTML = plugins[j].form.description || '';
			}
		};
		o.load = function(section_id) {
			var trigger = uci.get('system', section_id, 'trigger');
			for (var j = 0; j < plugins.length; j++) {
				if (plugins[j].name === trigger)
					this.description = plugins[j].form.description || ' ';
			}
			return trigger;
		};

		s.addModalOptions = function(sec) {
			for (var j = 0; j < plugins.length; j++)
				plugins[j].form.addFormOptions(sec);
			var opts = sec.getOption();
			var removeIfNoneActive = function(original_remove_fn, section_id) {
				var isAnyActive = false;
				for (var optname in opts) {
					if (opts[optname].ucioption != this.ucioption) continue;
					if (!opts[optname].isActive(section_id)) continue;
					isAnyActive = true;
					break;
				}
				if (!isAnyActive)
					original_remove_fn.call(this, section_id);
			};
			for (var optname in opts) {
				if (!opts[optname].ucioption || optname == opts[optname].ucioption) continue;
				opts[optname].remove = removeIfNoneActive.bind(opts[optname], opts[optname].remove);
			}
		};

		var schedCard = this._buildScheduleCard(sched);
		return m.render().then(function(mapEl) {
			var firstSec = mapEl.querySelector('.cbi-section');
			if (firstSec && firstSec.parentNode) {
				firstSec.parentNode.insertBefore(schedCard, firstSec);
			} else {
				mapEl.appendChild(schedCard);
			}
			return mapEl;
		});
	}
});
