// Embeddable consent banner. Independent of the CookieYes Auth Service's
// own dashboard/session — it only talks to the public API (reads the site's
// banner settings, and records each consent choice for the site's Consent
// Log) and writes its own first-party cookie in the visitor's browser.
//
// Usage: <script src="https://your-api.example.com/banner.js" data-site-id="..."></script>
//
// Optional attributes:
//   data-region="us" | "eu" — with the "GDPR & US State Laws" template,
//     force which banner is shown instead of guessing from the time zone.
//   data-country="DE" — treat the visitor as being in this country (ISO
//     code) for the geo-target and US checks, instead of the time zone.
//
// Holding back scripts until the visitor consents:
//   1. Tagged scripts (the reliable way): write a script as
//        <script type="text/plain" data-cky-category="analytics" src="…"></script>
//      (or inline). The browser ignores it; this file turns it back into a
//      real script once that category is accepted.
//   2. Script URL Patterns from the dashboard's Cookie List: a script whose
//      src contains a pattern is held back until the pattern's category is
//      accepted — scripts added later by other scripts (tag managers), and
//      scripts further down the page. Patterns are remembered from the
//      visitor's previous page view, so on their very first page view only
//      tagged scripts are guaranteed to wait. Put this script first in <head>.
//   On reject, cookies listed for the refused categories are deleted
//   (a Cookie ID ending in * matches every cookie starting with it).
//
// Reading the choice from the site's own code:
//   window.ckyConsent → { consentId, mode, categories: { analytics: true, … } }
//   events on document: 'cookieyes_banner_load' (choice known on page load) and
//   'cookieyes_consent_update' (visitor chose) — detail { accepted, rejected, consentId, mode, action }.
//
// Any element on the page with a data-cky-revisit attribute reopens the
// consent preferences when clicked (useful when the floating revisit
// button is turned off). So does calling revisitCkyConsent(), which is what
// the General tab's "Do Not Sell" footer link does:
//   <a href="javascript:void(0)" onclick="revisitCkyConsent()">Do Not Sell or Share My Personal Information</a>
(function () {
  'use strict';

  var COOKIE_NAME = 'cky_consent';

  // document.currentScript is null when this file is run in an unusual way
  // (e.g. as a module, or eval'd by another script). Then fall back to the
  // <script data-site-id> tag on the page; with neither there's nothing to do.
  var currentScript = document.currentScript || document.querySelector('script[data-site-id]');
  if (!currentScript || window.__ckyBannerLoaded) return; // no tag, or loaded twice
  window.__ckyBannerLoaded = true;

  var attr = function (name) {
    return currentScript.getAttribute(name) || '';
  };
  var siteId = attr('data-site-id');
  var apiBase;
  try {
    apiBase = attr('data-api') || new URL(currentScript.src, location.href).origin;
  } catch (e) {
    apiBase = location.origin;
  }
  // data-lang="de" on the tag picks the banner's language when the site has it
  // enabled (it beats the page's <html lang> and the browser's languages).
  var langOverride = attr('data-lang');

  // Global Privacy Control: the browser's "do not sell or share" signal.
  // Only honoured on the US opt-out banner (see renderBanner).
  var gpcOn = navigator.globalPrivacyControl === true;
  var regionOverride = attr('data-region').toLowerCase();
  var countryOverride = attr('data-country').toUpperCase();

  // ---- Google Consent Mode v2 ----
  // Turned on by data-gcm="on" in the snippet (the General tab's switch adds
  // it). Read from the tag, not the API: the default below must reach
  // dataLayer before any Google tag runs, and the API answers too late.
  var gcmEnabled = attr('data-gcm').toLowerCase() === 'on';

  if (gcmEnabled) {
    window.dataLayer = window.dataLayer || [];
    // Reuse the site's own gtag if it already has one. Ours must push the
    // `arguments` object, not an array: Google ignores plain arrays.
    if (typeof window.gtag !== 'function') {
      window.gtag = function () {
        window.dataLayer.push(arguments);
      };
    }
    // Before the visitor has chosen: everything denied except security.
    // wait_for_update gives the saved/new choice up to 500 ms to arrive
    // before Google tags act on this default.
    window.gtag('consent', 'default', {
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
      analytics_storage: 'denied',
      functionality_storage: 'denied',
      personalization_storage: 'denied',
      security_storage: 'granted',
      wait_for_update: 500,
    });
  }

  // Our categories → Google's signals. "necessary" is security_storage,
  // which the default already grants. "performance" has no Google signal.
  var GCM_SIGNALS = {
    functional: ['functionality_storage', 'personalization_storage'],
    analytics: ['analytics_storage'],
    advertisement: ['ad_storage', 'ad_user_data', 'ad_personalization'],
  };

  // Tells Google tags what's allowed now. Called from applyConsent, which
  // every path goes through (saved choice, new choice, US opt-out, no
  // banner/paused), using isAllowed so those paths' rules all apply.
  function sendGoogleConsentUpdate() {
    if (!gcmEnabled) return;
    var signals = { security_storage: 'granted' };
    Object.keys(GCM_SIGNALS).forEach(function (category) {
      var state = isAllowed(category) ? 'granted' : 'denied';
      GCM_SIGNALS[category].forEach(function (signal) {
        signals[signal] = state;
      });
    });
    window.gtag('consent', 'update', signals);
  }

  function getCookie(name) {
    var match = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
    return match ? decodeURIComponent(match[1]) : null;
  }

  function setCookie(name, value, days) {
    var expires = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toUTCString();
    document.cookie = name + '=' + encodeURIComponent(value) + '; expires=' + expires + '; path=/; SameSite=Lax';
  }

  // Used for anything the API doesn't send (e.g. an older server).
  var DEFAULT_LAYOUT = {
    noticeType: 'banner', // 'box' | 'banner' | 'popup'
    position: 'bottom', // banner: 'bottom' | 'top'; box: 'bottom-left' | 'bottom-right'; popup: 'center'
    preferenceCenter: 'center', // 'center' | 'sidebar' | 'pushdown'
    categoriesOnFirstLayer: false,
  };

  // Banner text from the dashboard's Content tab. Kept in step with
  // server/src/data/bannerContent.js, which the API fills in from.
  var DEFAULT_CONTENT = {
    notice: {
      title: 'We value your privacy',
      message: 'We use cookies to enhance your browsing experience, serve personalised ads or content, and analyse our traffic. By clicking "Accept All", you consent to our use of cookies.',
      privacyLinkText: 'Cookie Policy',
      privacyLinkUrl: '',
      acceptLabel: 'Accept All',
      acceptEnabled: true,
      rejectLabel: 'Reject All',
      rejectEnabled: true,
      customiseLabel: 'Customise',
      customiseEnabled: true,
      closeButton: false,
    },
    preference: {
      title: 'Customise Consent Preferences',
      overview: 'We use cookies to help you navigate efficiently and perform certain functions. You will find detailed information about all cookies under each consent category below.',
      saveLabel: 'Save My Preferences',
      showMoreLabel: 'Show more',
      showLessLabel: 'Show less',
    },
    cookieList: {
      cookieHeading: 'Cookie',
      durationHeading: 'Duration',
      descriptionHeading: 'Description',
      emptyText: 'No cookies to display.',
    },
    optOut: {
      linkLabel: 'Do Not Sell or Share My Personal Information',
      title: 'Opt-out Preferences',
      description: 'You can opt out of the sale or sharing of your personal information by ticking the box below and saving.',
      cancelLabel: 'Cancel',
    },
    revisit: { enabled: true, position: 'left', hoverText: 'Consent Preferences' },
  };

  // General tab: which law the banner follows, how long consent lasts, and
  // whether the page reloads once the visitor chooses.
  var DEFAULT_GENERAL = {
    consentTemplate: 'gdpr', // 'gdpr' (opt-in) | 'us' (opt-out) | 'gdpr_us' (by visitor region)
    geoTarget: 'worldwide', // 'worldwide' | 'us' | 'countries' — who sees the banner at all
    geoCountries: [], // ISO codes, with geoTarget 'countries'
    geoTimeZones: [], // their time zones, filled in by the API
    showBanner: true,
    consentExpiryDays: 365,
    reloadOnConsent: false,
    respectGpc: true, // honour Global Privacy Control on the US opt-out banner
  };

  // Visitor-facing text the Content tab doesn't edit, one set per language
  // the dashboard offers (keep in step with server/src/data/languages.js).
  // Languages missing here use English. {brand} is replaced in poweredBy.
  // !! Machine-quality drafts: have someone fluent review them before release.
  var UI_TEXT = {
    en: { alwaysActive: 'Always Active', close: 'Close', consentDialog: 'Cookie consent', poweredBy: 'Powered by {brand}', gpcHonoured: "Your browser's opt-out signal has been honoured." },
    fr: { alwaysActive: 'Toujours actif', close: 'Fermer', consentDialog: 'Consentement aux cookies', poweredBy: 'Propulsé par {brand}', gpcHonoured: 'Le signal de refus de votre navigateur a été pris en compte.' },
    de: { alwaysActive: 'Immer aktiv', close: 'Schließen', consentDialog: 'Cookie-Einwilligung', poweredBy: 'Bereitgestellt von {brand}', gpcHonoured: 'Das Widerspruchssignal Ihres Browsers wurde berücksichtigt.' },
    es: { alwaysActive: 'Siempre activo', close: 'Cerrar', consentDialog: 'Consentimiento de cookies', poweredBy: 'Con la tecnología de {brand}', gpcHonoured: 'Se ha respetado la señal de exclusión de tu navegador.' },
    hi: { alwaysActive: 'हमेशा सक्रिय', close: 'बंद करें', consentDialog: 'कुकी सहमति', poweredBy: '{brand} द्वारा संचालित', gpcHonoured: 'आपके ब्राउज़र के ऑप्ट-आउट सिग्नल का पालन किया गया है।' },
  };

  // Privacy overviews longer than this are cut short behind "Show more".
  var OVERVIEW_PREVIEW_LENGTH = 200;

  // With "GDPR & US State Laws" there's no IP lookup here, so the visitor's
  // time zone decides: US zones get the opt-out banner, everyone else GDPR.
  var US_TIME_ZONE = /^(America\/(New_York|Detroit|Chicago|Denver|Phoenix|Los_Angeles|Anchorage|Juneau|Sitka|Metlakatla|Yakutat|Nome|Adak|Boise|Menominee|Indiana\/[A-Za-z_]+|Kentucky\/[A-Za-z_]+|North_Dakota\/[A-Za-z_]+|Indianapolis|Louisville)|Pacific\/Honolulu|US\/[A-Za-z_-]+)$/;

  function visitorTimeZone() {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    } catch (e) {
      return '';
    }
  }

  function isUsVisitor() {
    if (regionOverride === 'us') return true;
    if (regionOverride === 'eu') return false;
    if (countryOverride) return countryOverride === 'US';
    return US_TIME_ZONE.test(visitorTimeZone());
  }

  // General tab's geo-target: does this visitor get a banner at all?
  // Unknown time zones (e.g. plain "UTC") count as outside a US or country target.
  function isInGeoTarget(general) {
    if (general.geoTarget === 'us') return isUsVisitor();
    if (general.geoTarget === 'countries') {
      if (countryOverride) return (general.geoCountries || []).indexOf(countryOverride) !== -1;
      return (general.geoTimeZones || []).indexOf(visitorTimeZone()) !== -1;
    }
    return true;
  }

  // Footer links may call this before the banner has loaded (or when it's
  // hidden for this visitor); it's replaced once the banner is on the page.
  window.revisitCkyConsent = function () {};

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
    '.cky-has-close .cky-title{padding-right:28px;}' +
    '.cky-notice-close{position:absolute;top:10px;right:12px;}' +
    '.cky-body{display:flex;align-items:center;gap:24px;}' +
    '.cky-text{margin:0;flex:1;white-space:pre-line;}' +
    '.cky-link{color:inherit;font-weight:600;text-decoration:underline;}' +
    '.cky-dns{display:inline-block;margin-top:8px;padding:0;background:none;border:0;font:inherit;font-weight:600;text-decoration:underline;cursor:pointer;color:var(--cky-notice-customise-text,#1863dc);}' +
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
    '.cky-close{background:none;border:0;font-size:24px;line-height:1;cursor:pointer;color:inherit;padding:0 2px;}' +
    '.cky-pref-body{padding:4px 22px;overflow-y:auto;flex:1;}' +
    '.cky-overview{margin:12px 0 4px;font-size:13px;white-space:pre-line;}' +
    '.cky-more{background:none;border:0;padding:0;margin-left:4px;font:inherit;font-weight:600;cursor:pointer;color:var(--cky-preference-toggle-on,#1863dc);}' +
    '.cky-pushdown{margin-top:12px;border-top:1px solid var(--cky-notice-border,#eee);max-height:50vh;overflow-y:auto;}' +
    '.cky-cat{padding:12px 0;border-bottom:1px solid var(--cky-preference-border,#f0f0f0);}' +
    '.cky-cat:last-child{border-bottom:0;}' +
    '.cky-cat-head{display:flex;justify-content:space-between;align-items:center;gap:12px;}' +
    '.cky-cat-toggle{display:flex;align-items:center;gap:8px;background:none;border:0;padding:0;font:inherit;color:inherit;cursor:pointer;text-align:left;}' +
    '.cky-chevron{width:7px;height:7px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(-45deg);transition:transform .15s;flex-shrink:0;}' +
    '.cky-cat-toggle[aria-expanded="true"] .cky-chevron{transform:rotate(45deg);}' +
    '.cky-cat p{margin:6px 0 0;font-size:13px;opacity:.8;}' +
    '.cky-cookies{margin-top:10px;display:flex;flex-direction:column;gap:8px;}' +
    '.cky-cookie{width:100%;border-collapse:collapse;font-size:12px;background:rgba(127,127,127,.08);border-radius:4px;}' +
    '.cky-cookie th,.cky-cookie td{padding:5px 10px;text-align:left;vertical-align:top;}' +
    '.cky-cookie th{width:30%;font-weight:600;}' +
    '.cky-empty{margin-top:10px;padding:10px;font-size:12px;text-align:center;background:rgba(127,127,127,.08);border-radius:4px;}' +
    '.cky-always{font-size:12px;font-weight:600;color:#008000;}' +
    // The page's own input/button rules reach these too (input{padding:12px;
    // border:1px solid} made the switch 38x26 with a grey border and the knob
    // off-centre). So: .cky-root in front to outrank input / button /
    // input[type=checkbox], and every property a site might set is pinned.
    '.cky-root .cky-switch{appearance:none;-webkit-appearance:none;display:inline-block;vertical-align:middle;box-sizing:border-box;width:38px;height:20px;min-width:0;min-height:0;max-width:none;max-height:none;margin:0;padding:0;border:0;border-radius:10px;box-shadow:none;outline:0;opacity:1;transform:none;font-size:0;background:var(--cky-preference-toggle-off,#d0d5d2);position:relative;cursor:pointer;flex-shrink:0;transition:background-color .15s;}' +
    '.cky-root .cky-switch::before{content:none;display:none;}' +
    '.cky-root .cky-switch::after{content:"";display:block;position:absolute;top:2px;left:2px;width:16px;height:16px;margin:0;border:0;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.25);transition:transform .15s;}' +
    '.cky-root .cky-switch:checked{background:var(--cky-preference-toggle-on,#1863dc);}' +
    '.cky-root .cky-switch:checked::after{transform:translateX(18px);}' +
    '.cky-root .cky-switch:focus-visible{outline:2px solid var(--cky-preference-toggle-on,#1863dc);outline-offset:2px;}' +
    '.cky-optout-check{display:flex;align-items:center;gap:10px;margin:14px 0;font-weight:600;cursor:pointer;}' +
    '.cky-gpc-note{margin:12px 0 0;padding:8px 12px;border-radius:4px;background:rgba(24,99,220,.08);font-size:13px;}' +
    // Plain checkboxes (opt-out dialog, "inline" categories): the browser's
    // own box, with any size, border or ::before the page gave checkboxes undone.
    '.cky-root .cky-optout-check input,.cky-root .cky-inline input{appearance:auto;-webkit-appearance:checkbox;flex:none;width:18px;height:18px;min-width:0;min-height:0;margin:0;padding:0;border:0;box-shadow:none;accent-color:var(--cky-preference-toggle-on,#1863dc);}' +
    '.cky-root .cky-inline input{width:16px;height:16px;}' +
    '.cky-root .cky-optout-check input::before,.cky-root .cky-inline input::before{content:none;display:none;}' +
    // Text-style buttons (category names, close ×, Show more, Do Not Sell):
    // undo page rules such as button{min-width;margin;text-transform} and
    // button:hover{background}.
    '.cky-root .cky-cat-toggle,.cky-root .cky-close,.cky-root .cky-more,.cky-root .cky-dns{width:auto;height:auto;min-width:0;min-height:0;max-width:none;margin:0;border:0;border-radius:0;box-shadow:none;text-transform:none;letter-spacing:normal;text-decoration:none;}' +
    '.cky-root .cky-more{margin-left:4px;}' +
    '.cky-root .cky-dns{margin-top:8px;text-decoration:underline;}' +
    '.cky-root .cky-cat-toggle:hover,.cky-root .cky-close:hover,.cky-root .cky-more:hover,.cky-root .cky-dns:hover{background:none;}' +
    '.cky-root .cky-cat-toggle:hover,.cky-root .cky-close:hover{color:inherit;}' +
    '.cky-root .cky-more:hover{color:var(--cky-preference-toggle-on,#1863dc);}' +
    '.cky-root .cky-dns:hover{color:var(--cky-notice-customise-text,#1863dc);}' +
    // Main buttons keep their own colours (set per scope above); here only
    // the box: no page margins, shadows, minimum widths or capitals.
    '.cky-root .cky-btn{width:auto;height:auto;min-width:0;min-height:0;max-width:none;margin:0;box-shadow:none;text-transform:none;letter-spacing:normal;text-decoration:none;line-height:1.4;}' +
    '.cky-root p{line-height:1.5;letter-spacing:normal;}' +
    '.cky-pref-foot{display:flex;gap:10px;padding:14px 22px;border-top:1px solid var(--cky-preference-border,#eee);}' +
    '.cky-pushdown .cky-pref-foot{padding:12px 0 4px;}' +
    // Customer websites often style every <button> (padding, margins, fonts,
    // fixed widths). Each of those is pinned here, or the page's own rule
    // fills it in — e.g. button{padding:12px 24px} squeezes the icon to 0px.
    '.cky-revisit{position:fixed;bottom:20px;z-index:2147483644;box-sizing:border-box;width:48px;height:48px;min-width:0;min-height:0;max-width:none;margin:0;padding:0;border:0;border-radius:50%;cursor:pointer;display:flex;align-items:center;justify-content:center;line-height:1;font-size:0;text-transform:none;letter-spacing:normal;background:var(--cky-revisit-background,#0056a7);color:var(--cky-revisit-icon,#fff);box-shadow:0 3px 10px rgba(0,0,0,.25);transition:transform .15s ease,box-shadow .15s ease;}' +
    '.cky-revisit:hover{transform:scale(1.06);box-shadow:0 5px 14px rgba(0,0,0,.3);}' +
    '.cky-revisit:focus-visible{outline:2px solid var(--cky-revisit-background,#0056a7);outline-offset:3px;}' +
    '.cky-revisit .cky-revisit-icon{display:block;flex:none;width:28px;height:28px;margin:0;fill:currentColor;}' +
    '.cky-revisit-left{left:20px;}' +
    '.cky-revisit-right{right:20px;}' +
    '.cky-revisit::after{content:attr(data-tooltip);position:absolute;bottom:50%;transform:translateY(50%);white-space:nowrap;background:#4e4b66;color:#fff;font:500 12px/1.4 system-ui,-apple-system,Roboto,Helvetica,Arial,sans-serif;letter-spacing:normal;text-transform:none;padding:5px 9px;border-radius:4px;opacity:0;pointer-events:none;transition:opacity .15s;}' +
    '.cky-revisit-left::after{left:calc(100% + 10px);}' +
    '.cky-revisit-right::after{right:calc(100% + 10px);}' +
    '.cky-revisit:hover::after,.cky-revisit:focus-visible::after{opacity:1;}' +
    '@media (prefers-reduced-motion:reduce){.cky-revisit{transition:none;}.cky-revisit:hover{transform:none;}}' +
    '@media (max-width:640px){.cky-body,.cky-buttons,.cky-pref-foot{flex-direction:column;align-items:stretch;}' +
    '.cky-body{gap:12px;}.cky-box{left:16px!important;right:16px!important;bottom:16px;width:auto;}}';

  // A cookie with a bite; the chips are holes (evenodd), so they show the
  // button colour through the icon colour.
  var COOKIE_ICON =
    '<svg class="cky-revisit-icon" viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" focusable="false" fill="currentColor" fill-rule="evenodd"><path d="M12 2a10 10 0 1 0 10 10 4 4 0 0 1-5-5 4 4 0 0 1-5-5Zm-3.5 5.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Zm6.5 6a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Zm-7 1.5a1 1 0 1 0 0 2 1 1 0 0 0 0-2Zm4-4a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z"/></svg>';

  // Everything shown comes from the site owner's dashboard — never trust it as HTML.
  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // The cky_consent cookie: { v: 1, id: consentId, choices: { key: bool }, ts }.
  // Cookies from before the consent log have no id; one is made on the next choice.
  function readSavedConsent() {
    try {
      return JSON.parse(getCookie(COOKIE_NAME)) || null;
    } catch (e) {
      return null;
    }
  }

  function readSavedChoices() {
    var saved = readSavedConsent();
    return saved && saved.choices;
  }

  // Random id for this visitor's consent, shown in the site's Consent Log.
  // Not linked to who they are — it only lets their later changes be grouped.
  function newConsentId() {
    var c = window.crypto;
    if (c && typeof c.randomUUID === 'function') return c.randomUUID();
    if (c && typeof c.getRandomValues === 'function') {
      var bytes = c.getRandomValues(new Uint8Array(16));
      return Array.prototype.map.call(bytes, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
    }
    return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12);
  }

  // Fills any section/field the server left out with the default.
  function mergeContent(content) {
    var merged = {};
    Object.keys(DEFAULT_CONTENT).forEach(function (section) {
      merged[section] = Object.assign({}, DEFAULT_CONTENT[section], (content && content[section]) || {});
    });
    return merged;
  }

  // --- Language ----------------------------------------------------------------

  // 'fr-CA', 'FR', 'fr_ca' → 'fr'. Sites only enable base languages.
  function baseLanguage(code) {
    return String(code || '').trim().toLowerCase().split(/[-_]/)[0];
  }

  // The first of these that the site has enabled: data-lang on the script
  // tag, the page's <html lang>, the browser's languages (in the visitor's
  // order), and finally the site's default language.
  function pickLanguage(languages) {
    var defaultLang = (languages && languages.default) || 'en';
    var enabled = (languages && languages.enabled) || [defaultLang];
    var candidates = [langOverride, document.documentElement.getAttribute('lang')].concat(
      navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language]
    );
    for (var i = 0; i < candidates.length; i++) {
      var code = baseLanguage(candidates[i]);
      if (code && enabled.indexOf(code) !== -1) return code;
    }
    return defaultLang;
  }

  // The default language's text with the chosen translation laid over it.
  // The server only sends fields that have been written, so anything not
  // translated yet shows in the default language — never blank.
  function translateContent(content, translation) {
    if (!translation) return content;
    Object.keys(content).forEach(function (section) {
      if (translation[section]) content[section] = Object.assign({}, content[section], translation[section]);
    });
    return content;
  }

  // Copies of the categories with their name and description in `lang`.
  // Keys stay the same, so saved choices and the Consent Log don't change.
  function translateCategories(categories, lang) {
    return categories.map(function (category) {
      var translation = category.translations && category.translations[lang];
      if (!translation) return category;
      return Object.assign({}, category, {
        label: translation.label || category.label,
        description: translation.description || category.description,
      });
    });
  }

  // --- Consent enforcement: holding scripts back, deleting cookies -----------

  // What's allowed right now: { analytics: true, … }. "necessary" is always on.
  var allowed = {};
  var currentMode = 'gdpr';
  var NATIVE_TYPES = ['', 'text/javascript', 'application/javascript', 'module'];

  function isAllowed(category) {
    return category === 'necessary' || allowed[category] === true;
  }

  // Script URL Patterns → category. Remembered per site in localStorage so the
  // next page view can hold scripts back before the API has answered.
  var RULES_KEY = 'cky_rules_' + siteId;
  var blockRules = (function () {
    try {
      return JSON.parse(localStorage.getItem(RULES_KEY)) || [];
    } catch (e) {
      return [];
    }
  })();

  function rulesFromCategories(categories) {
    var rules = [];
    categories.forEach(function (category) {
      (category.cookies || []).forEach(function (cookie) {
        var pattern = String(cookie.scriptUrlPattern || '').trim().toLowerCase();
        if (pattern && category.key !== 'necessary') rules.push({ pattern: pattern, category: category.key });
      });
    });
    return rules;
  }

  function saveRules(rules) {
    blockRules = rules;
    try {
      localStorage.setItem(RULES_KEY, JSON.stringify(rules));
    } catch (e) {
      // Storage blocked: blocking by pattern still works on this page view.
    }
  }

  function categoryForUrl(src) {
    var url = String(src || '').toLowerCase();
    for (var i = 0; i < blockRules.length; i++) {
      if (url.indexOf(blockRules[i].pattern) !== -1) return blockRules[i].category;
    }
    return null;
  }

  // The category a not-yet-run <script> must wait for, or null to let it run.
  function categoryToBlock(node) {
    if (!node || node.nodeName !== 'SCRIPT' || node.__ckyAllowed) return null;
    if (NATIVE_TYPES.indexOf((node.getAttribute('type') || '').toLowerCase()) === -1) return null; // text/plain, JSON…
    var category = categoryForUrl(node.getAttribute('src') || node.src);
    return category && !isAllowed(category) ? category : null;
  }

  // Makes a script inert in place: the browser doesn't run type="text/plain".
  function holdBack(node, category) {
    var type = node.getAttribute('type');
    if (type) node.setAttribute('data-cky-type', type);
    node.setAttribute('type', 'text/plain');
    node.setAttribute('data-cky-category', category);
  }

  // Scripts inserted by other scripts (tag managers, chat widgets) run the
  // moment they're inserted, so the check has to happen inside the insert call.
  function guardInsertion(proto, name, nodeArgs) {
    var original = proto && proto[name];
    if (typeof original !== 'function') return;
    proto[name] = function () {
      for (var i = 0; i < arguments.length; i++) {
        if (nodeArgs !== 'all' && i !== 0) break;
        var category = categoryToBlock(arguments[i]);
        if (category) holdBack(arguments[i], category);
      }
      return original.apply(this, arguments);
    };
  }
  guardInsertion(Node.prototype, 'appendChild');
  guardInsertion(Node.prototype, 'insertBefore');
  guardInsertion(Node.prototype, 'replaceChild');
  guardInsertion(Element.prototype, 'append', 'all');
  guardInsertion(Element.prototype, 'prepend', 'all');

  // Scripts written in the page's HTML below this one: the parser hands each
  // to this observer before running it, so changing its type stops it.
  if (window.MutationObserver) {
    var scriptWatcher = new MutationObserver(function (mutations) {
      mutations.forEach(function (mutation) {
        Array.prototype.forEach.call(mutation.addedNodes, function (node) {
          var category = categoryToBlock(node);
          if (category) holdBack(node, category);
        });
      });
    });
    scriptWatcher.observe(document.documentElement, { childList: true, subtree: true });
  }

  // Turns every held-back script whose category is now allowed into a real
  // one. A copy is inserted in its place, because a script element that was
  // once inert never runs, even after its type changes.
  function releaseAllowedScripts() {
    var held = document.querySelectorAll('script[type="text/plain"][data-cky-category]');
    Array.prototype.forEach.call(held, function (old) {
      if (!isAllowed(old.getAttribute('data-cky-category'))) return;
      var script = document.createElement('script');
      Array.prototype.forEach.call(old.attributes, function (a) {
        if (a.name !== 'type' && a.name !== 'data-cky-category' && a.name !== 'data-cky-type') script.setAttribute(a.name, a.value);
      });
      var originalType = old.getAttribute('data-cky-type');
      if (originalType) script.setAttribute('type', originalType);
      if (!old.src) script.text = old.text;
      script.__ckyAllowed = true;
      if (old.parentNode) old.parentNode.replaceChild(script, old);
    });
  }

  // Deletes a cookie on this host and on every parent domain, since it may
  // have been set for .example.com rather than www.example.com.
  function deleteCookie(name) {
    var parts = location.hostname.split('.');
    var domains = [''];
    for (var i = 0; i < parts.length - 1; i++) domains.push('; domain=.' + parts.slice(i).join('.'));
    domains.forEach(function (domain) {
      document.cookie = name + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/' + domain;
    });
  }

  function deleteRefusedCookies(categories) {
    var names = document.cookie.split(';').map(function (c) {
      return c.split('=')[0].trim();
    });
    categories.forEach(function (category) {
      if (isAllowed(category.key)) return;
      (category.cookies || []).forEach(function (cookie) {
        var id = String(cookie.cookieId || '').trim();
        if (!id || id === COOKIE_NAME) return;
        var prefix = id.charAt(id.length - 1) === '*' ? id.slice(0, -1) : null;
        names.forEach(function (name) {
          if (prefix !== null ? name.indexOf(prefix) === 0 : name === id) deleteCookie(name);
        });
      });
    });
  }

  // Makes `choices` the rule from now on, runs what's now allowed, and lets
  // the site's own code know. eventName: 'cookieyes_banner_load' | 'cookieyes_consent_update'.
  function applyConsent(choices, info) {
    allowed = Object.assign({}, choices);
    currentMode = info.mode || currentMode;
    // Before releasing scripts, so a Google tag that is released right now
    // already sees the visitor's choice.
    sendGoogleConsentUpdate();
    releaseAllowedScripts();

    var accepted = [];
    var rejected = [];
    Object.keys(allowed).forEach(function (key) {
      (isAllowed(key) ? accepted : rejected).push(key);
    });
    window.ckyConsent = { consentId: info.consentId || null, mode: currentMode, categories: Object.assign({}, allowed) };
    if (info.eventName) {
      var detail = { accepted: accepted, rejected: rejected, consentId: info.consentId || null, mode: currentMode, action: info.action || null };
      try {
        document.dispatchEvent(new CustomEvent(info.eventName, { detail: detail }));
      } catch (e) {
        // Very old browsers without CustomEvent: window.ckyConsent is still set.
      }
    }
  }

  // No banner for this visitor (site paused, "Show banner" off, outside the
  // geo-target): nobody can be asked, so nothing is held back.
  function allowEverything(categories) {
    var all = {};
    (categories || []).forEach(function (category) {
      all[category.key] = true;
    });
    blockRules = [];
    allowed = all;
    // Tagged scripts may name categories this site doesn't have: allow those too.
    isAllowed = function () {
      return true;
    };
    applyConsent(all, { eventName: 'cookieyes_banner_load', mode: 'none' });
  }

  // Waits for <body>: when this script is in <head>, a fast answer from the
  // API can arrive before the body exists.
  function whenBodyReady(fn) {
    if (document.body) fn();
    else document.addEventListener('DOMContentLoaded', fn);
  }

  // Before the API answers, follow what this visitor chose last time (from
  // the cky_consent cookie); with no choice yet, only "necessary" runs.
  (function applySavedChoiceEarly() {
    var saved = readSavedConsent();
    if (!saved || !saved.choices) return;
    // With GPC on, a choice saved without it may be overridden once we know
    // whether this is the US opt-out banner. Until renderBanner decides,
    // keep everything optional held back so no tracking script runs first.
    if (gpcOn && !saved.gpc) return;
    applyConsent(saved.choices, { consentId: saved.id });
  })();

  // Tagged scripts further down the page don't exist yet at this point:
  // release the allowed ones once the whole page has been parsed.
  document.addEventListener('DOMContentLoaded', releaseAllowedScripts);

  function renderBanner(result) {
    var lang = pickLanguage(result.languages);
    var isDefaultLang = !result.languages || lang === result.languages.default;
    var categories = isDefaultLang ? result.categories : translateCategories(result.categories, lang);
    var layout = Object.assign({}, DEFAULT_LAYOUT, result.layout || {});
    var content = mergeContent(result.content);
    if (!isDefaultLang) translateContent(content, result.translations && result.translations[lang]);
    var ui = UI_TEXT[lang] || UI_TEXT.en;
    var general = Object.assign({}, DEFAULT_GENERAL, result.general || {});
    // "Show banner" off, or this visitor is outside the geo-target: no banner,
    // no revisit button, and nothing held back.
    if (general.showBanner === false || !isInGeoTarget(general)) {
      allowEverything(categories);
      return;
    }
    saveRules(rulesFromCategories(categories));
    var expiryDays = Number(general.consentExpiryDays) > 0 ? Number(general.consentExpiryDays) : DEFAULT_GENERAL.consentExpiryDays;
    var savedChoices = readSavedChoices();
    var savedConsent = readSavedConsent();
    var consentId = (savedConsent && savedConsent.id) || null;

    // 'gdpr': opt-in — nothing but "necessary" until the visitor agrees.
    // 'us':   opt-out — everything on until the visitor says "Do Not Sell".
    var mode = general.consentTemplate === 'us' || (general.consentTemplate === 'gdpr_us' && isUsVisitor()) ? 'us' : 'gdpr';

    var choices = {};
    categories.forEach(function (category) {
      choices[category.key] =
        category.key === 'necessary' || (savedChoices ? !!savedChoices[category.key] : mode === 'us');
    });

    // Global Privacy Control on the US opt-out banner: opt the visitor out,
    // unless they made their choice with GPC already on (then it's theirs,
    // e.g. they opted back in). GDPR needs nothing: it's opt-in anyway.
    var gpcOptOut = mode === 'us' && general.respectGpc !== false && gpcOn && !(savedConsent && savedConsent.gpc);
    if (gpcOptOut) {
      categories.forEach(function (category) {
        choices[category.key] = category.key === 'necessary';
      });
    }

    // The rule until the visitor chooses: their saved choice, or the
    // template's default (GDPR: only necessary; US opt-out: everything).
    applyConsent(choices, {
      consentId: consentId,
      mode: mode,
      action: gpcOptOut ? 'gpc' : null,
      eventName: gpcOptOut ? 'cookieyes_consent_update' : savedChoices || mode === 'us' ? 'cookieyes_banner_load' : null,
    });

    // Saved and logged once: from now on the cookie says gpc: true, so the
    // next page view keeps this choice instead of logging it again. No
    // "reload on consent" here: the visitor didn't click anything.
    if (gpcOptOut) {
      if (!consentId) consentId = newConsentId();
      saveConsentCookie();
      deleteRefusedCookies(categories);
      logConsent('gpc');
    }

    var style = document.createElement('style');
    // (renderBanner is only called once <body> exists — see whenBodyReady.)
    style.textContent = STYLES;
    document.head.appendChild(style);

    var root = document.createElement('div');
    root.className = 'cky-root';
    // Screen readers and the browser's fonts/hyphenation use the banner's
    // language, which can differ from the page's.
    root.setAttribute('lang', lang);
    root.setAttribute('style', colorsToCssVars(result.colors));
    document.body.appendChild(root);

    // 'notice'      — first layer (no consent yet)
    // 'preferences' — GDPR preference centre open
    // 'optout'      — US "Do Not Sell" dialog open
    // 'revisit'     — consent given: only the revisit button (if enabled)
    var view = savedChoices || gpcOptOut ? 'revisit' : 'notice';
    // Where the preference centre / opt-out dialog was opened from, so
    // closing it goes back there (and push-down knows the notice is gone).
    var openedFromRevisit = false;
    var overviewExpanded = false;
    var expandedCategories = {};

    function isPushdown() {
      return layout.preferenceCenter === 'pushdown' && !openedFromRevisit;
    }

    // The opt-out dialog says the browser's signal was honoured.
    function gpcHonoured() {
      return gpcOn && general.respectGpc !== false && isOptedOut();
    }

    function isOptedOut() {
      return categories.some(function (category) {
        return category.key !== 'necessary' && !choices[category.key];
      });
    }

    function policyLink() {
      var url = content.notice.privacyLinkUrl;
      if (!url || !/^https?:\/\//i.test(url)) return '';
      return ' <a class="cky-link" href="' + escapeHtml(url) + '" target="_blank" rel="noopener noreferrer">' +
        escapeHtml(content.notice.privacyLinkText) + '</a>';
    }

    function closeButton(action, label) {
      return '<button class="cky-close" data-action="' + action + '" aria-label="' + escapeHtml(label) + '">&times;</button>';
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

    function cookieList(category) {
      var cookies = category.cookies || [];
      var list = content.cookieList;
      if (!cookies.length) return '<div class="cky-empty">' + escapeHtml(list.emptyText) + '</div>';
      return '<div class="cky-cookies">' + cookies.map(function (cookie) {
        return '<table class="cky-cookie"><tbody>' +
          '<tr><th scope="row">' + escapeHtml(list.cookieHeading) + '</th><td>' + escapeHtml(cookie.cookieId) + '</td></tr>' +
          '<tr><th scope="row">' + escapeHtml(list.durationHeading) + '</th><td>' + escapeHtml(cookie.duration) + '</td></tr>' +
          '<tr><th scope="row">' + escapeHtml(list.descriptionHeading) + '</th><td>' + escapeHtml(cookie.description) + '</td></tr>' +
          '</tbody></table>';
      }).join('') + '</div>';
    }

    function categoryList() {
      return categories
        .map(function (category) {
          var key = escapeHtml(category.key);
          var expanded = !!expandedCategories[category.key];
          var control = category.key === 'necessary' ? '<span class="cky-always">' + escapeHtml(ui.alwaysActive) + '</span>' : checkbox(category, 'cky-switch');
          return (
            '<div class="cky-cat"><div class="cky-cat-head">' +
            '<button class="cky-cat-toggle" data-action="toggle-category" data-category="' + key + '" aria-expanded="' + expanded + '">' +
            '<span class="cky-chevron" aria-hidden="true"></span><strong>' + escapeHtml(category.label) + '</strong></button>' +
            control + '</div>' +
            '<p>' + escapeHtml(category.description) + '</p>' +
            (expanded ? cookieList(category) : '') +
            '</div>'
          );
        })
        .join('');
    }

    function overview() {
      var text = content.preference.overview;
      var isLong = text.length > OVERVIEW_PREVIEW_LENGTH;
      var shown = isLong && !overviewExpanded ? text.slice(0, OVERVIEW_PREVIEW_LENGTH).replace(/\s+\S*$/, '') + '…' : text;
      return '<p class="cky-overview">' + escapeHtml(shown) +
        (isLong
          ? '<button class="cky-more" data-action="toggle-overview" aria-expanded="' + overviewExpanded + '">' +
            escapeHtml(overviewExpanded ? content.preference.showLessLabel : content.preference.showMoreLabel) + '</button>'
          : '') +
        '</p>';
    }

    function preferenceFooter() {
      return '<div class="cky-pref-foot">' +
        '<button class="cky-btn cky-btn-reject" data-action="reject-all">' + escapeHtml(content.notice.rejectLabel) + '</button>' +
        '<button class="cky-btn cky-btn-save" data-action="save">' + escapeHtml(content.preference.saveLabel) + '</button>' +
        '<button class="cky-btn cky-btn-accept" data-action="accept-all">' + escapeHtml(content.notice.acceptLabel) + '</button>' +
        '</div>';
    }

    // Re-reads every checkbox currently on screen into `choices`, so a
    // toggle survives switching between the notice and the preference centre.
    function syncChoices() {
      root.querySelectorAll('input[data-key]').forEach(function (input) {
        choices[input.getAttribute('data-key')] = input.checked;
      });
    }

    function gdprNoticeInner() {
      var notice = content.notice;
      var preferenceOpen = view === 'preferences';
      var inlineCategories = layout.categoriesOnFirstLayer && notice.customiseEnabled && !preferenceOpen
        ? '<div class="cky-inline">' +
          categories.map(function (category) {
            return '<label>' + checkbox(category) + escapeHtml(category.label) + '</label>';
          }).join('') +
          '</div>'
        : '';

      // With categories on the first layer, "Accept All"'s neighbour saves
      // what the visitor ticked instead of opening the preference centre.
      var secondary = '';
      if (notice.customiseEnabled) {
        secondary = layout.categoriesOnFirstLayer
          ? '<button class="cky-btn cky-btn-customise" data-action="save">' + escapeHtml(content.preference.saveLabel) + '</button>'
          : '<button class="cky-btn cky-btn-customise" data-action="toggle-preferences" aria-expanded="' + preferenceOpen + '">' +
            escapeHtml(notice.customiseLabel) + '</button>';
      }

      var buttons = secondary +
        (notice.rejectEnabled ? '<button class="cky-btn cky-btn-reject" data-action="reject-all">' + escapeHtml(notice.rejectLabel) + '</button>' : '') +
        (notice.acceptEnabled ? '<button class="cky-btn cky-btn-accept" data-action="accept-all">' + escapeHtml(notice.acceptLabel) + '</button>' : '');

      return (
        '<div class="cky-body"><p class="cky-text">' + escapeHtml(notice.message) + policyLink() + '</p>' +
        (buttons ? '<div class="cky-buttons">' + buttons + '</div>' : '') +
        '</div>' +
        inlineCategories +
        (isPushdown() && preferenceOpen
          ? '<div class="cky-pushdown">' + overview() + categoryList() + preferenceFooter() + '</div>'
          : '')
      );
    }

    function usNoticeInner() {
      return (
        '<div class="cky-body"><p class="cky-text">' + escapeHtml(content.notice.message) + policyLink() +
        '<br><button class="cky-dns" data-action="open-optout">' + escapeHtml(content.optOut.linkLabel) + '</button></p></div>'
      );
    }

    function noticeHtml() {
      // A US notice has no buttons, so it always gets the [X] to dismiss it.
      var hasClose = mode === 'us' || content.notice.closeButton;
      return (
        '<div class="cky-notice cky-' + escapeHtml(layout.noticeType) + ' cky-pos-' + escapeHtml(layout.position) +
        (hasClose ? ' cky-has-close' : '') + '" role="dialog" aria-label="' + escapeHtml(ui.consentDialog) + '">' +
        (hasClose ? '<div class="cky-notice-close">' + closeButton('close-notice', ui.close) + '</div>' : '') +
        '<p class="cky-title">' + escapeHtml(content.notice.title) + '</p>' +
        (mode === 'us' ? usNoticeInner() : gdprNoticeInner()) +
        '<div class="cky-powered">' + escapeHtml(ui.poweredBy).replace('{brand}', '<strong>CookieYes</strong>') + '</div>' +
        '</div>'
      );
    }

    function optOutHtml() {
      var optOut = content.optOut;
      return (
        '<div class="cky-pref cky-pref-center" role="dialog" aria-label="' + escapeHtml(optOut.title) + '">' +
        '<div class="cky-pref-head"><p class="cky-title">' + escapeHtml(optOut.title) + '</p>' + closeButton('cancel-optout', ui.close) + '</div>' +
        '<div class="cky-pref-body"><p class="cky-overview">' + escapeHtml(optOut.description) + policyLink() + '</p>' +
        (gpcHonoured() ? '<p class="cky-gpc-note" role="status">' + escapeHtml(ui.gpcHonoured) + '</p>' : '') +
        '<label class="cky-optout-check"><input type="checkbox" data-optout' + (isOptedOut() ? ' checked' : '') + '>' +
        escapeHtml(optOut.linkLabel) + '</label></div>' +
        '<div class="cky-pref-foot">' +
        '<button class="cky-btn cky-btn-reject" data-action="cancel-optout">' + escapeHtml(optOut.cancelLabel) + '</button>' +
        '<button class="cky-btn cky-btn-save" data-action="save-optout">' + escapeHtml(content.preference.saveLabel) + '</button>' +
        '</div></div>'
      );
    }

    // Which control had focus, so it can get it back after the re-render
    // (render() replaces the whole banner's HTML).
    function focusKey(el) {
      if (!el || !root.contains(el)) return null;
      var keyAttrs = ['data-action', 'data-category', 'data-key', 'data-optout'];
      return keyAttrs
        .filter(function (a) { return el.hasAttribute(a); })
        .map(function (a) { return '[' + a + (el.getAttribute(a) ? '="' + el.getAttribute(a).replace(/"/g, '\\"') + '"' : '') + ']'; })
        .join('');
    }

    // The open dialog: the preference centre, the opt-out dialog, or a popup notice.
    function modalElement() {
      if (view === 'preferences' || view === 'optout') return root.querySelector('.cky-pref') || root.querySelector('.cky-notice');
      if (view === 'notice' && layout.noticeType === 'popup') return root.querySelector('.cky-notice');
      return null;
    }

    function render(options) {
      var previousFocus = focusKey(document.activeElement);
      var preferenceOpen = view === 'preferences';
      var html = '';

      var overlay = (view === 'notice' && layout.noticeType === 'popup') ||
        view === 'optout' ||
        (preferenceOpen && (!isPushdown() || layout.noticeType === 'popup'));
      if (overlay) html += '<div class="cky-overlay"></div>';

      if (view === 'notice' || (preferenceOpen && isPushdown())) html += noticeHtml();

      if (preferenceOpen && !isPushdown()) {
        html +=
          '<div class="cky-pref cky-pref-' + (layout.preferenceCenter === 'sidebar' ? 'sidebar' : 'center') +
          '" role="dialog" aria-label="' + escapeHtml(content.preference.title) + '">' +
          '<div class="cky-pref-head"><p class="cky-title">' + escapeHtml(content.preference.title) + '</p>' +
          closeButton('close-preferences', ui.close) + '</div>' +
          '<div class="cky-pref-body">' + overview() + categoryList() + '</div>' +
          preferenceFooter() +
          '</div>';
      }

      if (view === 'optout') html += optOutHtml();

      if (view === 'revisit' && content.revisit.enabled) {
        var hoverText = escapeHtml(content.revisit.hoverText);
        html += '<button class="cky-revisit cky-revisit-' + (content.revisit.position === 'right' ? 'right' : 'left') +
          '" data-action="revisit" aria-label="' + hoverText + '" data-tooltip="' + hoverText + '">' + COOKIE_ICON + '</button>';
      }

      root.innerHTML = html;

      // Keyboard users: keep focus where it was; when a dialog has just
      // opened, move into it; when going back to the revisit button, focus it.
      var restored = previousFocus && root.querySelector(previousFocus);
      var modal = modalElement();
      if (options && options.focus === 'revisit') restored = root.querySelector('.cky-revisit');
      else if (options && options.focus === 'dialog' && modal) restored = modal.querySelector('button, input:not([disabled])');
      if (restored) restored.focus();
    }

    render();

    // Esc closes the preference centre / opt-out dialog (never the first
    // notice — that would count as a choice). Tab stays inside an open dialog.
    root.addEventListener('keydown', function (event) {
      var modal = modalElement();
      if (event.key === 'Escape') {
        var closer =
          view === 'preferences' ? root.querySelector('[data-action="close-preferences"], [data-action="toggle-preferences"]')
          : view === 'optout' ? root.querySelector('[data-action="cancel-optout"]')
          : null;
        if (closer) closer.click();
        return;
      }
      if (event.key !== 'Tab' || !modal) return;
      var items = modal.querySelectorAll('button, input:not([disabled]), a[href]');
      if (!items.length) return;
      var first = items[0];
      var last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });

    // Records the choice in the site's Consent Log. keepalive lets the request
    // finish even when "reload on consent" reloads the page straight after.
    // A failed request never affects the banner.
    function logConsent(action) {
      if (result.source !== 'remote') return;
      try {
        fetch(apiBase + '/api/public/consent/' + encodeURIComponent(siteId), {
          method: 'POST',
          // text/plain keeps this a "simple" cross-origin request: no CORS
          // preflight round trip, which keepalive requests can't always make.
          headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
          keepalive: true,
          body: JSON.stringify({
            consentId: consentId,
            action: action,
            mode: mode,
            choices: choices,
            pageUrl: window.location.href,
          }),
        }).catch(function (err) {
          console.warn('[banner.js] could not record consent —', err.message);
        });
      } catch (e) {
        // fetch missing or refused: consent still works, it just isn't logged.
      }
    }

    // gpc: true marks a choice made while the browser sent GPC, so it isn't
    // overridden by the signal on later page views.
    function saveConsentCookie() {
      var record = { v: 1, id: consentId, choices: choices, ts: Date.now() };
      if (gpcOn) record.gpc = true;
      setCookie(COOKIE_NAME, JSON.stringify(record), expiryDays);
    }

    // action: what the visitor clicked — 'accept-all' | 'reject-all' | 'save' | 'close' | 'optout'.
    function finish(action) {
      if (!consentId) consentId = newConsentId();
      saveConsentCookie();
      applyConsent(choices, { consentId: consentId, mode: mode, action: action, eventName: 'cookieyes_consent_update' });
      deleteRefusedCookies(categories);
      logConsent(action);
      if (general.reloadOnConsent) {
        window.location.reload();
        return;
      }
      var cameFromRevisit = openedFromRevisit;
      openedFromRevisit = false;
      view = 'revisit';
      render(cameFromRevisit ? { focus: 'revisit' } : null);
    }

    function openPreferences(fromRevisit) {
      openedFromRevisit = fromRevisit;
      view = mode === 'us' ? 'optout' : 'preferences';
      render({ focus: 'dialog' });
    }

    // Opens the preference centre (GDPR) or the opt-out dialog (US) from the
    // site's own link — e.g. the "Do Not Sell" footer link — whether or not
    // the visitor has chosen yet.
    function revisit() {
      if (view === 'revisit') openPreferences(true);
      else if (view === 'notice') openPreferences(false);
    }
    window.revisitCkyConsent = revisit;

    // Lets the site owner put their own "Cookie settings" link anywhere.
    document.addEventListener('click', function (event) {
      if (!event.target.closest || !event.target.closest('[data-cky-revisit]')) return;
      event.preventDefault();
      revisit();
    });

    root.addEventListener('click', function (event) {
      var target = event.target.closest('[data-action]');
      if (!target) return;
      var action = target.getAttribute('data-action');

      switch (action) {
        case 'revisit':
          openPreferences(true);
          return;

        case 'toggle-preferences':
        case 'close-preferences':
          syncChoices();
          if (action === 'close-preferences') view = openedFromRevisit ? 'revisit' : 'notice';
          else view = view === 'preferences' ? 'notice' : 'preferences';
          render({ focus: view === 'revisit' ? 'revisit' : view === 'preferences' ? 'dialog' : null });
          return;

        case 'toggle-overview':
          syncChoices();
          overviewExpanded = !overviewExpanded;
          render();
          return;

        case 'toggle-category':
          syncChoices();
          var key = target.getAttribute('data-category');
          expandedCategories[key] = !expandedCategories[key];
          render();
          return;

        case 'open-optout':
          openPreferences(false);
          return;

        case 'cancel-optout':
          view = openedFromRevisit ? 'revisit' : 'notice';
          render({ focus: view === 'revisit' ? 'revisit' : null });
          return;

        case 'save-optout':
          var optOut = root.querySelector('input[data-optout]').checked;
          categories.forEach(function (category) {
            choices[category.key] = category.key === 'necessary' || !optOut;
          });
          finish('optout');
          return;

        case 'close-notice':
          // GDPR: closing without choosing means no consent (only necessary).
          // US: closing keeps the opt-out defaults (everything allowed).
          if (mode === 'gdpr') {
            categories.forEach(function (category) {
              choices[category.key] = category.key === 'necessary';
            });
          }
          finish('close');
          return;

        case 'accept-all':
        case 'reject-all':
          categories.forEach(function (category) {
            choices[category.key] = action === 'accept-all' || category.key === 'necessary';
          });
          finish(action);
          return;

        case 'save':
          syncChoices();
          finish('save');
          return;
      }
    });
  }

  // Loads this site's categories and banner settings. A 404 (unknown or
  // paused site) or 403 (snippet used on another website) means "no banner
  // here" on purpose. Network errors and 5xx (e.g. the server waking up) are
  // retried once after a few seconds.
  function fetchSiteSettings(attempt) {
    if (!siteId) return Promise.reject(Object.assign(new Error('no data-site-id on the script tag'), { noBanner: true }));

    return fetch(apiBase + '/api/public/categories/' + encodeURIComponent(siteId))
      .then(function (res) {
        if (res.status === 404 || res.status === 403) {
          throw Object.assign(new Error('no banner for this site id (' + res.status + ')'), { noBanner: true });
        }
        if (!res.ok) throw new Error('failed to load banner settings (' + res.status + ')');
        return res.json();
      })
      .then(function (body) {
        var data = body.data || {};
        if (!data.categories || !data.categories.length) throw new Error('no categories for this site id');
        return {
          source: 'remote',
          categories: data.categories,
          layout: data.layout,
          colors: data.colors,
          content: data.content,
          // Older servers send neither: the banner then shows `content` as before.
          languages: data.languages,
          translations: data.translations,
          general: data.general,
        };
      })
      .catch(function (err) {
        if (err.noBanner || attempt >= 2) throw err;
        return new Promise(function (resolve) {
          setTimeout(resolve, 3000);
        }).then(function () {
          return fetchSiteSettings(attempt + 1);
        });
      });
  }

  fetchSiteSettings(1).then(
    function (result) {
      whenBodyReady(function () {
        renderBanner(result);
      });
    },
    function (err) {
      if (err.noBanner) {
        // The site owner turned the banner off (or it isn't theirs): don't
        // keep the site's scripts locked up with nobody to ask.
        console.info('[banner.js] ' + err.message + ' — not showing a banner');
        allowEverything([]);
        return;
      }
      // The server couldn't be reached. Scripts stay held back, except what
      // the visitor already agreed to (applied above from their cookie).
      console.error('[banner.js] could not load the banner settings —', err.message);
    }
  );
})();
