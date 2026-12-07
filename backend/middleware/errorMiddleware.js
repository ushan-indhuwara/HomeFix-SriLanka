export const errorHandler = (err, req, res, _next) => {
  const isDuplicateKeyError = err.code === 11000
  const isValidationError = err.name === 'ValidationError'
  const isCastError = err.name === 'CastError'
  const isMalformedJson = err.type === 'entity.parse.failed'
  const existingStatusCode = res.statusCode && res.statusCode !== 200 ? res.statusCode : 500
  const statusCode = isDuplicateKeyError
    ? 409
    : isValidationError || isCastError || isMalformedJson
      ? 400
      : existingStatusCode

  let message = err.message || 'Internal server error'

  if (isDuplicateKeyError) {
    const field = Object.keys(err.keyPattern || err.keyValue || {})[0]
    message = field ? `${field} already exists.` : 'A record with this unique value already exists.'
  } else if (isCastError) {
    message = `Invalid value for ${err.path}.`
  } else if (isMalformedJson) {
    message = 'Malformed JSON request body.'
  }

  const response = {
    message,
    stack: process.env.NODE_ENV === 'production' ? undefined : err.stack,
  }

  res.status(statusCode).json(response)
}
