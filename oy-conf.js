/* ==========================================================================
   OY CONF EDITORIAL KIT — oy-conf.js
   Renderer + interactions (dependency-free). Reads window.OY_CONF_SITE.
   Sections: header · hero(canvas grid + viewfinder + rolling intro) · recap ·
   sessions(tabs · 3-track timetable · track list · modal) · field · floor(plan) ·
   faq(accordion) · share(copy) · footer.
   ========================================================================== */
(function () {
  'use strict';

  var CFG = window.OY_CONF_SITE || {};
  var REG = [];          // session registry (table cells + track cards)
  var ZONE = {};         // floor zone lookup no -> {no,title,desc}
  var ZONE_ORDER = [];
  var lastFocus = null;

  var REDUCED = false;
  try { REDUCED = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) {}

  /* ---------- helpers ---------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  // [[강조]] -> lime <em class="hl">
  function fmt(s) { return esc(s).replace(/\[\[(.+?)\]\]/g, '<em class="hl">$1</em>'); }
  function isExt(href) { return /^https?:\/\//i.test(href || ''); }
  function A(href, cls, inner, extra) {
    return '<a class="' + cls + '" href="' + esc(href || '#') + '"' + (isExt(href) ? ' target="_blank" rel="noopener noreferrer"' : '') + (extra ? ' ' + extra : '') + '>' + inner + '</a>';
  }
  function debounce(fn, ms) { var t; return function () { clearTimeout(t); var a = arguments, c = this; t = setTimeout(function () { fn.apply(c, a); }, ms); }; }

  var ICONS = {
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.8v16.4L20 12z" fill="currentColor"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    arrowUR: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17L17 7M8 7h9v9"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    link: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.1.1l3-3a5 5 0 0 0-7.1-7.1l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.1-.1l-3 3A5 5 0 0 0 11 21l1.7-1.7"/></svg>',
    copy: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>',
    mail: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 7l8.5 6 8.5-6"/></svg>',
    github: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M12 .5C5.7.5.5 5.7.5 12.1c0 5.1 3.3 9.4 7.9 11 .6.1.8-.3.8-.6v-2.1c-3.2.7-3.9-1.4-3.9-1.4-.5-1.3-1.3-1.7-1.3-1.7-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.7 1.3 3.4 1 .1-.8.4-1.3.7-1.6-2.6-.3-5.3-1.3-5.3-5.7 0-1.3.5-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.2 1.2a11 11 0 0 1 5.8 0c2.2-1.5 3.2-1.2 3.2-1.2.6 1.6.2 2.8.1 3.1.8.8 1.2 1.9 1.2 3.1 0 4.4-2.7 5.4-5.3 5.7.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6 4.6-1.6 7.9-5.9 7.9-11C23.5 5.7 18.3.5 12 .5z"/></svg>',
    xsocial: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3l-4.9-6.4L6.5 22H3.4l7.3-8.3L1.2 2h6.4l4.4 5.9L18.9 2zm-1.1 18h1.7L7.1 3.9H5.3L17.8 20z"/></svg>',
    linkedin: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M4.98 3.5A2.5 2.5 0 1 1 0 3.5a2.5 2.5 0 0 1 4.98 0zM.4 8h4.2v15.5H.4V8zm7.4 0h4v2.1h.1c.6-1.1 2-2.3 4.1-2.3 4.4 0 5.2 2.9 5.2 6.6v9.1h-4.2V15c0-1.8 0-4.1-2.5-4.1s-2.9 1.9-2.9 3.9v8.7H7.8V8z"/></svg>',
    facebook: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M13.5 22v-8.2h2.8l.4-3.2h-3.2V8.6c0-.9.3-1.6 1.6-1.6h1.7V4.1c-.3 0-1.3-.1-2.5-.1-2.5 0-4.1 1.5-4.1 4.3v2.3H7.3v3.2h2.8V22h3.4z"/></svg>',
    chat: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.4 8.4 0 0 1-8.5 8.3 8.6 8.6 0 0 1-3.8-.9L3 20.5l1.7-4.9A8.2 8.2 0 0 1 4 11.5 8.4 8.4 0 0 1 12.5 3.2 8.4 8.4 0 0 1 21 11.5z"/></svg>'
  };
  function icon(name) { return ICONS[name] || ICONS.link; }

  /* ---------- theme ---------- */
  var THEME_KEYS = ['dark', 'ink', 'lime', 'green', 'greenDark', 'greenSoft', 'gray25', 'gray50', 'gray100', 'line', 'gray400', 'gray600', 'gray700', 'red'];
  function applyTheme() {
    var t = CFG.theme || {};
    var root = document.documentElement;
    THEME_KEYS.forEach(function (k) {
      if (t[k]) root.style.setProperty('--' + k, t[k]);
    });
  }
  function limeRgb() {
    var raw = (getComputedStyle(document.documentElement).getPropertyValue('--lime') || '#7BDC43').trim();
    var m = /^#([0-9a-f]{6})$/i.exec(raw);
    if (!m) return '123,220,67';
    var n = parseInt(m[1], 16);
    return ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255);
  }

  /* ---------- header ---------- */
  function headerHTML() {
    var h = CFG.header || {};
    var nav = (h.nav || []).map(function (n) { return A(n.href, '', esc(n.label), 'data-nav="' + esc(n.href) + '"'); }).join('');
    var util = h.util ? A(h.util.href, 'hdr-util', esc(h.util.label)) : '';
    var live = h.live ? A(h.live.href, 'hdr-live', '<span class="lp">' + esc(h.live.prefix || '') + '</span><span class="live-tag">' + esc(h.live.tag || 'LIVE') + '</span>') : '';
    return '<header class="hdr" id="hdr">' +
      '<div class="hdr-in">' +
        '<a class="brand" href="#top" aria-label="' + esc(CFG.siteName || '홈') + ' 홈"><span class="def">' + esc(h.brandDef || 'define:') + '</span><span class="strong">' + esc(h.brandStrong || '') + '</span></a>' +
        '<nav class="hdr-nav" aria-label="주요 섹션">' + nav + '</nav>' +
        '<div class="hdr-right">' + util + live + '</div>' +
      '</div>' +
    '</header>';
  }

  /* ---------- hero ---------- */
  function heroHTML() {
    var h = CFG.hero || {};
    var intro = h.intro || {};
    var words = (intro.words || []);
    var roll = words.map(function (w, i) {
      return '<em' + (i === words.length - 1 ? ' class="stay"' : '') + ' style="--i:' + i + '">' + esc(w) + '</em>';
    }).join('');
    var introHTML = words.length ? (
      '<div class="hero-intro" aria-hidden="true">' +
        (intro.lead ? '<p class="hi-lead">' + esc(intro.lead) + '</p>' : '') +
        '<p class="hi-line">' + esc(intro.before || '') + ' <span class="hi-roll">' + roll + '</span> ' + esc(intro.tail || '') + '</p>' +
      '</div>') : '';
    var lines = (h.titleLines || []).map(function (l) { return '<span>' + fmt(l) + '</span>'; }).join('');
    var desc = (h.desc || []).map(function (l) { return '<span>' + fmt(l) + '</span>'; }).join('');
    var meta = (h.meta || []).map(function (m) {
      return '<li><em>' + esc(m.label) + '</em> ' + fmt(m.value) + '</li>';
    }).join('');
    var acts = (h.actions || []).map(function (a) {
      return A(a.href, a.primary === false ? 'btn btn-ghost-light' : 'btn btn-lime', esc(a.label) + (a.arrow === false ? '' : ' ' + icon('arrow')));
    }).join('');
    return '<section class="hero" id="top" aria-label="키비주얼">' +
      '<canvas class="hero-grid" id="heroGrid" aria-hidden="true"></canvas>' +
      '<div class="hero-frame" aria-hidden="true"><i></i><i></i><i></i><i></i></div>' +
      introHTML +
      '<div class="hero-inner">' +
        '<h1 class="hero-h1">' + lines + '</h1>' +
        (desc ? '<p class="hero-desc">' + desc + '</p>' : '') +
        (meta ? '<ul class="hero-meta">' + meta + '</ul>' : '') +
        (acts ? '<div class="hero-acts">' + acts + '</div>' : '') +
      '</div>' +
    '</section>';
  }

  /* ---------- recap ---------- */
  function recapHTML() {
    var r = CFG.recap;
    if (!r) return '';
    var mark = '<span class="recap-mark">' + esc(r.mark || '') + '</span>';
    return '<section class="recap" id="recap" aria-label="' + esc(r.label || '하이라이트') + '">' +
      '<div class="wrap">' +
        A(r.href, 'recap-card',
          '<span class="recap-eye">' + fmt(r.eye || r.label || '') + '</span>' + mark +
          '<span class="recap-title">' + fmt(r.title || '') + '</span>' +
          (r.sub ? '<span class="recap-sub">' + esc(r.sub) + '</span>' : '') +
          '<span class="recap-play" aria-hidden="true">' + icon('play') + '</span>' +
          (r.cta ? '<span class="recap-cta">' + esc(r.cta) + ' ' + icon('arrowUR') + '</span>' : ''),
          'aria-label="' + esc(r.title || '') + '"'
        ) +
      '</div>' +
    '</section>';
  }

  /* ---------- sessions ---------- */
  function register(item, meta) { REG.push({ item: item, meta: meta }); return REG.length - 1; }
  function badgeHTML(item) {
    return item.badge ? '<span class="ss-badge' + (item.badgeTone === 'dark' ? ' dark' : '') + '">' + esc(item.badge) + '</span>' : '';
  }
  function sessionBtnHTML(item, meta) {
    var idx = register(item, meta);
    return '<button type="button" class="ss" data-sess="' + idx + '" aria-haspopup="dialog">' +
      badgeHTML(item) +
      '<span class="ss-title">' + fmt(item.title || '') + '</span>' +
      (item.by ? '<span class="ss-by">' + fmt(item.by) + '</span>' : '') +
      '<span class="ss-more">상세 보기 →</span>' +
    '</button>';
  }
  function plainAllHTML(all) {
    return '<span class="tt-alltxt"><b>' + esc(all.title || '') + '</b><em>' + esc(all.by || '') + '</em></span>';
  }

  function timetableDeskHTML(s) {
    var cols = s.columns || [];
    var head = '<thead><tr>' +
      '<th class="tt-time" scope="col">' + esc(s.timeHead || '시간') + '</th>' +
      cols.map(function (c) {
        return '<th scope="col"><b>' + esc(c.code) + '</b><span>' + esc(c.desc || '') + '</span></th>';
      }).join('') +
    '</tr></thead>';
    var body = (s.days || []).map(function (d) {
      var rows = '';
      var dayMeta = { day: d.label, dayTag: d.tag };
      (d.rows || []).forEach(function (r) {
        var meta = { day: d.label, dayTag: d.tag, time: r.time || '', sub: r.sub || '' };
        var timeCell = '<th class="tt-time" scope="row"><b>' + esc(r.time || '') + '</b>' + (r.sub ? '<small>' + esc(r.sub) + '</small>' : '') + '</th>';
        if (r.all) {
          var a = r.all;
          if (a.badge || a.about || a.facts || a.links) {
            var m = { day: d.label, dayTag: d.tag, time: r.time || '', sub: r.sub || '', track: a.badge || '' };
            var idx = register(a, m);
            rows += '<tr>' + timeCell +
              '<td class="tt-all" colspan="' + cols.length + '">' +
                '<button type="button" class="ss" data-sess="' + idx + '" aria-haspopup="dialog">' +
                  badgeHTML(a) +
                  '<span class="ss-title">' + fmt(a.title || '') + '</span>' +
                  (a.by ? '<span class="ss-by">' + fmt(a.by) + '</span>' : '') +
                  '<span class="ss-more">상세 보기 →</span>' +
                '</button>' +
              '</td></tr>';
          } else {
            rows += '<tr>' + timeCell + '<td class="tt-all" colspan="' + cols.length + '">' + plainAllHTML(a) + '</td></tr>';
          }
        } else {
          var cells = (r.cells || []).map(function (c, i) {
            var m = { day: d.label, dayTag: d.tag, time: r.time || '', sub: r.sub || '', track: cols[i] ? cols[i].code : '', trackDesc: cols[i] ? cols[i].desc : '' };
            return '<td class="tt-cell">' + sessionBtnHTML(c, m) + '</td>';
          }).join('');
          rows += '<tr>' + timeCell + cells + '</tr>';
        }
      });
      return '<tbody><tr class="tt-day"><th colspan="' + (cols.length + 1) + '"><div class="tt-day-in"><span class="tt-daylabel">' + esc(d.label || '') + '</span>' + (d.tag ? '<span class="tt-tag">' + esc(d.tag) + '</span>' : '') + '</div></th></tr>' + rows + '</tbody>';
    }).join('');
    return '<div class="tt-desk"><table class="tt" aria-label="' + esc(s.tableLabel || (s.heading || '세션') + ' 타임테이블') + '">' +
      '<colgroup><col class="c-time">' + cols.map(function () { return '<col>'; }).join('') + '</colgroup>' +
      head + body + '</table></div>';
  }

  function timetableMobHTML(s) {
    var cols = s.columns || [];
    return '<div class="tt-mob">' + (s.days || []).map(function (d) {
      var rows = (d.rows || []).map(function (r) {
        var head = '<div class="md-time"><b>' + esc(r.time || '') + '</b>' + (r.sub ? '<small>' + esc(r.sub) + '</small>' : '') + '</div>';
        if (r.all) {
          var a = r.all;
          if (a.badge || a.about || a.facts || a.links) {
            var m = { day: d.label, dayTag: d.tag, time: r.time || '', sub: r.sub || '', track: a.badge || '' };
            var idx = register(a, m);
            return head + '<div class="md-cards"><div class="md-all"><button type="button" class="ss" data-sess="' + idx + '" aria-haspopup="dialog">' +
              badgeHTML(a) + '<span class="ss-title">' + fmt(a.title || '') + '</span>' + (a.by ? '<span class="ss-by">' + fmt(a.by) + '</span>' : '') + '</button></div></div>';
          }
          return head + '<span class="md-alltxt" style="display:block"><b>' + esc(a.title || '') + '</b><em>' + esc(a.by || '') + '</em></span>';
        }
        var cards = (r.cells || []).map(function (c, i) {
          var m = { day: d.label, dayTag: d.tag, time: r.time || '', sub: r.sub || '', track: cols[i] ? cols[i].code : '', trackDesc: cols[i] ? cols[i].desc : '' };
          var idx = register(c, m);
          return '<button type="button" class="md-card ss" data-sess="' + idx + '" aria-haspopup="dialog">' +
            '<span class="md-track">' + esc(cols[i] ? cols[i].code : '') + '</span>' +
            badgeHTML(c) +
            '<span class="ss-title">' + fmt(c.title || '') + '</span>' +
            (c.by ? '<span class="ss-by">' + fmt(c.by) + '</span>' : '') +
            '<span class="ss-more">상세 보기 →</span>' +
          '</button>';
        }).join('');
        return head + '<div class="md-cards">' + cards + '</div>';
      }).join('');
      return '<section class="md"><header class="md-h"><span class="tt-daylabel">' + esc(d.label || '') + '</span>' + (d.tag ? '<span class="tt-tag">' + esc(d.tag) + '</span>' : '') + '</header>' + rows + '</section>';
    }).join('') + '</div>';
  }

  function trackListHTML(s) {
    return '<div class="tracklist">' + (s.tracks || []).map(function (g) {
      var cards = (g.items || []).map(function (it) {
        var idx = register(it, { track: g.tag || '', trackDesc: g.desc || '' });
        return '<button type="button" class="tcard" data-sess="' + idx + '" aria-haspopup="dialog">' +
          (it.badge ? '<span class="tcard-badge">' + esc(it.badge) + '</span>' : '') +
          '<strong class="tcard-title">' + fmt(it.title || '') + '</strong>' +
          '<p class="tcard-desc">' + fmt(it.desc || it.by || '') + '</p>' +
          '<span class="tcard-more">상세 보기 ' + icon('arrow') + '</span>' +
        '</button>';
      }).join('');
      return '<section class="tg"><div class="tg-head"><h3>' + esc(g.tag || '') + '</h3>' + (g.desc ? '<p>' + esc(g.desc) + '</p>' : '') + '</div><div class="tg-grid">' + cards + '</div></section>';
    }).join('') + '</div>';
  }

  function sessionsHTML() {
    var s = CFG.sessions;
    if (!s) return '';
    var tabs = s.tabs || [{ label: '타임테이블' }, { label: '전체 보기' }];
    var tabBtns = tabs.map(function (t, i) {
      return '<button type="button" class="tab-btn" role="tab" id="tab-' + i + '" aria-controls="tabpanel-' + i + '" aria-selected="' + (i === 0 ? 'true' : 'false') + '" tabindex="' + (i === 0 ? '0' : '-1') + '" data-tab="' + i + '">' + esc(t.label) + '</button>';
    }).join('');
    var panel0 = '<div class="tab-panel" role="tabpanel" id="tabpanel-0" aria-labelledby="tab-0">' +
      (tabs[0] && tabs[0].note ? '<p class="sec-lead">' + fmt(tabs[0].note) + '</p>' : '') +
      timetableDeskHTML(s) + timetableMobHTML(s) +
    '</div>';
    var panel1 = '<div class="tab-panel" role="tabpanel" id="tabpanel-1" aria-labelledby="tab-1" hidden>' +
      (tabs[1] && tabs[1].note ? '<p class="sec-lead">' + fmt(tabs[1].note) + '</p>' : '') +
      trackListHTML(s) +
    '</div>';
    return '<section class="sec sess" id="' + esc(s.id || 'sessions') + '" data-spy>' +
      '<div class="wrap">' +
        '<h2 class="sec-h2">' + fmt(s.heading || '세션') + '</h2>' +
        '<div class="tabs" role="tablist" aria-label="' + esc(s.tabsLabel || '보기 전환') + '">' + tabBtns + '</div>' +
        panel0 + panel1 +
      '</div>' +
    '</section>';
  }

  /* ---------- field ---------- */
  function visualHTML(v) {
    v = v || {};
    var tone = v.tone || 'dark';
    var lines = (v.lines || []).map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('');
    return '<div class="visual tone-' + esc(tone) + '">' +
      '<span class="v-bg" aria-hidden="true"></span>' +
      '<span class="v-brackets" aria-hidden="true"></span>' +
      (v.eye ? '<span class="v-eye">' + esc(v.eye) + '</span>' : '') +
      '<div class="v-big-wrap"><span class="v-big">' + esc(v.big || '') + '</span>' + (v.unit ? '<span class="v-unit">' + esc(v.unit) + '</span>' : '') + '</div>' +
      (lines ? '<ul class="v-lines">' + lines + '</ul>' : '') +
    '</div>';
  }
  function fieldHTML() {
    var f = CFG.field;
    if (!f) return '';
    var feat = f.feature;
    var featHTML = feat ? (
      '<' + (feat.href ? 'a class="field-feat" href="' + esc(feat.href) + '"' + (isExt(feat.href) ? ' target="_blank" rel="noopener noreferrer"' : '') : 'div class="field-feat"') + '>' +
        visualHTML(feat.visual) +
        '<h3>' + fmt(feat.h3 || '') + '</h3>' +
        (feat.desc ? '<p>' + fmt(feat.desc) + '</p>' : '') +
      '</' + (feat.href ? 'a' : 'div') + '>'
    ) : '';
    var items = (f.items || []).map(function (it) {
      return '<' + (it.href ? 'a class="field-item" href="' + esc(it.href) + '"' + (isExt(it.href) ? ' target="_blank" rel="noopener noreferrer"' : '') : 'div class="field-item"') + '>' +
        visualHTML(it.visual) +
        '<h3>' + fmt(it.h3 || '') + '</h3>' +
        (it.desc ? '<p>' + fmt(it.desc) + '</p>' : '') +
      '</' + (it.href ? 'a' : 'div') + '>';
    }).join('');
    return '<section class="sec field" id="' + esc(f.id || 'field') + '" data-spy>' +
      '<div class="wrap">' +
        '<h2 class="sec-h2">' + fmt(f.heading || '') + '</h2>' +
        ((f.lead || []).length ? '<p class="sec-lead">' + f.lead.map(function (l) { return '<span>' + fmt(l) + '</span>'; }).join('') + '</p>' : '') +
        featHTML +
        (items ? '<div class="field-grid">' + items + '</div>' : '') +
      '</div>' +
    '</section>';
  }

  /* ---------- floor ---------- */
  function planSVG(plan) {
    var zones = plan.zones || [];
    var out = '<svg class="plan-svg" viewBox="0 0 640 420" preserveAspectRatio="none" aria-hidden="true">';
    function rect(obj, cls) {
      var x = (obj.x / 100) * 640 - ((obj.w || 0) / 100) * 640 / 2;
      var y = (obj.y / 100) * 420 - ((obj.h || 0) / 100) * 420 / 2;
      var w = ((obj.w || 0) / 100) * 640;
      var h = ((obj.h || 0) / 100) * 420;
      return '<rect class="' + cls + '" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="3"/>';
    }
    (plan.corridors || []).forEach(function (c) { out += rect(c, 'zcor'); });
    zones.forEach(function (z) {
      if (!z.w || !z.h) return;
      out += rect(z, 'zb');
      if (z.inner) {
        out += rect({ x: z.x, y: z.y, w: z.w * 0.56, h: z.h * 0.5 }, 'zb-in');
      }
    });
    return out + '</svg>';
  }
  function floorHTML() {
    var f = CFG.floor;
    if (!f) return '';
    var plan = f.plan || {};
    var zones = plan.zones || [];
    var markers = zones.map(function (z) {
      return '<button type="button" class="zone-marker" data-no="' + esc(z.no) + '" style="left:' + z.x + '%;top:' + z.y + '%" aria-label="' + esc(z.no + ' ' + (z.label || '')) + '">' + esc(z.no) + '</button>';
    }).join('');
    // legend
    var flat = [];
    var legend = (f.groups || []).map(function (g) {
      var items = (g.items || []).map(function (it) {
        flat.push(it);
        return '<li><button type="button" class="lgi" data-no="' + esc(it.no) + '"><span class="lgi-num">' + esc(it.no) + '</span><span><span class="lgi-t">' + esc(it.title) + '</span><span class="lgi-d">' + esc(it.desc || '') + '</span></span></button></li>';
      }).join('');
      if (!g.name) return items;
      return '<li class="lgroup"><p class="lgroup-name">' + esc(g.name) + '</p><ul class="legend" style="margin:0">' + items + '</ul></li>';
    }).join('');
    flat.forEach(function (it) { ZONE[String(it.no)] = it; ZONE_ORDER.push(String(it.no)); });
    var rows = (f.rows || []).map(function (r) { return '<div class="floor-row"><dt>' + esc(r.label) + '</dt><dd>' + fmt(r.value) + '</dd></div>'; }).join('');
    var acts = (f.actions || []).map(function (a) { return A(a.href, 'pill-btn', esc(a.label)); }).join('');
    var venue = f.venue || {};
    return '<section class="sec floor" id="' + esc(f.id || 'floor') + '" data-spy>' +
      '<div class="wrap">' +
        '<h2 class="sec-h2">' + fmt(f.heading || '장소') + '</h2>' +
        '<div class="floor-grid">' +
          '<div class="floor-card">' +
            (plan.caption ? '<p class="plan-cap">' + esc(plan.caption) + '</p>' : '') +
            '<div class="plan" id="plan" role="img" aria-label="' + esc(plan.aria || plan.caption || '배치도') + '">' + planSVG(plan) + markers + '</div>' +
            '<p class="floor-detail" id="floorDetail" aria-live="polite"></p>' +
          '</div>' +
          '<div class="floor-card">' +
            '<h3 class="floor-name">' + esc(venue.name || '') + '</h3>' +
            (venue.addr ? '<p class="floor-addr">' + fmt(venue.addr) + '</p>' : '') +
            '<ul class="legend" style="list-style:none">' + legend + '</ul>' +
            (rows ? '<dl class="floor-rows">' + rows + '</dl>' : '') +
            (acts ? '<div class="floor-acts">' + acts + '</div>' : '') +
          '</div>' +
        '</div>' +
      '</div>' +
    '</section>';
  }
  function setZone(no) {
    no = String(no);
    $$('.zone-marker').forEach(function (m) { m.classList.toggle('on', m.getAttribute('data-no') === no); });
    $$('.lgi').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-no') === no); });
    var z = ZONE[no];
    var d = $('#floorDetail');
    if (d && z) d.innerHTML = '<b>' + esc(z.no) + '</b>' + esc(z.title) + (z.desc ? ' — ' + esc(z.desc) : '');
    if (d && !z) d.textContent = '';
  }

  /* ---------- faq ---------- */
  function faqHTML() {
    var f = CFG.faq;
    if (!f) return '';
    var items = (f.items || []).map(function (it) {
      return '<details class="faq-item"><summary><span class="faq-q">' + fmt(it.q || '') + '</span><span class="faq-ic" aria-hidden="true">' + icon('plus') + '</span></summary><p class="faq-a">' + fmt(it.a || '') + '</p></details>';
    }).join('');
    return '<section class="sec faq" id="' + esc(f.id || 'faq') + '" data-spy>' +
      '<div class="wrap">' +
        '<h2 class="sec-h2">' + fmt(f.heading || 'FAQ') + '</h2>' +
        (f.lead ? '<p class="sec-lead">' + fmt(f.lead) + '</p>' : '') +
        '<div class="faq-list">' + items + '</div>' +
      '</div>' +
    '</section>';
  }

  /* ---------- share ---------- */
  function shareHTML() {
    var s = CFG.share;
    if (!s) return '';
    var btns = (s.items || []).map(function (it) {
      if (it.action === 'copy') {
        return '<button type="button" class="share-btn" data-copy aria-label="' + esc(it.label) + '" title="' + esc(it.label) + '">' + (icon(it.icon || 'copy')) + '</button>';
      }
      return '<a class="share-btn" href="' + esc(it.href) + '"' + (isExt(it.href) ? ' target="_blank" rel="noopener noreferrer"' : '') + ' aria-label="' + esc(it.label) + '" title="' + esc(it.label) + '">' + (icon(it.icon || 'link')) + '</a>';
    }).join('');
    return '<section class="share" id="share" aria-label="공유">' +
      '<div class="wrap">' +
        '<h2>' + fmt(s.heading || '공유하기') + '</h2>' +
        '<div class="share-btns">' + btns + '</div>' +
        '<p class="share-status" id="shareStatus" role="status" aria-live="polite"></p>' +
      '</div>' +
    '</section>';
  }

  /* ---------- footer ---------- */
  function footerHTML() {
    var f = CFG.footer || {};
    var links = (f.links || []).map(function (l, i) {
      return (i ? '<i>|</i>' : '') + A(l.href, '', esc(l.label));
    }).join('');
    var note = (f.note || []).map(function (n) { return '<span>' + fmt(n) + '</span>'; }).join('');
    return '<footer class="foot">' +
      '<div class="wrap">' +
        '<div class="foot-in">' +
          '<div class="foot-brand"><span class="def">' + esc(f.brandDef || (CFG.header || {}).brandDef || 'define:') + '</span>' + esc(f.brandStrong || (CFG.header || {}).brandStrong || '') + '</div>' +
          '<nav class="foot-links" aria-label="바닥글 링크">' + links + '</nav>' +
          (note ? '<p class="foot-note">' + note + '</p>' : '') +
          '<p class="foot-copy">' + esc(f.copyright || '') + '</p>' +
        '</div>' +
      '</div>' +
    '</footer>';
  }

  /* ---------- modal ---------- */
  function modalHTML() {
    return '<div class="modal" id="modal" hidden>' +
      '<div class="modal-backdrop" data-close></div>' +
      '<div class="modal-panel" role="dialog" aria-modal="true" aria-labelledby="modalTitle" id="modalPanel">' +
        '<button type="button" class="modal-x" data-close aria-label="닫기">' + icon('close') + '</button>' +
        '<div id="modalBody"></div>' +
      '</div>' +
    '</div>';
  }
  function openModal(idx) {
    var rec = REG[idx];
    if (!rec) return;
    var it = rec.item, m = rec.meta || {};
    var metaBits = [];
    if (m.track) metaBits.push('<span class="pill pill-soft">' + esc(m.track) + '</span>');
    if (it.badge && it.badge !== m.track) metaBits.push('<span class="pill pill-dark">' + esc(it.badge) + '</span>');
    var when = [];
    if (m.day) when.push(m.day + (m.dayTag ? ' · ' + m.dayTag : ''));
    if (m.time) when.push(m.time + (m.sub ? ' ' + m.sub : ''));
    if (when.length) metaBits.push('<span class="modal-time">' + esc(when.join(' / ')) + '</span>');
    var facts = (it.facts || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('');
    var links = (it.links || []).map(function (l, i) {
      return A(l.href, 'btn-outline', esc(l.label) + ' ' + icon('arrowUR'));
    }).join('');
    var body = '<div class="modal-meta">' + metaBits.join('') + '</div>' +
      '<h2 class="modal-title" id="modalTitle">' + fmt(it.title || '') + '</h2>' +
      (it.by ? '<p class="modal-by">' + fmt(it.by) + '</p>' : '') +
      '<p class="modal-about">' + fmt(it.about || it.desc || '') + '</p>' +
      (facts ? '<ul class="chips">' + facts + '</ul>' : '') +
      (links ? '<div class="modal-links">' + links + '</div>' : '');
    $('#modalBody').innerHTML = body;
    var modal = $('#modal');
    lastFocus = document.activeElement;
    modal.hidden = false;
    document.body.classList.add('modal-open');
    requestAnimationFrame(function () { modal.classList.add('on'); });
    var x = $('.modal-x', modal);
    if (x) x.focus();
  }
  function closeModal() {
    var modal = $('#modal');
    if (!modal || modal.hidden) return;
    modal.classList.remove('on');
    document.body.classList.remove('modal-open');
    setTimeout(function () { modal.hidden = true; }, 220);
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) {} }
  }

  /* ---------- render ---------- */
  function render() {
    applyTheme();
    var app = document.getElementById('app');
    app.innerHTML = headerHTML() +
      '<main id="main">' +
        heroHTML() +
        recapHTML() +
        sessionsHTML() +
        fieldHTML() +
        floorHTML() +
        faqHTML() +
        shareHTML() +
      '</main>' +
      footerHTML() +
      modalHTML();
    bind();
    drawGrid();
    // hero intro rollout
    var hero = document.getElementById('top');
    if (hero && !REDUCED) {
      var words = ((CFG.hero || {}).intro || {}).words || [];
      if (words.length) requestAnimationFrame(function () { hero.classList.add('intro-ready'); });
    }
    // floor default zone
    if (ZONE_ORDER.length) setZone(ZONE_ORDER[0]);
    onScroll();
  }

  /* ---------- bindings ---------- */
  function bind() {
    // tabs
    $$('.tab-btn').forEach(function (btn) {
      btn.addEventListener('click', function () { selectTab(btn.getAttribute('data-tab')); });
      btn.addEventListener('keydown', function (e) {
        var k = e.key;
        if (k !== 'ArrowRight' && k !== 'ArrowLeft') return;
        e.preventDefault();
        var all = $$('.tab-btn');
        var i = all.indexOf(btn);
        var n = (i + (k === 'ArrowRight' ? 1 : -1) + all.length) % all.length;
        all[n].focus();
        selectTab(all[n].getAttribute('data-tab'));
      });
    });
    // sessions → modal
    document.addEventListener('click', function (e) {
      var s = e.target.closest ? e.target.closest('[data-sess]') : null;
      if (s) { openModal(parseInt(s.getAttribute('data-sess'), 10)); return; }
      var cl = e.target.closest ? e.target.closest('[data-close]') : null;
      if (cl) { closeModal(); return; }
      var z = e.target.closest ? e.target.closest('[data-no]') : null;
      if (z && !z.closest('.modal')) { setZone(z.getAttribute('data-no')); return; }
      var cp = e.target.closest ? e.target.closest('[data-copy]') : null;
      if (cp) { copyLink(); }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { closeModal(); return; }
      if (e.key === 'Tab') {
        var panel = $('#modalPanel');
        if (!panel || $('#modal').hidden) return;
        var f = $$('a[href], button:not([disabled])', panel);
        if (!f.length) return;
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', debounce(function () { drawGrid(); onScroll(); }, 150));
  }

  function selectTab(i) {
    i = String(i);
    $$('.tab-btn').forEach(function (b) {
      var on = b.getAttribute('data-tab') === i;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.setAttribute('tabindex', on ? '0' : '-1');
    });
    $$('.tab-panel').forEach(function (p, j) { p.hidden = String(j) !== i; });
  }

  function copyLink() {
    var url = location.href.split('#')[0];
    var st = $('#shareStatus');
    function done() { if (st) st.textContent = '링크를 복사했습니다 — ' + url; }
    function fallback() {
      try {
        var ta = document.createElement('textarea');
        ta.value = url; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); done();
      } catch (e) { if (st) st.textContent = url; }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, fallback);
    else fallback();
  }

  /* ---------- scroll state ---------- */
  function onScroll() {
    var y = window.pageYOffset || document.documentElement.scrollTop || 0;
    var hero = document.getElementById('top');
    var hdr = document.getElementById('hdr');
    if (hdr && hero) {
      var lim = hero.offsetHeight - 80;
      hdr.classList.toggle('scrolled', y > lim);
    }
    // scroll spy over [data-spy] sections
    var secs = $$('[data-spy]');
    if (secs.length) {
      var active = null;
      secs.forEach(function (s) {
        if (s.getBoundingClientRect().top <= 140) active = s;
      });
      var id = active ? active.id : '';
      $$('.hdr-nav a').forEach(function (a) {
        var href = a.getAttribute('data-nav') || a.getAttribute('href') || '';
        a.classList.toggle('on', href === '#' + id);
      });
    }
  }

  /* ---------- hero perspective grid canvas ---------- */
  function drawGrid() {
    var c = document.getElementById('heroGrid');
    if (!c) return;
    var hero = c.parentElement;
    var w = hero.clientWidth, h = hero.clientHeight;
    if (!w || !h) return;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    var ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    var rgb = limeRgb();
    var vx = w / 2, vy = h * 0.46;
    var cols = w < 640 ? 9 : (w < 1000 ? 12 : 17);
    function fan(edgeY, nearA, farA) {
      for (var i = -cols; i <= cols; i++) {
        var ex = vx + (i / cols) * w * 1.9;
        var g = ctx.createLinearGradient(vx, vy, ex, edgeY);
        g.addColorStop(0, 'rgba(' + rgb + ',0)');
        g.addColorStop(0.42, 'rgba(' + rgb + ',' + nearA.toFixed(3) + ')');
        g.addColorStop(1, 'rgba(' + rgb + ',' + farA.toFixed(3) + ')');
        ctx.strokeStyle = g; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(vx, vy); ctx.lineTo(ex, edgeY); ctx.stroke();
      }
    }
    fan(h, 0.15, 0.48);   // floor
    fan(0, 0.10, 0.34);   // ceiling
    var n = 13, k, t, y;
    for (k = 1; k <= n; k++) { t = k / n; y = vy + (h - vy) * Math.pow(t, 2.0); ctx.strokeStyle = 'rgba(' + rgb + ',' + (0.05 + 0.34 * t).toFixed(3) + ')'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    for (k = 1; k <= 10; k++) { t = k / 10; y = vy - vy * Math.pow(t, 2.0); ctx.strokeStyle = 'rgba(' + rgb + ',' + (0.04 + 0.24 * t).toFixed(3) + ')'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  }

  /* ---------- go ---------- */
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', render);
  else render();
})();
