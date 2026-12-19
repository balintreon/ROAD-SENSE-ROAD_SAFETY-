'use strict';
const { validationResult } = require('express-validator');
const { HttpError } = require('../utils/errors');

function validate(req, _res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();
  const details = result.array().map((e) => ({ field: e.path, message: e.msg }));
  return next(new HttpError(400, 'Validation failed', details));
}

module.exports = { validate };
