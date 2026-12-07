-- EcoRide Sample Campus Data (passwords use BCrypt hash for "Campus@2026")
INSERT IGNORE INTO users (user_id, name, email, password_hash, phone_number, department, role, active) VALUES
(1, 'Aarav Kulkarni', 'aarav.k@campus.edu', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', '+91-98450-11223', 'Computer Science', 'STUDENT', TRUE),
(2, 'Dr. Meera Deshmukh', 'meera.d@campus.edu', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', '+91-98450-33445', 'Environmental Engineering', 'FACULTY', TRUE),
(3, 'Rohan Verma', 'rohan.v@campus.edu', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', '+91-98450-55667', 'Mechanical Engineering', 'STUDENT', TRUE),
(4, 'Ananya Nair', 'ananya.n@campus.edu', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', '+91-98450-77889', 'Architecture', 'STUDENT', TRUE),
(5, 'Prof. Vikram Rao', 'vikram.r@campus.edu', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', '+91-98450-99001', 'Electronics & Comm', 'FACULTY', TRUE),
(6, 'Campus Mobility Admin', 'admin@campus.edu', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', '+91-80-2200-4400', 'Transport & Sustainability', 'ADMIN', TRUE);

INSERT IGNORE INTO student_details (user_id, usn, semester, residential_zone) VALUES
(1, '1RV23CS014', 6, 'Indiranagar'),
(3, '1RV23ME042', 6, 'Jayanagar'),
(4, '1RV24AR009', 4, 'Koramangala');

INSERT IGNORE INTO faculty_details (user_id, faculty_id, designation, office_block) VALUES
(2, 'FAC-ENV-108', 'Associate Professor', 'Green Tech Block'),
(5, 'FAC-ECE-204', 'Professor', 'Engineering Block C');

INSERT IGNORE INTO vehicles (vehicle_id, owner_id, vehicle_type, registration_number, total_capacity, mileage_km_per_litre) VALUES
(1, 2, 'EV', 'KA-05-EV-4821', 4, 42.00),
(2, 1, 'HATCHBACK', 'KA-03-MR-7740', 4, 18.50),
(3, 5, 'SEDAN', 'KA-01-NA-9132', 4, 15.80),
(4, 3, 'TWO_WHEELER', 'KA-05-JK-3318', 1, 48.00);

INSERT IGNORE INTO rides (ride_id, driver_id, vehicle_id, start_location, destination, start_lat, start_lng, dest_lat, dest_lng, ride_date, departure_time, vehicle_type, vehicle_reg_number, total_capacity, available_seats, cost_per_passenger, distance_km, distance_source, estimated_duration_minutes, instructions, status) VALUES
(1, 2, 1, 'Indiranagar Metro Gate', 'Main Campus East Gate', 12.978400, 77.640800, 12.923700, 77.498700, DATE_ADD(CURDATE(), INTERVAL 1 DAY), '08:15:00', 'EV', 'KA-05-EV-4821', 4, 2, 45.00, 18.40, 'ESTIMATED_FALLBACK', 38, 'Leaving promptly at 08:15 near CMH Road exit.', 'ACTIVE'),
(2, 1, 2, 'Koramangala 4th Block', 'Main Campus East Gate', 12.935200, 77.624500, 12.923700, 77.498700, DATE_ADD(CURDATE(), INTERVAL 1 DAY), '08:40:00', 'HATCHBACK', 'KA-03-MR-7740', 3, 2, 55.00, 15.10, 'ESTIMATED_FALLBACK', 32, 'Pickups along Inner Ring Road and Silk Board.', 'ACTIVE'),
(3, 5, 3, 'Jayanagar 4th Block', 'Engineering Block C', 12.929900, 77.582400, 12.924200, 77.499200, DATE_ADD(CURDATE(), INTERVAL 2 DAY), '09:00:00', 'SEDAN', 'KA-01-NA-9132', 4, 3, 40.00, 11.20, 'ESTIMATED_FALLBACK', 26, 'Quiet morning commute; AC on.', 'ACTIVE'),
(4, 2, 1, 'Main Campus East Gate', 'Indiranagar Metro Gate', 12.923700, 77.498700, 12.978400, 77.640800, DATE_SUB(CURDATE(), INTERVAL 4 DAY), '17:30:00', 'EV', 'KA-05-EV-4821', 4, 1, 45.00, 18.40, 'OSRM_ROUTED', 40, 'Evening return trip.', 'COMPLETED'),
(5, 1, 2, 'Whitefield ITPL', 'Main Campus East Gate', 12.985000, 77.736600, 12.923700, 77.498700, DATE_SUB(CURDATE(), INTERVAL 12 DAY), '07:50:00', 'HATCHBACK', 'KA-03-MR-7740', 3, 0, 70.00, 27.60, 'OSRM_ROUTED', 55, 'Direct ORR route.', 'COMPLETED');

INSERT IGNORE INTO ride_requests (request_id, ride_id, passenger_id, seats_requested, pickup_note, priority_score, status) VALUES
(1, 1, 3, 1, 'Near Domlur flyover bus stop', 55, 'APPROVED'),
(2, 1, 4, 1, 'Trinity circle metro exit', 60, 'APPROVED'),
(3, 2, 4, 1, 'Sony World signal', 60, 'PENDING'),
(4, 4, 1, 1, 'East Gate parking bay', 55, 'COMPLETED'),
(5, 4, 3, 2, 'East Gate parking bay', 55, 'COMPLETED'),
(6, 5, 4, 1, 'Marathahalli bridge', 60, 'COMPLETED');

INSERT IGNORE INTO bookings (booking_id, request_id, ride_id, passenger_id, seats_allocated, total_fare, status) VALUES
(1, 1, 1, 3, 1, 45.00, 'APPROVED'),
(2, 2, 1, 4, 1, 45.00, 'APPROVED'),
(3, 4, 4, 1, 1, 45.00, 'COMPLETED'),
(4, 5, 4, 3, 2, 90.00, 'COMPLETED'),
(5, 6, 5, 4, 1, 70.00, 'COMPLETED');

INSERT IGNORE INTO sustainability_records (record_id, ride_id, passenger_count, distance_km, fuel_consumed_litres, estimated_fuel_saved_litres, estimated_co2_avoided_kg, vehicles_avoided, estimated_cost_savings, calculation_basis, recorded_date) VALUES
(1, 4, 3, 18.40, 0.438, 2.944, 6.801, 2, 301.76, 'MODELED_BASELINE', DATE_SUB(CURDATE(), INTERVAL 4 DAY)),
(2, 5, 3, 27.60, 1.492, 2.984, 6.893, 2, 305.86, 'MODELED_BASELINE', DATE_SUB(CURDATE(), INTERVAL 12 DAY));
