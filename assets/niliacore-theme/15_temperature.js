'use strict';
'require baseclass';
'require rpc';

var callGetSensors = rpc.declare({
	object: 'luci.proton-temp',
	method: 'getSensors',
	expect: { sensors: [] }
});

function tempBar(tempC, peakC) {
	var clamped = Math.max(0, Math.min(100, tempC));
	var state = tempC >= 78 ? 'hot' : (tempC >= 68 ? 'warm' : 'cool');
	var label = state === 'hot' ? 'Hot' : (state === 'warm' ? 'Warm' : 'Cool');
	var title = peakC != null
		? '%.1f °C (Peak %.1f °C · %s)'.format(tempC, peakC, label)
		: '%.1f °C (%s)'.format(tempC, label);

	return E('div', {
		'class': 'cbi-progressbar',
		'data-temp-state': state,
		'title': title
	}, E('div', { 'style': 'width:%.1f%%'.format(clamped) }));
}

function pickGroupMax(byName, names) {
	var best = null;
	for (var i = 0; i < names.length; i++) {
		var s = byName[names[i]];
		if (!s) continue;
		if (!best || s.temp > best.temp)
			best = s;
	}
	return best;
}

return baseclass.extend({
	title: _('Thermal Sensors'),

	load: function() {
		return L.resolveDefault(callGetSensors(), []);
	},

	render: function(sensors) {
		if (!Array.isArray(sensors) || sensors.length === 0)
			return null;

		var valid = [];
		var byName = {};
		for (var i = 0; i < sensors.length; i++) {
			var s = sensors[i];
			if (!s || typeof s.temp !== 'number') continue;
			if (s.temp <= -50000 || s.temp >= 150000) continue;
			valid.push(s);
			if (s.name) byName[s.name] = s;
		}

		if (valid.length === 0)
			return null;

		var curatedSpec = [
			[ 'SoC Peak', [ 'soc_max' ] ],
			[ 'CPU Cluster', [ 'cpu_little0', 'cpu_little1', 'cpu_little2', 'cpu_little3', 'cpu_big0' ] ],
			[ '5G NR Baseband', [ 'md_5g' ] ],
			[ '4G LTE Baseband', [ 'md_4g' ] ],
			[ '5G / LTE RF Power Amp', [ 'nrpa_ntc', 'ltepa_ntc', 'rf_ntc' ] ],
			[ 'PMIC & Memory', [ 'pmic', 'dramc', 'soc_dram_ntc' ] ]
		];

		var rows = [];
		for (var g = 0; g < curatedSpec.length; g++) {
			var hit = pickGroupMax(byName, curatedSpec[g][1]);
			if (hit)
				rows.push({ label: curatedSpec[g][0], temp: hit.temp / 1000, peak: typeof hit.peak === 'number' ? hit.peak / 1000 : null });
		}

		if (rows.length === 0) {
			for (var k = 0; k < Math.min(6, valid.length); k++) {
				rows.push({
					label: valid[k].name || ('Sensor ' + (k + 1)),
					temp: valid[k].temp / 1000,
					peak: typeof valid[k].peak === 'number' ? valid[k].peak / 1000 : null
				});
			}
		}

		var table = E('table', { 'class': 'table' });
		for (var r = 0; r < rows.length; r++) {
			table.appendChild(E('tr', { 'class': 'tr' }, [
				E('td', { 'class': 'td left', 'width': '33%' }, [ rows[r].label ]),
				E('td', { 'class': 'td left' }, [ tempBar(rows[r].temp, rows[r].peak) ])
			]));
		}

		return table;
	}
});
