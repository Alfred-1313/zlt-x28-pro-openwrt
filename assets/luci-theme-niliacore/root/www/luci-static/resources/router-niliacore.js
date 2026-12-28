"use strict";
(function () {
  var ROUTING_FLAG_KEY = "proton-client-routing";

  function getContractTargets() {
    var L = window.L;
    if (!L) return null;
    return [
      ["L.require", typeof L.require === "function"],
      ["L.Class", !!L.Class],
      ["L.dom", !!L.dom],
      ["L.dom.content", !!(L.dom && typeof L.dom.content === "function")],
      ["L.url", typeof L.url === "function"],
      ["L.env", !!L.env],
      ["L.env.base_url", !!(L.env && typeof L.env.base_url !== "undefined")],
      ["L.env.dispatchpath", !!(L.env && typeof L.env.dispatchpath !== "undefined")],
      ["L.env.requestpath", !!(L.env && typeof L.env.requestpath !== "undefined")],
      ["L.env.pathinfo", !!(L.env && typeof L.env.pathinfo !== "undefined")],
      ["L.env.nodespec", !!(L.env && typeof L.env.nodespec !== "undefined")],
      ["L.Poll", !!L.Poll],
      ["L.Poll.queue", !!(L.Poll && L.Poll.queue)],
      ["L.Poll.start", !!(L.Poll && typeof L.Poll.start === "function")],
      ["L.Poll.stop", !!(L.Poll && typeof L.Poll.stop === "function")],
      ["L.Request", !!L.Request],
      ["L.Request.addInterceptor", !!(L.Request && typeof L.Request.addInterceptor === "function")]
    ];
  }

  function hasNavigationApi() {
    return typeof window !== "undefined" && "navigation" in window;
  }

  function contractMissing() {
    var targets = getContractTargets();
    if (!targets) return ["window.L"];
    var missing = [];
    for (var i = 0; i < targets.length; i++) {
      if (!targets[i][1]) missing.push(targets[i][0]);
    }
    return missing;
  }

  function routerEnabled() {
    try { return localStorage.getItem(ROUTING_FLAG_KEY) === "on"; } catch (e) { return false; }
  }

  function init() {
    if (!hasNavigationApi() || !routerEnabled()) return;
    var missing = contractMissing();
    if (missing.length) {
      console.warn("[NiliaCore router] LuCI runtime contract incomplete, SPA disabled. Missing: " + missing.join(", "));
      return;
    }
    enableRouting();
  }

  var _nodeMap = null;
  var _gen = 0;
  var _inflight = false;
  var _seen = null;
  var NODE_BLACKLIST = ["admin/network/firewall", "admin/network/network"];
  var PER_PAGE_STYLES = [
    ["cascade-dashboard.css", [["^", "admin-dashboard"]]],
    ["cascade-diagnostics.css", [["=", "admin-network-diagnostics"]]],
    ["cascade-filemanager.css", [["=", "admin-system-filemanager"]]],
    ["cascade-leds.css", [["=", "admin-system-leds"]]],
    ["cascade-logs.css", [["*", "logs"], ["*", "syslog"], ["*", "dmesg"]]],
    ["cascade-overview.css", [["=", "admin-status-overview"]]],
    ["cascade-passwall2.css", [["^", "admin-services-passwall2"]]],
    ["cascade-processes.css", [["=", "admin-status-processes"]]],
    ["cascade-proxy.css", [["*", "ssclash"], ["*", "mihomo"]]],
    ["cascade-realtime.css", [["=", "admin-status-realtime-load"], ["=", "admin-status-realtime-bandwidth"], ["=", "admin-status-realtime-wireless"], ["=", "admin-status-realtime-connections"], ["=", "admin-status-realtime-temperature"], ["^", "admin-status-realtime"]]],
    ["cascade-reboot.css", [["=", "admin-system-reboot"]]],
    ["cascade-repokeys.css", [["=", "admin-system-admin-repokeys"]]],
    ["cascade-routes.css", [["=", "admin-status-routes"]]],
    ["cascade-startup.css", [["=", "admin-system-startup"]]],
    ["cascade-statistics.css", [["^", "admin-statistics-graphs"]]],
    ["cascade-status.css", [["^", "admin-status"]]],
    ["cascade-system.css", [["=", "admin-system-system"]]],
    ["cascade-tachyon.css", [["^", "admin-services-tachyon"]]],
    ["cascade-temperature.css", [["=", "admin-status-realtime-temperature"]]],
    ["cascade-wifihistory.css", [["=", "admin-status-wifihistory"]]],
    ["cascade-package-manager.css", [["=", "admin-system-package-manager"]]]
  ];

  function pageStyleMatches(page, conditions) {
    for (var i = 0; i < conditions.length; i++) {
      var op = conditions[i][0], val = conditions[i][1];
      if (op === "=" && page === val) return true;
      if (op === "^" && page.indexOf(val) === 0) return true;
      if (op === "*" && page.indexOf(val) !== -1) return true;
    }
    return false;
  }

  function getThemeMediaBase() {
    var commonStyle = document.querySelector('link[rel="stylesheet"][href*="/css/cascade.css"]');
    if (!commonStyle) return null;
    try { return new URL(commonStyle.href).href.replace(/\/css\/cascade\.css(?:\?.*)?$/, ""); } catch (e) { return null; }
  }

  function syncPageStyles(nodeInfo) {
    var page = nodeInfo.pathSegments.join("-");
    var mediaBase = getThemeMediaBase();
    if (!mediaBase) return Promise.resolve();
    var wanted = {};
    for (var i = 0; i < PER_PAGE_STYLES.length; i++) {
      var entry = PER_PAGE_STYLES[i];
      if (pageStyleMatches(page, entry[1])) wanted[entry[0]] = true;
    }
    var known = {};
    for (var j = 0; j < PER_PAGE_STYLES.length; j++) known[PER_PAGE_STYLES[j][0]] = true;

    var links = document.querySelectorAll('link[rel="stylesheet"][href]');
    for (var k = links.length - 1; k >= 0; k--) {
      var link = links[k];
      var pathname;
      try { pathname = new URL(link.href).pathname; } catch (e) { continue; }
      for (var filename in known) {
        if (pathname.slice(-(filename.length + 1)) === "/" + filename && !wanted[filename]) {
          link.parentNode.removeChild(link);
          break;
        }
      }
    }

    var pending = [];
    for (var name in wanted) {
      var exists = false;
      var expectedSuffix = "/" + name;
      var currentLinks = document.querySelectorAll('link[rel="stylesheet"][href]');
      for (var n = 0; n < currentLinks.length; n++) {
        try {
          if (new URL(currentLinks[n].href).pathname.slice(-expectedSuffix.length) === expectedSuffix) {
            exists = true;
            break;
          }
        } catch (e) {}
      }
      if (exists) continue;
      pending.push((function (fname) {
        return new Promise(function (resolve) {
          var style = document.createElement("link");
          var settled = false;
          function done() { if (settled) return; settled = true; clearTimeout(timer); resolve(); }
          var timer = setTimeout(done, 2500);
          style.rel = "stylesheet";
          style.media = "screen";
          style.href = mediaBase + "/css/pages/" + fname;
          style.dataset.protonSpaPerpage = "true";
          style.onload = done;
          style.onerror = done;
          var niliaCss = document.head.querySelector('link[rel="stylesheet"][href*="/css/niliacore.css"]');
          if (niliaCss && niliaCss.parentNode) {
            niliaCss.parentNode.insertBefore(style, niliaCss);
          } else {
            document.head.appendChild(style);
          }
        });
      })(name));
    }
    return Promise.all(pending);
  }

  function buildNodeMap(tree) {
    var map = {};
    function walk(node, segs) {
      if (!node || !node.children) return;
      for (var key in node.children) {
        if (!Object.prototype.hasOwnProperty.call(node.children, key)) continue;
        var child = node.children[key];
        var path = segs.concat(key);
        var info = describeNode(tree, child, path);
        if (info) map[info.url] = info;
        walk(child, path);
      }
    }
    walk(tree, []);
    return map;
  }

  function nodeWeight(node) {
    return Math.min(node.order != null ? node.order : 9999, 9999) + (node.auth && node.auth.login ? 10000 : 0);
  }

  function firstChildOf(node) {
    var bestName = null, best = null, kids = node.children || {};
    for (var name in kids) {
      if (!Object.prototype.hasOwnProperty.call(kids, name)) continue;
      var child = kids[name];
      if (!child || !child.satisfied || !child.title || !child.action || typeof child.action !== "object") continue;
      if (child.action.type === "firstchild") {
        if ((!best || nodeWeight(best) > nodeWeight(child)) && firstChildOf(child)) { best = child; bestName = name; }
      } else if (!child.firstchild_ineligible) {
        if (!best || nodeWeight(best) > nodeWeight(child)) { best = child; bestName = name; }
      }
    }
    return best ? { name: bestName, node: best } : null;
  }

  function nodeForSegs(tree, segs) {
    var node = tree;
    for (var i = 0; i < segs.length; i++) {
      node = node && node.children && node.children[segs[i]];
      if (!node) return null;
    }
    return node;
  }

  function resolveSegs(tree, segs) {
    var resolvedSegs = segs.slice();
    var node = nodeForSegs(tree, resolvedSegs);
    for (var hops = 0; node && node.action && hops < 8; hops++) {
      var type = node.action.type;
      if (type === "alias") {
        resolvedSegs = String(node.action.path).split("/");
        node = nodeForSegs(tree, resolvedSegs);
      } else if (type === "firstchild") {
        var fc = firstChildOf(node);
        if (!fc) return null;
        resolvedSegs = resolvedSegs.concat([fc.name]);
        node = fc.node;
      } else {
        return { segs: resolvedSegs, node: node };
      }
    }
    return null;
  }

  function isBlacklistedRoute(route) {
    for (var i = 0; i < NODE_BLACKLIST.length; i++) {
      if (route.indexOf(NODE_BLACKLIST[i]) === 0) return true;
    }
    return false;
  }

  function describeNode(tree, node, pathSegments) {
    var L = window.L;
    if (!node || !L.isObject(node.action)) return null;
    var requestedSegments = pathSegments.slice();
    var requestedRoute = requestedSegments.join("/");
    if (isBlacklistedRoute(requestedRoute)) return null;
    var resolvedNode = node, resolvedSegments = requestedSegments;
    if (node.action.type === "view") {
      if (node.satisfied === false) return null;
    } else if (node.action.type === "alias" || node.action.type === "firstchild") {
      var resolved = resolveSegs(tree, requestedSegments);
      if (!resolved) return null;
      resolvedNode = resolved.node;
      resolvedSegments = resolved.segs;
      if (!resolvedNode || !L.isObject(resolvedNode.action) || resolvedNode.action.type !== "view" || resolvedNode.satisfied === false || isBlacklistedRoute(resolvedSegments.join("/"))) {
        return null;
      }
    } else {
      return null;
    }
    var url;
    try { url = L.url.apply(L, requestedSegments); } catch (e) { return null; }
    if (!url) return null;
    return {
      url: url,
      route: requestedRoute,
      viewPath: resolvedNode.action.path,
      title: resolvedNode.title || requestedRoute,
      pathSegments: resolvedSegments.slice()
    };
  }

  function loadMenuTree() {
    return window.L.require("ui").then(function (ui) { return ui.menu.load(); });
  }

  function enableRouting() {
    loadMenuTree().then(function (tree) {
      _nodeMap = buildNodeMap(tree);
      _seen = new Set();
      var here = normalizeUrl(window.location.pathname);
      if (here && _nodeMap[here]) _seen.add(_nodeMap[here].viewPath);
      window.navigation.addEventListener("navigate", handleNavigation);
    }).catch(function (err) {
      console.warn("[NiliaCore router] Failed to load menu tree; falling back to full page navigation:", err);
    });
  }

  function normalizeUrl(pathname) {
    if (!pathname) return pathname;
    if (pathname.length > 1 && pathname.charAt(pathname.length - 1) === "/") return pathname.slice(0, -1);
    return pathname;
  }

  function handleNavigation(event) {
    try {
      if (!event.canIntercept) return;
      if (event.hashChange) return;
      if (event.downloadRequest !== null) return;
      /* Guard #1: Never SPA-intercept when current document has no #view container (e.g. Lua CBI pages like PassWall 2) */
      if (!document.getElementById("view")) return;
      var dest = event.destination;
      if (!dest || !dest.url) return;
      var url = new URL(dest.url);
      if (url.origin !== window.location.origin) return;
      if (url.search || url.hash) return;
      var key = normalizeUrl(url.pathname);
      var nodeInfo = _nodeMap ? _nodeMap[key] : null;
      if (!nodeInfo) return;
      if (key === normalizeUrl(window.location.pathname)) return;
      if (_inflight) return;
      event.intercept({
        scroll: "after-transition",
        handler: function () { return navigateTo(nodeInfo); }
      });
    } catch (e) {
      console.warn("[NiliaCore router] Navigation error:", e);
    }
  }

  function teardownCurrentPage() {
    var L = window.L;
    try {
      if (L.Poll && L.Poll.queue) {
        L.Poll.queue.length = 0;
        if (typeof L.Poll.stop === "function") L.Poll.stop();
      }
      if (L.ui && typeof L.ui.hideIndicator === "function") {
        L.ui.hideIndicator("poll-status");
      } else {
        var stale = document.querySelector('#indicators [data-indicator="poll-status"]');
        if (stale && stale.parentNode) stale.parentNode.removeChild(stale);
      }
    } catch (e) {
      console.warn("[NiliaCore router] Poll teardown warning:", e);
    }
    try {
      if (L.ui && typeof L.ui.hideModal === "function") L.ui.hideModal();
    } catch (e) {}
    return flushNetworkAndUci();
  }

  /* Guard #2: Keep L.uci and L.network cache coherent so views like Network -> Switch never get unloaded UCI with stale network._state */
  function flushNetworkAndUci() {
    var L = window.L;
    try {
      if (L.uci && typeof L.uci.unload === "function") {
        L.uci.unload(["network", "wireless", "luci"]);
      }
    } catch (e) {}
    if (L && typeof L.require === "function") {
      return Promise.resolve(L.require("network")).then(function (net) {
        if (net && typeof net.flushCache === "function") {
          return net.flushCache();
        }
      }).catch(function () {});
    }
    return Promise.resolve();
  }

  function navigateTo(nodeInfo) {
    var L = window.L;
    var myGen = ++_gen;
    _inflight = true;
    return Promise.resolve()
      .then(function () {
        swapDataPage(nodeInfo);
        showViewSpinner();
        return Promise.all([teardownCurrentPage(), syncPageStyles(nodeInfo)]);
      })
      .then(function () {
        if (myGen !== _gen) return;
        return instantiateView(nodeInfo);
      })
      .then(function () {
        if (myGen !== _gen) return;
        _seen.add(nodeInfo.viewPath);
        _inflight = false;
        var syncPollAfterView = function () {
          try {
            if (L.Poll && L.Poll.queue && L.Poll.queue.length > 0) {
              if (typeof L.Poll.start === "function" && !L.Poll.active()) L.Poll.start();
              var pEl = document.querySelector('#indicators [data-indicator="poll-status"]');
              if (pEl) pEl.removeAttribute("data-poll-empty");
              var wrap = document.getElementById("indicators");
              if (wrap) wrap.classList.remove("nilia-indicators-empty");
            } else {
              if (L.ui && typeof L.ui.hideIndicator === "function") L.ui.hideIndicator("poll-status");
              var pEl2 = document.querySelector('#indicators [data-indicator="poll-status"]');
              if (pEl2) pEl2.setAttribute("data-poll-empty", "1");
              var wrap2 = document.getElementById("indicators");
              if (wrap2) wrap2.classList.add("nilia-indicators-empty");
            }
          } catch (e) {}
        };
        syncPollAfterView();
        setTimeout(syncPollAfterView, 180);
        setTimeout(syncPollAfterView, 700);
        setTimeout(syncPollAfterView, 1500);
        try {
          var detail = { pathSegments: nodeInfo.pathSegments.slice() };
          window.dispatchEvent(new CustomEvent("proton-spa-navigated", { detail: detail }));
          window.dispatchEvent(new CustomEvent("niliacore-spa-navigated", { detail: detail }));
        } catch (e) {}
        try { if (L.env) L.env.requestpath = nodeInfo.route.split("/"); } catch (e) {}
        updateDocumentTitle(nodeInfo);
      })
      .catch(function (err) {
        _inflight = false;
        if (myGen !== _gen) return;
        console.warn("[NiliaCore router] Render error, falling back to full load:", err);
        window.location = nodeInfo.url;
      });
  }

  function swapDataPage(nodeInfo) {
    try { document.body.dataset.page = nodeInfo.pathSegments.join("-"); } catch (e) {}
  }

  function updateDocumentTitle(nodeInfo) {
    try {
      var rawTitle = nodeInfo && nodeInfo.title ? String(nodeInfo.title) : "";
      var titleText = rawTitle && typeof window._ === "function" ? window._(rawTitle) : rawTitle;
      var host = typeof window.protonHostname === "string" && window.protonHostname ? window.protonHostname : "NiliaCore";
      document.title = (titleText ? titleText + " | " : "") + host + " | LuCI";
    } catch (e) {}
  }

  function showViewSpinner() {
    try {
      var vp = document.getElementById("view");
      if (vp && window.L.dom && typeof window.L.dom.content === "function") {
        var label = typeof window._ === "function" ? window._("Loading view…") : "Loading view…";
        window.L.dom.content(vp, window.E("div", { class: "spinning" }, [label]));
      }
    } catch (e) {}
  }

  function instantiateView(nodeInfo) {
    var L = window.L;
    var viewPath = nodeInfo.viewPath;
    var className = "view." + viewPath.replace(/\//g, ".");
    return L.require("ui").then(function (ui) {
      if (!_seen.has(viewPath)) return ui.instantiateView(viewPath);
      return L.require(className).then(function (instance) {
        var Ctor = instance && instance.constructor;
        if (typeof Ctor !== "function") return ui.instantiateView(viewPath);
        return new Ctor();
      });
    });
  }

  window.protonRouter = window.protonRouter || {};
  window.protonRouter.isEnabled = routerEnabled;
  window.protonRouter.hasNavigationApi = hasNavigationApi;
  window.protonRouter.contractMissing = contractMissing;
  window.protonRouter.servicedCount = function () { return _nodeMap ? Object.keys(_nodeMap).length : null; };
  window.protonRouter.nodeMap = function () { return _nodeMap; };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
