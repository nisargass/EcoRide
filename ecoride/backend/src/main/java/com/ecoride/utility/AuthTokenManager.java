package com.ecoride.utility;

import com.ecoride.exception.UnauthorizedRideOperationException;
import com.ecoride.model.User;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Base64;

@Component
public class AuthTokenManager {

    public record TokenClaims(Long userId, String role, String email, long expiresAtEpoch) {}

    private final byte[] secretBytes;
    private final long ttlSeconds;

    public AuthTokenManager(
            @Value("${ecoride.security.token-secret}") String secret,
            @Value("${ecoride.security.token-ttl-hours:24}") long ttlHours) {
        this.secretBytes = secret.getBytes(StandardCharsets.UTF_8);
        this.ttlSeconds = ttlHours * 3600L;
    }

    public String issueToken(User user) {
        long exp = Instant.now().getEpochSecond() + ttlSeconds;
        String payload = user.getUserId() + "|" + user.getRole() + "|" + user.getEmail() + "|" + exp;
        String encodedPayload = Base64.getUrlEncoder().withoutPadding()
                .encodeToString(payload.getBytes(StandardCharsets.UTF_8));
        String sig = sign(encodedPayload);
        return encodedPayload + "." + sig;
    }

    public TokenClaims verifyToken(String authHeader) {
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            throw new UnauthorizedRideOperationException("Missing or invalid Authorization Bearer token.");
        }
        String token = authHeader.substring(7).trim();
        String[] parts = token.split("\\.");
        if (parts.length != 2) {
            throw new UnauthorizedRideOperationException("Malformed session token.");
        }
        String expectedSig = sign(parts[0]);
        if (!MessageDigest.isEqual(expectedSig.getBytes(StandardCharsets.UTF_8), parts[1].getBytes(StandardCharsets.UTF_8))) {
            throw new UnauthorizedRideOperationException("Invalid token signature.");
        }
        String decoded = new String(Base64.getUrlDecoder().decode(parts[0]), StandardCharsets.UTF_8);
        String[] fields = decoded.split("\\|");
        if (fields.length != 4) {
            throw new UnauthorizedRideOperationException("Invalid token claims.");
        }
        long exp = Long.parseLong(fields[3]);
        if (Instant.now().getEpochSecond() > exp) {
            throw new UnauthorizedRideOperationException("Session expired. Please log in again.");
        }
        return new TokenClaims(Long.parseLong(fields[0]), fields[1], fields[2], exp);
    }

    private String sign(String payload) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secretBytes, "HmacSHA256"));
            byte[] raw = mac.doFinal(payload.getBytes(StandardCharsets.UTF_8));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
        } catch (Exception e) {
            throw new IllegalStateException("Unable to sign token", e);
        }
    }
}
