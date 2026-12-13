import mongoose from 'mongoose';

const analyticsEventSchema = new mongoose.Schema(
  {
    visitorId: {
      type: String,
      required: [true, 'visitorId is required.'],
      trim: true,
      maxlength: 64,
    },
    eventType: {
      type: String,
      required: [true, 'eventType is required.'],
      enum: {
        values: [
          'visit',
          'city_search',
          'weather_interaction',
          'location_permission',
          'forecast_interaction',
        ],
        message: 'Unsupported analytics eventType.',
      },
    },
    eventDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
    metadata: {
      city: { type: String, trim: true, maxlength: 100 },
      country: { type: String, trim: true, maxlength: 100 },
      permissionStatus: { type: String, trim: true, maxlength: 32 },
      referrer: { type: String, trim: true, maxlength: 250 },
      unit: { type: String, enum: ['C', 'F'] },
      action: { type: String, trim: true, maxlength: 60 },
    },
  },
  {
    collection: 'AnalyticsEvents',
    versionKey: false,
  }
);

analyticsEventSchema.index({ visitorId: 1, eventDate: -1 });
analyticsEventSchema.index({ eventType: 1, eventDate: -1 });
analyticsEventSchema.index({ eventDate: -1 });

const AnalyticsEvent =
  mongoose.models.AnalyticsEvent || mongoose.model('AnalyticsEvent', analyticsEventSchema);

export default AnalyticsEvent;
