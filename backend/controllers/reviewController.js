import Booking from '../models/Booking.js'
import Review from '../models/Review.js'
import { asyncHandler } from '../utils/asyncHandler.js'

export const createReview = asyncHandler(async (req, res) => {
  const { bookingId, rating, comment } = req.body

  if (!bookingId || !rating) {
    res.status(400)
    throw new Error('Booking and rating are required.')
  }

  const booking = await Booking.findById(bookingId)
  if (!booking) {
    res.status(404)
    throw new Error('Booking not found.')
  }

  if (booking.customer.toString() !== req.user._id.toString()) {
    res.status(403)
    throw new Error('Only the customer for this booking can leave a review.')
  }

  if (booking.status !== 'completed') {
    res.status(400)
    throw new Error('Only completed bookings can receive reviews.')
  }

  const existingReview = await Review.findOne({ booking: bookingId })
  if (existingReview) {
    res.status(400)
    throw new Error('A review for this booking already exists.')
  }

  if (rating < 1 || rating > 5) {
    res.status(400)
    throw new Error('Rating must be between 1 and 5.')
  }

  const review = await Review.create({
    booking: bookingId,
    customer: booking.customer,
    provider: booking.provider,
    rating,
    comment: comment || '',
    moderationStatus: 'approved',
  })

  res.status(201).json({ review })
})

export const getProviderReviews = asyncHandler(async (req, res) => {
  const reviews = await Review.find({ provider: req.params.providerId, moderationStatus: 'approved' })
    .populate('customer', 'fullName')
    .sort({ createdAt: -1 })

  res.json({ reviews })
})

export const getMyReviews = asyncHandler(async (req, res) => {
  const reviews = await Review.find({ customer: req.user._id }).populate('provider', 'fullName')
  res.json({ reviews })
})

export const moderateReview = asyncHandler(async (req, res) => {
  if (req.user.role !== 'administrator') {
    res.status(403)
    throw new Error('Only administrators can moderate reviews.')
  }

  const { moderationStatus, adminNotes } = req.body
  const review = await Review.findById(req.params.id)

  if (!review) {
    res.status(404)
    throw new Error('Review not found.')
  }

  if (moderationStatus !== undefined) review.moderationStatus = moderationStatus
  if (adminNotes !== undefined) review.adminNotes = adminNotes
  review.moderatedBy = req.user._id
  review.moderatedAt = new Date()

  await review.save()
  res.json({ review })
})
