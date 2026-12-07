import express from 'express'
import {
  createCategory,
  deleteCategory,
  getCategories,
  getCategoryById,
  updateCategory,
} from '../controllers/categoryController.js'
import { protect } from '../middleware/authMiddleware.js'
import { authorize } from '../middleware/roleMiddleware.js'

const router = express.Router()

router.get('/', getCategories)
router.get('/:id', getCategoryById)
router.post('/', protect, authorize('administrator'), createCategory)
router.patch('/:id', protect, authorize('administrator'), updateCategory)
router.delete('/:id', protect, authorize('administrator'), deleteCategory)

export default router
