const mongoose = require('mongoose');
const { CATEGORY_LIMITS } = require('../data/fieldLimits');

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
