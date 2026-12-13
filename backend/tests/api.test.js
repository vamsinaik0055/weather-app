import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import app, { createApp } from '../server.js';
import { env } from '../config/env.js';
import {
  AdminUser,
  AnalyticsEvent,
  CameraRequest,
  ConsentRecord,
  Visitor,
  WeatherSearch,
} from '../models/index.js';
import { loginAdmin, logoutAdmin } from '../controllers/authController.js';
import { requireAdminAuth } from '../middleware/authMiddleware.js';
import { recordAnalyticsEvent, recordTelemetryUpdate } from '../controllers/analyticsController.js';
import {
  clearIpGeoCache,
  extractClientIp,
  isPrivateOrLocalIp,
  resolveIpLocation,
} from '../services/ipGeolocationService.js';
import { saveConsentDecision } from '../controllers/consentController.js';
import { recordWeatherSearch } from '../controllers/searchController.js';
import { getAdminDashboardStats } from '../controllers/adminController.js';
import {
  adminStopCameraRequest,
  createCameraRequest,
  getVisitorActiveCameraRequest,
  listCameraRequests,
  respondToCameraRequest,
} from '../controllers/cameraController.js';
import {
  buildVisitorFilterQuery,
  exportVisitorsCsv,
  getVisitorDetails,
  listVisitors,
  removeVisitorRecord,
  runRetentionCleanup,
} from '../controllers/visitorController.js';

let server;
let baseUrl;

before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

function createMockRes() {
  return {
    code: 0,
    headers: {},
    body: null,
    cookies: {},
    cleared: [],
    status(c) {
      this.code = c;
      return this;
    },
    setHeader(k, v) {
      this.headers[k] = v;
    },
    json(b) {
      this.body = b;
      return this;
    },
    send(b) {
      this.body = b;
      return this;
    },
    cookie(k, v, o) {
      this.cookies[k] = { v, o };
    },
    clearCookie(k) {
      this.cleared.push(k);
    },
  };
}

describe('Backend HTTP, Security, CORS, Validation & Auth Protection', () => {
  it('GET /api/health returns 200 with security headers and bypasses rate limiter', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    const json = await res.json();
    assert.equal(res.status, 200);
    assert.equal(json.status, 'ok');
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('ratelimit'), null);

    // Confirm other API endpoints still enforce and advertise rate-limit headers
    const limitedRes = await fetch(`${baseUrl}/api/auth/me`);
    assert.equal(limitedRes.status, 401);
    assert.ok(limitedRes.headers.get('ratelimit'));
  });

  it('allows configured CORS origin and blocks unknown origin', async () => {
    const allowed = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: 'http://localhost:5173' },
    });
    assert.equal(allowed.status, 200);
    assert.equal(allowed.headers.get('access-control-allow-origin'), 'http://localhost:5173');

    const origOrigins = env.corsOrigins;
    try {
      env.corsOrigins = [
        'https://weather-app-three-phi-74.vercel.app',
        'https://skyweather-naik.vercel.app',
        'https://weathernaik.vercel.app',
      ];
      const publicOriginRes = await fetch(`${baseUrl}/api/health`, {
        headers: { Origin: 'https://skyweather-naik.vercel.app' },
      });
      assert.equal(publicOriginRes.status, 200);
      assert.equal(
        publicOriginRes.headers.get('access-control-allow-origin'),
        'https://skyweather-naik.vercel.app'
      );
      assert.equal(publicOriginRes.headers.get('access-control-allow-credentials'), 'true');

      const adminOriginRes = await fetch(`${baseUrl}/api/health`, {
        headers: { Origin: 'https://weathernaik.vercel.app' },
      });
      assert.equal(adminOriginRes.status, 200);
      assert.equal(
        adminOriginRes.headers.get('access-control-allow-origin'),
        'https://weathernaik.vercel.app'
      );
      assert.equal(adminOriginRes.headers.get('access-control-allow-credentials'), 'true');
    } finally {
      env.corsOrigins = origOrigins;
    }

    const blocked = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: 'https://unauthorized.example.com' },
    });
    assert.equal(blocked.status, 403);
  });

  it('rejects invalid request payloads and malformed JSON with 400', async () => {
    const badConsent = await fetch(`${baseUrl}/api/consent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ visitorId: 'v1', consentStatus: 'invalid' }),
    });
    assert.equal(badConsent.status, 400);

    const badJson = await fetch(`${baseUrl}/api/consent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{invalid-json',
    });
    assert.equal(badJson.status, 400);
  });

  it('protects all admin, visitor, and analytics read endpoints with 401', async () => {
    const endpoints = [
      { method: 'GET', path: '/api/auth/me' },
      { method: 'GET', path: '/api/admin/stats' },
      { method: 'GET', path: '/api/admin/export/csv' },
      { method: 'GET', path: '/api/visitors' },
      { method: 'GET', path: '/api/analytics/events' },
      { method: 'GET', path: '/api/weather-searches' },
      { method: 'GET', path: '/api/camera-requests' },
      { method: 'POST', path: '/api/camera-requests' },
      { method: 'POST', path: '/api/camera-requests/req-1/stop' },
    ];
    for (const { method, path } of endpoints) {
      const res = await fetch(`${baseUrl}${path}`, { method });
      assert.equal(res.status, 401, `${method} ${path} should reject unauthenticated requests`);
    }
  });

  it('enforces login rate limiting after repeated requests', async () => {
    let lastStatus = 0;
    for (let i = 0; i < 11; i += 1) {
      const res = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
      lastStatus = res.status;
    }
    assert.equal(lastStatus, 429);
  });

  it('keeps GET /api/health returning 200 even after general API rate limit reaches 429', async () => {
    const isolatedServer = http.createServer(createApp());
    await new Promise((resolve) => isolatedServer.listen(0, '127.0.0.1', resolve));
    const isolatedBase = `http://127.0.0.1:${isolatedServer.address().port}`;

    try {
      let lastApiStatus = 0;
      for (let i = 0; i < 201; i += 1) {
        const res = await fetch(`${isolatedBase}/api/unknown`);
        lastApiStatus = res.status;
      }
      assert.equal(lastApiStatus, 429);

      const healthRes = await fetch(`${isolatedBase}/api/health`);
      const healthJson = await healthRes.json();
      assert.equal(healthRes.status, 200);
      assert.equal(healthJson.status, 'ok');
    } finally {
      await new Promise((resolve) => isolatedServer.close(resolve));
    }
  });
});

describe('Admin Auth, Consent Gate, Dashboard Stats & Visitor Management', () => {
  it('verifies bcrypt login, HTTP-only cookie, expired JWT rejection, and logout', async () => {
    const hash = await bcrypt.hash('StrongPass#2026', 10);
    const mockAdmin = {
      _id: '507f1f77bcf86cd799439011',
      username: 'owner',
      email: 'owner@weather.app',
      passwordHash: hash,
      lastLogin: null,
      async save() {
        return this;
      },
    };

    const origFindOne = AdminUser.findOne;
    AdminUser.findOne = () => ({ select: async () => mockAdmin });

    try {
      const rBad = createMockRes();
      await loginAdmin({ body: { identifier: 'owner', password: 'wrong' } }, rBad, () => {});
      assert.equal(rBad.code, 401);

      const rOk = createMockRes();
      await loginAdmin(
        { body: { identifier: 'owner', password: 'StrongPass#2026' } },
        rOk,
        () => {}
      );
      assert.equal(rOk.code, 200);
      assert.equal(rOk.cookies[env.cookieName]?.o?.httpOnly, true);
      assert.equal(rOk.body.admin.passwordHash, undefined);

      const expiredTok = jwt.sign({ sub: mockAdmin._id, role: 'admin' }, env.jwtSecret, {
        expiresIn: -5,
      });
      const rExp = createMockRes();
      await requireAdminAuth(
        { cookies: { [env.cookieName]: expiredTok }, headers: {} },
        rExp,
        () => {}
      );
      assert.equal(rExp.code, 401);
      assert.equal(rExp.body.code, 'SESSION_EXPIRED');

      const rOut = createMockRes();
      logoutAdmin({}, rOut);
      assert.equal(rOut.code, 200);
      assert.ok(rOut.cleared.includes(env.cookieName));
    } finally {
      AdminUser.findOne = origFindOne;
    }
  });

  it('rejects analytics events without consent and strips disallowed fields when consented', async () => {
    const origFindOne = ConsentRecord.findOne;
    const origUpsert = Visitor.findOneAndUpdate;
    const origCreate = AnalyticsEvent.create;

    try {
      ConsentRecord.findOne = () => ({
        sort: () => ({ select: () => ({ lean: async () => ({ consentStatus: 'withdrawn' }) }) }),
      });
      const rDenied = createMockRes();
      await recordAnalyticsEvent({ body: { visitorId: 'v1', eventType: 'visit' } }, rDenied, () => {});
      assert.equal(rDenied.code, 403);

      ConsentRecord.findOne = () => ({
        sort: () => ({ select: () => ({ lean: async () => ({ consentStatus: 'granted' }) }) }),
      });
      let savedMeta = null;
      let savedDeviceUpdate = null;
      Visitor.findOneAndUpdate = async (_q, update) => {
        savedDeviceUpdate = update.$set;
        return update;
      };
      AnalyticsEvent.create = async (doc) => {
        savedMeta = doc.metadata;
        return { _id: 'e1', ...doc };
      };

      const rAllowed = createMockRes();
      await recordAnalyticsEvent(
        {
          body: {
            visitorId: 'v1',
            eventType: 'city_search',
            deviceInfo: {
              deviceCategory: 'Desktop',
              browser: 'Chrome',
              locationPermissionStatus: 'checking',
            },
            metadata: { city: 'Hyderabad', country: 'India', latitude: 17.38, password: 'bad' },
          },
        },
        rAllowed,
        () => {}
      );
      assert.equal(rAllowed.code, 201);
      assert.equal(savedDeviceUpdate.locationPermissionStatus, 'unknown');
      assert.deepEqual(savedMeta, { city: 'Hyderabad', country: 'India' });

      // Verify normalized Visitor document passes Mongoose schema validation
      const vDoc = new Visitor({ visitorId: 'v1', ...savedDeviceUpdate });
      assert.equal(vDoc.validateSync(), undefined);
    } finally {
      ConsentRecord.findOne = origFindOne;
      Visitor.findOneAndUpdate = origUpsert;
      AnalyticsEvent.create = origCreate;
    }
  });

  it('gates weather search logging behind analytics consent', async () => {
    const origFindOne = ConsentRecord.findOne;
    const origCreateSearch = WeatherSearch.create;

    try {
      ConsentRecord.findOne = () => ({
        sort: () => ({ select: () => ({ lean: async () => null }) }),
      });
      const rBlocked = createMockRes();
      await recordWeatherSearch(
        { body: { visitorId: 'v1', city: 'Chennai', country: 'India' } },
        rBlocked,
        () => {}
      );
      assert.equal(rBlocked.code, 403);

      ConsentRecord.findOne = () => ({
        sort: () => ({ select: () => ({ lean: async () => ({ consentStatus: 'granted' }) }) }),
      });
      WeatherSearch.create = async (doc) => ({ searchId: 's-1', ...doc });
      const rSaved = createMockRes();
      await recordWeatherSearch(
        { body: { visitorId: 'v1', city: 'Chennai', country: 'India' } },
        rSaved,
        () => {}
      );
      assert.equal(rSaved.code, 201);
      assert.equal(rSaved.body.search.city, 'Chennai');
    } finally {
      ConsentRecord.findOne = origFindOne;
      WeatherSearch.create = origCreateSearch;
    }
  });

  it('stores location only when permission is granted and validates battery states', async () => {
    const origFindOne = ConsentRecord.findOne;
    const origUpsert = Visitor.findOneAndUpdate;
    const origCreate = AnalyticsEvent.create;
    const origFindV = Visitor.find;

    try {
      ConsentRecord.findOne = () => ({
        sort: () => ({ select: () => ({ lean: async () => ({ consentStatus: 'granted' }) }) }),
      });

      const updates = [];
      Visitor.findOneAndUpdate = async (_query, update) => {
        updates.push(update.$set);
        return { visitorId: 'v-loc-1', ...update.$set };
      };
      AnalyticsEvent.create = async (doc) => ({ _id: 'evt-loc-1', ...doc });

      const sampleLoc = {
        latitude: 17.385044,
        longitude: 78.486671,
        address: 'Banjara Hills, Hyderabad, Telangana, India',
        city: 'Hyderabad',
        state: 'Telangana',
        country: 'India',
      };

      // Case 1: Granted location + supported battery -> both stored & schema-valid
      const rGranted = createMockRes();
      await recordAnalyticsEvent(
        {
          body: {
            visitorId: 'v-loc-1',
            eventType: 'location_permission',
            deviceInfo: {
              deviceCategory: 'Mobile',
              browser: 'Chrome',
              operatingSystem: 'Android',
              locationPermissionStatus: 'granted',
              location: sampleLoc,
              battery: {
                status: 'supported',
                levelPercent: 84,
                charging: true,
                updatedAt: '2026-12-13T10:00:00.000Z',
              },
            },
          },
        },
        rGranted,
        () => {}
      );
      assert.equal(rGranted.code, 201);
      assert.equal(updates[0].locationPermissionStatus, 'granted');
      assert.equal(updates[0].location.latitude, 17.38504);
      assert.equal(updates[0].location.longitude, 78.48667);
      assert.equal(updates[0].location.city, 'Hyderabad');
      assert.equal(updates[0].location.state, 'Telangana');
      assert.equal(updates[0].location.country, 'India');
      assert.equal(updates[0].battery.status, 'supported');
      assert.equal(updates[0].battery.levelPercent, 84);
      assert.equal(updates[0].battery.charging, true);
      assert.equal(new Visitor({ visitorId: 'v-loc-1', ...updates[0] }).validateSync(), undefined);

      // Case 2: Denied location + not_supported battery -> coordinates stripped, battery marked not_supported
      const rDenied = createMockRes();
      await recordAnalyticsEvent(
        {
          body: {
            visitorId: 'v-loc-2',
            eventType: 'location_permission',
            deviceInfo: {
              deviceCategory: 'Desktop',
              browser: 'Firefox',
              operatingSystem: 'Windows',
              locationPermissionStatus: 'denied',
              location: sampleLoc,
              battery: { status: 'not_supported' },
            },
          },
        },
        rDenied,
        () => {}
      );
      assert.equal(rDenied.code, 201);
      assert.equal(updates[1].locationPermissionStatus, 'denied');
      assert.equal(updates[1].location, undefined);
      assert.equal(updates[1].battery.status, 'not_supported');
      assert.equal(updates[1].battery.levelPercent, null);
      assert.equal(updates[1].battery.charging, null);
      assert.equal(new Visitor({ visitorId: 'v-loc-2', ...updates[1] }).validateSync(), undefined);

      // Case 3: Unavailable location -> coordinates stripped
      const rUnavail = createMockRes();
      await recordAnalyticsEvent(
        {
          body: {
            visitorId: 'v-loc-3',
            eventType: 'location_permission',
            deviceInfo: {
              locationPermissionStatus: 'unavailable',
              location: sampleLoc,
              battery: { status: 'unavailable' },
            },
          },
        },
        rUnavail,
        () => {}
      );
      assert.equal(rUnavail.code, 201);
      assert.equal(updates[2].location, undefined);
      assert.equal(updates[2].battery.status, 'unavailable');

      // Verify CSV export includes Location and Battery columns
      Visitor.find = () => ({
        sort: () => ({
          limit: () => ({
            select: () => ({
              lean: async () => [
                {
                  visitorId: 'v-loc-1',
                  deviceCategory: 'Mobile',
                  browser: 'Chrome',
                  operatingSystem: 'Android',
                  screenResolution: '390x844',
                  locationPermissionStatus: 'granted',
                  location: sampleLoc,
                  battery: { status: 'supported', levelPercent: 84, charging: true },
                  firstVisit: new Date('2026-12-13T09:00:00.000Z'),
                  lastVisit: new Date('2026-12-13T10:00:00.000Z'),
                },
                {
                  visitorId: 'v-loc-2',
                  deviceCategory: 'Desktop',
                  browser: 'Firefox',
                  operatingSystem: 'Windows',
                  screenResolution: '1920x1080',
                  locationPermissionStatus: 'denied',
                  battery: { status: 'not_supported', levelPercent: null, charging: null },
                  firstVisit: new Date('2026-12-13T09:00:00.000Z'),
                  lastVisit: new Date('2026-12-13T10:00:00.000Z'),
                },
              ],
            }),
          }),
        }),
      });
      const rCsv = createMockRes();
      await exportVisitorsCsv({ query: {} }, rCsv, () => {});
      assert.equal(rCsv.code, 200);
      assert.ok(rCsv.body.includes('Location'));
      assert.ok(rCsv.body.includes('Battery'));
      assert.ok(rCsv.body.includes('Hyderabad'));
      assert.ok(rCsv.body.includes('84%'));
      assert.ok(rCsv.body.includes('Not supported'));
    } finally {
      ConsentRecord.findOne = origFindOne;
      Visitor.findOneAndUpdate = origUpsert;
      AnalyticsEvent.create = origCreate;
      Visitor.find = origFindV;
    }
  });

  it('supports minimal anonymous mode when allowed while blocking GPS/battery, opt-outs, and DNT/GPC', async () => {
    const origFindOne = ConsentRecord.findOne;
    const origUpsert = Visitor.findOneAndUpdate;
    const origCreate = AnalyticsEvent.create;
    const origCreateSearch = WeatherSearch.create;
    const origAllowAnon = env.allowAnonymousAnalytics;

    try {
      env.allowAnonymousAnalytics = true;
      ConsentRecord.findOne = () => ({
        sort: () => ({ select: () => ({ lean: async () => null }) }),
      });

      let savedAnonUpdate = null;
      let savedAnonMeta = null;
      Visitor.findOneAndUpdate = async (_query, update) => {
        savedAnonUpdate = update.$set;
        return { visitorId: 'v-anon-1', ...update.$set };
      };
      AnalyticsEvent.create = async (doc) => {
        savedAnonMeta = doc.metadata;
        return { _id: 'evt-anon', ...doc };
      };

      // Anonymous mode strips GPS location, battery, screen, OS, language, referrer, and location city
      const rAnon = createMockRes();
      await recordAnalyticsEvent(
        {
          headers: {},
          body: {
            visitorId: 'v-anon-1',
            eventType: 'location_permission',
            analyticsScope: 'anonymous',
            deviceInfo: {
              deviceCategory: 'Mobile',
              browser: 'Chrome',
              browserVersion: '131.0.0.0',
              operatingSystem: 'Android',
              screenResolution: '393x873',
              browserLanguage: 'en-US',
              deviceReadingAt: '2026-12-13T10:00:00.000Z',
              locationPermissionStatus: 'granted',
              location: {
                latitude: 17.385,
                longitude: 78.486,
                address: 'Hyderabad',
                city: 'Hyderabad',
                state: 'Telangana',
                country: 'India',
              },
              battery: { status: 'supported', levelPercent: 85, charging: true },
            },
            metadata: {
              permissionStatus: 'granted',
              city: 'Hyderabad',
              country: 'India',
              referrer: 'https://google.com',
            },
          },
        },
        rAnon,
        () => {}
      );
      assert.equal(rAnon.code, 201);
      assert.equal(rAnon.body.analyticsMode, 'anonymous');
      assert.equal(savedAnonUpdate.collectionMode, 'anonymous');
      assert.equal(savedAnonUpdate.deviceCategory, 'Mobile');
      assert.equal(savedAnonUpdate.browser, 'Chrome');
      assert.equal(savedAnonUpdate.browserVersion, undefined);
      assert.equal(savedAnonUpdate.deviceReadingAt, undefined);
      assert.equal(savedAnonUpdate.locationPermissionStatus, 'granted');
      assert.equal(savedAnonUpdate.location, undefined);
      assert.equal(savedAnonUpdate.battery, undefined);
      assert.equal(savedAnonUpdate.operatingSystem, undefined);
      assert.equal(savedAnonUpdate.screenResolution, undefined);
      assert.equal(savedAnonUpdate.browserLanguage, undefined);
      assert.deepEqual(savedAnonMeta, { permissionStatus: 'granted' });

      // Consented visitor saves browserVersion, deviceReadingAt, OS, screen, language, battery & location
      ConsentRecord.findOne = () => ({
        sort: () => ({ select: () => ({ lean: async () => ({ consentStatus: 'granted' }) }) }),
      });
      let savedConsented = null;
      Visitor.findOneAndUpdate = async (_query, update) => {
        savedConsented = update.$set;
        return { visitorId: 'v-consented-1', ...update.$set };
      };
      const rFull = createMockRes();
      await recordAnalyticsEvent(
        {
          headers: {},
          body: {
            visitorId: 'v-consented-1',
            eventType: 'visit',
            analyticsScope: 'consented',
            deviceInfo: {
              deviceCategory: 'Mobile',
              browser: 'Chrome',
              browserVersion: '131.0.0.0',
              operatingSystem: 'Android',
              screenResolution: '393x873',
              browserLanguage: 'en-US',
              deviceReadingAt: '2026-12-13T10:00:00.000Z',
              locationPermissionStatus: 'granted',
              location: {
                latitude: 17.385,
                longitude: 78.486,
                address: 'Hyderabad, Telangana, India',
                city: 'Hyderabad',
                state: 'Telangana',
                country: 'India',
              },
              battery: {
                status: 'supported',
                levelPercent: 85,
                charging: true,
                updatedAt: '2026-12-13T10:00:00.000Z',
              },
            },
          },
        },
        rFull,
        () => {}
      );
      assert.equal(rFull.code, 201);
      assert.equal(savedConsented.collectionMode, 'consented');
      assert.equal(savedConsented.browserVersion, '131.0.0.0');
      assert.equal(savedConsented.operatingSystem, 'Android');
      assert.equal(savedConsented.screenResolution, '393x873');
      assert.equal(savedConsented.browserLanguage, 'en-US');
      assert.ok(savedConsented.deviceReadingAt instanceof Date);
      assert.equal(savedConsented.battery.levelPercent, 85);
      assert.equal(savedConsented.location.city, 'Hyderabad');
      assert.equal(new Visitor({ visitorId: 'v-consented-1', ...savedConsented }).validateSync(), undefined);
      ConsentRecord.findOne = () => ({
        sort: () => ({ select: () => ({ lean: async () => null }) }),
      });

      // Anonymous weather search allowed when policy permits
      WeatherSearch.create = async (doc) => ({ searchId: 's-anon', ...doc });
      const rSearchAnon = createMockRes();
      await recordWeatherSearch(
        { headers: {}, body: { visitorId: 'v-anon-1', city: 'Hyderabad', country: 'India', analyticsScope: 'anonymous' } },
        rSearchAnon,
        () => {}
      );
      assert.equal(rSearchAnon.code, 201);

      // Blocked with 403 when DNT or Sec-GPC privacy signal is set
      const rDnt = createMockRes();
      await recordAnalyticsEvent(
        { headers: { dnt: '1' }, body: { visitorId: 'v-anon-1', eventType: 'visit', analyticsScope: 'anonymous' } },
        rDnt,
        () => {}
      );
      assert.equal(rDnt.code, 403);

      const rGpc = createMockRes();
      await recordWeatherSearch(
        { headers: { 'sec-gpc': '1' }, body: { visitorId: 'v-anon-1', city: 'Hyderabad', analyticsScope: 'anonymous' } },
        rGpc,
        () => {}
      );
      assert.equal(rGpc.code, 403);

      // Blocked with 403 when visitor opted out ('declined' or 'withdrawn')
      ConsentRecord.findOne = () => ({
        sort: () => ({ select: () => ({ lean: async () => ({ consentStatus: 'declined' }) }) }),
      });
      const rOptOut = createMockRes();
      await recordAnalyticsEvent(
        { headers: {}, body: { visitorId: 'v-anon-1', eventType: 'visit', analyticsScope: 'anonymous' } },
        rOptOut,
        () => {}
      );
      assert.equal(rOptOut.code, 403);

      // Blocked with 403 when ALLOW_ANONYMOUS_ANALYTICS=false (strict prior-consent mode)
      ConsentRecord.findOne = () => ({
        sort: () => ({ select: () => ({ lean: async () => null }) }),
      });
      env.allowAnonymousAnalytics = false;
      const rStrict = createMockRes();
      await recordAnalyticsEvent(
        { headers: {}, body: { visitorId: 'v-anon-1', eventType: 'visit', analyticsScope: 'anonymous' } },
        rStrict,
        () => {}
      );
      assert.equal(rStrict.code, 403);
    } finally {
      ConsentRecord.findOne = origFindOne;
      Visitor.findOneAndUpdate = origUpsert;
      AnalyticsEvent.create = origCreate;
      WeatherSearch.create = origCreateSearch;
      env.allowAnonymousAnalytics = origAllowAnon;
    }
  });

  it('computes dashboard stats, visitor filters, CSV export, deletion, and retention', async () => {
    const filter = buildVisitorFilterQuery({
      search: 'v-1',
      deviceCategory: 'Mobile',
      browser: 'Chrome',
    });
    assert.equal(filter.deviceCategory, 'Mobile');
    assert.equal(filter.browser, 'Chrome');
    assert.ok(filter.visitorId.$regex);

    const origCountV = Visitor.countDocuments;
    const origAggV = Visitor.aggregate;
    const origFindV = Visitor.find;
    const origDistinctV = Visitor.distinct;
    const origDelV = Visitor.deleteMany;
    const origCountW = WeatherSearch.countDocuments;
    const origAggW = WeatherSearch.aggregate;
    const origDelW = WeatherSearch.deleteMany;
    const origDistC = ConsentRecord.distinct;
    const origDelC = ConsentRecord.deleteMany;
    const origDelE = AnalyticsEvent.deleteMany;
    const origDelCam = CameraRequest.deleteMany;

    try {
      let cIdx = 0;
      Visitor.countDocuments = async () => [5, 2, 4, 5, 2, 2, 1][cIdx++] ?? 5;
      WeatherSearch.countDocuments = async () => 8;
      ConsentRecord.distinct = async () => ['v1'];
      let aIdx = 0;
      Visitor.aggregate = async () => [[], [], [], [], [], []][aIdx++];
      WeatherSearch.aggregate = async () => [{ city: 'Tokyo, Japan', searches: 4 }];
      Visitor.distinct = async () => ['Chrome'];
      Visitor.find = () => ({
        sort: () => ({
          skip: () => ({
            limit: () => ({
              select: () => ({
                lean: async () => [
                  {
                    visitorId: 'v-1',
                    deviceCategory: 'Mobile',
                    browser: 'Chrome',
                    operatingSystem: 'Android',
                    screenResolution: '390x844',
                    locationPermissionStatus: 'granted',
                    lastVisit: new Date(),
                  },
                ],
              }),
            }),
          }),
          limit: () => ({
            select: () => ({
              lean: async () => [
                {
                  visitorId: '=CMD()',
                  deviceCategory: 'Desktop',
                  browser: 'Chrome',
                  operatingSystem: 'Windows',
                  screenResolution: '1920x1080',
                  locationPermissionStatus: 'denied',
                  firstVisit: new Date(),
                  lastVisit: new Date(),
                },
              ],
            }),
          }),
        }),
      });

      const rStats = createMockRes();
      await getAdminDashboardStats({ query: { range: '30d' } }, rStats, () => {});
      assert.equal(rStats.code, 200);
      assert.equal(rStats.body.summary.totalVisitors, 5);
      assert.equal(rStats.body.summary.totalWeatherSearches, 8);

      const rList = createMockRes();
      await listVisitors({ query: { page: '1', limit: '10' } }, rList, () => {});
      assert.equal(rList.code, 200);
      assert.equal(rList.body.visitors.length, 1);

      const rCsv = createMockRes();
      await exportVisitorsCsv({ query: {} }, rCsv, () => {});
      assert.equal(rCsv.code, 200);
      assert.ok(rCsv.body.includes("'=CMD()"));

      Visitor.deleteMany = async () => ({ deletedCount: 1 });
      AnalyticsEvent.deleteMany = async () => ({ deletedCount: 3 });
      ConsentRecord.deleteMany = async () => ({ deletedCount: 1 });
      WeatherSearch.deleteMany = async () => ({ deletedCount: 2 });
      CameraRequest.deleteMany = async () => ({ deletedCount: 0 });

      const rDel = createMockRes();
      await removeVisitorRecord({ params: { visitorId: 'v-1' } }, rDel, () => {});
      assert.equal(rDel.code, 200);
      assert.equal(rDel.body.deleted.visitors, 1);

      const rRet = createMockRes();
      await runRetentionCleanup({ body: { retentionDays: 90 } }, rRet, () => {});
      assert.equal(rRet.code, 200);
      assert.equal(rRet.body.retentionDays, 90);
    } finally {
      Visitor.countDocuments = origCountV;
      Visitor.aggregate = origAggV;
      Visitor.find = origFindV;
      Visitor.distinct = origDistinctV;
      Visitor.deleteMany = origDelV;
      WeatherSearch.countDocuments = origCountW;
      WeatherSearch.aggregate = origAggW;
      WeatherSearch.deleteMany = origDelW;
      ConsentRecord.distinct = origDistC;
      ConsentRecord.deleteMany = origDelC;
      AnalyticsEvent.deleteMany = origDelE;
      CameraRequest.deleteMany = origDelCam;
    }
  });

  it('deduplicates unchanged consent records, records transitions, and returns full visitor details', async () => {
    const origFindOneC = ConsentRecord.findOne;
    const origCreateC = ConsentRecord.create;
    const origFindOneV = Visitor.findOne;
    const origFindE = AnalyticsEvent.find;
    const origFindC = ConsentRecord.find;

    try {
      let currentLatest = null;
      let createCount = 0;

      ConsentRecord.findOne = () => ({
        sort: () => ({
          lean: async () => currentLatest,
        }),
      });
      ConsentRecord.create = async (doc) => {
        createCount += 1;
        currentLatest = doc;
        return doc;
      };

      // First grant creates a new record (201)
      const rFirstGrant = createMockRes();
      await saveConsentDecision(
        { body: { visitorId: 'v-consent-1', consentStatus: 'granted', policyVersion: '1.0' } },
        rFirstGrant,
        () => {}
      );
      assert.equal(rFirstGrant.code, 201);
      assert.equal(rFirstGrant.body.deduplicated, false);
      assert.equal(createCount, 1);

      // Duplicate consecutive grant returns 200 without creating duplicate ConsentRecord
      const rDupGrant = createMockRes();
      await saveConsentDecision(
        { body: { visitorId: 'v-consent-1', consentStatus: 'granted', policyVersion: '1.0' } },
        rDupGrant,
        () => {}
      );
      assert.equal(rDupGrant.code, 200);
      assert.equal(rDupGrant.body.deduplicated, true);
      assert.equal(createCount, 1);

      // Transition to withdrawn creates a new ConsentRecord with withdrawalDate
      const rWithdraw = createMockRes();
      await saveConsentDecision(
        { body: { visitorId: 'v-consent-1', consentStatus: 'withdrawn', policyVersion: '1.0' } },
        rWithdraw,
        () => {}
      );
      assert.equal(rWithdraw.code, 201);
      assert.equal(rWithdraw.body.consent.consentStatus, 'withdrawn');
      assert.ok(rWithdraw.body.consent.withdrawalDate);
      assert.equal(createCount, 2);

      // Verify getVisitorDetails returns collectionMode, location, battery, consentRecords, and events
      Visitor.findOne = () => ({
        select: () => ({
          lean: async () => ({
            visitorId: 'v-consent-1',
            deviceCategory: 'Mobile',
            browser: 'Chrome',
            browserVersion: '131.0.0.0',
            operatingSystem: 'Android',
            screenResolution: '393x873',
            browserLanguage: 'en-US',
            deviceReadingAt: '2026-12-13T10:00:00.000Z',
            locationPermissionStatus: 'granted',
            location: {
              latitude: 17.385,
              longitude: 78.486,
              city: 'Hyderabad',
              state: 'Telangana',
              country: 'India',
              updatedAt: '2026-12-13T10:00:00.000Z',
            },
            battery: {
              status: 'supported',
              levelPercent: 88,
              charging: false,
              updatedAt: '2026-12-13T10:00:00.000Z',
            },
          }),
        }),
      });
      AnalyticsEvent.find = () => ({
        sort: () => ({
          limit: () => ({
            select: () => ({
              lean: async () => [{ eventType: 'location_permission', eventDate: new Date(), metadata: { permissionStatus: 'granted' } }],
            }),
          }),
        }),
      });
      ConsentRecord.find = () => ({
        sort: () => ({
          select: () => ({
            lean: async () => [{ consentStatus: 'granted', policyVersion: '1.0', consentDate: new Date() }],
          }),
        }),
      });

      const rDetails = createMockRes();
      await getVisitorDetails({ params: { visitorId: 'v-consent-1' } }, rDetails, () => {});
      assert.equal(rDetails.code, 200);
      assert.equal(rDetails.body.visitor.collectionMode, 'consented');
      assert.equal(rDetails.body.visitor.browserVersion, '131.0.0.0');
      assert.equal(rDetails.body.visitor.location.latitude, 17.385);
      assert.equal(rDetails.body.visitor.battery.levelPercent, 88);
      assert.equal(rDetails.body.visitor.ipLocation.status, 'not_collected');
      assert.equal(rDetails.body.visitor.ipLocation.source, 'Unavailable');
      assert.equal(rDetails.body.consentRecords.length, 1);
      assert.equal(rDetails.body.events.length, 1);
    } finally {
      ConsentRecord.findOne = origFindOneC;
      ConsentRecord.create = origCreateC;
      Visitor.findOne = origFindOneV;
      AnalyticsEvent.find = origFindE;
      ConsentRecord.find = origFindC;
    }
  });

  it('stores accuracyMeters and prevents stale location or battery readings from overwriting newer ones', async () => {
    const origFindOneC = ConsentRecord.findOne;
    const origFindOneV = Visitor.findOne;
    const origUpsertV = Visitor.findOneAndUpdate;
    const origCreateE = AnalyticsEvent.create;

    try {
      ConsentRecord.findOne = () => ({
        sort: () => ({ select: () => ({ lean: async () => ({ consentStatus: 'granted' }) }) }),
      });
      AnalyticsEvent.create = async (doc) => ({ _id: 'evt-fresh', ...doc });

      let existingRecord = {
        location: { updatedAt: new Date('2026-12-13T10:00:00.000Z') },
        battery: { updatedAt: new Date('2026-12-13T10:00:00.000Z') },
        deviceReadingAt: new Date('2026-12-13T10:00:00.000Z'),
      };
      Visitor.findOne = () => ({
        select: () => ({ lean: async () => existingRecord }),
      });

      const updates = [];
      Visitor.findOneAndUpdate = async (_query, update) => {
        updates.push(update.$set);
        return { visitorId: 'v-fresh', ...update.$set };
      };

      // Stale reading (09:00) must NOT overwrite existing newer reading (10:00)
      const rStale = createMockRes();
      await recordAnalyticsEvent(
        {
          body: {
            visitorId: 'v-fresh',
            eventType: 'location_permission',
            analyticsScope: 'consented',
            deviceInfo: {
              deviceReadingAt: '2026-12-13T09:00:00.000Z',
              locationPermissionStatus: 'granted',
              location: {
                latitude: 12.9716,
                longitude: 77.5946,
                accuracyMeters: 45,
                city: 'Bengaluru',
                country: 'India',
                updatedAt: '2026-12-13T09:00:00.000Z',
              },
              battery: {
                status: 'supported',
                levelPercent: 50,
                charging: false,
                updatedAt: '2026-12-13T09:00:00.000Z',
              },
            },
          },
        },
        rStale,
        () => {}
      );
      assert.equal(rStale.code, 201);
      assert.equal(updates[0].location, undefined);
      assert.equal(updates[0].battery, undefined);
      assert.equal(updates[0].deviceReadingAt, undefined);

      // Newer reading (11:00) MUST update location, accuracyMeters, battery, and deviceReadingAt
      const rNewer = createMockRes();
      await recordAnalyticsEvent(
        {
          body: {
            visitorId: 'v-fresh',
            eventType: 'location_permission',
            analyticsScope: 'consented',
            deviceInfo: {
              deviceReadingAt: '2026-12-13T11:00:00.000Z',
              locationPermissionStatus: 'granted',
              location: {
                latitude: 17.385,
                longitude: 78.486,
                accuracyMeters: 18.4,
                city: 'Hyderabad',
                state: 'Telangana',
                country: 'India',
                updatedAt: '2026-12-13T11:00:00.000Z',
              },
              battery: {
                status: 'supported',
                levelPercent: 91,
                charging: true,
                updatedAt: '2026-12-13T11:00:00.000Z',
              },
            },
          },
        },
        rNewer,
        () => {}
      );
      assert.equal(rNewer.code, 201);
      assert.equal(updates[1].location.latitude, 17.385);
      assert.equal(updates[1].location.accuracyMeters, 18);
      assert.equal(updates[1].battery.levelPercent, 91);
      assert.equal(updates[1].battery.charging, true);
    } finally {
      ConsentRecord.findOne = origFindOneC;
      Visitor.findOne = origFindOneV;
      Visitor.findOneAndUpdate = origUpsertV;
      AnalyticsEvent.create = origCreateE;
    }
  });

  it('validates camera request creation, admin listing, consent blocking, and admin termination', async () => {
    const origVisitorFindOne = Visitor.findOne;
    const origConsentFindOne = ConsentRecord.findOne;
    const origCamUpdateMany = CameraRequest.updateMany;
    const origCamFindOne = CameraRequest.findOne;
    const origCamCreate = CameraRequest.create;
    const origCamFind = CameraRequest.find;

    try {
      const storedRequests = new Map();

      CameraRequest.updateMany = async () => ({ modifiedCount: 0 });

      // 404 when visitor does not exist
      Visitor.findOne = () => ({ select: () => ({ lean: async () => null }) });
      const rMissing = createMockRes();
      await createCameraRequest(
        { body: { visitorId: 'missing-visitor', reason: 'Weather check' }, admin: { username: 'owner' } },
        rMissing,
        () => {}
      );
      assert.equal(rMissing.code, 404);

      // 403 when visitor opted out / withdrew consent
      Visitor.findOne = () => ({ select: () => ({ lean: async () => ({ visitorId: 'opted-out-v' }) }) });
      ConsentRecord.findOne = () => ({
        sort: () => ({ select: () => ({ lean: async () => ({ consentStatus: 'withdrawn' }) }) }),
      });
      const rOptedOut = createMockRes();
      await createCameraRequest(
        { body: { visitorId: 'opted-out-v', reason: 'Weather check' }, admin: { username: 'owner' } },
        rOptedOut,
        () => {}
      );
      assert.equal(rOptedOut.code, 403);

      // 201 when visitor exists and has consented / not opted out
      ConsentRecord.findOne = () => ({
        sort: () => ({ select: () => ({ lean: async () => ({ consentStatus: 'granted' }) }) }),
      });
      CameraRequest.findOne = (query) => {
        if (query && query.requestId) {
          const rec = storedRequests.get(query.requestId) || null;
          return Promise.resolve(rec);
        }
        return {
          select: () => ({
            lean: async () => {
              for (const rec of storedRequests.values()) {
                if (rec.visitorId === query.visitorId && ['pending', 'accepted'].includes(rec.status)) {
                  return { requestId: rec.requestId, status: rec.status };
                }
              }
              return null;
            },
          }),
        };
      };
      CameraRequest.create = async (doc) => {
        const record = {
          ...doc,
          requestId: 'cam-req-1',
          respondedAt: null,
          stoppedAt: null,
          async save() {
            storedRequests.set(this.requestId, this);
            return this;
          },
        };
        storedRequests.set(record.requestId, record);
        return record;
      };

      const rCreated = createMockRes();
      await createCameraRequest(
        { body: { visitorId: 'v-live-1', reason: 'Check local sky', expiresInMinutes: 5 }, admin: { username: 'owner' } },
        rCreated,
        () => {}
      );
      assert.equal(rCreated.code, 201);
      assert.equal(rCreated.body.request.status, 'pending');
      assert.equal(rCreated.body.request.requestedBy, 'owner');

      // 409 duplicate active request for same visitor
      const rDup = createMockRes();
      await createCameraRequest(
        { body: { visitorId: 'v-live-1', reason: 'Another' }, admin: { username: 'owner' } },
        rDup,
        () => {}
      );
      assert.equal(rDup.code, 409);

      // Admin list returns requests
      CameraRequest.find = () => ({
        sort: () => ({
          limit: () => ({
            select: () => ({
              lean: async () => Array.from(storedRequests.values()),
            }),
          }),
        }),
      });
      const rList = createMockRes();
      await listCameraRequests({ query: {} }, rList, () => {});
      assert.equal(rList.code, 200);
      assert.equal(rList.body.requests.length, 1);

      // Admin ends session -> stopped
      const rStop = createMockRes();
      await adminStopCameraRequest({ params: { requestId: 'cam-req-1' } }, rStop, () => {});
      assert.equal(rStop.code, 200);
      assert.equal(rStop.body.request.status, 'stopped');
      assert.ok(rStop.body.request.stoppedAt);
    } finally {
      Visitor.findOne = origVisitorFindOne;
      ConsentRecord.findOne = origConsentFindOne;
      CameraRequest.updateMany = origCamUpdateMany;
      CameraRequest.findOne = origCamFindOne;
      CameraRequest.create = origCamCreate;
      CameraRequest.find = origCamFind;
    }
  });

  it('handles visitor camera polling, accept, decline, permission_denied, unsupported, stop, mismatch, and expiry', async () => {
    const origConsentFindOne = ConsentRecord.findOne;
    const origCamUpdateMany = CameraRequest.updateMany;
    const origCamFindOne = CameraRequest.findOne;

    try {
      const store = new Map();
      const makeRecord = (overrides = {}) => {
        const rec = {
          requestId: 'req-cam-1',
          visitorId: 'visitor-cam-1',
          requestedBy: 'owner',
          reason: 'Verify sky condition',
          status: 'pending',
          statusNote: 'Waiting',
          createdAt: new Date(),
          expiresAt: new Date(Date.now() + 300_000),
          respondedAt: null,
          stoppedAt: null,
          async save() {
            store.set(this.requestId, this);
            return this;
          },
          ...overrides,
        };
        store.set(rec.requestId, rec);
        return rec;
      };

      ConsentRecord.findOne = () => ({
        sort: () => ({ select: () => ({ lean: async () => ({ consentStatus: 'granted' }) }) }),
      });
      CameraRequest.updateMany = async () => ({ modifiedCount: 0 });
      CameraRequest.findOne = (query) => {
        if (query && query.requestId) {
          return Promise.resolve(store.get(query.requestId) || null);
        }
        return {
          sort: () => ({
            select: () => ({
              lean: async () => {
                for (const rec of store.values()) {
                  if (rec.visitorId === query.visitorId && ['pending', 'accepted'].includes(rec.status)) {
                    return {
                      requestId: rec.requestId,
                      status: rec.status,
                      reason: rec.reason,
                      createdAt: rec.createdAt,
                      expiresAt: rec.expiresAt,
                    };
                  }
                }
                return null;
              },
            }),
          }),
        };
      };

      // Visitor poll strips requestedBy / admin metadata
      makeRecord();
      const rPoll = createMockRes();
      await getVisitorActiveCameraRequest({ params: { visitorId: 'visitor-cam-1' } }, rPoll, () => {});
      assert.equal(rPoll.code, 200);
      assert.equal(rPoll.body.activeRequest.requestId, 'req-cam-1');
      assert.equal(rPoll.body.activeRequest.requestedBy, undefined);

      // Mismatched visitorId returns 404
      const rWrongVisitor = createMockRes();
      await respondToCameraRequest(
        { params: { requestId: 'req-cam-1' }, body: { visitorId: 'other-visitor', action: 'accept' } },
        rWrongVisitor,
        () => {}
      );
      assert.equal(rWrongVisitor.code, 404);

      // Visitor accepts -> accepted, then visitor stops -> stopped
      const rAccept = createMockRes();
      await respondToCameraRequest(
        { params: { requestId: 'req-cam-1' }, body: { visitorId: 'visitor-cam-1', action: 'accept' } },
        rAccept,
        () => {}
      );
      assert.equal(rAccept.code, 200);
      assert.equal(rAccept.body.request.status, 'accepted');

      const rStop = createMockRes();
      await respondToCameraRequest(
        { params: { requestId: 'req-cam-1' }, body: { visitorId: 'visitor-cam-1', action: 'stop' } },
        rStop,
        () => {}
      );
      assert.equal(rStop.code, 200);
      assert.equal(rStop.body.request.status, 'stopped');

      // Visitor declines -> declined
      makeRecord({ requestId: 'req-cam-2', status: 'pending' });
      const rDecline = createMockRes();
      await respondToCameraRequest(
        { params: { requestId: 'req-cam-2' }, body: { visitorId: 'visitor-cam-1', action: 'decline' } },
        rDecline,
        () => {}
      );
      assert.equal(rDecline.code, 200);
      assert.equal(rDecline.body.request.status, 'declined');

      // Browser permission_denied -> declined
      makeRecord({ requestId: 'req-cam-3', status: 'pending' });
      const rPermDenied = createMockRes();
      await respondToCameraRequest(
        { params: { requestId: 'req-cam-3' }, body: { visitorId: 'visitor-cam-1', action: 'permission_denied' } },
        rPermDenied,
        () => {}
      );
      assert.equal(rPermDenied.code, 200);
      assert.equal(rPermDenied.body.request.status, 'declined');

      // Browser unsupported -> stopped
      makeRecord({ requestId: 'req-cam-4', status: 'pending' });
      const rUnsupported = createMockRes();
      await respondToCameraRequest(
        { params: { requestId: 'req-cam-4' }, body: { visitorId: 'visitor-cam-1', action: 'unsupported' } },
        rUnsupported,
        () => {}
      );
      assert.equal(rUnsupported.code, 200);
      assert.equal(rUnsupported.body.request.status, 'stopped');

      // Expired pending request -> 410 + expired status
      makeRecord({ requestId: 'req-cam-5', status: 'pending', expiresAt: new Date(Date.now() - 5000) });
      const rExpired = createMockRes();
      await respondToCameraRequest(
        { params: { requestId: 'req-cam-5' }, body: { visitorId: 'visitor-cam-1', action: 'accept' } },
        rExpired,
        () => {}
      );
      assert.equal(rExpired.code, 410);
      assert.equal(rExpired.body.request.status, 'expired');
    } finally {
      ConsentRecord.findOne = origConsentFindOne;
      CameraRequest.updateMany = origCamUpdateMany;
      CameraRequest.findOne = origCamFindOne;
    }
  });

  it('resolves coarse IP geolocation safely, handles fallback and private IPs, and rejects telemetry for opted-out visitors', async () => {
    clearIpGeoCache();
    assert.equal(
      extractClientIp({ headers: { 'x-forwarded-for': '127.0.0.1, ::ffff:203.0.113.10, 10.0.0.1' } }),
      '203.0.113.10'
    );
    assert.equal(isPrivateOrLocalIp('127.0.0.1'), true);
    assert.equal(isPrivateOrLocalIp('192.168.1.5'), true);
    assert.equal(isPrivateOrLocalIp('8.8.8.8'), false);

    const localRes = await resolveIpLocation({ ip: '127.0.0.1' });
    assert.equal(localRes.status, 'unavailable');

    const fallbackRes = await resolveIpLocation(
      { headers: { 'x-forwarded-for': '8.8.8.8' } },
      {
        useCache: false,
        fetchImpl: async (url) => {
          if (url.includes('ipwho.is') || url.includes('ipapi.co')) {
            return { ok: false, json: async () => ({}) };
          }
          return {
            ok: true,
            json: async () => ({ city: 'Mountain View', region: 'California', country: 'United States' }),
          };
        },
      }
    );
    assert.equal(fallbackRes.status, 'resolved');
    assert.equal(fallbackRes.city, 'Mountain View');
    assert.equal(fallbackRes.source, 'get.geojs.io');

    const origFindOneC = ConsentRecord.findOne;
    const origFindOneV = Visitor.findOne;
    const origUpsertV = Visitor.findOneAndUpdate;
    const origCreateE = AnalyticsEvent.create;

    try {
      // Withdrawn/opted-out visitor cannot send telemetry updates
      ConsentRecord.findOne = () => ({
        sort: () => ({ select: () => ({ lean: async () => ({ consentStatus: 'withdrawn' }) }) }),
      });
      const rBlocked = createMockRes();
      await recordTelemetryUpdate(
        {
          headers: {},
          ip: '127.0.0.1',
          body: { visitorId: 'v-tel-optout', analyticsScope: 'consented', deviceInfo: {} },
        },
        rBlocked,
        () => {}
      );
      assert.equal(rBlocked.code, 403);

      // Consented telemetry updates Visitor in-place without writing noisy AnalyticsEvent rows
      ConsentRecord.findOne = () => ({
        sort: () => ({ select: () => ({ lean: async () => ({ consentStatus: 'granted' }) }) }),
      });

      let eventCreateCount = 0;
      AnalyticsEvent.create = async () => {
        eventCreateCount += 1;
        return {};
      };

      const storedVisitor = {
        visitorId: 'v-tel-1',
        location: {
          latitude: 17.44,
          longitude: 78.38,
          accuracyMeters: 15,
          city: 'Hyderabad',
          state: 'Telangana',
          country: 'India',
          updatedAt: new Date(Date.now() - 30_000),
        },
        battery: {
          status: 'supported',
          levelPercent: 80,
          charging: false,
          updatedAt: new Date(Date.now() - 30_000),
        },
        ipLocation: {
          status: 'resolved',
          city: 'Hyderabad',
          state: 'Telangana',
          country: 'India',
          source: 'ipwho.is',
          updatedAt: new Date(Date.now() - 60_000),
        },
      };

      Visitor.findOne = () => ({ select: () => ({ lean: async () => storedVisitor }) });
      const updates = [];
      Visitor.findOneAndUpdate = async (_q, update) => {
        updates.push(update.$set);
        return { visitorId: 'v-tel-1', ...update.$set };
      };

      const rTelOk = createMockRes();
      await recordTelemetryUpdate(
        {
          headers: {},
          ip: '127.0.0.1',
          body: {
            visitorId: 'v-tel-1',
            analyticsScope: 'consented',
            deviceInfo: {
              deviceCategory: 'Mobile',
              browser: 'Chrome',
              locationPermissionStatus: 'granted',
              location: {
                latitude: 17.45,
                longitude: 78.39,
                accuracyMeters: 10,
                city: 'Hyderabad',
                state: 'Telangana',
                country: 'India',
                updatedAt: new Date(Date.now() - 5_000).toISOString(),
              },
              battery: {
                status: 'supported',
                levelPercent: 79,
                charging: true,
                updatedAt: new Date(Date.now() - 5_000).toISOString(),
              },
            },
          },
        },
        rTelOk,
        () => {}
      );
      assert.equal(rTelOk.code, 200);
      assert.equal(eventCreateCount, 0);
      assert.equal(updates[0].location.latitude, 17.45);
      assert.equal(updates[0].battery.levelPercent, 79);
      assert.equal(updates[0].battery.charging, true);
      // Fresh IP location (<10 min) preserved without overwriting
      assert.equal(updates[0].ipLocation, undefined);
    } finally {
      ConsentRecord.findOne = origFindOneC;
      Visitor.findOne = origFindOneV;
      Visitor.findOneAndUpdate = origUpsertV;
      AnalyticsEvent.create = origCreateE;
    }
  });
});
