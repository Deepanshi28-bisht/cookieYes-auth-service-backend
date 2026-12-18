const mongoose = require('mongoose');
const { COOKIE_LIMITS } = require('../data/fieldLimits');

const cookieSchema = new mongoose.Schema(
  {
    site: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Site',
      required: true,
      index: true,
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: true,
    },
    cookieId: {
      type: String,
      maxlength: COOKIE_LIMITS.cookieId,
      required: [true, 'Cookie ID is required'],
      trim: true,
    },
    domain: {
      type: String,
      maxlength: COOKIE_LIMITS.domain,
      required: [true, 'Domain is required'],
      trim: true,
    },
    duration: {
      type: String,
      maxlength: COOKIE_LIMITS.duration,
      required: [true, 'Duration is required'],
      trim: true,
    },
    scriptUrlPattern: {
      type: String,
      maxlength: COOKIE_LIMITS.scriptUrlPattern,
      trim: true,
      default: '',
    },
    description: {
      type: String,
      maxlength: COOKIE_LIMITS.description,
      required: [true, 'Description is required'],
      trim: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Cookie', cookieSchema);
