const mongoose = require('mongoose');

// One row per login (per browser/device). The refresh and access tokens
// carry this row's _id as `sid`, and are only accepted while the row
// exists — so deleting it ends that login straight away:
//   logout         → deletes this browser's session
//   password reset → deletes every session of the user
const sessionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    // Pushed forward on every refresh, like the refresh cookie itself.
    expiresAt: {
      type: Date,
      required: true,
    },
  },
  { timestamps: true }
);

// MongoDB deletes a session by itself once expiresAt has passed.
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('Session', sessionSchema);
