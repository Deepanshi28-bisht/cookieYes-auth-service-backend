const normalizeEmail = require('validator/lib/normalizeEmail');
const User = require('../models/user.model');

// Emails are now stored the way the user typed them (just trimmed and
// lowercased). Accounts created earlier went through express-validator's
// normalizeEmail(), which rewrote Gmail-style addresses
// (John.Doe+x@gmail.com → johndoe@gmail.com). So a lookup tries the address
// as typed first and that old rewritten form second — old accounts keep
// working without a data migration.
function emailCandidates(email) {
  const typed = String(email || '').trim().toLowerCase();
  const legacy = normalizeEmail(typed) || typed;
  return typed === legacy ? [typed] : [typed, legacy];
}

async function findUserByEmail(email, select) {
  const candidates = emailCandidates(email);
  for (const candidate of candidates) {
    const query = User.findOne({ email: candidate });
    const user = await (select ? query.select(select) : query);
    if (user) return user;
  }
  return null;
}

module.exports = { findUserByEmail, emailCandidates };
