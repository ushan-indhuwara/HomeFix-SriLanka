import User from '../models/User.js'
import ServiceCategory from '../models/ServiceCategory.js'
import Complaint from '../models/Complaint.js'
import Review from '../models/Review.js'
import AuditEvent from '../models/AuditEvent.js'
import Booking from '../models/Booking.js'
import ServiceRequest from '../models/ServiceRequest.js'
import { asyncHandler } from '../utils/asyncHandler.js'

export const dashboardSummary = asyncHandler(async (req, res) => {
  const [customers, providers, categories, complaints, reviews, bookings, requests] = await Promise.all([
    User.countDocuments({ role: 'customer' }),
    User.countDocuments({ role: 'serviceProvider' }),
    ServiceCategory.countDocuments({ isActive: true }),
    Complaint.countDocuments(),
    Review.countDocuments(),
    Booking.countDocuments(),
    ServiceRequest.countDocuments(),
  ])

  res.json({
    summary: {
      customers,
      providers,
      categories,
      complaints,
      reviews,
      bookings,
      requests,
    },
  })
})

export const getVerificationApplications = asyncHandler(async (req, res) => {
  const providers = await User.find({ role: 'serviceProvider' }).select('-passwordHash').sort({ updatedAt: -1 })
  res.json({ providers })
})

export const getUsers = asyncHandler(async (req, res) => {
  const filters = { role: { $in: ['customer', 'serviceProvider'] } }
  const search = String(req.query.search || '').trim()

  if (search) {
    const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const expression = new RegExp(escapedSearch, 'i')
    filters.$or = [{ fullName: expression }, { email: expression }]
  }

  const users = await User.find(filters).select('-passwordHash').sort({ createdAt: -1 }).limit(100)
  res.json({ users })
})

export const getAllCategories = asyncHandler(async (req, res) => {
  const categories = await ServiceCategory.find().sort({ displayOrder: 1, name: 1 })
  res.json({ categories })
})

export const reviewProviderVerification = asyncHandler(async (req, res) => {
  const { status, reason } = req.body
  const { id } = req.params

  const provider = await User.findById(id)
  if (!provider || provider.role !== 'serviceProvider') {
    res.status(404)
    throw new Error('Provider not found.')
  }

  if (!status || !['approved', 'rejected', 'changes_requested'].includes(status)) {
    res.status(400)
    throw new Error('Status must be approved, rejected, or changes_requested.')
  }

  if (!reason || reason.trim().length < 3) {
    res.status(400)
    throw new Error('A reason is required for the administrator decision.')
  }

  provider.providerProfile = provider.providerProfile || {}
  provider.providerProfile.verificationStatus = status
  provider.providerProfile.verificationDecisionReason = reason
  provider.providerProfile.reviewedBy = req.user._id
  provider.providerProfile.verificationReviewTimestamp = new Date()

  await provider.save()

  await AuditEvent.create({
    actor: req.user._id,
    action: `provider_verification_${status}`,
    relatedEntityType: 'User',
    relatedEntityId: provider._id,
    metadata: { reason },
  })

  res.json({ message: 'Provider verification updated.', provider })
})

export const manageUser = asyncHandler(async (req, res) => {
  const { accountStatus, role } = req.body
  const user = await User.findById(req.params.id)

  if (!user) {
    res.status(404)
    throw new Error('User not found.')
  }

  if (accountStatus) user.accountStatus = accountStatus
  if (role && role !== 'administrator') user.role = role

  await user.save()
  res.json({ user })
})

export const getAuditEvents = asyncHandler(async (req, res) => {
  const events = await AuditEvent.find().sort({ createdAt: -1 }).populate('actor', 'fullName email')
  res.json({ events })
})

export const getAllReviews = asyncHandler(async (req, res) => {
  const reviews = await Review.find()
    .populate('customer', 'fullName email')
    .populate('provider', 'fullName email')
    .sort({ createdAt: -1 })

  res.json({ reviews })
})
