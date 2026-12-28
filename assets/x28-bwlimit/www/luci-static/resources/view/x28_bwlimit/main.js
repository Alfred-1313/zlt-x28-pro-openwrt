'use strict';
'require view';
'require form';
'require uci';

return view.extend({
	load: function() {
		return uci.load('x28_bwlimit');
	},

	render: function() {
		var m, s, o;

		m = new form.Map('x28_bwlimit', _('Bandwidth Limits & QoS'),
			_('Per-IP download & upload Mbps speed limits (kernel HTB + IFB) and anti-lag fq_codel QoS on the cellular WAN. Unlimited LAN devices remain at full Wi-Fi 6 speed.'));

		s = m.section(form.NamedSection, 'global', 'settings', _('Global QoS Settings'));
		s.addremove = false;
		s.anonymous = false;

		o = s.option(form.Flag, 'enabled', _('Enable Bandwidth Limits & QoS'));
		o.rmempty = false;
		o.default = '1';

		o = s.option(form.Flag, 'fq_codel_wan', _('Anti-Lag QoS (fq_codel on WAN)'),
			_('Reduces bufferbloat and lag spikes during gaming or calls when another device downloads at full speed.'));
		o.rmempty = false;
		o.default = '1';

		o = s.option(form.Value, 'lan_if', _('LAN Bridge Interface'));
		o.default = 'br-lan';
		o.rmempty = false;

		s = m.section(form.GridSection, 'rule', _('Per-IP Speed Limits'),
			_('Add a device IP (Tip: assign a Static Lease under Network -> DHCP and DNS first so the IP stays fixed). Set 0 to leave download or upload unlimited.'));
		s.addremove = true;
		s.anonymous = true;
		s.sortable = true;

		o = s.option(form.Flag, 'enabled', _('Enable'));
		o.rmempty = false;
		o.default = '1';
		o.editable = true;

		o = s.option(form.Value, 'comment', _('Device / Remark'));
		o.placeholder = 'Living Room TV';

		o = s.option(form.Value, 'ip', _('IPv4 Address'));
		o.datatype = 'ip4addr';
		o.rmempty = false;
		o.placeholder = '192.168.70.150';

		o = s.option(form.Value, 'down_mbps', _('Download (Mbps)'));
		o.datatype = 'ufloat';
		o.default = '15';
		o.placeholder = '15';

		o = s.option(form.Value, 'up_mbps', _('Upload (Mbps)'));
		o.datatype = 'ufloat';
		o.default = '5';
		o.placeholder = '5';

		return m.render();
	}
});
