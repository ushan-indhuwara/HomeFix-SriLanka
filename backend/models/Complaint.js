import mongoose from 'mongoose'

const complaintSchema = new mongoose.Schema(
  {
    reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    relatedUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    relatedBooking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking' },
    relatedReview: { type: mongoose.Schema.Types.ObjectId, ref: 'Review' },
    reason: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    evidenceUrls: [{ type: String }],
    status: {
      type: String,
      enum: ['open', 'underReview', 'resolved', 'dismissed'],
      default: 'open',
    },
    adminNotes: { type: String, default: '' },
    resolutionOutcome: { type: String, default: '' },
    assignedAdministrator: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
)

complaintSchema.index({ reporter: 1, createdAt: -1 })
complaintSchema.index({ createdAt: -1 })
complaintSchema.index({ status: 1, createdAt: -1 })

const Complaint = mongoose.model('Complaint', complaintSchema)

export default Complaint
