// Maximum lengths for what site owners type into the Cookie List. Shared by
// the Mongoose models and the validators; the client mirrors them in
// client/src/data/fieldLimits.js for the inputs' maxLength.
module.exports = {
  CATEGORY_LIMITS: { label: 80, description: 1000 },
  COOKIE_LIMITS: { cookieId: 120, domain: 255, duration: 60, scriptUrlPattern: 500, description: 1000 },
  // The Cookie Policy tab's details (254 is the longest valid email address).
  COOKIE_POLICY_LIMITS: { companyName: 120, contactEmail: 254 },
};
