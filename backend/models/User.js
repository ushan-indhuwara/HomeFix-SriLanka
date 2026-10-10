import mongoose from 'mongoose'

const providerProfileSchema = new mongoose.Schema(
  {
    description: { type: String, default: '' },
    serviceCategories: [{ type: mongoose.Schema.Types.ObjectId, ref: 'ServiceCategory' }],
    serviceAreas: [{ type: String, trim: true }],
    availability: { type: String, default: 'Flexible' },
    experience: { type: Number, default: 0, min: 0 },
    indicativePrices: {
      min: { type: Number, default: 0 },
      max: { type: Number, default: 0 },
      currency: { type: String, default: 'LKR' },
    },
    portfolioImageUrls: [{ type: String }],
    verificationStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'changes_requested'],
      default: 'pending',
    },
    verificationDecisionReason: { type: String, default: '' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    verificationReviewTimestamp: { type: Date },
  },
  { _id: false },
)

const userSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email address'],
    },
    phone: { type: String, required: true, trim: true },
    passwordHash: { type: String, required: true },
    role: {
      type: String,
      enum: ['customer', 'serviceProvider', 'administrator'],
      default: 'customer',
    },
    accountStatus: {
      type: String,
      enum: ['active', 'suspended', 'deactivated'],
      default: 'active',
    },
    savedLocations: [{ type: String, trim: true }],
    providerProfile: providerProfileSchema,
  },
  { timestamps: true },
)

userSchema.set('toJSON', {
  transform: (_, ret) => {
    delete ret.passwordHash
    return ret
  },
})

userSchema.index({ email: 1 }, { unique: true })

const User = mongoose.model('User', userSchema)

export default User
