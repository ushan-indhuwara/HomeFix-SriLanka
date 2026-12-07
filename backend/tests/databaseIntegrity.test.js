import test from 'node:test'
import assert from 'node:assert/strict'
import Booking from '../models/Booking.js'
import ServiceRequest from '../models/ServiceRequest.js'

test('booking serviceRequest has one unique index', () => {
  const serviceRequestIndexes = Booking.schema
    .indexes()
    .filter(([fields]) => Object.hasOwn(fields, 'serviceRequest'))

  assert.equal(serviceRequestIndexes.length, 1)
  assert.equal(serviceRequestIndexes[0][1].unique, true)
})

test('service requests do not receive a fake default location', () => {
  const request = new ServiceRequest()

  assert.equal(request.location, undefined)
})

test('service request locations validate GeoJSON coordinate ranges', () => {
  const request = new ServiceRequest({
    location: { type: 'Point', coordinates: [181, 91] },
  })

  const error = request.validateSync()

  assert.ok(error)
  assert.match(error.errors['location.coordinates'].message, /valid \[longitude, latitude\]/)
})
