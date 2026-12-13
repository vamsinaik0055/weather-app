import crypto from 'node:crypto';
import mongoose from 'mongoose';

const weatherSearchSchema = new mongoose.Schema(
  {
    searchId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      default: () => crypto.randomUUID(),
    },
    city: {
      type: String,
      required: [true, 'City is required.'],
      trim: true,
      maxlength: [100, 'City name cannot exceed 100 characters.'],
    },
    country: {
      type: String,
      trim: true,
      maxlength: [100, 'Country name cannot exceed 100 characters.'],
      default: '',
    },
    searchDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  {
    collection: 'WeatherSearches',
    versionKey: false,
  }
);

weatherSearchSchema.index({ searchDate: -1 });
weatherSearchSchema.index({ city: 1, searchDate: -1 });

const WeatherSearch =
  mongoose.models.WeatherSearch || mongoose.model('WeatherSearch', weatherSearchSchema);

export default WeatherSearch;
