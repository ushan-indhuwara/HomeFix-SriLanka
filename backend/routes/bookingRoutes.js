import express from 'express'
import {
  acceptQuotation,
  cancelBooking,
  confirmCompletion,
  getBookingById,
  getMyBookings,
  updateBookingStatus,
} from '../controllers/bookingController.js'
import { protect } from '../middleware/authMiddleware.js'

const router = express.Router()

router.post('/accept-quotation/:quotationId', protect, acceptQuotation)
router.get('/mine', protect, getMyBookings)
router.get('/:id', protect, getBookingById)
router.patch('/:id/status', protect, updateBookingStatus)
router.patch('/:id/cancel', protect, cancelBooking)
router.patch('/:id/confirm-completion', protect, confirmCompletion)

export default router
