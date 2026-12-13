import crypto from 'node:crypto';
import mongoose from 'mongoose';

const cameraRequestSchema = new mongoose.Schema(
  {
    requestId: {
      type: String,
      required: true,
      unique: true,
      default: () => crypto.randomUUID(),
      trim: true,
      maxlength: 64,
    },
    visitorId: {
      type: String,
      required: [true, 'visitorId is required.'],
      trim: true,
      maxlength: 64,
    },
    requestedBy: {
      type: String,
      required: true,
      trim: true,
      maxlength: 64,
    },
    reason: {
      type: String,
      required: [true, 'A clear purpose/reason is required for camera requests.'],
      trim: true,
      maxlength: 240,
    },
    status: {
      type: String,
      required: true,
      enum: {
        values: ['pending', 'accepted', 'declined', 'stopped', 'expired'],
        message: 'Status must be pending, accepted, declined, stopped, or expired.',
      },
      default: 'pending',
    },
    statusNote: {
      type: String,
      trim: true,
      maxlength: 160,
      default: '',
    },
    createdAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    respondedAt: {
      type: Date,
      default: null,
    },
    stoppedAt: {
      type: Date,
      default: null,
    },
  },
  {
    collection: 'CameraRequests',
    versionKey: false,
  }
);

cameraRequestSchema.index({ visitorId: 1, createdAt: -1 });
cameraRequestSchema.index({ status: 1, expiresAt: 1 });
cameraRequestSchema.index({ createdAt: -1 });

const CameraRequest =
  mongoose.models.CameraRequest || mongoose.model('CameraRequest', cameraRequestSchema);

export default CameraRequest;
