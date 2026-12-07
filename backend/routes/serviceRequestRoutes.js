import express from 'express'
import {
  cancelServiceRequest,
  createServiceRequest,
  getMyServiceRequests,
  getOpenServiceRequests,
  getServiceRequestById,
  updateServiceRequest,
} from '../controllers/serviceRequestController.js'
import { protect } from '../middleware/authMiddleware.js'

const router = express.Router()

router.post('/', protect, createServiceRequest)
router.get('/mine', protect, getMyServiceRequests)
router.get('/open', protect, getOpenServiceRequests)
router.get('/:id', protect, getServiceRequestById)
router.patch('/:id', protect, updateServiceRequest)
router.patch('/:id/cancel', protect, cancelServiceRequest)

export default router
