import express from 'express'
import {
  createQuotation,
  getMyQuotations,
  getQuotationById,
  getRequestQuotations,
  updateQuotation,
  withdrawQuotation,
} from '../controllers/quotationController.js'
import { protect } from '../middleware/authMiddleware.js'

const router = express.Router()

router.post('/', protect, createQuotation)
router.get('/request/:requestId', protect, getRequestQuotations)
router.get('/mine', protect, getMyQuotations)
router.get('/:id', protect, getQuotationById)
router.patch('/:id', protect, updateQuotation)
router.patch('/:id/withdraw', protect, withdrawQuotation)

export default router
