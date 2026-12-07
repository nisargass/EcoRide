# EcoRide – Sustainable Campus Carpool Management System

EcoRide coordinates shared daily commuting among university students and faculty members to reduce single-occupancy vehicles entering campus, lower fuel expenses, and quantify modeled CO2 and fuel reductions.

## Repository Structure

```text
ecoride/
├── backend/                  # Java 21 + Spring Boot 3 + Spring JDBC + MySQL REST API
│   ├── pom.xml
│   └── src/main/
│       ├── java/com/ecoride/
│       │   ├── analytics/    # ExecutorService concurrent analytics engine
│       │   ├── config/       # CORS configuration
│       │   ├── controller/   # REST controllers
│       │   ├── dao/          # Spring JDBC & transactional FOR UPDATE DAOs
│       │   ├── exception/    # Custom exceptions & @RestControllerAdvice
│       │   ├── interfaces/   # RideOperations & SustainabilityCalculator
│       │   ├── model/        # User -> Student/Faculty, Ride, Booking, SustainabilityRecord
│       │   ├── service/      # Business logic & CSV reporting
│       │   └── utility/      # Arrays registry, BCrypt hashing, OSRM routing, HMAC tokens
│       └── resources/
│           ├── application.properties
│           ├── schema.sql    # Normalized 9-table MySQL schema
│           └── data.sql      # Sample campus users, vehicles, rides, bookings
├── javafx-admin/             # Standalone JavaFX 21 Desktop Admin Console
│   ├── pom.xml
│   └── src/main/java/com/ecoride/javafx/
└── frontend/                 # Standalone HTML5 / CSS3 / Vanilla JS + Leaflet + Chart.js
```

## Prerequisites (Local Java & MySQL Deployment)

- **Java Development Kit (JDK) 21+**
- **Apache Maven 3.9+**
- **MySQL 8.0+**

## 1. MySQL Database Setup

```sql
CREATE DATABASE ecoride_db;
CREATE USER 'ecoride_user'@'localhost' IDENTIFIED BY 'YOUR_STRONG_PASSWORD';
GRANT ALL PRIVILEGES ON ecoride_db.* TO 'ecoride_user'@'localhost';
FLUSH PRIVILEGES;
```

Set environment variables before launching the backend:

```bash
export ECORIDE_DB_PASSWORD="YOUR_STRONG_PASSWORD"
export ECORIDE_TOKEN_SECRET="replace-with-a-32-byte-random-secret-key"
```

Spring Boot automatically executes `schema.sql` and `data.sql` on startup (`spring.sql.init.mode=always`).

## 2. Running the Java Spring Boot Backend

```bash
cd ecoride/backend
mvn clean spring-boot:run
```

The REST API starts on `http://localhost:8080`.

## 3. Running the Standalone Web Frontend

Serve `ecoride/frontend` using any static HTTP server:

```bash
cd ecoride/frontend
python3 -m http.server 5500
```

Open `http://localhost:5500/index.html`.

## 4. Running the JavaFX Desktop Admin Console

Ensure the Spring Boot backend is running on port `8080`, then launch:

```bash
cd ecoride/javafx-admin
mvn javafx:run
```

Sign in with the seeded administrator account (`admin@campus.edu` / `Campus@2026`).

## Sample Accounts (Seeded in `data.sql`)

| Role | Email | Password |
| :--- | :--- | :--- |
| Student | `aarav.k@campus.edu` | `Campus@2026` |
| Faculty | `meera.d@campus.edu` | `Campus@2026` |
| Admin | `admin@campus.edu` | `Campus@2026` |

## REST API Endpoints

- `POST /api/auth/register` — Register Student or Faculty user
- `POST /api/auth/login` — Authenticate and receive HMAC-SHA256 Bearer token
- `GET /api/auth/me` — Fetch authenticated profile
- `PUT /api/auth/me` — Update profile details
- `GET /api/rides` — Search active rides (`startLocation`, `destination`, `rideDate`, `earliestTime`, `minSeats`, `vehicleType`)
- `GET /api/rides/{rideId}` — View ride details and approved passengers
- `GET /api/rides/my-published` — List rides offered by authenticated driver
- `POST /api/rides` — Publish a new ride (computes OSRM route or clearly labelled Haversine fallback)
- `PUT /api/rides/{rideId}` — Edit active ride (owner only)
- `POST /api/rides/{rideId}/cancel` — Cancel ride (owner or admin)
- `POST /api/bookings/request` — Request seats on an active ride
- `GET /api/bookings/ride/{rideId}/requests` — Prioritized passenger request queue (`PriorityQueue`)
- `POST /api/bookings/requests/{requestId}/approve` — Transactional `FOR UPDATE` seat allocation
- `POST /api/bookings/requests/{requestId}/reject` — Reject request
- `POST /api/bookings/{bookingId}/cancel` — Cancel confirmed booking and restore seat count
- `POST /api/bookings/ride/{rideId}/complete` — Complete ride and persist sustainability record
- `GET /api/bookings/my` — Retrieve passenger requests, confirmed bookings, and history
- `GET /api/analytics/summary` — Concurrent dashboard & sustainability summary
- `GET /api/analytics/estimate-route` — Route distance, duration, and fuel cost preview
- `GET /api/analytics/reports/csv` — Download sustainability report CSV
- `GET /api/admin/users` — List all campus accounts (Admin only)
- `PATCH /api/admin/users/{userId}/status` — Activate/suspend account (Admin only)
- `GET /api/admin/rides` — List all rides (Admin only)
