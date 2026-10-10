import Booking from '../models/Booking.js'
import Quotation from '../models/Quotation.js'
import ServiceRequest from '../models/ServiceRequest.js'
import User from '../models/User.js'
import { asyncHandler } from '../utils/asyncHandler.js'

export const acceptQuotation = asyncHandler(async (req, res) => {
  const quotation = await Quotation.findById(req.params.quotationId).populate('serviceRequest provider')
  if (!quotation) {
    res.status(404)
    throw new Error('Quotation not found.')
  }

  const request = quotation.serviceRequest
  if (request.customer.toString() !== req.user._id.toString()) {
    res.status(403)
    throw new Error('Only the request owner can accept a quotation.')
  }

  const existingBooking = await Booking.findOne({ serviceRequest: request._id })
  if (existingBooking) {
    res.status(400)
    throw new Error('A booking for this service request already exists.')
  }

  quotation.status = 'accepted'
  await quotation.save()

  request.status = 'booked'
  await request.save()

  const booking = await Booking.create({
    customer: request.customer,
    provider: quotation.provider,
    serviceRequest: request._id,
    acceptedQuotation: quotation._id,
    agreedPrice: quotation.proposedPrice,
    status: 'confirmed',
    statusHistory: [{
      changedBy: req.user._id,
      status: 'confirmed',
      reason: 'Quotation accepted by customer',
      timestamp: new Date(),
    }],
  })

  res.status(201).json({ booking, quotation })
})

export const getMyBookings = asyncHandler(async (req, res) => {
  const query = req.user.role === 'serviceProvider'
    ? { provider: req.user._id }
    : { customer: req.user._id }

  const bookings = await Booking.find(query).populate('serviceRequest customer provider acceptedQuotation').sort({ createdAt: -1 })
  res.json({ bookings })
})

export const getBookingById = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id).populate('serviceRequest customer provider acceptedQuotation')

  if (!booking) {
    res.status(404)
    throw new Error('Booking not found.')
  }

  if (
    req.user.role !== 'administrator' &&
    booking.customer.toString() !== req.user._id.toString() &&
    booking.provider.toString() !== req.user._id.toString()
  ) {
    res.status(403)
    throw new Error('You do not have access to this booking.')
  }

  res.json({ booking })
})

export const updateBookingStatus = asyncHandler(async (req, res) => {
  const { status, reason } = req.body
  const booking = await Booking.findById(req.params.id)

  if (!booking) {
    res.status(404)
    throw new Error('Booking not found.')
  }

  if (
    booking.customer.toString() !== req.user._id.toString() &&
    booking.provider.toString() !== req.user._id.toString()
  ) {
    res.status(403)
    throw new Error('Only the booking participants can update its status.')
  }

  const allowedStatuses = ['confirmed', 'scheduled', 'inProgress', 'completed', 'cancelled', 'issueRaised']
  if (!allowedStatuses.includes(status)) {
    res.status(400)
    throw new Error('Invalid booking status.')
  }

  booking.status = status
  booking.statusHistory.push({
    changedBy: req.user._id,
    status,
    reason: reason || '',
    timestamp: new Date(),
  })

  if (status === 'completed') {
    booking.completionTimestamp = new Date()
  }

  await booking.save()
  res.json({ booking })
})

export const cancelBooking = asyncHandler(async (req, res) => {
  const { reason } = req.body
  const booking = await Booking.findById(req.params.id)

  if (!booking) {
    res.status(404)
    throw new Error('Booking not found.')
  }

  if (booking.customer.toString() !== req.user._id.toString() && booking.provider.toString() !== req.user._id.toString()) {
    res.status(403)
    throw new Error('Only the booking participants can cancel it.')
  }

  booking.status = 'cancelled'
  booking.cancellationReason = reason || 'Cancelled by user'
  booking.statusHistory.push({
    changedBy: req.user._id,
    status: 'cancelled',
    reason: booking.cancellationReason,
    timestamp: new Date(),
  })

  await booking.save()
  res.json({ booking })
})

export const confirmCompletion = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id)

  if (!booking) {
    res.status(404)
    throw new Error('Booking not found.')
  }

  if (booking.customer.toString() !== req.user._id.toString() && booking.provider.toString() !== req.user._id.toString()) {
    res.status(403)
    throw new Error('Only the booking participants can confirm completion.')
  }

  booking.status = 'completed'
  booking.completionTimestamp = new Date()
  booking.statusHistory.push({
    changedBy: req.user._id,
    status: 'completed',
    reason: 'Service completed',
    timestamp: new Date(),
  })

  await booking.save()
  res.json({ booking })
})
