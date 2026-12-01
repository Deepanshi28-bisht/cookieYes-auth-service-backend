const { body } = require('express-validator');

const updateCategoryValidator = [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('description').trim().notEmpty().withMessage('Description is required'),
];

module.exports = { updateCategoryValidator };
