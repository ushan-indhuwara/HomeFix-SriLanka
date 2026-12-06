import mongoose from 'mongoose'

const statusHistorySchema = new mongoose.Schema(
  {
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    status: { type: String, required: true },
    reason: { type: String, default: '' },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false },
)

const bookingSchema = new mongoose.Schema(
  {
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    provider: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    serviceRequest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ServiceRequest',
      required: true,
      unique: true,
    },
    acceptedQuotation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Quotation',
      required: true,
    },
    agreedPrice: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'LKR' },
    status: {
      type: String,
      enum: ['confirmed', 'scheduled', 'inProgress', 'completed', 'cancelled', 'issueRaised'],
      default: 'confirmed',
    },
    cancellationReason: { type: String, default: '' },
    completionTimestamp: { type: Date },
    statusHistory: [statusHistorySchema],
  },
  { timestamps: true },
)

bookingSchema.index({ customer: 1, createdAt: -1 })
bookingSchema.index({ provider: 1, createdAt: -1 })
bookingSchema.index({ serviceRequest: 1 })

const Booking = mongoose.model('Booking', bookingSchema)

export default Booking
