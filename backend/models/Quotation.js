import mongoose from 'mongoose'

const quotationSchema = new mongoose.Schema(
  {
    serviceRequest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ServiceRequest',
      required: true,
    },
    provider: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    proposedPrice: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'LKR' },
    workScope: { type: String, required: true, trim: true },
    availableDateTime: { type: Date },
    notes: { type: String, default: '' },
    expiryDate: { type: Date },
    status: {
      type: String,
      enum: ['submitted', 'revised', 'withdrawn', 'accepted', 'rejected', 'expired'],
      default: 'submitted',
    },
    revisionNumber: { type: Number, default: 1 },
    previousQuotation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Quotation',
      default: null,
    },
  },
  { timestamps: true },
)

quotationSchema.index({ serviceRequest: 1, provider: 1, createdAt: -1 })
quotationSchema.index({ serviceRequest: 1, status: 1 })
quotationSchema.index({ provider: 1, createdAt: -1 })

const Quotation = mongoose.model('Quotation', quotationSchema)

export default Quotation
