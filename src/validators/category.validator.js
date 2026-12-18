const { body, param } = require('express-validator');
const { CATEGORY_LIMITS } = require('../data/fieldLimits');

const updateCategoryValidator = [
  param('id').isMongoId().withMessage('Category not found'),
  body('name')
    .isString().withMessage('Name must be text').bail()
    .trim().notEmpty().withMessage('Name is required')
    .isLength({ max: CATEGORY_LIMITS.label }).withMessage(`Name must be at most ${CATEGORY_LIMITS.label} characters`),
  body('description')
    .isString().withMessage('Description must be text').bail()
    .trim().notEmpty().withMessage('Description is required')
    .isLength({ max: CATEGORY_LIMITS.description })
    .withMessage(`Description must be at most ${CATEGORY_LIMITS.description} characters`),
];

module.exports = { updateCategoryValidator };
