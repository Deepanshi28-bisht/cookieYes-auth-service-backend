const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      select: false, // never return password by default on queries
    },
    // Non-secret id embedded in the banner script tag (data-site-id) so the
    // public categories endpoint can look up this user without a login.
    publicId: {
      type: String,
      unique: true,
    },
    passwordResetToken: {
      type: String,
      select: false,
    },
    passwordResetExpires: {
      type: Date,
      select: false,
    },
  },
  { timestamps: true }
);

// Hash the password before saving, only when it's new or changed.
userSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// Every user gets a random, non-secret public id to embed in the banner
// script — generated once, kept forever, retried on the rare collision
// (same pattern as the unique email index).
userSchema.pre('save', async function generatePublicId(next) {
  if (this.publicId) return next();

  let candidate;
  do {
    candidate = crypto.randomBytes(9).toString('base64url');
  } while (await this.constructor.exists({ publicId: candidate }));

  this.publicId = candidate;
  next();
});

userSchema.methods.comparePassword = function comparePassword(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
