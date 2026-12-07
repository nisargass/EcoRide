package com.ecoride.utility;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;

/**
 * Calculates road distance via OSRM routing service, with a clearly labelled
 * Haversine road-factor fallback when routing is unavailable.
 */
@Component
public class GeoDistanceHelper {

    public record DistanceResult(double distanceKm, int durationMinutes, String source) {}

    private final String osrmBaseUrl;
    private final HttpClient httpClient;
    private final ObjectMapper objectMapper = new ObjectMapper();

    public GeoDistanceHelper(@Value("${ecoride.routing.osrm-base-url:https://router.project-osrm.org/route/v1/driving}") String osrmBaseUrl) {
        this.osrmBaseUrl = osrmBaseUrl;
        this.httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(4)).build();
    }

    public DistanceResult calculateDistance(double startLat, double startLng,
                                            double destLat, double destLng,
                                            String vehicleType) {
        try {
            String url = String.format("%s/%.6f,%.6f;%.6f,%.6f?overview=false",
                    osrmBaseUrl, startLng, startLat, destLng, destLat);
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .timeout(Duration.ofSeconds(4))
                    .GET()
                    .build();
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() == 200) {
                JsonNode root = objectMapper.readTree(response.body());
                JsonNode routes = root.path("routes");
                if (routes.isArray() && !routes.isEmpty()) {
                    double meters = routes.get(0).path("distance").asDouble(0);
                    double seconds = routes.get(0).path("duration").asDouble(0);
                    if (meters > 0) {
                        double km = Math.round((meters / 1000.0) * 100.0) / 100.0;
                        int mins = Math.max(5, (int) Math.round(seconds / 60.0));
                        return new DistanceResult(km, mins, "OSRM_ROUTED");
                    }
                }
            }
        } catch (Exception ignored) {
            // Fall through cleanly to clearly labelled fallback estimation
        }

        double haversineKm = computeHaversineKm(startLat, startLng, destLat, destLng);
        double estimatedRoadKm = Math.max(1.2, Math.round((haversineKm * 1.28) * 100.0) / 100.0);
        double avgSpeed = VehicleMetricsRegistry.getAverageSpeedKmh(vehicleType);
        int estimatedMins = Math.max(5, (int) Math.round((estimatedRoadKm / avgSpeed) * 60.0));
        return new DistanceResult(estimatedRoadKm, estimatedMins, "ESTIMATED_FALLBACK");
    }

    public static double computeHaversineKm(double lat1, double lng1, double lat2, double lng2) {
        final double R = 6371.0;
        double dLat = Math.toRadians(lat2 - lat1);
        double dLng = Math.toRadians(lng2 - lng1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.sin(dLng / 2) * Math.sin(dLng / 2);
        double c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return R * c;
    }
}
