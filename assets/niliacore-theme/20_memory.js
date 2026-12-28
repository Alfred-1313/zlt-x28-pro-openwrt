'use strict';
'require baseclass';
'require rpc';

var callSystemInfo = rpc.declare({
	object: 'system',
	method: 'info'
});

function progressbar(value, max, byte, isSwap) {
	var vn = parseInt(value) || 0,
	    mn = parseInt(max) || 100,
	    fv = byte ? String.format('%1024.2mB', vn) : vn,
	    fm = byte ? String.format('%1024.2mB', mn) : mn,
	    pc = mn > 0 ? Math.floor((100 / mn) * vn) : 0;

	var widthPct = pc;
	var title = '%s / %s (%d%%)'.format(fv, fm, pc);

	if (isSwap && (pc === 0 || vn < 1048576)) {
		widthPct = 0;
		title = 'Empty — %s / %s (0%%)'.format(fv, fm);
	}

	return E('div', {
		'class': 'cbi-progressbar',
		'data-percent': String(widthPct),
		'title': title
	}, E('div', { 'style': 'width:%.2f%%'.format(widthPct) }));
}

return baseclass.extend({
	title: _('Memory'),

	load: function() {
		return L.resolveDefault(callSystemInfo(), {});
	},

	render: function(systeminfo) {
		var mem = L.isObject(systeminfo.memory) ? systeminfo.memory : {},
		    swap = L.isObject(systeminfo.swap) ? systeminfo.swap : {};

		var fields = [
			_('Total Available'), (mem.available) ? mem.available : (mem.total && mem.free && mem.buffered) ? mem.free + mem.buffered : null, mem.total, false,
			_('Used'), (mem.total && mem.free) ? (mem.total - mem.free) : null, mem.total, false
		];

		if (mem.buffered)
			fields.push(_('Buffered'), mem.buffered, mem.total, false);

		if (mem.cached)
			fields.push(_('Cached'), mem.cached, mem.total, false);

		if (swap.total > 0) {
			var swapUsed = Math.max(0, (swap.total || 0) - (swap.free || 0));
			fields.push('SWAP', swapUsed, swap.total, true);
		}

		var table = E('table', { 'class': 'table' });

		for (var i = 0; i < fields.length; i += 4) {
			table.appendChild(E('tr', { 'class': 'tr' }, [
				E('td', { 'class': 'td left', 'width': '33%' }, [ fields[i] ]),
				E('td', { 'class': 'td left' }, [
					(fields[i + 1] != null) ? progressbar(fields[i + 1], fields[i + 2], true, fields[i + 3]) : '?'
				])
			]));
		}

		return table;
	}
});
