/**
 * Wraps an async route/controller so rejected promises are forwarded
 * to Express's error handler instead of needing a try/catch everywhere.
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};


// const asyncHandler = function (fn) {
//   return function (req,res,next) {
//     Promise.resolve(fn(req,res, next)).catch(next)
//   }
// }

module.exports = asyncHandler;
