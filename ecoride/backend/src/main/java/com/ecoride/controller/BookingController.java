package com.ecoride.controller;

import com.ecoride.dao.BookingDao;
import com.ecoride.model.Booking;
import com.ecoride.model.RideRequest;
import com.ecoride.model.SustainabilityRecord;
import com.ecoride.service.BookingService;
import com.ecoride.utility.AuthTokenManager;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/bookings")
public class BookingController {

    private final BookingService bookingService;
    private final BookingDao bookingDao;
    private final AuthTokenManager tokenManager;

    public BookingController(BookingService bookingService, BookingDao bookingDao, AuthTokenManager tokenManager) {
        this.bookingService = bookingService;
        this.bookingDao = bookingDao;
        this.tokenManager = tokenManager;
    }

    @PostMapping("/request")
    public ResponseEntity<RideRequest> requestSeat(
            @RequestHeader("Authorization") String authHeader,
            @RequestBody Map<String, Object> body) {
        AuthTokenManager.TokenClaims claims = tokenManager.verifyToken(authHeader);
        Long rideId = Long.parseLong(body.get("rideId").toString());
        int seats = Integer.parseInt(body.getOrDefault("seatsRequested", 1).toString());
        String note = String.valueOf(body.getOrDefault("pickupNote", "")).trim();
        return ResponseEntity.ok(bookingService.requestSeat(rideId, claims.userId(), seats, note));
    }

    @GetMapping("/ride/{rideId}/requests")
    public ResponseEntity<List<RideRequest>> rideRequests(
            @RequestHeader("Authorization") String authHeader,
            @PathVariable Long rideId) {
        AuthTokenManager.TokenClaims claims = tokenManager.verifyToken(authHeader);
        return ResponseEntity.ok(bookingService.getPrioritizedRequestsForRide(
                rideId, claims.userId(), "ADMIN".equalsIgnoreCase(claims.role())));
    }

    @PostMapping("/requests/{requestId}/approve")
    public ResponseEntity<Booking> approve(
            @RequestHeader("Authorization") String authHeader,
            @PathVariable Long requestId) {
        AuthTokenManager.TokenClaims claims = tokenManager.verifyToken(authHeader);
        return ResponseEntity.ok(bookingService.approveRequest(requestId, claims.userId()));
    }

    @PostMapping("/requests/{requestId}/reject")
    public ResponseEntity<Map<String, String>> reject(
            @RequestHeader("Authorization") String authHeader,
            @PathVariable Long requestId) {
        AuthTokenManager.TokenClaims claims = tokenManager.verifyToken(authHeader);
        bookingService.rejectRequest(requestId, claims.userId());
        return ResponseEntity.ok(Map.of("status", "REJECTED"));
    }

    @PostMapping("/{bookingId}/cancel")
    public ResponseEntity<Map<String, String>> cancelBooking(
            @RequestHeader("Authorization") String authHeader,
            @PathVariable Long bookingId) {
        AuthTokenManager.TokenClaims claims = tokenManager.verifyToken(authHeader);
        bookingService.cancelBooking(bookingId, claims.userId());
        return ResponseEntity.ok(Map.of("status", "CANCELLED"));
    }

    @PostMapping("/ride/{rideId}/complete")
    public ResponseEntity<SustainabilityRecord> completeRide(
            @RequestHeader("Authorization") String authHeader,
            @PathVariable Long rideId) {
        AuthTokenManager.TokenClaims claims = tokenManager.verifyToken(authHeader);
        return ResponseEntity.ok(bookingService.completeRide(
                rideId, claims.userId(), "ADMIN".equalsIgnoreCase(claims.role())));
    }

    @GetMapping("/my")
    public ResponseEntity<Map<String, Object>> myBookingsAndRequests(@RequestHeader("Authorization") String authHeader) {
        AuthTokenManager.TokenClaims claims = tokenManager.verifyToken(authHeader);
        return ResponseEntity.ok(Map.of(
                "requests", bookingDao.findRequestsByPassenger(claims.userId()),
                "bookings", bookingDao.findBookingsByPassenger(claims.userId())
        ));
    }
}
