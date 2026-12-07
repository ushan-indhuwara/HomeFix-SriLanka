import mongoose from 'mongoose'

const auditEventSchema = new mongoose.Schema(
  {
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    action: { type: String, required: true },
    relatedEntityType: { type: String, default: '' },
    relatedEntityId: { type: mongoose.Schema.Types.ObjectId, default: null },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true },
)

auditEventSchema.index({ actor: 1 })
auditEventSchema.index({ relatedEntityType: 1, relatedEntityId: 1 })

const AuditEvent = mongoose.model('AuditEvent', auditEventSchema)

export default AuditEvent
