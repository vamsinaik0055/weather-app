import crypto from 'node:crypto';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import {
  AnalyticsEvent,
  ConsentRecord,
  Visitor,
  WeatherSearch,
} from '../models/index.js';
import { deleteVisitorData } from '../services/retentionService.js';

/**
 * Live MongoDB Atlas CRUD verification script.
 * Requires MONGODB_URI to be configured in backend/.env.
 */
async function runDatabaseTest() {
  const result = await connectDatabase();
  if (!result.connected) {
    console.error('Database connection failed or MONGODB_URI is not set:', result.reason);
    process.exit(1);
  }

  const testVisitorId = `test-visitor-${crypto.randomUUID()}`;
  const testSearchId = `test-search-${crypto.randomUUID()}`;

  try {
    // 1. CREATE
    const visitor = await Visitor.create({
      visitorId: testVisitorId,
      deviceCategory: 'Desktop',
      browser: 'Chrome',
      operatingSystem: 'Windows',
      screenResolution: '1920x1080',
      browserLanguage: 'en-US',
      locationPermissionStatus: 'granted',
    });

    const event = await AnalyticsEvent.create({
      visitorId: testVisitorId,
      eventType: 'visit',
      metadata: { unit: 'C' },
    });

    const consent = await ConsentRecord.create({
      visitorId: testVisitorId,
      consentStatus: 'granted',
      policyVersion: '1.0',
    });

    const search = await WeatherSearch.create({
      searchId: testSearchId,
      city: 'Hyderabad',
      country: 'India',
    });

    // 2. READ
    const foundVisitor = await Visitor.findOne({ visitorId: testVisitorId });
    if (!foundVisitor) throw new Error('Failed to read created Visitor record.');

    // 3. UPDATE
    foundVisitor.browser = 'Edge';
    await foundVisitor.save();
    const updatedVisitor = await Visitor.findOne({ visitorId: testVisitorId });
    if (updatedVisitor?.browser !== 'Edge') throw new Error('Failed to update Visitor record.');

    // 4. DELETE (cleanup all test documents)
    const cleanup = await deleteVisitorData(testVisitorId);
    await WeatherSearch.deleteOne({ searchId: testSearchId });

    console.log('MongoDB Atlas CRUD verification PASSED:', {
      createdVisitor: visitor.visitorId,
      createdEvent: event.eventType,
      createdConsent: consent.consentStatus,
      createdSearch: search.city,
      updatedBrowser: updatedVisitor.browser,
      cleanedUp: cleanup.deleted,
    });
  } finally {
    await disconnectDatabase();
  }
}

runDatabaseTest().catch((error) => {
  console.error('Database test failed:', error.message);
  process.exit(1);
});
