/* CrewConnect · Liquid Glass light & lens engine (visual only, progressive enhancement).
   Pairs with cc.css "LIQUID GLASS v5". Screens are complete without it.
   It never creates, removes or re-orders app UI and never touches app state. It only:
   - sets CSS custom properties / data-lg-* attributes the stylesheet reads;
   - keeps one invisible <svg> of lens filters at the end of <body> (Chromium only).
   Shared light: pointer position across a screen rotates every glass rim a little (like
   tilting a phone); scroll does the same on touch devices. Over a control, the light
   locks onto that control (rim faces the pointer, highlight follows it). */
(function () {
  var d = document, R = d.documentElement, W = window;
  if (R.hasAttribute('data-lg')) return;
  R.setAttribute('data-lg', 'on');

  var mm = function (q) { try { return W.matchMedia(q).matches; } catch (e) { return false; } };
  var reduced = mm('(prefers-reduced-motion: reduce)');
  var fine = mm('(hover: hover) and (pointer: fine)');
  var noTransp = mm('(prefers-reduced-transparency: reduce)');
  /* reduced-motion can change while the page is open: follow it live */
  try {
    var rmq = W.matchMedia('(prefers-reduced-motion: reduce)');
    var rmf = function (e) { reduced = !!e.matches; };
    if (rmq.addEventListener) rmq.addEventListener('change', rmf); else if (rmq.addListener) rmq.addListener(rmf);
  } catch (e) {}

  /* Lens refraction needs backdrop-filter:url(#svg), which only Chromium renders. Elsewhere an
     unknown url() would void the whole backdrop-filter, so it is opt-in by attribute. */
  var refract = false;
  try {
    var br = navigator.userAgentData && navigator.userAgentData.brands;
    refract = !noTransp && !!br && br.some(function (x) { return /Chromium/i.test(x.brand); });
  } catch (e) {}
  if (refract) R.setAttribute('data-lg-refract', '');

  /* controls that carry the pointer light (selective on purpose) */
  var LIT = '.btn,.fab,.chip,a.card,button.card,.plan-opt,.iconbtn,.pn-btn,.nav a,.nm-core,.cal-d,.seg button,.ph .ls-seg a,[role="menuitem"],.acct-sw,.srch';
  /* surfaces that may carry a lens (each decides via its --m-refract token) */
  var LENS = '.liquid-glass,.liquid-glass-prominent,.liquid-glass-control,.liquid-glass-floating,.nav,.srch,.acct-sw,.btn-s,.btn-d,.chip,.bar .iconbtn,.cal-card .iconbtn,.pn-btn,.seg button.on,.ph .ls-seg a.on,.nav-cap,[role="menu"] [role="menuitem"]';

  function setv(el, k, v) { if (el.style.getPropertyValue(k) !== v) el.style.setProperty(k, v); }
  function unset(el, ks) { for (var i = 0; i < ks.length; i++) el.style.removeProperty(ks[i]); }

  /* ------------------------------------------------------------------ lens filters */
  var defs = null, made = {}, count = 0;
  function ensureDefs() {
    if (defs && defs.isConnected) return defs;
    var NS = 'http://www.w3.org/2000/svg';
    var svg = d.createElementNS(NS, 'svg');
    svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
    svg.setAttribute('width', '0'); svg.setAttribute('height', '0');
    svg.setAttribute('data-lg-defs', '');
    svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
    defs = d.createElementNS(NS, 'defs'); svg.appendChild(defs);
    (d.body || R).appendChild(svg);
    made = {};
    return defs;
  }
  /* Displacement map: red = horizontal, blue = vertical ramp, only inside an edge band that
     follows the rounded shape; the centre is neutral grey, so text stays undistorted and
     the background bends only where glass would curve. */
  function mapURI(w, h, r, e) {
    var ri = Math.max(r - e, 0);
    var s = '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '">' +
      '<defs><linearGradient id="x" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#f00"/></linearGradient>' +
      '<linearGradient id="y" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#00f"/></linearGradient>' +
      '<filter id="b" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="' + (e / 2.4).toFixed(1) + '"/></filter></defs>' +
      '<rect width="' + w + '" height="' + h + '" fill="#000"/>' +
      '<rect width="' + w + '" height="' + h + '" rx="' + r + '" fill="url(#x)"/>' +
      '<rect width="' + w + '" height="' + h + '" rx="' + r + '" fill="url(#y)" style="mix-blend-mode:screen"/>' +
      '<rect x="' + e + '" y="' + e + '" width="' + Math.max(w - 2 * e, 1) + '" height="' + Math.max(h - 2 * e, 1) + '" rx="' + ri + '" fill="#808080" filter="url(#b)"/>' +
      '</svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
  }
  function filterFor(w, h, r, scale, chroma) {
    w = Math.max(8, Math.round(w / 2) * 2); h = Math.max(8, Math.round(h / 2) * 2);
    r = Math.min(Math.round(r), Math.floor(Math.min(w, h) / 2));
    var id = 'lgf-' + w + 'x' + h + '-' + r + '-' + scale + (chroma ? 'c' : '');
    ensureDefs();
    if (made[id]) return id;
    if (count > 120) return null;
    var e = Math.max(5, Math.min(Math.round(Math.min(w, h) * 0.3), 20));
    var NS = 'http://www.w3.org/2000/svg';
    var f = d.createElementNS(NS, 'filter');
    f.setAttribute('id', id); f.setAttribute('filterUnits', 'userSpaceOnUse'); f.setAttribute('primitiveUnits', 'userSpaceOnUse');
    f.setAttribute('x', '0'); f.setAttribute('y', '0'); f.setAttribute('width', w); f.setAttribute('height', h);
    f.setAttribute('color-interpolation-filters', 'sRGB');
    var html = '<feImage href="' + mapURI(w, h, r, e) + '" x="0" y="0" width="' + w + '" height="' + h + '" preserveAspectRatio="none" result="map"/>';
    var S = -scale;
    if (chroma) {
      /* faint dispersion: each channel bends a touch differently at the rim */
      html += '<feDisplacementMap in="SourceGraphic" in2="map" scale="' + S + '" xChannelSelector="R" yChannelSelector="B" result="d1"/>' +
        '<feColorMatrix in="d1" type="matrix" values="1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0" result="cr"/>' +
        '<feDisplacementMap in="SourceGraphic" in2="map" scale="' + (S * 1.05).toFixed(1) + '" xChannelSelector="R" yChannelSelector="B" result="d2"/>' +
        '<feColorMatrix in="d2" type="matrix" values="0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0" result="cg"/>' +
        '<feDisplacementMap in="SourceGraphic" in2="map" scale="' + (S * 1.1).toFixed(1) + '" xChannelSelector="R" yChannelSelector="B" result="d3"/>' +
        '<feColorMatrix in="d3" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0" result="cb"/>' +
        '<feBlend in="cr" in2="cg" mode="screen" result="rg"/><feBlend in="rg" in2="cb" mode="screen"/>';
    } else {
      html += '<feDisplacementMap in="SourceGraphic" in2="map" scale="' + S + '" xChannelSelector="R" yChannelSelector="B"/>';
    }
    f.innerHTML = html;
    defs.appendChild(f); made[id] = 1; count++;
    return id;
  }
  function lensScan() {
    if (!refract || !d.body) return;
    var els = d.querySelectorAll(LENS);
    for (var i = 0; i < els.length; i++) {
      var el = els[i], cs = getComputedStyle(el);
      var sc = parseFloat(cs.getPropertyValue('--m-refract')) || 0;
      var host = (cs.getPropertyValue('--m-host') || '').trim();
      if (!sc || cs.display === 'none') { if (el.hasAttribute('data-lg-f')) { el.removeAttribute('data-lg-f'); unset(el, ['--lg-bf']); } continue; }
      var w, h, r;
      if (host === 'before') {
        var ps = getComputedStyle(el, '::before');
        w = parseFloat(ps.width); h = parseFloat(ps.height); r = parseFloat(ps.borderTopLeftRadius) || 0;
      } else {
        w = el.offsetWidth; h = el.offsetHeight; r = parseFloat(cs.borderTopLeftRadius) || 0;
        if (el.classList.contains('nav-cap')) { /* size to where the lens is going, not mid-flight */
          w = parseFloat(cs.getPropertyValue('--ti-w')) || w; h = parseFloat(cs.getPropertyValue('--ti-h')) || h;
        }
      }
      if (!w || !h) continue;
      var id = filterFor(w, h, r, sc, (parseFloat(cs.getPropertyValue('--m-chroma')) || 0) > 0);
      if (!id) continue;
      setv(el, '--lg-bf', 'url(#' + id + ')');
      if (host !== 'before') { if (!el.hasAttribute('data-lg-f')) el.setAttribute('data-lg-f', ''); }
    }
  }
  var lensQueue = null;
  var scanT = 0;
  function queueScan() { if (scanT) return; scanT = setTimeout(function () { scanT = 0; lensScan(); }, 120); }
  if (refract) {
    lensQueue = queueScan;
    var boot = function () {
      lensScan();
      try { new MutationObserver(function (ms) {
        for (var i = 0; i < ms.length; i++) { var t = ms[i].target; if (t && t.closest && t.closest('[data-lg-defs]')) continue; queueScan(); return; }
      }).observe(d.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] }); } catch (e) {}
      W.addEventListener('resize', queueScan, { passive: true });
      W.addEventListener('orientationchange', queueScan, { passive: true });
    };
    if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', boot); else boot();
    W.addEventListener('load', queueScan);
  }


  /* ------------------------------------------------------------------ tabs (one motion system)
     Every tab-like group gets one liquid lens that slides / resizes / morphs to the selected item,
     and the content that the switch brings in glides in from the direction of travel.
     Groups and how the lens fits them: */
  var TABS = [
    { sel: 'nav.nav', items: ':scope > a', fit: 'content', pad: [10, 6], dock: true, handoff: true },   /* bottom bar */
    { sel: '.seg', items: ':scope > button,:scope > a', fit: 'item' },                                         /* segmented controls: tabs, filters, modes */
    { sel: '.ph .ls-seg', items: ':scope > a,:scope > button', fit: 'item', handoff: true },                   /* link segments (switch screens) */
    { sel: '.tabs', items: ':scope > button,:scope > a', fit: 'content', pad: [12, 6] },                        /* underline tabs */
    { sel: '.chips[role="radiogroup"],.chips[role="tablist"]', items: ':scope > .chip', fit: 'item' } /* single-choice chips */
  ];
  var TAB_SEL = TABS.map(function (t) { return t.sel; }).join(',');
  var TKEY = 'cc-lg-ti';
  function cfgOf(g) { for (var i = 0; i < TABS.length; i++) if (g.matches(TABS[i].sel)) return TABS[i]; return null; }
  function itemsOf(g, cfg) {
    var all = g.querySelectorAll(cfg.items), out = [];
    for (var i = 0; i < all.length; i++) { var it = all[i]; if (it.classList.contains('nav-cap')) continue; if (it.closest(TAB_SEL) === g && it.offsetParent !== null) out.push(it); }
    return out;
  }
  function isOn(it) {
    if (it.classList.contains('on')) return true;
    var v = it.getAttribute('aria-selected') || it.getAttribute('aria-checked') || it.getAttribute('aria-pressed');
    return v === 'true' || it.getAttribute('aria-current') === 'page';
  }
  function boxOf(g, it, cfg) {
    var gr = g.getBoundingClientRect(), ir = it.getBoundingClientRect();
    var ox = gr.left + g.clientLeft - g.scrollLeft, oy = gr.top + g.clientTop - g.scrollTop;
    if (cfg.fit === 'item') return { x: ir.left - ox, y: ir.top - oy, w: ir.width, h: ir.height };
    /* content fit: icon glyph + label text, padded (not the fixed-size icon slot) */
    var L = 1e9, T = 1e9, R2 = -1e9, B = -1e9, k, n, rc;
    for (k = 0; k < it.childNodes.length; k++) {
      n = it.childNodes[k]; rc = null;
      if (n.nodeType === 1) { var gl = n.querySelector && n.querySelector('svg'); rc = (n.tagName && n.tagName.toLowerCase() === 'svg') ? n.getBoundingClientRect() : (gl || n).getBoundingClientRect(); }
      else if (n.nodeType === 3 && n.nodeValue.trim()) { var rg = d.createRange(); rg.selectNodeContents(n); rc = rg.getBoundingClientRect(); }
      if (rc && rc.width) { L = Math.min(L, rc.left); T = Math.min(T, rc.top); R2 = Math.max(R2, rc.right); B = Math.max(B, rc.bottom); }
    }
    if (R2 < L) { L = ir.left; T = ir.top; R2 = ir.right; B = ir.bottom; }
    var cw = R2 - L, ch = B - T, px = cfg.pad[0], py = cfg.pad[1];
    var w = Math.max(Math.min(cw + px * 2, ir.width + 2), cw + 8), h = ch + py * 2;
    var x = (L - ox) + cw / 2 - w / 2, y = (T - oy) + ch / 2 - h / 2;
    if (cfg.dock) { /* stay inside the dock capsule; insets scale with the bar so narrow phones, tablets and desktop all fit */
      var inX = Math.round(Math.min(14, Math.max(6, gr.width * 0.03))), inT = Math.round(Math.max(4, gr.height * 0.1)), inB = Math.round(Math.max(8, gr.height * 0.16));
      var minX = inX, maxR = gr.width - inX, minY = inT, maxB = gr.height - inB;
      x = Math.max(minX, Math.min(x, maxR - w)); h = Math.min(h, maxB - minY); y = Math.max(minY, Math.min(y, maxB - h));
    }
    return { x: x, y: y, w: w, h: h };
  }
  function rnd(r) { return { x: Math.round(r.x * 10) / 10, y: Math.round(r.y * 10) / 10, w: Math.round(r.w * 10) / 10, h: Math.round(r.h * 10) / 10 }; }
  function writeBox(g, r) { setv(g, '--ti-x', r.x + 'px'); setv(g, '--ti-y', r.y + 'px'); setv(g, '--ti-w', r.w + 'px'); setv(g, '--ti-h', r.h + 'px'); }
  function moveTo(g, r, instant) {
    r = rnd(r);
    var old = g.__ti;
    if (instant || !old) {
      g.setAttribute('data-lg-ti-instant', ''); writeBox(g, r); void g.offsetWidth; g.removeAttribute('data-lg-ti-instant');
    } else if (Math.abs(old.x - r.x) > 1 || Math.abs(old.w - r.w) > 1 || Math.abs(old.y - r.y) > 1) {
      if (!reduced && Math.abs(old.x - r.x) > 4) {
        g.removeAttribute('data-lg-morph'); void g.offsetWidth;
        g.setAttribute('data-lg-morph', r.x > old.x ? 'r' : 'l');
        clearTimeout(g.__tim); g.__tim = setTimeout(function () { g.removeAttribute('data-lg-morph'); }, 700);
      }
      writeBox(g, r);
    }
    g.__ti = r;
    if (lensQueue) lensQueue();
  }
  function keyOf(g, n) { return (g.className || g.tagName) + '|' + (g.getAttribute('aria-label') || '') + '|' + n; }
  function handoffGet(k) { try { var v = JSON.parse(sessionStorage.getItem(TKEY) || 'null'); if (v && v.k === k && Date.now() - v.t < 2500) { sessionStorage.removeItem(TKEY); return v.r; } } catch (e) {} return null; }
  function handoffPut(k, r) { try { sessionStorage.setItem(TKEY, JSON.stringify({ k: k, r: r, t: Date.now() })); } catch (e) {} }

  var lastSwitch = null;   /* {g, dir, t} — the most recent user-visible tab change */
  var instantNext = false; /* set by resize / rotation / container resize: next placement snaps instead of animating */
  var ro = null;
  try { if (W.ResizeObserver) ro = new ResizeObserver(function () { remeasure(); }); } catch (e) {}
  function placeTabs() {
    var gs = d.querySelectorAll(TAB_SEL);
    for (var i = 0; i < gs.length; i++) {
      var g = gs[i], cfg = cfgOf(g); if (!cfg) continue;
      var its = itemsOf(g, cfg);
      if (its.length < 2) { g.removeAttribute('data-lg-ti'); g.__ti = null; continue; }
      var idx = -1; for (var j = 0; j < its.length; j++) if (isOn(its[j])) { idx = j; break; }
      if (idx < 0) { g.removeAttribute('data-lg-ti'); g.__ti = null; g.__tidx = -1; continue; }
      var r = boxOf(g, its[idx], cfg);
      if (!r.w || !r.h) continue;
      if (!g.__ti) {
        var from = cfg.handoff && !reduced ? handoffGet(keyOf(g, its.length)) : null;
        if (from) {
          moveTo(g, from, true); g.setAttribute('data-lg-ti', '');
          (function (g, r) { requestAnimationFrame(function () { requestAnimationFrame(function () { moveTo(g, r, false); }); }); })(g, r);
        } else { moveTo(g, r, true); g.setAttribute('data-lg-ti', ''); }
        g.__tidx = idx;
        continue;
      }
      g.setAttribute('data-lg-ti', '');
      if (g.__tidx !== idx && g.__tidx >= 0 && !instantNext) lastSwitch = { g: g, dir: idx > g.__tidx ? 1 : -1, t: Date.now() };
      g.__tidx = idx;
      /* a resize / rotation re-measures in place (no slide, no morph, no flicker) */
      moveTo(g, r, instantNext);
      if (ro && !g.__ro) { g.__ro = 1; try { ro.observe(g); } catch (e) {} }
    }
  }
  /* tap: the lens leaves for the tapped item immediately (feels instant even if the app re-renders a beat later) */
  d.addEventListener('pointerdown', function (e) {
    if (!e.target || !e.target.closest) return;
    var g = e.target.closest(TAB_SEL); if (!g || !g.hasAttribute('data-lg-ti')) return;
    var cfg = cfgOf(g); if (!cfg) return;
    var its = itemsOf(g, cfg), it = null;
    for (var i = 0; i < its.length; i++) if (its[i].contains(e.target)) { it = its[i]; break; }
    if (!it) return;
    if (cfg.handoff && g.__ti) handoffPut(keyOf(g, its.length), g.__ti);
    g.setAttribute('data-lg-press', ''); setTimeout(function () { g.removeAttribute('data-lg-press'); }, 160);
    if (!isOn(it)) {
      moveTo(g, boxOf(g, it, cfg), false);
      /* a tap that does not change the selection (cancelled, disabled) lets the lens return; one timer per group so quick taps never stack */
      clearTimeout(g.__rev);
      g.__rev = setTimeout(function () { if (g.isConnected) placeTabs(); var a = itemsOf(g, cfg); for (var j = 0; j < a.length; j++) if (isOn(a[j])) { moveTo(g, boxOf(g, a[j], cfg), false); break; } }, 1200);
    }
  }, { passive: true });

  /* content switching: what a tab change mounts glides in from the side the lens travelled to.
     Uses the Web Animations API on transform/opacity only: nothing re-mounts, no layout shift. */
  var pendingAdds = [];
  var SKIP = '.toast,.scrim,.sheet,.dlg,.modal,[role="menu"],[role="tooltip"],.lg-pop,.nm-arc';
  function animateContent() {
    var adds = pendingAdds; pendingAdds = [];
    var sw = lastSwitch;
    if (!sw || Date.now() - sw.t > 450 || reduced) return;
    lastSwitch = null;
    var g = sw.g, scope = g.closest('.sc') || g.closest('.sheet') || g.closest('.ph') || d.body;
    if (g.matches('nav.nav')) return;           /* bottom-bar changes swap whole screens */
    var dur = parseFloat(getComputedStyle(R).getPropertyValue('--ti-content-dur')) || 340;
    var shift = (parseFloat(getComputedStyle(R).getPropertyValue('--ti-content-shift')) || 14) * sw.dir;
    var targets = [], seen = [];
    for (var i = 0; i < adds.length; i++) {
      var n = adds[i];
      if (!n.isConnected || n.nodeType !== 1 || g.contains(n) || n.contains(g) || !scope.contains(n)) continue;
      if (n.closest(SKIP) || n.matches(SKIP)) continue;
      var dup = false; for (var j = 0; j < seen.length; j++) if (seen[j].contains(n)) { dup = true; break; }
      if (dup) continue;
      seen.push(n); targets.push(n);
      if (targets.length > 24) break;
    }
    if (!targets.length) {
      /* content re-used in place (same components, new data): a quiet crossfade of the panel after the tabs */
      var nx = g.nextElementSibling;
      for (var k = 0; nx && k < 2; k++, nx = nx.nextElementSibling) if (!nx.matches(SKIP)) targets.push(nx);
      shift = shift * 0.5;
    }
    for (var t = 0; t < targets.length; t++) {
      try {
        targets[t].animate([{ opacity: 0.15, transform: 'translate3d(' + shift + 'px,0,0) scale(.992)' }, { opacity: 1, transform: 'none' }],
          { duration: dur, easing: 'cubic-bezier(.22,1,.36,1)', delay: Math.min(t, 6) * 18 });
      } catch (e) {}
    }
  }
  var tiT = 0;
  function tick() { tiT = 0; placeTabs(); instantNext = false; animateContent(); }
  function queueTick() { if (!tiT) tiT = requestAnimationFrame(tick); }
  function remeasure() { instantNext = true; queueTick(); }
  /* touch gesture taken over by scrolling / system: put the lens back on the selected tab right away */
  d.addEventListener('pointercancel', function (e) {
    var g = e.target && e.target.closest ? e.target.closest(TAB_SEL) : null;
    if (!g || !g.hasAttribute('data-lg-ti')) return;
    clearTimeout(g.__rev); g.removeAttribute('data-lg-press'); queueTick();
  }, { passive: true });
  var bootTabs = function () {
    placeTabs();
    try { new MutationObserver(function (ms) {
      var hit = false;
      for (var i = 0; i < ms.length; i++) {
        var m = ms[i], t = m.target;
        if (t && t.closest && t.closest('[data-lg-defs]')) continue;
        if (m.type === 'childList') for (var j = 0; j < m.addedNodes.length; j++) if (m.addedNodes[j].nodeType === 1) pendingAdds.push(m.addedNodes[j]);
        hit = true;
      }
      if (pendingAdds.length > 200) pendingAdds = pendingAdds.slice(-200);
      if (hit) queueTick();
    }).observe(d.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'aria-selected', 'aria-checked', 'aria-pressed', 'aria-current'] }); } catch (e) {}
    W.addEventListener('resize', remeasure, { passive: true });
    W.addEventListener('orientationchange', function () { remeasure(); setTimeout(remeasure, 250); }, { passive: true });
    try { if (W.visualViewport) W.visualViewport.addEventListener('resize', remeasure, { passive: true }); } catch (e) {}
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(remeasure);
  };
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', bootTabs); else bootTabs();
  W.addEventListener('load', queueTick);
  /* back / forward (bfcache) and direct entry: re-measure, no animation */
  W.addEventListener('pageshow', function () { var gs = d.querySelectorAll(TAB_SEL); for (var i = 0; i < gs.length; i++) gs[i].__ti = null; queueTick(); });

  /* ------------------------------------------------------------------ light */
  function within(el, e) {
    var r = el.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height, r: r };
  }
  var lit = null, raf = 0, last = null, ph = null;
  function paint() {
    raf = 0; if (!last) return;
    var e = last, t = e.target && e.target.closest ? e.target.closest(LIT) : null;
    /* shared light: pointer across the screen rotates every rim by up to ±28deg */
    var p = e.target && e.target.closest ? e.target.closest('.ph') : null;
    if (p !== ph && ph) unset(ph, ['--lg-sa']);
    ph = p;
    if (ph) { var q = within(ph, e); if (q) setv(ph, '--lg-sa', ((q.x - 0.5) * 56).toFixed(1) + 'deg'); }
    if (t !== lit) {
      if (lit) { lit.removeAttribute('data-lg-lit'); unset(lit, ['--lx', '--ly', '--la']); }
      lit = t; if (lit) lit.setAttribute('data-lg-lit', '');
    }
    if (lit) {
      var k = within(lit, e); if (!k) return;
      setv(lit, '--lx', (k.x * 100).toFixed(1) + '%');
      setv(lit, '--ly', (k.y * 100).toFixed(1) + '%');
      /* rim faces the pointer: angle from the control's centre, 0deg = up, clockwise */
      var a = Math.atan2((k.x - 0.5) * k.r.width, -(k.y - 0.5) * k.r.height) * 180 / Math.PI;
      setv(lit, '--la', ((a + 360) % 360).toFixed(1) + 'deg');
    }
  }
  if (fine && !reduced) {
    d.addEventListener('pointermove', function (e) { if (e.pointerType === 'touch') return; last = e; if (!raf) raf = requestAnimationFrame(paint); }, { passive: true });
    d.addEventListener('pointerleave', function () {
      if (lit) { lit.removeAttribute('data-lg-lit'); unset(lit, ['--lx', '--ly', '--la']); lit = null; }
      if (ph) { unset(ph, ['--lg-sa']); ph = null; }
    }, { passive: true });
  }

  /* press: light blooms from the contact point (touch included) */
  var pressed = null;
  d.addEventListener('pointerdown', function (e) {
    var t = e.target && e.target.closest ? e.target.closest(LIT) : null; if (!t) return;
    var k = within(t, e); if (!k) return;
    pressed = t;
    setv(t, '--px', (k.x * 100).toFixed(1) + '%'); setv(t, '--py', (k.y * 100).toFixed(1) + '%');
    t.setAttribute('data-lg-press', '');
  }, { passive: true });
  function release() {
    var t = pressed; pressed = null; if (!t) return;
    setTimeout(function () { t.removeAttribute('data-lg-press'); unset(t, ['--px', '--py']); }, reduced ? 0 : 280);
  }
  d.addEventListener('pointerup', release, { passive: true });
  d.addEventListener('pointercancel', release, { passive: true });

  /* scroll: header scroll-edge state, background parallax, and light that turns as you scroll */
  var sraf = 0, sel = null;
  function onScroll() {
    sraf = 0; var sc = sel; sel = null; if (!sc || !sc.closest) return;
    var p = sc.closest('.ph'); if (!p) return;
    var y = sc.scrollTop || 0;
    if (y > 4) p.setAttribute('data-lg-scrolled', ''); else p.removeAttribute('data-lg-scrolled');
    if (!reduced) {
      setv(p, '--lg-sy', Math.min(y, 480).toFixed(0));
      setv(p, '--lg-sb', (Math.sin(y / 260) * 22).toFixed(1) + 'deg');
    }
  }
  d.addEventListener('scroll', function (e) {
    var t = e.target; if (!t || t.nodeType !== 1 || !t.classList || !t.classList.contains('sc')) return;
    sel = t; if (!sraf) sraf = requestAnimationFrame(onScroll);
  }, { passive: true, capture: true });
})();