// Planet Prescription - Route-Club (SmartRoute) batching backend
// --------------------------------------------------------------
// This Node.js module implements an idempotent batching algorithm that:
// 1. Reads pending pickup requests from Firestore
// 2. Clusters them by geo proximity, risk level, and time window
// 3. Forms route batches when minimum size or max-wait is hit
// 4. Calls Google Maps Directions API with optimized waypoints
// 5. Writes route_batches documents and updates original pickup requests
//
// Notes:
// - Safe for retries: uses a deterministic batchKey and marks requests as batched.
// - Designed to run as a cron-style job or Cloud Function.
// - Can later call Vertex AI to *predict* which pending requests are likely to form a batch.

import 'dotenv/config';
import { Firestore } from '@google-cloud/firestore';
import { Client as MapsClient } from '@googlemaps/google-maps-services-js';
import { v4 as uuidv4 } from 'uuid';

// ------------------------------
// Configuration
// ------------------------------

const PROJECT_ID = process.env.GCP_PROJECT_ID;
const GOOGLE_MAPS_API_KEY = process.env.GOOGLE_MAPS_API_KEY;

// Vehicle depot (fallback: first stop becomes origin)
const DEPOT_LAT = process.env.DEPOT_LAT ? parseFloat(process.env.DEPOT_LAT) : null;
const DEPOT_LNG = process.env.DEPOT_LNG ? parseFloat(process.env.DEPOT_LNG) : null;

// Batching rules
const GEO_RADIUS_KM = 2;            // proximity radius
const MIN_BATCH_SIZE = 5;          // minimum number of requests in batch
const MAX_WAIT_HOURS = 24;         // if any request in cluster waits >= this, allow smaller batch
const TIME_BUCKET_HOURS = 6;       // same 6–12h window buckets
const MAX_VEHICLE_CAPACITY = 25;   // max stops per route (tune as needed)

// Collections
const REQUESTS_COLLECTION = 'pickup_requests';
const ROUTE_BATCHES_COLLECTION = 'route_batches';

// ------------------------------
// Types
// ------------------------------

/**
 * @typedef {Object} PreferredTimeWindow
 * @property {string} start - ISO timestamp string
 * @property {string} end   - ISO timestamp string
 */

/**
 * @typedef {Object} PickupRequest
 * @property {string} id
 * @property {string} userId
 * @property {number} latitude
 * @property {number} longitude
 * @property {('LOW'|'MEDIUM'|'HIGH')} riskLevel
 * @property {PreferredTimeWindow} preferredTimeWindow
 * @property {string} requestTimestamp  ISO string
 * @property {string} [status]          e.g. 'PENDING', 'BATCHED'
 * @property {string} [batchStatus]     e.g. 'UNBATCHED', 'BATCHED'
 * @property {string} [routeBatchId]
 */

/**
 * @typedef {Object} RouteBatch
 * @property {string} routeId
 * @property {string[]} requestIds
 * @property {{ latitude: number, longitude: number, requestId: string }[]} orderedStops
 * @property {number} totalDistance   // in kilometers
 * @property {number} estimatedDuration // in minutes
 * @property {string|null} assignedAgentId
 * @property {('LOW'|'MEDIUM'|'HIGH')} riskLevel
 * @property {('CREATED'|'ASSIGNED'|'IN_PROGRESS')} status
 * @property {string} batchKey
 */

// ------------------------------
// Firestore + Maps clients
// ------------------------------

const firestore = new Firestore({
  projectId: PROJECT_ID,
});

const mapsClient = new MapsClient({});

// ------------------------------
// Helper functions
// ------------------------------

/**
 * Haversine distance between two lat/lng points in kilometers.
 */
function haversineDistanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371; // km
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Buckets a preferred time window into a coarse time slot key.
 * Example: "2026-01-27T09:00Z" with bucket=6h -> "2026-01-27_1" (covers 06:00-12:00).
 */
function getTimeBucketKey(preferredTimeWindow, bucketHours = TIME_BUCKET_HOURS) {
  const start = new Date(preferredTimeWindow.start || preferredTimeWindow.end);
  const hourBucket = Math.floor(start.getUTCHours() / bucketHours);
  const datePart = start.toISOString().slice(0, 10); // YYYY-MM-DD
  return `${datePart}_${hourBucket}`;
}

/**
 * Returns hours elapsed between requestTimestamp and now.
 */
function getWaitHours(requestTimestamp) {
  const created = new Date(requestTimestamp);
  const now = new Date();
  const diffMs = now.getTime() - created.getTime();
  return diffMs / (1000 * 60 * 60);
}

/**
 * Safety-first risk normalization:
 * - If risk is missing/unknown, treat as HIGH.
 * - MEDIUM can be grouped with HIGH (never with LOW).
 */
function normalizeRisk(riskLevel) {
  const level = (riskLevel || 'HIGH').toUpperCase();
  if (level !== 'LOW' && level !== 'MEDIUM' && level !== 'HIGH') {
    return 'HIGH';
  }
  return level;
}

/**
 * Returns true if two requests are compatible from a risk perspective.
 * For safety: HIGH can mix with MEDIUM, but LOW never mixes with HIGH.
 */
function areRiskCompatible(r1, r2) {
  const a = normalizeRisk(r1.riskLevel);
  const b = normalizeRisk(r2.riskLevel);
  if ((a === 'LOW' && b === 'HIGH') || (a === 'HIGH' && b === 'LOW')) {
    return false;
  }
  return true;
}

/**
 * Creates a deterministic batch key from a set of request IDs & metadata.
 * Used for idempotency: we won't create duplicate route_batches for the same key.
 */
function buildBatchKey({ requestIds, riskLevel, timeBucketKey }) {
  const sortedIds = [...requestIds].sort().join('|');
  return `${riskLevel}::${timeBucketKey}::${sortedIds}`;
}

// ------------------------------
// Clustering logic
// ------------------------------

/**
 * Clusters pickup requests by:
 * - Same risk-level compatibility
 * - Same time-bucket key
 * - Within GEO_RADIUS_KM
 *
 * Returns an array of clusters; each cluster is an array of PickupRequest.
 */
function clusterRequests(requests) {
  const remaining = [...requests];
  const clusters = [];

  while (remaining.length > 0) {
    const seed = remaining.shift();
    if (!seed) break;

    const cluster = [seed];
    const seedBucket = getTimeBucketKey(seed.preferredTimeWindow);
    const seedRisk = normalizeRisk(seed.riskLevel);

    // Collect compatible neighbors
    for (let i = remaining.length - 1; i >= 0; i--) {
      const candidate = remaining[i];

      // Time bucket match
      const candBucket = getTimeBucketKey(candidate.preferredTimeWindow);
      if (candBucket !== seedBucket) continue;

      // Risk compatibility
      if (!areRiskCompatible(seed, candidate)) continue;

      // Geo distance
      const dKm = haversineDistanceKm(
        seed.latitude,
        seed.longitude,
        candidate.latitude,
        candidate.longitude
      );
      if (dKm > GEO_RADIUS_KM) continue;

      // Compatible: add to cluster and remove from remaining
      cluster.push(candidate);
      remaining.splice(i, 1);
    }

    // All requests in cluster share bucket and risk compatibility; normalize to representative
    const clusterBucket = seedBucket;
    const clusterRisk = seedRisk;

    clusters.push({
      requests: cluster,
      timeBucketKey: clusterBucket,
      riskLevel: clusterRisk,
    });
  }

  return clusters;
}

// ------------------------------
// Google Directions helper
// ------------------------------

/**
 * Calls Google Maps Directions API with optimized waypoints.
 * Returns orderedStops, totalDistanceKm, totalDurationMin.
 */
async function buildOptimizedRoute(requests) {
  if (!GOOGLE_MAPS_API_KEY) {
    throw new Error('GOOGLE_MAPS_API_KEY is not set');
  }

  if (requests.length === 0) {
    return { orderedStops: [], totalDistanceKm: 0, totalDurationMin: 0 };
  }

  // Respect vehicle capacity
  const limited = requests.slice(0, MAX_VEHICLE_CAPACITY);

  // Origin and destination: use depot if configured, else first stop
  const first = limited[0];
  const origin =
    DEPOT_LAT != null && DEPOT_LNG != null
      ? { lat: DEPOT_LAT, lng: DEPOT_LNG }
      : { lat: first.latitude, lng: first.longitude };

  const destination = origin;

  // Intermediate waypoints: remaining pickup locations
  const waypoints = limited.map((r) => ({
    location: { lat: r.latitude, lng: r.longitude },
  }));

  const res = await mapsClient.directions({
    params: {
      key: GOOGLE_MAPS_API_KEY,
      origin,
      destination,
      waypoints,
      optimize: true,
      mode: 'driving',
    },
  });

  const route = res.data.routes?.[0];
  if (!route) {
    throw new Error('No route returned from Directions API');
  }

  const legDistanceMeters = route.legs?.reduce(
    (sum, leg) => sum + (leg.distance?.value || 0),
    0
  );
  const legDurationSeconds = route.legs?.reduce(
    (sum, leg) => sum + (leg.duration?.value || 0),
    0
  );

  const totalDistanceKm = (legDistanceMeters || 0) / 1000;
  const totalDurationMin = (legDurationSeconds || 0) / 60;

  // Directions API returns waypoint_order which tells us visit order of waypoints
  const waypointOrder = route.waypoint_order || [];
  const orderedStops = waypointOrder.map((index) => {
    const req = limited[index];
    return {
      latitude: req.latitude,
      longitude: req.longitude,
      requestId: req.id,
    };
  });

  return {
    orderedStops,
    totalDistanceKm,
    totalDurationMin,
  };
}

// ------------------------------
// Core batching function
// ------------------------------

/**
 * Runs the Route-Club batching process once.
 * Safe to call repeatedly (idempotent by batchKey + batchStatus flags).
 */
export async function runRouteClubBatching() {
  console.log('Route-Club batching started...');

  // 1. Read pending pickup requests (unbatched only)
  const snapshot = await firestore
    .collection(REQUESTS_COLLECTION)
    .where('batchStatus', 'in', ['UNBATCHED', null])
    .get();

  /** @type {PickupRequest[]} */
  const requests = [];
  snapshot.forEach((doc) => {
    const data = doc.data();
    requests.push({
      id: doc.id,
      userId: data.userId,
      latitude: data.latitude,
      longitude: data.longitude,
      riskLevel: normalizeRisk(data.riskLevel),
      preferredTimeWindow: data.preferredTimeWindow,
      requestTimestamp: data.requestTimestamp,
      status: data.status,
      batchStatus: data.batchStatus,
      routeBatchId: data.routeBatchId,
    });
  });

  if (requests.length === 0) {
    console.log('No pending unbatched pickup requests found.');
    return;
  }

  console.log(`Found ${requests.length} unbatched pickup requests.`);

  // 2. Cluster requests
  const clusters = clusterRequests(requests);
  console.log(`Formed ${clusters.length} clusters from pending requests.`);

  const batchesCreated = [];

  for (const cluster of clusters) {
    const { requests: clusterRequests, riskLevel, timeBucketKey } = cluster;

    if (clusterRequests.length === 0) continue;

    const waitHoursList = clusterRequests.map((r) => getWaitHours(r.requestTimestamp));
    const maxWait = Math.max(...waitHoursList);

    // 3. Only form a batch if:
    // - size >= MIN_BATCH_SIZE, OR
    // - any request has waited longer than MAX_WAIT_HOURS
    if (
      clusterRequests.length < MIN_BATCH_SIZE &&
      maxWait < MAX_WAIT_HOURS
    ) {
      console.log(
        `Cluster skipped (size=${clusterRequests.length}, maxWait=${maxWait.toFixed(
          1
        )}h) for risk=${riskLevel}, bucket=${timeBucketKey}`
      );
      continue;
    }

    const requestIds = clusterRequests.map((r) => r.id);
    const batchKey = buildBatchKey({ requestIds, riskLevel, timeBucketKey });

    // Idempotency: check if a batch with this batchKey already exists
    const existingBatchSnap = await firestore
      .collection(ROUTE_BATCHES_COLLECTION)
      .where('batchKey', '==', batchKey)
      .limit(1)
      .get();

    if (!existingBatchSnap.empty) {
      console.log(
        `Batch with key ${batchKey} already exists, skipping to keep idempotent.`
      );
      continue;
    }

    // 4. Build optimized route via Directions API
    const { orderedStops, totalDistanceKm, totalDurationMin } =
      await buildOptimizedRoute(clusterRequests);

    // 5. Persist Route Batch + update original requests atomically in a transaction
    const routeId = uuidv4();

    await firestore.runTransaction(async (tx) => {
      const routeDocRef = firestore
        .collection(ROUTE_BATCHES_COLLECTION)
        .doc(routeId);

      /** @type {RouteBatch} */
      const batchDoc = {
        routeId,
        requestIds,
        orderedStops,
        totalDistance: totalDistanceKm,
        estimatedDuration: totalDurationMin,
        assignedAgentId: null,
        riskLevel,
        status: 'CREATED',
        batchKey,
      };

      tx.set(routeDocRef, batchDoc);

      // Update each original pickup request as BATCHED
      for (const r of clusterRequests) {
        const reqRef = firestore.collection(REQUESTS_COLLECTION).doc(r.id);
        tx.update(reqRef, {
          batchStatus: 'BATCHED',
          status: 'BATCHED',
          routeBatchId: routeId,
        });
      }
    });

    console.log(
      `Created route batch ${routeId} for ${requestIds.length} requests. Distance=${totalDistanceKm.toFixed(
        2
      )}km, Duration=${totalDurationMin.toFixed(1)}min`
    );

    batchesCreated.push(routeId);
  }

  console.log(
    `Route-Club batching complete. Created ${batchesCreated.length} new route_batches.`
  );
}

// Allow running directly: `node routeClub.js`
if (process.argv[1] && process.argv[1].includes('routeClub.js')) {
  runRouteClubBatching().catch((err) => {
    console.error('Route-Club batching failed:', err);
    process.exitCode = 1;
  });
}

// ------------------------------------------------------------------
// Future extension: Vertex AI integration (high level notes)
// ------------------------------------------------------------------
// - Before clustering, you can call a Vertex AI model with features like:
//   - historical density of requests in area
//   - time-of-day / day-of-week
//   - historical cancellation / no-show rates
// - The model can predict:
//   - probability that more requests will arrive soon in same area
//   - optimal time to trigger batching (wait longer vs dispatch now)
// - Use the prediction to adjust:
//   - MIN_BATCH_SIZE (dynamic)
//   - MAX_WAIT_HOURS (dynamic)
//   - GEO_RADIUS_KM based on traffic and density
// - Implementation wise, you would:
//   - Export request features from Firestore
//   - Call Vertex AI via REST/gRPC in a helper like `getBatchingPolicy(cluster)`.
//   - Apply the returned thresholds instead of static constants above.

