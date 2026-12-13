import mongoose from 'mongoose';

const consentRecordSchema = new mongoose.Schema(
  {
    visitorId: {
      type: String,
      required: [true, 'visitorId is required.'],
      trim: true,
      maxlength: 64,
    },
    consentStatus: {
      type: String,
      required: [true, 'consentStatus is required.'],
      enum: {
        values: ['granted', 'declined', 'withdrawn'],
        message: 'consentStatus must be granted, declined, or withdrawn.',
      },
    },
    policyVersion: {
      type: String,
      required: true,
      trim: true,
      maxlength: 20,
      default: '1.0',
    },
    consentDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
    withdrawalDate: {
      type: Date,
      default: null,
    },
  },
  {
    collection: 'ConsentRecords',
    versionKey: false,
  }
);

consentRecordSchema.index({ visitorId: 1, consentDate: -1 });
consentRecordSchema.index({ consentStatus: 1 });

const ConsentRecord =
  mongoose.models.ConsentRecord || mongoose.model('ConsentRecord', consentRecordSchema);

export default ConsentRecord;
