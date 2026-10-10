import express from 'express'
import { protect } from '../middleware/authMiddleware.js'
import { authorize } from '../middleware/roleMiddleware.js'
import {
  dashboardSummary,
  getAuditEvents,
  getVerificationApplications,
  manageUser,
  reviewProviderVerification,
} from '../controllers/adminController.js'
import { getAllComplaints, updateComplaint } from '../controllers/complaintController.js'

const router = express.Router()

router.get('/dashboard', protect, authorize('administrator'), dashboardSummary)
router.get('/providers/verifications', protect, authorize('administrator'), getVerificationApplications)
router.patch('/providers/:id/verification', protect, authorize('administrator'), reviewProviderVerification)
router.get('/complaints', protect, authorize('administrator'), getAllComplaints)
router.patch('/complaints/:id', protect, authorize('administrator'), updateComplaint)
router.patch('/users/:id', protect, authorize('administrator'), manageUser)
router.get('/audit-events', protect, authorize('administrator'), getAuditEvents)

export default router
