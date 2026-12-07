// Embeddable consent banner. Independent of the CookieYes Auth Service's
// own dashboard/session — it only ever reads the public categories API
// and writes its own first-party cookie in the visitor's browser.
//
// Usage: <script src="https://your-api.example.com/banner.js" data-site-id="..."></script>
(function () {
  'use strict';

  var COOKIE_NAME = 'cky_consent';
  var COOKIE_DAYS = 365;

  var currentScript = document.currentScript;
  var siteId = currentScript && currentScript.getAttribute('data-site-id');
  var apiBase = currentScript.getAttribute('data-api') || new URL(currentScript.src).origin;
  // Same folder as banner.js unless overridden — this is the existing
  // bundled copy, used whenever the site id isn't set up yet.
  var configUrl = currentScript.getAttribute('data-config') || new URL('config.json', currentScript.src).href;

  function getCookie(name) {
    var match = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
    return match ? decodeURIComponent(match[1]) : null;
  }

  function setCookie(name, value, days) {
    var expires = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toUTCString();
    document.cookie = name + '=' + encodeURIComponent(value) + '; expires=' + expires + '; path=/; SameSite=Lax';
  }

  // Used when the API doesn't send a layout (e.g. the config.json fallback).
  var DEFAULT_LAYOUT = {
    noticeType: 'banner', // 'box' | 'banner' | 'popup'
    position: 'bottom', // banner: 'bottom' | 'top'; box: 'bottom-left' | 'bottom-right'; popup: 'center'
    preferenceCenter: 'center', // 'center' | 'sidebar' | 'pushdown'
    categoriesOnFirstLayer: false,
  };

  // Colours come from the dashboard's Colours tab as
  // { notice: { acceptBackground: '#..' }, preference: {...}, revisit: {...} }
  // and become CSS variables such as --cky-notice-accept-background. Every
  // var() below has the Light theme as its fallback, so a missing colour
  // (or no colours at all) still draws a readable banner.
  var HEX_COLOR = /^#[0-9a-f]{6}$/i;

  function colorsToCssVars(colors) {
    var css = '';
    ['notice', 'preference', 'revisit'].forEach(function (section) {
      var values = (colors && colors[section]) || {};
      Object.keys(values).forEach(function (key) {
        if (!HEX_COLOR.test(values[key])) return; // only ever emit #rrggbb into CSS
        css += '--cky-' + section + '-' + key.replace(/[A-Z]/g, function (c) { return '-' + c.toLowerCase(); }) + ':' + values[key] + ';';
      });
    });
    return css;
  }

  function button(scope, name, fallbackBg, fallbackText, fallbackBorder) {
    var v = '--cky-' + scope + '-' + name + '-';
    return 'background:var(' + v + 'background,' + fallbackBg + ');color:var(' + v + 'text,' + fallbackText + ');border-color:var(' + v + 'border,' + fallbackBorder + ');';
  }

  var STYLES =
    '.cky-root{font:14px/1.5 system-ui,-apple-system,sans-serif;}' +
    '.cky-root *{box-sizing:border-box;}' +
    '.cky-overlay{position:fixed;inset:0;background:rgba(0,0,0,.4);z-index:2147483645;}' +
    '.cky-notice{position:fixed;z-index:2147483646;background:var(--cky-notice-background,#fff);color:var(--cky-notice-text,#212121);border:1px solid var(--cky-notice-border,#f4f4f4);padding:18px 24px 10px;box-shadow:0 -1px 12px rgba(0,0,0,.15);max-height:90vh;overflow-y:auto;}' +
    '.cky-banner{left:0;right:0;}' +
    '.cky-banner.cky-pos-bottom{bottom:0;}' +
    '.cky-banner.cky-pos-top{top:0;box-shadow:0 1px 12px rgba(0,0,0,.15);}' +
    '.cky-box{width:440px;max-width:calc(100% - 32px);bottom:24px;border-radius:6px;}' +
    '.cky-box.cky-pos-bottom-left{left:24px;}' +
    '.cky-box.cky-pos-bottom-right{right:24px;}' +
    '.cky-popup{width:560px;max-width:calc(100% - 32px);top:50%;left:50%;transform:translate(-50%,-50%);border-radius:6px;}' +
    '.cky-title{font-size:18px;font-weight:700;margin:0 0 8px;}' +
    '.cky-notice .cky-title{color:var(--cky-notice-title,#212121);}' +
    '.cky-body{display:flex;align-items:center;gap:24px;}' +
    '.cky-text{margin:0;flex:1;}' +
    '.cky-buttons{display:flex;gap:10px;flex-shrink:0;}' +
    '.cky-box .cky-body,.cky-popup .cky-body{flex-direction:column;align-items:stretch;gap:14px;}' +
    '.cky-btn{flex:1;padding:9px 18px;border:2px solid;border-radius:2px;font:inherit;font-weight:500;cursor:pointer;white-space:nowrap;}' +
    '.cky-notice .cky-btn-accept{' + button('notice', 'accept', '#1863dc', '#fff', '#1863dc') + '}' +
    '.cky-notice .cky-btn-reject{' + button('notice', 'reject', '#1863dc', '#fff', '#1863dc') + '}' +
    '.cky-notice .cky-btn-customise{' + button('notice', 'customise', '#fff', '#1863dc', '#1863dc') + '}' +
    '.cky-pref-foot .cky-btn-accept{' + button('preference', 'accept', '#1863dc', '#fff', '#1863dc') + '}' +
    '.cky-pref-foot .cky-btn-reject{' + button('preference', 'reject', '#fff', '#1863dc', '#1863dc') + '}' +
    '.cky-pref-foot .cky-btn-save{' + button('preference', 'save', '#fff', '#1863dc', '#1863dc') + '}' +
    '.cky-powered{text-align:right;font-size:11px;opacity:.75;margin-top:8px;}' +
    '.cky-inline{display:flex;flex-wrap:wrap;gap:8px 20px;margin-top:12px;padding-top:10px;border-top:1px solid var(--cky-notice-border,#eee);}' +
    '.cky-inline label{display:flex;align-items:center;gap:6px;font-weight:500;}' +
    '.cky-pref{position:fixed;z-index:2147483646;background:var(--cky-preference-background,#fff);color:var(--cky-preference-text,#212121);border:1px solid var(--cky-preference-border,#f4f4f4);display:flex;flex-direction:column;box-shadow:0 4px 24px rgba(0,0,0,.2);}' +
    '.cky-pref .cky-title{color:var(--cky-preference-title,#212121);}' +
    '.cky-pref-center{width:640px;max-width:calc(100% - 32px);max-height:calc(100% - 64px);top:50%;left:50%;transform:translate(-50%,-50%);border-radius:6px;}' +
    '.cky-pref-sidebar{width:420px;max-width:90%;top:0;bottom:0;left:0;}' +
    '.cky-pref-head{display:flex;align-items:center;justify-content:space-between;padding:16px 22px;border-bottom:1px solid var(--cky-preference-border,#eee);}' +
    '.cky-pref-head .cky-title{margin:0;}' +
    '.cky-close{background:none;border:0;font-size:24px;line-height:1;cursor:pointer;color:inherit;}' +
    '.cky-pref-body{padding:4px 22px;overflow-y:auto;flex:1;}' +
    '.cky-pushdown{margin-top:12px;border-top:1px solid var(--cky-notice-border,#eee);max-height:50vh;overflow-y:auto;}' +
    '.cky-cat{padding:12px 0;border-bottom:1px solid var(--cky-preference-border,#f0f0f0);}' +
    '.cky-cat:last-child{border-bottom:0;}' +
    '.cky-cat-head{display:flex;justify-content:space-between;align-items:center;gap:12px;}' +
    '.cky-cat p{margin:6px 0 0;font-size:13px;opacity:.8;}' +
    '.cky-always{font-size:12px;font-weight:600;color:#008000;}' +
    '.cky-switch{appearance:none;-webkit-appearance:none;width:38px;height:20px;border-radius:10px;background:var(--cky-preference-toggle-off,#d0d5d2);position:relative;cursor:pointer;margin:0;flex-shrink:0;}' +
    '.cky-switch::after{content:"";position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:#fff;transition:transform .15s;}' +
    '.cky-switch:checked{background:var(--cky-preference-toggle-on,#1863dc);}' +
    '.cky-switch:checked::after{transform:translateX(18px);}' +
    '.cky-switch:focus-visible{outline:2px solid var(--cky-preference-toggle-on,#1863dc);outline-offset:2px;}' +
    '.cky-pref-foot{display:flex;gap:10px;padding:14px 22px;border-top:1px solid var(--cky-preference-border,#eee);}' +
    '.cky-pushdown .cky-pref-foot{padding:12px 0 4px;}' +
    '.cky-revisit{position:fixed;left:20px;bottom:20px;z-index:2147483644;width:48px;height:48px;border-radius:50%;border:0;cursor:pointer;display:flex;align-items:center;justify-content:center;background:var(--cky-revisit-background,#0056a7);color:var(--cky-revisit-icon,#fff);box-shadow:0 2px 8px rgba(0,0,0,.25);}' +
    '@media (max-width:640px){.cky-body,.cky-buttons,.cky-pref-foot{flex-direction:column;align-items:stretch;}' +
    '.cky-body{gap:12px;}.cky-box{left:16px!important;right:16px!important;bottom:16px;width:auto;}}';

  var COOKIE_ICON =
    '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="currentColor"><path d="M12 2a10 10 0 1 0 10 10 4 4 0 0 1-5-5 4 4 0 0 1-5-5Zm-3.5 7a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Zm6 6a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Zm-7 1a1 1 0 1 1 0 2 1 1 0 0 1 0-2Z"/></svg>';

  // Category copy comes from the site owner's dashboard — never trust it as HTML.
  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function readSavedChoices() {
    try {
      var saved = JSON.parse(getCookie(COOKIE_NAME));
      return saved && saved.choices;
    } catch (e) {
      return null;
    }
  }

  function renderBanner(result) {
    var categories = result.categories;
    var layout = Object.assign({}, DEFAULT_LAYOUT, result.layout || {});
    var savedChoices = readSavedChoices();

    var choices = {};
    categories.forEach(function (category) {
      choices[category.key] =
        category.key === 'necessary' || !!(savedChoices && savedChoices[category.key]);
    });

    var style = document.createElement('style');
    style.textContent = STYLES;
    document.head.appendChild(style);

    var root = document.createElement('div');
    root.className = 'cky-root';
    root.setAttribute('style', colorsToCssVars(result.colors));
    document.body.appendChild(root);

    // 'notice'      — first layer (no consent yet)
    // 'preferences' — preference centre open
    // 'revisit'     — consent given: only the revisit button
    var view = savedChoices ? 'revisit' : 'notice';
    // Where the preference centre was opened from: push-down needs the notice.
    var openedFromRevisit = false;

    function isPushdown() {
      return layout.preferenceCenter === 'pushdown' && !openedFromRevisit;
    }

    function checkbox(category, className) {
      var isNecessary = category.key === 'necessary';
      return (
        '<input type="checkbox"' + (className ? ' class="' + className + '"' : '') +
        ' data-key="' + escapeHtml(category.key) + '"' +
        (choices[category.key] ? ' checked' : '') + (isNecessary ? ' disabled' : '') +
        ' aria-label="' + escapeHtml(category.label) + '">'
      );
    }

    function categoryList() {
      return categories
        .map(function (category) {
          var control = category.key === 'necessary' ? '<span class="cky-always">Always Active</span>' : checkbox(category, 'cky-switch');
          return (
            '<div class="cky-cat"><div class="cky-cat-head"><strong>' + escapeHtml(category.label) + '</strong>' + control + '</div>' +
            '<p>' + escapeHtml(category.description) + '</p></div>'
          );
        })
        .join('');
    }

    var preferenceFooter =
      '<div class="cky-pref-foot">' +
      '<button class="cky-btn cky-btn-reject" data-action="reject-all">Reject All</button>' +
      '<button class="cky-btn cky-btn-save" data-action="save">Save My Preferences</button>' +
      '<button class="cky-btn cky-btn-accept" data-action="accept-all">Accept All</button>' +
      '</div>';

    // Re-reads every checkbox currently on screen into `choices`, so a
    // toggle survives switching between the notice and the preference centre.
    function syncChoices() {
      root.querySelectorAll('input[data-key]').forEach(function (input) {
        choices[input.getAttribute('data-key')] = input.checked;
      });
    }

    function noticeHtml() {
      var preferenceOpen = view === 'preferences';
      var inlineCategories = layout.categoriesOnFirstLayer && !preferenceOpen
        ? '<div class="cky-inline">' +
          categories.map(function (category) {
            return '<label>' + checkbox(category) + escapeHtml(category.label) + '</label>';
          }).join('') +
          '</div>'
        : '';

      // With categories on the first layer, "Accept All"'s neighbour saves
      // what the visitor ticked instead of opening the preference centre.
      var secondary = layout.categoriesOnFirstLayer
        ? '<button class="cky-btn cky-btn-customise" data-action="save">Save</button>'
        : '<button class="cky-btn cky-btn-customise" data-action="toggle-preferences" aria-expanded="' + preferenceOpen + '">' +
          (isPushdown() && preferenceOpen ? 'Hide preferences' : 'Customise') + '</button>';

      return (
        '<div class="cky-notice cky-' + escapeHtml(layout.noticeType) + ' cky-pos-' + escapeHtml(layout.position) +
        '" role="dialog" aria-label="Cookie consent">' +
        '<p class="cky-title">We value your privacy</p>' +
        '<div class="cky-body"><p class="cky-text">We use cookies to enhance your browsing experience, serve personalised ads or content, and analyse our traffic. By clicking "Accept All", you consent to our use of cookies.</p>' +
        '<div class="cky-buttons">' + secondary +
        '<button class="cky-btn cky-btn-reject" data-action="reject-all">Reject All</button>' +
        '<button class="cky-btn cky-btn-accept" data-action="accept-all">Accept All</button>' +
        '</div></div>' +
        inlineCategories +
        (isPushdown() && preferenceOpen ? '<div class="cky-pushdown">' + categoryList() + preferenceFooter + '</div>' : '') +
        '<div class="cky-powered">Powered by <strong>CookieYes</strong></div>' +
        '</div>'
      );
    }

    function render() {
      var preferenceOpen = view === 'preferences';
      var html = '';

      var overlay = (view === 'notice' && layout.noticeType === 'popup') ||
        (preferenceOpen && (!isPushdown() || layout.noticeType === 'popup'));
      if (overlay) html += '<div class="cky-overlay"></div>';

      if (view === 'notice' || (preferenceOpen && isPushdown())) html += noticeHtml();

      if (preferenceOpen && !isPushdown()) {
        html +=
          '<div class="cky-pref cky-pref-' + (layout.preferenceCenter === 'sidebar' ? 'sidebar' : 'center') +
          '" role="dialog" aria-label="Consent preferences">' +
          '<div class="cky-pref-head"><p class="cky-title">Customise Consent Preferences</p>' +
          '<button class="cky-close" data-action="close-preferences" aria-label="Close">&times;</button></div>' +
          '<div class="cky-pref-body">' + categoryList() + '</div>' +
          preferenceFooter +
          '</div>';
      }

      if (view === 'revisit') {
        html += '<button class="cky-revisit" data-action="revisit" aria-label="Consent preferences" title="Consent preferences">' + COOKIE_ICON + '</button>';
      }

      root.innerHTML = html;
    }

    render();

    function finish() {
      setCookie(COOKIE_NAME, JSON.stringify({ v: 1, choices: choices, ts: Date.now() }), COOKIE_DAYS);
      openedFromRevisit = false;
      view = 'revisit';
      render();
    }

    root.addEventListener('click', function (event) {
      var target = event.target.closest('[data-action]');
      if (!target) return;
      var action = target.getAttribute('data-action');

      if (action === 'revisit') {
        openedFromRevisit = true;
        view = 'preferences';
        render();
        return;
      }

      if (action === 'toggle-preferences' || action === 'close-preferences') {
        syncChoices();
        if (action === 'close-preferences') view = openedFromRevisit ? 'revisit' : 'notice';
        else view = view === 'preferences' ? 'notice' : 'preferences';
        render();
        return;
      }

      if (action === 'accept-all' || action === 'reject-all') {
        categories.forEach(function (category) {
          choices[category.key] = action === 'accept-all' || category.key === 'necessary';
        });
      } else if (action === 'save') {
        syncChoices();
      }
      finish();
    });
  }

  // Try the user's own categories by site id first; fall back to the
  // bundled config.json whenever that's not possible — no site id, the
  // id is unknown, the request fails, or the account has no categories yet.
  function fetchRemoteCategories() {
    if (!siteId) return Promise.reject(new Error('no site id configured'));

    return fetch(apiBase + '/api/public/categories/' + encodeURIComponent(siteId)).then(function (res) {
      if (!res.ok) throw new Error('failed to load categories (' + res.status + ')');
      return res.json();
    }).then(function (body) {
      var categories = body.data && body.data.categories;
      if (!categories || !categories.length) throw new Error('no categories for this site id');
      return { categories: categories, layout: body.data.layout, colors: body.data.colors };
    });
  }

  function fetchConfigCategories() {
    return fetch(configUrl).then(function (res) {
      if (!res.ok) throw new Error('failed to load config.json (' + res.status + ')');
      return res.json();
    }).then(function (config) {
      return { categories: config.categories, layout: config.layout, colors: config.colors };
    });
  }

  fetchRemoteCategories()
    .catch(function (err) {
      console.warn('[banner.js] falling back to config.json —', err.message);
      return fetchConfigCategories();
    })
    .then(renderBanner)
    .catch(function (err) {
      console.error('[banner.js] could not load categories from either source', err);
    });
})();
