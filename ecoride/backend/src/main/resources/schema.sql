-- EcoRide: Sustainable Campus Carpool Management System
-- Normalized MySQL 8.x Schema

CREATE DATABASE IF NOT EXISTS ecoride_db;
USE ecoride_db;

CREATE TABLE IF NOT EXISTS users (
    user_id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(160) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    phone_number VARCHAR(24) NOT NULL,
    department VARCHAR(100) NOT NULL,
    role ENUM('STUDENT', 'FACULTY', 'ADMIN') NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_users_role (role),
    INDEX idx_users_department (department)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS student_details (
    user_id BIGINT PRIMARY KEY,
    usn VARCHAR(40) NOT NULL UNIQUE,
    semester INT NOT NULL DEFAULT 1,
    residential_zone VARCHAR(100) NOT NULL DEFAULT 'City Center',
    CONSTRAINT fk_student_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS faculty_details (
    user_id BIGINT PRIMARY KEY,
    faculty_id VARCHAR(40) NOT NULL UNIQUE,
    designation VARCHAR(100) NOT NULL DEFAULT 'Assistant Professor',
    office_block VARCHAR(80) NOT NULL DEFAULT 'Academic Block A',
    CONSTRAINT fk_faculty_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS vehicles (
    vehicle_id BIGINT AUTO_INCREMENT PRIMARY KEY,
    owner_id BIGINT NOT NULL,
    vehicle_type ENUM('HATCHBACK', 'SEDAN', 'SUV', 'EV', 'TWO_WHEELER') NOT NULL,
    registration_number VARCHAR(32) NOT NULL UNIQUE,
    total_capacity INT NOT NULL,
    mileage_km_per_litre DECIMAL(6, 2) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_vehicle_owner FOREIGN KEY (owner_id) REFERENCES users(user_id) ON DELETE CASCADE,
    INDEX idx_vehicles_owner (owner_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS rides (
    ride_id BIGINT AUTO_INCREMENT PRIMARY KEY,
    driver_id BIGINT NOT NULL,
    vehicle_id BIGINT NULL,
    start_location VARCHAR(160) NOT NULL,
    destination VARCHAR(160) NOT NULL,
    start_lat DECIMAL(9, 6) NOT NULL,
    start_lng DECIMAL(9, 6) NOT NULL,
    dest_lat DECIMAL(9, 6) NOT NULL,
    dest_lng DECIMAL(9, 6) NOT NULL,
    ride_date DATE NOT NULL,
    departure_time TIME NOT NULL,
    vehicle_type ENUM('HATCHBACK', 'SEDAN', 'SUV', 'EV', 'TWO_WHEELER') NOT NULL,
    vehicle_reg_number VARCHAR(32) NOT NULL,
    total_capacity INT NOT NULL,
    available_seats INT NOT NULL,
    cost_per_passenger DECIMAL(8, 2) NOT NULL,
    distance_km DECIMAL(8, 2) NOT NULL,
    distance_source ENUM('OSRM_ROUTED', 'ESTIMATED_FALLBACK') NOT NULL DEFAULT 'ESTIMATED_FALLBACK',
    estimated_duration_minutes INT NOT NULL DEFAULT 25,
    instructions VARCHAR(500) NULL,
    status ENUM('ACTIVE', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_ride_driver FOREIGN KEY (driver_id) REFERENCES users(user_id) ON DELETE CASCADE,
    CONSTRAINT fk_ride_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(vehicle_id) ON DELETE SET NULL,
    CONSTRAINT chk_seats_non_negative CHECK (available_seats >= 0 AND available_seats <= total_capacity),
    INDEX idx_rides_search (status, ride_date, start_location, destination),
    INDEX idx_rides_driver (driver_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS ride_requests (
    request_id BIGINT AUTO_INCREMENT PRIMARY KEY,
    ride_id BIGINT NOT NULL,
    passenger_id BIGINT NOT NULL,
    seats_requested INT NOT NULL DEFAULT 1,
    pickup_note VARCHAR(255) NULL,
    priority_score INT NOT NULL DEFAULT 50,
    status ENUM('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED', 'COMPLETED') NOT NULL DEFAULT 'PENDING',
    requested_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    resolved_at TIMESTAMP NULL,
    CONSTRAINT fk_req_ride FOREIGN KEY (ride_id) REFERENCES rides(ride_id) ON DELETE CASCADE,
    CONSTRAINT fk_req_passenger FOREIGN KEY (passenger_id) REFERENCES users(user_id) ON DELETE CASCADE,
    UNIQUE KEY uk_ride_passenger (ride_id, passenger_id),
    INDEX idx_req_ride_status (ride_id, status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS bookings (
    booking_id BIGINT AUTO_INCREMENT PRIMARY KEY,
    request_id BIGINT NOT NULL UNIQUE,
    ride_id BIGINT NOT NULL,
    passenger_id BIGINT NOT NULL,
    seats_allocated INT NOT NULL DEFAULT 1,
    total_fare DECIMAL(8, 2) NOT NULL,
    status ENUM('APPROVED', 'CANCELLED', 'COMPLETED') NOT NULL DEFAULT 'APPROVED',
    allocated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_booking_req FOREIGN KEY (request_id) REFERENCES ride_requests(request_id) ON DELETE CASCADE,
    CONSTRAINT fk_booking_ride FOREIGN KEY (ride_id) REFERENCES rides(ride_id) ON DELETE CASCADE,
    CONSTRAINT fk_booking_passenger FOREIGN KEY (passenger_id) REFERENCES users(user_id) ON DELETE CASCADE,
    INDEX idx_bookings_passenger (passenger_id),
    INDEX idx_bookings_ride (ride_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS ride_history (
    history_id BIGINT AUTO_INCREMENT PRIMARY KEY,
    ride_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    participation_role ENUM('DRIVER', 'PASSENGER') NOT NULL,
    ride_status ENUM('ACTIVE', 'COMPLETED', 'CANCELLED') NOT NULL,
    distance_km DECIMAL(8, 2) NOT NULL,
    fuel_consumed_litres DECIMAL(8, 3) NOT NULL,
    estimated_co2_saved_kg DECIMAL(8, 3) NOT NULL,
    recorded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_history_ride FOREIGN KEY (ride_id) REFERENCES rides(ride_id) ON DELETE CASCADE,
    CONSTRAINT fk_history_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    INDEX idx_history_user (user_id, recorded_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS sustainability_records (
    record_id BIGINT AUTO_INCREMENT PRIMARY KEY,
    ride_id BIGINT NOT NULL UNIQUE,
    passenger_count INT NOT NULL,
    distance_km DECIMAL(8, 2) NOT NULL,
    fuel_consumed_litres DECIMAL(8, 3) NOT NULL,
    estimated_fuel_saved_litres DECIMAL(8, 3) NOT NULL,
    estimated_co2_avoided_kg DECIMAL(8, 3) NOT NULL,
    vehicles_avoided INT NOT NULL,
    estimated_cost_savings DECIMAL(10, 2) NOT NULL,
    calculation_basis VARCHAR(60) NOT NULL DEFAULT 'MODELED_BASELINE',
    recorded_date DATE NOT NULL,
    CONSTRAINT fk_sustain_ride FOREIGN KEY (ride_id) REFERENCES rides(ride_id) ON DELETE CASCADE,
    INDEX idx_sustain_date (recorded_date)
) ENGINE=InnoDB;
