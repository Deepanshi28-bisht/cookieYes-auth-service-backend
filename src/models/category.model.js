const mongoose = require('mongoose');
const { CATEGORY_LIMITS } = require('../data/fieldLimits');
const { LANGUAGE_CODES } = require('../data/languages');

// One language's name and description for a category. Both optional: an
// empty one falls back to `label` / `description` (the default language).
const categoryTranslation = {
  label: {
    type: String,
    trim: true,
    maxlength: [CATEGORY_LIMITS.label, `Name must be at most ${CATEGORY_LIMITS.label} characters`],
  },
  description: {
    type: String,
    trim: true,
    maxlength: [CATEGORY_LIMITS.description, `Description must be at most ${CATEGORY_LIMITS.description} characters`],
  },
};

const categorySchema = new mongoose.Schema(
  {
    site: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Site',
      required: true,
    },
    key: {
      type: String, // stable slug, e.g. 'necessary' — used to seed defaults, not for routing
      required: true,
    },
    label: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      maxlength: [CATEGORY_LIMITS.label, `Name must be at most ${CATEGORY_LIMITS.label} characters`],
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      maxlength: [CATEGORY_LIMITS.description, `Description must be at most ${CATEGORY_LIMITS.description} characters`],
    },
    // translations.fr = { label, description }, one fixed path per known
    // language. `label` and `description` above stay the default language's
    // text, which is also what the Consent Log stores.
    translations: Object.fromEntries(LANGUAGE_CODES.map((code) => [code, categoryTranslation])),
    order: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

// Each site has at most one category per key (one "Necessary", one "Functional", etc.)
categorySchema.index({ site: 1, key: 1 }, { unique: true });

module.exports = mongoose.model('Category', categorySchema);
