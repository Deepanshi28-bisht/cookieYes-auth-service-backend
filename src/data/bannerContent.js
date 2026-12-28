// Every piece of editable banner text (Content tab) and the General tab's
// settings. The model, the validator and the defaults are all built from
// FIELDS below, so adding a field here is enough to store and validate it.
//
// Keep labels/defaults in step with client/src/components/ContentTab.jsx
// and the fallbacks in server/public/banner.js.
//
// Field kinds:
//   text  — required, trimmed, at most `max` characters
//   url   — optional; empty or an absolute http(s) URL
//   bool  — true / false
//   enum  — one of `values`

const CONTENT_FIELDS = {
  notice: {
    title: { kind: 'text', max: 200, label: 'Notice title', default: 'We value your privacy' },
    message: {
      kind: 'text',
      max: 2000,
      label: 'Notice message',
      default:
        'We use cookies to enhance your browsing experience, serve personalised ads or content, and analyse our traffic. By clicking "Accept All", you consent to our use of cookies.',
    },
    privacyLinkText: { kind: 'text', max: 80, label: 'Privacy policy link text', default: 'Cookie Policy' },
    privacyLinkUrl: { kind: 'url', label: 'Privacy policy URL', default: '' },
    acceptLabel: { kind: 'text', max: 60, label: '"Accept All" label', default: 'Accept All' },
    acceptEnabled: { kind: 'bool', label: '"Accept All" button', default: true },
    rejectLabel: { kind: 'text', max: 60, label: '"Reject All" label', default: 'Reject All' },
    rejectEnabled: { kind: 'bool', label: '"Reject All" button', default: true },
    customiseLabel: { kind: 'text', max: 60, label: '"Customise" label', default: 'Customise' },
    customiseEnabled: { kind: 'bool', label: '"Customise" button', default: true },
    closeButton: { kind: 'bool', label: 'Close [X] button', default: false },
  },
  preference: {
    title: { kind: 'text', max: 200, label: 'Preference centre title', default: 'Customise Consent Preferences' },
    overview: {
      kind: 'text',
      max: 3000,
      label: 'Privacy overview',
      default:
        'We use cookies to help you navigate efficiently and perform certain functions. You will find detailed information about all cookies under each consent category below. The cookies that are categorised as "Necessary" are stored on your browser as they are essential for enabling the basic functionalities of the site. We also use third-party cookies that help us analyse how you use this website, store your preferences, and provide the content and advertisements that are relevant to you. These cookies will only be stored in your browser with your prior consent. You can choose to enable or disable some or all of these cookies but disabling some of them may affect your browsing experience.',
    },
    saveLabel: { kind: 'text', max: 60, label: '"Save My Preferences" label', default: 'Save My Preferences' },
    showMoreLabel: { kind: 'text', max: 40, label: '"Show more" label', default: 'Show more' },
    showLessLabel: { kind: 'text', max: 40, label: '"Show less" label', default: 'Show less' },
  },
  cookieList: {
    cookieHeading: { kind: 'text', max: 40, label: '"Cookie" column heading', default: 'Cookie' },
    durationHeading: { kind: 'text', max: 40, label: '"Duration" column heading', default: 'Duration' },
    descriptionHeading: { kind: 'text', max: 40, label: '"Description" column heading', default: 'Description' },
    emptyText: { kind: 'text', max: 120, label: 'Empty cookie list text', default: 'No cookies to display.' },
  },
  // Only used by the US STATE LAWS template (opt-out).
  optOut: {
    linkLabel: {
      kind: 'text',
      max: 120,
      label: '"Do Not Sell" link text',
      default: 'Do Not Sell or Share My Personal Information',
    },
    title: { kind: 'text', max: 200, label: 'Opt-out title', default: 'Opt-out Preferences' },
    description: {
      kind: 'text',
      max: 2000,
      label: 'Opt-out description',
      default:
        'We use third-party cookies that help us analyse how you use this website, store your preferences, and provide the content and advertisements that are relevant to you. You can opt out of the sale or sharing of your personal information by ticking the box below and saving.',
    },
    cancelLabel: { kind: 'text', max: 60, label: '"Cancel" label', default: 'Cancel' },
  },
  revisit: {
    enabled: { kind: 'bool', label: 'Revisit consent button', default: true },
    position: { kind: 'enum', values: ['left', 'right'], label: 'Revisit button position', default: 'left' },
    hoverText: { kind: 'text', max: 60, label: 'Revisit button hover text', default: 'Consent Preferences' },
  },
};

const CONSENT_TEMPLATES = ['gdpr', 'us', 'gdpr_us'];
// Who sees the banner: everyone, only US visitors, or only visitors from
// geoCountries. Worked out from the visitor's time zone in banner.js.
const GEO_TARGETS = ['worldwide', 'us', 'countries'];
const MIN_EXPIRY_DAYS = 1;
const MAX_EXPIRY_DAYS = 3650;

const DEFAULT_GENERAL = {
  consentTemplate: 'gdpr',
  geoTarget: 'worldwide',
  geoCountries: [],
  showBanner: true,
  consentExpiryDays: 365,
  reloadOnConsent: false,
  // Send Google Consent Mode v2 signals (gtag 'consent' default/update).
  // banner.js reads this from the snippet's data-gcm attribute, not from
  // here, because the default signal must go out before any Google tag runs.
  googleConsentMode: false,
  // Honour the browser's Global Privacy Control signal on the US opt-out
  // banner: a visitor with navigator.globalPrivacyControl on is opted out.
  respectGpc: true,
};

const DEFAULT_CONTENT = Object.fromEntries(
  Object.entries(CONTENT_FIELDS).map(([section, fields]) => [
    section,
    Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, field.default])),
  ])
);

// The fields each language has its own copy of: every 'text' field. On/off
// switches (bool), the revisit position (enum) and the policy URL (url) are
// shared by all languages and live only in `content`.
// { notice: { title: field, … }, preference: { … }, … }
const TRANSLATABLE_FIELDS = Object.fromEntries(
  Object.entries(CONTENT_FIELDS).map(([section, fields]) => [
    section,
    Object.fromEntries(Object.entries(fields).filter(([, field]) => field.kind === 'text')),
  ])
);

module.exports = {
  CONTENT_FIELDS,
  TRANSLATABLE_FIELDS,
  DEFAULT_CONTENT,
  CONSENT_TEMPLATES,
  GEO_TARGETS,
  DEFAULT_GENERAL,
  MIN_EXPIRY_DAYS,
  MAX_EXPIRY_DAYS,
};
