import test from 'node:test'
import assert from 'node:assert/strict'
import { errorHandler } from '../middleware/errorMiddleware.js'

const handleError = (error, initialStatus = 200) => {
  const res = {
    statusCode: initialStatus,
    status(statusCode) {
      this.statusCode = statusCode
      return this
    },
    json(payload) {
      this.payload = payload
      return this
    },
  }

  errorHandler(error, {}, res, () => {})
  return res
}

test('maps Mongoose validation and cast errors to bad requests', () => {
  const validationResponse = handleError({ name: 'ValidationError', message: 'Invalid field.' })
  const castResponse = handleError({ name: 'CastError', path: '_id', message: 'internal cast details' })

  assert.equal(validationResponse.statusCode, 400)
  assert.equal(validationResponse.payload.message, 'Invalid field.')
  assert.equal(castResponse.statusCode, 400)
  assert.equal(castResponse.payload.message, 'Invalid value for _id.')
})

test('maps duplicate-key and malformed JSON errors to client errors', () => {
  const duplicateResponse = handleError({ code: 11000, keyPattern: { email: 1 } })
  const malformedJsonResponse = handleError({ type: 'entity.parse.failed', message: 'Unexpected token' })

  assert.equal(duplicateResponse.statusCode, 409)
  assert.equal(duplicateResponse.payload.message, 'email already exists.')
  assert.equal(malformedJsonResponse.statusCode, 400)
  assert.equal(malformedJsonResponse.payload.message, 'Malformed JSON request body.')
})

test('preserves explicit HTTP statuses and defaults unexpected errors to 500', () => {
  const forbiddenResponse = handleError({ message: 'Forbidden.' }, 403)
  const serverErrorResponse = handleError({ message: 'Unexpected failure.' })

  assert.equal(forbiddenResponse.statusCode, 403)
  assert.equal(serverErrorResponse.statusCode, 500)
})
