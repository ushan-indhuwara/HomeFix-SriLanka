import mongoose from 'mongoose'

const serviceRequestSchema = new mongoose.Schema(
  {
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    serviceCategory: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ServiceCategory',
      required: true,
    },
    description: { type: String, required: true, trim: true },
    address: { type: String, default: '' },
    district: { type: String, default: '' },
    city: { type: String, default: '' },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number],
        default: [0, 0],
      },
    },
    preferredDateTime: { type: Date },
    contactPreference: { type: String, default: 'phone' },
    imageUrls: [{ type: String }],
    status: {
      type: String,
      enum: ['draft', 'open', 'quoted', 'booked', 'cancelled', 'expired'],
      default: 'open',
    },
  },
  { timestamps: true },
)

serviceRequestSchema.index({ customer: 1, createdAt: -1 })
serviceRequestSchema.index({ serviceCategory: 1 })
serviceRequestSchema.index({ status: 1, createdAt: -1 })
serviceRequestSchema.index({ location: '2dsphere' })

const ServiceRequest = mongoose.model('ServiceRequest', serviceRequestSchema)

export default ServiceRequest
