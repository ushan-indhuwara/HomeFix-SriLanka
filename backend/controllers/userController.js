import User from '../models/User.js'
import Review from '../models/Review.js'
import { asyncHandler } from '../utils/asyncHandler.js'

export const getMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('-passwordHash')
  res.json({ user })
})

export const updateMe = asyncHandler(async (req, res) => {
  const allowedFields = ['fullName', 'phone', 'savedLocations']
  const updates = {}

  for (const field of allowedFields) {
    if (req.body[field] !== undefined) updates[field] = req.body[field]
  }

  const user = await User.findByIdAndUpdate(req.user._id, updates, {
    new: true,
    runValidators: true,
  }).select('-passwordHash')

  res.json({ user })
})

export const getProviders = asyncHandler(async (req, res) => {
  const { category, district, city, availability, verificationStatus } = req.query

  const filters = {
    role: 'serviceProvider',
    accountStatus: 'active',
  }

  if (verificationStatus) {
    filters['providerProfile.verificationStatus'] = verificationStatus
  } else {
    filters['providerProfile.verificationStatus'] = 'approved'
  }

  if (category) {
    filters['providerProfile.serviceCategories'] = category
  }

  if (district) {
    filters['providerProfile.serviceAreas'] = { $regex: district, $options: 'i' }
  }

  if (city) {
    filters['providerProfile.serviceAreas'] = { $regex: city, $options: 'i' }
  }

  if (availability) {
    filters['providerProfile.availability'] = { $regex: availability, $options: 'i' }
  }

  const providers = await User.find(filters).select('-passwordHash').lean()

  const providerIds = providers.map((provider) => provider._id)
  const reviews = await Review.find({
    provider: { $in: providerIds },
    moderationStatus: 'approved',
  }).select('provider rating')

  const reviewMap = {}
  for (const review of reviews) {
    if (!reviewMap[review.provider.toString()]) {
      reviewMap[review.provider.toString()] = { total: 0, count: 0 }
    }
    reviewMap[review.provider.toString()].total += review.rating
    reviewMap[review.provider.toString()].count += 1
  }

  const mapped = providers.map((provider) => {
    const summary = reviewMap[provider._id.toString()] || { total: 0, count: 0 }
    const rating = summary.count ? (summary.total / summary.count).toFixed(1) : '0.0'

    return {
      ...provider,
      averageRating: Number(rating),
      reviewCount: summary.count,
    }
  })

  res.json({ providers: mapped })
})

export const getProviderById = asyncHandler(async (req, res) => {
  const provider = await User.findById(req.params.id).select('-passwordHash')

  if (!provider || provider.role !== 'serviceProvider') {
    res.status(404)
    throw new Error('Provider not found.')
  }

  const reviews = await Review.find({ provider: provider._id, moderationStatus: 'approved' }).select('rating comment customer')
  const averageRating = reviews.length
    ? (reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length).toFixed(1)
    : '0.0'

  res.json({
    provider: {
      ...provider.toObject(),
      averageRating: Number(averageRating),
      reviewCount: reviews.length,
      reviews,
    },
  })
})

export const updateProviderProfile = asyncHandler(async (req, res) => {
  if (req.user.role !== 'serviceProvider') {
    res.status(403)
    throw new Error('Only service providers can update provider profiles.')
  }

  const profile = req.user.providerProfile || {}
  const updatedProfile = {
    ...profile,
    description: req.body.description ?? profile.description,
    serviceAreas: req.body.serviceAreas ?? profile.serviceAreas,
    availability: req.body.availability ?? profile.availability,
    experience: req.body.experience ?? profile.experience,
    indicativePrices: req.body.indicativePrices ?? profile.indicativePrices,
    portfolioImageUrls: req.body.portfolioImageUrls ?? profile.portfolioImageUrls,
    serviceCategories: req.body.serviceCategories ?? profile.serviceCategories,
    verificationStatus: 'pending',
  }

  const user = await User.findByIdAndUpdate(
    req.user._id,
    { providerProfile: updatedProfile },
    { new: true, runValidators: true },
  ).select('-passwordHash')

  res.json({ user })
})

export const submitProviderVerification = asyncHandler(async (req, res) => {
  if (req.user.role !== 'serviceProvider') {
    res.status(403)
    throw new Error('Only service providers can submit verification applications.')
  }

  const user = await User.findById(req.user._id)

  user.providerProfile = {
    ...user.providerProfile,
    description: req.body.description || user.providerProfile?.description || '',
    serviceCategories: req.body.serviceCategories || user.providerProfile?.serviceCategories || [],
    serviceAreas: req.body.serviceAreas || user.providerProfile?.serviceAreas || [],
    availability: req.body.availability || user.providerProfile?.availability || 'Flexible',
    experience: req.body.experience || user.providerProfile?.experience || 0,
    indicativePrices: req.body.indicativePrices || user.providerProfile?.indicativePrices || { min: 0, max: 0, currency: 'LKR' },
    portfolioImageUrls: req.body.portfolioImageUrls || user.providerProfile?.portfolioImageUrls || [],
    verificationStatus: 'pending',
    verificationDecisionReason: '',
    reviewedBy: undefined,
    verificationReviewTimestamp: undefined,
  }

  await user.save()

  res.json({ message: 'Verification application submitted.', user })
})
