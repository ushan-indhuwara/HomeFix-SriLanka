import Review from '../models/Review.js'

export const calculateProviderRatingSummary = async (providerId) => {
  const reviews = await Review.find({ provider: providerId, moderationStatus: 'approved' })

  if (!reviews.length) {
    return { averageRating: 0, reviewCount: 0 }
  }

  const total = reviews.reduce((sum, review) => sum + review.rating, 0)
  return {
    averageRating: Number((total / reviews.length).toFixed(1)),
    reviewCount: reviews.length,
  }
}
