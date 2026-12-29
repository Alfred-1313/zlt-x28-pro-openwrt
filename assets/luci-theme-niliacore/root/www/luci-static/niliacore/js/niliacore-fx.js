(function () {
    'use strict';
    document.documentElement.classList.add('js');

    var SVG_NS = 'http://www.w3.org/2000/svg';
    var ICON_BASE = '/luci-static/niliacore/icons/';
    var ICON_VER = '';
    var SIGNAL_MAP = {
        'none': 'proton-signal-none.svg',
        '0': 'proton-signal-000-000.svg',
        '000-000': 'proton-signal-000-000.svg',
        '0-25': 'proton-signal-000-025.svg',
        '000-025': 'proton-signal-000-025.svg',
        '25-50': 'proton-signal-025-050.svg',
        '025-050': 'proton-signal-025-050.svg',
        '50-75': 'proton-signal-050-075.svg',
        '050-075': 'proton-signal-050-075.svg',
        '75-100': 'proton-signal-075-100.svg',
        '075-100': 'proton-signal-075-100.svg'
    };
    var SIGNAL_RE = /\/luci-static\/(?:resources|proton2025|niliacore)\/icons\/(?:proton-)?signal-(none|0|000-000|0-25|000-025|25-50|025-050|50-75|050-075|75-100|075-100)\.(png|svg)(\?.*)?$/i;
    var DEVICE_RE = /\/luci-static\/resources\/icons\/(ethernet|wifi|bridge|tunnel|wireguard|switch|alias|vlan|vrf|port_up|port_down|loading|mobile|radio)(_disabled)?\.(png|gif|svg)$/i;
    var THEME_ICON_RE = /\/luci-static\/(?:proton2025|niliacore)\/icons\/proton-(ethernet|tunnel|bridge|vlan|alias|switch|mobile|wifi|radio|wireguard|vrf|port_up|port_down|loading)(_disabled)?\.svg(\?.*)?$/i;

    var TRACES = [
        'M875 -8 V70 L960 155 V300',
        'M891 -8 V62 L978 149 V300',
        'M907 -8 V54 L996 143 V300',
        'M955 21 V77 L1015 137 V300',
        'M1435 -8 V29 L1340 124 H1200',
        'M1463 -8 V29 L1350 142 H1200',
        'M1620 52 H1510 L1400 162 H1200',
        'M1620 73 H1517 L1408 182 H1200',
        'M1620 94 H1526 L1420 200 H1200',
        'M1620 115 H1535 L1432 218 H1200',
        'M1620 192 H1552 L1480 264 H1200',
        'M1563 288 H1490 L1440 338 H1200',
        'M1620 418 H1546 L1483 355 H1200',
        'M1620 437 H1538 L1475 374 H1200',
        'M1620 456 H1530 L1467 393 H1200',
        'M1620 475 H1522 L1460 413 H1200',
        'M1620 572 H1561 L1450 461 H1200',
        'M1620 590 H1552 L1442 480 H1200',
        'M1554 660 H1515 L1372 517 H1200',
        'M1493 740 V679 L1353 539 H1200',
        'M1468 740 V681 L1344 557 H1200',
        'M1407 704 V647 L1335 575 H1200',
        'M1194 740 V681 L1267 608 V500',
        'M1174 740 V673 L1247 600 V500',
        'M1154 740 V665 L1227 592 V500',
        'M1050 699 V668 L1108 610 V500',
        'M753 740 V684 L842 595 V470',
        'M736 740 V676 L824 588 V470',
        'M719 740 V668 L806 581 V470',
        'M475 740 L590 625 H704 L810 519 H950',
        'M440 740 L573 607 H695 L802 500 H950',
        'M404 740 L555 589 H686 L793 482 H950',
        'M615 560 H688 L785 463 H950',
        'M646 450 H707 L778 379 H950',
        'M680 278 H721 L791 208 H950',
        'M546 -8 L653 99 H709 L792 182 H950',
        'M575 -8 L664 81 H718 L801 164 H950',
        'M604 -8 L675 63 H727 L810 146 H950'
    ];

    function injectCircuit() {
        if (!document.body || document.querySelector('.nilia-circuit')) return;
        var svg = document.createElementNS(SVG_NS, 'svg');
        svg.setAttribute('class', 'nilia-circuit');
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('viewBox', '0 0 1600 720');
        svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');

        for (var i = 0; i < TRACES.length; i++) {
            var d = TRACES[i];
            var g = document.createElementNS(SVG_NS, 'g');
            var p = document.createElementNS(SVG_NS, 'path');
            p.setAttribute('d', d);
            g.appendChild(p);

            var coords = d.slice(1).split(' ');
            var x = Number(coords[0]);
            var y = Number(coords[1]);
            if (x < 1600 && y > 0 && y < 720) {
                var c = document.createElementNS(SVG_NS, 'circle');
                c.setAttribute('cx', String(x));
                c.setAttribute('cy', String(y));
                c.setAttribute('r', '3');
                g.appendChild(c);
            }
            if (i % 4 === 2) {
                var pulse = document.createElementNS(SVG_NS, 'path');
                pulse.setAttribute('class', 'pulse');
                pulse.setAttribute('d', d);
                pulse.setAttribute('pathLength', '100');
                pulse.style.animationDelay = '-' + (i * 0.56).toFixed(2) + 's';
                g.appendChild(pulse);
            }
            svg.appendChild(g);
        }
        document.body.insertBefore(svg, document.body.firstChild);
    }

    function remapSingleIcon(img) {
        if (!img || img.tagName !== 'IMG') return;
        var raw = img.getAttribute('src') || '';
        if (!raw) return;

        var sm = raw.match(SIGNAL_RE);
        if (sm && SIGNAL_MAP[sm[1]]) {
            var nextSig = ICON_BASE + SIGNAL_MAP[sm[1]] + ICON_VER;
            if (raw !== nextSig) img.setAttribute('src', nextSig);
            return;
        }

        var dm = raw.match(DEVICE_RE);
        if (dm) {
            var iconName = dm[1].toLowerCase();
            var suffix = dm[2] || '';
            var ctx = img.closest('.ifacebox, .ifacebadge, td, .td');
            var ctxText = ctx ? (ctx.textContent || '') : '';

            if ((iconName === 'ethernet' || iconName === 'tunnel') && /\bccmni\d*\b|\bwwan\b/i.test(ctxText)) {
                iconName = 'mobile';
            } else if (iconName === 'wifi' && /\b(radio_\dg|ra\d+|rai\d+|apcli\w*)\b/i.test(ctxText) && !img.closest('table.assoclist')) {
                iconName = 'radio';
            }

            var nextDev = ICON_BASE + 'proton-' + iconName + suffix + '.svg' + ICON_VER;
            if (raw !== nextDev) img.setAttribute('src', nextDev);
            return;
        }

        var pm = raw.match(THEME_ICON_RE);
        if (pm && (raw.indexOf('/proton2025/') !== -1 || pm[3] !== ICON_VER)) {
            var pName = pm[1].toLowerCase();
            var pSuf = pm[2] || '';
            var pCtx = img.closest('.ifacebox, .ifacebadge, td, .td');
            var pText = pCtx ? (pCtx.textContent || '') : '';
            if ((pName === 'ethernet' || pName === 'tunnel') && /\bccmni\d*\b|\bwwan\b/i.test(pText)) {
                pName = 'mobile';
            }
            var target = ICON_BASE + 'proton-' + pName + pSuf + '.svg' + ICON_VER;
            if (raw !== target) img.setAttribute('src', target);
        }
    }

    function remapIcons(root) {
        if (!root) return;
        if (root.tagName === 'IMG') {
            remapSingleIcon(root);
            return;
        }
        if (typeof root.querySelectorAll !== 'function') return;
        var imgs = root.querySelectorAll('img[src*="/luci-static/resources/icons/"], img[src*="/luci-static/proton2025/icons/"], img[src*="/luci-static/niliacore/icons/"]');
        for (var i = 0; i < imgs.length; i++) {
            remapSingleIcon(imgs[i]);
        }
    }

    function syncThemeButtonLabels() {
        var isLight = document.documentElement.getAttribute('data-theme') === 'light';
        var isFa = document.documentElement.lang === 'fa' || document.documentElement.dir === 'rtl';
        var label = isFa
            ? (isLight ? 'تغییر به حالت تیره' : 'تغییر به حالت روشن')
            : (isLight ? 'Switch to dark mode' : 'Switch to light mode');
        var btns = document.querySelectorAll('.nilia-theme-btn');
        for (var i = 0; i < btns.length; i++) {
            btns[i].setAttribute('aria-label', label);
            btns[i].setAttribute('data-nilia-tip', label);
            btns[i].removeAttribute('title');
        }
    }

    function applyTheme(next) {
        var root = document.documentElement;
        var isLight = next === 'light';
        var bg = isLight ? '#f4f6f9' : '#0a0c10';
        root.setAttribute('data-theme', isLight ? 'light' : 'dark');
        root.setAttribute('data-darkmode', isLight ? 'false' : 'true');
        root.style.colorScheme = isLight ? 'light' : 'dark';
        root.style.setProperty('background-color', bg);
        try { localStorage.setItem('proton-theme-mode', next); } catch (e) {}
        var metaTheme = document.querySelector('meta[name="theme-color"]');
        if (metaTheme) metaTheme.setAttribute('content', bg);
        syncThemeButtonLabels();
    }

    function buildThemeButton(extraClass) {
        var btn = document.createElement('button');
        btn.dataset.niliaBound = '1';
        btn.className = extraClass ? ('nilia-theme-btn ' + extraClass) : 'nilia-theme-btn';
        btn.type = 'button';
        btn.innerHTML =
            '<svg class="nilia-sun" viewBox="0 0 24 24" aria-hidden="true">' +
                '<path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41m0-14.14-1.41 1.41M6.34 17.66l-1.41 1.41M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0"/>' +
            '</svg>' +
            '<svg class="nilia-moon" viewBox="0 0 24 24" aria-hidden="true">' +
                '<path d="M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z"/>' +
            '</svg>';

        var curLight = document.documentElement.getAttribute('data-theme') === 'light';
        var isFa = document.documentElement.lang === 'fa' || document.documentElement.dir === 'rtl';
        var label = isFa
            ? (curLight ? 'تغییر به حالت تیره' : 'تغییر به حالت روشن')
            : (curLight ? 'Switch to dark mode' : 'Switch to light mode');
        btn.setAttribute('aria-label', label);
        btn.setAttribute('data-nilia-tip', label);

        btn.addEventListener('mouseenter', syncThemeButtonLabels);
        btn.addEventListener('focus', syncThemeButtonLabels);

        btn.addEventListener('click', function (ev) {
            ev.preventDefault();
            ev.stopPropagation();
            var root = document.documentElement;
            var next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
            var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            if (reduce || typeof document.startViewTransition !== 'function') {
                applyTheme(next);
                return;
            }
            var rect = btn.getBoundingClientRect();
            var x = rect.left + rect.width / 2;
            var y = rect.top + rect.height / 2;
            var radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
            root.style.setProperty('--theme-origin', x + 'px ' + y + 'px');
            root.style.setProperty('--theme-radius', Math.ceil(radius) + 'px');
            var tr = document.startViewTransition(function () { applyTheme(next); });
            if (tr && tr.ready && tr.ready.catch) tr.ready.catch(function () {});
        });

        return btn;
    }

    function upgradeThemeButton() {
        var orig = document.querySelector('#proton-mode-toggle, #indicators button[title*="Theme Mode"], #menubar button[aria-label*="Theme Mode"], .proton-theme-toggle');
        if (orig) {
            if (orig.dataset.niliaBound === '1') return true;
            var btn = buildThemeButton('');
            orig.parentNode.replaceChild(btn, orig);
            return true;
        }
        var existing = document.querySelector('.nilia-theme-btn');
        if (existing) {
            syncThemeButtonLabels();
            return true;
        }
        if (document.querySelector('.login-theme-toggle')) return true;
        var card = document.querySelector('.login-card') || document.querySelector('.login-container');
        if (card) {
            if (!document.querySelector('.nilia-login-theme-btn')) {
                card.appendChild(buildThemeButton('nilia-login-theme-btn'));
            }
            return true;
        }
        return false;
    }

    function injectSignature() {
        if (document.querySelector('.login-footer .nilia-credit-wrap')) return;
        var host = document.querySelector('.proton-footer')
            || document.querySelector('.login-footer')
            || document.querySelector('.login-powered')
            || document.querySelector('.proton-login-footer')
            || document.querySelector('footer');
        if (!host || host.querySelector('.nilia-credit-wrap')) return;
        var wrap = document.createElement('div');
        wrap.className = 'nilia-credit-wrap';
        wrap.innerHTML =
            '<div class="nilia-credit-pill">' +
                '<a class="nilia-credit-author" href="https://parham.id.ir/" target="_blank" rel="noopener noreferrer" data-nilia-tip="Parham Ghafouri — parham.id.ir">' +
                    '<svg class="nilia-credit-monogram" viewBox="0 0 32 32" aria-hidden="true">' +
                        '<rect class="nilia-brand-mark-bg" width="32" height="32" rx="8"/>' +
                        '<path class="nilia-brand-mark-fg" d="M9.5 22.5V9.8L22.5 22.2V14.8" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' +
                        '<circle class="nilia-brand-mark-dot" cx="22.5" cy="9.5" r="2.4"/>' +
                    '</svg>' +
                    '<span class="nilia-credit-sub">Engineered by</span>' +
                    '<span>Parham Ghafouri</span>' +
                '</a>' +
                '<span class="nilia-credit-sep" aria-hidden="true"></span>' +
                '<a class="nilia-credit-social" href="https://www.linkedin.com/in/parhaam/" target="_blank" rel="noopener noreferrer" data-nilia-tip="LinkedIn" aria-label="Parham Ghafouri on LinkedIn">' +
                    '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M4 2h16a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2ZM5 9h3v10H5zm1.5-4.9a1.75 1.75 0 1 0 0 3.5 1.75 1.75 0 0 0 0-3.5ZM10 9v10h3v-4.9c0-3.2 3.3-3.3 3.3 0V19h3v-5.8c0-5.3-4.6-5.1-6.3-3V9Z"/></svg>' +
                '</a>' +
                '<a class="nilia-credit-social" href="https://t.me/parhaam" target="_blank" rel="noopener noreferrer" data-nilia-tip="Telegram" aria-label="Parham Ghafouri on Telegram">' +
                    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22.6 4.1c.25-1.28-.52-1.8-1.63-1.35L2.2 10.06c-1.58.64-1.48 1.55-.18 1.96l4.8 1.49 11.05-7.03c.54-.32.83-.05.4.36l-9 8.14-.35 4.84c.52 0 .76-.22 1.03-.49l2.4-2.31 4.98 3.66c.96.54 1.65.27 1.89-.94Z"/></svg>' +
                '</a>' +
            '</div>';
        host.appendChild(wrap);
    }

    /* Clean duplicate browser title tooltips & promote [title]/[data-tooltip] globally to glass popovers */
    var TIP_SELECTORS = [
        'button[title]',
        '.btn[title]',
        '.cbi-button[title]',
        'input[type="submit"][title]',
        'input[type="button"][title]',
        '#indicators [title]',
        '.cbi-title-ref[title]',
        'abbr[title]',
        '.zonebadge[title]',
        '.ifacebadge[title]',
        '.port-status-link[data-tooltip]',
        '[data-tooltip]',
        '.nilia-footer-ver[title]',
        '.proton-log-btn[title]',
        '.proton-log-stat[title]',
        '.nilia-proc-actions button[title]',
        '.drag-handle[title]',
        '[data-proton-system-action][title]'
    ].join(', ');

    var KEEP_TIP_SELECTOR = '.cbi-section-actions button, .cbi-section-actions .btn, .nilia-pw-reveal, #indicators [data-indicator], #indicators button, #menubar button, abbr, .zonebadge, .ifacebadge, .nilia-footer-ver, .proton-log-btn, .proton-log-stat, .drag-handle, [data-proton-system-action], .port-status-link';

    function syncPasswordButtonState(b, inp) {
        var visible = inp.type === 'text';
        var tip = visible ? 'Hide password' : 'Show password';
        b.classList.toggle('is-visible', visible);
        b.setAttribute('aria-pressed', visible ? 'true' : 'false');
        b.setAttribute('aria-label', tip);
        b.setAttribute('data-nilia-tip', tip);
        b.removeAttribute('title');
        var openSvg = b.querySelector('.nilia-eye-open');
        var offSvg = b.querySelector('.nilia-eye-off');
        if (openSvg) openSvg.style.display = visible ? 'none' : 'block';
        if (offSvg) offSvg.style.display = visible ? 'block' : 'none';
    }

    function upgradePasswordRevealButtons(root) {
        if (!root || typeof root.querySelectorAll !== 'function') return;
        var candidates = root.querySelectorAll('.control-group > button.cbi-button-neutral, .control-group > button.btn, button.nilia-pw-reveal, button[title*="Reveal"], button[title*="hide password"], button[aria-label*="Reveal"]');
        for (var i = 0; i < candidates.length; i++) {
            var btn = candidates[i];
            var group = btn.closest('.control-group');
            var prev = btn.previousElementSibling;
            var input = (prev && prev.tagName === 'INPUT') ? prev : (group ? group.querySelector('input[type="password"], input.cbi-input-password, input[data-nilia-pw="1"]') : null);
            if (!input) continue;
            if (btn.dataset.niliaPwReveal === '1') {
                syncPasswordButtonState(btn, input);
                continue;
            }
            var rawTxt = (btn.textContent || '').trim();
            var rawTitle = (btn.getAttribute('title') || btn.getAttribute('aria-label') || btn.getAttribute('data-nilia-tip') || '').trim();
            var isReveal = (input.type === 'password') || input.classList.contains('cbi-input-password') || rawTxt === '∗' || rawTxt === '*' || rawTxt === '•' || /reveal|hide password|show password/i.test(rawTitle);
            if (!isReveal) continue;

            btn.dataset.niliaPwReveal = '1';
            input.dataset.niliaPw = '1';
            btn.classList.add('nilia-pw-reveal');
            btn.setAttribute('type', 'button');
            btn.removeAttribute('title');
            btn.innerHTML =
                '<svg class="nilia-eye-open" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
                    '<path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z"/>' +
                    '<circle cx="12" cy="12" r="3"/>' +
                '</svg>' +
                '<svg class="nilia-eye-off" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
                    '<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/>' +
                    '<path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c6 0 9.5 7 9.5 7a13.16 13.16 0 0 1-1.67 2.68"/>' +
                    '<path d="M6.61 6.61A13.526 13.526 0 0 0 2.5 12s3.5 7 9.5 7a9.74 9.74 0 0 0 5.39-1.61"/>' +
                    '<line x1="2" y1="2" x2="22" y2="22"/>' +
                '</svg>';

            (function (b, inp) {
                var sync = function () { syncPasswordButtonState(b, inp); };
                sync();
                requestAnimationFrame(sync);
                setTimeout(sync, 50);
                b.addEventListener('click', function () {
                    setTimeout(sync, 0);
                    requestAnimationFrame(sync);
                });
            })(btn, input);
        }
    }

    function upgradePollIndicator(root) {
        var scope = (root && typeof root.querySelectorAll === 'function') ? root : document;
        var hasPollApi = !!(window.L && window.L.Poll && Array.isArray(window.L.Poll.queue));
        var hasTasks = hasPollApi ? (window.L.Poll.queue.length > 0) : true;
        var els = scope.querySelectorAll('#indicators [data-indicator="poll-status"]');
        for (var i = 0; i < els.length; i++) {
            var el = els[i];
            if (!hasTasks) {
                if (el.getAttribute('data-poll-empty') !== '1') el.setAttribute('data-poll-empty', '1');
                el.setAttribute('aria-hidden', 'true');
                continue;
            }
            if (el.hasAttribute('data-poll-empty')) el.removeAttribute('data-poll-empty');
            el.removeAttribute('aria-hidden');
            var styleAttr = (el.getAttribute('data-style') || '').toLowerCase();
            var isActive = (hasPollApi && typeof window.L.Poll.active === 'function')
                ? !!window.L.Poll.active()
                : (styleAttr ? (styleAttr === 'active') : true);
            var isFa = document.documentElement.lang === 'fa' || document.documentElement.dir === 'rtl';
            var nextState = isActive ? 'active' : 'paused';
            var nextTip = isFa
                ? (isActive ? 'بروزرسانی خودکار فعال — برای توقف کلیک کنید' : 'بروزرسانی خودکار متوقف — برای ادامه کلیک کنید')
                : (isActive ? 'Auto-refresh active — click to pause' : 'Auto-refresh paused — click to resume');
            if (el.getAttribute('role') !== 'button') {
                el.setAttribute('role', 'button');
                el.setAttribute('tabindex', '0');
            }
            if (!el.dataset.niliaPollKey) {
                el.dataset.niliaPollKey = '1';
                el.addEventListener('keydown', function (ev) {
                    if (ev.key === 'Enter' || ev.key === ' ') {
                        ev.preventDefault();
                        el.click();
                    }
                });
            }
            if (el.getAttribute('data-poll-state') !== nextState) {
                el.setAttribute('data-poll-state', nextState);
            }
            if (el.getAttribute('data-nilia-tip') !== nextTip) {
                el.setAttribute('data-nilia-tip', nextTip);
            }
            if (el.getAttribute('aria-label') !== nextTip) {
                el.setAttribute('aria-label', nextTip);
            }
            if (el.hasAttribute('title')) {
                el.removeAttribute('title');
            }
        }
        var indWrap = document.getElementById('indicators');
        if (indWrap) {
            var hasVisible = false;
            for (var j = 0; j < indWrap.children.length; j++) {
                var ch = indWrap.children[j];
                if (ch.getAttribute('data-poll-empty') !== '1' && ch.getAttribute('aria-hidden') !== 'true') {
                    hasVisible = true;
                    break;
                }
            }
            if (hasVisible) indWrap.classList.remove('nilia-indicators-empty');
            else indWrap.classList.add('nilia-indicators-empty');
        }
    }

    function sanitizeTooltips(root) {
        if (!root || typeof root.querySelectorAll !== 'function') return;

        var navLinks = root.querySelectorAll('#menubar a[title], #mainmenu a[title], #tabmenu a[title]');
        for (var n = 0; n < navLinks.length; n++) {
            var a = navLinks[n];
            var t = (a.getAttribute('title') || '').trim();
            var txt = (a.textContent || '').trim();
            if (!t || t.toLowerCase() === txt.toLowerCase()) {
                a.removeAttribute('title');
            }
        }

        var tipEls = root.querySelectorAll(TIP_SELECTORS);
        for (var i = 0; i < tipEls.length; i++) {
            var el = tipEls[i];
            if (el.getAttribute('data-indicator') === 'poll-status') continue;
            var rawTitle = (el.getAttribute('title') || '').trim();
            var rawDt = (el.getAttribute('data-tooltip') || '').trim();
            var raw = rawTitle || rawDt;
            if (!raw) {
                if (el.hasAttribute('title')) el.removeAttribute('title');
                if (el.hasAttribute('data-tooltip')) el.removeAttribute('data-tooltip');
                continue;
            }
            var visibleTxt = (el.tagName === 'INPUT' ? (el.value || '') : (el.textContent || '')).replace(/\s+/g, ' ').trim();
            var forceKeep = !visibleTxt || (typeof el.matches === 'function' && el.matches(KEEP_TIP_SELECTOR));
            if (!forceKeep && visibleTxt.toLowerCase() === raw.toLowerCase()) {
                el.removeAttribute('title');
                if (el.hasAttribute('data-tooltip')) el.removeAttribute('data-tooltip');
                continue;
            }
            el.setAttribute('data-nilia-tip', raw);
            if (!el.getAttribute('aria-label') && !visibleTxt) {
                el.setAttribute('aria-label', raw);
            }
            if (el.hasAttribute('title')) el.removeAttribute('title');
            if (el.hasAttribute('data-tooltip')) el.removeAttribute('data-tooltip');
        }
    }

    var tipEl = null;
    var tipOwner = null;
    var tipHideTimer = 0;

    function ensureTooltipEl() {
        if (tipEl && document.body.contains(tipEl)) return tipEl;
        tipEl = document.createElement('div');
        tipEl.id = 'nilia-tooltip';
        tipEl.className = 'nilia-tooltip';
        tipEl.setAttribute('role', 'tooltip');
        tipEl.setAttribute('aria-hidden', 'true');
        tipEl.addEventListener('pointerenter', function () {
            if (tipHideTimer) { clearTimeout(tipHideTimer); tipHideTimer = 0; }
        });
        tipEl.addEventListener('pointerleave', function () {
            scheduleHideTooltip();
        });
        document.body.appendChild(tipEl);
        return tipEl;
    }

    function hideTooltip() {
        if (tipHideTimer) { clearTimeout(tipHideTimer); tipHideTimer = 0; }
        if (tipOwner) {
            if (tipOwner.getAttribute('aria-describedby') === 'nilia-tooltip') {
                tipOwner.removeAttribute('aria-describedby');
            }
            tipOwner = null;
        }
        if (tipEl) {
            tipEl.classList.remove('is-open');
            tipEl.setAttribute('aria-hidden', 'true');
        }
    }

    function scheduleHideTooltip() {
        if (tipHideTimer) clearTimeout(tipHideTimer);
        tipHideTimer = setTimeout(hideTooltip, 90);
    }

    function showTooltip(target) {
        if (!target) return;
        var text = (target.getAttribute('data-nilia-tip') || '').trim();
        if (!text) return;
        if (tipHideTimer) { clearTimeout(tipHideTimer); tipHideTimer = 0; }

        var el = ensureTooltipEl();
        tipOwner = target;
        if (!target.getAttribute('aria-describedby')) {
            target.setAttribute('aria-describedby', 'nilia-tooltip');
        }

        el.textContent = '';
        var m = text.match(/^(.*?)\s*\(([^()]{1,14})\)$/);
        if (m && m[1]) {
            var span = document.createElement('span');
            span.textContent = m[1].trim();
            var kbd = document.createElement('kbd');
            kbd.textContent = m[2].trim();
            el.appendChild(span);
            el.appendChild(kbd);
        } else {
            el.textContent = text;
        }

        el.style.left = '-9999px';
        el.style.top = '-9999px';
        el.setAttribute('aria-hidden', 'false');
        el.classList.add('is-open');

        var tr = target.getBoundingClientRect();
        var er = el.getBoundingClientRect();
        var pad = 10;
        var gap = 8;
        var placeBelow = (tr.top - er.height - gap) < pad;
        var top = placeBelow ? (tr.bottom + gap) : (tr.top - er.height - gap);
        var left = tr.left + (tr.width - er.width) / 2;
        left = Math.max(pad, Math.min(window.innerWidth - er.width - pad, left));
        top = Math.max(pad, Math.min(window.innerHeight - er.height - pad, top));

        el.style.left = Math.round(left) + 'px';
        el.style.top = Math.round(top) + 'px';
        el.dataset.placement = placeBelow ? 'bottom' : 'top';
    }

    function initTooltipDelegation() {
        if (document._niliaTipBound) return;
        document._niliaTipBound = true;

        document.addEventListener('pointerover', function (e) {
            var target = e.target && e.target.closest ? e.target.closest('[data-nilia-tip]') : null;
            if (target) {
                showTooltip(target);
            }
        }, true);

        document.addEventListener('pointerout', function (e) {
            var target = e.target && e.target.closest ? e.target.closest('[data-nilia-tip]') : null;
            if (target && target === tipOwner) {
                var rel = e.relatedTarget;
                if (rel && (target.contains(rel) || (tipEl && tipEl.contains(rel)))) return;
                scheduleHideTooltip();
            }
        }, true);

        document.addEventListener('focusin', function (e) {
            var target = e.target && e.target.closest ? e.target.closest('[data-nilia-tip]') : null;
            if (target) showTooltip(target);
        }, true);

        document.addEventListener('focusout', function (e) {
            if (tipOwner && e.target === tipOwner) hideTooltip();
        }, true);

        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape') hideTooltip();
        });

        window.addEventListener('scroll', hideTooltip, { passive: true, capture: true });
        document.addEventListener('click', hideTooltip, true);
    }

    /* Protect critical MT6890 vendor NVRAM partitions from accidental Unmount clicks */
    function protectVendorMounts() {
        var page = (document.body && document.body.dataset && document.body.dataset.page) || '';
        if (page !== 'admin-system-mounts') return;
        var rows = document.querySelectorAll('#view .table .tr, #view table tr');
        for (var i = 0; i < rows.length; i++) {
            var txt = rows[i].textContent || '';
            if (/\/mnt\/vendor\/(nvcfg|nvdata|nvram|protect_f|protect_s|persist)\b|\/productinfo\b/i.test(txt)) {
                var btn = rows[i].querySelector('button, .cbi-button');
                if (btn && btn.dataset.niliaProtected !== '1') {
                    btn.dataset.niliaProtected = '1';
                    btn.disabled = true;
                    btn.className = 'cbi-button nilia-protected-badge';
                    btn.textContent = 'Protected (5G NVRAM)';
                    btn.setAttribute('data-nilia-tip', 'Critical MT6890 modem RF/IMEI calibration partition');
                    btn.removeAttribute('title');
                }
            }
        }
    }

    function syncSpaSectionHeading() {
        var mc = document.getElementById('maincontent');
        var vp = document.getElementById('view');
        if (!mc || !vp) return;
        var page = (document.body && document.body.dataset && document.body.dataset.page) || '';
        var topLabels = {
            status: 'Status',
            system: 'System',
            services: 'Services',
            network: 'Network',
            vpn: 'VPN',
            statistics: 'Statistics'
        };
        var parts = page.split('-');
        var secKey = parts[0] === 'admin' ? parts[1] : parts[0];
        var expected = topLabels[secKey] || '';
        var viewHasH2 = !!vp.querySelector('h2');
        var kids = mc.children;
        for (var i = 0; i < kids.length; i++) {
            var el = kids[i];
            if (el === vp) break;
            if (el.tagName === 'H1' || el.tagName === 'H2') {
                if (viewHasH2) {
                    el.style.display = 'none';
                } else if (expected) {
                    el.style.display = '';
                    el.textContent = expected;
                }
            }
        }
    }

        /* Make Realtime Graphs -> Connections table scroll container keyboard-accessible */
    function upgradeInterfaceStatusHeaders() {
        var page = (document.body && document.body.dataset && document.body.dataset.page) || '';
        if (page !== 'admin-network-network') return;
        var rows = document.querySelectorAll('#cbi-network .cbi-section-table-row[data-sid]');
        for (var i = 0; i < rows.length; i++) {
            var row = rows[i];
            if (!row.querySelector('.ifacebox-head')) continue;
            var infoTd = row.querySelector('td:nth-child(2)');
            var text = infoTd ? (infoTd.textContent || '') : '';
            var hasErr = /(?:Error|خطا)\s*:|Unsupported protocol|Not present|پروتکل پشتیبانی|وجود ندارد/i.test(text);
            var hasUp = /(?:Uptime|IPv4|IPv6|مدت روشن بودن|آی‌پی ۴|آی‌پی ۶)\s*:/i.test(text);
            var isDisabled = /Interface is disabled|Not connected|رابط غیرفعال|متصل نیست/i.test(text);
            var state = hasErr ? 'error' : ((hasUp && !isDisabled) ? 'up' : 'down');
            if (row.getAttribute('data-nilia-iface-live') !== state) {
                row.setAttribute('data-nilia-iface-live', state);
            }
            if (infoTd) {
                var spans = infoTd.querySelectorAll('span');
                for (var j = 0; j < spans.length; j++) {
                    var st = spans[j].textContent || '';
                    var isErrLine = /^\s*(Error:|خطا:)/i.test(st);
                    if (isErrLine && !spans[j].classList.contains('nilia-iface-err-line')) {
                        spans[j].classList.add('nilia-iface-err-line');
                    } else if (!isErrLine && spans[j].classList.contains('nilia-iface-err-line')) {
                        spans[j].classList.remove('nilia-iface-err-line');
                    }
                }
            }
        }
    }

    /* Replace cryptic MediaTek kernel bearer name (ccmni1, ccmni0...) with a clear user-facing label in WAN cards & modals */
    function humanizeModemDeviceNames() {
        var isFa = document.documentElement.dir === 'rtl' || (document.documentElement.lang || '').toLowerCase().indexOf('fa') === 0;
        var friendly = isFa ? 'مودم 5G/LTE' : '5G/LTE Modem';
        var containers = document.querySelectorAll('.ifacebox-body, #wan-ifc-status, #wan6-ifc-status, #modal_overlay .ifacebadge.large');
        for (var i = 0; i < containers.length; i++) {
            var el = containers[i];
            if (el.closest('#cbi-network-device')) continue;
            var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null, false);
            var node;
            while ((node = walker.nextNode())) {
                var val = node.nodeValue || '';
                var m = val.match(/\bccmni\d+\b/);
                if (m) {
                    var parent = node.parentElement;
                    if (parent && !parent.hasAttribute('data-nilia-raw-dev')) {
                        parent.setAttribute('data-nilia-raw-dev', m[0]);
                        parent.setAttribute('data-nilia-tip', m[0]);
                    }
                    node.nodeValue = val.replace(/\bccmni\d+\b/g, friendly);
                }
            }
            var tagged = el.querySelectorAll('[data-nilia-raw-dev]');
            for (var k = 0; k < tagged.length; k++) {
                var t = tagged[k];
                var curTxt = t.textContent || '';
                if (isFa && curTxt.indexOf('5G/LTE Modem') !== -1) {
                    t.textContent = curTxt.replace(/5G\/LTE Modem/g, friendly);
                } else if (!isFa && curTxt.indexOf('مودم 5G/LTE') !== -1) {
                    t.textContent = curTxt.replace(/مودم 5G\/LTE/g, friendly);
                }
            }
        }
    }

    function enhanceConnectionsScroll() {
        var page = (document.body && document.body.dataset && document.body.dataset.page) || '';
        if (page !== 'admin-status-realtime-connections') return;
        var tbl = document.querySelector('#view #connections') || document.querySelector('#view .cbi-section-node .table');
        var node = tbl ? tbl.closest('.cbi-section-node') : null;
        if (!node) return;
        if (!node.classList.contains('nilia-conn-scroll')) {
            node.classList.add('nilia-conn-scroll');
        }
        if (node.getAttribute('tabindex') !== '0') {
            node.setAttribute('tabindex', '0');
        }
        if (node.getAttribute('role') !== 'region') {
            node.setAttribute('role', 'region');
        }
        if (node.getAttribute('aria-label') !== 'Active network connections') {
            node.setAttribute('aria-label', 'Active network connections');
        }
    }

    var TALL_SCROLL_PAGES = {
        'admin-system-startup': true,
        'admin-status-processes': true,
        'admin-system-opkg': true,
        'admin-system-package-manager': true
    };

    function enhanceScrollableTables() {
        var page = (document.body && document.body.dataset && document.body.dataset.page) || '';
        if (page === 'admin-status-iptables') return;
        var root = document.getElementById('view') || document.getElementById('maincontent');
        if (!root) return;
        var tables = root.querySelectorAll('table.table, div.table, table.cbi-section-table, div.cbi-section-table');
        for (var i = 0; i < tables.length; i++) {
            var tbl = tables[i];
            if (!tbl.parentNode) continue;
            if (tbl.id === 'connections') continue;
            if (tbl.classList.contains('proton-system-table')) continue;
            if (tbl.closest('.nilia-table-scroll, .nilia-conn-scroll, #modal_overlay, [data-chain]')) continue;
            if (tbl.querySelector('.cbi-dropdown, .lv-dropdown, .dl-dropdown, .v-dropdown')) continue;
            var rows = tbl.querySelectorAll(':scope > .tr:not(.table-titles):not(.cbi-section-table-titles):not(.placeholder), :scope > tr:not(.table-titles):not(.cbi-section-table-titles):not(.placeholder), :scope > tbody > tr:not(.table-titles):not(.cbi-section-table-titles):not(.placeholder)');
            if (rows.length <= 8) continue;
            var wrap = document.createElement('div');
            wrap.className = TALL_SCROLL_PAGES[page] ? 'nilia-table-scroll nilia-table-scroll-tall' : 'nilia-table-scroll';
            wrap.setAttribute('tabindex', '0');
            wrap.setAttribute('role', 'region');
            wrap.setAttribute('aria-label', 'Scrollable data table');
            tbl.parentNode.insertBefore(wrap, tbl);
            wrap.appendChild(tbl);
        }
    }

    function observeDynamicDom() {
        var root = document.body;
        if (!root || root.dataset.niliaObserved === '1') return;
        root.dataset.niliaObserved = '1';
        var rafPending = false;
        var observer = new MutationObserver(function (mutations) {
            for (var i = 0; i < mutations.length; i++) {
                var m = mutations[i];
                if (m.type === 'attributes' && m.target && m.target.tagName === 'IMG') {
                    remapSingleIcon(m.target);
                } else if (m.addedNodes && m.addedNodes.length) {
                    for (var j = 0; j < m.addedNodes.length; j++) {
                        if (m.addedNodes[j].nodeType === 1) {
                            remapIcons(m.addedNodes[j]);
                        }
                    }
                }
            }
            if (!rafPending) {
                rafPending = true;
                requestAnimationFrame(function () {
                    rafPending = false;
                    upgradeThemeButton();
                    upgradePasswordRevealButtons(document);
                    upgradePollIndicator(document);
                    sanitizeTooltips(document);
                    syncSpaSectionHeading();
                    protectVendorMounts();
                    upgradeInterfaceStatusHeaders();
                    humanizeModemDeviceNames();
                    enhanceConnectionsScroll();
                    enhanceScrollableTables();
                });
            }
        });
        observer.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['src', 'title', 'data-tooltip', 'data-style', 'type'] });
    }

    function boot() {
        injectCircuit();
        injectSignature();
        initTooltipDelegation();
        remapIcons(document);
        upgradePasswordRevealButtons(document);
        upgradePollIndicator(document);
        sanitizeTooltips(document);
        syncSpaSectionHeading();
        protectVendorMounts();
        upgradeInterfaceStatusHeaders();
        humanizeModemDeviceNames();
        enhanceConnectionsScroll();
        enhanceScrollableTables();
        observeDynamicDom();

        var onSpa = function () {
            hideTooltip();
            upgradeInterfaceStatusHeaders();
            humanizeModemDeviceNames();
            enhanceConnectionsScroll();
            enhanceScrollableTables();
            setTimeout(function () {
                syncSpaSectionHeading();
                remapIcons(document);
                upgradePasswordRevealButtons(document);
                upgradePollIndicator(document);
                sanitizeTooltips(document);
                protectVendorMounts();
                upgradeInterfaceStatusHeaders();
                humanizeModemDeviceNames();
                enhanceConnectionsScroll();
                enhanceScrollableTables();
            }, 60);
        };
        window.addEventListener('proton-spa-navigated', onSpa);
        window.addEventListener('niliacore-spa-navigated', onSpa);
        document.addEventListener('poll-start', function () { upgradePollIndicator(document); });
        document.addEventListener('poll-stop', function () { upgradePollIndicator(document); });

        if (!upgradeThemeButton()) {
            var tries = 0;
            var timer = setInterval(function () {
                tries++;
                injectSignature();
                remapIcons(document);
                upgradePasswordRevealButtons(document);
                upgradePollIndicator(document);
                sanitizeTooltips(document);
                syncSpaSectionHeading();
                protectVendorMounts();
                upgradeInterfaceStatusHeaders();
                humanizeModemDeviceNames();
                enhanceConnectionsScroll();
                enhanceScrollableTables();
                fixPlaceholderColspans();
                if (upgradeThemeButton() || tries > 40) clearInterval(timer);
            }, 150);
        }
        fixPlaceholderColspans();
    }

    function fixPlaceholderColspans() {
        var allTables = document.querySelectorAll('table.table, table.cbi-section-table');
        for (var ti = 0; ti < allTables.length; ti++) {
            var tbl = allTables[ti];
            var hdrRow = tbl.querySelector('tr.table-titles, tr.cbi-section-table-titles, thead tr');
            if (!hdrRow || !hdrRow.children || hdrRow.children.length < 2) continue;
            var cols = hdrRow.children.length;
            var bodyRows = tbl.querySelectorAll('tbody > tr, tr.cbi-section-table-row, tr.placeholder');
            for (var ri = 0; ri < bodyRows.length; ri++) {
                var r = bodyRows[ri];
                if (r === hdrRow) continue;
                if (r.cells && r.cells.length === 1 && !r.cells[0].hasAttribute('colspan')) {
                    r.cells[0].colSpan = cols;
                    r.cells[0].style.textAlign = 'center';
                }
            }
        }
    }

    function printConsoleSignature() {
        if (window.__niliaConsoleStamped) return;
        window.__niliaConsoleStamped = true;
        try {
            var isLight = document.documentElement.getAttribute('data-theme') === 'light';
            var accent = isLight ? '#b47b09' : '#ffd16b';
            console.log(
                '%c\uD83D\uDC68\u200D\uD83D\uDCBB Parham Ghafouri  |  \u2709\uFE0F parham@live.com  |  \uD83C\uDF10 parham.id.ir  |  \uD83D\uDCBC linkedin.com/in/parhaam',
                'color:' + accent + ';font-weight:700;font-size:12px;'
            );
        } catch (_) {}
        if (typeof MutationObserver !== 'undefined') {
            new MutationObserver(syncThemeButtonLabels).observe(document.documentElement, {
                attributes: true,
                attributeFilter: ['data-theme', 'data-darkmode']
            });
        }
        syncThemeButtonLabels();
    }

    function initNavLoader() {
        if (window.__niliaNavLoaderInit) return;
        window.__niliaNavLoaderInit = true;
        var hide = function () {
            var el = document.getElementById('nilia-nav-loader');
            if (el && el.parentNode) el.parentNode.removeChild(el);
        };
        var show = function () {
            if (document.getElementById('nilia-nav-loader')) return;
            var bar = document.createElement('div');
            bar.id = 'nilia-nav-loader';
            bar.setAttribute('aria-hidden', 'true');
            document.body.appendChild(bar);
            setTimeout(hide, 12000);
        };
        document.addEventListener('click', function (ev) {
            if (ev.defaultPrevented || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button !== 0) return;
            var a = ev.target && ev.target.closest ? ev.target.closest('#mainmenu a, #tabmenu a, .cbi-tabmenu a, .tabs a, #modemenu a') : null;
            if (!a) return;
            var href = a.getAttribute('href') || '';
            if (!href || href.charAt(0) === '#' || href.indexOf('javascript:') === 0) return;
            if (a.target && a.target !== '_self') return;
            show();
        }, false);
        window.addEventListener('pageshow', hide);
        window.addEventListener('proton-spa-navigated', hide);
        window.addEventListener('niliacore-spa-navigated', hide);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () { printConsoleSignature(); initNavLoader(); boot(); });
    } else {
        printConsoleSignature();
        initNavLoader();
        boot();
    }
})();
