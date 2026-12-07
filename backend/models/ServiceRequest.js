import mongoose from 'mongoose'

const locationSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['Point'], required: true },
    coordinates: {
      type: [Number],
      required: true,
      default: undefined,
      validate: {
        validator: (coordinates) =>
          Array.isArray(coordinates) &&
          coordinates.length === 2 &&
          coordinates.every(Number.isFinite) &&
          coordinates[0] >= -180 &&
          coordinates[0] <= 180 &&
          coordinates[1] >= -90 &&
          coordinates[1] <= 90,
        message: 'Location coordinates must be valid [longitude, latitude] values.',
      },
    },
  },
  { _id: false },
)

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
    location: { type: locationSchema, default: undefined },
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
