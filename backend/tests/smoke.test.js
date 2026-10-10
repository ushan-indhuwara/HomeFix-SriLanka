import test from 'node:test'
import assert from 'node:assert/strict'

import { generateToken } from '../utils/generateToken.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const user = { _id: '64f1d2f84e2a2a8d4a6f0001', email: 'demo@example.com', role: 'customer' }

test('generateToken creates a JWT for a user', () => {
  process.env.JWT_SECRET = 'test-secret'
  const token = generateToken(user)
  assert.equal(typeof token, 'string')
  assert.ok(token.length > 20)
})

test('asyncHandler resolves promise-based controllers', async () => {
  let called = false
  const wrapped = asyncHandler(async (req, res) => {
    called = true
    res.statusCode = 200
    res.json({ ok: true })
  })

  const req = {}
  const res = { statusCode: 200, json: (payload) => payload }
  const next = () => {}

  await wrapped(req, res, next)
  assert.equal(called, true)
})
