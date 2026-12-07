import express from 'express'
import {
  createReview,
  getMyReviews,
  getProviderReviews,
  moderateReview,
} from '../controllers/reviewController.js'
import { protect } from '../middleware/authMiddleware.js'
import { authorize } from '../middleware/roleMiddleware.js'

const router = express.Router()

router.post('/', protect, createReview)
router.get('/provider/:providerId', protect, getProviderReviews)
router.get('/mine', protect, getMyReviews)
router.patch('/:id/moderation', protect, authorize('administrator'), moderateReview)

export default router
