# EcoRide – Mandatory Java Concept Mapping & Architecture Reference

## 1. Mandatory Java Concept Mapping

| Java Concept | Class / File | Actual Implementation |
| :--- | :--- | :--- |
| **Inheritance** | `ecoride/backend/src/main/java/com/ecoride/model/User.java`, `Student.java`, `Faculty.java` | `User` defines shared fields (`userId`, `name`, `email`, `passwordHash`, `phoneNumber`, `department`, `role`) and base methods. `Student extends User` adds `usn`, `semester`, and `residentialZone`. `Faculty extends User` adds `facultyId`, `designation`, and `officeBlock`. |
| **Interfaces** | `ecoride/backend/src/main/java/com/ecoride/interfaces/RideOperations.java`, `SustainabilityCalculator.java` | `RideOperations` declares `createRide()`, `updateRide()`, `cancelRide()`, and `searchRides()`. `SustainabilityCalculator` declares `calculateFuelConsumption()`, `calculateFuelSavings()`, and `calculateCarbonSavings()`. Both are implemented in dedicated service classes (`RideServiceImpl`, `SustainabilityServiceImpl`). |
| **Polymorphism** | `AuthService.java`, `RideController.java`, `AnalyticsController.java`, `UserDao.java` | Runtime polymorphism via `User newUser = isFaculty ? new Faculty(...) : new Student(...)` invoking overridden `validateInstitutionalId()`, `getPriorityScore()`, `getMaxMonthlyBookingAllowance()`, and `getRoleSummary()`. Interface polymorphism via `RideOperations` injected in `RideController` and `SustainabilityCalculator` injected in `BookingService` and `AnalyticsController`. |
| **Arrays** | `ecoride/backend/src/main/java/com/ecoride/utility/VehicleMetricsRegistry.java` | Uses fixed-size parallel arrays `VEHICLE_TYPES[]`, `MILEAGE_KM_PER_LITRE[]`, `EMISSION_FACTOR_KG_PER_LITRE[]`, and `AVERAGE_SPEED_KMH[]`. Implements array-processing methods `computeWeightedFleetMileage(int[] categoryRideCounts)`, `getVehicleTypesSortedByEfficiency()`, and `computeCumulativeMonthlyTotals(double[])`. |
| **Collections** | `RideServiceImpl.java`, `BookingService.java`, `UserDao.java`, `ConcurrentAnalyticsEngine.java` | `ArrayList` for search results and monthly buckets; `HashMap<Long, User>` in `UserDao.findAllAsMap()` for O(1) driver department enrichment; `HashSet<Long>` in `BookingService.completeRide()` to track unique co-passengers; `PriorityQueue<RideRequest>` in `BookingService.getPrioritizedRequestsForRide()` ordering requests by polymorphic `priorityScore` and timestamp; Stream API for filtering upcoming/past rides and summing sustainability records. |
| **Date-Time API** | `RideServiceImpl.java`, `BookingService.java`, `ConcurrentAnalyticsEngine.java` | Uses `LocalDate`, `LocalTime`, `LocalDateTime`, `DateTimeFormatter`, `YearMonth`, and `Duration` for ride scheduling validation (`validateScheduleInFuture`), rejecting rides in the past, filtering upcoming vs. past rides, calculating arrival windows (`Duration.ofMinutes`), and grouping 6-month analytics trends. |
| **Multithreading** | `ecoride/backend/src/main/java/com/ecoride/analytics/ConcurrentAnalyticsEngine.java` | Uses `ExecutorService` (`Executors.newFixedThreadPool(4)`), `Callable<MonthlyPoint>`, `Future<>`, and thread-safe `ConcurrentHashMap<YearMonth, MonthlyPoint>` to compute 6 monthly sustainability buckets and fleet category counts concurrently. |
| **Custom Exceptions** | `ecoride/backend/src/main/java/com/ecoride/exception/*.java` | Implements `UserNotFoundException`, `RideNotFoundException`, `InsufficientSeatsException`, `DuplicateBookingException`, `InvalidRideException`, and `UnauthorizedRideOperationException`, mapped to structured HTTP 404/409/400/403 JSON responses in `GlobalExceptionHandler` (`@RestControllerAdvice`). |
| **JDBC** | `ecoride/backend/src/main/java/com/ecoride/dao/*.java`, `schema.sql` | Uses Spring `JdbcTemplate`, `DataSource`, and `PreparedStatement` parameterized SQL across all 9 tables (`users`, `student_details`, `faculty_details`, `vehicles`, `rides`, `ride_requests`, `bookings`, `ride_history`, `sustainability_records`). `BookingDao.approveRequestWithLock()` manages an explicit `Connection` transaction (`setAutoCommit(false)`, `TRANSACTION_REPEATABLE_READ`, `SELECT ... FOR UPDATE`, `commit`/`rollback`) to prevent final-seat overbooking. |
| **JavaFX** | `ecoride/javafx-admin/src/main/java/com/ecoride/javafx/` | Separate Maven desktop module (`EcoRideAdminApp`, `AdminDashboardController`, `ApiClientService`) using `Stage`, `Scene`, `BorderPane`, `VBox`, `HBox`, `TabPane`, `TableView`, `TextField`, `PasswordField`, `Button`, `Label`, `Alert`, and `FileChooser`, connected to the Spring Boot REST API. |

---

## 2. Database Relationships (`schema.sql`)

- `users (1) ── (0..1) student_details` via `student_details.user_id → users.user_id`
- `users (1) ── (0..1) faculty_details` via `faculty_details.user_id → users.user_id`
- `users (1) ── (0..N) vehicles` via `vehicles.owner_id → users.user_id`
- `users (1) ── (0..N) rides` (driver) via `rides.driver_id → users.user_id`
- `vehicles (1) ── (0..N) rides` via `rides.vehicle_id → vehicles.vehicle_id`
- `rides (1) ── (0..N) ride_requests` & `users (1) ── (0..N) ride_requests` with `UNIQUE (ride_id, passenger_id)`
- `ride_requests (1) ── (0..1) bookings`, `rides (1) ── (0..N) bookings`, `users (1) ── (0..N) bookings`
- `rides (1) ── (0..N) ride_history` & `users (1) ── (0..N) ride_history`
- `rides (1) ── (0..1) sustainability_records` via `sustainability_records.ride_id → rides.ride_id`

---

## 3. REST API Summary

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register Student or Faculty account |
| `POST` | `/api/auth/login` | Public | Authenticate user & issue Bearer token |
| `GET` | `/api/auth/me` | Bearer | Fetch current user profile |
| `PUT` | `/api/auth/me` | Bearer | Update user profile fields |
| `GET` | `/api/rides` | Public | Dynamic SQL search across active rides |
| `GET` | `/api/rides/{rideId}` | Public | Ride details & approved co-passengers |
| `GET` | `/api/rides/my-published` | Bearer | List rides published by current user |
| `POST` | `/api/rides` | Bearer | Publish a new ride with OSRM/fallback distance |
| `PUT` | `/api/rides/{rideId}` | Bearer | Edit active ride (owner only) |
| `POST` | `/api/rides/{rideId}/cancel` | Bearer | Cancel ride (owner or admin) |
| `POST` | `/api/bookings/request` | Bearer | Submit seat request on active ride |
| `GET` | `/api/bookings/ride/{rideId}/requests` | Bearer | Prioritized request queue for ride owner |
| `POST` | `/api/bookings/requests/{requestId}/approve` | Bearer | Transactional seat approval & booking creation |
| `POST` | `/api/bookings/requests/{requestId}/reject` | Bearer | Reject pending request |
| `POST` | `/api/bookings/{bookingId}/cancel` | Bearer | Cancel approved booking & restore seat |
| `POST` | `/api/bookings/ride/{rideId}/complete` | Bearer | Mark ride completed & persist sustainability impact |
| `GET` | `/api/bookings/my` | Bearer | Fetch passenger requests, bookings, and ride history |
| `GET` | `/api/analytics/summary` | Public | Dashboard KPIs & 6-month sustainability trends |
| `GET` | `/api/analytics/estimate-route` | Public | Route distance, duration, and fuel estimate |
| `GET` | `/api/analytics/reports/csv` | Public | Export campus or driver CSV report |
| `GET` | `/api/admin/users` | Admin | List all user accounts |
| `PATCH` | `/api/admin/users/{userId}/status` | Admin | Activate or suspend a user account |
| `GET` | `/api/admin/rides` | Admin | List all system rides |
