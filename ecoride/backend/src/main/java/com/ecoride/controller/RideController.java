package com.ecoride.controller;

import com.ecoride.dao.RideDao;
import com.ecoride.interfaces.RideOperations;
import com.ecoride.model.Ride;
import com.ecoride.service.RideServiceImpl;
import com.ecoride.utility.AuthTokenManager;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/rides")
public class RideController {

    // Interface-based polymorphism: controller depends on RideOperations interface
    private final RideOperations rideOperations;
    private final RideServiceImpl rideServiceImpl;
    private final RideDao rideDao;
    private final AuthTokenManager tokenManager;

    public RideController(RideOperations rideOperations, RideServiceImpl rideServiceImpl,
                          RideDao rideDao, AuthTokenManager tokenManager) {
        this.rideOperations = rideOperations;
        this.rideServiceImpl = rideServiceImpl;
        this.rideDao = rideDao;
        this.tokenManager = tokenManager;
    }

    @GetMapping
    public ResponseEntity<List<Ride>> searchRides(
            @RequestParam(required = false) String startLocation,
            @RequestParam(required = false) String destination,
            @RequestParam(required = false) String rideDate,
            @RequestParam(required = false) String earliestTime,
            @RequestParam(required = false) Integer minSeats,
            @RequestParam(required = false) String vehicleType) {
        LocalDate parsedDate = (rideDate != null && !rideDate.isBlank()) ? LocalDate.parse(rideDate) : null;
        LocalTime parsedTime = (earliestTime != null && !earliestTime.isBlank()) ? LocalTime.parse(earliestTime) : null;
        return ResponseEntity.ok(rideOperations.searchRides(
                startLocation, destination, parsedDate, parsedTime, minSeats, vehicleType));
    }

    @GetMapping("/{rideId}")
    public ResponseEntity<Ride> getRide(@PathVariable Long rideId) {
        return ResponseEntity.ok(rideDao.findById(rideId));
    }

    @GetMapping("/my-published")
    public ResponseEntity<List<Ride>> myPublished(@RequestHeader("Authorization") String authHeader) {
        AuthTokenManager.TokenClaims claims = tokenManager.verifyToken(authHeader);
        return ResponseEntity.ok(rideDao.findByDriver(claims.userId()));
    }

    @GetMapping("/upcoming")
    public ResponseEntity<List<Ride>> upcomingRides() {
        return ResponseEntity.ok(rideServiceImpl.getUpcomingRides());
    }

    @PostMapping
    public ResponseEntity<Ride> createRide(
            @RequestHeader("Authorization") String authHeader,
            @RequestBody Ride ride) {
        AuthTokenManager.TokenClaims claims = tokenManager.verifyToken(authHeader);
        return ResponseEntity.ok(rideOperations.createRide(claims.userId(), ride));
    }

    @PutMapping("/{rideId}")
    public ResponseEntity<Ride> updateRide(
            @RequestHeader("Authorization") String authHeader,
            @PathVariable Long rideId,
            @RequestBody Ride updated) {
        AuthTokenManager.TokenClaims claims = tokenManager.verifyToken(authHeader);
        return ResponseEntity.ok(rideOperations.updateRide(rideId, claims.userId(), updated));
    }

    @PostMapping("/{rideId}/cancel")
    public ResponseEntity<Ride> cancelRide(
            @RequestHeader("Authorization") String authHeader,
            @PathVariable Long rideId) {
        AuthTokenManager.TokenClaims claims = tokenManager.verifyToken(authHeader);
        boolean isAdmin = "ADMIN".equalsIgnoreCase(claims.role());
        return ResponseEntity.ok(rideOperations.cancelRide(rideId, claims.userId(), isAdmin));
    }

    @GetMapping("/{rideId}/schedule-summary")
    public ResponseEntity<Map<String, String>> scheduleSummary(@PathVariable Long rideId) {
        Ride r = rideDao.findById(rideId);
        return ResponseEntity.ok(Map.of("window", rideServiceImpl.formatEstimatedArrival(r)));
    }
}
