package com.ecoride.dao;

import com.ecoride.exception.RideNotFoundException;
import com.ecoride.model.Ride;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;

import java.sql.Date;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.sql.Time;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;

@Repository
public class RideDao {

    private final JdbcTemplate jdbcTemplate;

    public RideDao(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public Ride insert(Ride ride) {
        String sql = """
                INSERT INTO rides (
                    driver_id, vehicle_id, start_location, destination,
                    start_lat, start_lng, dest_lat, dest_lng,
                    ride_date, departure_time, vehicle_type, vehicle_reg_number,
                    total_capacity, available_seats, cost_per_passenger,
                    distance_km, distance_source, estimated_duration_minutes, instructions, status
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """;
        KeyHolder keyHolder = new GeneratedKeyHolder();
        jdbcTemplate.update(connection -> {
            PreparedStatement ps = connection.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS);
            ps.setLong(1, ride.getDriverId());
            if (ride.getVehicleId() != null) {
                ps.setLong(2, ride.getVehicleId());
            } else {
                ps.setNull(2, java.sql.Types.BIGINT);
            }
            ps.setString(3, ride.getStartLocation());
            ps.setString(4, ride.getDestination());
            ps.setDouble(5, ride.getStartLat());
            ps.setDouble(6, ride.getStartLng());
            ps.setDouble(7, ride.getDestLat());
            ps.setDouble(8, ride.getDestLng());
            ps.setDate(9, Date.valueOf(ride.getRideDate()));
            ps.setTime(10, Time.valueOf(ride.getDepartureTime()));
            ps.setString(11, ride.getVehicleType());
            ps.setString(12, ride.getVehicleRegNumber());
            ps.setInt(13, ride.getTotalCapacity());
            ps.setInt(14, ride.getAvailableSeats());
            ps.setDouble(15, ride.getCostPerPassenger());
            ps.setDouble(16, ride.getDistanceKm());
            ps.setString(17, ride.getDistanceSource());
            ps.setInt(18, ride.getEstimatedDurationMinutes());
            ps.setString(19, ride.getInstructions());
            ps.setString(20, ride.getStatus() != null ? ride.getStatus() : "ACTIVE");
            return ps;
        }, keyHolder);

        Number key = keyHolder.getKey();
        if (key == null) {
            throw new IllegalStateException("Failed to create ride.");
        }
        return findById(key.longValue());
    }

    public Ride findById(Long rideId) {
        String sql = baseRideSelect() + " WHERE r.ride_id = ?";
        List<Ride> rides = jdbcTemplate.query(sql, (rs, rowNum) -> mapRide(rs), rideId);
        return rides.stream().findFirst()
                .orElseThrow(() -> new RideNotFoundException("Ride not found with id: " + rideId));
    }

    public List<Ride> findAll() {
        return jdbcTemplate.query(baseRideSelect() + " ORDER BY r.ride_date ASC, r.departure_time ASC",
                (rs, rowNum) -> mapRide(rs));
    }

    public List<Ride> findByDriver(Long driverId) {
        String sql = baseRideSelect() + " WHERE r.driver_id = ? ORDER BY r.ride_date DESC, r.departure_time DESC";
        return jdbcTemplate.query(sql, (rs, rowNum) -> mapRide(rs), driverId);
    }

    /**
     * Parameterized SQL search query with optional dynamic filters.
     */
    public List<Ride> searchActiveRides(String startLocation, String destination,
                                        LocalDate rideDate, LocalTime earliestTime,
                                        Integer minSeats, String vehicleType) {
        StringBuilder sb = new StringBuilder(baseRideSelect());
        sb.append(" WHERE r.status = 'ACTIVE' AND r.available_seats >= ?");
        List<Object> params = new ArrayList<>();
        params.add(minSeats != null && minSeats > 0 ? minSeats : 1);

        if (startLocation != null && !startLocation.isBlank()) {
            sb.append(" AND LOWER(r.start_location) LIKE LOWER(?)");
            params.add("%" + startLocation.trim() + "%");
        }
        if (destination != null && !destination.isBlank()) {
            sb.append(" AND LOWER(r.destination) LIKE LOWER(?)");
            params.add("%" + destination.trim() + "%");
        }
        if (rideDate != null) {
            sb.append(" AND r.ride_date = ?");
            params.add(Date.valueOf(rideDate));
        }
        if (earliestTime != null) {
            sb.append(" AND r.departure_time >= ?");
            params.add(Time.valueOf(earliestTime));
        }
        if (vehicleType != null && !vehicleType.isBlank() && !"ALL".equalsIgnoreCase(vehicleType)) {
            sb.append(" AND r.vehicle_type = ?");
            params.add(vehicleType.trim().toUpperCase());
        }
        sb.append(" ORDER BY r.ride_date ASC, r.departure_time ASC");

        return jdbcTemplate.query(sb.toString(), (rs, rowNum) -> mapRide(rs), params.toArray());
    }

    public Ride updateRide(Long rideId, Ride updated) {
        String sql = """
                UPDATE rides
                SET start_location = ?, destination = ?, ride_date = ?, departure_time = ?,
                    cost_per_passenger = ?, instructions = ?, available_seats = ?
                WHERE ride_id = ?
                """;
        int rows = jdbcTemplate.update(sql,
                updated.getStartLocation(),
                updated.getDestination(),
                Date.valueOf(updated.getRideDate()),
                Time.valueOf(updated.getDepartureTime()),
                updated.getCostPerPassenger(),
                updated.getInstructions(),
                updated.getAvailableSeats(),
                rideId);
        if (rows == 0) {
            throw new RideNotFoundException("Ride not found with id: " + rideId);
        }
        return findById(rideId);
    }

    public void updateStatus(Long rideId, String status) {
        int rows = jdbcTemplate.update("UPDATE rides SET status = ? WHERE ride_id = ?", status, rideId);
        if (rows == 0) {
            throw new RideNotFoundException("Ride not found with id: " + rideId);
        }
    }

    public int deleteRide(Long rideId) {
        return jdbcTemplate.update("DELETE FROM rides WHERE ride_id = ?", rideId);
    }

    private String baseRideSelect() {
        return """
                SELECT r.*, u.name AS driver_name, u.role AS driver_role, u.department AS driver_department
                FROM rides r
                JOIN users u ON r.driver_id = u.user_id
                """;
    }

    private Ride mapRide(ResultSet rs) throws SQLException {
        Ride ride = new Ride();
        ride.setRideId(rs.getLong("ride_id"));
        ride.setDriverId(rs.getLong("driver_id"));
        ride.setDriverName(rs.getString("driver_name"));
        ride.setDriverRole(rs.getString("driver_role"));
        ride.setDriverDepartment(rs.getString("driver_department"));
        long vehicleId = rs.getLong("vehicle_id");
        ride.setVehicleId(rs.wasNull() ? null : vehicleId);
        ride.setStartLocation(rs.getString("start_location"));
        ride.setDestination(rs.getString("destination"));
        ride.setStartLat(rs.getDouble("start_lat"));
        ride.setStartLng(rs.getDouble("start_lng"));
        ride.setDestLat(rs.getDouble("dest_lat"));
        ride.setDestLng(rs.getDouble("dest_lng"));
        ride.setRideDate(rs.getDate("ride_date").toLocalDate());
        ride.setDepartureTime(rs.getTime("departure_time").toLocalTime());
        ride.setVehicleType(rs.getString("vehicle_type"));
        ride.setVehicleRegNumber(rs.getString("vehicle_reg_number"));
        ride.setTotalCapacity(rs.getInt("total_capacity"));
        ride.setAvailableSeats(rs.getInt("available_seats"));
        ride.setCostPerPassenger(rs.getDouble("cost_per_passenger"));
        ride.setDistanceKm(rs.getDouble("distance_km"));
        ride.setDistanceSource(rs.getString("distance_source"));
        ride.setEstimatedDurationMinutes(rs.getInt("estimated_duration_minutes"));
        ride.setInstructions(rs.getString("instructions"));
        ride.setStatus(rs.getString("status"));
        if (rs.getTimestamp("created_at") != null) {
            ride.setCreatedAt(rs.getTimestamp("created_at").toLocalDateTime());
        }
        return ride;
    }
}
