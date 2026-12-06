import Quotation from '../models/Quotation.js'
import ServiceRequest from '../models/ServiceRequest.js'
import User from '../models/User.js'
import { asyncHandler } from '../utils/asyncHandler.js'

export const createQuotation = asyncHandler(async (req, res) => {
  const { serviceRequest, proposedPrice, workScope, availableDateTime, notes, expiryDate } = req.body

  if (
    !serviceRequest ||
    proposedPrice === undefined ||
    proposedPrice === null ||
    proposedPrice === '' ||
    !workScope
  ) {
    res.status(400)
    throw new Error('Service request, price, and work scope are required.')
  }

  const provider = await User.findById(req.user._id)
  if (provider.role !== 'serviceProvider') {
    res.status(403)
    throw new Error('Only service providers can submit quotations.')
  }

  const request = await ServiceRequest.findById(serviceRequest)
  if (!request) {
    res.status(404)
    throw new Error('Service request not found.')
  }

  if (request.status !== 'open') {
    res.status(400)
    throw new Error('Quotations can only be submitted for open requests.')
  }

  const quotation = await Quotation.create({
    serviceRequest,
    provider: req.user._id,
    proposedPrice,
    workScope,
    availableDateTime: availableDateTime ? new Date(availableDateTime) : undefined,
    notes: notes || '',
    expiryDate: expiryDate ? new Date(expiryDate) : undefined,
    status: 'submitted',
  })

  request.status = 'quoted'
  await request.save()

  res.status(201).json({ quotation })
})

export const getRequestQuotations = asyncHandler(async (req, res) => {
  const request = await ServiceRequest.findById(req.params.requestId)
  if (!request) {
    res.status(404)
    throw new Error('Service request not found.')
  }

  if (req.user.role !== 'administrator' && request.customer.toString() !== req.user._id.toString()) {
    res.status(403)
    throw new Error('You can only view quotations for your own service requests.')
  }

  const quotations = await Quotation.find({ serviceRequest: req.params.requestId }).populate('provider')
  res.json({ quotations })
})

export const getMyQuotations = asyncHandler(async (req, res) => {
  const quotations = await Quotation.find({ provider: req.user._id }).populate('serviceRequest').sort({ createdAt: -1 })
  res.json({ quotations })
})

export const getQuotationById = asyncHandler(async (req, res) => {
  const quotation = await Quotation.findById(req.params.id).populate('provider serviceRequest')

  if (!quotation) {
    res.status(404)
    throw new Error('Quotation not found.')
  }

  const isProviderOwner = quotation.provider?._id?.toString() === req.user._id.toString()
  if (req.user.role !== 'administrator' && !isProviderOwner) {
    const serviceRequestId = quotation.serviceRequest?._id ?? quotation.serviceRequest
    const request = serviceRequestId ? await ServiceRequest.findById(serviceRequestId) : null
    if (!request || request.customer.toString() !== req.user._id.toString()) {
      res.status(403)
      throw new Error('You do not have access to this quotation.')
    }
  }

  res.json({ quotation })
})

export const updateQuotation = asyncHandler(async (req, res) => {
  const quotation = await Quotation.findById(req.params.id)

  if (!quotation) {
    res.status(404)
    throw new Error('Quotation not found.')
  }

  if (quotation.provider.toString() !== req.user._id.toString()) {
    res.status(403)
    throw new Error('Only the quotation owner can update it.')
  }

  if (!['submitted', 'revised'].includes(quotation.status)) {
    res.status(400)
    throw new Error('This quotation can no longer be updated.')
  }

  if (req.body.proposedPrice !== undefined) quotation.proposedPrice = req.body.proposedPrice
  if (req.body.workScope !== undefined) quotation.workScope = req.body.workScope
  if (req.body.notes !== undefined) quotation.notes = req.body.notes
  if (req.body.availableDateTime !== undefined) quotation.availableDateTime = new Date(req.body.availableDateTime)
  if (req.body.expiryDate !== undefined) quotation.expiryDate = new Date(req.body.expiryDate)

  quotation.status = 'revised'
  quotation.revisionNumber = (quotation.revisionNumber || 0) + 1

  await quotation.save()
  res.json({ quotation })
})

export const withdrawQuotation = asyncHandler(async (req, res) => {
  const quotation = await Quotation.findById(req.params.id)

  if (!quotation) {
    res.status(404)
    throw new Error('Quotation not found.')
  }

  if (quotation.provider.toString() !== req.user._id.toString()) {
    res.status(403)
    throw new Error('Only the quotation owner can withdraw it.')
  }

  if (!['submitted', 'revised'].includes(quotation.status)) {
    res.status(400)
    throw new Error('This quotation can no longer be withdrawn.')
  }

  quotation.status = 'withdrawn'
  await quotation.save()

  res.json({ message: 'Quotation withdrawn.', quotation })
})
