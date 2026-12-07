import ServiceCategory from '../models/ServiceCategory.js'
import { asyncHandler } from '../utils/asyncHandler.js'

export const getCategories = asyncHandler(async (req, res) => {
  const categories = await ServiceCategory.find({ isActive: true }).sort({ displayOrder: 1, name: 1 })
  res.json({ categories })
})

export const getCategoryById = asyncHandler(async (req, res) => {
  const category = await ServiceCategory.findById(req.params.id)

  if (!category) {
    res.status(404)
    throw new Error('Category not found.')
  }

  res.json({ category })
})

export const createCategory = asyncHandler(async (req, res) => {
  const { name, description, displayOrder } = req.body

  if (!name || name.trim().length < 2) {
    res.status(400)
    throw new Error('Category name is required.')
  }

  const category = await ServiceCategory.create({
    name: name.trim(),
    description: description || '',
    displayOrder: displayOrder ?? 0,
  })

  res.status(201).json({ category })
})

export const updateCategory = asyncHandler(async (req, res) => {
  const { name, description, displayOrder, isActive } = req.body

  const category = await ServiceCategory.findById(req.params.id)
  if (!category) {
    res.status(404)
    throw new Error('Category not found.')
  }

  if (name) category.name = name.trim()
  if (description !== undefined) category.description = description
  if (displayOrder !== undefined) category.displayOrder = displayOrder
  if (isActive !== undefined) category.isActive = isActive

  await category.save()
  res.json({ category })
})

export const deleteCategory = asyncHandler(async (req, res) => {
  const category = await ServiceCategory.findById(req.params.id)

  if (!category) {
    res.status(404)
    throw new Error('Category not found.')
  }

  category.isActive = false
  await category.save()

  res.json({ message: 'Category deactivated successfully.', category })
})
