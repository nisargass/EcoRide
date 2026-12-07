import express, { Request, Response, NextFunction } from 'express';
import Database from 'better-sqlite3';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';

const PORT = 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

// Vehicle category arrays mirroring Java VehicleMetricsRegistry
const VEHICLE_TYPES = ['HATCHBACK', 'SEDAN', 'SUV', 'EV', 'TWO_WHEELER'] as const;
const MILEAGE_KM_PER_LITRE = [18.5, 15.8, 12.2, 42.0, 48.0];
const EMISSION_FACTOR_KG_PER_LITRE = [2.31, 2.34, 2.52, 0.78, 2.15];
const AVERAGE_SPEED_KMH = [28.0, 29.0, 27.0, 30.0, 32.0];

// Configurable sustainability assumptions
let sustainabilityConfig = {
  fuelPricePerLitre: Number(process.env.ECORIDE_FUEL_PRICE || 102.5),
  individualVehicleOccupancy: Number(process.env.ECORIDE_INDIVIDUAL_OCCUPANCY || 1.15),
  baselineEmissionFactor: 2.31,
};

function getVehicleIndex(type: string): number {
  const idx = VEHICLE_TYPES.indexOf((type || 'HATCHBACK').toUpperCase() as (typeof VEHICLE_TYPES)[number]);
  return idx >= 0 ? idx : 0;
}

function getMileage(type: string): number {
  return MILEAGE_KM_PER_LITRE[getVehicleIndex(type)];
}

function getAverageSpeed(type: string): number {
  return AVERAGE_SPEED_KMH[getVehicleIndex(type)];
}

function calculateFuelConsumption(distanceKm: number, vehicleType: string): number {
  return Math.round((distanceKm / getMileage(vehicleType)) * 1000) / 1000;
}

function calculateFuelSavings(distanceKm: number, totalOccupants: number, vehicleType: string): number {
  if (totalOccupants <= 1) return 0;
  const sharedFuel = calculateFuelConsumption(distanceKm, vehicleType);
  const baselineTrips = totalOccupants / sustainabilityConfig.individualVehicleOccupancy;
  const baselineFuel = baselineTrips * calculateFuelConsumption(distanceKm, 'HATCHBACK');
  return Math.round(Math.max(0, baselineFuel - sharedFuel) * 1000) / 1000;
}

function calculateCarbonSavings(fuelSavedLitres: number): number {
  return Math.round(fuelSavedLitres * sustainabilityConfig.baselineEmissionFactor * 1000) / 1000;
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371.0;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

async function computeRouteDistance(
  startLat: number,
  startLng: number,
  destLat: number,
  destLng: number,
  vehicleType: string
): Promise<{ distanceKm: number; durationMinutes: number; distanceSource: 'OSRM_ROUTED' | 'ESTIMATED_FALLBACK'; geometry?: [number, number][] }> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const url = `https://router.project-osrm.org/route/v1/driving/${startLng},${startLat};${destLng},${destLat}?overview=simplified&geometries=geojson`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) {
      const json = (await res.json()) as {
        routes?: Array<{ distance?: number; duration?: number; geometry?: { coordinates?: [number, number][] } }>;
      };
      const route = json.routes?.[0];
      if (route?.distance && route.distance > 0) {
        const km = Math.round((route.distance / 1000) * 100) / 100;
        const mins = Math.max(5, Math.round((route.duration || 1200) / 60));
        const coords = route.geometry?.coordinates?.map(([lng, lat]) => [lat, lng] as [number, number]);
        return { distanceKm: km, durationMinutes: mins, distanceSource: 'OSRM_ROUTED', geometry: coords };
      }
    }
  } catch {
    // Fallback cleanly to Haversine road-factor estimate
  }

  const straightKm = haversineKm(startLat, startLng, destLat, destLng);
  const roadKm = Math.max(1.2, Math.round(straightKm * 1.28 * 100) / 100);
  const speed = getAverageSpeed(vehicleType);
  const mins = Math.max(5, Math.round((roadKm / speed) * 60));
  return { distanceKm: roadKm, durationMinutes: mins, distanceSource: 'ESTIMATED_FALLBACK' };
}

// Password hashing via scrypt
function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, key] = stored.split(':');
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  return keyBuf.length === derived.length && crypto.timingSafeEqual(keyBuf, derived);
}

// HMAC-SHA256 stateless Bearer tokens
interface TokenClaims {
  userId: number;
  role: string;
  email: string;
  exp: number;
}

function signToken(claims: Omit<TokenClaims, 'exp'>): string {
  const exp = Math.floor(Date.now() / 1000) + 86400;
  const payload = Buffer.from(JSON.stringify({ ...claims, exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(authHeader?: string): TokenClaims {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new HttpError(401, 'Missing or invalid authorization token.');
  }
  const token = authHeader.slice(7).trim();
  const [payload, sig] = token.split('.');
  if (!payload || !sig) throw new HttpError(401, 'Malformed session token.');
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    throw new HttpError(401, 'Invalid session signature.');
  }
  const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as TokenClaims;
  if (Date.now() / 1000 > claims.exp) {
    throw new HttpError(401, 'Session expired. Please sign in again.');
  }
  return claims;
}

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

// Initialize SQLite database (normalized mirror of MySQL schema)
const dbDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir, { recursive: true });
const db = new Database(path.join(dbDir, 'ecoride.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  user_id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  phone_number TEXT NOT NULL,
  department TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('STUDENT','FACULTY','ADMIN')),
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS student_details (
  user_id INTEGER PRIMARY KEY,
  usn TEXT NOT NULL UNIQUE,
  semester INTEGER NOT NULL DEFAULT 1,
  residential_zone TEXT NOT NULL DEFAULT 'City Center',
  FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS faculty_details (
  user_id INTEGER PRIMARY KEY,
  faculty_id TEXT NOT NULL UNIQUE,
  designation TEXT NOT NULL DEFAULT 'Faculty Member',
  office_block TEXT NOT NULL DEFAULT 'Academic Block A',
  FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS vehicles (
  vehicle_id INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_id INTEGER NOT NULL,
  vehicle_type TEXT NOT NULL CHECK(vehicle_type IN ('HATCHBACK','SEDAN','SUV','EV','TWO_WHEELER')),
  registration_number TEXT NOT NULL UNIQUE,
  total_capacity INTEGER NOT NULL,
  mileage_km_per_litre REAL NOT NULL,
  FOREIGN KEY (owner_id) REFERENCES users(user_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS rides (
  ride_id INTEGER PRIMARY KEY AUTOINCREMENT,
  driver_id INTEGER NOT NULL,
  vehicle_id INTEGER,
  start_location TEXT NOT NULL,
  destination TEXT NOT NULL,
  start_lat REAL NOT NULL,
  start_lng REAL NOT NULL,
  dest_lat REAL NOT NULL,
  dest_lng REAL NOT NULL,
  ride_date TEXT NOT NULL,
  departure_time TEXT NOT NULL,
  vehicle_type TEXT NOT NULL,
  vehicle_reg_number TEXT NOT NULL,
  total_capacity INTEGER NOT NULL,
  available_seats INTEGER NOT NULL CHECK(available_seats >= 0),
  cost_per_passenger REAL NOT NULL,
  distance_km REAL NOT NULL,
  distance_source TEXT NOT NULL DEFAULT 'ESTIMATED_FALLBACK',
  estimated_duration_minutes INTEGER NOT NULL DEFAULT 25,
  instructions TEXT,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK(status IN ('ACTIVE','COMPLETED','CANCELLED')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (driver_id) REFERENCES users(user_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS ride_requests (
  request_id INTEGER PRIMARY KEY AUTOINCREMENT,
  ride_id INTEGER NOT NULL,
  passenger_id INTEGER NOT NULL,
  seats_requested INTEGER NOT NULL DEFAULT 1,
  pickup_note TEXT,
  priority_score INTEGER NOT NULL DEFAULT 50,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','APPROVED','REJECTED','CANCELLED','COMPLETED')),
  requested_at TEXT NOT NULL DEFAULT (datetime('now')),
  resolved_at TEXT,
  FOREIGN KEY (ride_id) REFERENCES rides(ride_id) ON DELETE CASCADE,
  FOREIGN KEY (passenger_id) REFERENCES users(user_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS bookings (
  booking_id INTEGER PRIMARY KEY AUTOINCREMENT,
  request_id INTEGER NOT NULL UNIQUE,
  ride_id INTEGER NOT NULL,
  passenger_id INTEGER NOT NULL,
  seats_allocated INTEGER NOT NULL DEFAULT 1,
  total_fare REAL NOT NULL,
  status TEXT NOT NULL DEFAULT 'APPROVED' CHECK(status IN ('APPROVED','CANCELLED','COMPLETED')),
  allocated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (request_id) REFERENCES ride_requests(request_id) ON DELETE CASCADE,
  FOREIGN KEY (ride_id) REFERENCES rides(ride_id) ON DELETE CASCADE,
  FOREIGN KEY (passenger_id) REFERENCES users(user_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS ride_history (
  history_id INTEGER PRIMARY KEY AUTOINCREMENT,
  ride_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  participation_role TEXT NOT NULL,
  ride_status TEXT NOT NULL,
  distance_km REAL NOT NULL,
  fuel_consumed_litres REAL NOT NULL,
  estimated_co2_saved_kg REAL NOT NULL,
  recorded_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (ride_id) REFERENCES rides(ride_id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS sustainability_records (
  record_id INTEGER PRIMARY KEY AUTOINCREMENT,
  ride_id INTEGER NOT NULL UNIQUE,
  passenger_count INTEGER NOT NULL,
  distance_km REAL NOT NULL,
  fuel_consumed_litres REAL NOT NULL,
  estimated_fuel_saved_litres REAL NOT NULL,
  estimated_co2_avoided_kg REAL NOT NULL,
  vehicles_avoided INTEGER NOT NULL,
  estimated_cost_savings REAL NOT NULL,
  calculation_basis TEXT NOT NULL DEFAULT 'MODELED_BASELINE',
  recorded_date TEXT NOT NULL,
  FOREIGN KEY (ride_id) REFERENCES rides(ride_id) ON DELETE CASCADE
);
`);

function formatOffsetDate(daysOffset: number): string {
  const d = new Date(Date.now() + daysOffset * 86400000);
  return d.toISOString().slice(0, 10);
}

function seedDatabaseIfEmpty() {
  const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM users').get() as { cnt: number };
  if (countRow.cnt > 0) return;

  const demoHash = hashPassword('Campus@2026');
  const insertUser = db.prepare(
    'INSERT INTO users (name, email, password_hash, phone_number, department, role, active) VALUES (?, ?, ?, ?, ?, ?, 1)'
  );
  const insertStudent = db.prepare(
    'INSERT INTO student_details (user_id, usn, semester, residential_zone) VALUES (?, ?, ?, ?)'
  );
  const insertFaculty = db.prepare(
    'INSERT INTO faculty_details (user_id, faculty_id, designation, office_block) VALUES (?, ?, ?, ?)'
  );

  const seedTx = db.transaction(() => {
    const u1 = Number(insertUser.run('Aarav Kulkarni', 'aarav.k@campus.edu', demoHash, '+91-98450-11223', 'Computer Science', 'STUDENT').lastInsertRowid);
    insertStudent.run(u1, '1RV23CS014', 6, 'Indiranagar');

    const u2 = Number(insertUser.run('Dr. Meera Deshmukh', 'meera.d@campus.edu', demoHash, '+91-98450-33445', 'Environmental Engineering', 'FACULTY').lastInsertRowid);
    insertFaculty.run(u2, 'FAC-ENV-108', 'Associate Professor', 'Green Tech Block');

    const u3 = Number(insertUser.run('Rohan Verma', 'rohan.v@campus.edu', demoHash, '+91-98450-55667', 'Mechanical Engineering', 'STUDENT').lastInsertRowid);
    insertStudent.run(u3, '1RV23ME042', 6, 'Jayanagar');

    const u4 = Number(insertUser.run('Ananya Nair', 'ananya.n@campus.edu', demoHash, '+91-98450-77889', 'Architecture', 'STUDENT').lastInsertRowid);
    insertStudent.run(u4, '1RV24AR009', 4, 'Koramangala');

    const u5 = Number(insertUser.run('Prof. Vikram Rao', 'vikram.r@campus.edu', demoHash, '+91-98450-99001', 'Electronics & Comm', 'FACULTY').lastInsertRowid);
    insertFaculty.run(u5, 'FAC-ECE-204', 'Professor', 'Engineering Block C');

    insertUser.run('Campus Mobility Admin', 'admin@campus.edu', demoHash, '+91-80-2200-4400', 'Transport & Sustainability', 'ADMIN');

    const insertVehicle = db.prepare(
      'INSERT INTO vehicles (owner_id, vehicle_type, registration_number, total_capacity, mileage_km_per_litre) VALUES (?, ?, ?, ?, ?)'
    );
    const v1 = Number(insertVehicle.run(u2, 'EV', 'KA-05-EV-4821', 4, 42.0).lastInsertRowid);
    const v2 = Number(insertVehicle.run(u1, 'HATCHBACK', 'KA-03-MR-7740', 3, 18.5).lastInsertRowid);
    const v3 = Number(insertVehicle.run(u5, 'SEDAN', 'KA-01-NA-9132', 4, 15.8).lastInsertRowid);

    const insertRide = db.prepare(`
      INSERT INTO rides (
        driver_id, vehicle_id, start_location, destination, start_lat, start_lng, dest_lat, dest_lng,
        ride_date, departure_time, vehicle_type, vehicle_reg_number, total_capacity, available_seats,
        cost_per_passenger, distance_km, distance_source, estimated_duration_minutes, instructions, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const r1 = Number(insertRide.run(
      u2, v1, 'Indiranagar Metro Gate', 'Main Campus East Gate', 12.9784, 77.6408, 12.9237, 77.4987,
      formatOffsetDate(1), '08:15', 'EV', 'KA-05-EV-4821', 4, 2, 45, 18.4, 'OSRM_ROUTED', 38,
      'Leaving promptly at 08:15 near CMH Road exit.', 'ACTIVE'
    ).lastInsertRowid);

    const r2 = Number(insertRide.run(
      u1, v2, 'Koramangala 4th Block', 'Main Campus East Gate', 12.9352, 77.6245, 12.9237, 77.4987,
      formatOffsetDate(1), '08:40', 'HATCHBACK', 'KA-03-MR-7740', 3, 2, 55, 15.1, 'OSRM_ROUTED', 32,
      'Pickups along Inner Ring Road and Silk Board.', 'ACTIVE'
    ).lastInsertRowid);

    const r3 = Number(insertRide.run(
      u5, v3, 'Jayanagar 4th Block', 'Engineering Block C', 12.9299, 77.5824, 12.9242, 77.4992,
      formatOffsetDate(2), '09:00', 'SEDAN', 'KA-01-NA-9132', 4, 3, 40, 11.2, 'ESTIMATED_FALLBACK', 26,
      'Quiet morning commute; trunk space available for lab kits.', 'ACTIVE'
    ).lastInsertRowid);

    const r4 = Number(insertRide.run(
      u2, v1, 'Main Campus East Gate', 'Indiranagar Metro Gate', 12.9237, 77.4987, 12.9784, 77.6408,
      formatOffsetDate(-5), '17:30', 'EV', 'KA-05-EV-4821', 4, 1, 45, 18.4, 'OSRM_ROUTED', 40,
      'Evening return trip.', 'COMPLETED'
    ).lastInsertRowid);

    const r5 = Number(insertRide.run(
      u1, v2, 'Whitefield ITPL', 'Main Campus East Gate', 12.9850, 77.7366, 12.9237, 77.4987,
      formatOffsetDate(-34), '07:50', 'HATCHBACK', 'KA-03-MR-7740', 3, 0, 70, 27.6, 'OSRM_ROUTED', 55,
      'Direct ORR route.', 'COMPLETED'
    ).lastInsertRowid);

    const r6 = Number(insertRide.run(
      u5, v3, 'Hebbal Flyover', 'Engineering Block C', 13.0358, 77.5970, 12.9242, 77.4992,
      formatOffsetDate(-65), '08:10', 'SEDAN', 'KA-01-NA-9132', 4, 0, 65, 22.8, 'OSRM_ROUTED', 46,
      'Morning express corridor.', 'COMPLETED'
    ).lastInsertRowid);

    const insertReq = db.prepare(
      'INSERT INTO ride_requests (ride_id, passenger_id, seats_requested, pickup_note, priority_score, status) VALUES (?, ?, ?, ?, ?, ?)'
    );
    const insertBooking = db.prepare(
      'INSERT INTO bookings (request_id, ride_id, passenger_id, seats_allocated, total_fare, status) VALUES (?, ?, ?, ?, ?, ?)'
    );

    const req1 = Number(insertReq.run(r1, u3, 1, 'Domlur flyover bus stop', 61, 'APPROVED').lastInsertRowid);
    insertBooking.run(req1, r1, u3, 1, 45, 'APPROVED');

    const req2 = Number(insertReq.run(r1, u4, 1, 'Trinity metro exit', 59, 'APPROVED').lastInsertRowid);
    insertBooking.run(req2, r1, u4, 1, 45, 'APPROVED');

    insertReq.run(r2, u4, 1, 'Sony World junction', 59, 'PENDING');
    insertReq.run(r3, u1, 1, 'South End Circle', 61, 'PENDING');

    const req5 = Number(insertReq.run(r4, u1, 1, 'East Gate parking bay', 61, 'COMPLETED').lastInsertRowid);
    insertBooking.run(req5, r4, u1, 1, 45, 'COMPLETED');

    const req6 = Number(insertReq.run(r4, u3, 2, 'East Gate parking bay', 61, 'COMPLETED').lastInsertRowid);
    insertBooking.run(req6, r4, u3, 2, 90, 'COMPLETED');

    const req7 = Number(insertReq.run(r5, u4, 2, 'Marathahalli bridge', 59, 'COMPLETED').lastInsertRowid);
    insertBooking.run(req7, r5, u4, 2, 140, 'COMPLETED');

    const req8 = Number(insertReq.run(r6, u1, 3, 'Mekhri Circle', 61, 'COMPLETED').lastInsertRowid);
    insertBooking.run(req8, r6, u1, 3, 195, 'COMPLETED');

    const insertSustain = db.prepare(`
      INSERT INTO sustainability_records (
        ride_id, passenger_count, distance_km, fuel_consumed_litres,
        estimated_fuel_saved_litres, estimated_co2_avoided_kg, vehicles_avoided,
        estimated_cost_savings, calculation_basis, recorded_date
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'MODELED_BASELINE', ?)
    `);

    const seedRecords = [
      { rideId: r4, pax: 3, dist: 18.4, vt: 'EV', date: formatOffsetDate(-5) },
      { rideId: r5, pax: 3, dist: 27.6, vt: 'HATCHBACK', date: formatOffsetDate(-34) },
      { rideId: r6, pax: 3, dist: 22.8, vt: 'SEDAN', date: formatOffsetDate(-65) },
    ];
    for (const s of seedRecords) {
      const occupants = s.pax + 1;
      const consumed = calculateFuelConsumption(s.dist, s.vt);
      const saved = calculateFuelSavings(s.dist, occupants, s.vt);
      const co2 = calculateCarbonSavings(saved);
      const costSaved = Math.round(saved * sustainabilityConfig.fuelPricePerLitre * 100) / 100;
      insertSustain.run(s.rideId, s.pax, s.dist, consumed, saved, co2, s.pax, costSaved, s.date);
    }

    const insertHist = db.prepare(
      'INSERT INTO ride_history (ride_id, user_id, participation_role, ride_status, distance_km, fuel_consumed_litres, estimated_co2_saved_kg, recorded_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );
    insertHist.run(r4, u2, 'DRIVER', 'COMPLETED', 18.4, 0.438, 6.8, formatOffsetDate(-5));
    insertHist.run(r4, u1, 'PASSENGER', 'COMPLETED', 18.4, 0.438, 6.8, formatOffsetDate(-5));
    insertHist.run(r5, u1, 'DRIVER', 'COMPLETED', 27.6, 1.492, 6.9, formatOffsetDate(-34));
    insertHist.run(r6, u5, 'DRIVER', 'COMPLETED', 22.8, 1.443, 8.1, formatOffsetDate(-65));
  });

  seedTx();
}

seedDatabaseIfEmpty();

function hydrateSafeUser(userId: number) {
  const row = db.prepare(`
    SELECT u.user_id, u.name, u.email, u.phone_number, u.department, u.role, u.active, u.created_at,
           s.usn, s.semester, s.residential_zone,
           f.faculty_id, f.designation, f.office_block
    FROM users u
    LEFT JOIN student_details s ON u.user_id = s.user_id
    LEFT JOIN faculty_details f ON u.user_id = f.user_id
    WHERE u.user_id = ?
  `).get(userId) as Record<string, unknown> | undefined;

  if (!row) throw new HttpError(404, 'User not found.');
  const role = String(row.role);
  const priorityScore = role === 'FACULTY' ? 70 : role === 'STUDENT' ? 55 + Math.min(Number(row.semester || 1), 8) : 90;
  const maxMonthlyAllowance = role === 'FACULTY' ? 60 : role === 'STUDENT' ? 45 : 100;
  const roleSummary =
    role === 'STUDENT'
      ? `Student · USN ${row.usn || 'Pending'} · Sem ${row.semester || 1} (${row.department})`
      : role === 'FACULTY'
      ? `${row.designation || 'Faculty'} · ID ${row.faculty_id || 'Pending'} · ${row.department}`
      : `Campus Administrator · ${row.department}`;

  return {
    userId: row.user_id,
    name: row.name,
    email: row.email,
    phoneNumber: row.phone_number,
    department: row.department,
    role,
    active: Boolean(row.active),
    roleSummary,
    priorityScore,
    maxMonthlyAllowance,
    usn: row.usn || null,
    semester: row.semester || null,
    residentialZone: row.residential_zone || null,
    facultyId: row.faculty_id || null,
    designation: row.designation || null,
    officeBlock: row.office_block || null,
  };
}

function mapRideRow(r: Record<string, unknown>) {
  return {
    rideId: r.ride_id,
    driverId: r.driver_id,
    driverName: r.driver_name,
    driverRole: r.driver_role,
    driverDepartment: r.driver_department,
    startLocation: r.start_location,
    destination: r.destination,
    startLat: r.start_lat,
    startLng: r.start_lng,
    destLat: r.dest_lat,
    destLng: r.dest_lng,
    rideDate: r.ride_date,
    departureTime: r.departure_time,
    vehicleType: r.vehicle_type,
    vehicleRegNumber: r.vehicle_reg_number,
    totalCapacity: r.total_capacity,
    availableSeats: r.available_seats,
    costPerPassenger: r.cost_per_passenger,
    distanceKm: r.distance_km,
    distanceSource: r.distance_source,
    estimatedDurationMinutes: r.estimated_duration_minutes,
    instructions: r.instructions,
    status: r.status,
    createdAt: r.created_at,
  };
}

const app = express();
app.use(express.json());

// Auth Routes
app.post('/api/auth/register', (req, res, next) => {
  try {
    const { name, email, password, phoneNumber, department, role, institutionalId, semester, zoneOrOffice, designation } = req.body;
    if (!name || !email || !password || !phoneNumber || !department || !institutionalId) {
      throw new HttpError(400, 'All registration fields are required.');
    }
    if (String(password).length < 6) {
      throw new HttpError(400, 'Password must be at least 6 characters.');
    }
    const normalizedRole = String(role || 'STUDENT').toUpperCase() === 'FACULTY' ? 'FACULTY' : 'STUDENT';
    const existing = db.prepare('SELECT user_id FROM users WHERE LOWER(email) = LOWER(?)').get(String(email).trim());
    if (existing) throw new HttpError(409, 'An account with this college email already exists.');

    const passHash = hashPassword(String(password));
    const tx = db.transaction(() => {
      const uid = Number(
        db.prepare('INSERT INTO users (name, email, password_hash, phone_number, department, role, active) VALUES (?, ?, ?, ?, ?, ?, 1)')
          .run(String(name).trim(), String(email).trim().toLowerCase(), passHash, String(phoneNumber).trim(), String(department).trim(), normalizedRole)
          .lastInsertRowid
      );
      if (normalizedRole === 'STUDENT') {
        db.prepare('INSERT INTO student_details (user_id, usn, semester, residential_zone) VALUES (?, ?, ?, ?)')
          .run(uid, String(institutionalId).trim().toUpperCase(), Number(semester) || 4, String(zoneOrOffice || 'Campus Zone').trim());
      } else {
        db.prepare('INSERT INTO faculty_details (user_id, faculty_id, designation, office_block) VALUES (?, ?, ?, ?)')
          .run(uid, String(institutionalId).trim().toUpperCase(), String(designation || 'Assistant Professor').trim(), String(zoneOrOffice || 'Academic Block A').trim());
      }
      return uid;
    });

    const userId = tx();
    const user = hydrateSafeUser(userId);
    const token = signToken({ userId: Number(user.userId), role: user.role, email: String(user.email) });
    res.json({ token, user });
  } catch (err) {
    next(err);
  }
});

app.post('/api/auth/login', (req, res, next) => {
  try {
    const { email, password } = req.body;
    const row = db.prepare('SELECT user_id, password_hash, active FROM users WHERE LOWER(email) = LOWER(?)').get(String(email || '').trim()) as
      | { user_id: number; password_hash: string; active: number }
      | undefined;
    if (!row || !verifyPassword(String(password || ''), row.password_hash)) {
      throw new HttpError(401, 'Invalid college email or password.');
    }
    if (!row.active) {
      throw new HttpError(403, 'Account is currently deactivated by campus administration.');
    }
    const user = hydrateSafeUser(row.user_id);
    const token = signToken({ userId: Number(user.userId), role: user.role, email: String(user.email) });
    res.json({ token, user });
  } catch (err) {
    next(err);
  }
});

app.get('/api/auth/me', (req, res, next) => {
  try {
    const claims = verifyToken(req.headers.authorization);
    res.json(hydrateSafeUser(claims.userId));
  } catch (err) {
    next(err);
  }
});

app.put('/api/auth/me', (req, res, next) => {
  try {
    const claims = verifyToken(req.headers.authorization);
    const { name, phoneNumber, department, institutionalId, zoneOrOffice, designation, semester } = req.body;
    const current = hydrateSafeUser(claims.userId);
    const tx = db.transaction(() => {
      db.prepare('UPDATE users SET name = ?, phone_number = ?, department = ? WHERE user_id = ?')
        .run(
          String(name || current.name).trim(),
          String(phoneNumber || current.phoneNumber).trim(),
          String(department || current.department).trim(),
          claims.userId
        );
      if (current.role === 'STUDENT') {
        db.prepare('UPDATE student_details SET usn = ?, semester = ?, residential_zone = ? WHERE user_id = ?')
          .run(
            String(institutionalId || current.usn).trim(),
            Number(semester || current.semester || 1),
            String(zoneOrOffice || current.residentialZone || 'Campus Zone').trim(),
            claims.userId
          );
      } else if (current.role === 'FACULTY') {
        db.prepare('UPDATE faculty_details SET faculty_id = ?, designation = ?, office_block = ? WHERE user_id = ?')
          .run(
            String(institutionalId || current.facultyId).trim(),
            String(designation || current.designation || 'Faculty').trim(),
            String(zoneOrOffice || current.officeBlock || 'Academic Block').trim(),
            claims.userId
          );
      }
    });
    tx();
    res.json(hydrateSafeUser(claims.userId));
  } catch (err) {
    next(err);
  }
});

// Rides Routes
app.get('/api/rides', (req, res, next) => {
  try {
    const { startLocation, destination, rideDate, earliestTime, minSeats, vehicleType, includeAll } = req.query;
    let sql = `
      SELECT r.*, u.name AS driver_name, u.role AS driver_role, u.department AS driver_department
      FROM rides r
      JOIN users u ON r.driver_id = u.user_id
      WHERE 1=1
    `;
    const params: unknown[] = [];
    if (includeAll !== 'true') {
      sql += ` AND r.status = 'ACTIVE' AND r.available_seats >= ?`;
      params.push(Math.max(1, Number(minSeats) || 1));
    }
    if (startLocation && String(startLocation).trim()) {
      sql += ` AND LOWER(r.start_location) LIKE LOWER(?)`;
      params.push(`%${String(startLocation).trim()}%`);
    }
    if (destination && String(destination).trim()) {
      sql += ` AND LOWER(r.destination) LIKE LOWER(?)`;
      params.push(`%${String(destination).trim()}%`);
    }
    if (rideDate && String(rideDate).trim()) {
      sql += ` AND r.ride_date = ?`;
      params.push(String(rideDate).trim());
    }
    if (earliestTime && String(earliestTime).trim()) {
      sql += ` AND r.departure_time >= ?`;
      params.push(String(earliestTime).trim());
    }
    if (vehicleType && String(vehicleType).trim() && String(vehicleType).toUpperCase() !== 'ALL') {
      sql += ` AND r.vehicle_type = ?`;
      params.push(String(vehicleType).trim().toUpperCase());
    }
    sql += ` ORDER BY r.ride_date ASC, r.departure_time ASC`;
    const rows = db.prepare(sql).all(...params) as Record<string, unknown>[];
    res.json(rows.map(mapRideRow));
  } catch (err) {
    next(err);
  }
});

app.get('/api/rides/my-published', (req, res, next) => {
  try {
    const claims = verifyToken(req.headers.authorization);
    const rows = db.prepare(`
      SELECT r.*, u.name AS driver_name, u.role AS driver_role, u.department AS driver_department
      FROM rides r JOIN users u ON r.driver_id = u.user_id
      WHERE r.driver_id = ?
      ORDER BY r.ride_date DESC, r.departure_time DESC
    `).all(claims.userId) as Record<string, unknown>[];
    res.json(rows.map(mapRideRow));
  } catch (err) {
    next(err);
  }
});

app.get('/api/rides/:rideId', (req, res, next) => {
  try {
    const row = db.prepare(`
      SELECT r.*, u.name AS driver_name, u.role AS driver_role, u.department AS driver_department
      FROM rides r JOIN users u ON r.driver_id = u.user_id
      WHERE r.ride_id = ?
    `).get(Number(req.params.rideId)) as Record<string, unknown> | undefined;
    if (!row) throw new HttpError(404, 'Ride not found.');
    const bookings = db.prepare(`
      SELECT b.booking_id, b.passenger_id, b.seats_allocated, b.total_fare, b.status, u.name AS passenger_name, u.department AS passenger_department
      FROM bookings b JOIN users u ON b.passenger_id = u.user_id
      WHERE b.ride_id = ? AND b.status IN ('APPROVED', 'COMPLETED')
    `).all(Number(req.params.rideId));
    res.json({ ...mapRideRow(row), approvedPassengers: bookings });
  } catch (err) {
    next(err);
  }
});

app.post('/api/rides', async (req, res, next) => {
  try {
    const claims = verifyToken(req.headers.authorization);
    const {
      startLocation, destination, startLat, startLng, destLat, destLng,
      rideDate, departureTime, vehicleType, vehicleRegNumber,
      totalCapacity, availableSeats, costPerPassenger, instructions,
    } = req.body;

    if (!startLocation || !destination || !rideDate || !departureTime || !vehicleRegNumber) {
      throw new HttpError(400, 'Please fill in all required ride details.');
    }
    const scheduled = new Date(`${rideDate}T${departureTime}:00`);
    if (Number.isNaN(scheduled.getTime()) || scheduled.getTime() < Date.now() - 60000) {
      throw new HttpError(400, 'Rides cannot be scheduled in the past.');
    }
    const cap = Number(totalCapacity);
    const seats = Number(availableSeats);
    if (cap < 1 || cap > 7 || seats < 1 || seats > cap) {
      throw new HttpError(400, 'Available seats must be between 1 and total vehicle capacity (max 7).');
    }

    const sLat = Number(startLat) || 12.9784;
    const sLng = Number(startLng) || 77.6408;
    const dLat = Number(destLat) || 12.9237;
    const dLng = Number(destLng) || 77.4987;
    const vType = String(vehicleType || 'HATCHBACK').toUpperCase();

    const route = await computeRouteDistance(sLat, sLng, dLat, dLng, vType);
    const info = db.prepare(`
      INSERT INTO rides (
        driver_id, start_location, destination, start_lat, start_lng, dest_lat, dest_lng,
        ride_date, departure_time, vehicle_type, vehicle_reg_number, total_capacity, available_seats,
        cost_per_passenger, distance_km, distance_source, estimated_duration_minutes, instructions, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE')
    `).run(
      claims.userId, String(startLocation).trim(), String(destination).trim(),
      sLat, sLng, dLat, dLng, String(rideDate), String(departureTime),
      vType, String(vehicleRegNumber).trim().toUpperCase(),
      cap, seats, Math.max(0, Number(costPerPassenger) || 0),
      route.distanceKm, route.distanceSource, route.durationMinutes,
      String(instructions || '').trim()
    );

    const created = db.prepare(`
      SELECT r.*, u.name AS driver_name, u.role AS driver_role, u.department AS driver_department
      FROM rides r JOIN users u ON r.driver_id = u.user_id WHERE r.ride_id = ?
    `).get(info.lastInsertRowid) as Record<string, unknown>;
    res.status(201).json(mapRideRow(created));
  } catch (err) {
    next(err);
  }
});

app.put('/api/rides/:rideId', (req, res, next) => {
  try {
    const claims = verifyToken(req.headers.authorization);
    const rideId = Number(req.params.rideId);
    const existing = db.prepare('SELECT * FROM rides WHERE ride_id = ?').get(rideId) as Record<string, unknown> | undefined;
    if (!existing) throw new HttpError(404, 'Ride not found.');
    if (Number(existing.driver_id) !== claims.userId) {
      throw new HttpError(403, 'Only the ride creator can edit this ride.');
    }
    if (existing.status !== 'ACTIVE') {
      throw new HttpError(400, 'Only active rides can be edited.');
    }

    const { startLocation, destination, rideDate, departureTime, costPerPassenger, instructions, availableSeats } = req.body;
    const nextDate = String(rideDate || existing.ride_date);
    const nextTime = String(departureTime || existing.departure_time);
    const scheduled = new Date(`${nextDate}T${nextTime}:00`);
    if (scheduled.getTime() < Date.now() - 60000) {
      throw new HttpError(400, 'Ride departure cannot be moved to the past.');
    }

    db.prepare(`
      UPDATE rides
      SET start_location = ?, destination = ?, ride_date = ?, departure_time = ?,
          cost_per_passenger = ?, instructions = ?, available_seats = ?
      WHERE ride_id = ?
    `).run(
      String(startLocation || existing.start_location).trim(),
      String(destination || existing.destination).trim(),
      nextDate,
      nextTime,
      costPerPassenger !== undefined ? Math.max(0, Number(costPerPassenger)) : existing.cost_per_passenger,
      instructions !== undefined ? String(instructions).trim() : existing.instructions,
      availableSeats !== undefined ? Math.min(Number(existing.total_capacity), Math.max(0, Number(availableSeats))) : existing.available_seats,
      rideId
    );

    const updated = db.prepare(`
      SELECT r.*, u.name AS driver_name, u.role AS driver_role, u.department AS driver_department
      FROM rides r JOIN users u ON r.driver_id = u.user_id WHERE r.ride_id = ?
    `).get(rideId) as Record<string, unknown>;
    res.json(mapRideRow(updated));
  } catch (err) {
    next(err);
  }
});

app.post('/api/rides/:rideId/cancel', (req, res, next) => {
  try {
    const claims = verifyToken(req.headers.authorization);
    const rideId = Number(req.params.rideId);
    const existing = db.prepare('SELECT * FROM rides WHERE ride_id = ?').get(rideId) as Record<string, unknown> | undefined;
    if (!existing) throw new HttpError(404, 'Ride not found.');
    if (claims.role !== 'ADMIN' && Number(existing.driver_id) !== claims.userId) {
      throw new HttpError(403, 'You are not authorized to cancel this ride.');
    }
    if (existing.status === 'COMPLETED') {
      throw new HttpError(400, 'Completed rides cannot be cancelled.');
    }

    const cancelTx = db.transaction(() => {
      db.prepare("UPDATE rides SET status = 'CANCELLED' WHERE ride_id = ?").run(rideId);
      db.prepare("UPDATE ride_requests SET status = 'CANCELLED', resolved_at = datetime('now') WHERE ride_id = ? AND status IN ('PENDING', 'APPROVED')").run(rideId);
      db.prepare("UPDATE bookings SET status = 'CANCELLED' WHERE ride_id = ? AND status = 'APPROVED'").run(rideId);
    });
    cancelTx();
    res.json({ rideId, status: 'CANCELLED' });
  } catch (err) {
    next(err);
  }
});

// Booking & Passenger Allocation Routes (Atomic Immediate Transaction)
app.post('/api/bookings/request', (req, res, next) => {
  try {
    const claims = verifyToken(req.headers.authorization);
    const rideId = Number(req.body.rideId);
    const seatsRequested = Math.max(1, Math.min(4, Number(req.body.seatsRequested) || 1));
    const pickupNote = String(req.body.pickupNote || '').trim();

    const ride = db.prepare('SELECT * FROM rides WHERE ride_id = ?').get(rideId) as Record<string, unknown> | undefined;
    if (!ride) throw new HttpError(404, 'Ride not found.');
    if (ride.status !== 'ACTIVE') throw new HttpError(400, 'This ride is no longer active.');
    if (Number(ride.driver_id) === claims.userId) throw new HttpError(400, 'You cannot request a seat on your own ride.');
    const departure = new Date(`${ride.ride_date}T${ride.departure_time}:00`);
    if (departure.getTime() < Date.now() - 60000) throw new HttpError(400, 'Cannot book a ride scheduled in the past.');
    if (Number(ride.available_seats) < seatsRequested) {
      throw new HttpError(409, 'Not enough available seats on this ride.');
    }

    const dup = db.prepare("SELECT request_id FROM ride_requests WHERE ride_id = ? AND passenger_id = ? AND status IN ('PENDING', 'APPROVED')").get(rideId, claims.userId);
    if (dup) throw new HttpError(409, 'You already have an active or pending request for this ride.');

    const user = hydrateSafeUser(claims.userId);
    const info = db.prepare(`
      INSERT INTO ride_requests (ride_id, passenger_id, seats_requested, pickup_note, priority_score, status)
      VALUES (?, ?, ?, ?, ?, 'PENDING')
    `).run(rideId, claims.userId, seatsRequested, pickupNote, user.priorityScore);

    const created = db.prepare(`
      SELECT rr.*, u.name AS passenger_name, u.role AS passenger_role, u.department AS passenger_department
      FROM ride_requests rr JOIN users u ON rr.passenger_id = u.user_id
      WHERE rr.request_id = ?
    `).get(info.lastInsertRowid);
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

app.get('/api/bookings/ride/:rideId/requests', (req, res, next) => {
  try {
    const claims = verifyToken(req.headers.authorization);
    const rideId = Number(req.params.rideId);
    const ride = db.prepare('SELECT driver_id FROM rides WHERE ride_id = ?').get(rideId) as { driver_id: number } | undefined;
    if (!ride) throw new HttpError(404, 'Ride not found.');
    if (claims.role !== 'ADMIN' && ride.driver_id !== claims.userId) {
      throw new HttpError(403, 'Only the ride owner can view passenger requests.');
    }
    const rows = db.prepare(`
      SELECT rr.*, u.name AS passenger_name, u.role AS passenger_role, u.department AS passenger_department
      FROM ride_requests rr JOIN users u ON rr.passenger_id = u.user_id
      WHERE rr.ride_id = ?
      ORDER BY rr.priority_score DESC, rr.requested_at ASC
    `).all(rideId);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// Transactional IMMEDIATE seat approval preventing final-seat overbooking
const approveTransaction = db.transaction((requestId: number, driverId: number) => {
  const reqRow = db.prepare('SELECT * FROM ride_requests WHERE request_id = ?').get(requestId) as Record<string, unknown> | undefined;
  if (!reqRow) throw new HttpError(404, 'Ride request not found.');
  if (reqRow.status !== 'PENDING') throw new HttpError(400, `Request is already ${String(reqRow.status).toLowerCase()}.`);

  const rideRow = db.prepare('SELECT * FROM rides WHERE ride_id = ?').get(reqRow.ride_id) as Record<string, unknown> | undefined;
  if (!rideRow) throw new HttpError(404, 'Ride not found.');
  if (Number(rideRow.driver_id) !== driverId) throw new HttpError(403, 'Only the ride owner can approve requests.');
  if (rideRow.status !== 'ACTIVE') throw new HttpError(400, 'Ride is not active.');

  const seatsReq = Number(reqRow.seats_requested);
  if (Number(rideRow.available_seats) < seatsReq) {
    throw new HttpError(409, `Insufficient seats remaining (${rideRow.available_seats} left, ${seatsReq} requested).`);
  }

  const upd = db.prepare('UPDATE rides SET available_seats = available_seats - ? WHERE ride_id = ? AND available_seats >= ?')
    .run(seatsReq, reqRow.ride_id, seatsReq);
  if (upd.changes === 0) {
    throw new HttpError(409, 'Concurrent seat allocation conflict: seats no longer available.');
  }

  db.prepare("UPDATE ride_requests SET status = 'APPROVED', resolved_at = datetime('now') WHERE request_id = ?").run(requestId);
  const totalFare = Math.round(Number(rideRow.cost_per_passenger) * seatsReq * 100) / 100;
  const bookingInfo = db.prepare(`
    INSERT INTO bookings (request_id, ride_id, passenger_id, seats_allocated, total_fare, status)
    VALUES (?, ?, ?, ?, ?, 'APPROVED')
  `).run(requestId, reqRow.ride_id, reqRow.passenger_id, seatsReq, totalFare);

  return db.prepare('SELECT * FROM bookings WHERE booking_id = ?').get(bookingInfo.lastInsertRowid);
});

app.post('/api/bookings/requests/:requestId/approve', (req, res, next) => {
  try {
    const claims = verifyToken(req.headers.authorization);
    const booking = approveTransaction.immediate(Number(req.params.requestId), claims.userId);
    res.json(booking);
  } catch (err) {
    next(err);
  }
});

app.post('/api/bookings/requests/:requestId/reject', (req, res, next) => {
  try {
    const claims = verifyToken(req.headers.authorization);
    const reqId = Number(req.params.requestId);
    const reqRow = db.prepare('SELECT ride_id, status FROM ride_requests WHERE request_id = ?').get(reqId) as { ride_id: number; status: string } | undefined;
    if (!reqRow) throw new HttpError(404, 'Ride request not found.');
    const ride = db.prepare('SELECT driver_id FROM rides WHERE ride_id = ?').get(reqRow.ride_id) as { driver_id: number };
    if (ride.driver_id !== claims.userId) throw new HttpError(403, 'Only the ride owner can reject requests.');
    db.prepare("UPDATE ride_requests SET status = 'REJECTED', resolved_at = datetime('now') WHERE request_id = ? AND status = 'PENDING'").run(reqId);
    res.json({ requestId: reqId, status: 'REJECTED' });
  } catch (err) {
    next(err);
  }
});

app.post('/api/bookings/:bookingId/cancel', (req, res, next) => {
  try {
    const claims = verifyToken(req.headers.authorization);
    const bookingId = Number(req.params.bookingId);
    const cancelBookingTx = db.transaction(() => {
      const b = db.prepare('SELECT * FROM bookings WHERE booking_id = ?').get(bookingId) as Record<string, unknown> | undefined;
      if (!b) throw new HttpError(404, 'Booking not found.');
      if (Number(b.passenger_id) !== claims.userId) throw new HttpError(403, 'You can only cancel your own bookings.');
      if (b.status !== 'APPROVED') throw new HttpError(400, 'Booking is already finalized.');
      db.prepare("UPDATE bookings SET status = 'CANCELLED' WHERE booking_id = ?").run(bookingId);
      db.prepare("UPDATE ride_requests SET status = 'CANCELLED', resolved_at = datetime('now') WHERE request_id = ?").run(b.request_id);
      db.prepare('UPDATE rides SET available_seats = MIN(total_capacity, available_seats + ?) WHERE ride_id = ?').run(b.seats_allocated, b.ride_id);
    });
    cancelBookingTx.immediate();
    res.json({ bookingId, status: 'CANCELLED' });
  } catch (err) {
    next(err);
  }
});

app.post('/api/bookings/ride/:rideId/complete', (req, res, next) => {
  try {
    const claims = verifyToken(req.headers.authorization);
    const rideId = Number(req.params.rideId);
    const completeTx = db.transaction(() => {
      const ride = db.prepare('SELECT * FROM rides WHERE ride_id = ?').get(rideId) as Record<string, unknown> | undefined;
      if (!ride) throw new HttpError(404, 'Ride not found.');
      if (claims.role !== 'ADMIN' && Number(ride.driver_id) !== claims.userId) {
        throw new HttpError(403, 'Only the driver or admin can mark a ride completed.');
      }
      if (ride.status !== 'ACTIVE') throw new HttpError(400, 'Only active rides can be completed.');

      const approved = db.prepare("SELECT * FROM bookings WHERE ride_id = ? AND status = 'APPROVED'").all(rideId) as Record<string, unknown>[];
      const uniquePassengers = new Set<number>();
      let seatsFilled = 0;
      for (const b of approved) {
        uniquePassengers.add(Number(b.passenger_id));
        seatsFilled += Number(b.seats_allocated);
      }
      const totalOccupants = 1 + Math.max(uniquePassengers.size, seatsFilled);
      const dist = Number(ride.distance_km);
      const vt = String(ride.vehicle_type);

      const consumed = calculateFuelConsumption(dist, vt);
      const saved = calculateFuelSavings(dist, totalOccupants, vt);
      const co2 = calculateCarbonSavings(saved);
      const avoided = Math.max(0, totalOccupants - 1);
      const costSaved = Math.round(saved * sustainabilityConfig.fuelPricePerLitre * 100) / 100;

      db.prepare("UPDATE rides SET status = 'COMPLETED' WHERE ride_id = ?").run(rideId);
      db.prepare("UPDATE bookings SET status = 'COMPLETED' WHERE ride_id = ? AND status = 'APPROVED'").run(rideId);
      db.prepare("UPDATE ride_requests SET status = 'COMPLETED', resolved_at = datetime('now') WHERE ride_id = ? AND status = 'APPROVED'").run(rideId);

      db.prepare(`
        INSERT INTO sustainability_records (
          ride_id, passenger_count, distance_km, fuel_consumed_litres,
          estimated_fuel_saved_litres, estimated_co2_avoided_kg, vehicles_avoided,
          estimated_cost_savings, calculation_basis, recorded_date
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'MODELED_BASELINE', ?)
        ON CONFLICT(ride_id) DO UPDATE SET
          passenger_count = excluded.passenger_count,
          estimated_fuel_saved_litres = excluded.estimated_fuel_saved_litres,
          estimated_co2_avoided_kg = excluded.estimated_co2_avoided_kg,
          vehicles_avoided = excluded.vehicles_avoided,
          estimated_cost_savings = excluded.estimated_cost_savings
      `).run(rideId, uniquePassengers.size, dist, consumed, saved, co2, avoided, costSaved, String(ride.ride_date));

      const insertHist = db.prepare(
        'INSERT INTO ride_history (ride_id, user_id, participation_role, ride_status, distance_km, fuel_consumed_litres, estimated_co2_saved_kg) VALUES (?, ?, ?, ?, ?, ?, ?)'
      );
      insertHist.run(rideId, ride.driver_id, 'DRIVER', 'COMPLETED', dist, consumed, co2);
      for (const pid of uniquePassengers) {
        insertHist.run(rideId, pid, 'PASSENGER', 'COMPLETED', dist, consumed, co2);
      }

      return db.prepare('SELECT * FROM sustainability_records WHERE ride_id = ?').get(rideId);
    });

    const record = completeTx.immediate();
    res.json(record);
  } catch (err) {
    next(err);
  }
});

app.get('/api/bookings/my', (req, res, next) => {
  try {
    const claims = verifyToken(req.headers.authorization);
    const requests = db.prepare(`
      SELECT rr.*, r.start_location, r.destination, r.ride_date, r.departure_time, r.cost_per_passenger,
             r.distance_km, r.distance_source, r.vehicle_type, r.status AS ride_status, u.name AS driver_name
      FROM ride_requests rr
      JOIN rides r ON rr.ride_id = r.ride_id
      JOIN users u ON r.driver_id = u.user_id
      WHERE rr.passenger_id = ?
      ORDER BY rr.requested_at DESC
    `).all(claims.userId);

    const bookings = db.prepare(`
      SELECT b.*, r.start_location, r.destination, r.ride_date, r.departure_time,
             r.distance_km, r.distance_source, r.vehicle_type, r.status AS ride_status, u.name AS driver_name
      FROM bookings b
      JOIN rides r ON b.ride_id = r.ride_id
      JOIN users u ON r.driver_id = u.user_id
      WHERE b.passenger_id = ?
      ORDER BY b.allocated_at DESC
    `).all(claims.userId);

    const history = db.prepare(`
      SELECT h.*, r.start_location, r.destination, r.ride_date, r.departure_time, r.vehicle_type, r.distance_source
      FROM ride_history h
      JOIN rides r ON h.ride_id = r.ride_id
      WHERE h.user_id = ?
      ORDER BY h.recorded_at DESC
    `).all(claims.userId);

    res.json({ requests, bookings, history });
  } catch (err) {
    next(err);
  }
});

// Analytics & Routing Routes
app.get('/api/analytics/summary', (_req, res) => {
  const totalUsers = (db.prepare('SELECT COUNT(*) AS cnt FROM users WHERE active = 1').get() as { cnt: number }).cnt;
  const allRides = db.prepare('SELECT * FROM rides').all() as Record<string, unknown>[];
  const sustainRows = db.prepare('SELECT * FROM sustainability_records ORDER BY recorded_date ASC').all() as Record<string, unknown>[];

  const activeRides = allRides.filter((r) => r.status === 'ACTIVE').length;
  const availableSeats = allRides.filter((r) => r.status === 'ACTIVE').reduce((acc, r) => acc + Number(r.available_seats), 0);
  const completedRides = allRides.filter((r) => r.status === 'COMPLETED').length;

  const totalDistanceKm = Math.round(sustainRows.reduce((a, r) => a + Number(r.distance_km), 0) * 100) / 100;
  const estimatedFuelSavedLitres = Math.round(sustainRows.reduce((a, r) => a + Number(r.estimated_fuel_saved_litres), 0) * 100) / 100;
  const estimatedCo2AvoidedKg = Math.round(sustainRows.reduce((a, r) => a + Number(r.estimated_co2_avoided_kg), 0) * 100) / 100;
  const estimatedCostSavings = Math.round(sustainRows.reduce((a, r) => a + Number(r.estimated_cost_savings), 0) * 100) / 100;
  const individualVehiclesAvoided = sustainRows.reduce((a, r) => a + Number(r.vehicles_avoided), 0);
  const totalPassengersShared = sustainRows.reduce((a, r) => a + Number(r.passenger_count), 0);

  // Build 6-month trend buckets
  const now = new Date();
  const monthlyTrends = [];
  for (let i = 5; i >= 0; i--) {
    const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const ym = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
    const label = dt.toLocaleString('en-US', { month: 'short', year: 'numeric' });
    const bucket = sustainRows.filter((r) => String(r.recorded_date).startsWith(ym));
    monthlyTrends.push({
      monthLabel: label,
      sharedRides: bucket.length,
      individualVehicleTripsAvoided: bucket.reduce((a, r) => a + Number(r.vehicles_avoided), 0),
      estimatedFuelSavedLitres: Math.round(bucket.reduce((a, r) => a + Number(r.estimated_fuel_saved_litres), 0) * 100) / 100,
      estimatedCo2AvoidedKg: Math.round(bucket.reduce((a, r) => a + Number(r.estimated_co2_avoided_kg), 0) * 100) / 100,
      totalDistanceKm: Math.round(bucket.reduce((a, r) => a + Number(r.distance_km), 0) * 100) / 100,
    });
  }

  const categoryCounts: Record<string, number> = { HATCHBACK: 0, SEDAN: 0, SUV: 0, EV: 0, TWO_WHEELER: 0 };
  for (const r of allRides) {
    const vt = String(r.vehicle_type || 'HATCHBACK');
    categoryCounts[vt] = (categoryCounts[vt] || 0) + 1;
  }

  res.json({
    totalUsers,
    activeRides,
    availableSeats,
    completedRides,
    totalDistanceKm,
    estimatedFuelSavedLitres,
    estimatedCo2AvoidedKg,
    estimatedCostSavings,
    individualVehiclesAvoided,
    totalPassengersShared,
    config: sustainabilityConfig,
    vehicleBreakdown: categoryCounts,
    vehicleRegistry: VEHICLE_TYPES.map((t, i) => ({
      type: t,
      mileageKmPerLitre: MILEAGE_KM_PER_LITRE[i],
      emissionFactorKgPerLitre: EMISSION_FACTOR_KG_PER_LITRE[i],
      count: categoryCounts[t] || 0,
    })),
    methodologyNote: 'Measured ride distances and seat counts paired with modeled single-occupancy baseline fuel & CO2 savings.',
    monthlyTrends,
  });
});

app.post('/api/analytics/config', (req, res, next) => {
  try {
    const claims = verifyToken(req.headers.authorization);
    if (claims.role !== 'ADMIN' && claims.role !== 'FACULTY') {
      throw new HttpError(403, 'Only faculty or administrators can adjust sustainability assumptions.');
    }
    const { fuelPricePerLitre, individualVehicleOccupancy } = req.body;
    if (fuelPricePerLitre !== undefined && Number(fuelPricePerLitre) > 0) {
      sustainabilityConfig.fuelPricePerLitre = Number(fuelPricePerLitre);
    }
    if (individualVehicleOccupancy !== undefined && Number(individualVehicleOccupancy) >= 1 && Number(individualVehicleOccupancy) <= 2.5) {
      sustainabilityConfig.individualVehicleOccupancy = Number(individualVehicleOccupancy);
    }
    res.json(sustainabilityConfig);
  } catch (err) {
    next(err);
  }
});

app.get('/api/analytics/estimate-route', async (req, res, next) => {
  try {
    const startLat = Number(req.query.startLat) || 12.9784;
    const startLng = Number(req.query.startLng) || 77.6408;
    const destLat = Number(req.query.destLat) || 12.9237;
    const destLng = Number(req.query.destLng) || 77.4987;
    const vehicleType = String(req.query.vehicleType || 'HATCHBACK').toUpperCase();

    const route = await computeRouteDistance(startLat, startLng, destLat, destLng, vehicleType);
    const estimatedFuelLitres = calculateFuelConsumption(route.distanceKm, vehicleType);
    const estimatedFuelCost = Math.round(estimatedFuelLitres * sustainabilityConfig.fuelPricePerLitre * 100) / 100;

    res.json({
      ...route,
      mileageKmPerLitre: getMileage(vehicleType),
      estimatedFuelLitres,
      estimatedFuelCost,
      fuelPricePerLitre: sustainabilityConfig.fuelPricePerLitre,
    });
  } catch (err) {
    next(err);
  }
});

app.get('/api/analytics/reports/csv', (req, res) => {
  const driverId = req.query.driverId ? Number(req.query.driverId) : null;
  const rows = db.prepare(`
    SELECT sr.*, r.start_location, r.destination, r.driver_id, u.name AS driver_name
    FROM sustainability_records sr
    JOIN rides r ON sr.ride_id = r.ride_id
    JOIN users u ON r.driver_id = u.user_id
    ORDER BY sr.recorded_date DESC
  `).all() as Record<string, unknown>[];

  const filtered = driverId ? rows.filter((r) => Number(r.driver_id) === driverId) : rows;
  const lines = [
    'Record ID,Ride ID,Driver,Route,Date,Passengers,Distance (km),Fuel Consumed (L),Estimated Fuel Saved (L),Estimated CO2 Avoided (kg),Vehicles Avoided,Estimated Cost Savings (INR),Basis',
  ];
  for (const r of filtered) {
    const route = `${r.start_location} to ${r.destination}`.replace(/,/g, ' ');
    const driver = String(r.driver_name).replace(/,/g, ' ');
    lines.push(
      `${r.record_id},${r.ride_id},${driver},${route},${r.recorded_date},${r.passenger_count},${r.distance_km},${r.fuel_consumed_litres},${r.estimated_fuel_saved_litres},${r.estimated_co2_avoided_kg},${r.vehicles_avoided},${r.estimated_cost_savings},${r.calculation_basis}`
    );
  }

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="ecoride-sustainability-report.csv"');
  res.send(lines.join('\n'));
});

// Admin Routes
app.get('/api/admin/users', (req, res, next) => {
  try {
    const claims = verifyToken(req.headers.authorization);
    if (claims.role !== 'ADMIN') throw new HttpError(403, 'Administrator privileges required.');
    const ids = db.prepare('SELECT user_id FROM users ORDER BY created_at DESC').all() as { user_id: number }[];
    res.json(ids.map((row) => hydrateSafeUser(row.user_id)));
  } catch (err) {
    next(err);
  }
});

app.patch('/api/admin/users/:userId/status', (req, res, next) => {
  try {
    const claims = verifyToken(req.headers.authorization);
    if (claims.role !== 'ADMIN') throw new HttpError(403, 'Administrator privileges required.');
    const targetId = Number(req.params.userId);
    const active = req.body.active ? 1 : 0;
    const upd = db.prepare('UPDATE users SET active = ? WHERE user_id = ?').run(active, targetId);
    if (upd.changes === 0) throw new HttpError(404, 'User not found.');
    res.json({ userId: targetId, active: Boolean(active) });
  } catch (err) {
    next(err);
  }
});

app.get('/api/admin/rides', (req, res, next) => {
  try {
    const claims = verifyToken(req.headers.authorization);
    if (claims.role !== 'ADMIN') throw new HttpError(403, 'Administrator privileges required.');
    const rows = db.prepare(`
      SELECT r.*, u.name AS driver_name, u.role AS driver_role, u.department AS driver_department
      FROM rides r JOIN users u ON r.driver_id = u.user_id
      ORDER BY r.ride_date DESC, r.departure_time DESC
    `).all() as Record<string, unknown>[];
    res.json(rows.map(mapRideRow));
  } catch (err) {
    next(err);
  }
});

// Error Middleware
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message, status: err.status });
    return;
  }
  console.error('Server error:', err);
  res.status(500).json({ error: 'An internal server error occurred.', status: 500 });
});

async function start() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EcoRide full-stack server running on http://localhost:${PORT}`);
  });
}

start();
