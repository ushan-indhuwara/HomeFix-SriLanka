import express from 'express'
import {
  getMe,
  getProviderById,
  getProviders,
  submitProviderVerification,
  updateMe,
  updateProviderProfile,
} from '../controllers/userController.js'
import { protect } from '../middleware/authMiddleware.js'

const router = express.Router()

router.get('/me', protect, getMe)
router.patch('/me', protect, updateMe)
router.get('/providers', protect, getProviders)
router.get('/providers/:id', protect, getProviderById)
router.patch('/provider-profile', protect, updateProviderProfile)
router.post('/provider-verification', protect, submitProviderVerification)

export default router
