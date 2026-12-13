import mongoose from 'mongoose';

const visitorSchema = new mongoose.Schema(
  {
    visitorId: {
      type: String,
      required: [true, 'visitorId is required.'],
      unique: true,
      trim: true,
      maxlength: [64, 'visitorId cannot exceed 64 characters.'],
    },
    deviceCategory: {
      type: String,
      required: true,
      enum: {
        values: ['Mobile', 'Tablet', 'Desktop', 'Unknown'],
        message: 'deviceCategory must be Mobile, Tablet, Desktop, or Unknown.',
      },
      default: 'Unknown',
    },
    browser: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
      default: 'Unknown',
    },
    operatingSystem: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
      default: 'Unknown',
    },
    screenResolution: {
      type: String,
      trim: true,
      maxlength: 30,
      default: 'Not supported',
    },
    browserLanguage: {
      type: String,
      trim: true,
      maxlength: 32,
      default: 'Unknown',
    },
    locationPermissionStatus: {
      type: String,
      enum: ['granted', 'prompt', 'denied', 'unavailable', 'unsupported', 'unknown'],
      default: 'unknown',
    },
    firstVisit: {
      type: Date,
      required: true,
      default: Date.now,
      immutable: true,
    },
    lastVisit: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  {
    collection: 'Visitors',
    versionKey: false,
  }
);

visitorSchema.index({ lastVisit: -1 });
visitorSchema.index({ deviceCategory: 1, lastVisit: -1 });
visitorSchema.index({ browser: 1 });
visitorSchema.index({ operatingSystem: 1 });

const Visitor = mongoose.models.Visitor || mongoose.model('Visitor', visitorSchema);

export default Visitor;
