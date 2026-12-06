export function summarizeReviewRatings(reviews) {
  const reviewCount = reviews.length;
  const ratingAverage = reviewCount
    ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviewCount
    : 0;
  return { ratingAverage, reviewCount };
}
