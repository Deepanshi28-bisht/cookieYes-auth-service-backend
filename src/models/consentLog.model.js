const mongoose = require('mongoose');

const CONSENT_STATUSES = ['accepted', 'rejected', 'partial'];
// What the visitor clicked. 'close' is the notice's × button, 'optout' the
// US "Do Not Sell" dialog, 'save' the preference centre's save button.
// 'gpc': opted out automatically because the browser sent Global Privacy Control.
const CONSENT_ACTIONS = ['accept-all', 'reject-all', 'save', 'close', 'optout', 'gpc'];
const CONSENT_MODES = ['gdpr', 'us'];

// One row per choice a visitor makes on a site's banner — the proof of
// consent a site owner can show an auditor. A visitor who changes their mind
// later gets a new row with the same consentId, so the history is kept.
const consentLogSchema = new mongoose.Schema(
  {
    site: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Site',
      required: true,
    },
    // Random id the banner keeps in the visitor's cky_consent cookie.
    consentId: {
      type: String,
      required: true,
      trim: true,
    },
    // Worked out on the server from `choices`, never taken from the request.
    status: {
      type: String,
      enum: CONSENT_STATUSES,
      required: true,
    },
    action: {
      type: String,
      enum: CONSENT_ACTIONS,
      required: true,
    },
    // Which banner the visitor saw: opt-in (GDPR) or opt-out (US).
    mode: {
      type: String,
      enum: CONSENT_MODES,
      default: 'gdpr',
    },
    // [{ key: 'analytics', label: 'Analytics', granted: false }, …] — the label
    // is copied in, so the log still reads right if a category is renamed later.
    choices: [
      {
        _id: false,
        key: { type: String, required: true },
        label: { type: String },
        granted: { type: Boolean, required: true },
      },
    ],
    // Last part zeroed (203.0.113.0), so no visitor can be identified from it.
    ipAddress: { type: String, default: '' },
    pageUrl: { type: String, default: '', maxlength: 2000 },
    userAgent: { type: String, default: '', maxlength: 500 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// The dashboard lists a site's newest logs first, optionally by status.
consentLogSchema.index({ site: 1, createdAt: -1 });
consentLogSchema.index({ site: 1, status: 1, createdAt: -1 });
// Searching for one visitor's history.
consentLogSchema.index({ site: 1, consentId: 1 });

module.exports = mongoose.model('ConsentLog', consentLogSchema);
module.exports.CONSENT_STATUSES = CONSENT_STATUSES;
module.exports.CONSENT_ACTIONS = CONSENT_ACTIONS;
module.exports.CONSENT_MODES = CONSENT_MODES;
