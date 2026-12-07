import mongoose from 'mongoose'

const serviceCategorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      unique: true,
      minlength: 2,
    },
    description: { type: String, default: '' },
    isActive: { type: Boolean, default: true },
    displayOrder: { type: Number, default: 0 },
  },
  { timestamps: true },
)

const ServiceCategory = mongoose.model('ServiceCategory', serviceCategorySchema)

export default ServiceCategory
