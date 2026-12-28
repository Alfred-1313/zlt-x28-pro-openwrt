'use strict';
'require form';
'require network';

return network.registerProtocol('x28_mipc6', {
	getI18n: function() { return _('X28 5G modem IPv6 (companion of the MIPC interface)'); },
	getIfname: function() { return this._ubus('l3_device') || null; },
	getOpkgPackage: function() { return 'x28-mipc'; },
	isFloating: function() { return false; },
	isVirtual: function() { return false; },
	renderFormOptions: function(section) {
		var option = section.taboption('advanced', form.Flag, 'defaultroute', _('Use default gateway'));
		option.default = '1';
		option = section.taboption('advanced', form.Flag, 'peerdns', _('Use DNS servers advertised by peer'));
		option.default = '1';
		option = section.taboption('advanced', form.Value, 'metric', _('Gateway metric'));
		option.datatype = 'range(0,65535)';
		option.placeholder = '0';
	}
});
