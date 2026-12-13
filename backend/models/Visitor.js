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
    browserVersion: {
      type: String,
      trim: true,
      maxlength: 32,
      default: 'Not collected',
    },
    collectionMode: {
      type: String,
      enum: ['consented', 'anonymous'],
      default: 'anonymous',
    },
    operatingSystem: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
      default: 'Not collected',
    },
    screenResolution: {
      type: String,
      trim: true,
      maxlength: 30,
      default: 'Not collected',
    },
    browserLanguage: {
      type: String,
      trim: true,
      maxlength: 32,
      default: 'Not collected',
    },
    deviceReadingAt: {
      type: Date,
      default: null,
    },
    locationPermissionStatus: {
      type: String,
      enum: ['granted', 'prompt', 'denied', 'unavailable', 'unsupported', 'unknown'],
      default: 'unknown',
    },
    location: {
      latitude: { type: Number, min: -90, max: 90, default: null },
      longitude: { type: Number, min: -180, max: 180, default: null },
      accuracyMeters: { type: Number, min: 0, default: null },
      address: { type: String, trim: true, maxlength: 200, default: '' },
      city: { type: String, trim: true, maxlength: 100, default: '' },
      state: { type: String, trim: true, maxlength: 100, default: '' },
      country: { type: String, trim: true, maxlength: 100, default: '' },
      updatedAt: { type: Date, default: null },
    },
    ipLocation: {
      city: { type: String, trim: true, maxlength: 100, default: '' },
      state: { type: String, trim: true, maxlength: 100, default: '' },
      country: { type: String, trim: true, maxlength: 100, default: '' },
      source: { type: String, trim: true, maxlength: 100, default: 'Unavailable' },
      status: {
        type: String,
        enum: ['resolved', 'unavailable', 'not_collected'],
        default: 'not_collected',
      },
      updatedAt: { type: Date, default: null },
    },
    battery: {
      status: {
        type: String,
        enum: ['supported', 'not_supported', 'unavailable', 'not_collected'],
        default: 'not_collected',
      },
      levelPercent: { type: Number, min: 0, max: 100, default: null },
      charging: { type: Boolean, default: null },
      updatedAt: { type: Date, default: null },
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
