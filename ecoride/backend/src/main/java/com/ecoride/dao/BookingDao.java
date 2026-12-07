package com.ecoride.dao;

import com.ecoride.exception.DuplicateBookingException;
import com.ecoride.exception.InsufficientSeatsException;
import com.ecoride.exception.InvalidRideException;
import com.ecoride.exception.RideNotFoundException;
import com.ecoride.exception.UnauthorizedRideOperationException;
import com.ecoride.model.Booking;
import com.ecoride.model.RideRequest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.List;

/**
 * Handles RideRequest and Booking persistence using JDBC transactions and row-level
 * locking (SELECT ... FOR UPDATE) to guarantee concurrency-safe seat allocation.
 */
@Repository
public class BookingDao {

    private final JdbcTemplate jdbcTemplate;
    private final DataSource dataSource;

    public BookingDao(JdbcTemplate jdbcTemplate, DataSource dataSource) {
        this.jdbcTemplate = jdbcTemplate;
        this.dataSource = dataSource;
    }

    @Transactional
    public RideRequest createRequest(Long rideId, Long passengerId, int seatsRequested, String pickupNote, int priorityScore) {
        Integer existingCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM ride_requests WHERE ride_id = ? AND passenger_id = ? AND status IN ('PENDING', 'APPROVED')",
                Integer.class, rideId, passengerId);
        if (existingCount != null && existingCount > 0) {
            throw new DuplicateBookingException("You already have an active or pending booking for this ride.");
        }

        String sql = """
                INSERT INTO ride_requests (ride_id, passenger_id, seats_requested, pickup_note, priority_score, status)
                VALUES (?, ?, ?, ?, ?, 'PENDING')
                """;
        KeyHolder kh = new GeneratedKeyHolder();
        jdbcTemplate.update(conn -> {
            PreparedStatement ps = conn.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS);
            ps.setLong(1, rideId);
            ps.setLong(2, passengerId);
            ps.setInt(3, seatsRequested);
            ps.setString(4, pickupNote);
            ps.setInt(5, priorityScore);
            return ps;
        }, kh);

        Number id = kh.getKey();
        return findRequestById(id.longValue());
    }

    /**
     * Explicit JDBC Connection transaction with pessimistic row lock (FOR UPDATE)
     * so two simultaneous approvals cannot allocate the final available seat twice.
     */
    public Booking approveRequestWithLock(Long requestId, Long driverId) {
        try (Connection conn = dataSource.getConnection()) {
            boolean previousAutoCommit = conn.getAutoCommit();
            conn.setAutoCommit(false);
            conn.setTransactionIsolation(Connection.TRANSACTION_REPEATABLE_READ);
            try {
                // 1. Lock request row
                long rideId;
                long passengerId;
                int seatsRequested;
                String reqStatus;
                try (PreparedStatement ps = conn.prepareStatement(
                        "SELECT ride_id, passenger_id, seats_requested, status FROM ride_requests WHERE request_id = ? FOR UPDATE")) {
                    ps.setLong(1, requestId);
                    try (ResultSet rs = ps.executeQuery()) {
                        if (!rs.next()) {
                            throw new InvalidRideException("Ride request not found: " + requestId);
                        }
                        rideId = rs.getLong("ride_id");
                        passengerId = rs.getLong("passenger_id");
                        seatsRequested = rs.getInt("seats_requested");
                        reqStatus = rs.getString("status");
                    }
                }
                if (!"PENDING".equals(reqStatus)) {
                    throw new InvalidRideException("Request is already " + reqStatus.toLowerCase() + ".");
                }

                // 2. Lock parent ride row and check driver ownership + seat count
                long actualDriverId;
                int availableSeats;
                double costPerPassenger;
                String rideStatus;
                try (PreparedStatement ps = conn.prepareStatement(
                        "SELECT driver_id, available_seats, cost_per_passenger, status FROM rides WHERE ride_id = ? FOR UPDATE")) {
                    ps.setLong(1, rideId);
                    try (ResultSet rs = ps.executeQuery()) {
                        if (!rs.next()) {
                            throw new RideNotFoundException("Ride not found: " + rideId);
                        }
                        actualDriverId = rs.getLong("driver_id");
                        availableSeats = rs.getInt("available_seats");
                        costPerPassenger = rs.getDouble("cost_per_passenger");
                        rideStatus = rs.getString("status");
                    }
                }

                if (actualDriverId != driverId) {
                    throw new UnauthorizedRideOperationException("Only the ride owner can approve passenger requests.");
                }
                if (!"ACTIVE".equals(rideStatus)) {
                    throw new InvalidRideException("Cannot allocate seats on a " + rideStatus.toLowerCase() + " ride.");
                }
                if (availableSeats < seatsRequested) {
                    throw new InsufficientSeatsException("Insufficient seats available (" + availableSeats + " left, " + seatsRequested + " requested).");
                }

                // 3. Decrement available seats atomically
                try (PreparedStatement ps = conn.prepareStatement(
                        "UPDATE rides SET available_seats = available_seats - ? WHERE ride_id = ? AND available_seats >= ?")) {
                    ps.setInt(1, seatsRequested);
                    ps.setLong(2, rideId);
                    ps.setInt(3, seatsRequested);
                    int updated = ps.executeUpdate();
                    if (updated == 0) {
                        throw new InsufficientSeatsException("Seat allocation race detected; seats no longer available.");
                    }
                }

                // 4. Mark request APPROVED
                try (PreparedStatement ps = conn.prepareStatement(
                        "UPDATE ride_requests SET status = 'APPROVED', resolved_at = CURRENT_TIMESTAMP WHERE request_id = ?")) {
                    ps.setLong(1, requestId);
                    ps.executeUpdate();
                }

                // 5. Insert confirmed booking
                long bookingId;
                double totalFare = Math.round((costPerPassenger * seatsRequested) * 100.0) / 100.0;
                try (PreparedStatement ps = conn.prepareStatement(
                        "INSERT INTO bookings (request_id, ride_id, passenger_id, seats_allocated, total_fare, status) VALUES (?, ?, ?, ?, ?, 'APPROVED')",
                        Statement.RETURN_GENERATED_KEYS)) {
                    ps.setLong(1, requestId);
                    ps.setLong(2, rideId);
                    ps.setLong(3, passengerId);
                    ps.setInt(4, seatsRequested);
                    ps.setDouble(5, totalFare);
                    ps.executeUpdate();
                    try (ResultSet keys = ps.getGeneratedKeys()) {
                        keys.next();
                        bookingId = keys.getLong(1);
                    }
                }

                conn.commit();
                return findBookingById(bookingId);
            } catch (RuntimeException ex) {
                conn.rollback();
                throw ex;
            } finally {
                conn.setAutoCommit(previousAutoCommit);
            }
        } catch (SQLException sqlEx) {
            throw new IllegalStateException("Database transaction error during seat allocation", sqlEx);
        }
    }

    @Transactional(isolation = Isolation.REPEATABLE_READ)
    public void rejectRequest(Long requestId, Long driverId) {
        RideRequest req = findRequestById(requestId);
        Long actualDriver = jdbcTemplate.queryForObject(
                "SELECT driver_id FROM rides WHERE ride_id = ?", Long.class, req.getRideId());
        if (actualDriver == null || !actualDriver.equals(driverId)) {
            throw new UnauthorizedRideOperationException("Only the ride owner can reject passenger requests.");
        }
        jdbcTemplate.update(
                "UPDATE ride_requests SET status = 'REJECTED', resolved_at = CURRENT_TIMESTAMP WHERE request_id = ? AND status = 'PENDING'",
                requestId);
    }

    @Transactional(isolation = Isolation.REPEATABLE_READ)
    public void cancelBookingByPassenger(Long bookingId, Long passengerId) {
        Booking booking = findBookingById(bookingId);
        if (!booking.getPassengerId().equals(passengerId)) {
            throw new UnauthorizedRideOperationException("You can only cancel your own bookings.");
        }
        if (!"APPROVED".equals(booking.getStatus())) {
            throw new InvalidRideException("Booking is already " + booking.getStatus().toLowerCase() + ".");
        }
        jdbcTemplate.update("UPDATE bookings SET status = 'CANCELLED' WHERE booking_id = ?", bookingId);
        jdbcTemplate.update("UPDATE ride_requests SET status = 'CANCELLED', resolved_at = CURRENT_TIMESTAMP WHERE request_id = ?",
                booking.getRequestId());
        jdbcTemplate.update("UPDATE rides SET available_seats = available_seats + ? WHERE ride_id = ?",
                booking.getSeatsAllocated(), booking.getRideId());
    }

    public List<RideRequest> findRequestsForRide(Long rideId) {
        String sql = """
                SELECT rr.*, u.name AS passenger_name, u.role AS passenger_role, u.department AS passenger_department
                FROM ride_requests rr
                JOIN users u ON rr.passenger_id = u.user_id
                WHERE rr.ride_id = ?
                ORDER BY rr.priority_score DESC, rr.requested_at ASC
                """;
        return jdbcTemplate.query(sql, (rs, rowNum) -> mapRequest(rs), rideId);
    }

    public List<RideRequest> findRequestsByPassenger(Long passengerId) {
        String sql = """
                SELECT rr.*, u.name AS passenger_name, u.role AS passenger_role, u.department AS passenger_department
                FROM ride_requests rr
                JOIN users u ON rr.passenger_id = u.user_id
                WHERE rr.passenger_id = ?
                ORDER BY rr.requested_at DESC
                """;
        return jdbcTemplate.query(sql, (rs, rowNum) -> mapRequest(rs), passengerId);
    }

    public List<Booking> findBookingsByPassenger(Long passengerId) {
        String sql = """
                SELECT b.*, u.name AS passenger_name
                FROM bookings b
                JOIN users u ON b.passenger_id = u.user_id
                WHERE b.passenger_id = ?
                ORDER BY b.allocated_at DESC
                """;
        return jdbcTemplate.query(sql, (rs, rowNum) -> mapBooking(rs), passengerId);
    }

    public List<Booking> findApprovedBookingsByRide(Long rideId) {
        String sql = """
                SELECT b.*, u.name AS passenger_name
                FROM bookings b
                JOIN users u ON b.passenger_id = u.user_id
                WHERE b.ride_id = ? AND b.status IN ('APPROVED', 'COMPLETED')
                """;
        return jdbcTemplate.query(sql, (rs, rowNum) -> mapBooking(rs), rideId);
    }

    public RideRequest findRequestById(Long requestId) {
        String sql = """
                SELECT rr.*, u.name AS passenger_name, u.role AS passenger_role, u.department AS passenger_department
                FROM ride_requests rr
                JOIN users u ON rr.passenger_id = u.user_id
                WHERE rr.request_id = ?
                """;
        List<RideRequest> list = jdbcTemplate.query(sql, (rs, rowNum) -> mapRequest(rs), requestId);
        return list.stream().findFirst()
                .orElseThrow(() -> new InvalidRideException("Ride request not found: " + requestId));
    }

    public Booking findBookingById(Long bookingId) {
        String sql = """
                SELECT b.*, u.name AS passenger_name
                FROM bookings b
                JOIN users u ON b.passenger_id = u.user_id
                WHERE b.booking_id = ?
                """;
        List<Booking> list = jdbcTemplate.query(sql, (rs, rowNum) -> mapBooking(rs), bookingId);
        return list.stream().findFirst()
                .orElseThrow(() -> new InvalidRideException("Booking not found: " + bookingId));
    }

    private RideRequest mapRequest(ResultSet rs) throws SQLException {
        RideRequest rr = new RideRequest();
        rr.setRequestId(rs.getLong("request_id"));
        rr.setRideId(rs.getLong("ride_id"));
        rr.setPassengerId(rs.getLong("passenger_id"));
        rr.setPassengerName(rs.getString("passenger_name"));
        rr.setPassengerRole(rs.getString("passenger_role"));
        rr.setPassengerDepartment(rs.getString("passenger_department"));
        rr.setSeatsRequested(rs.getInt("seats_requested"));
        rr.setPickupNote(rs.getString("pickup_note"));
        rr.setPriorityScore(rs.getInt("priority_score"));
        rr.setStatus(rs.getString("status"));
        if (rs.getTimestamp("requested_at") != null) {
            rr.setRequestedAt(rs.getTimestamp("requested_at").toLocalDateTime());
        }
        if (rs.getTimestamp("resolved_at") != null) {
            rr.setResolvedAt(rs.getTimestamp("resolved_at").toLocalDateTime());
        }
        return rr;
    }

    private Booking mapBooking(ResultSet rs) throws SQLException {
        Booking b = new Booking();
        b.setBookingId(rs.getLong("booking_id"));
        b.setRequestId(rs.getLong("request_id"));
        b.setRideId(rs.getLong("ride_id"));
        b.setPassengerId(rs.getLong("passenger_id"));
        b.setPassengerName(rs.getString("passenger_name"));
        b.setSeatsAllocated(rs.getInt("seats_allocated"));
        b.setTotalFare(rs.getDouble("total_fare"));
        b.setStatus(rs.getString("status"));
        if (rs.getTimestamp("allocated_at") != null) {
            b.setAllocatedAt(rs.getTimestamp("allocated_at").toLocalDateTime());
        }
        return b;
    }
}
