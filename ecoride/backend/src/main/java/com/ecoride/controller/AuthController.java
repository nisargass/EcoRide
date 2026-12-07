package com.ecoride.controller;

import com.ecoride.service.AuthService;
import com.ecoride.utility.AuthTokenManager;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final AuthTokenManager tokenManager;

    public AuthController(AuthService authService, AuthTokenManager tokenManager) {
        this.authService = authService;
        this.tokenManager = tokenManager;
    }

    @PostMapping("/register")
    public ResponseEntity<Map<String, Object>> register(@RequestBody Map<String, Object> body) {
        String name = String.valueOf(body.getOrDefault("name", "")).trim();
        String email = String.valueOf(body.getOrDefault("email", "")).trim();
        String password = String.valueOf(body.getOrDefault("password", ""));
        String phone = String.valueOf(body.getOrDefault("phoneNumber", "")).trim();
        String dept = String.valueOf(body.getOrDefault("department", "")).trim();
        String role = String.valueOf(body.getOrDefault("role", "STUDENT")).trim();
        String idCode = String.valueOf(body.getOrDefault("institutionalId", "")).trim();
        Integer semester = body.get("semester") != null ? Integer.parseInt(body.get("semester").toString()) : 1;
        String zoneOrOffice = String.valueOf(body.getOrDefault("zoneOrOffice", "Campus Zone")).trim();
        String designation = String.valueOf(body.getOrDefault("designation", "Faculty Member")).trim();

        return ResponseEntity.ok(authService.register(
                name, email, password, phone, dept, role, idCode, semester, zoneOrOffice, designation));
    }

    @PostMapping("/login")
    public ResponseEntity<Map<String, Object>> login(@RequestBody Map<String, String> body) {
        return ResponseEntity.ok(authService.login(
                body.getOrDefault("email", ""),
                body.getOrDefault("password", "")));
    }

    @GetMapping("/me")
    public ResponseEntity<Map<String, Object>> getProfile(@RequestHeader("Authorization") String authHeader) {
        AuthTokenManager.TokenClaims claims = tokenManager.verifyToken(authHeader);
        return ResponseEntity.ok(authService.toSafeUserMap(authService.getProfile(claims.userId())));
    }

    @PutMapping("/me")
    public ResponseEntity<Map<String, Object>> updateProfile(
            @RequestHeader("Authorization") String authHeader,
            @RequestBody Map<String, Object> body) {
        AuthTokenManager.TokenClaims claims = tokenManager.verifyToken(authHeader);
        String name = String.valueOf(body.getOrDefault("name", "")).trim();
        String phone = String.valueOf(body.getOrDefault("phoneNumber", "")).trim();
        String dept = String.valueOf(body.getOrDefault("department", "")).trim();
        String idCode = body.get("institutionalId") != null ? body.get("institutionalId").toString() : null;
        String zoneOrOffice = body.get("zoneOrOffice") != null ? body.get("zoneOrOffice").toString() : null;
        String designation = body.get("designation") != null ? body.get("designation").toString() : null;
        Integer semester = body.get("semester") != null ? Integer.parseInt(body.get("semester").toString()) : null;

        return ResponseEntity.ok(authService.updateProfile(
                claims.userId(), name, phone, dept, idCode, zoneOrOffice, designation, semester));
    }
}
