import Complaint from '../models/Complaint.js'
import { asyncHandler } from '../utils/asyncHandler.js'

export const createComplaint = asyncHandler(async (req, res) => {
  const { reason, description, evidenceUrls, relatedUser, relatedBooking, relatedReview } = req.body

  if (!reason || !description) {
    res.status(400)
    throw new Error('Reason and description are required.')
  }

  const complaint = await Complaint.create({
    reporter: req.user._id,
    reason,
    description,
    evidenceUrls: evidenceUrls || [],
    relatedUser: relatedUser || undefined,
    relatedBooking: relatedBooking || undefined,
    relatedReview: relatedReview || undefined,
    status: 'open',
  })

  res.status(201).json({ complaint })
})

export const getMyComplaints = asyncHandler(async (req, res) => {
  const complaints = await Complaint.find({ reporter: req.user._id }).sort({ createdAt: -1 })
  res.json({ complaints })
})

export const getAllComplaints = asyncHandler(async (req, res) => {
  const complaints = await Complaint.find().sort({ createdAt: -1 }).populate('reporter assignedAdministrator')
  res.json({ complaints })
})

export const updateComplaint = asyncHandler(async (req, res) => {
  const { status, adminNotes, resolutionOutcome, assignedAdministrator } = req.body
  const complaint = await Complaint.findById(req.params.id)

  if (!complaint) {
    res.status(404)
    throw new Error('Complaint not found.')
  }

  if (status) complaint.status = status
  if (adminNotes !== undefined) complaint.adminNotes = adminNotes
  if (resolutionOutcome !== undefined) complaint.resolutionOutcome = resolutionOutcome
  if (assignedAdministrator !== undefined) complaint.assignedAdministrator = assignedAdministrator

  await complaint.save()
  res.json({ complaint })
})
