const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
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
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
    },
    order: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

// Each user has at most one category per key (one "Necessary", one "Functional", etc.)
categorySchema.index({ user: 1, key: 1 }, { unique: true });

module.exports = mongoose.model('Category', categorySchema);
