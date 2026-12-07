package com.ecoride.controller;

import com.ecoride.dao.RideDao;
import com.ecoride.dao.UserDao;
import com.ecoride.exception.UnauthorizedRideOperationException;
import com.ecoride.model.Ride;
import com.ecoride.service.AuthService;
import com.ecoride.utility.AuthTokenManager;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final UserDao userDao;
    private final RideDao rideDao;
    private final AuthService authService;
    private final AuthTokenManager tokenManager;

    public AdminController(UserDao userDao, RideDao rideDao, AuthService authService, AuthTokenManager tokenManager) {
        this.userDao = userDao;
        this.rideDao = rideDao;
        this.authService = authService;
        this.tokenManager = tokenManager;
    }

    @GetMapping("/users")
    public ResponseEntity<List<Map<String, Object>>> listUsers(@RequestHeader("Authorization") String authHeader) {
        requireAdmin(authHeader);
        return ResponseEntity.ok(userDao.findAll().stream().map(authService::toSafeUserMap).toList());
    }

    @PatchMapping("/users/{userId}/status")
    public ResponseEntity<Map<String, Object>> toggleUserStatus(
            @RequestHeader("Authorization") String authHeader,
            @PathVariable Long userId,
            @RequestBody Map<String, Boolean> body) {
        requireAdmin(authHeader);
        boolean active = Boolean.TRUE.equals(body.get("active"));
        userDao.setUserActiveStatus(userId, active);
        return ResponseEntity.ok(Map.of("userId", userId, "active", active));
    }

    @GetMapping("/rides")
    public ResponseEntity<List<Ride>> listAllRides(@RequestHeader("Authorization") String authHeader) {
        requireAdmin(authHeader);
        return ResponseEntity.ok(rideDao.findAll());
    }

    private void requireAdmin(String authHeader) {
        AuthTokenManager.TokenClaims claims = tokenManager.verifyToken(authHeader);
        if (!"ADMIN".equalsIgnoreCase(claims.role())) {
            throw new UnauthorizedRideOperationException("Administrator privileges required.");
        }
    }
}
