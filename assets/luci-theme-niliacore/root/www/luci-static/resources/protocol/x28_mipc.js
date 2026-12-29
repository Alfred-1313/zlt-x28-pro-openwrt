// SPDX-License-Identifier: GPL-2.0-only
'use strict';
'require form';
'require fs';
'require ui';
'require network';

network.registerPatternVirtual(/^ccmni[0-9]+$/);
[
 ['INVALID_CONFIG', 'Invalid APN, IP type, roaming, operator, cell lock, bands, MTU or routing options'],
 ['NO_SIM_APN', 'No APN is known for this SIM; choose or enter one'],
 ['ROAMING_DISABLED', 'Registered on a roaming network and roaming is off; enable Allow roaming'],
 ['ATTACH_FAILED', 'The modem could not re-attach with this APN and IP type'],
 ['NO_IPV6', 'The network sent no IPv6 prefix'],
 ['VENDOR_WAN_ACTIVE', 'The vendor WAN manager is active; native ownership is not established'],
 ['MODEM_BUSY', 'Another modem operation is in progress'],
 ['MISSING_MODEM_CLI', 'The required MIPC modem utility is unavailable'],
 ['SIM_PIN_LOCKED', 'The SIM requires PIN or PUK handling'],
 ['SIM_NOT_READY', 'The SIM is not ready'],
 ['CONNECT_FAILED', 'The modem could not establish the data connection'],
 ['CONNECT_TIMEOUT', 'The modem did not answer the data call; the radio was restarted and it will retry'],
 ['OPERATOR_FAILED', 'The chosen operator did not register; the modem was set back to automatic'],
 ['CELL_LOCK_FAILED', 'The cell lock did not take effect on the modem'],
 ['BAND_LOCK_FAILED', 'The band lock did not take effect on the modem'],
 ['NETMODE_FAILED', 'The network mode did not take effect on the modem'],
 ['NRBAND_LOCK_FAILED', 'The 5G band lock did not take effect on the modem, or the band tool (x28-nrband) is missing'],
 ['INVALID_REPLY', 'The modem returned an invalid bearer response'],
 ['LINK_NOT_READY', 'The reported bearer device is not up'],
 ['NOTIFY_FAILED', 'The connection could not be reported to netifd'],
 ['CLEANUP_FAILED', 'The new bearer could not be cleaned up; inspect the modem before retrying'],
 ['OWNERSHIP_MISMATCH', 'Bearer ownership could not be verified'],
 ['STATUS_UNAVAILABLE', 'The interface status could not be read'],
 ['DEACTIVATE_FAILED', 'The modem did not confirm bearer teardown'],
 ['PASSTHROUGH_FAILED', 'IPv4 passthrough could not be set up (address on the LAN, or DHCP/firewall failed); see the system log']
].forEach(function(error) { network.registerErrorCode(error[0], _(error[1])); });

// wan6 of the cellular WAN (#648): IPv6 of the bearer that the x28_mipc interface named in its device ('@wan') owns; no options of its own.
network.registerProtocol('x28_mipc6', {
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

return network.registerProtocol('x28_mipc', {
 getI18n: function() { return _('X28 5G modem (MIPC)'); },
 getIfname: function() { return this._ubus('l3_device') || null; },
 getOpkgPackage: function() { return 'x28-mipc'; },
 isFloating: function() { return true; },
 isVirtual: function() { return true; },
 getDevices: function() { return null; },
 containsDevice: function(ifname) {
  var device = this.getIfname();
  return device != null && network.getIfnameOf(ifname) === device;
 },
 renderFormOptions: function(section) {
  var option = section.taboption('general', form.Value, 'apn', _('APN'),
   _('Leave empty to use the SIM\'s APN automatically, pick one of the SIM\'s APNs, or type one. No PAP/CHAP.'));
  option.placeholder = _('Automatic (from SIM)');
  option.validate = function(_section, value) {
   return /^[A-Za-z0-9._-]{0,100}$/.test(value || '') || _('Enter an APN of up to 100 letters, digits, dots, underscores or hyphens.');
  };
  option.load = function(section_id) {
   // x28-apn prints "carrier<TAB>apn<TAB>ipVersion" per APN known for the inserted SIM.
   return fs.exec('/sbin/x28-apn').then(L.bind(function(res) {
    (res.stdout || '').split('\n').forEach(L.bind(function(line) {
     var f = line.split('\t');
     if (f[1]) this.value(f[1], '%s (%s)'.format(f[1], f[0] || _('SIM')));
    }, this));
   }, this)).catch(function() {}).then(L.bind(form.Value.prototype.load, this, section_id));
  };
  option = section.taboption('general', form.ListValue, 'iptype', _('IP type'));
  option.value('3', _('IPv4/IPv6'));
  option.value('1', _('IPv4 only'));
  option.value('2', _('IPv6 only'));
  option.default = '3';
  // Carrier-related vendor settings (roaming now; operator, network mode, bands, PCI lock later) live together here.
  // Every dialog open builds a new section that shares the interface list's tab table (form.js: s.tabs = this.tabs), so the
  // tab can already exist from an earlier open; declaring it again throws, and skipping all options leaves the tab empty and hidden.
  if (!(section.tabs && section.tabs.carrier)) section.tab('carrier', _('Carrier'));
  // One call of the read-only status helper per page load; its lines are "key<TAB>value...".
  var modemStatus = function() {
   return modemStatus.cache || (modemStatus.cache = fs.exec('/sbin/x28-modem-status').then(function(res) {
    var out = { info: [], cells: [] };
    (res.stdout || '').split('\n').forEach(function(line) {
     var f = line.split('\t');
     if (f[0] == 'serving' || f[0] == 'cell' || f[0] == 'nrcell') out.cells.push({ serving: f[0] == 'serving', nr: f[0] == 'nrcell', id: f[1], band: f[2], rsrp: f[3], rsrq: f[4] });
     else if (f[0] == 'nrsig') out.nrsig = f;
     else if (f[0]) out.info.push(f);
    });
    return out;
   }).catch(function(e) {
    ui.addNotification(null, E('p', _('Could not read the modem state: %s').format(e.message || e)), 'danger');
    return { info: [], cells: [] };
   }));
  };
  modemStatus.cache = null;
  option = section.taboption('carrier', form.DummyValue, 'x28status', _('Modem status'));
  option.renderWidget = function() {
   var wrap = E('div', { 'class': 'nilia-modem-card' }, [
    E('div', { 'class': 'nilia-modem-loading' }, _('Reading live modem telemetry...'))
   ]);
   modemStatus().then(function(st) {
    while (wrap.firstChild) wrap.removeChild(wrap.firstChild);
    var ratMap = { lte: '4G LTE', lte_ca: '4G+ (CA)', endc: '4G + 5G (EN-DC)', nr: '5G NR', other: _('Other') };
    var infoMap = {};
    st.info.forEach(function(f) { infoMap[f[0]] = f[1] || '-'; });
    if (!st.info.length && !st.cells.length) {
     wrap.appendChild(E('div', { 'class': 'nilia-modem-loading' }, _('Modem status unavailable')));
     return;
    }
    var regMap = { home: _('Home'), roaming: _('Roaming'), searching: _('Searching'), denied: _('Denied') };
    var lockVal = infoMap.lock || 'off';
    var items = [
     [_('Operator'), infoMap.operator || '-'],
     [_('Network'), ratMap[infoMap.rat] || infoMap.rat || '-'],
     [_('Carrier Aggregation'), infoMap.ca ? infoMap.ca : _('Idle (Single Carrier)')],
     [_('Registration'), regMap[infoMap.registration] || infoMap.registration || '-'],
     [_('APN'), infoMap.apn || '-'],
     [_('Cell lock'), lockVal === 'off' ? _('Off') : lockVal]
    ];
    if (st.nrsig) {
     items.push([_('5G Signal'), 'RSRP %s dBm · RSRQ %s dB'.format(st.nrsig[1], st.nrsig[2])]);
    }
    var grid = E('div', { 'class': 'nilia-modem-grid' }, items.map(function(it) {
     return E('div', { 'class': 'nilia-modem-kv' }, [
      E('span', { 'class': 'nilia-modem-k' }, it[0]),
      E('span', { 'class': 'nilia-modem-v' }, String(it[1]))
     ]);
    }));
    wrap.appendChild(grid);

    if (st.cells.length) {
     var rsrpClass = function(v) {
      var n = parseFloat(v);
      if (isNaN(n)) return 'nilia-rf-pill';
      if (n >= -90) return 'nilia-rf-pill is-good';
      if (n >= -105) return 'nilia-rf-pill is-warn';
      return 'nilia-rf-pill is-bad';
     };
     var cellRows = st.cells.map(function(c) {
      var roleLabel = c.serving ? _('Serving') : (c.nr ? _('5G NR') : _('Neighbor'));
      var roleCls = c.serving ? 'nilia-cell-role is-serving' : (c.nr ? 'nilia-cell-role is-nr' : 'nilia-cell-role');
      return E('tr', { 'class': 'tr' }, [
       E('td', { 'class': 'td' }, E('span', { 'class': roleCls }, roleLabel)),
       E('td', { 'class': 'td nilia-cl-mono', 'dir': 'ltr' }, c.id || '-'),
       E('td', { 'class': 'td nilia-cl-mono', 'dir': 'ltr' }, c.nr ? (String(c.band).indexOf('n') === 0 ? c.band : ('n' + c.band)) : ('B' + c.band)),
       E('td', { 'class': 'td', 'dir': 'ltr' }, c.rsrp == '?' ? '-' : E('span', { 'class': rsrpClass(c.rsrp) }, c.rsrp + ' dBm')),
       E('td', { 'class': 'td nilia-cl-mono', 'dir': 'ltr' }, c.rsrq == '?' ? '-' : (c.rsrq + ' dB'))
      ]);
     });
     wrap.appendChild(E('div', { 'class': 'nilia-modem-cells-wrap' }, [
      E('table', { 'class': 'table nilia-cl-table nilia-modem-cells' }, [
       E('thead', {}, E('tr', { 'class': 'tr table-titles' }, [
        E('th', { 'class': 'th' }, _('Role')),
        E('th', { 'class': 'th' }, _('EARFCN:PCI')),
        E('th', { 'class': 'th' }, _('Band')),
        E('th', { 'class': 'th' }, 'RSRP'),
        E('th', { 'class': 'th' }, 'RSRQ')
       ])),
       E('tbody', {}, cellRows)
      ])
     ]));
    }
   });
   return wrap;
  };
  // Auto-tune (x28-autotune): preserves roaming setting, tests automatic, 4G only and seen 4G bands directly over cellular,
  // shows a ranked results table and lets the user apply & lock the best or any tested candidate (or restore previous settings).
  var tuneRead = function(file) {
   return fs.read(file).catch(function() { return ''; }).then(function(text) { return { stdout: text || '' }; });
  };
  var tuneExec = function() {
   var args = Array.prototype.slice.call(arguments);
   return fs.exec('/sbin/x28-autotune', args).then(function(res) {
    if (res.code) throw new Error((res.stderr || '').trim() || 'exit code %d'.format(res.code));
    return res;
   });
  };
  var tuneLast = function() {
   return fs.exec('/sbin/x28-autotune', ['--last']).then(function(res) {
    if (res && res.stdout && res.stdout.trim()) return res;
    return tuneRead('/tmp/x28-autotune');
   }).catch(function() { return tuneRead('/tmp/x28-autotune'); });
  };
  var parseTune = function(res) {
   var out = { rows: [], best: '', fastest: '' };
   ((res && res.stdout) || '').split('\n').filter(function(l) { return l.trim(); }).forEach(function(l) {
    var f = l.split('\t');
    if (f[0] === 'best') { out.best = f[1] || ''; return; }
    if (f[0] === 'fastest') { out.fastest = f[1] || ''; return; }
    var speedNum = parseFloat(f[1]);
    var err = (f[5] && f[5].indexOf('/') < 0) ? f[5] : '';
    out.rows.push({
     label: f[0] || '',
     speed: isNaN(speedNum) ? 0 : speedNum,
     speedStr: f[1] || '0.0',
     rat: f[2] || '-',
     rsrp: f[3] || '-',
     ca: f[4] || '-',
     samples: f[5] || '-',
     error: err
    });
   });
   if (!out.fastest && out.rows.length) {
    var top = null;
    out.rows.forEach(function(r) { if (r.speed > 0 && (!top || r.speed > top.speed)) top = r; });
    if (top) out.fastest = top.label;
   }
   return out;
  };
  var buildTuneTable = function(parsed, onLock, running) {
   if (!parsed.rows.length) {
    return E('div', { 'class': 'nilia-tune-empty' },
     running ? _('Testing direct cellular speed on each configuration...') : _('No auto-tune results recorded yet.'));
   }
   var ratShort = { lte: '4G', lte_ca: '4G+ CA', endc: '4G+5G', nr: '5G', other: '-' };
   var sortedRows = running ? parsed.rows.slice() : parsed.rows.slice().sort(function(a, b) { return b.speed - a.speed; });
   var tbody = E('tbody', {}, sortedRows.map(function(r) {
    var badges = [];
    if (parsed.best && r.label === parsed.best) {
     badges.push(E('span', { 'class': 'nilia-tune-badge is-active' }, _('Applied')));
    }
    if (parsed.fastest && r.label === parsed.fastest && r.label !== parsed.best) {
     badges.push(E('span', { 'class': 'nilia-tune-badge is-fast' }, _('Fastest')));
    }
    var speedCell = r.error
     ? E('span', { 'class': 'nilia-tune-err' }, r.error === 'refused' ? _('refused this SIM') : _('no connection'))
     : E('span', { 'class': 'nilia-cl-mono', 'dir': 'ltr' }, r.speedStr + ' Mbps');
    var actCell = E('td', { 'class': 'td nilia-cl-actions-col' });
    if (!running && typeof onLock === 'function' && (!r.error || r.label === 'automatic')) {
     var isCur = parsed.best && r.label === parsed.best;
     var btn = E('button', {
      type: 'button',
      class: isCur ? 'btn cbi-button cbi-button-neutral nilia-tune-lock' : 'btn cbi-button cbi-button-apply nilia-tune-lock',
      disabled: isCur ? 'disabled' : null,
      click: function() { onLock(r.label, btn); }
     }, isCur ? _('Locked') : _('Apply & Lock'));
     actCell.appendChild(btn);
    } else {
     actCell.textContent = '-';
    }
    return E('tr', { 'class': 'tr' }, [
     E('td', { 'class': 'td nilia-tune-cfg-cell' }, [
      E('span', { 'class': 'nilia-tune-label', 'dir': 'ltr' }, r.label),
      badges.length ? E('span', { 'class': 'nilia-tune-badges' }, badges) : ''
     ]),
     E('td', { 'class': 'td', 'style': 'white-space:nowrap' }, speedCell),
     E('td', { 'class': 'td nilia-cl-mono', 'dir': 'ltr', 'style': 'white-space:nowrap' }, ratShort[r.rat] || r.rat || '-'),
     E('td', { 'class': 'td nilia-cl-mono', 'dir': 'ltr', 'style': 'white-space:nowrap' }, r.rsrp !== '-' ? (r.rsrp + ' dBm') : '-'),
     E('td', { 'class': 'td nilia-cl-mono', 'dir': 'ltr', 'style': 'white-space:nowrap' }, r.ca || '-'),
     actCell
    ]);
   }));
   return E('div', { 'class': 'nilia-tune-table-wrap' }, [
    E('table', { 'class': 'table nilia-cl-table nilia-tune-table' }, [
     E('thead', {}, E('tr', { 'class': 'tr table-titles' }, [
      E('th', { 'class': 'th' }, _('Configuration')),
      E('th', { 'class': 'th' }, _('Speed')),
      E('th', { 'class': 'th' }, _('Network')),
      E('th', { 'class': 'th', 'data-nilia-no-i18n': '1' }, 'RSRP'),
      E('th', { 'class': 'th', 'data-nilia-no-i18n': '1' }, 'CA'),
      E('th', { 'class': 'th nilia-cl-actions-col' }, _('Action'))
     ])),
     tbody
    ])
   ]);
  };
  var applyCandidateWithFeedback = function(label, btn) {
   if (btn) { btn.disabled = true; btn.textContent = _('Applying...'); }
   return tuneExec('--apply', label).then(function() {
    ui.addNotification(null, E('p', _('Locked carrier settings to "%s". Reloading...').format(label)), 'info');
    window.setTimeout(function() { window.location.reload(); }, 900);
   }).catch(function(e) {
    if (btn) { btn.disabled = false; btn.textContent = _('Apply & Lock'); }
    ui.addNotification(null, E('p', _('Could not apply candidate: %s').format(e.message || e)), 'danger');
   });
  };
  var tuneProgress = function() {
   return fs.exec('/sbin/x28-autotune', ['--progress']).then(function(res) {
    var line = ((res && res.stdout) || '').trim();
    if (!line) return null;
    var f = line.split('\t');
    return {
     pct: Math.max(0, Math.min(100, parseInt(f[0], 10) || 0)),
     step: parseInt(f[1], 10) || 0,
     total: parseInt(f[2], 10) || 0,
     phase: f[3] || '',
     label: f[4] || '',
     started: parseInt(f[5], 10) || 0
    };
   }).catch(function() { return null; });
  };
  var fmtElapsed = function(sec) {
   var s = Math.max(0, Math.floor(sec || 0));
   var m = Math.floor(s / 60);
   var r = s % 60;
   return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r;
  };
  var buildProgressCard = function(prog, parsed, fallbackStartMs) {
   var count = (parsed && parsed.rows) ? parsed.rows.length : 0;
   var total = (prog && prog.total > 0) ? prog.total : Math.max(12, count + 1);
   var step = (prog && prog.step > 0) ? prog.step : Math.min(total, count + 1);
   var pct = prog ? prog.pct : Math.min(92, Math.max(6, Math.round((count / total) * 85) + 6));
   var phase = (prog && prog.phase) ? prog.phase : (count ? 'measure1' : 'init');
   var curLabel = (prog && prog.label) ? prog.label : '';
   var phaseMap = {
    init: _('Initializing modem & pausing proxy...'),
    servers: _('Finding fastest nearby speed-test servers...'),
    scan: _('Scanning cellular operators...'),
    widen: _('Preparing per-EARFCN frequency tests...'),
    connect: curLabel ? _('Connecting to %s...').format(curLabel) : _('Connecting to candidate...'),
    measure1: curLabel ? _('Measuring direct speed (1/2): %s').format(curLabel) : _('Measuring direct cellular speed (1/2)...'),
    measure2: curLabel ? _('Measuring direct speed (2/2): %s').format(curLabel) : _('Measuring direct cellular speed (2/2)...'),
    apply: curLabel ? _('Applying best configuration: %s...').format(curLabel) : _('Applying best configuration...'),
    done: _('Completed')
   };
   var statusText = phaseMap[phase] || _('Testing direct cellular speed on each configuration...');
   var elapsedSec = (prog && prog.started > 0)
    ? Math.max(0, Math.floor(Date.now() / 1000) - prog.started)
    : Math.max(0, Math.floor((Date.now() - (fallbackStartMs || Date.now())) / 1000));
   var topSpeed = 0;
   if (parsed && parsed.rows) {
    parsed.rows.forEach(function(r) { if (r.speed > topSpeed) topSpeed = r.speed; });
   }
   var metaItems = [
    E('span', {}, _('Step %d of %d').format(step, total)),
    E('span', { 'dir': 'ltr' }, _('Elapsed: %s').format(fmtElapsed(elapsedSec)))
   ];
   if (topSpeed > 0) {
    metaItems.push(E('span', { 'class': 'nilia-tune-best-live' }, _('Best so far: %s Mbps').format(topSpeed.toFixed(1))));
   }
   return E('div', { 'class': 'nilia-tune-prog' }, [
    E('div', { 'class': 'nilia-tune-prog-head' }, [
     E('div', { 'class': 'nilia-tune-prog-title' }, [
      E('span', { 'class': 'nilia-tune-dot', 'aria-hidden': 'true' }),
      E('span', {}, statusText)
     ]),
     E('span', { 'class': 'nilia-tune-pct', 'dir': 'ltr' }, pct + '%')
    ]),
    E('div', { 'class': 'nilia-tune-bar-track', 'role': 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(pct) }, [
     E('div', { 'class': 'nilia-tune-bar-fill', 'style': 'transform:scaleX(' + (pct / 100).toFixed(3) + ')' })
    ]),
    E('div', { 'class': 'nilia-tune-prog-meta' }, metaItems)
   ]);
  };
  var showFinishedModal = function(parsed) {
   var summaryText = parsed.best
    ? _('Auto-tune finished. Currently applied: %s. You can lock any tested configuration below or restore your previous settings.').format(parsed.best)
    : _('Auto-tune finished, but no speed-test server responded. You can restore your previous settings.');
   var actions = [];
   if (parsed.fastest && parsed.fastest !== parsed.best) {
    actions.push(E('button', {
     'class': 'btn cbi-button-apply',
     'click': function(ev) { applyCandidateWithFeedback(parsed.fastest, ev.currentTarget); }
    }, _('Apply & Lock Fastest (%s)').format(parsed.fastest)));
   }
   actions.push(E('button', {
    'class': 'btn cbi-button-neutral',
    'click': function() {
     tuneExec('--restore').then(function() { window.location.reload(); }).catch(function(e) {
      ui.addNotification(null, E('p', _('Could not restore: %s').format(e.message || e)), 'danger');
     });
    }
   }, _('Restore Previous')));
   actions.push(E('button', {
    'class': 'btn cbi-button-positive',
    'click': function() { window.location.reload(); }
   }, _('Confirm & Save')));
   ui.showModal(_('Auto-tune Results'), [
    E('p', { 'class': 'nilia-tune-summary' }, summaryText),
    buildTuneTable(parsed, applyCandidateWithFeedback, false),
    E('div', { 'class': 'right' }, actions)
   ]);
  };
  var openRunningModal = function(startJob) {
   var box = E('div', { 'class': 'nilia-tune-modal-body' });
   var fallbackStart = Date.now();
   var stopped = false;
   box.appendChild(buildProgressCard({ pct: 3, step: 0, total: 12, phase: 'init', label: '', started: 0 }, { rows: [] }, fallbackStart));
   var poll = function() {
    return Promise.all([
     tuneRead('/tmp/x28-autotune'),
     tuneRead('/tmp/x28-autotune.state'),
     tuneProgress()
    ]).then(function(all) {
     if (stopped) return;
     var parsed = parseTune(all[0]);
     var state = ((all[1] && all[1].stdout) || '').trim();
     var prog = all[2];
     while (box.firstChild) box.removeChild(box.firstChild);
     box.appendChild(buildProgressCard(prog, parsed, fallbackStart));
     if (parsed.rows.length) {
      box.appendChild(buildTuneTable(parsed, null, true));
     }
     if (state !== 'running') {
      showFinishedModal(parsed);
      return;
     }
     return new Promise(function(resolve) { window.setTimeout(resolve, 2500); }).then(poll);
    });
   };
   ui.showModal(_('Auto-tune running'), [box, E('div', { 'class': 'right' }, [
    E('button', { 'class': 'btn cbi-button-neutral', 'click': function() {
     stopped = true;
     ui.hideModal();
     ui.addNotification(null, E('p', _('Auto-tune continues in the background. You can reopen the Carrier tab anytime to check live progress or lock the winning band.')), 'info');
    } }, _('Run in Background')),
    E('button', { 'class': 'btn cbi-button-negative', 'click': function() {
     stopped = true;
     tuneExec('--stop').catch(function(e) { ui.addNotification(null, E('p', _('Could not restore: %s').format(e.message || e)), 'danger'); }).finally(function() { window.location.reload(); });
    } }, _('Stop and restore'))
   ])]);
   if (startJob) {
    return tuneExec('--start').then(poll).catch(function(e) {
     stopped = true;
     ui.hideModal();
     ui.addNotification(null, E('p', _('Auto-tune could not be started: %s').format(e.message || e)), 'danger');
    });
   }
   return poll();
  };
  option = section.taboption('carrier', form.Button, 'autotune', _('Auto-tune'),
   _('Tests automatic mode, 4G+5G FDD/TDD Carrier Aggregation presets, seen band pairs, and each detected nearby EARFCN directly over the cellular link (bypassing proxy/VPN) while keeping your current roaming setting. After testing, displays a ranked speed table so you can apply and lock the winning band or EARFCN, or restore your previous settings.'));
  option.inputtitle = _('Auto-tune');
  option.inputstyle = 'apply';
  option.onclick = function() {
   return tuneRead('/tmp/x28-autotune.state').then(function(stRes) {
    if (((stRes && stRes.stdout) || '').trim() === 'running') {
     return openRunningModal(false);
    }
    return new Promise(function(resolve) {
     ui.showModal(_('Auto-tune'), [
      E('p', _('This tests your cellular bands directly (keeping your current roaming setting) and briefly drops the connection at each step. When finished, you will see the ranked speed results and can confirm, lock any tested band, or restore your previous settings.')),
      E('div', { 'class': 'right' }, [
       E('button', { 'class': 'btn', 'click': function() { ui.hideModal(); resolve(); } }, _('Cancel')),
       E('button', { 'class': 'btn cbi-button-apply', 'click': function() {
        openRunningModal(true).then(resolve);
       } }, _('Start'))
      ])
     ]);
    });
   });
  };
  option = section.taboption('carrier', form.DummyValue, 'autotune_restore', _('Before auto-tune'),
   _('Puts back the Carrier settings that were in place before the last auto-tune, or lets you apply any tested band from the last run.'));
  option.renderWidget = function() {
   var wrap = E('div', { 'class': 'nilia-tune-history' });
   var liveSlot = E('div', { 'class': 'nilia-tune-live-slot' });
   var tableSlot = E('div', {});
   var restoreBtn = E('button', {
    type: 'button',
    class: 'btn cbi-button cbi-button-neutral',
    click: function() {
     restoreBtn.disabled = true;
     tuneExec('--restore').then(function() { window.location.reload(); }).catch(function(e) {
      restoreBtn.disabled = false;
      ui.addNotification(null, E('p', _('Could not restore: %s').format(e.message || e)), 'danger');
     });
    }
   }, _('Restore'));
   var viewLiveBtn = E('button', {
    type: 'button',
    class: 'btn cbi-button cbi-button-apply',
    style: 'display:none',
    click: function() { openRunningModal(false); }
   }, _('View Live Progress'));
   wrap.appendChild(E('div', { 'class': 'nilia-tune-hist-bar' }, [restoreBtn, viewLiveBtn]));
   wrap.appendChild(liveSlot);
   wrap.appendChild(tableSlot);
   var inlineStart = Date.now();
   var refreshInline = function(isFirst) {
    if (!isFirst && !document.body.contains(wrap)) return;
    Promise.all([
     tuneRead('/tmp/x28-autotune.state'),
     tuneLast(),
     tuneProgress()
    ]).then(function(all) {
     if (!isFirst && !document.body.contains(wrap)) return;
     var state = ((all[0] && all[0].stdout) || '').trim();
     var parsed = parseTune(all[1]);
     var prog = all[2];
     while (liveSlot.firstChild) liveSlot.removeChild(liveSlot.firstChild);
     while (tableSlot.firstChild) tableSlot.removeChild(tableSlot.firstChild);
     if (state === 'running') {
      viewLiveBtn.style.display = '';
      liveSlot.appendChild(buildProgressCard(prog, parsed, inlineStart));
      if (parsed.rows.length) tableSlot.appendChild(buildTuneTable(parsed, null, true));
      window.setTimeout(function() { refreshInline(false); }, 3000);
     } else {
      viewLiveBtn.style.display = 'none';
      if (parsed.rows.length) tableSlot.appendChild(buildTuneTable(parsed, applyCandidateWithFeedback, false));
     }
    });
   };
   refreshInline(true);
   return wrap;
  };
  option = section.taboption('carrier', form.Flag, 'roaming', _('Allow roaming'),
   _('Connect while registered on a partner network. Off by default, like the vendor setting.'));
  option.default = '0';
  // Network selection: Automatic or Manual. The mode is not stored; the UCI option `plmn` is (set = manual).
  option = section.taboption('carrier', form.ListValue, 'opmode', _('Network selection'),
   _('Automatic registers on the best network. Manual lets you search for networks and choose one; if it does not register, the modem goes back to automatic.'));
  option.value('auto', _('Automatic'));
  option.value('manual', _('Manual'));
  option.default = 'auto';
  option.cfgvalue = function(section_id) {
   try {
    if (window.sessionStorage.getItem('x28_opmode') === 'manual') {
     window.sessionStorage.removeItem('x28_opmode');
     return 'manual';
    }
   } catch (e) {}
   return this.map.data.get(this.map.config, section_id, 'plmn') ? 'manual' : 'auto';
  };
  option.write = function() {};
  option.remove = function() {};
  option = section.taboption('carrier', form.Button, 'plmnscan', _('Search networks'),
   _('Takes ~1–2 minutes and briefly drops cellular data; reconnects automatically and reloads the Network list when finished.'));
  option.depends('opmode', 'manual');
  option.inputtitle = _('Scan');
  option.onclick = function(ev) {
   var btn = (ev && ev.currentTarget) ? ev.currentTarget : null;
   var startedAt = Date.now();
   var setBtn = function(txt) { if (btn) btn.textContent = txt; };
   var poll = function() {
    var elapsed = Math.floor((Date.now() - startedAt) / 1000);
    if (elapsed > 315) {
     setBtn(_('Scan'));
     ui.addNotification(null, E('p', _('Network scan timed out after 5 minutes. Reload the page to check any cached results.')), 'warning');
     return;
    }
    setBtn(_('Scanning... %ds').format(elapsed));
    return fs.exec('/sbin/x28-plmn-scan', ['--state']).then(function(res) {
     var st = (res.stdout || '').trim();
     if (st === 'done') {
      try { window.sessionStorage.setItem('x28_opmode', 'manual'); } catch (e) {}
      setBtn(_('Found — reloading...'));
      window.location.reload();
      return;
     }
     if (st === 'failed' || st === 'idle') {
      setBtn(_('Scan'));
      ui.addNotification(null, E('p', _('Network scan did not return results. Ensure the SIM is ready and try again.')), 'warning');
      return;
     }
     return new Promise(function(resolve) { window.setTimeout(resolve, 3000); }).then(poll);
    }).catch(function() {
     return new Promise(function(resolve) { window.setTimeout(resolve, 3000); }).then(poll);
    });
   };
   setBtn(_('Starting scan...'));
   return fs.exec('/sbin/x28-plmn-scan', ['--start']).then(function() {
    return new Promise(function(resolve) { window.setTimeout(resolve, 2000); });
   }).then(poll).catch(function(e) {
    setBtn(_('Scan'));
    ui.addNotification(null, E('p', _('The network search could not be started: %s').format(e.message || e)), 'danger');
   });
  };
  option = section.taboption('carrier', form.ListValue, 'plmn', _('Network'),
   _('Networks found by the last search. Search first if the list is empty.'));
  option.depends('opmode', 'manual');
  option.rmempty = false;
  option.validate = function(_section, value) {
   return /^[0-9]{5,6}$/.test(value || '') || _('Search for networks and pick one.');
  };
  option.load = function(section_id) {
   // x28-plmn-scan --last prints "plmn<TAB>name<TAB>act<TAB>status" per network (status 1 available, 2 current, 3 forbidden).
   var status = { '1': _('available'), '2': _('current'), '3': _('forbidden') };
   this.value('', _('-- search first --'));
   return fs.exec('/sbin/x28-plmn-scan', ['--last']).then(L.bind(function(res) {
    (res.stdout || '').split('\n').forEach(L.bind(function(line) {
     var f = line.split('\t');
     if (f[0]) this.value(f[0], '%s%s, %s'.format(f[0], f[1] && f[1] !== f[0] ? ' ' + f[1] : '', status[f[3]] || _('unknown')));
    }, this));
   }, this)).catch(function() {}).then(L.bind(function() {
    var cur = this.map.data.get(this.map.config, section_id, 'plmn');
    if (cur && !(cur in this.keylist.reduce(function(o, k) { o[k] = 1; return o; }, {}))) this.value(cur, cur);
    return form.Value.prototype.load.call(this, section_id);
   }, this));
  };
  // Radio technology (mipc_wan_cli nw_set_rat). SA/NSA and TDD/FDD are separate controls and not offered yet.
  option = section.taboption('carrier', form.ListValue, 'netmode', _('Network mode'),
   _('Which radio technologies the modem may use. The modem re-registers when this changes. If there is no service afterwards, set it back to Automatic: it is not undone for you.'));
  option.value('auto', _('Automatic (4G and 5G)'));
  option.value('4g', _('4G only'));
  option.value('5g', _('5G only'));
  option.default = 'auto';
  // 4G band lock (AT+EPBSE). The list is this modem's supported LTE bands.
  option = section.taboption('carrier', form.ListValue, 'lteband_mode', _('4G band lock'),
   _('Restrict which LTE bands the modem may use. The modem re-registers when this changes. If there is no service afterwards, remove the lock: it is not undone for you.'));
  option.value('none', _('No lock'));
  option.value('allow', _('Only the selected bands'));
  option.value('deny', _('All except the selected bands'));
  option.default = 'none';
  option = section.taboption('carrier', form.MultiValue, 'lteband_list', _('4G bands'));
  option.depends('lteband_mode', 'allow');
  option.depends('lteband_mode', 'deny');
  [[1, '2100 FDD'], [3, '1800 FDD'], [5, '850 FDD'], [7, '2600 FDD'], [8, '900 FDD'], [20, '800 FDD'], [28, '700 FDD'],
   [32, '1500 SDL'], [38, '2600 TDD'], [40, '2300 TDD'], [41, '2500 TDD'], [42, '3500 TDD'], [43, '3700 TDD']
  ].forEach(function(b) { option.value(String(b[0]), 'B' + b[0] + ' (' + b[1] + ' MHz)'); });
  option.rmempty = false;
  option.validate = function(_section, value) {
   return (value && value.length > 0) || _('Select at least one band.');
  };
  // 5G band lock (x28-nrband over MIPC). The list is this modem's supported NR bands.
  option = section.taboption('carrier', form.ListValue, 'nrband_mode', _('5G band lock'),
   _('Restrict which 5G (NR) bands the modem may use. 5G NSA also needs its 4G anchor band. The modem re-registers when this changes. If there is no service afterwards, remove the lock: it is not undone for you.'));
  option.value('none', _('No lock'));
  option.value('allow', _('Only the selected bands'));
  option.value('deny', _('All except the selected bands'));
  option.default = 'none';
  option.load = function(section_id) {
   return modemStatus().then(L.bind(function(st) {
    if (st.info.some(function(f) { return f[0] == 'nrband_tool' && f[1] == 'missing'; }))
     this.description = _('The band tool (x28-nrband) is not installed on this router: a 5G band lock will fail until it is. No lock is always safe.');
   }, this)).then(L.bind(form.Value.prototype.load, this, section_id));
  };
  option = section.taboption('carrier', form.MultiValue, 'nrband_list', _('5G bands'));
  option.depends('nrband_mode', 'allow');
  option.depends('nrband_mode', 'deny');
  [[1, '2100 FDD'], [3, '1800 FDD'], [5, '850 FDD'], [7, '2600 FDD'], [8, '900 FDD'], [20, '800 FDD'], [28, '700 FDD'],
   [38, '2600 TDD'], [40, '2300 TDD'], [41, '2500 TDD'], [77, '3700 TDD'], [78, '3500 TDD']
  ].forEach(function(b) { option.value(String(b[0]), 'n' + b[0] + ' (' + b[1] + ' MHz)'); });
  option.rmempty = false;
  option.validate = function(_section, value) {
   return (value && value.length > 0) || _('Select at least one band.');
  };

  // Cell lock. Supports detected-cell selection OR one/multiple manual EARFCN + optional PCI entries (space-separated in UCI `celllock`).
  var detectedCellIds = [];
  var manualEntriesMap = {};
  var manualCommitMap = {};
  var parseCellList = function(raw) {
   return String(raw || '').trim().split(/\s+/).filter(function(tok) {
    return /^([0-9]{1,5})(:([0-9]{1,3}))?$/.test(tok);
   });
  };
  option = section.taboption('carrier', form.ListValue, 'cellmode', _('Cell lock'),
   _('Lock the modem to a 4G LTE frequency (EARFCN) or exact cell (EARFCN + PCI). Multiple manual entries are tried in priority order if the top cell loses service.'));
  option.value('none', _('No lock'));
  option.value('lock', _('Lock to detected cell'));
  option.value('manual', _('Manual EARFCN / PCI (1 or multiple)'));
  option.default = 'none';
  option.forcewrite = true;
  option.cfgvalue = function(section_id) {
   var cur = String(this.map.data.get(this.map.config, section_id, 'celllock') || '').trim();
   if (!cur) return 'none';
   var list = parseCellList(cur);
   if (list.length > 1 || cur.indexOf(':') < 0) return 'manual';
   if (detectedCellIds.length > 0 && detectedCellIds.indexOf(list[0]) < 0) return 'manual';
   return 'lock';
  };
  option.validate = function(section_id, value) {
   if (value === 'manual') {
    if (typeof manualCommitMap[section_id] === 'function') {
     var pendingErr = manualCommitMap[section_id]();
     if (pendingErr) return pendingErr;
    }
    var list = manualEntriesMap[section_id] || [];
    return list.length > 0 || _('Add at least one EARFCN (+ optional PCI) entry.');
   }
   return true;
  };
  option.write = function(section_id, value) {
   if (value === 'none') {
    this.map.data.unset(this.map.config, section_id, 'celllock');
   } else if (value === 'manual') {
    var list = manualEntriesMap[section_id] || [];
    if (list.length > 0) this.map.data.set(this.map.config, section_id, 'celllock', list.join(' '));
    else this.map.data.unset(this.map.config, section_id, 'celllock');
   }
  };
  option.remove = function(section_id) {
   this.map.data.unset(this.map.config, section_id, 'celllock');
  };

  option = section.taboption('carrier', form.ListValue, 'celllock', _('Detected cell'),
   _('Cells the modem sees right now as EARFCN:PCI (band, signal). Reload to refresh.'));
  option.depends('cellmode', 'lock');
  option.rmempty = false;
  option.remove = function() {};
  option.validate = function(_section, value) {
   var m = /^([0-9]{1,5}):([0-9]{1,3})$/.exec(value || '');
   return (m && +m[1] <= 46589 && +m[2] <= 511) || _('Select a cell.');
  };
  option.load = function(section_id) {
   this.value('', _('-- select a cell --'));
   return modemStatus().then(L.bind(function(st) {
    detectedCellIds = [];
    st.cells.filter(function(c) { return !c.nr; }).forEach(L.bind(function(c) {
     detectedCellIds.push(c.id);
     this.value(c.id, '%s (band %s, %s dBm)%s'.format(c.id, c.band, c.rsrp, c.serving ? ' ' + _('serving') : ''));
    }, this));
    var cur = String(this.map.data.get(this.map.config, section_id, 'celllock') || '').trim();
    var list = parseCellList(cur);
    if (list.length === 1 && list[0].indexOf(':') >= 0 && this.keylist.indexOf(list[0]) < 0) this.value(list[0], list[0]);
   }, this)).then(L.bind(form.Value.prototype.load, this, section_id));
  };

  var manualOpt = section.taboption('carrier', form.DummyValue, 'celllock_manual', _('EARFCN & PCI list'),
   _('Enter EARFCN (0–46589) and optional Cell ID / PCI (0–511) on one line, then click Add. Leave PCI blank to lock by EARFCN frequency only.'));
  manualOpt.depends('cellmode', 'manual');
  manualOpt.renderWidget = function(section_id) {
   var cur = this.map.data.get(this.map.config, section_id, 'celllock') || '';
   manualEntriesMap[section_id] = parseCellList(cur);
   var entries = manualEntriesMap[section_id];

   var earfcnInput = E('input', {
    type: 'number',
    min: '0',
    max: '46589',
    class: 'cbi-input-text nilia-cl-input',
    placeholder: _('EARFCN (0–46589)'),
    'aria-label': _('EARFCN')
   });
   var pciInput = E('input', {
    type: 'number',
    min: '0',
    max: '511',
    class: 'cbi-input-text nilia-cl-input',
    placeholder: _('PCI / Cell ID (optional)'),
    'aria-label': _('PCI')
   });
   var errBox = E('div', { class: 'nilia-cl-err', style: 'display:none' });
   var tbody = E('tbody', {});
   var table = E('table', { class: 'table nilia-cl-table' }, [
    E('thead', {}, E('tr', { class: 'tr table-titles' }, [
     E('th', { class: 'th' }, '#'),
     E('th', { class: 'th' }, _('EARFCN')),
     E('th', { class: 'th' }, _('PCI (Cell ID)')),
     E('th', { class: 'th' }, _('Mode')),
     E('th', { class: 'th nilia-cl-actions-col' }, _('Actions'))
    ])),
    tbody
   ]);

   var renderRows = function() {
    while (tbody.firstChild) tbody.removeChild(tbody.firstChild);
    if (!entries.length) {
     tbody.appendChild(E('tr', { class: 'tr placeholder' }, [
      E('td', { class: 'td', colspan: '5' }, _('No entries added yet. Enter EARFCN (+ optional PCI) above and click Add.'))
     ]));
     return;
    }
    entries.forEach(function(tok, idx) {
     var parts = tok.split(':');
     var ef = parts[0];
     var pci = parts.length > 1 ? parts[1] : '';
     var upBtn = E('button', {
      type: 'button',
      class: 'btn cbi-button cbi-button-neutral nilia-cl-act',
      title: _('Move up'),
      'aria-label': _('Move up'),
      click: function() {
       if (idx > 0) {
        var tmp = entries[idx - 1]; entries[idx - 1] = entries[idx]; entries[idx] = tmp;
        renderRows();
       }
      }
     }, '↑');
     if (idx === 0) upBtn.disabled = true;
     var dnBtn = E('button', {
      type: 'button',
      class: 'btn cbi-button cbi-button-neutral nilia-cl-act',
      title: _('Move down'),
      'aria-label': _('Move down'),
      click: function() {
       if (idx < entries.length - 1) {
        var tmp = entries[idx + 1]; entries[idx + 1] = entries[idx]; entries[idx] = tmp;
        renderRows();
       }
      }
     }, '↓');
     if (idx === entries.length - 1) dnBtn.disabled = true;
     var delBtn = E('button', {
      type: 'button',
      class: 'btn cbi-button nilia-cl-act nilia-cl-del',
      title: _('Delete'),
      'aria-label': _('Delete'),
      click: function() {
       entries.splice(idx, 1);
       renderRows();
      }
     }, '×');
     tbody.appendChild(E('tr', { class: 'tr' }, [
      E('td', { class: 'td nilia-cl-num' }, String(idx + 1)),
      E('td', { class: 'td nilia-cl-mono' }, ef),
      E('td', { class: 'td nilia-cl-mono' }, pci ? pci : _('Any')),
      E('td', { class: 'td' }, E('span', { class: 'nilia-cl-badge' }, pci ? _('EARFCN + PCI') : _('EARFCN only'))),
      E('td', { class: 'td nilia-cl-actions-col' }, E('div', { class: 'nilia-cl-actions' }, [upBtn, dnBtn, delBtn]))
     ]));
    });
   };

   var addEntry = function() {
    var efRaw = String(earfcnInput.value || '').trim();
    var pciRaw = String(pciInput.value || '').trim();
    if (!/^[0-9]{1,5}$/.test(efRaw) || +efRaw > 46589) {
     var msg = _('EARFCN must be a number between 0 and 46589.');
     errBox.textContent = msg;
     errBox.style.display = 'block';
     earfcnInput.focus();
     return msg;
    }
    var ef = String(+efRaw);
    var tok = ef;
    if (pciRaw !== '') {
     if (!/^[0-9]{1,3}$/.test(pciRaw) || +pciRaw > 511) {
      var pmsg = _('PCI (Cell ID) must be between 0 and 511, or leave blank.');
      errBox.textContent = pmsg;
      errBox.style.display = 'block';
      pciInput.focus();
      return pmsg;
     }
     tok = ef + ':' + String(+pciRaw);
    }
    errBox.style.display = 'none';
    if (entries.indexOf(tok) >= 0) {
     var dmsg = _('This entry is already in the list.');
     errBox.textContent = dmsg;
     errBox.style.display = 'block';
     return dmsg;
    }
    entries.push(tok);
    earfcnInput.value = '';
    pciInput.value = '';
    renderRows();
    return null;
   };

   manualCommitMap[section_id] = function() {
    var efRaw = String(earfcnInput.value || '').trim();
    var pciRaw = String(pciInput.value || '').trim();
    if (efRaw === '' && pciRaw === '') return null;
    return addEntry();
   };

   var onEnter = function(ev) { if (ev.key === 'Enter') { ev.preventDefault(); addEntry(); } };
   earfcnInput.addEventListener('keydown', onEnter);
   pciInput.addEventListener('keydown', onEnter);

   var addBtn = E('button', {
    type: 'button',
    class: 'btn cbi-button cbi-button-add nilia-cl-add',
    click: addEntry
   }, _('Add'));

   renderRows();
   return E('div', { class: 'nilia-cl-wrap' }, [
    E('div', { class: 'nilia-cl-row' }, [earfcnInput, pciInput, addBtn]),
    errBox,
    table
   ]);
  };
  manualOpt.validate = function(section_id) {
   var list = manualEntriesMap[section_id] || [];
   return list.length > 0 || _('Add at least one EARFCN (+ optional PCI) entry.');
  };
  option = section.taboption('advanced', form.Value, 'mtu', _('MTU'));
  option.datatype = 'range(576,1500)';
  option.placeholder = '1500';
  option = section.taboption('advanced', form.Flag, 'defaultroute', _('Use default gateway'));
  option.default = '1';
  option = section.taboption('advanced', form.Flag, 'peerdns', _('Use DNS servers advertised by peer'));
  option.default = '1';
  option = section.taboption('advanced', form.DynamicList, 'dns', _('Use custom DNS servers'));
  option.depends('peerdns', '0');
  option.datatype = 'ipaddr';
  option = section.taboption('advanced', form.Value, 'metric', _('Gateway metric'));
  option.datatype = 'range(0,65535)';
  option.placeholder = '0';
  option = section.taboption('advanced', form.Value, 'passthrough_mac', _('IPv4 passthrough to'),
   _('Gives this LAN device the cellular IPv4 address by DHCP, like the stock bridge mode: the X28 keeps no public IPv4 address, ' +
     'the device gets all incoming IPv4 traffic and needs its own firewall. Renew its DHCP lease after saving. Empty = off.'));
  option.datatype = 'macaddr';
  option.placeholder = _('Off');
  option.depends('iptype', '3');
  option.depends('iptype', '1');
  option.load = function(section_id) {
   return network.getHostHints().then(L.bind(function(hints) {
    hints.getMACHints().forEach(L.bind(function(h) { this.value(h[0], h[1] ? '%s (%s)'.format(h[0], h[1]) : h[0]); }, this));
   }, this)).catch(function() {}).then(L.bind(form.Value.prototype.load, this, section_id));
  };
 }
});
