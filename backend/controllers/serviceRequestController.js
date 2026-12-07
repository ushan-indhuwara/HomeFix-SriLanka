import ServiceRequest from '../models/ServiceRequest.js'
import ServiceCategory from '../models/ServiceCategory.js'
import { asyncHandler } from '../utils/asyncHandler.js'

export const createServiceRequest = asyncHandler(async (req, res) => {
  const {
    serviceCategory,
    description,
    address,
    district,
    city,
    preferredDateTime,
    contactPreference,
    imageUrls,
    location,
  } = req.body

  if (!serviceCategory || !description) {
    res.status(400)
    throw new Error('Service category and description are required.')
  }

  const categoryExists = await ServiceCategory.findOne({ _id: serviceCategory, isActive: true })
  if (!categoryExists) {
    res.status(400)
    throw new Error('Selected service category is invalid or inactive.')
  }

  const request = await ServiceRequest.create({
    customer: req.user._id,
    serviceCategory,
    description,
    address: address || '',
    district: district || '',
    city: city || '',
    preferredDateTime: preferredDateTime ? new Date(preferredDateTime) : undefined,
    contactPreference: contactPreference || 'phone',
    imageUrls: imageUrls || [],
    ...(location === undefined ? {} : { location }),
    status: 'open',
  })

  res.status(201).json({ request })
})

export const getMyServiceRequests = asyncHandler(async (req, res) => {
  const requests = await ServiceRequest.find({ customer: req.user._id }).sort({ createdAt: -1 }).populate('serviceCategory')
  res.json({ requests })
})

export const getOpenServiceRequests = asyncHandler(async (req, res) => {
  const requests = await ServiceRequest.find({ status: 'open' }).sort({ createdAt: -1 }).populate('serviceCategory')
  res.json({ requests })
})

export const getServiceRequestById = asyncHandler(async (req, res) => {
  const request = await ServiceRequest.findById(req.params.id).populate('serviceCategory')

  if (!request) {
    res.status(404)
    throw new Error('Service request not found.')
  }

  if (req.user.role !== 'administrator' && request.customer.toString() !== req.user._id.toString()) {
    res.status(403)
    throw new Error('You can only view your own service requests.')
  }

  res.json({ request })
})

export const updateServiceRequest = asyncHandler(async (req, res) => {
  const request = await ServiceRequest.findById(req.params.id)

  if (!request) {
    res.status(404)
    throw new Error('Service request not found.')
  }

  if (request.customer.toString() !== req.user._id.toString()) {
    res.status(403)
    throw new Error('You can only update your own service requests.')
  }

  if (request.status !== 'draft' && request.status !== 'open') {
    res.status(400)
    throw new Error('This request can no longer be edited.')
  }

  const {
    serviceCategory,
    description,
    address,
    district,
    city,
    preferredDateTime,
    contactPreference,
    imageUrls,
    location,
  } = req.body

  if (serviceCategory !== undefined) {
    const categoryExists = await ServiceCategory.findOne({ _id: serviceCategory, isActive: true })
    if (!categoryExists) {
      res.status(400)
      throw new Error('Selected service category is invalid or inactive.')
    }
    request.serviceCategory = serviceCategory
  }

  if (description !== undefined) request.description = description
  if (address !== undefined) request.address = address
  if (district !== undefined) request.district = district
  if (city !== undefined) request.city = city
  if (preferredDateTime !== undefined) {
    request.preferredDateTime = preferredDateTime ? new Date(preferredDateTime) : undefined
  }
  if (contactPreference !== undefined) request.contactPreference = contactPreference
  if (imageUrls !== undefined) request.imageUrls = imageUrls
  if (location !== undefined) request.location = location

  await request.save()
  res.json({ request })
})

export const cancelServiceRequest = asyncHandler(async (req, res) => {
  const request = await ServiceRequest.findById(req.params.id)

  if (!request) {
    res.status(404)
    throw new Error('Service request not found.')
  }

  if (request.customer.toString() !== req.user._id.toString()) {
    res.status(403)
    throw new Error('You can only cancel your own service requests.')
  }

  request.status = 'cancelled'
  await request.save()

  res.json({ message: 'Service request cancelled.', request })
})
